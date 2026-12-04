import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { Product } from "../../domain/entities/product.entity.ts";
import type { ProductRepository } from "../../domain/repositories/product.repository.ts";

export class InMemoryProductRepository implements ProductRepository {
  private readonly products = new Map<string, Product>();

  async findById(id: string): Promise<Product | undefined> {
    const product = this.products.get(id);
    return product;
  }

  async findByName(name: string): Promise<Product | undefined> {
    for (const product of this.products.values()) {
      if (product.name === name) return product;
    }

    return undefined;
  }

  async findAll(): Promise<Product[]> {
    return [...this.products.values()];
  }

  async save(product: Product): Promise<void> {
    if (await this.findByName(product.name)) {
      throw new ConflictError("El nombre del producto ya está registrado");
    }

    this.products.set(product.id, product);
  }
}
