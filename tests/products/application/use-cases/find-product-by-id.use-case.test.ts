import { beforeEach, describe, expect, test } from "vitest";
import { FindProductByIdUseCase } from "../../../../src/products/application/use-cases/find-product-by-id.use-case.ts";
import { InMemoryProductRepository } from "../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";
import { NotFoundError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";

const createProduct = () =>
  Product.create({ id: ID, name: "Teclado", price: 100, category: "periféricos" });

describe("FindProductByIdUseCase", () => {
  let repository: InMemoryProductRepository;
  let useCase: FindProductByIdUseCase;

  beforeEach(() => {
    repository = new InMemoryProductRepository();
    useCase = new FindProductByIdUseCase({ repository });
  });

  test("devuelve el producto guardado con ese id", async () => {
    const product = createProduct();
    await repository.save(product);

    await expect(useCase.execute(ID)).resolves.toBe(product);
  });

  test("encuentra el producto aunque el id venga en mayúsculas y con espacios", async () => {
    const product = createProduct();
    await repository.save(product);

    await expect(useCase.execute(`  ${ID.toUpperCase()} `)).resolves.toBe(product);
  });

  test("lanza NotFoundError cuando el producto no existe", async () => {
    await expect(useCase.execute(ID)).rejects.toThrow(
      new NotFoundError("Producto no encontrado"),
    );
  });
});
