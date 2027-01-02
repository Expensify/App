import type UseCopySelectionEvent from './types';

// Native has no document to receive copy events.
const useCopySelectionEvent: UseCopySelectionEvent = () => {};

export default useCopySelectionEvent;
