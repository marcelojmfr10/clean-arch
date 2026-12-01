import { describe, expect, test } from "vitest";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";
import { ValidationError } from "../../../../src/shared/domain/errors/domain.errors.ts";

describe("User Entity", () => {
  test("crea un usuario y normaliza su nombre y correo", () => {
    const user = User.create("    María Juárez   ", "  ana@google.cOM ");

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("María Juárez");
    expect(user.email).toBe("ana@google.com");
  });

  test.each(["", "   ", "\t\n"])("rechaza el nombre vacío %j", (name) => {
    expect(() => User.create(name, "ana@google.com")).toThrow(
      new ValidationError("El nombre es obligatorio"),
    );
  });

  test.each(["nada.com", "   ", "juana_10.com", ""])(
    "rechaza el correo sin @ %j",
    (email) => {
      expect(() => User.create("Lucía Caal", email)).toThrow(
        new ValidationError("El email debe de contener un @"),
      );
    },
  );

  test("acepta un email con @ según la regla actual de dominio", () => {
    const user = User.create("Gaby", "gaby@google.com");

    expect(user.email).toBe("gaby@google.com");
  });

  test("impide modificar sus datos en ejecución", () => {
    const user = User.create("Ana", "ana@google.com");
    expect(Reflect.set(user, "name", "Pedro")).toBe(false);
    expect(Reflect.set(user, "email", "otro@gmail.com")).toBe(false);
    expect(user.name).toBe("Ana");
    expect(user.email).toBe("ana@google.com");
  });
});
