/**
 * Number utility functions.
 *
 * These replace the Number.prototype extensions from JsExtensions.js:
 *   Number.prototype.clamp   → clamp(value, min, max)
 *   Number.prototype.mod     → mod(value, n)
 *   Number.prototype.padZero → padZero(value, length)
 *   String.prototype.padZero → padZero(value, length)  (same function — both
 *                              the number and string variants are unified here)
 */

/**
 * Returns a number whose value is limited to the given range.
 * Equivalent to `Number.prototype.clamp` from JsExtensions.js.
 *
 * @param value The number to clamp
 * @param min   The lower boundary (inclusive)
 * @param max   The upper boundary (inclusive)
 * @returns A number in the range [min, max]
 */
export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * Returns a modulo value which is always non-negative.
 * Equivalent to `Number.prototype.mod` from JsExtensions.js.
 *
 * Unlike the `%` operator, this never returns a negative result for a positive
 * divisor, making it useful for circular index arithmetic.
 *
 * @param value The dividend
 * @param n     The divisor (should be positive)
 * @returns A non-negative modulo value in the range [0, n)
 */
export function mod(value: number, n: number): number {
    return ((value % n) + n) % n;
}

/**
 * Converts a number or string to a string padded with leading zeros to the
 * given length. Equivalent to both `Number.prototype.padZero` and
 * `String.prototype.padZero` from JsExtensions.js (the original number variant
 * simply delegates to the string variant, so they are unified here).
 *
 * Uses native `String.prototype.padStart` (ES2017+).
 *
 * @param value  The number or string to pad
 * @param length The desired total string length
 * @returns A string representation padded with leading zeros
 */
export function padZero(value: number | string, length: number): string {
    return String(value).padStart(length, '0');
}
