import { NotFoundError } from "../../../shared/domain/errors/domain.errors.ts";
import { User } from "../../domain/entities/user.entity.ts";
import type { UserRepository } from "../../domain/repositories/user.repository.ts";

export interface FindUserByEmailUseCaseDependencies {
  repository: UserRepository;
}

export class FindUserByEmailUseCase {
  private readonly repository: UserRepository;

  constructor({ repository }: FindUserByEmailUseCaseDependencies) {
    this.repository = repository;
  }

  async execute(email: string): Promise<User> {
    const normalizedEmail = User.normalizedEmail(email);
    const user = await this.repository.findByEmail(normalizedEmail);

    if (!user) {
      throw new NotFoundError("Usuario no encontrado");
    }

    return user;
  }
}
