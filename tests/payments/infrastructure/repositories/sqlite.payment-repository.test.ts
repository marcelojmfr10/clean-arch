import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { SqlitePaymentRepository } from "../../../../src/payments/infrastructure/repositories/sqlite.payment-repository.ts";
import { Payment } from "../../../../src/payments/domain/entities/payment.entity.ts";
import { SqliteUserRepository } from "../../../../src/users/infrastructure/repositories/sqlite.user-repository.ts";
import { SqliteProductRepository } from "../../../../src/products/infrastructure/repositories/sqlite.product-repository.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
const CUSTOMER_ID = "9a8b7c6d-5e4f-4a3b-8c2d-1e0f9a8b7c6d";

const createPayment = (id: string, reference: string) =>
  Payment.create({ id, reference, amount: 100, customerId: CUSTOMER_ID });

describe("SqlitePaymentRepository", () => {
  let database: Database.Database;
  let repository: SqlitePaymentRepository;

  beforeEach(() => {
    database = new Database(":memory:");
    repository = new SqlitePaymentRepository(database);
  });

  afterEach(() => {
    database.close();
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
    await expect(repository.findById(ID)).resolves.toEqual(payment);
    await expect(repository.findByReference("PAY-001")).resolves.toEqual(payment);
  });

  test("devuelve una instancia de Payment", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    await expect(repository.findById(ID)).resolves.toBeInstanceOf(Payment);
  });

  test("conserva el estado, el monto y las fechas del pago guardado", async () => {
    const payment = Payment.create({
      id: ID,
      reference: "PAY-001",
      amount: 49.99,
      customerId: CUSTOMER_ID,
      status: "paid",
      createdAt: new Date("2026-01-10T10:00:00.000Z"),
      updatedAt: new Date("2026-01-11T12:30:00.000Z"),
    });
    await repository.save(payment);

    const found = await repository.findById(ID);

    expect(found?.status).toBe("paid");
    expect(found?.amount).toBe(49.99);
    expect(found?.createdAt).toEqual(new Date("2026-01-10T10:00:00.000Z"));
    expect(found?.updatedAt).toEqual(new Date("2026-01-11T12:30:00.000Z"));
  });

  test("lista todos los pagos guardados en orden de inserción", async () => {
    const first = createPayment(OTHER_ID, "PAY-001");
    const second = createPayment(ID, "PAY-002");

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

  test("recupera los datos guardados por otra instancia que comparte la base", async () => {
    const payment = createPayment(ID, "PAY-001");
    await repository.save(payment);

    const otherRepository = new SqlitePaymentRepository(database);

    await expect(otherRepository.findById(ID)).resolves.toEqual(payment);
  });

  test("no comparte estado entre bases de datos distintas", async () => {
    await repository.save(createPayment(ID, "PAY-001"));

    const otherDatabase = new Database(":memory:");
    const otherRepository = new SqlitePaymentRepository(otherDatabase);

    await expect(otherRepository.findById(ID)).resolves.toBeUndefined();
    await expect(otherRepository.findAll()).resolves.toEqual([]);
    otherDatabase.close();
  });

  test("convive con los repositorios de usuarios y productos en la misma base", async () => {
    new SqliteUserRepository(database);
    new SqliteProductRepository(database);
    const payment = createPayment(ID, "PAY-001");

    await repository.save(payment);

    await expect(repository.findById(ID)).resolves.toEqual(payment);
  });
});
