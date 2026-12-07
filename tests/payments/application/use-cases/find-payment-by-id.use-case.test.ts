import { beforeEach, describe, expect, test } from "vitest";
import { FindPaymentByIdUseCase } from "../../../../src/payments/application/use-cases/find-payment-by-id.use-case.ts";
import { InMemoryPaymentRepository } from "../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";
import { NotFoundError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

describe("FindPaymentByIdUseCase", () => {
  let repository: InMemoryPaymentRepository;
  let useCase: FindPaymentByIdUseCase;

  beforeEach(() => {
    repository = new InMemoryPaymentRepository();
    useCase = new FindPaymentByIdUseCase({ repository });
  });

  test("devuelve el pago guardado con ese id", async () => {
    const payment = Payment.create({
      id: ID,
      reference: "PAY-001",
      amount: 100,
      customerId: CUSTOMER_ID,
    });
    await repository.save(payment);

    await expect(useCase.execute(ID)).resolves.toBe(payment);
  });

  test("encuentra el pago aunque el id venga en mayúsculas y con espacios", async () => {
    const payment = Payment.create({
      id: ID,
      reference: "PAY-001",
      amount: 100,
      customerId: CUSTOMER_ID,
    });
    await repository.save(payment);

    await expect(useCase.execute(`  ${ID.toUpperCase()} `)).resolves.toBe(payment);
  });

  test("lanza NotFoundError cuando el pago no existe", async () => {
    await expect(useCase.execute(ID)).rejects.toThrow(
      new NotFoundError("Pago no encontrado"),
    );
  });
});
