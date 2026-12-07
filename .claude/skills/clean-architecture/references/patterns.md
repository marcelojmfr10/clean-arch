# Patrones de código por tipo de archivo

Las plantillas están copiadas del módulo `payments`, que es el más completo. Para un módulo nuevo, sustituye `Payment`/`payment`/`payments`/`pago` por la entidad nueva y ajusta campos y reglas. Mantén **la forma**: orden de imports, campos `readonly` declarados, asignación en el cuerpo del constructor, mensajes en español.

## Entidad — `domain/entities/<entidad>.entity.ts`

- Constantes de valores permitidos con `as const` y tipo union derivado (nunca `enum`).
- `interface Create<Entidad>Data` exportada: campos obligatorios + opcionales con valor por defecto.
- Campos `readonly`, **constructor privado** que recibe un objeto y termina en `Object.freeze(this)`.
- `static create(input)`: desestructura con defaults → normaliza (`trim`, `toLowerCase`) → valida lanzando `ValidationError` con mensaje en español → `return new <Entidad>({...})`.
- Normalizadores reutilizables como métodos estáticos (los casos de uso los usan antes de consultar el repositorio).
- Solo importa de `shared/domain`.

```ts
import { ValidationError } from "../../../shared/domain/errors/domain.errors.ts";

const paymentStatuses = ["pending", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof paymentStatuses)[number];

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface CreatePaymentData {
  id: string;
  reference: string;
  amount: number;
  customerId: string;
  status?: PaymentStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export class Payment {
  readonly id: string;
  readonly reference: string;
  readonly amount: number;
  readonly status: PaymentStatus;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly customerId: string;

  private constructor(payment: {
    id: string;
    reference: string;
    amount: number;
    status: PaymentStatus;
    createdAt: Date;
    updatedAt: Date;
    customerId: string;
  }) {
    const { id, reference, amount, status, createdAt, updatedAt, customerId } =
      payment;
    this.id = id;
    this.reference = reference;
    this.amount = amount;
    this.status = status;
    this.createdAt = createdAt;
    this.updatedAt = updatedAt;
    this.customerId = customerId;

    Object.freeze(this);
  }

  static create(input: CreatePaymentData): Payment {
    const {
      id,
      reference,
      amount,
      customerId,
      status = "pending",
      createdAt = new Date(),
      updatedAt = createdAt,
    } = input;
    const cleanId = Payment.normalizedId(id);
    const cleanReference = reference.trim();
    const cleanCustomerId = customerId.trim().toLowerCase();

    if (!uuidPattern.test(cleanId))
      throw new ValidationError("El id debe ser un UUID válido");

    if (!cleanReference)
      throw new ValidationError("La referencia es obligatoria");

    if (!Number.isFinite(amount) || amount <= 0)
      throw new ValidationError("El monto debe ser un número mayor a 0");

    if (!uuidPattern.test(cleanCustomerId))
      throw new ValidationError("El customerId debe ser un UUID válido");

    if (!paymentStatuses.includes(status))
      throw new ValidationError(`El status ${status} no es válido`);

    return new Payment({
      id: cleanId,
      reference: cleanReference,
      amount,
      status,
      createdAt,
      updatedAt,
      customerId: cleanCustomerId,
    });
  }

  static normalizedId(id: string) {
    return id.trim().toLowerCase();
  }
}
```

## Interfaz de repositorio — `domain/repositories/<entidad>.repository.ts`

Solo la interfaz. Métodos en lenguaje del negocio, todos `async` (`Promise`). "No encontrado" se expresa con `undefined`, no con un error.

```ts
import type { Payment } from "../entities/payment.entity.ts";

export interface PaymentRepository {
  findById(id: string): Promise<Payment | undefined>;
  findByReference(reference: string): Promise<Payment | undefined>;
  findAll(): Promise<Payment[]>;
  save(payment: Payment): Promise<void>;
}
```

## Implementación de repositorio — `infrastructure/repositories/<tecnologia>.<entidad>-repository.ts`

`implements` la interfaz del dominio. El estado es un campo de instancia (nunca un módulo global) para que las instancias no compartan datos. Protege las restricciones de unicidad con `ConflictError`, igual que lo haría una base de datos.

```ts
import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { Payment } from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

export class InMemoryPaymentRepository implements PaymentRepository {
  private readonly payments = new Map<string, Payment>();

  async findById(id: string): Promise<Payment | undefined> {
    const payment = this.payments.get(id);
    return payment;
  }

  async findByReference(reference: string): Promise<Payment | undefined> {
    for (const payment of this.payments.values()) {
      if (payment.reference === reference) return payment;
    }

    return undefined;
  }

  async findAll(): Promise<Payment[]> {
    return [...this.payments.values()];
  }

  async save(payment: Payment): Promise<void> {
    if (await this.findByReference(payment.reference)) {
      throw new ConflictError("La referencia ya está registrada");
    }

    this.payments.set(payment.id, payment);
  }
}
```

## Caso de uso — `application/use-cases/<accion>.use-case.ts`

- Dependencias declaradas como campos `private readonly`, tipadas con **interfaces** importadas con `import type`, asignadas en el cuerpo del constructor.
- El constructor recibe **un único objeto** y lo desestructura; nunca argumentos posicionales, aunque haya una sola dependencia. Así se agregan dependencias sin depender del orden.
- Ese objeto se tipa con `interface <Accion>UseCaseDependencies`, exportada en el mismo archivo, antes de la clase.
- Un único método público `async execute(...)`.
- La entrada se tipa derivando de `Create<Entidad>Data` (`Pick` / `Omit`), no se duplica.
- La entidad se crea primero (valida y normaliza), luego se consulta el repositorio con los datos ya normalizados.

**Crear** (con conflicto y generador de ids):

```ts
import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../shared/domain/services/id.generator.ts";
import {
  Payment,
  type CreatePaymentData,
} from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

export interface CreatePaymentUseCaseDependencies {
  repository: PaymentRepository;
  idGenerator: IdGenerator;
}

export class CreatePaymentUseCase {
  private readonly repository: PaymentRepository;
  private readonly idGenerator: IdGenerator;

  constructor({ repository, idGenerator }: CreatePaymentUseCaseDependencies) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(
    input: Pick<CreatePaymentData, "reference" | "amount" | "customerId">,
  ): Promise<Payment> {
    const payment = Payment.create({
      reference: input.reference,
      amount: input.amount,
      customerId: input.customerId,
      id: this.idGenerator.generate(),
    });

    if (await this.repository.findByReference(payment.reference)) {
      throw new ConflictError("La referencia ya está registrada");
    }

    await this.repository.save(payment);

    return payment;
  }
}
```

**Buscar uno** (normaliza la clave con el helper de la entidad y lanza `NotFoundError`):

```ts
import { NotFoundError } from "../../../shared/domain/errors/domain.errors.ts";
import { Payment } from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

export interface FindPaymentByIdUseCaseDependencies {
  repository: PaymentRepository;
}

export class FindPaymentByIdUseCase {
  private readonly repository: PaymentRepository;

  constructor({ repository }: FindPaymentByIdUseCaseDependencies) {
    this.repository = repository;
  }

  async execute(id: string): Promise<Payment> {
    const normalizedId = Payment.normalizedId(id);
    const payment = await this.repository.findById(normalizedId);

    if (!payment) {
      throw new NotFoundError("Pago no encontrado");
    }

    return payment;
  }
}
```

**Listar**: igual, con `execute(): Promise<Payment[]>` que devuelve `this.repository.findAll()`.

## Controller — `presentation/controllers/<accion>.controller.ts`

Uno por caso de uso. Recibe el caso de uso (importado con `import type`) y expone `async handle(...)`. No conoce `request`/`response`; recibe datos ya validados y mapea explícitamente los campos al caso de uso.

```ts
import type { CreatePaymentUseCase } from "../../application/use-cases/create-payment.use-case.ts";
import type { CreatePaymentInput } from "../schemas/create-payment.schema.ts";

export class CreatePaymentController {
  private readonly createPaymentUseCase: CreatePaymentUseCase;

  constructor(createPaymentUseCase: CreatePaymentUseCase) {
    this.createPaymentUseCase = createPaymentUseCase;
  }

  async handle(input: CreatePaymentInput) {
    return this.createPaymentUseCase.execute({
      reference: input.reference,
      amount: input.amount,
      customerId: input.customerId,
    });
  }
}
```

Sin cuerpo: `async handle(input: string)` (parámetro de ruta) o `async handle()` (listar).

## Schema — `presentation/schemas/<accion>.schema.ts`

Valida **tipo y forma**; el significado (montos > 0, UUID válidos) lo valida la entidad. Mensajes en español.

```ts
import z from "zod";

export const createPaymentSchema = z.object(
  {
    reference: z.string({ error: "reference debe de ser texto" }),
    amount: z.number({ error: "amount debe de ser un número" }),
    customerId: z.string({ error: "customerId debe de ser texto" }),
  },
  {
    error: "El cuerpo debe de ser un JSON",
  },
);

export type CreatePaymentInput = z.infer<typeof createPaymentSchema>;
```

## Routes — `presentation/routes/<entidad>.routes.ts`

Función fábrica que recibe los controllers (como `import type`) y devuelve un `Router`. Los `POST` llevan `requireJson` → `json({ limit: "64kb" })` → `validateBody(schema)`. Códigos: `201` al crear, `200` al consultar. Cierra con `router.all("/")` respondiendo `405` y la cabecera `Allow`.

```ts
import { json, Router } from "express";
import { requireJson } from "../../../server/presentation/http/require-json.ts";
import { validateBody } from "../../../server/presentation/http/validate-body.ts";
import { createPaymentSchema } from "../schemas/create-payment.schema.ts";
import type { CreatePaymentController } from "../controllers/create-payment.controller.ts";
import type { FindPaymentByIdController } from "../controllers/find-payment-by-id.controller.ts";
import type { FindAllPaymentsController } from "../controllers/find-all-payments.controller.ts";

export function createPaymentsRouter(
  createPaymentController: CreatePaymentController,
  findPaymentByIdController: FindPaymentByIdController,
  findAllPaymentsController: FindAllPaymentsController,
) {
  const router = Router();

  router.post(
    "/",
    requireJson,
    json({ limit: "64kb" }),
    validateBody(createPaymentSchema),
    async (request, response) => {
      const body = request.body;
      const payment = await createPaymentController.handle(body);
      response.status(201).json(payment);
    },
  );

  router.get("/", async (_request, response) => {
    const payments = await findAllPaymentsController.handle();
    response.status(200).json(payments);
  });

  router.get("/:id", async (request, response) => {
    const id = request.params.id;
    const payment = await findPaymentByIdController.handle(id);
    response.status(200).json(payment);
  });

  router.all("/", (request, response) => {
    response.set("Allow", "GET, POST").status(405).json({
      error: "Método no permitido",
    });
  });

  return router;
}
```

Express 5 propaga solo los errores de handlers `async` al `errorHandler`; no hace falta `try/catch` en las rutas.

## Errores — `shared/domain/errors/domain.errors.ts`

```ts
export class ValidationError extends Error {}
export class ConflictError extends Error {}
export class NotFoundError extends Error {}
```

Un error nuevo se agrega aquí **y** se mapea a su código HTTP en `server/presentation/http/error-handler.ts`.

## Servicio compartido — interfaz + implementación

```ts
// src/shared/domain/services/id.generator.ts
export interface IdGenerator {
  generate(): string;
}
```

```ts
// src/shared/infrastructure/services/crypto.id-generator.ts
import { randomUUID } from "node:crypto";
import type { IdGenerator } from "../../domain/services/id.generator.ts";

export class CryptoIdGenerator implements IdGenerator {
  generate(): string {
    return randomUUID();
  }
}
```

Cualquier cosa no determinista o externa (ids, fecha actual si se necesita controlar, hash, correo) entra como servicio inyectado, nunca importada directamente en `domain` o `application`.

## Composition root

**No asumas que existe `src/app.composition.ts`.** Detecta el composition root del proyecto (Paso 0 de `SKILL.md`); si no hay uno, pregunta al usuario dónde se arman las dependencias. Una vez localizado, agrega cada pieza nueva en su sección y en este orden: repositorios → servicios → casos de uso → (backend: controllers → rutas). Para frontend, ver el ejemplo de `createDependencies` en [frontend.md](frontend.md).

Si el proyecto tiene composiciones por módulo (`src/<modulo>/<modulo>.composition.ts`, como el backend de referencia), las piezas de un módulo se cablean **ahí**, no en el root. El root solo crea lo compartido y monta cada módulo.

Ejemplo del backend de referencia. `src/app.composition.ts`:

```ts
export function createApp() {
  // infraestructura compartida
  mkdirSync("data", { recursive: true });
  const database = new Database("data/clean-database.db");

  // servicios
  const idGenerator = new CryptoIdGenerator();

  // rutas de la app
  const router = Router();

  router.use("/", createPublicRouter());
  router.use("/payments", createPaymentsModule({ database, idGenerator }));

  return createExpressApp(router);
}
```

`src/payments/payments.composition.ts`:

```ts
export interface PaymentsModuleDependencies {
  database: Database.Database;
  idGenerator: IdGenerator;
}

export function createPaymentsModule({
  database,
  idGenerator,
}: PaymentsModuleDependencies): Router {
  // repositorios
  const paymentRepository = new SqlitePaymentRepository(database);

  // casos de uso
  const createPaymentUseCase = new CreatePaymentUseCase({
    repository: paymentRepository,
    idGenerator,
  });
  const findAllPaymentsUseCase = new FindAllPaymentsUseCase({
    repository: paymentRepository,
  });

  // controllers
  const createPaymentController = new CreatePaymentController(
    createPaymentUseCase,
  );
  const findAllPaymentsController = new FindAllPaymentsController(
    findAllPaymentsUseCase,
  );

  // rutas del módulo
  return createPaymentsRouter(createPaymentController, findAllPaymentsController);
}
```

Los servicios compartidos (`idGenerator`) se instancian **una vez** y se reutilizan entre módulos.
