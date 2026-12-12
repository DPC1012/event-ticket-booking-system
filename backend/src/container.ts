import { AuthService } from './application/authService';
import { BookingService } from './application/bookingService';
import { EventService } from './application/eventService';
import { PrismaBookingRepository } from './infrastructure/prisma/bookingRepository';
import { PrismaEventRepository } from './infrastructure/prisma/eventRepository';
import { PrismaUserRepository } from './infrastructure/prisma/userRepository';

const userRepository = new PrismaUserRepository();
const eventRepository = new PrismaEventRepository();
const bookingRepository = new PrismaBookingRepository();

export const authService = new AuthService(userRepository);
export const eventService = new EventService(eventRepository);
export const bookingService = new BookingService(bookingRepository);
