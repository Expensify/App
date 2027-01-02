import type IsEnterWhileComposition from './types';

// Native key press events don't report IME composition.
const isEnterWhileComposition: IsEnterWhileComposition = () => false;

export default isEnterWhileComposition;
