import { Router } from "express";
import { createExpressApp } from "./server/presentation/config/express.config.ts";
import { createPublicRouter } from "./server/presentation/routes/public.routes.ts";
import { InMemoryUserRepository } from "./users/infrastructure/repositories/in-memory.user-repository.ts";
import { RegisterUserUseCase } from "./users/application/use-cases/register-user.use-case.ts";
import { RegisterUserController } from "./users/presentation/controllers/register-user.controller.ts";
import { createUsersRouter } from "./users/presentation/routes/user.routes.ts";

export function createApp() {
  // repositorios
  const userRepository = new InMemoryUserRepository();

  // casos de uso
  const registerUserUseCase = new RegisterUserUseCase(userRepository);

  // controllers
  const registerUserController = new RegisterUserController(
    registerUserUseCase,
  );

  // rutas de la app
  const router = Router();

  router.use("/", createPublicRouter());
  router.use("/users", createUsersRouter(registerUserController));

  return createExpressApp(router);
}
