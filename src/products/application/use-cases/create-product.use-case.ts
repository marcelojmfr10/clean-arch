import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../shared/domain/services/id.generator.ts";
import {
  Product,
  type CreateProductData,
} from "../../domain/entities/product.entity.ts";
import type { ProductRepository } from "../../domain/repositories/product.repository.ts";

export interface CreateProductUseCaseDependencies {
  repository: ProductRepository;
  idGenerator: IdGenerator;
}

export class CreateProductUseCase {
  private readonly repository: ProductRepository;
  private readonly idGenerator: IdGenerator;

  constructor({ repository, idGenerator }: CreateProductUseCaseDependencies) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(input: Omit<CreateProductData, "id">): Promise<Product> {
    const product = Product.create({
      name: input.name,
      price: input.price,
      stock: input.stock,
      description: input.description,
      category: input.category,
      images: input.images,
      id: this.idGenerator.generate(),
    });

    if (await this.repository.findByName(product.name)) {
      throw new ConflictError("El nombre del producto ya está registrado");
    }

    await this.repository.save(product);

    return product;
  }
}
