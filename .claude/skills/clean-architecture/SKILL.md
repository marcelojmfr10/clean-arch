---
name: clean-architecture
description: Arquitectura limpia en TypeScript para backend y frontend, con módulos en plural y capas domain / application / infrastructure / presentation. Úsala para crear un módulo nuevo (ej. "agrega un módulo orders"), agregar un caso de uso, repositorio, servicio compartido, endpoint o pantalla, decidir dónde va un archivo o cómo se nombra, y para revisar o auditar que el código respete la regla de dependencias, la inversión de dependencias y las convenciones de directorios y nombres.
---

# Arquitectura limpia

Esta skill describe una arquitectura que se aplica igual en **backend** y en **frontend**: los mismos módulos, las mismas cuatro capas, las mismas carpetas y los mismos nombres. Solo cambian dos cosas según el proyecto: qué hay dentro de `presentation` y qué tecnología implementa `infrastructure`.

**La fuente de verdad es el código existente del proyecto**: antes de crear cualquier archivo, abre un archivo hermano del mismo tipo y copia su forma (ubicación, nombre, imports, estructura de la clase). Las plantillas de `references/` salen de un backend de referencia (`clean-backend`); úsalas cuando el proyecto todavía no tenga un hermano que copiar.

## Paso 0 — Reconocer el proyecto (siempre, antes de crear o auditar)

1. **Tipo de proyecto.** Mira `package.json` y `src/`:
   - **Backend**: dependencias como `express`, `fastify`, `hono`, `@nestjs/*`, o un `src/server/`.
   - **Frontend**: dependencias como `react`, `vue`, `@angular/core`, `svelte`, `solid-js`, o un `index.html` / `vite.config.*` con plugin de framework.
   - Si no está claro, pregunta.
2. **Composition root** (el único lugar donde se hace `new` de implementaciones concretas). **No asumas su nombre ni su ubicación: detéctalo.**
   - Glob `src/**/*.composition.{ts,tsx}`.
   - Grep `new \w+(Repository|Generator|Client|Service)\(` en `src/` y mira en qué archivo se concentran.
   - Revisa el punto de entrada (`src/main.ts(x)`, `src/index.ts(x)`, `src/app.*`, `bootstrap`, providers del framework).
   - **Si no encuentras uno, no lo crees por tu cuenta: pregunta al usuario dónde se arman las dependencias** y usa esa respuesta durante toda la tarea.
3. **Subcarpetas de `presentation`** que ya usa el proyecto (backend: `controllers`, `routes`, `schemas`; frontend: las que haya, ej. `components`, `pages`, `hooks`). Si el módulo es el primero del proyecto y no hay referencia, pregunta.

## Principios innegociables (backend y frontend)

1. **Regla de dependencias**

   ```
   domain  ←  application  ←  infrastructure / presentation
   ```

   - `domain` no importa nada fuera de `domain` (salvo `src/shared/domain`). Ni frameworks, ni librerías, ni `node:*`, ni APIs del navegador.
   - `application` importa solo de `domain`.
   - Solo `infrastructure` y `presentation` conocen herramientas externas.
   - `presentation` **no importa de `infrastructure`**: recibe los casos de uso ya armados.

2. **Inversión de dependencias**
   - La abstracción (interfaz) vive en `domain`: repositorios en `<modulo>/domain/repositories`, servicios en `shared/domain/services`.
   - La implementación vive en `infrastructure` y declara `implements <Interfaz>`.
   - Casos de uso (y controllers en backend) reciben sus dependencias **por constructor** y las importan con `import type`.
   - El constructor de un caso de uso recibe **un único objeto** que desestructura, tipado con `<Accion>UseCaseDependencies`; nunca argumentos posicionales, aunque tenga una sola dependencia.
   - Las implementaciones concretas solo se instancian en el **composition root detectado** (y en las composiciones de módulo `*.composition.ts`, si el proyecto las usa) o en `tests/`.

3. **TypeScript estricto con `erasableSyntaxOnly`**: sin parameter properties (`constructor(private readonly x: X)`), sin `enum`, sin `namespace`. Declara el campo y asígnalo en el cuerpo del constructor. Para conjuntos de valores usa `as const` + union.

4. **Imports**: relativos, con extensión explícita (`.ts`, `.tsx`) cuando el proyecto la usa, sin barriles `index.ts`. `import type` para todo lo que solo se usa como tipo. Si el proyecto (típico en frontend con bundler) no usa extensión, sigue lo que ya hace el proyecto.

5. **Idioma**: identificadores, carpetas y archivos en **inglés**. Mensajes de error, READMEs, comentarios y descripciones de test en **español**.

6. **Cada carpeta lleva su `README.md`** corto, en español, explicando qué contiene y por qué existe.

## Qué referencia leer

| Necesito… | Lee |
|---|---|
| Saber dónde va un archivo o qué propósito tiene una carpeta | [references/structure.md](references/structure.md) |
| Saber cómo se llama un archivo, clase o función exportada | [references/naming.md](references/naming.md) |
| Código base de entidad, repositorio, caso de uso, error, servicio o composition root | [references/patterns.md](references/patterns.md) |
| Trabajar en un **frontend** (presentation, repositorios HTTP, composition root) | [references/frontend.md](references/frontend.md) |
| Trabajar la capa HTTP de un **backend** (controllers, routes, schemas, server) o cambiar Express / Zod | [references/http-adapter.md](references/http-adapter.md) |
| Escribir tests | [references/testing.md](references/testing.md) |
| Revisar o auditar el código | [references/audit-checklist.md](references/audit-checklist.md) |

## Flujo A — Agregar un módulo nuevo

Un módulo es un contexto de negocio, en **plural** (`users`, `payments`, `orders`), con el **mismo nombre en backend y frontend**. Construye siempre **de adentro hacia afuera**:

1. **Paso 0** (tipo de proyecto, composition root, subcarpetas de `presentation`).
2. **Carpetas + README** (lee `structure.md`):
   ```
   src/<modulo>/README.md
   src/<modulo>/domain/{README.md, entities/README.md, repositories/README.md}
   src/<modulo>/application/{README.md, use-cases/README.md}
   src/<modulo>/infrastructure/{README.md, repositories/README.md}
   src/<modulo>/presentation/README.md + una carpeta con README por cada subcarpeta de presentation
   ```
3. **Entidad** `domain/entities/<entidad>.entity.ts`: constructor privado, `static create` que normaliza y valida lanzando `ValidationError`, campos `readonly`, `Object.freeze(this)`, interfaz `Create<Entidad>Data`.
4. **Interfaz de repositorio** `domain/repositories/<entidad>.repository.ts`: métodos del negocio (`findById`, `save`), nunca de la herramienta (`query`, `get`, `post`).
5. **Implementación(es)** en `infrastructure/repositories/`:
   - Backend: `in-memory.<entidad>-repository.ts` (y luego la de base de datos).
   - Frontend: `http.<entidad>-repository.ts` (cliente HTTP al backend) + `in-memory.<entidad>-repository.ts` para tests y desarrollo sin backend.
6. **Casos de uso** `application/use-cases/<accion>.use-case.ts`: una clase por acción, un único `async execute`, dependencias como interfaces en un único objeto (`<Accion>UseCaseDependencies`) que el constructor desestructura. Orquestan; las reglas viven en la entidad.
7. **Presentation**:
   - Backend: schemas → controllers → routes (lee `http-adapter.md`).
   - Frontend: componentes / vistas en las subcarpetas del proyecto, que reciben los casos de uso ya armados (lee `frontend.md`).
8. **Cableado en el composition root detectado** en el Paso 0, respetando su orden y secciones (`// repositorios`, `// servicios`, `// casos de uso`, …). Si el proyecto usa composición por módulo (`src/<modulo>/<modulo>.composition.ts`), las piezas del módulo van ahí y el root solo monta el módulo; un módulo nuevo lleva su propio `<modulo>.composition.ts`. Si no existe composition root, se pregunta; no se inventa.
9. **Tests** espejando `src/` en `tests/`: entidad, cada repositorio y cada caso de uso (lee `testing.md`).
10. Actualiza el `README.md` raíz si documenta la API, las pantallas o el estado del proyecto.
11. Ejecuta los tests del proyecto (`npm test`) y no des el trabajo por terminado si fallan.

Si un error nuevo no encaja en `ValidationError` / `ConflictError` / `NotFoundError`, agrégalo a `src/shared/domain/errors/domain.errors.ts` y tradúcelo donde corresponda: en backend, en el manejador de errores HTTP; en frontend, en los repositorios HTTP (respuesta → error de dominio) y en `presentation` (error → mensaje en pantalla).

## Flujo B — Agregar una pieza suelta

- **Caso de uso**: caso de uso + su entrada en `presentation` + cableado en la composición de su módulo (o en el composition root si el proyecto no tiene composición por módulo) + test.
- **Nuevo método de repositorio**: agrégalo a la interfaz en `domain` y a **todas** sus implementaciones (in-memory, http, base de datos); test en cada una.
- **Nueva implementación de repositorio** (ej. Postgres, HTTP, localStorage): `infrastructure/repositories/<tecnologia>.<entidad>-repository.ts` con `implements`; solo cambia la composición del módulo (o el composition root). `domain` y `application` no se tocan.
- **Servicio transversal** (ej. reloj, generador de ids, almacenamiento de sesión): interfaz en `src/shared/domain/services/<entidad>.<rol>.ts`, implementación en `src/shared/infrastructure/services/<tecnologia>.<entidad>-<rol>.ts`, inyección por constructor. Si solo lo usa un módulo, va dentro de ese módulo con la misma forma.
- **Endpoint (backend)** o **pantalla / componente (frontend)**: ver `http-adapter.md` o `frontend.md`.

## Flujo C — Auditar

1. Paso 0.
2. Sigue `references/audit-checklist.md` regla por regla usando Grep/Glob sobre `src/` y `tests/`; aplica las secciones de backend o frontend según el tipo de proyecto.
3. Reporta cada hallazgo como: `ruta:línea — regla incumplida — corrección propuesta`, agrupado por severidad (**bloqueante**: rompe la regla de dependencias o la inversión de dependencias; **convención**: nombres, ubicación, README, idioma; **cobertura**: falta de tests).
4. **No modifiques código** durante una auditoría salvo que el usuario lo pida.

## Checklist antes de terminar

1. ¿El archivo está en la capa correcta y respeta la regla de dependencias?
2. ¿El nombre sigue `naming.md` y la clase coincide con el archivo?
3. ¿Las dependencias entran por constructor como interfaz de `domain` (`import type`) y solo se instancian en el composition root o en la composición del módulo? ¿Los casos de uso las reciben en un único objeto?
4. ¿`presentation` evita importar de `infrastructure`?
5. ¿Cada carpeta nueva tiene su `README.md`?
6. ¿Hay test en `tests/` espejando la ruta y pasan los tests?
