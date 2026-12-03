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
    expect(payment.id).toBe(ID);
    expect(payment.reference).toBe("PAY-001");
    expect(payment.amount).toBe(150.5);
    expect(payment.customerId).toBe(CUSTOMER_ID);
  });

  test("normaliza el id, la referencia y el customerId", () => {
    const payment = Payment.create({
      ...validData,
      id: `  ${ID.toUpperCase()} `,
      reference: "   PAY-001  ",
      customerId: ` ${CUSTOMER_ID.toUpperCase()}  `,
    });

    expect(payment.id).toBe(ID);
    expect(payment.reference).toBe("PAY-001");
    expect(payment.customerId).toBe(CUSTOMER_ID);
  });

  test("nace con status pending cuando no se indica", () => {
    expect(Payment.create(validData).status).toBe("pending");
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
    expect(payment.updatedAt).toEqual(now);
  });

  test("conserva las fechas recibidas", () => {
    const createdAt = new Date("2026-01-01T00:00:00.000Z");
    const updatedAt = new Date("2026-01-02T00:00:00.000Z");

    const payment = Payment.create({ ...validData, createdAt, updatedAt });

    expect(payment.createdAt).toBe(createdAt);
    expect(payment.updatedAt).toBe(updatedAt);
  });

  test.each([
    "",
    "abc",
    "3f2b8c1e4a6d4e2f9b7a1c2d3e4f5a6b",
    "zzzzzzzz-4a6d-4e2f-9b7a-1c2d3e4f5a6b",
  ])("rechaza el id que no es un UUID %j", (id) => {
    expect(() => Payment.create({ ...validData, id })).toThrow(
      new ValidationError("El id debe ser un UUID válido"),
    );
  });

  test.each(["", "   ", "\t\n"])("rechaza la referencia vacía %j", (reference) => {
    expect(() => Payment.create({ ...validData, reference })).toThrow(
      new ValidationError("La referencia es obligatoria"),
    );
  });

  test.each([0, -1, -0.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "rechaza el monto %j",
    (amount) => {
      expect(() => Payment.create({ ...validData, amount })).toThrow(
        new ValidationError("El monto debe ser un número mayor a 0"),
      );
    },
  );

  test.each(["", "cliente-1", "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6"])(
    "rechaza el customerId que no es un UUID %j",
    (customerId) => {
      expect(() => Payment.create({ ...validData, customerId })).toThrow(
        new ValidationError("El customerId debe ser un UUID válido"),
      );
    },
  );

  test("rechaza un status que no existe", () => {
    expect(() =>
      Payment.create({ ...validData, status: "cancelled" as PaymentStatus }),
    ).toThrow(new ValidationError("El status cancelled no es válido"));
  });

  test("impide modificar sus datos en ejecución", () => {
    const payment = Payment.create(validData);

    expect(Reflect.set(payment, "amount", 1)).toBe(false);
    expect(Reflect.set(payment, "status", "paid")).toBe(false);
    expect(Reflect.set(payment, "reference", "OTRA")).toBe(false);
    expect(payment.amount).toBe(150.5);
    expect(payment.status).toBe("pending");
    expect(payment.reference).toBe("PAY-001");
  });
});
