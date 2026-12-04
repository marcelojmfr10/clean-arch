import type { Product } from "../entities/product.entity.ts";

export interface ProductRepository {
  findById(id: string): Promise<Product | undefined>;
  findByName(name: string): Promise<Product | undefined>;
  findAll(): Promise<Product[]>;
  save(product: Product): Promise<void>;
}
