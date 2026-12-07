# Tests

## Reglas

- **Vitest**. `npm test` (`vitest run`) ejecuta `tests/**/*.test.ts` en entorno `node`.
- Los tests viven en `tests/` y **espejan la ruta de `src/`**: `src/payments/application/use-cases/create-payment.use-case.ts` → `tests/payments/application/use-cases/create-payment.use-case.test.ts`. Nunca junto al código.
- Imports desde `vitest` explícitos (`import { beforeEach, describe, expect, test, vi } from "vitest";`) y rutas relativas a `src` con `.ts` (`../../../../src/...`).
- `describe("<NombreDeClase>")` + `test(...)`. **Nunca `it`.** `test.each` para tablas de casos.
- Descripciones **en español**, describiendo el comportamiento: "rechaza el monto %j", "no comparte estado entre instancias del repositorio".
- `beforeEach` reconstruye el sujeto cuando tiene estado.
- Asincronía: `await expect(...).resolves...` / `await expect(...).rejects.toThrow(new ConflictError("<mensaje exacto>"))` o `.rejects.toBeInstanceOf(ConflictError)`.
- Los casos de uso se prueban **inyectando** una implementación de `infrastructure` (in-memory) o un doble que cumpla la interfaz. Nunca se parchea el módulo (`vi.mock`) ni se instancia nada dentro del caso de uso.
- Constantes de UUID válidos en mayúsculas al inicio del archivo (`ID`, `OTHER_ID`, `CUSTOMER_ID`).

## Qué probar en cada pieza (mínimo)

| Pieza | Casos mínimos |
|---|---|
| Entidad | crea con los datos recibidos; normaliza (`trim`, minúsculas); valores por defecto; `test.each` de valores aceptados; `test.each` de cada regla rechazada con el `ValidationError` exacto; fechas por defecto con `vi.useFakeTimers`; inmutabilidad con `Reflect.set(...) === false`. |
| Repositorio in-memory | devuelve `undefined` / `[]` vacío; guarda y recupera por cada clave; lista todo; rechaza duplicados con `ConflictError`; conserva el original tras un duplicado; no comparte estado entre instancias. |
| Caso de uso | camino feliz devuelve la entidad; valores por defecto; usa el id del generador; guarda en el repositorio; error de conflicto / no encontrado; no llama a `save` cuando falla; consulta con la clave normalizada; errores de validación sin tocar el repositorio; propaga errores del repositorio. |
| Servicio de infraestructura | cumple el formato prometido; no repite resultados. |

## Plantilla — entidad

```ts
import { afterEach, describe, expect, test, vi } from "vitest";
import {
  Payment,
  type PaymentStatus,
} from "../../../../src/payments/domain/entities/payment.entity.ts";
import { ValidationError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

const validData = {
  id: ID,
  reference: "PAY-001",
  amount: 150.5,
  customerId: CUSTOMER_ID,
};

describe("Payment Entity", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("crea un pago con los datos recibidos", () => {
    const payment = Payment.create(validData);

    expect(payment).toBeInstanceOf(Payment);
    expect(payment.reference).toBe("PAY-001");
  });

  test.each<PaymentStatus>(["pending", "paid", "failed", "refunded"])(
    "acepta el status %j",
    (status) => {
      expect(Payment.create({ ...validData, status }).status).toBe(status);
    },
  );

  test("asigna la fecha actual a createdAt y updatedAt por defecto", () => {
    const now = new Date("2026-01-15T10:00:00.000Z");
    vi.useFakeTimers();
    vi.setSystemTime(now);

    const payment = Payment.create(validData);

    expect(payment.createdAt).toEqual(now);
  });

  test.each([0, -1, Number.NaN])("rechaza el monto %j", (amount) => {
    expect(() => Payment.create({ ...validData, amount })).toThrow(
      new ValidationError("El monto debe ser un número mayor a 0"),
    );
  });

  test("impide modificar sus datos en ejecución", () => {
    const payment = Payment.create(validData);

    expect(Reflect.set(payment, "amount", 1)).toBe(false);
    expect(payment.amount).toBe(150.5);
  });
});
```

## Plantilla — repositorio in-memory

```ts
import { beforeEach, describe, expect, test } from "vitest";
import { InMemoryPaymentRepository } from "../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

const createPayment = (id: string, reference: string) =>
  Payment.create({ id, reference, amount: 100, customerId: CUSTOMER_ID });

describe("InMemoryPaymentRepository", () => {
  let repository: InMemoryPaymentRepository;

  beforeEach(() => {
    repository = new InMemoryPaymentRepository();
  });

  test("devuelve undefined cuando el id no está registrado", async () => {
    await expect(repository.findById(ID)).resolves.toBeUndefined();
  });

  test("rechaza guardar una referencia ya registrada", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    await expect(
      repository.save(createPayment(OTHER_ID, "PAY-001")),
    ).rejects.toThrow(new ConflictError("La referencia ya está registrada"));
  });

  test("no comparte estado entre instancias del repositorio", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    const otherRepository = new InMemoryPaymentRepository();

    await expect(otherRepository.findAll()).resolves.toEqual([]);
  });
});
```

## Plantilla — caso de uso

Dos dobles reutilizables al inicio del archivo:

- `createRepositorySpy()`: objeto con un `vi.fn` tipado por cada método de la interfaz; sirve para verificar **interacciones** (que no se llamó a `save`, con qué argumento se consultó).
- `createIdGeneratorStub(...ids)`: devuelve ids predecibles en orden.

Para el comportamiento normal se usa el repositorio in-memory real; el spy solo cuando hay que observar llamadas.

```ts
import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreatePaymentUseCase } from "../../../../src/payments/application/use-cases/create-payment.use-case.ts";
import { InMemoryPaymentRepository } from "../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../../src/shared/domain/services/id.generator.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

const input = { reference: "PAY-001", amount: 150, customerId: CUSTOMER_ID };

const createRepositorySpy = () => ({
  findById: vi.fn(async (_id: string): Promise<Payment | undefined> => undefined),
  findByReference: vi.fn(
    async (_reference: string): Promise<Payment | undefined> => undefined,
  ),
  findAll: vi.fn(async (): Promise<Payment[]> => []),
  save: vi.fn(async (_payment: Payment): Promise<void> => undefined),
});

const createIdGeneratorStub = (...ids: string[]) => {
  const queue = ids.length ? ids : [ID];
  let index = 0;
  return { generate: vi.fn((): string => queue[index++ % queue.length]!) };
};

describe("CreatePaymentUseCase", () => {
  let repository: InMemoryPaymentRepository;
  let idGenerator: IdGenerator;
  let useCase: CreatePaymentUseCase;

  beforeEach(() => {
    repository = new InMemoryPaymentRepository();
    idGenerator = createIdGeneratorStub(ID, OTHER_ID);
    useCase = new CreatePaymentUseCase({ repository, idGenerator });
  });

  test("guarda en el repositorio el pago que devuelve", async () => {
    const payment = await useCase.execute(input);

    await expect(repository.findById(ID)).resolves.toBe(payment);
  });

  test("rechaza la creación cuando la referencia ya existe", async () => {
    await useCase.execute(input);

    await expect(useCase.execute(input)).rejects.toThrow(
      new ConflictError("La referencia ya está registrada"),
    );
  });

  test("no intenta guardar cuando la referencia ya está registrada", async () => {
    const existing = Payment.create({ ...input, id: OTHER_ID });
    const spy = createRepositorySpy();
    spy.findByReference.mockResolvedValue(existing);

    await expect(
      new CreatePaymentUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute(input),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(spy.save).not.toHaveBeenCalled();
  });
});
```

## Frontend

Las reglas son las mismas. Lo propio del frontend (test de repositorios HTTP con un `fetcher` falso y tests de componentes) está en [frontend.md](frontend.md#tests-en-frontend).

## Capa de presentación (backend)

Aún no hay tests de rutas HTTP en el proyecto. Si se agregan, van en `tests/<modulo>/presentation/routes/<entidad>.routes.test.ts`, construyendo la app con `createApp()` (o el router con controllers reales sobre repositorios in-memory) y sin levantar un puerto fijo.
