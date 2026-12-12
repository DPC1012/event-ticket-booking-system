import { describe, expect, it } from 'vitest';
import { assertValidTicketCount, calculateTotalCents } from '../../src/domain/bookingRules';

describe('bookingRules', () => {
  it('accepts a whole number of at least one', () => {
    expect(() => assertValidTicketCount(1)).not.toThrow();
    expect(() => assertValidTicketCount(10)).not.toThrow();
  });

  it.each([[0], [-1], [1.5], [Number.NaN]])('rejects %s tickets', (tickets) => {
    expect(() => assertValidTicketCount(tickets)).toThrow();
  });

  it('calculates the total in cents from the unit price', () => {
    expect(calculateTotalCents(2550, 2)).toBe(5100);
  });
});
