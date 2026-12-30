import type IsInputAutoFilled from './types';

// React Native elements have no `matches` method or CSS pseudo-classes to detect autofill with.
const isInputAutoFilled: IsInputAutoFilled = () => false;

export default isInputAutoFilled;
