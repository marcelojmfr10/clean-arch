# AGENTS.md

Backend en TypeScript con **arquitectura limpia**. Este archivo describe las convenciones **que ya existen en el repositorio**. Antes de crear cualquier archivo nuevo, busca un archivo hermano del mismo tipo y cópiale la forma: nombre, ubicación, estilo de import y estructura de la clase.

## Stack

- Node >= 24, ESM (`"type": "module"`), TypeScript 5.8 en modo `strict` con `noEmit`.
- Tests con **Vitest** (`npm test`, `npm run test:watch`).
- Sin framework HTTP ni base de datos todavía. `start`, `dev` y `typecheck` están vacíos en `package.json`.

## Estructura de carpetas

```
src/
  <modulo>/                  # ej. users (plural)
    domain/
      entities/
      repositories/          # SOLO interfaces
    application/
      use-cases/
    infrastructure/
      repositories/          # implementaciones concretas
    presentation/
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

- Un **módulo** por contexto de negocio (`users`), en plural, y dentro siempre las cuatro capas: `domain`, `application`, `infrastructure`, `presentation`.
- Las subcarpetas de cada capa van en plural (`entities`, `repositories`, `use-cases`, `errors`).
- Lo que sirve a más de un módulo vive en `src/shared/<capa>/...`, nunca en un módulo concreto.
- **Cada carpeta lleva su `README.md`** corto, en español, explicando qué contiene y por qué existe. Si creas una carpeta nueva, crea también su README con ese mismo tono.

## La regla de dependencias

```
domain  ←  application  ←  infrastructure / presentation
```

- `domain` **no importa nada** fuera de `domain`. Ni Express, ni driver de base de datos, ni librerías de terceros.
- `application` importa solo de `domain` (entidades e interfaces de repositorio).
- `infrastructure` y `presentation` son las únicas capas que conocen herramientas externas.
- Nunca importes de `infrastructure` desde `domain` o `application`. Si un caso de uso "necesita" algo concreto, lo que falta es una interfaz en `domain`.

## Inversión de dependencias (obligatorio)

Cada vez que crees un caso de uso o un repositorio:

1. **La abstracción se define en `domain`.** La interfaz del repositorio vive en `src/<modulo>/domain/repositories/<entidad>.repository.ts` y se escribe en términos del negocio (`findByEmail`, `save`), no de la herramienta (`query`, `insertOne`).
2. **La implementación vive en `infrastructure`** y declara `implements <Interfaz>`.
3. **El caso de uso depende de la interfaz, nunca de la implementación**, y la recibe por constructor:

```ts
import type { UserRepository } from "../../domain/repositories/user.repository.ts";

export class RegisterUserUseCase {
  private readonly repository: UserRepository;

  constructor(repository: UserRepository) {
    this.repository = repository;
  }

  async execute(name: string, email: string): Promise<User> { /* ... */ }
}
```

4. **Nunca instancies una implementación dentro de un caso de uso** (`new InMemoryUserRepository()` dentro de `execute` está prohibido). El armado de dependencias se hace en el borde (`presentation` / composition root) o en el test.
5. La interfaz se importa con `import type`; así no queda ninguna dependencia en tiempo de ejecución desde `application` hacia fuera.

Esto es lo que permite cambiar memoria → base de datos sin tocar `domain` ni `application`.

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
| Errores | `<grupo>.errors.ts` | `domain.errors.ts` |
| Test | `<mismo nombre>.test.ts` | `user.entity.test.ts` |

Las clases van en `PascalCase` y corresponden al archivo: `User`, `UserRepository`, `RegisterUserUseCase`, `InMemoryUserRepository`.

Para `presentation`, que aún está vacía, sigue el mismo patrón (`<recurso>.controller.ts`, `<recurso>.routes.ts`) en lugar de inventar otro formato.

## Convención de imports

- Rutas **relativas** con **extensión `.ts` explícita** (`allowImportingTsExtensions`). No hay alias de path.
- `verbatimModuleSyntax` está activo: usa `import type` para todo lo que solo se use como tipo (interfaces, entidades usadas únicamente como tipo) y `import` normal cuando necesitas el valor en runtime (`User.create(...)`).
- Sin `index.ts` de barril: se importa directo del archivo.

## Patrones de código

**Entidades** — constructor privado + factory estático `create`, campos `readonly`, validación y normalización dentro de `create`, y `Object.freeze(this)` para que sean inmutables:

```ts
export class User {
  readonly name: string;
  readonly email: string;

  private constructor(name: string, email: string) { /* ... */ Object.freeze(this); }

  static create(name: string, email: string): User {
    // trim / toLowerCase, y luego lanzar ValidationError si algo no cumple
  }
}
```

**Casos de uso** — una clase por acción, un único método público `execute`, siempre `async`, que devuelve la entidad o `void`. Reúne los pasos; no contiene reglas de negocio que correspondan a la entidad.

**Errores** — clases propias en `src/shared/domain/errors/domain.errors.ts` (`ValidationError`, `ConflictError`), que extienden `Error`. Se lanzan desde `domain` y `application`; la traducción a respuesta HTTP es responsabilidad de `presentation`. No uses errores de librerías de terceros en las capas internas.

**`erasableSyntaxOnly: true`** — importante: **no se pueden usar parameter properties** (`constructor(private readonly repo: X)`), ni `enum`, ni `namespace`. Declara el campo y asígnalo en el cuerpo del constructor, como hace `RegisterUserUseCase`. Para conjuntos de valores usa `as const` o unions de literales.

## Tests

- Viven en `tests/`, espejando la ruta de `src/`, con sufijo `.test.ts`. No se ponen tests junto al código.
- `describe` + `test` (no `it`). `test.each` para tablas de casos.
- Los nombres de los tests se escriben **en español**, describiendo el comportamiento ("rechaza el correo sin @", "no comparte estado entre instancias").
- Código asíncrono con `await expect(...).resolves` / `.rejects.toThrow(new ConflictError("..."))`.
- `beforeEach` para reconstruir el sujeto cuando tiene estado.
- Los casos de uso se prueban inyectando una implementación de `infrastructure` (o un doble que cumpla la interfaz), nunca tocando la implementación real desde dentro.

## Idioma

Identificadores, nombres de carpeta y de archivo **en inglés**. Mensajes de error, READMEs, comentarios y descripciones de test **en español**.

## Checklist antes de dar algo por terminado

1. ¿El archivo está en la capa correcta y respeta la regla de dependencias?
2. ¿El nombre sigue el patrón de la tabla y la clase coincide?
3. ¿Las dependencias entran por constructor y como interfaz de `domain`?
4. ¿Los imports llevan `.ts` y usan `import type` donde toca?
5. ¿Creaste el `README.md` si agregaste una carpeta?
6. ¿Hay test en `tests/` espejando la ruta, y pasa `npm test`?
