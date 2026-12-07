import { beforeEach, describe, expect, test, vi } from "vitest";
import { CreateProductUseCase } from "../../../../src/products/application/use-cases/create-product.use-case.ts";
import { InMemoryProductRepository } from "../../../../src/products/infrastructure/repositories/in-memory.product-repository.ts";
import { Product } from "../../../../src/products/domain/entities/product.entity.ts";
import {
  ConflictError,
  ValidationError,
} from "../../../../src/shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../../src/shared/domain/services/id.generator.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";

const input = {
  name: "Teclado",
  price: 59.99,
  stock: 10,
  description: "Teclado mecánico",
  category: "periféricos",
  images: ["https://cdn.example.com/teclado.png"],
};

const createRepositorySpy = () => ({
  findById: vi.fn(async (_id: string): Promise<Product | undefined> => undefined),
  findByName: vi.fn(
    async (_name: string): Promise<Product | undefined> => undefined,
  ),
  findAll: vi.fn(async (): Promise<Product[]> => []),
  save: vi.fn(async (_product: Product): Promise<void> => undefined),
});

const createIdGeneratorStub = (...ids: string[]) => {
  const queue = ids.length ? ids : [ID];
  let index = 0;
  return { generate: vi.fn((): string => queue[index++ % queue.length]!) };
};

describe("CreateProductUseCase", () => {
  let repository: InMemoryProductRepository;
  let idGenerator: IdGenerator;
  let useCase: CreateProductUseCase;

  beforeEach(() => {
    repository = new InMemoryProductRepository();
    idGenerator = createIdGeneratorStub(ID, OTHER_ID);
    useCase = new CreateProductUseCase({ repository, idGenerator });
  });

  test("crea un producto nuevo y devuelve la entidad creada", async () => {
    const product = await useCase.execute(input);

    expect(product).toBeInstanceOf(Product);
    expect(product.name).toBe("Teclado");
    expect(product.price).toBe(59.99);
    expect(product.stock).toBe(10);
    expect(product.description).toBe("Teclado mecánico");
    expect(product.category).toBe("periféricos");
    expect(product.images).toEqual(["https://cdn.example.com/teclado.png"]);
  });

  test("crea un producto solo con los datos obligatorios", async () => {
    const product = await useCase.execute({
      name: "Mouse",
      price: 20,
      category: "periféricos",
    });

    expect(product.stock).toBe(0);
    expect(product.description).toBe("");
    expect(product.images).toEqual([]);
  });

  test("asigna al producto el id que entrega el generador", async () => {
    const generator = createIdGeneratorStub();

    const product = await new CreateProductUseCase({ repository, idGenerator: generator }).execute(input);

    expect(product.id).toBe(ID);
    expect(generator.generate).toHaveBeenCalledTimes(1);
  });

  test("guarda en el repositorio el producto que devuelve", async () => {
    const product = await useCase.execute(input);

    await expect(repository.findById(ID)).resolves.toBe(product);
  });

  test("crea varios productos con nombres distintos", async () => {
    const first = await useCase.execute(input);
    const second = await useCase.execute({ ...input, name: "Mouse" });

    await expect(repository.findAll()).resolves.toEqual([first, second]);
  });

  test("rechaza la creación cuando el nombre ya existe", async () => {
    await useCase.execute(input);

    await expect(useCase.execute(input)).rejects.toThrow(
      new ConflictError("El nombre del producto ya está registrado"),
    );
  });

  test("detecta el nombre duplicado aunque venga con espacios", async () => {
    await useCase.execute(input);

    await expect(
      useCase.execute({ ...input, name: "  Teclado  " }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  test("no intenta guardar cuando el nombre ya está registrado", async () => {
    const existing = Product.create({ ...input, id: OTHER_ID });
    const spy = createRepositorySpy();
    spy.findByName.mockResolvedValue(existing);

    await expect(
      new CreateProductUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute(input),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("consulta el repositorio con el nombre ya normalizado", async () => {
    const spy = createRepositorySpy();

    await new CreateProductUseCase({
      repository: spy,
      idGenerator: createIdGeneratorStub(),
    }).execute({
      ...input,
      name: "  Teclado ",
    });

    expect(spy.findByName).toHaveBeenCalledWith("Teclado");
  });

  test.each([0, -10])("rechaza el precio %j sin tocar el repositorio", async (price) => {
    const spy = createRepositorySpy();

    await expect(
      new CreateProductUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({ ...input, price }),
    ).rejects.toThrow(new ValidationError("El precio debe ser un número mayor a 0"));
    expect(spy.findByName).not.toHaveBeenCalled();
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("rechaza una imagen inválida sin tocar el repositorio", async () => {
    const spy = createRepositorySpy();

    await expect(
      new CreateProductUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({
        ...input,
        images: ["teclado.png"],
      }),
    ).rejects.toThrow(new ValidationError("La imagen teclado.png no es una URL válida"));
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("rechaza la creación si el generador entrega un id inválido", async () => {
    const spy = createRepositorySpy();

    await expect(
      new CreateProductUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub("no-es-uuid"),
      }).execute(input),
    ).rejects.toThrow(new ValidationError("El id debe ser un UUID válido"));
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("propaga el error del repositorio al guardar", async () => {
    const spy = createRepositorySpy();
    spy.save.mockRejectedValue(
      new ConflictError("El nombre del producto ya está registrado"),
    );

    await expect(
      new CreateProductUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute(input),
    ).rejects.toThrow(new ConflictError("El nombre del producto ya está registrado"));
  });
});
