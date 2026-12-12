import { env } from '../config/env';
import { errors } from '../domain/errors';
import { hashPassword, verifyPassword } from '../infrastructure/security/password';
import { signToken } from '../infrastructure/security/jwt';
import { toPublicUser, type UserRepository } from './ports';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class AuthService {
  constructor(private readonly users: UserRepository) {}

  async register(input: RegisterInput) {
    const email = input.email.trim().toLowerCase();
    const existing = await this.users.findByEmail(email);

    if (existing) {
      throw errors.conflict('EMAIL_TAKEN', 'That email is already registered');
    }

    const passwordHash = await hashPassword(input.password, env.BCRYPT_ROUNDS);
    const user = await this.users.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'USER',
    });

    return {
      user: toPublicUser(user),
      token: signToken({ sub: user.id, role: user.role }),
    };
  }

  async login(input: LoginInput) {
    const email = input.email.trim().toLowerCase();
    const user = await this.users.findByEmail(email);
    const passwordMatches = user ? await verifyPassword(input.password, user.passwordHash) : false;

    if (!user || !passwordMatches) {
      throw errors.unauthorized('Invalid email or password');
    }

    return {
      user: toPublicUser(user),
      token: signToken({ sub: user.id, role: user.role }),
    };
  }

  async me(userId: string) {
    const user = await this.users.findById(userId);

    if (!user) {
      throw errors.unauthorized('Invalid or expired token');
    }

    return toPublicUser(user);
  }
}
