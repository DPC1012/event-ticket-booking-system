import { describe, expect, it } from 'vitest';
import { normalizeEventCode } from '../../src/domain/eventRules';

describe('normalizeEventCode', () => {
  it('trims and uppercases the code', () => {
    expect(normalizeEventCode('  gig-1 ')).toBe('GIG-1');
    expect(normalizeEventCode('Gig-1')).toBe('GIG-1');
  });
});
