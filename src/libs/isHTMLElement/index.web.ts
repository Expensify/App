import type IsHTMLElement from './types';

/** Typed guard for refs and event targets, which can also hold non-elements like `window` and `document`. */
const isHTMLElement: IsHTMLElement = (value): value is HTMLElement => typeof HTMLElement !== 'undefined' && value instanceof HTMLElement && typeof value.getAttribute === 'function';

export default isHTMLElement;
