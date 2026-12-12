import { AuthService } from './application/authService';
import { EventService } from './application/eventService';
import { PrismaEventRepository } from './infrastructure/prisma/eventRepository';
import { PrismaUserRepository } from './infrastructure/prisma/userRepository';

const userRepository = new PrismaUserRepository();
const eventRepository = new PrismaEventRepository();

export const authService = new AuthService(userRepository);
export const eventService = new EventService(eventRepository);
