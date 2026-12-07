import type { Product } from "../../domain/entities/product.entity.ts";
import type { ProductRepository } from "../../domain/repositories/product.repository.ts";

export interface FindAllProductsUseCaseDependencies {
  repository: ProductRepository;
}

export class FindAllProductsUseCase {
  private readonly repository: ProductRepository;

  constructor({ repository }: FindAllProductsUseCaseDependencies) {
    this.repository = repository;
  }

  async execute(): Promise<Product[]> {
    return this.repository.findAll();
  }
}
