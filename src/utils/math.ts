/**
 * Math utility functions.
 *
 * These replace the Math extensions from JsExtensions.js:
 *   Math.randomInt → randomInt(max)
 */

/**
 * Generates a random integer in the range [0, max).
 * Equivalent to `Math.randomInt` from JsExtensions.js.
 *
 * @param max The upper boundary (excluded)
 * @returns A random integer in the range [0, max)
 */
export function randomInt(max: number): number {
    return Math.floor(max * Math.random());
}
