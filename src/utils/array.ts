/**
 * Array utility functions.
 *
 * These replace the Array.prototype extensions from JsExtensions.js:
 *   Array.prototype.equals   → arrayEquals(a, b)
 *   Array.prototype.clone    → use spread [...arr] directly (native ES6)
 *   Array.prototype.contains → use native arr.includes(el) directly (native ES6)
 *
 * Note: `Array.prototype.clone` and `Array.prototype.contains` have direct
 * native ES6+ equivalents (`[...arr]` and `arr.includes(el)` respectively).
 * Callsites should be updated to those forms during Phase 8. No wrappers are
 * provided for them here.
 *
 * `arrayEquals` has no native equivalent and is therefore the only function
 * exported from this module.
 */

/**
 * Performs a deep equality check between two arrays.
 * Equivalent to `Array.prototype.equals` from JsExtensions.js.
 *
 * Recursively compares nested arrays; uses strict equality (`===`) for
 * all non-array elements.
 *
 * @param a The first array
 * @param b The second array to compare against
 * @returns `true` if both arrays have the same length and all elements are equal
 */
export function arrayEquals(a: unknown[], b: unknown[]): boolean {
    if (!b || a.length !== b.length) {
        return false;
    }
    for (let i = 0; i < a.length; i++) {
        if (Array.isArray(a[i]) && Array.isArray(b[i])) {
            if (!arrayEquals(a[i] as unknown[], b[i] as unknown[])) {
                return false;
            }
        } else if (a[i] !== b[i]) {
            return false;
        }
    }
    return true;
}
