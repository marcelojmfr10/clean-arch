import Database from "better-sqlite3";
import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import { Product } from "../../domain/entities/product.entity.ts";
import type { ProductRepository } from "../../domain/repositories/product.repository.ts";

interface ProductRow {
  id: string;
  name: string;
  price: number;
  stock: number;
  description: string;
  category: string;
  images: string;
}

const columns = "id, name, price, stock, description, category, images";

export class SqliteProductRepository implements ProductRepository {
  private readonly database: Database.Database;

  constructor(database: Database.Database) {
    this.database = database;

    this.database.exec(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL UNIQUE,
        price REAL NOT NULL,
        stock INTEGER NOT NULL,
        description TEXT NOT NULL,
        category TEXT NOT NULL,
        images TEXT NOT NULL
      )
    `);
  }

  async findById(id: string): Promise<Product | undefined> {
    const row = this.database
      .prepare<[string], ProductRow>(
        `SELECT ${columns} FROM products WHERE id = ?`,
      )
      .get(id);

    return row ? this.toProduct(row) : undefined;
  }

  async findByName(name: string): Promise<Product | undefined> {
    const row = this.database
      .prepare<[string], ProductRow>(
        `SELECT ${columns} FROM products WHERE name = ?`,
      )
      .get(name);

    return row ? this.toProduct(row) : undefined;
  }

  async findAll(): Promise<Product[]> {
    const rows = this.database
      .prepare<[], ProductRow>(
        `SELECT ${columns} FROM products ORDER BY rowid`,
      )
      .all();

    return rows.map((row) => this.toProduct(row));
  }

  async save(product: Product): Promise<void> {
    try {
      this.database
        .prepare<[ProductRow]>(
          `INSERT INTO products (${columns}) VALUES (@id, @name, @price, @stock, @description, @category, @images)`,
        )
        .run({
          id: product.id,
          name: product.name,
          price: product.price,
          stock: product.stock,
          description: product.description,
          category: product.category,
          images: JSON.stringify([...product.images]),
        });
    } catch (error) {
      if (
        error instanceof Database.SqliteError &&
        error.code === "SQLITE_CONSTRAINT_UNIQUE"
      ) {
        throw new ConflictError("El nombre del producto ya está registrado");
      }

      throw error;
    }
  }

  private toProduct(row: ProductRow): Product {
    return Product.create({
      id: row.id,
      name: row.name,
      price: row.price,
      stock: row.stock,
      description: row.description,
      category: row.category,
      images: JSON.parse(row.images) as string[],
    });
  }
}
