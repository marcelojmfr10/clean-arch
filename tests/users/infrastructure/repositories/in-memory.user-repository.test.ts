import { beforeEach, describe, expect, test } from "vitest";
import { InMemoryUserRepository } from "../../../../src/users/infrastructure/repositories/in-memory.user-repository.ts";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

describe("InMemoryUserRepository", () => {
  let repository: InMemoryUserRepository;

  beforeEach(() => {
    repository = new InMemoryUserRepository();
  });

  test("devuelve undefined cuando el email no está registrado", async () => {
    await expect(repository.findByEmail("ana@google.com")).resolves.toBeUndefined();
  });

  test("guarda un usuario y lo recupera por su email", async () => {
    const user = User.create("Ana", "ana@google.com");

    await expect(repository.save(user)).resolves.toBeUndefined();
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(user);
  });

  test("rechaza guardar un email ya registrado", async () => {
    await repository.save(User.create("Ana", "ana@google.com"));

    await expect(
      repository.save(User.create("Otra Ana", "ana@google.com")),
    ).rejects.toThrow(new ConflictError("El email ya está registrado"));
  });

  test("conserva al usuario original tras un intento duplicado", async () => {
    const original = User.create("Ana", "ana@google.com");
    await repository.save(original);

    await expect(
      repository.save(User.create("Otra Ana", "ana@google.com")),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(original);
  });

  test("guarda usuarios con emails distintos de forma independiente", async () => {
    const ana = User.create("Ana", "ana@google.com");
    const lucia = User.create("Lucía", "lucia@google.com");

    await repository.save(ana);
    await repository.save(lucia);

    await expect(repository.findByEmail("ana@google.com")).resolves.toBe(ana);
    await expect(repository.findByEmail("lucia@google.com")).resolves.toBe(lucia);
  });

  test("busca por coincidencia exacta del email almacenado", async () => {
    await repository.save(User.create("Ana", "ana@google.com"));

    await expect(repository.findByEmail("ANA@google.com")).resolves.toBeUndefined();
  });

  test("no comparte estado entre instancias del repositorio", async () => {
    await repository.save(User.create("Ana", "ana@google.com"));

    const otherRepository = new InMemoryUserRepository();

    await expect(otherRepository.findByEmail("ana@google.com")).resolves.toBeUndefined();
  });
});
