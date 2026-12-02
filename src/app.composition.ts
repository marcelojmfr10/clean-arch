import { Router } from "express";
import { createExpressApp } from "./server/presentation/config/express.config.ts";
import { createPublicRouter } from "./server/presentation/routes/public.routes.ts";

export function createApp() {
  const router = Router();

  router.use("/", createPublicRouter());

  return createExpressApp(router);
}
