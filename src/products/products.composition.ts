import type Database from "better-sqlite3";
import type { Router } from "express";
import type { IdGenerator } from "../shared/domain/services/id.generator.ts";
import { SqliteProductRepository } from "./infrastructure/repositories/sqlite.product-repository.ts";
import { CreateProductUseCase } from "./application/use-cases/create-product.use-case.ts";
import { FindProductByIdUseCase } from "./application/use-cases/find-product-by-id.use-case.ts";
import { FindAllProductsUseCase } from "./application/use-cases/find-all-products.use-case.ts";
import { CreateProductController } from "./presentation/controllers/create-product.controller.ts";
import { FindProductByIdController } from "./presentation/controllers/find-product-by-id.controller.ts";
import { FindAllProductsController } from "./presentation/controllers/find-all-products.controller.ts";
import { createProductsRouter } from "./presentation/routes/product.routes.ts";

export interface ProductsModuleDependencies {
  database: Database.Database;
  idGenerator: IdGenerator;
}

export function createProductsModule({
  database,
  idGenerator,
}: ProductsModuleDependencies): Router {
  // repositorios
  const productRepository = new SqliteProductRepository(database);

  // casos de uso
  const createProductUseCase = new CreateProductUseCase({
    repository: productRepository,
    idGenerator,
  });
  const findProductByIdUseCase = new FindProductByIdUseCase({
    repository: productRepository,
  });
  const findAllProductsUseCase = new FindAllProductsUseCase({
    repository: productRepository,
  });

  // controllers
  const createProductController = new CreateProductController(
    createProductUseCase,
  );
  const findProductByIdController = new FindProductByIdController(
    findProductByIdUseCase,
  );
  const findAllProductsController = new FindAllProductsController(
    findAllProductsUseCase,
  );

  // rutas del módulo
  return createProductsRouter(
    createProductController,
    findProductByIdController,
    findAllProductsController,
  );
}
