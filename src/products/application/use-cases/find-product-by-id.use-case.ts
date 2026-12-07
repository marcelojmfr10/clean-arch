import { NotFoundError } from "../../../shared/domain/errors/domain.errors.ts";
import { Product } from "../../domain/entities/product.entity.ts";
import type { ProductRepository } from "../../domain/repositories/product.repository.ts";

export interface FindProductByIdUseCaseDependencies {
  repository: ProductRepository;
}

export class FindProductByIdUseCase {
  private readonly repository: ProductRepository;

  constructor({ repository }: FindProductByIdUseCaseDependencies) {
    this.repository = repository;
  }

  async execute(id: string): Promise<Product> {
    const normalizedId = Product.normalizedId(id);
    const product = await this.repository.findById(normalizedId);

    if (!product) {
      throw new NotFoundError("Producto no encontrado");
    }

    return product;
  }
}
