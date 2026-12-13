import { cn } from './cn';
import { formatCurrency, formatCompact, initials } from './format';

describe('utils', () => {
  it('cn resolves tailwind conflicts', () => {
    expect(cn('px-2 py-1', 'px-4', undefined)).toBe('py-1 px-4');
  });
  it('formats numbers', () => {
    expect(formatCurrency(1234)).toBe('$1,234');
    expect(formatCompact(12500)).toBe('12.5K');
  });
  it('builds initials', () => {
    expect(initials('Ada Byron Lovelace')).toBe('AB');
  });
});
