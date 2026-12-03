import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import {
  User,
  type CreateUserData,
} from "../../domain/entities/user.entity.ts";
import type { UserRepository } from "../../domain/repositories/user.repository.ts";

export class RegisterUserUseCase {
  private readonly repository: UserRepository;

  constructor(repository: UserRepository) {
    this.repository = repository;
  }

  async execute(input: CreateUserData): Promise<User> {
    const user = User.create(input);

    if (await this.repository.findByEmail(user.email)) {
      throw new ConflictError("El email ya está registrado");
    }

    await this.repository.save(user);

    return user;
  }
}
