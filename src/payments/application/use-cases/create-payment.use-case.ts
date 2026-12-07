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
