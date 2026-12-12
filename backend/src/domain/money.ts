import { errors } from './errors';

const CENT_TOLERANCE = 1e-6;

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw errors.validation('Amount must be a finite number');
  }

  if (amount < 0) {
    throw errors.validation('Amount cannot be negative');
  }

  const scaled = amount * 100;
  const cents = Math.round(scaled);

  if (Math.abs(scaled - cents) > CENT_TOLERANCE) {
    throw errors.validation('Amount can have at most two decimal places');
  }

  return cents;
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export function totalCents(unitPriceCents: number, quantity: number): number {
  return unitPriceCents * quantity;
}
