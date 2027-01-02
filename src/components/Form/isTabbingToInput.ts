import type {IsTabbingToInput} from './types';

// Native blur events do not identify a DOM focus destination.
const isTabbingToInput: IsTabbingToInput = () => false;

export default isTabbingToInput;
