import { beforeEach, describe, expect, test } from "vitest";
import { FindAllProductsUseCase } from "../../../../src/products/application/use-cases/find-all-products.use-case.ts";
import { InMemoryProductRepository } from "../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";

describe("FindAllProductsUseCase", () => {
  let repository: InMemoryProductRepository;
  let useCase: FindAllProductsUseCase;

  beforeEach(() => {
    repository = new InMemoryProductRepository();
    useCase = new FindAllProductsUseCase({ repository });
  });

  test("devuelve una lista vacía cuando no hay productos", async () => {
    await expect(useCase.execute()).resolves.toEqual([]);
  });

  test("devuelve todos los productos guardados", async () => {
    const first = Product.create({
      id: ID,
      name: "Teclado",
      price: 100,
      category: "periféricos",
    });
    const second = Product.create({
      id: OTHER_ID,
      name: "Mouse",
      price: 20,
      category: "periféricos",
    });
    await repository.save(first);
    await repository.save(second);

    await expect(useCase.execute()).resolves.toEqual([first, second]);
  });
});
