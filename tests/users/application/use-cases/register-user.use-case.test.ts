import { beforeEach, describe, expect, test, vi } from "vitest";
import { RegisterUserUseCase } from "../../../../src/users/application/use-cases/register-user.use-case.ts";
import { InMemoryUserRepository } from "../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import {
  ConflictError,
  ValidationError,
} from "../../../../src/shared/domain/errors/domain.errors.ts";

const createRepositorySpy = () => ({
  findByEmail: vi.fn(async (_email: string): Promise<User | undefined> => undefined),
  save: vi.fn(async (_user: User): Promise<void> => undefined),
});

describe("RegisterUserUseCase", () => {
  let repository: InMemoryUserRepository;
  let useCase: RegisterUserUseCase;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
    useCase = new RegisterUserUseCase(repository);
  });

  test("registra un usuario nuevo y devuelve la entidad creada", async () => {
    const user = await useCase.execute("Ana", "ana@google.com");

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("Ana");
    expect(user.email).toBe("ana@google.com");
  });

  test("guarda en el repositorio al usuario que devuelve", async () => {
    const user = await useCase.execute("Ana", "ana@google.com");

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("normaliza el nombre y el correo antes de guardarlos", async () => {
    const user = await useCase.execute("   María Juárez  ", "  ANA@google.cOM ");

    expect(user.name).toBe("María Juárez");
    expect(user.email).toBe("ana@google.com");
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("registra varios usuarios con correos distintos", async () => {
    const ana = await useCase.execute("Ana", "ana@google.com");
    const lucia = await useCase.execute("Lucía", "lucia@google.com");

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(ana);
    await expect(repository.findByEmail("lucia@google.com")).resolves.toBe(lucia);
  });

  test("rechaza el registro cuando el correo ya existe", async () => {
    await useCase.execute("Ana", "ana@google.com");

    await expect(useCase.execute("Otra Ana", "ana@google.com")).rejects.toThrow(
      new ConflictError("El email ya está registrado"),
    );
  });

  test("detecta el correo duplicado aunque venga con otro formato", async () => {
    const original = await useCase.execute("Ana", "ana@google.com");

    await expect(useCase.execute("Otra Ana", "  ANA@GOOGLE.COM ")).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(original);
  });

  test.each(["", "   "])("rechaza el nombre vacío %j sin tocar el repositorio", async (name) => {
    const spy = createRepositorySpy();

    await expect(new RegisterUserUseCase(spy).execute(name, "ana@google.com")).rejects.toThrow(
      new ValidationError("El nombre es obligatorio"),
    );
    expect(spy.findByEmail).not.toHaveBeenCalled();
    expect(spy.save).not.toHaveBeenCalled();
  });

  test.each(["nada.com", "", "juana_10.com"])(
    "rechaza el correo sin @ %j sin tocar el repositorio",
    async (email) => {
      const spy = createRepositorySpy();

      await expect(new RegisterUserUseCase(spy).execute("Lucía Caal", email)).rejects.toThrow(
        new ValidationError("El email debe de contener un @"),
      );
      expect(spy.findByEmail).not.toHaveBeenCalled();
      expect(spy.save).not.toHaveBeenCalled();
    },
  );

  test("consulta el repositorio con el correo ya normalizado", async () => {
    const spy = createRepositorySpy();

    await new RegisterUserUseCase(spy).execute("Ana", "  ANA@google.com ");

    expect(spy.findByEmail).toHaveBeenCalledWith("ana@google.com");
  });

  test("no intenta guardar cuando el correo ya está registrado", async () => {
    const existing = User.create("Ana", "ana@google.com");
    const spy = createRepositorySpy();
    spy.findByEmail.mockResolvedValue(existing);

    await expect(
      new RegisterUserUseCase(spy).execute("Otra Ana", "ana@google.com"),
    ).rejects.toBeInstanceOf(ConflictError);
    expect(spy.save).not.toHaveBeenCalled();
  });

  test("propaga el error del repositorio al guardar", async () => {
    const spy = createRepositorySpy();
    spy.save.mockRejectedValue(new ConflictError("El email ya está registrado"));

    await expect(new RegisterUserUseCase(spy).execute("Ana", "ana@google.com")).rejects.toThrow(
      new ConflictError("El email ya está registrado"),
    );
  });
});
