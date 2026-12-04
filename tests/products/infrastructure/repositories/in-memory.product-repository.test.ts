import { beforeEach, describe, expect, test } from "vitest";
import { InMemoryProductRepository } from "../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";

const createProduct = (id: string, name: string) =>
  Product.create({ id, name, price: 100, category: "periféricos" });

describe("InMemoryProductRepository", () => {
  let repository: InMemoryProductRepository;

  beforeEach(() => {
    repository = new InMemoryProductRepository();
  });

  test("devuelve undefined cuando el id no está registrado", async () => {
    await expect(repository.findById(ID)).resolves.toBeUndefined();
  });

  test("devuelve undefined cuando el nombre no está registrado", async () => {
    await expect(repository.findByName("Teclado")).resolves.toBeUndefined();
  });

  test("devuelve una lista vacía cuando no hay productos", async () => {
    await expect(repository.findAll()).resolves.toEqual([]);
  });

  test("guarda un producto y lo recupera por su id y su nombre", async () => {
    const product = createProduct(ID, "Teclado");

    await expect(repository.save(product)).resolves.toBeUndefined();
    await expect(repository.findById(ID)).resolves.toBe(product);
    await expect(repository.findByName("Teclado")).resolves.toBe(product);
  });

  test("lista todos los productos guardados", async () => {
    const first = createProduct(ID, "Teclado");
    const second = createProduct(OTHER_ID, "Mouse");

    await repository.save(first);
    await repository.save(second);

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test("rechaza guardar un nombre ya registrado", async () => {
    await repository.save(createProduct(ID, "Teclado"));

    await expect(
      repository.save(createProduct(OTHER_ID, "Teclado")),
    ).rejects.toThrow(
      new ConflictError("El nombre del producto ya está registrado"),
    );
  });

  test("conserva el producto original tras un intento duplicado", async () => {
    const original = createProduct(ID, "Teclado");
    await repository.save(original);

    await expect(
      repository.save(createProduct(OTHER_ID, "Teclado")),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findById(OTHER_ID)).resolves.toBeUndefined();
    await expect(repository.findAll()).resolves.toEqual([original]);
  });

  test("no comparte estado entre instancias del repositorio", async () => {
    await repository.save(createProduct(ID, "Teclado"));

    const otherRepository = new InMemoryProductRepository();

    await expect(otherRepository.findById(ID)).resolves.toBeUndefined();
    await expect(otherRepository.findAll()).resolves.toEqual([]);
  });
});
