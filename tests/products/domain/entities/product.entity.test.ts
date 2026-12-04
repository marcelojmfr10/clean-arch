import { describe, expect, test } from "vitest";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";
import { ValidationError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";

const validData = {
  id: ID,
  name: "Teclado mecánico",
  price: 59.99,
  stock: 10,
  description: "Teclado con switches rojos",
  category: "periféricos",
  images: ["https://cdn.example.com/teclado-1.png"],
};

describe("Product Entity", () => {
  test("crea un producto con los datos recibidos", () => {
    const product = Product.create(validData);

    expect(product).toBeInstanceOf(Product);
    expect(product.id).toBe(ID);
    expect(product.name).toBe("Teclado mecánico");
    expect(product.price).toBe(59.99);
    expect(product.stock).toBe(10);
    expect(product.description).toBe("Teclado con switches rojos");
    expect(product.category).toBe("periféricos");
    expect(product.images).toEqual(["https://cdn.example.com/teclado-1.png"]);
  });

  test("normaliza el id, el nombre, la descripción, la categoría y las imágenes", () => {
    const product = Product.create({
      ...validData,
      id: `  ${ID.toUpperCase()} `,
      name: "  Teclado mecánico ",
      description: "  Teclado con switches rojos  ",
      category: "  Periféricos ",
      images: ["  https://cdn.example.com/teclado-1.png "],
    });

    expect(product.id).toBe(ID);
    expect(product.name).toBe("Teclado mecánico");
    expect(product.description).toBe("Teclado con switches rojos");
    expect(product.category).toBe("periféricos");
    expect(product.images).toEqual(["https://cdn.example.com/teclado-1.png"]);
  });

  test("usa stock 0, descripción vacía y sin imágenes cuando no se indican", () => {
    const product = Product.create({
      id: ID,
      name: "Mouse",
      price: 20,
      category: "periféricos",
    });

    expect(product.stock).toBe(0);
    expect(product.description).toBe("");
    expect(product.images).toEqual([]);
  });

  test.each([
    "",
    "abc",
    "3f2b8c1e4a6d4e2f9b7a1c2d3e4f5a6b",
    "zzzzzzzz-4a6d-4e2f-9b7a-1c2d3e4f5a6b",
  ])("rechaza el id que no es un UUID %j", (id) => {
    expect(() => Product.create({ ...validData, id })).toThrow(
      new ValidationError("El id debe ser un UUID válido"),
    );
  });

  test.each(["", "   ", "\t\n"])("rechaza el nombre vacío %j", (name) => {
    expect(() => Product.create({ ...validData, name })).toThrow(
      new ValidationError("El nombre es obligatorio"),
    );
  });

  test.each([0, -1, -0.01, Number.NaN, Number.POSITIVE_INFINITY])(
    "rechaza el precio %j",
    (price) => {
      expect(() => Product.create({ ...validData, price })).toThrow(
        new ValidationError("El precio debe ser un número mayor a 0"),
      );
    },
  );

  test("acepta stock 0", () => {
    expect(Product.create({ ...validData, stock: 0 }).stock).toBe(0);
  });

  test.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rechaza el stock %j",
    (stock) => {
      expect(() => Product.create({ ...validData, stock })).toThrow(
        new ValidationError("El stock debe ser un entero mayor o igual a 0"),
      );
    },
  );

  test.each(["", "   "])("rechaza la categoría vacía %j", (category) => {
    expect(() => Product.create({ ...validData, category })).toThrow(
      new ValidationError("La categoría es obligatoria"),
    );
  });

  test.each(["", "teclado.png", "ftp://cdn.example.com/a.png", "https://"])(
    "rechaza la imagen que no es una URL http(s) %j",
    (image) => {
      expect(() => Product.create({ ...validData, images: [image] })).toThrow(
        new ValidationError(`La imagen ${image} no es una URL válida`),
      );
    },
  );

  test("acepta varias imágenes http y https", () => {
    const images = [
      "http://cdn.example.com/a.png",
      "https://cdn.example.com/b.jpg",
    ];

    expect(Product.create({ ...validData, images }).images).toEqual(images);
  });

  test("no se ve afectado si se modifica la lista original de imágenes", () => {
    const images = ["https://cdn.example.com/a.png"];
    const product = Product.create({ ...validData, images });

    images.push("https://cdn.example.com/b.png");

    expect(product.images).toEqual(["https://cdn.example.com/a.png"]);
  });

  test("impide modificar sus datos en ejecución", () => {
    const product = Product.create(validData);

    expect(Reflect.set(product, "price", 1)).toBe(false);
    expect(Reflect.set(product, "stock", 99)).toBe(false);
    expect(Reflect.set(product, "name", "Otro")).toBe(false);
    expect(() =>
      (product.images as string[]).push("https://cdn.example.com/x.png"),
    ).toThrow(TypeError);
    expect(product.price).toBe(59.99);
    expect(product.stock).toBe(10);
    expect(product.name).toBe("Teclado mecánico");
    expect(product.images).toHaveLength(1);
  });
});
