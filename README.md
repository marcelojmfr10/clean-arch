# clean-backend

Backend en TypeScript construido con **arquitectura limpia**. El objetivo es mantener las reglas del negocio independientes de las herramientas: framework HTTP, base de datos o cualquier servicio de terceros son detalles que se pueden cambiar sin tocar el dominio ni los casos de uso.

## Requisitos

- Node.js >= 24
- npm

## Instalación

```bash
npm install
```

## Scripts

| Script | Qué hace |
|---|---|
| `npm test` | Ejecuta toda la suite una vez |
| `npm run test:watch` | Ejecuta los tests en modo observación |
| `npm start` | Pendiente: aún no hay punto de entrada |
| `npm run dev` | Pendiente |
| `npm run typecheck` | Pendiente |

El proyecto todavía no expone una API: por ahora son dominio, casos de uso y tests.

## Estructura

```
src/
  users/                     # módulo de usuarios
    domain/                  # entidades y contratos del negocio
      entities/
      repositories/          # solo interfaces
    application/
      use-cases/             # una acción concreta por archivo
    infrastructure/
      repositories/          # implementaciones concretas
    presentation/            # entrada de peticiones (pendiente)
  shared/                    # código transversal a varios módulos
    domain/
      errors/
tests/                       # espeja el árbol de src/
```

Cada carpeta tiene su propio `README.md` explicando qué contiene y por qué existe.

### Regla de dependencias

```
domain  ←  application  ←  infrastructure / presentation
```

`domain` no importa nada externo. `application` solo conoce `domain`. Únicamente `infrastructure` y `presentation` tocan herramientas de fuera.

### Inversión de dependencias

Los contratos se definen en `domain` y se implementan en `infrastructure`. Los casos de uso reciben la abstracción por constructor, nunca la implementación:

```ts
const repository = new InMemoryUserRepository();   // se arma en el borde
const registerUser = new RegisterUserUseCase(repository);

const user = await registerUser.execute("Ana", "ana@google.com");
```

Así, pasar de almacenamiento en memoria a una base de datos solo implica escribir otra clase en `infrastructure` que cumpla `UserRepository`.

## Estado actual

- [x] Entidad `User` inmutable, con validación y normalización en `User.create`
- [x] Contrato `UserRepository` en el dominio
- [x] `RegisterUserUseCase`
- [x] `InMemoryUserRepository`
- [x] Errores de dominio (`ValidationError`, `ConflictError`)
- [x] Tests de la entidad y del repositorio en memoria
- [ ] Tests del caso de uso
- [ ] Capa de presentación (HTTP)
- [ ] Repositorio con base de datos

## Convenciones

Las convenciones de código, nombres de archivo, imports y tests están en **[AGENTS.md](./AGENTS.md)**. Consúltalo antes de agregar código nuevo.
