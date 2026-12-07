import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreatePaymentUseCase } from "../../../../src/payments/application/use-cases/create-payment.use-case.ts";
import { InMemoryPaymentRepository } from "../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";
import {
  ConflictError,
  ValidationError,
} from "../../../../src/shared/domain/errors/domain.errors.ts";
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

  test("crea un pago nuevo y devuelve la entidad creada", async () => {
    const payment = await useCase.execute(input);

    expect(payment).toBeInstanceOf(Payment);
    expect(payment.reference).toBe("PAY-001");
    expect(payment.amount).toBe(150);
    expect(payment.customerId).toBe(CUSTOMER_ID);
  });

  test("el pago nuevo nace con status pending", async () => {
    const payment = await useCase.execute(input);

    expect(payment.status).toBe("pending");
  });

  test("asigna al pago el id que entrega el generador", async () => {
    const generator = createIdGeneratorStub();

    const payment = await new CreatePaymentUseCase({ repository, idGenerator: generator }).execute(input);

    expect(payment.id).toBe(ID);
    expect(generator.generate).toHaveBeenCalledTimes(1);
  });

  test("guarda en el repositorio el pago que devuelve", async () => {
    const payment = await useCase.execute(input);

    await expect(repository.findById(ID)).resolves.toBe(payment);
  });

  test("crea varios pagos con referencias distintas", async () => {
    const first = await useCase.execute(input);
    const second = await useCase.execute({ ...input, reference: "PAY-002" });

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test("rechaza la creación cuando la referencia ya existe", async () => {
    await useCase.execute(input);

    await expect(useCase.execute(input)).rejects.toThrow(
      new ConflictError("La referencia ya está registrada"),
    );
  });

  test("detecta la referencia duplicada aunque venga con espacios", async () => {
    await useCase.execute(input);

    await expect(
      useCase.execute({ ...input, reference: "  PAY-001  " }),
    ).rejects.toBeInstanceOf(ConflictError);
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

  test("consulta el repositorio con la referencia ya normalizada", async () => {
    const spy = createRepositorySpy();

    await new CreatePaymentUseCase({
      repository: spy,
      idGenerator: createIdGeneratorStub(),
    }).execute({
      ...input,
      reference: "  PAY-001 ",
    });

    expect(spy.findByReference).toHaveBeenCalledWith("PAY-001");
  });

  test.each([0, -10])("rechaza el monto %j sin tocar el repositorio", async (amount) => {
    const spy = createRepositorySpy();

    await expect(
      new CreatePaymentUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({ ...input, amount }),
    ).rejects.toThrow(new ValidationError("El monto debe ser un número mayor a 0"));
    expect(spy.findByReference).not.toHaveBeenCalled();
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("rechaza el customerId inválido sin tocar el repositorio", async () => {
    const spy = createRepositorySpy();

    await expect(
      new CreatePaymentUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({
        ...input,
        customerId: "cliente-1",
      }),
    ).rejects.toThrow(new ValidationError("El customerId debe ser un UUID válido"));
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("rechaza la creación si el generador entrega un id inválido", async () => {
    const spy = createRepositorySpy();

    await expect(
      new CreatePaymentUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub("no-es-uuid"),
      }).execute(input),
    ).rejects.toThrow(new ValidationError("El id debe ser un UUID válido"));
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("propaga el error del repositorio al guardar", async () => {
    const spy = createRepositorySpy();
    spy.save.mockRejectedValue(new ConflictError("La referencia ya está registrada"));

    await expect(
      new CreatePaymentUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute(input),
    ).rejects.toThrow(new ConflictError("La referencia ya está registrada"));
  });
});
