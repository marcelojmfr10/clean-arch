# Convención de nombres

## Reglas generales

- Archivos y carpetas **en minúsculas** y **en inglés**.
- El nombre de archivo se divide en segmentos separados por `.`; **el último segmento antes de `.ts` indica el rol** (`entity`, `repository`, `use-case`, `controller`, `routes`, `schema`, `errors`, `config`…).
- Dentro de un segmento, varias palabras van en **kebab-case** (`find-payment-by-id`, `in-memory`, `id-generator`).
- **Plural** para módulos (`payments`) y para las subcarpetas de cada capa (`entities`, `repositories`, `use-cases`, `controllers`, `routes`, `schemas`, `errors`, `services`). Las capas (`domain`, `application`, `infrastructure`, `presentation`) quedan en singular.
- **Singular** para la entidad dentro del nombre de archivo (`payment.entity.ts`, `payment.routes.ts`).
- Las clases van en `PascalCase` y **corresponden al archivo**: kebab-case → PascalCase, sumando el rol cuando el rol forma parte del nombre de la clase.
- Funciones y constantes exportadas en `camelCase`.

## Tabla por rol

Las filas sin marca valen para backend y frontend. Las de controller, routes, schema, configuración del servidor y middleware HTTP son del backend; las marcadas _(frontend)_ son del frontend. En frontend, cuando el framework exige un nombre de archivo para funcionar (rutas basadas en archivos como `page.tsx`), manda el framework en esos archivos.

| Rol | Ubicación | Patrón de archivo | Ejemplo real | Exporta |
|---|---|---|---|---|
| Entidad | `<modulo>/domain/entities/` | `<entidad>.entity.ts` | `payment.entity.ts` | `class Payment`, `interface CreatePaymentData`, `type PaymentStatus` |
| Interfaz de repositorio | `<modulo>/domain/repositories/` | `<entidad>.repository.ts` | `payment.repository.ts` | `interface PaymentRepository` |
| Implementación de repositorio | `<modulo>/infrastructure/repositories/` | `<tecnologia>.<entidad>-repository.ts` | `in-memory.payment-repository.ts` | `class InMemoryPaymentRepository` |
| Caso de uso | `<modulo>/application/use-cases/` | `<accion>.use-case.ts` | `find-payment-by-id.use-case.ts` | `class FindPaymentByIdUseCase`, `interface FindPaymentByIdUseCaseDependencies` |
| Controller | `<modulo>/presentation/controllers/` | `<accion>.controller.ts` (mismo `<accion>` que su caso de uso) | `create-payment.controller.ts` | `class CreatePaymentController` |
| Rutas del módulo | `<modulo>/presentation/routes/` | `<entidad>.routes.ts` | `payment.routes.ts` | `function createPaymentsRouter(...)` (nombre del módulo en plural) |
| Schema de entrada | `<modulo>/presentation/schemas/` | `<accion>.schema.ts` | `create-payment.schema.ts` | `const createPaymentSchema`, `type CreatePaymentInput` |
| Interfaz de servicio | `shared/domain/services/` | `<entidad>.<rol>.ts` | `id.generator.ts` | `interface IdGenerator` |
| Implementación de servicio | `shared/infrastructure/services/` | `<tecnologia>.<entidad>-<rol>.ts` | `crypto.id-generator.ts` | `class CryptoIdGenerator` |
| Errores | `shared/domain/errors/` | `<grupo>.errors.ts` | `domain.errors.ts` | `class ValidationError`, `ConflictError`, `NotFoundError` |
| Configuración del servidor | `server/presentation/config/` | `<herramienta>.config.ts` | `express.config.ts` | `function createExpressApp(router)` |
| Middleware HTTP | `server/presentation/http/` | `<accion>.ts` | `require-json.ts`, `validate-body.ts`, `error-handler.ts` | `const requireJson`, `function validateBody`, `const errorHandler` |
| Rutas sin módulo | `server/presentation/routes/` | `<grupo>.routes.ts` | `public.routes.ts` | `function createPublicRouter()` |
| Composition root | Se detecta en cada proyecto | `<nombre>.composition.ts` si el proyecto no impone otro | `app.composition.ts` (backend de referencia) | `function createApp()` / `createDependencies()` |
| Composición de módulo | `<modulo>/` (raíz del módulo) | `<modulo>.composition.ts` | `users.composition.ts` | `function createUsersModule(deps: UsersModuleDependencies)` |
| Entrada | `src/` | La del runtime o framework | `main.ts` | — |
| Repositorio HTTP _(frontend)_ | `<modulo>/infrastructure/repositories/` | `http.<entidad>-repository.ts` | `http.payment-repository.ts` | `class HttpPaymentRepository` |
| Utilidad HTTP _(frontend)_ | `shared/infrastructure/http/` | `<accion>.ts` | `to-domain-error.ts` | `function toDomainError` |
| Pieza de UI _(frontend)_ | `<modulo>/presentation/<rol en plural>/` | `<nombre>.<rol>.<ext>` | `payment-list.component.tsx`, `payments.page.tsx`, `use-payments.hook.ts` | Lo que pida el framework (componente, hook, composable) |
| Test | `tests/` espejando `src/` | `<mismo nombre>.test.ts` | `payment.entity.test.ts` | — |

## Nombres de acción (`<accion>`)

Verbo + objeto, en kebab-case, describiendo la acción del negocio:

- Crear: `create-payment`, `register-user` (usa el verbo del negocio si existe: *registrar* un usuario).
- Buscar uno: `find-<entidad>-by-<campo>` → `find-payment-by-id`, `find-user-by-email`.
- Listar: `find-all-<modulo>` → `find-all-payments`.
- Otras: `cancel-payment`, `refund-payment`, `update-user-role`.

La misma `<accion>` se repite en caso de uso, controller y schema:

```
application/use-cases/create-payment.use-case.ts   → CreatePaymentUseCase
presentation/controllers/create-payment.controller.ts → CreatePaymentController
presentation/schemas/create-payment.schema.ts      → createPaymentSchema / CreatePaymentInput
```

## Nombres dentro del código

| Qué | Convención | Ejemplo |
|---|---|---|
| Datos de creación de la entidad | `Create<Entidad>Data` | `CreatePaymentData` |
| Valores permitidos | `const <entidad><Campos> = [...] as const` + `type <Entidad><Campo>` | `paymentStatuses` / `PaymentStatus` |
| Normalizadores estáticos | `normalized<Campo>` | `Payment.normalizedId`, `User.normalizedEmail` |
| Dependencias de un caso de uso | `<Accion>UseCaseDependencies` | `CreatePaymentUseCaseDependencies` |
| Campo del repositorio en un caso de uso | `repository` | `private readonly repository: PaymentRepository` |
| Campo del caso de uso en un controller | `<accion>UseCase` en camelCase | `createPaymentUseCase` |
| Métodos de repositorio | términos del negocio | `findById`, `findByReference`, `findByEmail`, `findAll`, `save` |
| Variables en el composition root | `<nombreClase>` en camelCase | `paymentRepository`, `createPaymentUseCase`, `createPaymentController` |
