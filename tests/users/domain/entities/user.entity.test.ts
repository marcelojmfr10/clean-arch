import { describe, expect, test } from "vitest";
import { User } from "../../../../src/users/domain/entities/user.entity.ts";

describe("User Entity", () => {
  test("crea un usuario y normaliza su nombre y correo", () => {
    const user = User.create("    María Juárez   ", "  ana@google.cOM ");

    expect(user).toBeInstanceOf(User);
    expect(user.name).toBe("María Juárez");
    expect(user.email).toBe("ana@google.com");
  });
});
