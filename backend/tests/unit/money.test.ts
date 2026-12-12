import { describe, expect, it } from 'vitest';
import { fromCents, toCents } from '../../src/domain/money';

describe('money', () => {
  it('converts major units to integer cents', () => {
    expect(toCents(25.5)).toBe(2550);
    expect(toCents(0)).toBe(0);
    expect(toCents(19.99)).toBe(1999);
  });

  it('rejects amounts with more than two decimal places', () => {
    expect(() => toCents(25.555)).toThrow();
  });

  it('rejects negative and non-finite amounts', () => {
    expect(() => toCents(-1)).toThrow();
    expect(() => toCents(Number.NaN)).toThrow();
    expect(() => toCents(Number.POSITIVE_INFINITY)).toThrow();
  });

  it('converts cents back to major units', () => {
    expect(fromCents(2550)).toBe(25.5);
    expect(fromCents(0)).toBe(0);
  });
});
