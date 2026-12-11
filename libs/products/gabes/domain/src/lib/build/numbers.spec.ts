import { describe, expect, it } from 'vitest';
import { parseCutLine, readNumber } from './numbers';

describe('typed numbers', () => {
  it.each([
    ['12.75', 12.75],
    ['12,75', 12.75],
    ['١٢٫٧٥', 12.75],
    ['−0,123456789', -0.123456789],
    [' 3 ', 3],
  ])('reads %s', (text, value) => {
    expect(readNumber(text)).toBe(value);
  });

  it('tells empty from not a number', () => {
    expect(readNumber('  ')).toBeNull();
    expect(readNumber('3o')).toBeNaN();
    expect(readNumber('1,2,3')).toBeNaN();
  });
});

describe('cut list lines', () => {
  it.each([
    ['1900 4 posts', 1900, 4, 'posts'],
    ['1900 x 4', 1900, 4, ''],
    ['1900;4;posts', 1900, 4, 'posts'],
    ['1900,4', 1900, 4, ''],
    ['1900,5 4 rails', 1900.5, 4, 'rails'],
    ['١٩٠٠ ٤ أعمدة', 1900, 4, 'أعمدة'],
  ])('reads %s', (line, lengthMm, count, label) => {
    expect(parseCutLine(line)).toEqual({ lengthMm, count, label });
  });

  it('refuses a line without a whole count', () => {
    expect(parseCutLine('1900')).toBeNull();
    expect(parseCutLine('1900 0')).toBeNull();
  });
});
