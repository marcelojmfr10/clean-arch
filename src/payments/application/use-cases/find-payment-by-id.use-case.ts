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
