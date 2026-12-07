import { ConflictError } from "../../../shared/domain/errors/domain.errors.ts";
import type { IdGenerator } from "../../../shared/domain/services/id.generator.ts";
import {
  User,
  type CreateUserData,
} from "../../domain/entities/user.entity.ts";
import type { UserRepository } from "../../domain/repositories/user.repository.ts";

export interface RegisterUserUseCaseDependencies {
  repository: UserRepository;
  idGenerator: IdGenerator;
}

export class RegisterUserUseCase {
  private readonly repository: UserRepository;
  private readonly idGenerator: IdGenerator;

  constructor({ repository, idGenerator }: RegisterUserUseCaseDependencies) {
    this.repository = repository;
    this.idGenerator = idGenerator;
  }

  async execute(input: Omit<CreateUserData, "id">): Promise<User> {
    const user = User.create({ ...input, id: this.idGenerator.generate() });

    if (await this.repository.findByEmail(user.email)) {
      throw new ConflictError("El email ya está registrado");
    }

    await this.repository.save(user);

    return user;
  }
}
