import type Database from "better-sqlite3";
import type { Router } from "express";
import type { IdGenerator } from "../shared/domain/services/id.generator.ts";
import { SqlitePaymentRepository } from "./infrastructure/repositories/sqlite.payment-repository.ts";
import { CreatePaymentUseCase } from "./application/use-cases/create-payment.use-case.ts";
import { FindPaymentByIdUseCase } from "./application/use-cases/find-payment-by-id.use-case.ts";
import { FindAllPaymentsUseCase } from "./application/use-cases/find-all-payments.use-case.ts";
import { CreatePaymentController } from "./presentation/controllers/create-payment.controller.ts";
import { FindPaymentByIdController } from "./presentation/controllers/find-payment-by-id.controller.ts";
import { FindAllPaymentsController } from "./presentation/controllers/find-all-payments.controller.ts";
import { createPaymentsRouter } from "./presentation/routes/payment.routes.ts";

export interface PaymentsModuleDependencies {
  database: Database.Database;
  idGenerator: IdGenerator;
}

export function createPaymentsModule({
  database,
  idGenerator,
}: PaymentsModuleDependencies): Router {
  // repositorios
  const paymentRepository = new SqlitePaymentRepository(database);

  // casos de uso
  const createPaymentUseCase = new CreatePaymentUseCase({
    repository: paymentRepository,
    idGenerator,
  });
  const findPaymentByIdUseCase = new FindPaymentByIdUseCase({
    repository: paymentRepository,
  });
  const findAllPaymentsUseCase = new FindAllPaymentsUseCase({
    repository: paymentRepository,
  });

  // controllers
  const createPaymentController = new CreatePaymentController(
    createPaymentUseCase,
  );
  const findPaymentByIdController = new FindPaymentByIdController(
    findPaymentByIdUseCase,
  );
  const findAllPaymentsController = new FindAllPaymentsController(
    findAllPaymentsUseCase,
  );

  // rutas del módulo
  return createPaymentsRouter(
    createPaymentController,
    findPaymentByIdController,
    findAllPaymentsController,
  );
}
