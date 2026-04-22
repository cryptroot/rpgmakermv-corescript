/**
 * String utility functions.
 *
 * These replace the String.prototype extensions from JsExtensions.js:
 *   String.prototype.format   → format(str, ...args)
 *   String.prototype.contains → use native str.includes(search) directly
 *   String.prototype.padZero  → padZero(value, length) in utils/number.ts
 *
 * Note: `String.prototype.contains` is replaced by the native ES6
 * `String.prototype.includes`, so no utility wrapper is needed. Callsites
 * should be updated to `str.includes(search)` directly during Phase 8.
 *
 * Note: `String.prototype.padZero` is the same as `Number.prototype.padZero`
 * and is therefore exported from utils/number.ts as the unified `padZero`.
 */

/**
 * Replaces `%1`, `%2`, … `%N` placeholders in a string with the supplied
 * arguments. Equivalent to `String.prototype.format` from JsExtensions.js.
 *
 * Example:
 *   format('Hello, %1! You have %2 messages.', 'Alice', 3)
 *   // → 'Hello, Alice! You have 3 messages.'
 *
 * @param str  The template string containing `%N` placeholders
 * @param args Replacement values; `%1` maps to `args[0]`, `%2` to `args[1]`, …
 * @returns The formatted string
 */
export function format(str: string, ...args: unknown[]): string {
    return str.replace(/%([0-9]+)/g, (_match, n: string) => {
        return String(args[Number(n) - 1]);
    });
}
