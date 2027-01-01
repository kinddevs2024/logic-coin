import { incrementalResponses } from "./middleware/incremental-responses.js";
import express from "express";
import { legacyThemeCompatibility } from "./middleware/legacy-theme.js";
import cors from "cors";
import helmet from "helmet";
import { API_PREFIX } from "./config/constants.js";
import { env } from "./config/env.js";
import { ApiError } from "./lib/api-error.js";
import { requireAuth } from "./middleware/auth.js";
import { requireDatabase } from "./middleware/database.js";
import { attachRequestId, errorHandler, notFoundHandler } from "./middleware/errors.js";
import { globalLimiter } from "./middleware/rate-limits.js";
import { recordPerformance } from "./middleware/performance.js";
import raffleRoutes from "./routes/raffle.routes.js";
import activityRoutes from "./routes/activity.routes.js";
import authRoutes from "./routes/auth.routes.js";
import bonusesRoutes from "./routes/bonuses.routes.js";
import bootstrapRoutes from "./routes/bootstrap.routes.js";
import devicesRoutes from "./routes/devices.routes.js";
import healthRoutes from "./routes/health.routes.js";
import gamesRoutes from "./routes/games.routes.js";
import meRoutes from "./routes/me.routes.js";
import referralsRoutes from "./routes/referrals.routes.js";
import tasksRoutes from "./routes/tasks.routes.js";
import walletRoutes from "./routes/wallet.routes.js";
import withdrawalsRoutes from "./routes/withdrawals.routes.js";
import challengesRoutes from "./routes/challenges.routes.js";
import giftsRoutes from "./routes/gifts.routes.js";
import leaderboardRoutes from "./routes/leaderboard.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import { adminLinks, openLink } from "./routes/links.routes.js";
import ownerRoutes from "./routes/owner.routes.js";
import publicProfileRoutes from "./routes/public-profile.routes.js";
import adsRoutes from "./routes/ads.routes.js";
import notificationsRoutes from "./routes/notifications.routes.js";
import shareRoutes from "./routes/share.routes.js";
import homeGiftRoutes from "./routes/home-gift.routes.js";
import homeRoutes from "./routes/home.routes.js";
import avatarsRoutes from "./routes/avatars.routes.js";
import chatRoutes, { chatMediaRoutes } from "./routes/chat.routes.js";

export const app = express();
app.use(recordPerformance);

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(attachRequestId);
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
  })
);
app.use(
  cors({
    credentials: false,
    origin(origin, callback) {
      if (!origin || env.CORS_ORIGINS.includes("*") || env.CORS_ORIGINS.includes(origin)) {
        callback(null, true);
        return;
      }
      callback(new ApiError(403, "cors_origin_denied", "Origin is not allowed"));
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["authorization", "content-type", "idempotency-key", "x-request-id", "accept-language", "x-telegram-init-data", "x-appearance-version", "x-auth-flow-version"],
    exposedHeaders: ["x-request-id", "ratelimit", "ratelimit-policy"]
  })
);
// Avatar uploads are compact validated image data URLs; profile payloads remain responsive.
app.use(express.json({ limit: "14mb" }));
app.use(globalLimiter);

const api = express.Router();
api.use(legacyThemeCompatibility);
api.use("/health", healthRoutes);
api.use("/share", shareRoutes);
api.use(requireDatabase);
api.use("/avatars", avatarsRoutes);
api.use("/chat", chatMediaRoutes);
api.use("/auth", authRoutes);
api.use("/admin/links", adminLinks);
api.use("/admin", adminRoutes);
api.use("/owner", ownerRoutes);
api.use("/profile", publicProfileRoutes);
api.use("/ads", adsRoutes);
api.use(requireAuth);
api.use(incrementalResponses);
api.use("/chat", chatRoutes);
api.use("/raffle", raffleRoutes);
api.use("/home", homeRoutes);
api.use("/notifications", notificationsRoutes);
api.use("/home-gift", homeGiftRoutes);
api.use("/bootstrap", bootstrapRoutes);
api.use("/me", meRoutes);
api.use("/tasks", tasksRoutes);
api.use("/wallet", walletRoutes);
api.use("/activity", activityRoutes);
api.use("/bonuses", bonusesRoutes);
api.use("/referrals", referralsRoutes);
api.use("/withdrawals", withdrawalsRoutes);
api.use("/devices", devicesRoutes);
api.use("/games", gamesRoutes);
api.use("/challenges", challengesRoutes);
api.use("/gifts", giftsRoutes);
api.use("/leaderboard", leaderboardRoutes);

app.get("/", (_request, response) => {
  response.json({
    data: {
      service: "Logic Coin API",
      version: "v1",
      health: `${API_PREFIX}/health`
    }
  });
});
app.use(API_PREFIX, api);
app.get("/:slug", requireDatabase, openLink);
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
