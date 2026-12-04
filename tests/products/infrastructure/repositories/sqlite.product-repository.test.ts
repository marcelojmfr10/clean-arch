import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { SqliteProductRepository } from "../../../../src/products/infrastructure/repositories/sqlite.product-repository.ts";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";
import { SqliteUserRepository } from "../../../../src/users/infrastructure/repositories/sqlite.user-repository.ts";
import { SqlitePaymentRepository } from "../../../../src/payments/infrastructure/repositories/sqlite.payment-repository.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";

const createProduct = (id: string, name: string) =>
  Product.create({ id, name, price: 100, category: "ropa" });

describe("SqliteProductRepository", () => {
  let database: Database.Database;
  let repository: SqliteProductRepository;

  beforeEach(() => {
    database = new Database(":memory:");
    repository = new SqliteProductRepository(database);
  });

  afterEach(() => {
    database.close();
  });

  test("devuelve undefined cuando el id no está registrado", async () => {
    await expect(repository.findById(ID)).resolves.toBeUndefined();
  });

  test("devuelve undefined cuando el nombre no está registrado", async () => {
    await expect(repository.findByName("Camiseta")).resolves.toBeUndefined();
  });

  test("devuelve una lista vacía cuando no hay productos", async () => {
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test("guarda un producto y lo recupera por su id y su nombre", async () => {
    const product = createProduct(ID, "Camiseta");

    await expect(repository.save(product)).resolves.toBeUndefined();
    await expect(repository.findById(ID)).resolves.toEqual(product);
    await expect(repository.findByName("Camiseta")).resolves.toEqual(product);
  });

  test("devuelve una instancia de Product", async () => {
    await repository.save(createProduct(ID, "Camiseta"));

    await expect(repository.findById(ID)).resolves.toBeInstanceOf(Product);
  });

  test("conserva el stock, la descripción y las imágenes del producto guardado", async () => {
    const product = Product.create({
      id: ID,
      name: "Camiseta",
      price: 19.99,
      stock: 5,
      description: "Camiseta de algodón",
      category: "ropa",
      images: ["https://cdn.test/a.png", "https://cdn.test/b.png"],
    });
    await repository.save(product);

    const found = await repository.findById(ID);

    expect(found).toEqual(product);
    expect(found?.images).toEqual([
      "https://cdn.test/a.png",
      "https://cdn.test/b.png",
    ]);
  });

  test("lista todos los productos guardados en orden de inserción", async () => {
    const first = createProduct(OTHER_ID, "Camiseta");
    const second = createProduct(ID, "Pantalón");

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test("rechaza guardar un nombre ya registrado", async () => {
    await repository.save(createProduct(ID, "Camiseta"));

    await expect(
      repository.save(createProduct(OTHER_ID, "Camiseta")),
    ).rejects.toThrow(new ConflictError("El nombre del producto ya está registrado"));
  });

  test("conserva el producto original tras un intento duplicado", async () => {
    const original = createProduct(ID, "Camiseta");
    await repository.save(original);

    await expect(
      repository.save(createProduct(OTHER_ID, "Camiseta")),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findById(OTHER_ID)).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([original]);
  });

  test("recupera los datos guardados por otra instancia que comparte la base", async () => {
    const product = createProduct(ID, "Camiseta");
    await repository.save(product);

    const otherRepository = new SqliteProductRepository(database);

    await expect(otherRepository.findById(ID)).resolves.toEqual(product);
  });

  test("no comparte estado entre bases de datos distintas", async () => {
    await repository.save(createProduct(ID, "Camiseta"));

    const otherDatabase = new Database(":memory:");
    const otherRepository = new SqliteProductRepository(otherDatabase);

    await expect(otherRepository.findById(ID)).resolves.toBeUndefined();
    await expect(otherRepository.findAll()).resolves.toEqual([]);
    otherDatabase.close();
  });

  test("convive con los repositorios de usuarios y pagos en la misma base", async () => {
    new SqliteUserRepository(database);
    new SqlitePaymentRepository(database);
    const product = createProduct(ID, "Camiseta");

    await repository.save(product);

    await expect(repository.findById(ID)).resolves.toEqual(product);
  });
});
