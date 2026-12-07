# clean-backend

Backend en TypeScript construido con **arquitectura limpia**. El objetivo es mantener las reglas del negocio independientes de las herramientas: framework HTTP, base de datos o cualquier servicio de terceros son detalles que se pueden cambiar sin tocar el dominio ni los casos de uso.

Expone una API HTTP con **Express 5**, valida la entrada con **Zod** y guarda los datos en **SQLite** (`data/clean-database.db`, una sola base compartida por usuarios, pagos y productos).

## Requisitos

- Node.js >= 24 (ejecuta TypeScript directamente, sin paso de compilación)
- npm

## Instalación

```bash
npm install
```

## Scripts

| Script | Qué hace |
|---|---|
| `npm start` | Levanta el API (`src/main.ts`) |
| `npm run dev` | Levanta el API y lo reinicia al detectar cambios |
| `npm test` | Ejecuta toda la suite una vez |
| `npm run test:watch` | Ejecuta los tests en modo observación |
| `npm run typecheck` | Pendiente: aún está vacío |

El puerto por defecto es `3000`; se cambia con la variable de entorno `PORT`.

## API

| Método | Ruta | Descripción | Respuesta |
|---|---|---|---|
| `GET` | `/` | Comprobación de que el API responde | `200` |
| `POST` | `/users` | Registra un usuario | `201` |
| `GET` | `/users/:email` | Busca un usuario por email | `200` |
| `POST` | `/payments` | Crea un pago | `201` |
| `GET` | `/payments` | Lista todos los pagos | `200` |
| `GET` | `/payments/:id` | Busca un pago por id | `200` |
| `POST` | `/products` | Crea un producto | `201` |
| `GET` | `/products` | Lista todos los productos | `200` |
| `GET` | `/products/:id` | Busca un producto por id | `200` |

Los `POST` exigen `Content-Type: application/json` y un cuerpo de hasta 64 KiB.

```bash
curl -X POST http://localhost:3000/users \
  -H "Content-Type: application/json" \
  -d '{"name": "Ana", "email": "ana@google.com"}'

curl -X POST http://localhost:3000/payments \
  -H "Content-Type: application/json" \
  -d '{"reference": "PAY-001", "amount": 150, "customerId": "<uuid-del-cliente>"}'

curl -X POST http://localhost:3000/products \
  -H "Content-Type: application/json" \
  -d '{"name": "Teclado", "price": 59.99, "stock": 10, "description": "Teclado mecánico", "category": "periféricos", "images": ["https://cdn.example.com/teclado.png"]}'
```

Los `id` se generan en el servidor como UUID. Un pago nuevo empieza en estado `pending`; un usuario nuevo, con rol `user`. En un producto, `stock`, `description` e `images` son opcionales (por defecto `0`, `""` y `[]`).

### Errores

Todas las respuestas de error tienen la forma `{ "error": "<mensaje>" }`. El middleware `error-handler` traduce los errores de dominio a códigos HTTP:

| Error | Código | Ejemplo |
|---|---|---|
| `ValidationError` | `400` | Email sin `@`, monto o precio menor o igual a 0, imagen que no es URL |
| `NotFoundError` | `404` | Usuario, pago o producto inexistente, ruta desconocida |
| — | `405` | Método no permitido en la ruta |
| `ConflictError` | `409` | Email, referencia de pago o nombre de producto ya registrados |
| — | `413` / `415` | Cuerpo demasiado grande / no es JSON |
| — | `500` | Cualquier error no previsto |

## Estructura

```
src/
  main.ts                    # punto de entrada: levanta el servidor
  app.composition.ts         # composition root: crea la base y el idGenerator y monta cada módulo
  users/                     # módulo de usuarios
  payments/                  # módulo de pagos
  products/                  # módulo de productos
    products.composition.ts  # arma repositorio, casos de uso, controllers y router del módulo
    domain/                  # entidades y contratos del negocio
      entities/
      repositories/          # solo interfaces
    application/
      use-cases/             # una acción concreta por archivo
    infrastructure/
      repositories/          # implementaciones concretas
    presentation/
      controllers/
      routes/
      schemas/               # validación de entrada con Zod
  server/
    presentation/            # configuración de Express y middlewares HTTP
  shared/                    # código transversal a varios módulos
    domain/
      errors/                # ValidationError, ConflictError, NotFoundError
      services/              # interfaces de servicios (IdGenerator)
    infrastructure/
      services/              # implementaciones (CryptoIdGenerator)
tests/                       # espeja el árbol de src/
```

Cada carpeta tiene su propio `README.md` explicando qué contiene y por qué existe.

### Regla de dependencias

```
domain  ←  application  ←  infrastructure / presentation
```

`domain` no importa nada externo. `application` solo conoce `domain`. Únicamente `infrastructure` y `presentation` tocan herramientas de fuera (Express, Zod, `node:crypto`).

### Inversión de dependencias

Los contratos se definen en `domain` y se implementan en `infrastructure`. Los casos de uso reciben la abstracción por constructor, nunca la implementación. El armado ocurre solo en archivos `*.composition.ts`: `src/app.composition.ts` crea lo compartido y monta los módulos, y cada módulo arma sus piezas en `src/<modulo>/<modulo>.composition.ts`:

```ts
// src/app.composition.ts
router.use("/users", createUsersModule({ database, idGenerator }));

// src/users/users.composition.ts
const userRepository = new SqliteUserRepository(database);
const registerUserUseCase = new RegisterUserUseCase({
  repository: userRepository,
  idGenerator,
});
const registerUserController = new RegisterUserController(registerUserUseCase);
```

Así, cambiar de almacenamiento solo implica escribir otra clase en `infrastructure` que cumpla `UserRepository`, `PaymentRepository` o `ProductRepository` y cambiarla en la composición del módulo.

## Estado actual

- [x] Entidades `User`, `Payment` y `Product` inmutables, con validación y normalización en `create`
- [x] Contratos `UserRepository`, `PaymentRepository` y `ProductRepository` en el dominio, con implementaciones en memoria y en SQLite
- [x] Servicio `IdGenerator` con implementación `CryptoIdGenerator` (UUID)
- [x] Casos de uso: `RegisterUser`, `FindUserByEmail`, `CreatePayment`, `FindPaymentById`, `FindAllPayments`, `CreateProduct`, `FindProductById`, `FindAllProducts`
- [x] Errores de dominio (`ValidationError`, `ConflictError`, `NotFoundError`)
- [x] Capa de presentación HTTP con Express y validación con Zod
- [x] Tests de entidades, repositorios en memoria y SQLite, generador de ids y casos de uso
- [ ] Test de `FindUserByEmailUseCase`
- [ ] Tests de la capa de presentación (rutas HTTP)
- [x] Repositorios con base de datos (SQLite) para usuarios, pagos y productos
- [ ] Script `typecheck`

## Convenciones

Las convenciones de código, nombres de archivo, imports y tests están en **[AGENTS.md](./AGENTS.md)**. Consúltalo antes de agregar código nuevo.
