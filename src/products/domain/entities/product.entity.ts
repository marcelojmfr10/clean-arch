import { ValidationError } from "../../../shared/domain/errors/domain.errors.ts";

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

const imageUrlPattern = /^https?:\/\/[^\s/$.?#][^\s]*$/i;

export interface CreateProductData {
  id: string;
  name: string;
  price: number;
  stock?: number;
  description?: string;
  category: string;
  images?: string[];
}

export class Product {
  readonly id: string;
  readonly name: string;
  readonly price: number;
  readonly stock: number;
  readonly description: string;
  readonly category: string;
  readonly images: readonly string[];

  private constructor(product: {
    id: string;
    name: string;
    price: number;
    stock: number;
    description: string;
    category: string;
    images: readonly string[];
  }) {
    const { id, name, price, stock, description, category, images } = product;
    this.id = id;
    this.name = name;
    this.price = price;
    this.stock = stock;
    this.description = description;
    this.category = category;
    this.images = images;

    Object.freeze(this);
  }

  static create(input: CreateProductData): Product {
    const {
      id,
      name,
      price,
      stock = 0,
      description = "",
      category,
      images = [],
    } = input;
    const cleanId = Product.normalizedId(id);
    const cleanName = Product.normalizedName(name);
    const cleanDescription = description.trim();
    const cleanCategory = category.trim().toLowerCase();
    const cleanImages = images.map((image) => image.trim());

    if (!uuidPattern.test(cleanId))
      throw new ValidationError("El id debe ser un UUID válido");

    if (!cleanName) throw new ValidationError("El nombre es obligatorio");

    if (!Number.isFinite(price) || price <= 0)
      throw new ValidationError("El precio debe ser un número mayor a 0");

    if (!Number.isInteger(stock) || stock < 0)
      throw new ValidationError("El stock debe ser un entero mayor o igual a 0");

    if (!cleanCategory)
      throw new ValidationError("La categoría es obligatoria");

    for (const image of cleanImages) {
      if (!imageUrlPattern.test(image))
        throw new ValidationError(`La imagen ${image} no es una URL válida`);
    }

    return new Product({
      id: cleanId,
      name: cleanName,
      price,
      stock,
      description: cleanDescription,
      category: cleanCategory,
      images: Object.freeze(cleanImages),
    });
  }

  static normalizedId(id: string) {
    return id.trim().toLowerCase();
  }

  static normalizedName(name: string) {
    return name.trim();
  }
}
