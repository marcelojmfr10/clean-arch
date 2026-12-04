import { mkdirSync } from "node:fs";
import Database from "better-sqlite3";
import { Router } from "express";
import { createExpressApp } from "./server/presentation/config/express.config.ts";
import { createPublicRouter } from "./server/presentation/routes/public.routes.ts";
import { CryptoIdGenerator } from "./shared/infrastructure/services/crypto.id-generator.ts";
import { SqliteUserRepository } from "./users/infrastructure/repositories/sqlite.user-repository.ts";
import { RegisterUserUseCase } from "./users/application/use-cases/register-user.use-case.ts";
import { RegisterUserController } from "./users/presentation/controllers/register-user.controller.ts";
import { createUsersRouter } from "./users/presentation/routes/user.routes.ts";
import { FindUserByEmailUseCase } from "./users/application/use-cases/find-user-by-email.use-case.ts";
import { FindUserByEmailController } from "./users/presentation/controllers/find-user-by-email.controller.ts";
import { SqlitePaymentRepository } from "./payments/infrastructure/repositories/sqlite.payment-repository.ts";
import { CreatePaymentUseCase } from "./payments/application/use-cases/create-payment.use-case.ts";
import { FindPaymentByIdUseCase } from "./payments/application/use-cases/find-payment-by-id.use-case.ts";
import { FindAllPaymentsUseCase } from "./payments/application/use-cases/find-all-payments.use-case.ts";
import { CreatePaymentController } from "./payments/presentation/controllers/create-payment.controller.ts";
import { FindPaymentByIdController } from "./payments/presentation/controllers/find-payment-by-id.controller.ts";
import { FindAllPaymentsController } from "./payments/presentation/controllers/find-all-payments.controller.ts";
import { createPaymentsRouter } from "./payments/presentation/routes/payment.routes.ts";
import { SqliteProductRepository } from "./products/infrastructure/repositories/sqlite.product-repository.ts";
import { CreateProductUseCase } from "./products/application/use-cases/create-product.use-case.ts";
import { FindProductByIdUseCase } from "./products/application/use-cases/find-product-by-id.use-case.ts";
import { FindAllProductsUseCase } from "./products/application/use-cases/find-all-products.use-case.ts";
import { CreateProductController } from "./products/presentation/controllers/create-product.controller.ts";
import { FindProductByIdController } from "./products/presentation/controllers/find-product-by-id.controller.ts";
import { FindAllProductsController } from "./products/presentation/controllers/find-all-products.controller.ts";
import { createProductsRouter } from "./products/presentation/routes/product.routes.ts";

export function createApp() {
  // repositorios
  mkdirSync("data", { recursive: true });
  const database = new Database("data/clean-database.db");
  const userRepository = new SqliteUserRepository(database);
  const paymentRepository = new SqlitePaymentRepository(database);
  const productRepository = new SqliteProductRepository(database);

  // servicios
  const idGenerator = new CryptoIdGenerator();

  // casos de uso
  const registerUserUseCase = new RegisterUserUseCase(
    userRepository,
    idGenerator,
  );
  const findUserByEmailUseCase = new FindUserByEmailUseCase(userRepository);
  const createPaymentUseCase = new CreatePaymentUseCase(
    paymentRepository,
    idGenerator,
  );
  const findPaymentByIdUseCase = new FindPaymentByIdUseCase(paymentRepository);
  const findAllPaymentsUseCase = new FindAllPaymentsUseCase(paymentRepository);
  const createProductUseCase = new CreateProductUseCase(
    productRepository,
    idGenerator,
  );
  const findProductByIdUseCase = new FindProductByIdUseCase(productRepository);
  const findAllProductsUseCase = new FindAllProductsUseCase(productRepository);

  // controllers
  const registerUserController = new RegisterUserController(
    registerUserUseCase,
  );

  const findUserByEmailController = new FindUserByEmailController(
    findUserByEmailUseCase,
  );

  const createPaymentController = new CreatePaymentController(
    createPaymentUseCase,
  );
  const findPaymentByIdController = new FindPaymentByIdController(
    findPaymentByIdUseCase,
  );
  const findAllPaymentsController = new FindAllPaymentsController(
    findAllPaymentsUseCase,
  );
  const createProductController = new CreateProductController(
    createProductUseCase,
  );
  const findProductByIdController = new FindProductByIdController(
    findProductByIdUseCase,
  );
  const findAllProductsController = new FindAllProductsController(
    findAllProductsUseCase,
  );

  // rutas de la app
  const router = Router();

  router.use("/", createPublicRouter());
  router.use(
    "/users",
    createUsersRouter(registerUserController, findUserByEmailController),
  );
  router.use(
    "/payments",
    createPaymentsRouter(
      createPaymentController,
      findPaymentByIdController,
      findAllPaymentsController,
    ),
  );
  router.use(
    "/products",
    createProductsRouter(
      createProductController,
      findProductByIdController,
      findAllProductsController,
    ),
  );

  return createExpressApp(router);
}
