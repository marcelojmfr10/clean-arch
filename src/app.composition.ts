import { mkdirSync } from "node:fs";
import Database from "better-sqlite3";
import { Router } from "express";
import { createExpressApp } from "./server/presentation/config/express.config.ts";
import { createPublicRouter } from "./server/presentation/routes/public.routes.ts";
import { CryptoIdGenerator } from "./shared/infrastructure/services/crypto.id-generator.ts";
import { createUsersModule } from "./users/users.composition.ts";
import { createPaymentsModule } from "./payments/payments.composition.ts";
import { createProductsModule } from "./products/products.composition.ts";

export function createApp() {
  // infraestructura compartida
  mkdirSync("data", { recursive: true });
  const database = new Database("data/clean-database.db");

  // servicios
  const idGenerator = new CryptoIdGenerator();

  // rutas de la app
  const router = Router();

  router.use("/", createPublicRouter());
  router.use("/users", createUsersModule({ database, idGenerator }));
  router.use("/payments", createPaymentsModule({ database, idGenerator }));
  router.use("/products", createProductsModule({ database, idGenerator }));

  return createExpressApp(router);
}
