import { json, Router } from "express";
import { requireJson } from "../../../server/presentation/http/require-json.ts";
import { validateBody } from "../../../server/presentation/http/validate-body.ts";
import { registerUserSchema } from "../schemas/register-user.schema.ts";
import type { RegisterUserController } from "../controllers/register-user.controller.ts";

export function createUsersRouter(
  registerUserController: RegisterUserController,
) {
  const router = Router();

  router.post(
    "/",
    requireJson,
    json({ limit: "64kb" }),
    validateBody(registerUserSchema),
    async (request, response) => {
      const body = request.body;
      const user = await registerUserController.handle(body);
      response.status(201).json(user);
    },
  );

  router.all("/", (request, response) => {
    response.set("Allow", "POST").status(405).json({
      error: "Método no permitido",
    });
  });

  return router;
}
