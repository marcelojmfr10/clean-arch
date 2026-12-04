# Estructura de directorios y propósito de cada archivo

Cada carpeta tiene **un** propósito. Si un archivo no encaja en el propósito de la carpeta, está en el lugar equivocado.

Este archivo describe la estructura **común** (módulos, capas, `shared/`, `tests/`) y la del **backend de referencia** (`clean-backend`). Lo que es solo de backend está marcado así: _(backend)_. Para un frontend, la estructura de módulos y capas es la misma y las diferencias están en [frontend.md](frontend.md).

## Árbol completo (backend de referencia)

```
<raíz>/
  AGENTS.md                    # convenciones canónicas para agentes
  CLAUDE.md                    # apunta a AGENTS.md + recordatorios permanentes
  README.md                    # qué es el proyecto, scripts, API, errores, estructura, estado
  package.json                 # "type": "module", engines node >= 24, scripts test / start / dev
  tsconfig.json                # strict, noEmit, allowImportingTsExtensions, erasableSyntaxOnly, verbatimModuleSyntax
  vitest.config.ts             # environment node, include tests/**/*.test.ts
  src/
    main.ts                    # punto de entrada
    app.composition.ts         # composition root (en este proyecto; en otros, se detecta)
    <modulo>/<modulo>.composition.ts  # composición del módulo: arma sus piezas y devuelve su Router
    <modulo>/                  # un contexto de negocio, en plural (users, payments)
      README.md
      domain/
        README.md
        entities/
          README.md
          <entidad>.entity.ts
        repositories/
          README.md
          <entidad>.repository.ts
      application/
        README.md
        use-cases/
          README.md
          <accion>.use-case.ts
      infrastructure/
        README.md
        repositories/
          README.md
          <tecnologia>.<entidad>-repository.ts
      presentation/
        README.md
        controllers/
          README.md
          <accion>.controller.ts
        routes/
          README.md
          <entidad>.routes.ts
        schemas/
          README.md
          <accion>.schema.ts
    server/                    # (backend) infraestructura HTTP común a todos los módulos
      presentation/
        config/
          express.config.ts
        http/
          error-handler.ts
          require-json.ts
          validate-body.ts
        routes/
          public.routes.ts
    shared/                    # código transversal a varios módulos
      domain/
        errors/
          domain.errors.ts
        services/
          <entidad>.<rol>.ts
      infrastructure/
        services/
          <tecnologia>.<entidad>-<rol>.ts
  tests/                       # espejo exacto de src/
    <modulo>/<capa>/<carpeta>/<archivo>.test.ts
```

## Punto de entrada y composition root

Todo proyecto tiene **un punto de entrada** y **un composition root**, pero su nombre y ubicación dependen del proyecto. **Se detectan** (ver Paso 0 en `SKILL.md`); si no hay composition root, se pregunta al usuario dónde armar las dependencias. No se crea uno por iniciativa propia.

| Rol | Propósito | No debe contener | En el backend de referencia |
|---|---|---|---|
| Punto de entrada | Arranca la aplicación (servidor o montaje de la UI) y lee la configuración del entorno. | Rutas, `new` de repositorios o casos de uso, lógica de negocio. | `src/main.ts`: lee `PORT` (por defecto `3000`), llama a `createApp().listen(...)` y registra el error de arranque (`process.exitCode = 1`). |
| Composition root | **Único** lugar de `src/` (junto con las composiciones de módulo, si el proyecto las usa) donde se hace `new` de implementaciones concretas e inyectan dependencias, en este orden: `// repositorios` → `// servicios` → `// casos de uso` → (backend: `// controllers` → `// rutas de la app`). | Lógica de negocio, validaciones, handlers HTTP, componentes. | `src/app.composition.ts`: exporta `createApp()`, crea la `Database` y el `idGenerator`, monta cada módulo con `router.use("/<modulo>", create<Modulo>Module({ database, idGenerator }))` y devuelve `createExpressApp(router)`. |
| Composición de módulo (opcional; la usa el backend de referencia) | Armar las piezas de **un** módulo: `// repositorios` → `// casos de uso` → `// controllers` → `// rutas del módulo`. Recibe lo compartido por parámetro. | Instancias compartidas entre módulos (conexión, `idGenerator`): llegan desde el root. | `src/<modulo>/<modulo>.composition.ts`: exporta `create<Modulo>Module(deps): Router`. |

## Dentro de un módulo `src/<modulo>/`

Un módulo es un contexto de negocio, en **plural**. Siempre tiene las cuatro capas, aunque alguna quede solo con su README.

### `domain/` — el negocio, sin herramientas

Reúne la entidad y los contratos del módulo. Existe para mantener las reglas independientes de Express, la base de datos o cualquier otra herramienta.

| Carpeta | Propósito | Contiene | No puede contener |
|---|---|---|---|
| `domain/entities/` | Definir los objetos del negocio y las reglas que deben cumplir para ser válidos. | Clase de la entidad, interfaz `Create<Entidad>Data`, tipos union de valores (`PaymentStatus`), helpers estáticos de normalización (`normalizedId`, `normalizedEmail`). | Imports de paquetes externos, `node:*`, acceso a datos, errores de librerías. |
| `domain/repositories/` | Declarar **qué** operaciones de datos necesita el negocio, sin decir cómo se almacenan. | **Solo interfaces** (`export interface <Entidad>Repository`). | Clases, implementaciones, nombres de herramienta (`query`, `insertOne`). |

### `application/` — las acciones

Organiza las acciones que la aplicación puede realizar con el módulo.

| Carpeta | Propósito | Contiene | No puede contener |
|---|---|---|---|
| `application/use-cases/` | Una acción concreta por archivo. Reúne los pasos; las reglas viven en la entidad. | Una clase `<Accion>UseCase` con un único `async execute(...)` que devuelve la entidad, una lista o `void`. | Imports de `infrastructure` o `presentation`, `new` de implementaciones, paquetes externos, reglas que corresponden a la entidad, conocimiento de HTTP. |

### `infrastructure/` — implementaciones concretas

Implementaciones de las dependencias del módulo. Existe para poder cambiar herramientas sin modificar dominio ni casos de uso.

| Carpeta | Propósito | Contiene | No puede contener |
|---|---|---|---|
| `infrastructure/repositories/` | Implementar el contrato de repositorio definido en `domain`. | Clases `<Tecnologia><Entidad>Repository implements <Entidad>Repository`. Backend: `InMemory…` con un `Map` (luego base de datos). Frontend: `Http…` contra el backend + `InMemory…`. | Reglas de negocio nuevas, componentes o rutas. |

### `presentation/` — la entrada externa

Recibe lo que llega de fuera (peticiones HTTP en backend, interacción del usuario en frontend), llama a los casos de uso y prepara la respuesta o la pantalla. Nunca importa de `infrastructure` ni instancia casos de uso.

**Frontend**: las subcarpetas son las del framework del proyecto (ej. `components`, `pages`, `hooks`), en plural y con README; ver [frontend.md](frontend.md).

**Backend** _(backend de referencia)_:

| Carpeta | Propósito | Contiene | No puede contener |
|---|---|---|---|
| `presentation/controllers/` | Recibir los datos **ya validados** y llamar al caso de uso correspondiente. Uno por caso de uso. | Clase `<Accion>Controller` con el caso de uso inyectado y un método `async handle(...)`. | `request`/`response` del framework, validación de forma, reglas de negocio, `new` de casos de uso. |
| `presentation/routes/` | Definir las rutas HTTP del módulo y qué middleware y controller atiende cada una. | Función `create<Modulo>Router(...controllers)` que devuelve un `Router`. Incluye la respuesta `405` con cabecera `Allow`. | Lógica de negocio, `new` de controllers. |
| `presentation/schemas/` | Describir con Zod los cuerpos que aceptan las rutas, para rechazar peticiones mal formadas antes del controller. | `export const <accion>Schema` y `export type <Accion>Input = z.infer<...>`. | Reglas del negocio (esas van en la entidad: el schema valida **tipo/forma**, la entidad valida **significado**). |

## `src/server/` — infraestructura HTTP común _(backend)_

Lo que configura el servidor y sirve a todos los módulos. Solo tiene capa `presentation`. En frontend no existe; su equivalente es el shell de la app (router, layout, providers), descrito en [frontend.md](frontend.md).

| Archivo | Propósito |
|---|---|
| `server/presentation/config/express.config.ts` | `createExpressApp(router)`: crea la app, desactiva `x-powered-by`, monta el router, responde `404 { error: "Ruta no encontrada" }` y registra `errorHandler` al final. |
| `server/presentation/http/error-handler.ts` | **Único** lugar donde los errores de dominio se traducen a HTTP: `ValidationError → 400`, `NotFoundError → 404`, `ConflictError → 409`, errores de lectura de cuerpo (`entity.parse.failed → 400`, `entity.too.large → 413`, charset/encoding → `415`), resto `500`. Siempre `{ error: "<mensaje>" }`. |
| `server/presentation/http/require-json.ts` | Middleware: rechaza con `415` si el `Content-Type` no es `application/json`, antes de leer el cuerpo. |
| `server/presentation/http/validate-body.ts` | `validateBody(schema)`: ejecuta `safeParse`, lanza `ValidationError` con el primer mensaje, y reemplaza `request.body` por los datos tipados. |
| `server/presentation/routes/public.routes.ts` | `createPublicRouter()`: rutas que no pertenecen a ningún módulo (`GET /` de salud). |

Un middleware nuevo común a todos los módulos va en `server/presentation/http/`.

## `src/shared/` — transversal a varios módulos

Lo que usa **más de un módulo**. Nunca se coloca en un módulo concreto algo que otro módulo también necesita.

| Carpeta | Propósito | Contiene |
|---|---|---|
| `shared/domain/errors/` | Errores propios del negocio, para no depender de errores de terceros. Se traducen en `presentation`. | `domain.errors.ts`: `ValidationError`, `ConflictError`, `NotFoundError` (`extends Error`). |
| `shared/domain/services/` | Interfaces de servicios que el dominio necesita pero no le corresponde implementar. | `id.generator.ts` → `interface IdGenerator { generate(): string }`. |
| `shared/infrastructure/services/` | Implementaciones de esos servicios. Parte de `shared` que puede usar `node:*`, APIs del navegador o paquetes. | `crypto.id-generator.ts` → `CryptoIdGenerator implements IdGenerator` con `randomUUID`. |
| `shared/infrastructure/http/` _(frontend)_ | Utilidades HTTP comunes a los repositorios HTTP. | `to-domain-error.ts` → convierte una respuesta fallida en `ValidationError` / `NotFoundError` / `ConflictError`. |
| `shared/presentation/` _(frontend)_ | Componentes de UI reutilizados por varios módulos. | Subcarpetas por rol (`components/`…), sin lógica de negocio. |

Si un servicio solo lo usa un módulo, sigue la misma forma dentro del módulo (`<modulo>/domain/services/` + `<modulo>/infrastructure/services/`), cada carpeta con su README.

## `tests/`

Espejo **exacto** de `src/`: `src/payments/domain/entities/payment.entity.ts` → `tests/payments/domain/entities/payment.entity.test.ts`. No hay tests junto al código ni carpetas `__tests__`. Las carpetas de `tests/` no llevan README.

## README por carpeta

Toda carpeta de `src/` lleva un `README.md` corto, en español, con un título `#` y 1–3 frases que dicen **qué contiene y por qué existe**, mencionando el módulo concreto. Tono de referencia (copiado del módulo `payments`):

```md
# Payments

Módulo del contexto de pagos. Reúne todo lo necesario para crear y consultar pagos, organizado en las capas domain, application, infrastructure y presentation.
```

```md
# Repositorios

Aquí se definen las operaciones del negocio que se necesitan para consultar y guardar pagos, sin decir cómo se almacenan.
Son puramente interfaces y abstracciones.
```

```md
# Use Cases

Cada archivo representa una acción concreta sobre los pagos: crear un pago, buscarlo por su id o listarlos todos. Aquí solo se reúnen los pasos de cada acción; las reglas viven en la entidad.
```

Títulos usados por carpeta: `# <Modulo>`, `# Dominio`, `# Entidades`, `# Repositorios`, `# Application`, `# Use Cases`, `# Infrastructure`, `# Repositorios de Infrastructure`, `# Presentation`, `# Controllers`, `# Routes`, `# Schemas`.

Plantillas para un módulo nuevo (reemplaza `<pagos>`, `<Payment>`, etc.):

| Archivo | Contenido sugerido |
|---|---|
| `<modulo>/README.md` | Módulo del contexto de <pagos>. Reúne todo lo necesario para <crear y consultar pagos>, organizado en las capas domain, application, infrastructure y presentation. |
| `domain/README.md` | Esta carpeta reúne la entidad <Payment> y los contratos que necesita el módulo de <pagos>. Existe para mantener las reglas independientes de Express, la base de datos o cualquier otra herramienta. |
| `domain/entities/README.md` | Aquí se define <el pago> y las reglas que debe cumplir para ser válido: <lista de reglas>. |
| `domain/repositories/README.md` | Aquí se definen las operaciones del negocio que se necesitan para consultar y guardar <pagos>, sin decir cómo se almacenan. Son puramente interfaces y abstracciones. |
| `application/README.md` | Esta carpeta organiza las acciones que la aplicación puede realizar con <los pagos>. |
| `application/use-cases/README.md` | Cada archivo representa una acción concreta sobre <los pagos>: <acciones>. Aquí solo se reúnen los pasos de cada acción; las reglas viven en la entidad. |
| `infrastructure/README.md` | Aquí van las implementaciones concretas de las dependencias del módulo de <pagos>, como el almacenamiento en memoria. Existe para poder cambiar las herramientas sin modificar el dominio ni los casos de uso. |
| `infrastructure/repositories/README.md` | Aquí se implementa el contrato <PaymentRepository> definido en el dominio. Por ahora <los pagos> se guardan en memoria; más adelante se podrá usar una base de datos sin tocar las reglas ni los casos de uso. |
| `presentation/README.md` | Esta carpeta recibe las peticiones HTTP sobre <pagos> y prepara las respuestas de la aplicación. |
| `presentation/controllers/README.md` | Cada controller recibe los datos ya validados de la petición y llama al caso de uso correspondiente. |
| `presentation/routes/README.md` | Aquí se definen las rutas HTTP de <pagos> (<POST /, GET /, GET /:id>) y qué middleware y controller atiende cada una. |
| `presentation/schemas/README.md` | Aquí se describen con zod los cuerpos que aceptan las rutas, para rechazar peticiones mal formadas antes de llegar al controller. |
