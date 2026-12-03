import { beforeEach, describe, expect, test } from "vitest";
import { InMemoryUserRepository } from "../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";

const createUser = (name: string, email: string) =>
  User.create({ id: ID, name, email });

describe("InMemoryUserRepository", () => {
  let repository: InMemoryUserRepository;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
  });

  test("devuelve undefined cuando el email no está registrado", async () => {
    await expect(repository.findByEmail("ana@google.com")).resolves.toBeUndefined();
  });

  test("guarda un usuario y lo recupera por su email", async () => {
    const user = createUser("Ana", "ana@google.com");

    await expect(repository.save(user)).resolves.toBeUndefined();
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("rechaza guardar un email ya registrado", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    await expect(
      repository.save(createUser("Otra Ana", "ana@google.com")),
    ).rejects.toThrow(new ConflictError("El email ya está registrado"));
  });

  test("conserva al usuario original tras un intento duplicado", async () => {
    const original = createUser("Ana", "ana@google.com");
    await repository.save(original);

    await expect(
      repository.save(createUser("Otra Ana", "ana@google.com")),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(original);
  });

  test("guarda usuarios con emails distintos de forma independiente", async () => {
    const ana = createUser("Ana", "ana@google.com");
    const lucia = createUser("Lucía", "lucia@google.com");

    await repository.save(ana);
    await repository.save(lucia);

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(ana);
    await expect(repository.findByEmail("lucia@google.com")).resolves.toBe(lucia);
  });

  test("busca por coincidencia exacta del email almacenado", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    await expect(repository.findByEmail("ANA@google.com")).resolves.toBeUndefined();
  });

  test("no comparte estado entre instancias del repositorio", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    const otherRepository = new InMemoryUserRepository();

    await expect(otherRepository.findByEmail("ana@google.com")).resolves.toBeUndefined();
  });
});
