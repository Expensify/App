import type IsHTMLElement from './types';

/** React Native has an `HTMLElement` global too, but its host views lack DOM methods like `getAttribute`, so none of them counts as one. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars -- a type predicate has to name its parameter
const isHTMLElement: IsHTMLElement = (value): value is HTMLElement => false;

export default isHTMLElement;
