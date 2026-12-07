import { beforeEach, describe, expect, test } from "vitest";
import { FindAllPaymentsUseCase } from "../../../../src/payments/application/use-cases/find-all-payments.use-case.ts";
import { InMemoryPaymentRepository } from "../../../../src/payments/infrastructure/repositories/in-memory.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

describe("FindAllPaymentsUseCase", () => {
  let repository: InMemoryPaymentRepository;
  let useCase: FindAllPaymentsUseCase;

  beforeEach(() => {
    repository = new InMemoryPaymentRepository();
    useCase = new FindAllPaymentsUseCase({ repository });
  });

  test("devuelve una lista vacía cuando no hay pagos", async () => {
    await expect(useCase.execute()).resolves.toEqual([]);
  });

  test("devuelve todos los pagos guardados", async () => {
    const first = Payment.create({
      id: ID,
      reference: "PAY-001",
      amount: 100,
      customerId: CUSTOMER_ID,
    });
    const second = Payment.create({
      id: OTHER_ID,
      reference: "PAY-002",
      amount: 200,
      customerId: CUSTOMER_ID,
    });
    await repository.save(first);
    await repository.save(second);

    await expect(useCase.execute()).resolves.toEqual([first, second]);
  });
});
