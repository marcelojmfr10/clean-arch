import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { SqliteUserRepository } from "../../../../src/users/infrastructure/repositories/sqlite.user-repository.ts";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import { ConflictError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";
const OTHER_ID = "7a1d2c3b-5e6f-4a8b-9c0d-1e2f3a4b5c6d";

const createUser = (name: string, email: string, id = ID) =>
  User.create({ id, name, email });

describe("SqliteUserRepository", () => {
  let database: Database.Database;
  let repository: SqliteUserRepository;

  beforeEach(() => {
    database = new Database(":memory:");
    repository = new SqliteUserRepository(database);
  });

  afterEach(() => {
    database.close();
  });

  test("devuelve undefined cuando el email no está registrado", async () => {
    await expect(repository.findByEmail("ana@google.com")).resolves.toBeUndefined();
  });

  test("guarda un usuario y lo recupera por su email", async () => {
    const user = createUser("Ana", "ana@google.com");

    await expect(repository.save(user)).resolves.toBeUndefined();
    await expect(repository.findByEmail("ana@google.com")).resolves.toEqual(user);
  });

  test("devuelve una instancia de User", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    await expect(repository.findByEmail("ana@google.com")).resolves.toBeInstanceOf(User);
  });

  test("conserva el rol del usuario guardado", async () => {
    const admin = User.create({ id: ID, name: "Ana", email: "ana@google.com", role: "admin" });
    await repository.save(admin);

    const found = await repository.findByEmail("ana@google.com");

    expect(found?.role).toBe("admin");
  });

  test("rechaza guardar un email ya registrado", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    await expect(
      repository.save(createUser("Otra Ana", "ana@google.com", OTHER_ID)),
    ).rejects.toThrow(new ConflictError("El email ya está registrado"));
  });

  test("conserva al usuario original tras un intento duplicado", async () => {
    const original = createUser("Ana", "ana@google.com");
    await repository.save(original);

    await expect(
      repository.save(createUser("Otra Ana", "ana@google.com", OTHER_ID)),
    ).rejects.toBeInstanceOf(ConflictError);
    await expect(repository.findByEmail("ana@google.com")).resolves.toEqual(original);
  });

  test("guarda usuarios con emails distintos de forma independiente", async () => {
    const ana = createUser("Ana", "ana@google.com");
    const lucia = createUser("Lucía", "lucia@google.com", OTHER_ID);

    await repository.save(ana);
    await repository.save(lucia);

    await expect(repository.findByEmail("ana@google.com")).resolves.toEqual(ana);
    await expect(repository.findByEmail("lucia@google.com")).resolves.toEqual(lucia);
  });

  test("busca por coincidencia exacta del email almacenado", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    await expect(repository.findByEmail("ANA@google.com")).resolves.toBeUndefined();
  });

  test("recupera los datos guardados por otra instancia que comparte la base", async () => {
    const user = createUser("Ana", "ana@google.com");
    await repository.save(user);

    const otherRepository = new SqliteUserRepository(database);

    await expect(otherRepository.findByEmail("ana@google.com")).resolves.toEqual(user);
  });

  test("no comparte estado entre bases de datos distintas", async () => {
    await repository.save(createUser("Ana", "ana@google.com"));

    const otherDatabase = new Database(":memory:");
    const otherRepository = new SqliteUserRepository(otherDatabase);

    await expect(otherRepository.findByEmail("ana@google.com")).resolves.toBeUndefined();
    otherDatabase.close();
  });
});
