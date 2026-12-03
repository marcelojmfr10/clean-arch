import { ValidationError } from "../../../shared/domain/errors/domain.errors.ts";

const userRoles = ["user", "admin", "sales"] as const;
export type UserRole = (typeof userRoles)[number];

export interface CreateUserData {
  name: string;
  email: string;
  role?: UserRole;
}

export class User {
  // readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;

  private constructor(user: { name: string; email: string; role: UserRole }) {
    const { name, email, role } = user;
    this.name = name;
    this.email = email;
    this.role = role;

    Object.freeze(this);
  }

  static create(input: CreateUserData): User {
    const { name, email, role = "user" } = input;
    const cleanName = name.trim();
    const cleanEmail = User.normalizedEmail(email);

    if (!cleanName) throw new ValidationError("El nombre es obligatorio");
    if (!cleanEmail.includes("@"))
      throw new ValidationError("El email debe de contener un @");

    if (!userRoles.includes(role))
      throw new ValidationError(`El role ${role} no es válido`);

    return new User({ name: cleanName, email: cleanEmail, role });
  }

  static normalizedEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
