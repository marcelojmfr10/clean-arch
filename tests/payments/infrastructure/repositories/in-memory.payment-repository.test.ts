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

  test("devuelve undefined cuando la referencia no está registrada", async () => {
    await expect(repository.findByReference("PAY-001")).resolves.toBeUndefined();
  });

  test("devuelve una lista vacía cuando no hay pagos", async () => {
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test("guarda un pago y lo recupera por su id y su referencia", async () => {
    const payment = createPayment(ID, "PAY-001");

    await expect(repository.save(payment)).resolves.toBeUndefined();
    await expect(repository.findById(ID)).resolves.toBe(payment);
    await expect(repository.findByReference("PAY-001")).resolves.toBe(payment);
  });

  test("lista todos los pagos guardados", async () => {
    const first = createPayment(ID, "PAY-001");
    const second = createPayment(OTHER_ID, "PAY-002");

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test("rechaza guardar una referencia ya registrada", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    await expect(
      repository.save(createPayment(OTHER_ID, "PAY-001")),
    ).rejects.toThrow(new ConflictError("La referencia ya está registrada"));
  });

  test("conserva el pago original tras un intento duplicado", async () => {
    const original = createPayment(ID, "PAY-001");
    await repository.save(original);

    await expect(
      repository.save(createPayment(OTHER_ID, "PAY-001")),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findById(OTHER_ID)).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([original]);
  });

  test("no comparte estado entre instancias del repositorio", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    const otherRepository = new InMemoryPaymentRepository();

    await expect(otherRepository.findById(ID)).resolves.toBeUndefined();
    await expect(otherRepository.findAll()).resolves.toEqual([]);
  });
});
