# Checklist de auditoría

Recorre las reglas en orden. Usa Grep (ripgrep) y Glob sobre `src/` y `tests/`; confirma cada coincidencia leyendo el archivo antes de reportarla (los patrones son heurísticos).

## Formato del reporte

Agrupa por severidad y escribe una línea por hallazgo:

```
### Bloqueante
- src/orders/application/use-cases/create-order.use-case.ts:3 — application importa de infrastructure — inyectar OrderRepository por constructor con import type

### Convención
- src/orders/domain/entities/ — carpeta sin README.md — crear README en español explicando qué contiene

### Cobertura
- src/orders/application/use-cases/cancel-order.use-case.ts — sin test espejado — crear tests/orders/application/use-cases/cancel-order.use-case.test.ts
```

Termina con un resumen (`N bloqueantes, N de convención, N de cobertura`). **No modifiques archivos** salvo que el usuario lo pida.

## 1. Regla de dependencias — bloqueante

| Regla | Cómo detectarlo |
|---|---|
| `domain` no importa paquetes ni `node:*` | Grep `from "[^.]` en `src/**/domain/**/*.ts` |
| `domain` no importa de otras capas | Grep `/(application|infrastructure|presentation)/` en `src/**/domain/**/*.ts` |
| `application` no importa paquetes ni `node:*` | Grep `from "[^.]` en `src/**/application/**/*.ts` |
| `application` no importa `infrastructure` ni `presentation` | Grep `/(infrastructure|presentation)/` en `src/**/application/**/*.ts` |
| `shared/domain` no importa de `shared/infrastructure` | Grep `infrastructure/` en `src/shared/domain/**/*.ts` |
| Un módulo no importa la capa interna de otro módulo fuera de `domain` | Grep `from "\.\./\.\./\.\./` en `src/<modulo>/**` y revisar que solo apunten a `shared/` o `server/` |

## 2. Inversión de dependencias — bloqueante

| Regla | Cómo detectarlo |
|---|---|
| Existe un único composition root (más, si el proyecto las usa, una composición por módulo en `src/<modulo>/<modulo>.composition.ts`) | Paso 0 de `SKILL.md`. Si no se encuentra, repórtalo como hallazgo y pregunta dónde debería estar; no lo crees |
| Ningún `new` de implementaciones fuera del composition root | Grep `new (InMemory|Http|Crypto|Postgres|Mongo|Prisma|LocalStorage)\w*` en `src/` y descartar el composition root detectado y los `*.composition.ts` de módulo |
| Casos de uso y controllers reciben dependencias por constructor | Leer cada `*.use-case.ts` / `*.controller.ts`: campos `private readonly`, asignados en el constructor |
| Las dependencias se tipan con la interfaz de `domain`, no con la clase concreta | Grep `: InMemory\w+` en `src/**/application/**` y `src/**/presentation/**` |
| Toda implementación declara `implements` | Grep archivos `*-repository.ts` y `infrastructure/services/*.ts` sin `implements` |
| Las interfaces de repositorio usan lenguaje del negocio | Grep `\b(query|insertOne|select|execute)\(` en `src/**/domain/repositories/*.ts` |

## 3. Sintaxis TypeScript — bloqueante

| Regla | Cómo detectarlo |
|---|---|
| Sin parameter properties | Grep `constructor\([^)]*(private|public|protected|readonly) ` |
| Sin `enum` | Grep `^\s*(export )?(const )?enum ` |
| Sin `namespace` | Grep `^\s*(export )?namespace ` |
| Imports con extensión `.ts` (si el proyecto la usa; muchos frontends con bundler no la usan: sigue al proyecto) | Grep `from "\.[^"]*"` y descartar los que terminan en `.ts"` (o Grep `from "\.[^"]*[^s]"`, que encuentra los que no terminan en `s`) |
| Sin barriles | Glob `src/**/index.ts` |
| `import type` para lo que solo es tipo | Para interfaces (`*Repository`, `IdGenerator`, `*Input`, `*Controller` en routes, `*UseCase` en controllers) Grep `^import \{[^}]*(Repository|Generator|Input|Controller|UseCase)\b` sin `type` y revisar. `npx tsc --noEmit` también lo detecta por `verbatimModuleSyntax`. |

## 4. Ubicación y estructura — convención

| Regla | Cómo detectarlo |
|---|---|
| Cada módulo tiene las cuatro capas | Para cada `src/<modulo>/` (excepto `shared`, `server`), Glob `domain`, `application`, `infrastructure`, `presentation` |
| `domain/repositories` solo tiene interfaces | Grep `class ` en `src/**/domain/repositories/*.ts` |
| Subcarpetas de capa en plural | Glob directorios; comparar con `structure.md` (`entities`, `repositories`, `use-cases`, `controllers`, `routes`, `schemas`, `services`, `errors`) |
| Código transversal en `shared/` | Un archivo importado desde dos módulos distintos que vive dentro de uno de ellos |
| Middlewares comunes en `server/presentation/http/` | Middlewares definidos dentro de un módulo y usados por otro |
| Cada carpeta dentro de `src/` tiene `README.md` (la propia `src/` la cubre el README raíz) | Listar los directorios bajo `src/` y comprobar `README.md` en cada uno. Una carpeta vacía es un hallazgo aparte: se elimina o se completa |

## 5. Nombres — convención

| Regla | Cómo detectarlo |
|---|---|
| Nombre de archivo según `naming.md` | Glob por carpeta: `entities/*.entity.ts`, `domain/repositories/*.repository.ts`, `infrastructure/repositories/*.*-repository.ts`, `use-cases/*.use-case.ts`, `controllers/*.controller.ts`, `routes/*.routes.ts`, `schemas/*.schema.ts`. Todo archivo que no encaje es hallazgo. |
| Todo en minúsculas / kebab-case | Glob `src/**/*[A-Z_]*` |
| Clase ↔ archivo | `create-payment.use-case.ts` exporta `CreatePaymentUseCase`; `in-memory.payment-repository.ts` exporta `InMemoryPaymentRepository` |
| Controller ↔ caso de uso | Cada `<accion>.controller.ts` tiene un `<accion>.use-case.ts` con la misma `<accion>` |
| Identificadores en inglés | Revisar nombres de clases, métodos y archivos |

## 6. Patrones de código — convención

| Regla | Cómo detectarlo |
|---|---|
| Entidad con constructor privado, `static create`, `readonly`, `Object.freeze(this)` | Grep en `*.entity.ts`: `private constructor`, `static create`, `Object.freeze(this)` |
| Validación de la entidad lanza `ValidationError` | Grep `throw new Error\(` en `src/**/domain/**` y `src/**/application/**` |
| Caso de uso con las dependencias en un único objeto desestructurado, tipado con `<Accion>UseCaseDependencies` | Grep `constructor\([^{]` en `*.use-case.ts` |
| Caso de uso con un único `async execute` | Grep métodos públicos adicionales en `*.use-case.ts` |
| Reglas de negocio en la entidad, no en el caso de uso ni en el schema | Revisar condiciones de valor (`<= 0`, regex) fuera de `*.entity.ts` |
| _(backend)_ Errores HTTP traducidos solo en `error-handler.ts` | Grep `status\((400|404|409)\)` fuera de `error-handler.ts` |
| Errores propios, no de terceros, en capas internas | Grep `from "(express|zod)"` en `domain`/`application` |
| Mensajes de error en español | Revisar strings de `throw new` y `{ error: ... }` |
| Cada error de `domain.errors.ts` está mapeado en `error-handler.ts` | Comparar ambos archivos |

## 7. Tests — cobertura / convención

| Regla | Cómo detectarlo |
|---|---|
| Cada entidad, repositorio y caso de uso tiene test espejado | Para cada `src/<ruta>/<archivo>.ts` en `entities`, `infrastructure/repositories`, `use-cases`, `infrastructure/services`, comprobar `tests/<ruta>/<archivo>.test.ts` |
| Sin tests fuera de `tests/` | Glob `src/**/*.test.ts` |
| `test`, no `it` | Grep `^\s*it(\.each)?\(` en `tests/` |
| Descripciones en español | Revisar strings de `test(` |
| Los casos de uso se prueban inyectando dobles | Grep `vi.mock\(` en `tests/` |
| `npm test` pasa | Ejecutar `npm test` |

## 8. Solo frontend

| Regla | Cómo detectarlo |
|---|---|
| `presentation` no importa de `infrastructure` — bloqueante | Grep `/infrastructure/` en `src/**/presentation/**` |
| `presentation` no instancia casos de uso — bloqueante | Grep `new \w+UseCase\(` en `src/**/presentation/**` |
| E/S solo en `infrastructure` — bloqueante | Grep `\b(fetch|axios|localStorage|sessionStorage|indexedDB)\b` fuera de `src/**/infrastructure/**` y del composition root |
| `domain`/`application` no leen el entorno ni el navegador — bloqueante | Grep `import\.meta\.env|process\.env|window\.|document\.` en `src/**/domain/**` y `src/**/application/**` |
| Repositorios HTTP no filtran JSON crudo ni `Response` | Leer cada `http.*-repository.ts`: devuelve entidades creadas con `Entidad.create` |
| Errores HTTP traducidos con `toDomainError` | Grep `throw new Error\(` en `src/**/infrastructure/repositories/http.*` |
| Sin reglas del negocio en componentes | Revisar condiciones de valor (montos, regex de UUID) en `presentation` que dupliquen la entidad |
| Subcarpetas de `presentation` en plural, con README y nombres `<nombre>.<rol>.<ext>` | Glob `src/**/presentation/**` |
| Cada repositorio HTTP tiene test con `fetcher` falso | Comprobar `tests/<modulo>/infrastructure/repositories/http.<entidad>-repository.test.ts` |

## 9. Documentación

| Regla | Cómo detectarlo |
|---|---|
| `README.md` raíz refleja la API y el estado actual | Comparar la tabla **API** con las rutas de `*.routes.ts` |
| `AGENTS.md` refleja la realidad | Comparar sus secciones de stack y `presentation` con el código |
