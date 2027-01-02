import type {IsTextEntryElement, IsTextFieldElement} from './types';

// Event targets on native are host views, never DOM elements.
const isTextFieldElement: IsTextFieldElement = () => false;
const isTextEntryElement: IsTextEntryElement = () => false;

export {isTextEntryElement, isTextFieldElement};
