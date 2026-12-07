import type Database from "better-sqlite3";
import type { Router } from "express";
import type { IdGenerator } from "../shared/domain/services/id.generator.ts";
import { SqliteUserRepository } from "./infrastructure/repositories/sqlite.user-repository.ts";
import { RegisterUserUseCase } from "./application/use-cases/register-user.use-case.ts";
import { FindUserByEmailUseCase } from "./application/use-cases/find-user-by-email.use-case.ts";
import { RegisterUserController } from "./presentation/controllers/register-user.controller.ts";
import { FindUserByEmailController } from "./presentation/controllers/find-user-by-email.controller.ts";
import { createUsersRouter } from "./presentation/routes/user.routes.ts";

export interface UsersModuleDependencies {
  database: Database.Database;
  idGenerator: IdGenerator;
}

export function createUsersModule({
  database,
  idGenerator,
}: UsersModuleDependencies): Router {
  // repositorios
  const userRepository = new SqliteUserRepository(database);

  // casos de uso
  const registerUserUseCase = new RegisterUserUseCase({
    repository: userRepository,
    idGenerator,
  });
  const findUserByEmailUseCase = new FindUserByEmailUseCase({
    repository: userRepository,
  });

  // controllers
  const registerUserController = new RegisterUserController(
    registerUserUseCase,
  );
  const findUserByEmailController = new FindUserByEmailController(
    findUserByEmailUseCase,
  );

  // rutas del módulo
  return createUsersRouter(registerUserController, findUserByEmailController);
}
