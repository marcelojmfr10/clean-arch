import type { Payment } from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

export interface FindAllPaymentsUseCaseDependencies {
  repository: PaymentRepository;
}

export class FindAllPaymentsUseCase {
  private readonly repository: PaymentRepository;

  constructor({ repository }: FindAllPaymentsUseCaseDependencies) {
    this.repository = repository;
  }

  async execute(): Promise<Payment[]> {
    return this.repository.findAll();
  }
}
