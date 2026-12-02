import { Router } from "express";

export function createPublicRouter() {
  const router = Router();

  router.get("/", (request, response) => {
    response.json({
      message: "Hola mundo",
    });
  });

  return router;
}
