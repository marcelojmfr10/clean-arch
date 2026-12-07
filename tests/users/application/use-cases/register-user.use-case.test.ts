import { beforeEach, describe, expect, test, vi } from "vitest";
import { RegisterUserUseCase } from "../../../../src/users/application/use-cases/register-user.use-case.ts";
import { InMemoryUserRepository } from "../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import {
  ConflictError,
  ValidationError,
} from "../../../../src/shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../../src/shared/domain/services/id.generator.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";

const createRepositorySpy = () => ({
  findByEmail: vi.fn(async (_email: string): Promise<User | undefined> => undefined),
  save: vi.fn(async (_user: User): Promise<void> => undefined),
});

const createIdGeneratorStub = (id = ID) => ({
  generate: vi.fn((): string => id),
});

describe("RegisterUserUseCase", () => {
  let repository: InMemoryUserRepository;
  let idGenerator: IdGenerator;
  let useCase: RegisterUserUseCase;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    idGenerator = createIdGeneratorStub();
    useCase = new RegisterUserUseCase({ repository, idGenerator });
  });

  test("registra un usuario nuevo y devuelve la entidad creada", async () => {
    const user = await useCase.execute({ name: "Ana", email: "ana@google.com" });

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("Ana");
    expect(user.email).toBe("ana@google.com");
  });

  test("asigna al usuario el id que entrega el generador", async () => {
    const generator = createIdGeneratorStub();

    const user = await new RegisterUserUseCase({ repository, idGenerator: generator }).execute({
      name: "Ana",
      email: "ana@google.com",
    });

    expect(user.id).toBe(ID);
    expect(generator.generate).toHaveBeenCalledTimes(1);
  });

  test("guarda en el repositorio al usuario que devuelve", async () => {
    const user = await useCase.execute({ name: "Ana", email: "ana@google.com" });

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("normaliza el nombre y el correo antes de guardarlos", async () => {
    const user = await useCase.execute({
      name: "   María Juárez  ",
      email: "  ANA@google.cOM ",
    });

    expect(user.name).toBe("María Juárez");
    expect(user.email).toBe("ana@google.com");
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("registra varios usuarios con correos distintos", async () => {
    const ana = await useCase.execute({ name: "Ana", email: "ana@google.com" });
    const lucia = await useCase.execute({ name: "Lucía", email: "lucia@google.com" });

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(ana);
    await expect(repository.findByEmail("lucia@google.com")).resolves.toBe(lucia);
  });

  test("rechaza el registro cuando el correo ya existe", async () => {
    await useCase.execute({ name: "Ana", email: "ana@google.com" });

    await expect(
      useCase.execute({ name: "Otra Ana", email: "ana@google.com" }),
    ).rejects.toThrow(new ConflictError("El email ya está registrado"));
  });

  test("detecta el correo duplicado aunque venga con otro formato", async () => {
    const original = await useCase.execute({ name: "Ana", email: "ana@google.com" });

    await expect(
      useCase.execute({ name: "Otra Ana", email: "  ANA@GOOGLE.COM " }),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(original);
  });

  test("rechaza el registro si el generador entrega un id inválido", async () => {
    const spy = createRepositorySpy();

    await expect(
      new RegisterUserUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub("no-es-uuid"),
      }).execute({
        name: "Ana",
        email: "ana@google.com",
      }),
    ).rejects.toThrow(new ValidationError("El id debe ser un UUID válido"));
    expect(spy.save).not.toHaveBeenCalled();
  });

  test.each(["", "   "])("rechaza el nombre vacío %j sin tocar el repositorio", async (name) => {
    const spy = createRepositorySpy();

    await expect(
      new RegisterUserUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({
        name,
        email: "ana@google.com",
      }),
    ).rejects.toThrow(new ValidationError("El nombre es obligatorio"));
    expect(spy.findByEmail).not.toHaveBeenCalled();
    expect(spy.save).not.toHaveBeenCalled();
  });

  test.each(["nada.com", "", "juana_10.com"])(
    "rechaza el correo sin @ %j sin tocar el repositorio",
    async (email) => {
      const spy = createRepositorySpy();

      await expect(
        new RegisterUserUseCase({
          repository: spy,
          idGenerator: createIdGeneratorStub(),
        }).execute({
          name: "Lucía Caal",
          email,
        }),
      ).rejects.toThrow(new ValidationError("El email debe de contener un @"));
      expect(spy.findByEmail).not.toHaveBeenCalled();
      expect(spy.save).not.toHaveBeenCalled();
    },
  );

  test("consulta el repositorio con el correo ya normalizado", async () => {
    const spy = createRepositorySpy();

    await new RegisterUserUseCase({
      repository: spy,
      idGenerator: createIdGeneratorStub(),
    }).execute({
      name: "Ana",
      email: "  ANA@google.com ",
    });

    expect(spy.findByEmail).toHaveBeenCalledWith("ana@google.com");
  });

  test("no intenta guardar cuando el correo ya está registrado", async () => {
    const existing = User.create({ id: ID, name: "Ana", email: "ana@google.com" });
    const spy = createRepositorySpy();
    spy.findByEmail.mockResolvedValue(existing);

    await expect(
      new RegisterUserUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({
        name: "Otra Ana",
        email: "ana@google.com",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("propaga el error del repositorio al guardar", async () => {
    const spy = createRepositorySpy();
    spy.save.mockRejectedValue(new ConflictError("El email ya está registrado"));

    await expect(
      new RegisterUserUseCase({
        repository: spy,
        idGenerator: createIdGeneratorStub(),
      }).execute({
        name: "Ana",
        email: "ana@google.com",
      }),
    ).rejects.toThrow(new ConflictError("El email ya está registrado"));
  });
});
