# Backend: capa HTTP adaptable

Solo aplica a proyectos backend. Para frontend, ver [frontend.md](frontend.md).

El **núcleo** (`domain`, `application`, `infrastructure`, `shared`) es fijo e independiente de la herramienta HTTP. La implementación de referencia de `presentation` usa **Express 5 + Zod**, pero puede cambiarse sin tocar el núcleo si se respeta este contrato.

## Contrato fijo de `presentation`

| Pieza | Conoce el framework | Responsabilidad |
|---|---|---|
| Controller (`<accion>.controller.ts`) | **No** | Recibe datos ya validados, llama a su caso de uso, devuelve lo que este devuelve. Sin `request`/`response`, sin códigos HTTP. |
| Schema (`<accion>.schema.ts`) | Solo la librería de validación | Describe tipo y forma de la entrada y exporta su tipo inferido (`<Accion>Input`). |
| Routes (`<entidad>.routes.ts`) | Sí | Asocia método + ruta → middlewares → controller, elige el código de éxito (`201`/`200`) y responde `405` con `Allow`. |
| Server (`src/server/presentation/**`) | Sí | Crea la app, `404` de ruta desconocida, lectura del cuerpo, validación genérica y traducción de errores. |
| Composition root (detectado; en el backend de referencia, `app.composition.ts`) | Sí (monta routers) | Crea lo compartido y monta cada módulo. |
| Composición de módulo (`<modulo>.composition.ts`, si existe) | Sí (devuelve el router) | Instancia repositorio, casos de uso y controllers del módulo y llama a `create<Modulo>Router(...)`. |

Invariantes que cualquier adaptador debe mantener:

1. **Única traducción de errores**: `ValidationError → 400`, `NotFoundError → 404`, `ConflictError → 409`, cuerpo inválido `400`, cuerpo grande `413`, tipo/codificación no soportada `415`, resto `500`.
2. **Forma de error**: siempre `{ "error": "<mensaje en español>" }`.
3. `POST`/`PUT`/`PATCH` exigen `Content-Type: application/json` y limitan el cuerpo (64 KiB).
4. La validación de forma ocurre **antes** del controller; la validación de significado ocurre en la **entidad**.
5. Las rutas de cada módulo se construyen con una función fábrica `create<Modulo>Router(...)` que recibe controllers; nadie hace `new` dentro de las rutas.
6. `main.ts` solo arranca; `createApp()` devuelve una app que se puede probar sin abrir un puerto.

## Qué cambia y qué no al sustituir la herramienta

| Archivo | Cambiar Express (p. ej. por Fastify o Hono) | Cambiar Zod (p. ej. por Valibot) |
|---|---|---|
| `domain/**`, `application/**`, `infrastructure/**`, `shared/**` | No cambia | No cambia |
| `presentation/controllers/*.controller.ts` | No cambia | Solo el tipo importado si deja de llamarse `<Accion>Input` (mantenlo igual) |
| `presentation/schemas/*.schema.ts` | No cambia | Se reescribe |
| `presentation/routes/*.routes.ts` | Se reescribe (misma firma de la fábrica) | No cambia |
| `server/presentation/config/<herramienta>.config.ts` | Se reemplaza (ej. `fastify.config.ts` → `createFastifyApp`) | No cambia |
| `server/presentation/http/error-handler.ts` | Se adapta al mecanismo de errores del framework, manteniendo la tabla de códigos | No cambia |
| `server/presentation/http/require-json.ts` | Se adapta (o se usa la opción nativa del framework) | No cambia |
| `server/presentation/http/validate-body.ts` | Se adapta al tipo de middleware | Se adapta al `safeParse` de la nueva librería |
| Composition root | Solo la sección `// rutas de la app` y el `return` | No cambia |
| Tests de entidades, repositorios y casos de uso | No cambian | No cambian |

Si un cambio de herramienta obliga a tocar `domain` o `application`, la frontera está mal: falta una interfaz en `domain`.

## Agregar un endpoint (con Express)

1. Caso de uso en `application/use-cases/` (+ test).
2. Si recibe cuerpo: schema en `presentation/schemas/<accion>.schema.ts`.
3. Controller en `presentation/controllers/<accion>.controller.ts`.
4. Nuevo parámetro en la fábrica `create<Modulo>Router` y la ruta correspondiente; actualiza la cabecera `Allow` del `405` si cambia el conjunto de métodos.
5. Instancia caso de uso y controller en la composición del módulo (`src/<modulo>/<modulo>.composition.ts`) o, si el proyecto no la usa, en el composition root, y pásalo a la fábrica.
6. Agrega la fila a la tabla **API** del `README.md` raíz.
