import type UseScrollToInviteMessage from './types';

const noop = () => {};

/** Android scrolls to the line being typed by itself. */
const useScrollToInviteMessage: UseScrollToInviteMessage = () => ({startScrolling: noop, stopScrolling: noop, scrollToMessage: noop});

export default useScrollToInviteMessage;
