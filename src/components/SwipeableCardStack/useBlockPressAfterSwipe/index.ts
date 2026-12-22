import type UseBlockPressAfterSwipe from './types';

/** On native, a gesture handler that activates cancels the touch for the pressables under it, so there is nothing to block. */
const useBlockPressAfterSwipe: UseBlockPressAfterSwipe = () => ({
    ref: {current: null},
    blockNextPress: () => {},
});

export default useBlockPressAfterSwipe;
