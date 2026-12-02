import { createApp } from "./app.composition.ts";

const port = Number(process.env.PORT ?? 3000);

const server = createApp().listen(port, () => {
  console.log(`API running on port: ${port}`);
});

server.on("error", (error) => {
  console.error("No se pudo iniciar el API:", error.message);
  process.exitCode = 1;
});
