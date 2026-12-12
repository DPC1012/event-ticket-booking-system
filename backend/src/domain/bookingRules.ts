import { errors } from './errors';
import { totalCents } from './money';

export function assertValidTicketCount(tickets: number): void {
  if (!Number.isInteger(tickets) || tickets < 1) {
    throw errors.validation('Tickets must be a whole number of at least 1');
  }
}

export function calculateTotalCents(unitPriceCents: number, tickets: number): number {
  return totalCents(unitPriceCents, tickets);
}
