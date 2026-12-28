/**
 * Web builds resolve `jquery` to this module, so it no longer ships in the vendors bundle (~105 KB minified).
 *
 * Only expensify-common's `Str` reaches jQuery in App, and it checks `typeof $ !== 'undefined'` before using it,
 * falling back to `html-entities` (already bundled) for HTML encoding and decoding. Exporting `undefined` takes that
 * fallback. expensify-common's `Network` and `Templates` use jQuery unguarded, so they must not be used on web while
 * this alias exists (App doesn't import either). The proper fix is dropping the jQuery import from expensify-common's
 * str.js; this alias goes away then.
 */
export default undefined;
