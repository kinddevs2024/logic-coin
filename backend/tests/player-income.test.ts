import { describe, it, expect, vi } from "vitest";
import { randomUUID } from "node:crypto";
vi.mock("../src/middleware/auth.js",()=>({requireAuth:vi.fn()}));
vi.mock("../src/models/User.js",()=>({User:{}}));
import { category, input, measurements } from "../src/routes/player-income.routes.js";

const now=Date.parse("2026-12-31T20:00:00Z");
const day=86400000;
const account="1".repeat(24);
const event={id:randomUUID(),time:now,format:"rewarded" as const,nanoUsd:1234,precision:"estimated"};
const body={account,batch:[event]};

describe("Yandex player income",()=>{
  it("keeps the same unique keys on retries and counts zero-view visitors",()=>{
    const rows=measurements(body,account,now);
    expect(rows.map(r=>r._id)).toEqual(measurements(body,account,now+2000).map(r=>r._id));
    expect(rows.map(r=>r.nanoUsd)).toEqual([0,1234]);
    expect(measurements({account,batch:[]},account,now)).toHaveLength(1);
    expect(measurements(body,account,now-7200000)[0]?._id).not.toEqual(rows[0]?._id);
  });
  it("rejects mismatched accounts, negative amounts and fractional storage units",()=>{
    expect(()=>measurements(body,"2".repeat(24),now)).toThrow();
    expect(input.safeParse(body).success).toBe(true);
    for (const nanoUsd of [-1,1.5,Infinity]) {
      expect(input.safeParse({account,batch:[{...event,nanoUsd}]}).success).toBe(false);
    }
  });
  it("excludes stale or future impressions",()=>{
    for (const time of [now-8*day,now+day]) {
      expect(measurements({account,batch:[{...event,time}]},account,now)).toHaveLength(1);
    }
  });
  it("groups each player once, giving new players priority",()=>{
    expect(category(now-6*day,5,now)).toBe("new");
    expect(category(now-7*day,3,now)).toBe("regular");
    expect(category(now-7*day,2,now)).toBe("other");
  });
});
