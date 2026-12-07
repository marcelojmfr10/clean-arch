# AGENTS.md

Backend en TypeScript con **arquitectura limpia**. Este archivo describe las convenciones **que ya existen en el repositorio**. Antes de crear cualquier archivo nuevo, busca un archivo hermano del mismo tipo y cópiale la forma: nombre, ubicación, estilo de import y estructura de la clase.

Para crear módulos, agregar piezas o auditar el código, usa la skill local **`clean-architecture`** (`.claude/skills/clean-architecture/`), que tiene plantillas de cada tipo de archivo, el propósito de cada carpeta y un checklist de auditoría.

## Stack

- Node >= 24 (ejecuta TypeScript directamente, sin compilar), ESM (`"type": "module"`), TypeScript 5.8 en modo `strict` con `noEmit`.
- API HTTP con **Express 5**; validación de entrada con **Zod**. Ambos se usan solo en `presentation`.
- Tests con **Vitest** (`npm test`, `npm run test:watch`).
- Persistencia: usuarios, pagos y productos se guardan en **SQLite** con `better-sqlite3` (archivo `data/clean-database.db`, ignorado en git), cada uno en su tabla. Hay una sola conexión `Database`, creada en `app.composition.ts` y pasada a la composición de cada módulo, que la inyecta por constructor a su repositorio `Sqlite*`; las versiones en memoria se conservan para pruebas; en los tests se usa `new Database(":memory:")`.
- Scripts: `npm start` (`node src/main.ts`), `npm run dev` (con `--watch`). `typecheck` sigue vacío en `package.json`.

## Estructura de carpetas

```
src/
  main.ts                    # punto de entrada: solo levanta el servidor (PORT, por defecto 3000)
  app.composition.ts         # composition root: crea lo compartido (Database, idGenerator) y monta los módulos
  <modulo>/                  # ej. users, payments (plural)
    <modulo>.composition.ts  # arma las piezas del módulo y devuelve su Router
    domain/
      entities/
      repositories/          # SOLO interfaces
    application/
      use-cases/
    infrastructure/
      repositories/          # implementaciones concretas
    presentation/
      controllers/           # uno por caso de uso
      routes/                # router del módulo
      schemas/               # validación de entrada con Zod
  server/                    # infraestructura HTTP común a todos los módulos
    presentation/
      config/                # creación de la app Express
      http/                  # middlewares: error-handler, require-json, validate-body
      routes/                # rutas que no son de ningún módulo (GET /)
  shared/                    # código transversal a varios módulos
    domain/
      errors/
      services/              # interfaces de servicios (ej. IdGenerator)
    infrastructure/
      services/              # implementaciones (ej. CryptoIdGenerator)
tests/                       # espeja exactamente el árbol de src/
  <modulo>/<capa>/<carpeta>/<archivo>.test.ts
```

Reglas de ubicación:

- Un **módulo** por contexto de negocio (`users`, `payments`), en plural, y dentro siempre las cuatro capas: `domain`, `application`, `infrastructure`, `presentation`.
- Las subcarpetas de cada capa van en plural (`entities`, `repositories`, `use-cases`, `controllers`, `routes`, `schemas`, `errors`, `services`).
- Lo que sirve a más de un módulo vive en `src/shared/<capa>/...`, nunca en un módulo concreto.
- Lo que configura el servidor HTTP o sirve a todas las rutas (middlewares, traducción de errores) vive en `src/server/presentation/...`.
- **Cada carpeta lleva su `README.md`** corto, en español, explicando qué contiene y por qué existe. Si creas una carpeta nueva, crea también su README con ese mismo tono.

## La regla de dependencias

```
domain  ←  application  ←  infrastructure / presentation
```

- `domain` **no importa nada** fuera de `domain` (incluido `src/shared/domain`). Ni Express, ni Zod, ni `node:*`, ni driver de base de datos.
- `application` importa solo de `domain` (entidades, interfaces de repositorio y de servicio, errores).
- `infrastructure` y `presentation` son las únicas capas que conocen herramientas externas.
- Nunca importes de `infrastructure` o `presentation` desde `domain` o `application`. Si un caso de uso "necesita" algo concreto, lo que falta es una interfaz en `domain`.

## Inversión de dependencias (obligatorio)

Cada vez que crees un caso de uso, un repositorio o un servicio:

1. **La abstracción se define en `domain`.** La interfaz del repositorio vive en `src/<modulo>/domain/repositories/<entidad>.repository.ts` y se escribe en términos del negocio (`findByEmail`, `findByReference`, `save`), no de la herramienta (`query`, `insertOne`). Las interfaces de servicios compartidos viven en `src/shared/domain/services/`.
2. **La implementación vive en `infrastructure`** y declara `implements <Interfaz>`.
3. **El caso de uso depende de la interfaz, nunca de la implementación**, y la recibe por constructor en **un único objeto** que desestructura, tipado con `<Accion>UseCaseDependencies` (exportada en el mismo archivo, antes de la clase). Nunca argumentos posicionales, aunque haya una sola dependencia:

```ts
import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../shared/domain/services/id.generator.ts";
import {
  User,
  type CreateUserData,
} from "../../domain/entities/user.entity.ts";
import type { UserRepository } from "../../domain/repositories/user.repository.ts";

export interface RegisterUserUseCaseDependencies {
  repository: UserRepository;
  idGenerator: IdGenerator;
}

export class RegisterUserUseCase {
  private readonly repository: UserRepository;
  private readonly idGenerator: IdGenerator;

  constructor({ repository, idGenerator }: RegisterUserUseCaseDependencies) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(input: Omit<CreateUserData, "id">): Promise<User> {
    const user = User.create({ ...input, id: this.idGenerator.generate() });

    if (await this.repository.findByEmail(user.email)) {
      throw new ConflictError("El email ya está registrado");
    }

    await this.repository.save(user);

    return user;
  }
}
```

4. **Nunca instancies una implementación dentro de un caso de uso, controller o router** (`new InMemoryUserRepository()` dentro de `execute` está prohibido). El armado de dependencias se hace **solo** en archivos `*.composition.ts` (`src/app.composition.ts` y `src/<modulo>/<modulo>.composition.ts`) o en los tests.
5. La interfaz se importa con `import type`; así no queda ninguna dependencia en tiempo de ejecución desde `application` hacia fuera.

Esto es lo que permite cambiar memoria → base de datos sin tocar `domain` ni `application`: se escribe otra clase en `infrastructure` y se cambia una línea de `<modulo>.composition.ts`.

## Composition root

El armado está repartido en dos niveles, para que el archivo raíz no crezca con cada caso de uso:

- **`src/app.composition.ts`** exporta `createApp()`. Solo crea lo compartido entre módulos, con un comentario por sección: `// infraestructura compartida` (la conexión `Database`) → `// servicios` (`idGenerator`, una sola instancia reutilizada) → `// rutas de la app`. Monta cada módulo con `router.use("/<modulo>", create<Modulo>Module({ database, idGenerator }))` y devuelve `createExpressApp(router)`.
- **`src/<modulo>/<modulo>.composition.ts`** exporta `create<Modulo>Module(deps: <Modulo>ModuleDependencies): Router`. Recibe lo compartido como objeto (tipado con interfaces de `domain` cuando existen, p. ej. `IdGenerator`) e instancia, en este orden y con un comentario por sección: `// repositorios` → `// casos de uso` → `// controllers` → `// rutas del módulo`, devolviendo `create<Modulo>Router(...)`.

Agregar un caso de uso toca solo la composición de su módulo; agregar un módulo nuevo es un import y un `router.use(...)` en `app.composition.ts`. `src/main.ts` solo llama a `createApp().listen(...)`.

## Convención de nombres de archivo

Todo en minúsculas. Segmentos separados por `.`; el último segmento antes de `.ts` indica el rol. Dentro de un segmento, varias palabras van en kebab-case.

| Tipo | Patrón | Ejemplo real |
|---|---|---|
| Entidad | `<entidad>.entity.ts` | `user.entity.ts` |
| Interfaz de repositorio | `<entidad>.repository.ts` | `user.repository.ts` |
| Caso de uso | `<accion>.use-case.ts` | `register-user.use-case.ts` |
| Implementación de repositorio | `<tecnologia>.<entidad>-repository.ts` | `in-memory.user-repository.ts` |
| Interfaz de servicio | `<entidad>.<rol>.ts` | `id.generator.ts` |
| Implementación de servicio | `<tecnologia>.<entidad>-<rol>.ts` | `crypto.id-generator.ts` |
| Controller | `<accion>.controller.ts` (misma acción que su caso de uso) | `register-user.controller.ts` |
| Rutas de un módulo | `<entidad>.routes.ts` | `user.routes.ts` |
| Composición de un módulo | `<modulo>.composition.ts` (en la raíz del módulo) | `users.composition.ts` |
| Schema de entrada | `<accion>.schema.ts` | `register-user.schema.ts` |
| Configuración del servidor | `<herramienta>.config.ts` | `express.config.ts` |
| Middleware HTTP | `<accion>.ts` | `validate-body.ts`, `require-json.ts`, `error-handler.ts` |
| Rutas sin módulo | `<grupo>.routes.ts` | `public.routes.ts` |
| Errores | `<grupo>.errors.ts` | `domain.errors.ts` |
| Test | `<mismo nombre>.test.ts` | `user.entity.test.ts` |

Las clases van en `PascalCase` y corresponden al archivo: `User`, `UserRepository`, `RegisterUserUseCase`, `InMemoryUserRepository`, `RegisterUserController`. Funciones y constantes exportadas en `camelCase`: `createUsersRouter`, `createUsersModule` (con su tipo `UsersModuleDependencies`), `registerUserSchema` (con su tipo `RegisterUserInput`), `createExpressApp`, `validateBody`.

## Convención de imports

- Rutas **relativas** con **extensión `.ts` explícita** (`allowImportingTsExtensions`). No hay alias de path.
- `verbatimModuleSyntax` está activo: usa `import type` para todo lo que solo se use como tipo (interfaces, entidades usadas únicamente como tipo, casos de uso dentro de controllers, controllers dentro de routes, tipos `*Input`) y `import` normal cuando necesitas el valor en runtime (`User.create(...)`). En un mismo import se puede mezclar: `import { User, type CreateUserData } from "..."`.
- Sin `index.ts` de barril: se importa directo del archivo.

## Patrones de código

**Entidades** — constructor privado que recibe un objeto, factory estático `create(input: Create<Entidad>Data)`, campos `readonly`, normalización y validación dentro de `create` lanzando `ValidationError`, y `Object.freeze(this)` para que sean inmutables. Los valores permitidos se declaran con `as const` y un tipo union derivado. Los normalizadores reutilizables son métodos estáticos (`User.normalizedEmail`, `Payment.normalizedId`):

```ts
const userRoles = ["user", "admin", "sales"] as const;
export type UserRole = (typeof userRoles)[number];

export interface CreateUserData {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
}

export class User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;

  private constructor(user: { id: string; name: string; email: string; role: UserRole }) {
    // asignar cada campo
    Object.freeze(this);
  }

  static create(input: CreateUserData): User {
    // trim / toLowerCase, valores por defecto, y lanzar ValidationError si algo no cumple
  }

  static normalizedEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
```

**Repositorios** — la interfaz devuelve `Promise<Entidad | undefined>` cuando no encuentra (sin lanzar). La implementación en memoria guarda en un `Map` de instancia (sin estado global) y protege la unicidad con `ConflictError`.

**Casos de uso** — una clase por acción, un único método público `execute`, siempre `async`, que devuelve la entidad, una lista o `void`. La entrada se tipa derivando de `Create<Entidad>Data` (`Pick` / `Omit`). Primero crea la entidad (o normaliza la clave con su helper estático) y luego consulta el repositorio. Reúne los pasos; no contiene reglas de negocio que correspondan a la entidad. "No encontrado" se lanza como `NotFoundError`.

**Controllers** — uno por caso de uso. Reciben el caso de uso por constructor (`import type`) y exponen `async handle(...)`. No conocen `request`/`response` ni códigos HTTP: reciben datos ya validados y los pasan explícitamente al caso de uso.

**Schemas** — `z.object({...}, { error: "El cuerpo debe de ser un JSON" })` con mensajes en español, y `export type <Accion>Input = z.infer<typeof <accion>Schema>`. Validan **tipo y forma**; las reglas de significado (monto > 0, UUID válido) viven en la entidad.

**Routes** — función fábrica `create<Modulo>Router(...controllers)` que devuelve un `Router`. Los `POST` usan `requireJson`, `json({ limit: "64kb" })` y `validateBody(schema)`. Responden `201` al crear y `200` al consultar, y cierran con `router.all("/")` → `405` con cabecera `Allow`. No llevan `try/catch`: Express 5 propaga los errores de handlers `async` al `errorHandler`.

**Errores** — clases propias en `src/shared/domain/errors/domain.errors.ts` (`ValidationError`, `ConflictError`, `NotFoundError`), que extienden `Error`. Se lanzan desde `domain` y `application`. La traducción a HTTP ocurre **solo** en `src/server/presentation/http/error-handler.ts`: `ValidationError → 400`, `NotFoundError → 404`, `ConflictError → 409`, cuerpo JSON inválido `400`, cuerpo grande `413`, codificación no soportada `415`, resto `500`. Toda respuesta de error tiene la forma `{ "error": "<mensaje>" }`. Si agregas un error nuevo, mapéalo también ahí. No uses errores de librerías de terceros en las capas internas.

**`erasableSyntaxOnly: true`** — importante: **no se pueden usar parameter properties** (`constructor(private readonly repo: X)`), ni `enum`, ni `namespace`. Declara el campo y asígnalo en el cuerpo del constructor, como hace `RegisterUserUseCase`. Para conjuntos de valores usa `as const` o unions de literales.

## Tests

- Viven en `tests/`, espejando la ruta de `src/`, con sufijo `.test.ts`. No se ponen tests junto al código.
- `describe` + `test` (no `it`). `test.each` para tablas de casos.
- Los nombres de los tests se escriben **en español**, describiendo el comportamiento ("rechaza el correo sin @", "no comparte estado entre instancias").
- Código asíncrono con `await expect(...).resolves` / `.rejects.toThrow(new ConflictError("..."))`.
- `beforeEach` para reconstruir el sujeto cuando tiene estado.
- Los casos de uso se prueban inyectando una implementación de `infrastructure` (o un doble que cumpla la interfaz, como `createRepositorySpy()` con `vi.fn` o `createIdGeneratorStub(...ids)`), nunca con `vi.mock` ni tocando la implementación real desde dentro.
- Como mínimo llevan test cada entidad, cada repositorio, cada servicio de infraestructura y cada caso de uso.

## Idioma

Identificadores, nombres de carpeta y de archivo **en inglés**. Mensajes de error, READMEs, comentarios y descripciones de test **en español**.

## Checklist antes de dar algo por terminado

1. ¿El archivo está en la capa correcta y respeta la regla de dependencias?
2. ¿El nombre sigue el patrón de la tabla y la clase coincide?
3. ¿Las dependencias entran por constructor y como interfaz de `domain`, y solo se instancian en archivos `*.composition.ts`? ¿Los casos de uso las reciben en un único objeto?
4. ¿Los imports llevan `.ts` y usan `import type` donde toca?
5. ¿Creaste el `README.md` si agregaste una carpeta?
6. ¿Hay test en `tests/` espejando la ruta, y pasa `npm test`?
7. Si agregaste un endpoint, ¿actualizaste la tabla **API** del `README.md` raíz?
