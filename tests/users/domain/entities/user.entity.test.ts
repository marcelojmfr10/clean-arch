import { describe, expect, test } from "vitest";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import { ValidationError } from "../../../../src/shared/domain/errors/domain.errors.ts";

const ID = "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6b";

describe("User Entity", () => {
  test("crea un usuario y normaliza su nombre y correo", () => {
    const user = User.create({
      id: ID,
      name: "    María Juárez   ",
      email: "  ana@google.cOM ",
    });

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("María Juárez");
    expect(user.email).toBe("ana@google.com");
  });

  test("conserva el id recibido", () => {
    const user = User.create({ id: ID, name: "Ana", email: "ana@google.com" });

    expect(user.id).toBe(ID);
  });

  test("normaliza el id a minúsculas y sin espacios", () => {
    const user = User.create({
      id: `  ${ID.toUpperCase()} `,
      name: "Ana",
      email: "ana@google.com",
    });

    expect(user.id).toBe(ID);
  });

  test.each([
    "",
    "abc",
    "3f2b8c1e4a6d4e2f9b7a1c2d3e4f5a6b",
    "3f2b8c1e-4a6d-4e2f-9b7a-1c2d3e4f5a6",
    "zzzzzzzz-4a6d-4e2f-9b7a-1c2d3e4f5a6b",
  ])("rechaza el id que no es un UUID %j", (id) => {
    expect(() =>
      User.create({ id, name: "Ana", email: "ana@google.com" }),
    ).toThrow(new ValidationError("El id debe ser un UUID válido"));
  });

  test.each(["", "   ", "\t\n"])("rechaza el nombre vacío %j", (name) => {
    expect(() =>
      User.create({ id: ID, name, email: "ana@google.com" }),
    ).toThrow(new ValidationError("El nombre es obligatorio"));
  });

  test.each(["nada.com", "   ", "juana_10.com", ""])(
    "rechaza el correo sin @ %j",
    (email) => {
      expect(() => User.create({ id: ID, name: "Lucía Caal", email })).toThrow(
        new ValidationError("El email debe de contener un @"),
      );
    },
  );

  test("acepta un email con @ según la regla actual de dominio", () => {
    const user = User.create({ id: ID, name: "Gaby", email: "gaby@google.com" });

    expect(user.email).toBe("gaby@google.com");
  });

  test("impide modificar sus datos en ejecución", () => {
    const user = User.create({ id: ID, name: "Ana", email: "ana@google.com" });
    expect(Reflect.set(user, "id", "otro-id")).toBe(false);
    expect(Reflect.set(user, "name", "Pedro")).toBe(false);
    expect(Reflect.set(user, "email", "otro@gmail.com")).toBe(false);
    expect(user.id).toBe(ID);
    expect(user.name).toBe("Ana");
    expect(user.email).toBe("ana@google.com");
  });
});
