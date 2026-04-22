/**
 * Unit tests for src/utils — Phase 1 utility functions.
 *
 * Each test verifies behavioural equivalence to the original JsExtensions.js
 * prototype extension it replaces. The original implementation is referenced
 * in comments so parity is easy to audit.
 */

import { describe, it, expect } from 'vitest';
import { clamp, mod, padZero } from './number';
import { format } from './string';
import { arrayEquals } from './array';
import { randomInt } from './math';

// ---------------------------------------------------------------------------
// clamp  (was Number.prototype.clamp)
// ---------------------------------------------------------------------------
describe('clamp', () => {
    it('returns value unchanged when within range', () => {
        expect(clamp(5, 0, 10)).toBe(5);
        expect(clamp(0, 0, 10)).toBe(0);
        expect(clamp(10, 0, 10)).toBe(10);
    });

    it('clamps to min when below range', () => {
        expect(clamp(-5, 0, 10)).toBe(0);
        expect(clamp(-100, -10, 10)).toBe(-10);
    });

    it('clamps to max when above range', () => {
        expect(clamp(15, 0, 10)).toBe(10);
        expect(clamp(100, -10, 10)).toBe(10);
    });

    it('handles floating point values', () => {
        expect(clamp(0.5, 0, 1)).toBe(0.5);
        expect(clamp(1.5, 0, 1)).toBe(1);
        expect(clamp(-0.1, 0, 1)).toBe(0);
    });
});

// ---------------------------------------------------------------------------
// mod  (was Number.prototype.mod)
// ---------------------------------------------------------------------------
describe('mod', () => {
    it('behaves like % for positive inputs', () => {
        expect(mod(10, 3)).toBe(1);
        expect(mod(9, 3)).toBe(0);
    });

    it('always returns a non-negative result for positive divisor', () => {
        expect(mod(-1, 8)).toBe(7);
        expect(mod(-8, 8)).toBe(0);
        expect(mod(-9, 8)).toBe(7);
    });

    it('is useful for circular index arithmetic', () => {
        // Wrap-around from 0 to N
        expect(mod(0 - 1, 4)).toBe(3);
        expect(mod(3 + 1, 4)).toBe(0);
    });
});

// ---------------------------------------------------------------------------
// padZero  (was Number.prototype.padZero and String.prototype.padZero)
// ---------------------------------------------------------------------------
describe('padZero', () => {
    it('pads a number to the given length', () => {
        expect(padZero(5, 3)).toBe('005');
        expect(padZero(42, 4)).toBe('0042');
        expect(padZero(0, 2)).toBe('00');
    });

    it('does not truncate when value is already at or above length', () => {
        expect(padZero(123, 3)).toBe('123');
        expect(padZero(1234, 3)).toBe('1234');
    });

    it('accepts a string value (String.prototype.padZero equivalent)', () => {
        expect(padZero('7', 3)).toBe('007');
        expect(padZero('abc', 5)).toBe('00abc');
    });
});

// ---------------------------------------------------------------------------
// format  (was String.prototype.format)
// ---------------------------------------------------------------------------
describe('format', () => {
    it('replaces %1, %2 placeholders with supplied arguments', () => {
        expect(format('Hello, %1!', 'World')).toBe('Hello, World!');
        expect(format('%1 + %2 = %3', 1, 2, 3)).toBe('1 + 2 = 3');
    });

    it('converts non-string arguments to string', () => {
        expect(format('Value: %1', 42)).toBe('Value: 42');
        expect(format('Flag: %1', true)).toBe('Flag: true');
    });

    it('leaves unmatched placeholders as-is when no arg provided', () => {
        // args[1] is undefined → 'undefined' substituted (matches original JS behaviour)
        expect(format('%1 and %2', 'a')).toBe('a and undefined');
    });

    it('handles a template with no placeholders', () => {
        expect(format('No placeholders here')).toBe('No placeholders here');
    });

    it('handles %1 used multiple times', () => {
        expect(format('%1 %1 %1', 'go')).toBe('go go go');
    });
});

// ---------------------------------------------------------------------------
// arrayEquals  (was Array.prototype.equals)
// ---------------------------------------------------------------------------
describe('arrayEquals', () => {
    it('returns true for identical flat arrays', () => {
        expect(arrayEquals([1, 2, 3], [1, 2, 3])).toBe(true);
        expect(arrayEquals([], [])).toBe(true);
    });

    it('returns false when lengths differ', () => {
        expect(arrayEquals([1, 2], [1, 2, 3])).toBe(false);
        expect(arrayEquals([1, 2, 3], [1, 2])).toBe(false);
    });

    it('returns false when elements differ', () => {
        expect(arrayEquals([1, 2, 3], [1, 2, 4])).toBe(false);
    });

    it('recursively compares nested arrays', () => {
        expect(arrayEquals([[1, 2], [3, 4]], [[1, 2], [3, 4]])).toBe(true);
        expect(arrayEquals([[1, 2], [3, 4]], [[1, 2], [3, 5]])).toBe(false);
    });

    it('uses strict equality for non-array elements', () => {
        expect(arrayEquals(['a', 'b'], ['a', 'b'])).toBe(true);
        expect(arrayEquals([1], ['1'])).toBe(false);
    });
});

// ---------------------------------------------------------------------------
// randomInt  (was Math.randomInt)
// ---------------------------------------------------------------------------
describe('randomInt', () => {
    it('returns an integer in the range [0, max)', () => {
        for (let i = 0; i < 100; i++) {
            const result = randomInt(10);
            expect(result).toBeGreaterThanOrEqual(0);
            expect(result).toBeLessThan(10);
            expect(Number.isInteger(result)).toBe(true);
        }
    });

    it('always returns 0 for max = 1', () => {
        for (let i = 0; i < 20; i++) {
            expect(randomInt(1)).toBe(0);
        }
    });
});
