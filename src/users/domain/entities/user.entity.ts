import { ValidationError } from "../../../shared/domain/errors/domain.errors.ts";

const userRoles = ["user", "admin", "sales"] as const;
export type UserRole = (typeof userRoles)[number];

const uuidPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

export interface CreateUserData {
  id: string;
  name: string;
  email: string;
  role?: UserRole;
}

export class User {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly role: UserRole;

  private constructor(user: {
    id: string;
    name: string;
    email: string;
    role: UserRole;
  }) {
    const { id, name, email, role } = user;
    this.id = id;
    this.name = name;
    this.email = email;
    this.role = role;

    Object.freeze(this);
  }

  static create(input: CreateUserData): User {
    const { id, name, email, role = "user" } = input;
    const cleanId = id.trim().toLowerCase();
    const cleanName = name.trim();
    const cleanEmail = User.normalizedEmail(email);

    if (!uuidPattern.test(cleanId))
      throw new ValidationError("El id debe ser un UUID válido");

    if (!cleanName) throw new ValidationError("El nombre es obligatorio");
    if (!cleanEmail.includes("@"))
      throw new ValidationError("El email debe de contener un @");

    if (!userRoles.includes(role))
      throw new ValidationError(`El role ${role} no es válido`);

    return new User({ id: cleanId, name: cleanName, email: cleanEmail, role });
  }

  static normalizedEmail(email: string) {
    return email.trim().toLowerCase();
  }
}
