import { AuthService } from './application/authService';
import { PrismaUserRepository } from './infrastructure/prisma/userRepository';

const userRepository = new PrismaUserRepository();

export const authService = new AuthService(userRepository);
