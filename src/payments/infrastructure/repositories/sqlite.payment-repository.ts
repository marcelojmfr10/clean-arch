import Database from "better-sqlite3";
import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import {
  Payment,
  type PaymentStatus,
} from "../../domain/entities/payment.entity.ts";
import type { PaymentRepository } from "../../domain/repositories/payment.repository.ts";

interface PaymentRow {
  id: string;
  reference: string;
  amount: number;
  customer_id: string;
  status: PaymentStatus;
  created_at: string;
  updated_at: string;
}

const columns =
  "id, reference, amount, customer_id, status, created_at, updated_at";

export class SqlitePaymentRepository implements PaymentRepository {
  private readonly database: Database.Database;

  constructor(database: Database.Database) {
    this.database = database;

    this.database.exec(`
      CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY,
        reference TEXT NOT NULL UNIQUE,
        amount REAL NOT NULL,
        customer_id TEXT NOT NULL,
        status TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);
  }

  async findById(id: string): Promise<Payment | undefined> {
    const row = this.database
      .prepare<[string], PaymentRow>(
        `SELECT ${columns} FROM payments WHERE id = ?`,
      )
      .get(id);

    return row ? this.toPayment(row) : undefined;
  }

  async findByReference(reference: string): Promise<Payment | undefined> {
    const row = this.database
      .prepare<[string], PaymentRow>(
        `SELECT ${columns} FROM payments WHERE reference = ?`,
      )
      .get(reference);

    return row ? this.toPayment(row) : undefined;
  }

  async findAll(): Promise<Payment[]> {
    const rows = this.database
      .prepare<[], PaymentRow>(
        `SELECT ${columns} FROM payments ORDER BY rowid`,
      )
      .all();

    return rows.map((row) => this.toPayment(row));
  }

  async save(payment: Payment): Promise<void> {
    try {
      this.database
        .prepare<[PaymentRow]>(
          `INSERT INTO payments (${columns}) VALUES (@id, @reference, @amount, @customer_id, @status, @created_at, @updated_at)`,
        )
        .run({
          id: payment.id,
          reference: payment.reference,
          amount: payment.amount,
          customer_id: payment.customerId,
          status: payment.status,
          created_at: payment.createdAt.toISOString(),
          updated_at: payment.updatedAt.toISOString(),
        });
    } catch (error) {
      if (
        error instanceof Database.SqliteError &&
        error.code === "SQLITE_CONSTRAINT_UNIQUE"
      ) {
        throw new ConflictError("La referencia ya está registrada");
      }

      throw error;
    }
  }

  private toPayment(row: PaymentRow): Payment {
    return Payment.create({
      id: row.id,
      reference: row.reference,
      amount: row.amount,
      customerId: row.customer_id,
      status: row.status,
      createdAt: new Date(row.created_at),
      updatedAt: new Date(row.updated_at),
    });
  }
}
