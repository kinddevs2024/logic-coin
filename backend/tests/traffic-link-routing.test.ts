import express, { type RequestHandler } from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { adminLinks, openLink } from "../src/routes/links.routes.js";

const store = vi.hoisted(() => ({
  create: vi.fn(), exists: vi.fn(), updateOne: vi.fn()
}));
vi.mock("../src/middleware/auth.js", () => ({
  requireAuth: ((req, _res, next) => {
    Object.assign(req, { auth: { userId: "test-admin" } });
    next();
  }) satisfies RequestHandler
}));
vi.mock("../src/middleware/admin.js", () => ({
  requireAdmin: ((_req, _res, next) => next()) satisfies RequestHandler
}));
vi.mock("../src/models/ReferralLink.js", () => ({
  ReferralLink: { create: store.create, exists: store.exists },
  ReferralLinkDay: { updateOne: store.updateOne }
}));

const app = express();
app.use(express.json());
app.use("/admin/links", adminLinks);
app.get("/:slug", openLink);

describe("traffic-only links", () => {
  it("creates an alias without fetching, accepting or returning a referral code", async () => {
    store.create.mockResolvedValue({ slug: "Winter" });
    const result = await request(app).post("/admin/links").send({
      slug: "Winter", referralCode: "OLD", target: "/invite/OLD"
    }).expect(201);
    expect(store.create).toHaveBeenCalledWith({ _id: "winter", slug: "Winter", createdBy: "test-admin" });
    expect(result.body.data).not.toHaveProperty("referralCode");
  });

  it("counts an old alias once and always redirects to the plain homepage", async () => {
    store.exists.mockResolvedValue({ _id: "winter", referralCode: "OLD" });
    await request(app).get("/Winter/?ref=OLD&web=1&lang=ru&to=/invite/OLD")
      .expect(302).expect("Location", "/").expect("Cache-Control", /no-store/);
    expect(store.exists).toHaveBeenCalledWith({ _id: "winter" });
    expect(store.updateOne).toHaveBeenCalledTimes(1);
    expect(store.updateOne.mock.calls[0]?.[1].$inc.visits).toBe(1);
  });

  it("allows link probes without incrementing any counters", async () => {
    store.exists.mockResolvedValue({ _id: "winter" });
    await request(app).head("/winter").expect(302).expect("Location", "/");
    await request(app).get("/winter").set("User-Agent", "TelegramBot").expect(302).expect("Location", "/");
    expect(store.updateOne).not.toHaveBeenCalled();
  });

  it("does not intercept unknown paths or public invitations", async () => {
    store.exists.mockResolvedValue(null);
    await request(app).get("/unknown").expect(404);
    await request(app).get("/invite/ABCD").expect(404);
    expect(store.updateOne).not.toHaveBeenCalled();
  });
});
