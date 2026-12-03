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
