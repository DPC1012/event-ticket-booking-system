import { errors } from './errors';

export function normalizeEventCode(code: string): string {
  return code.trim().toUpperCase();
}

export function isEventUpcoming(dateTime: Date, now: Date = new Date()): boolean {
  return dateTime.getTime() > now.getTime();
}

export function assertSeatCount(seats: number): void {
  if (!Number.isInteger(seats) || seats < 1) {
    throw errors.validation('Seats must be a whole number of at least 1');
  }
}
