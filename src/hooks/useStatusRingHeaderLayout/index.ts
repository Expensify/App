import type {UseStatusRingHeaderLayout} from './types';

/**
 * Only the iPhone Duo's inner panel puts the status bar in a corner of a tall top inset, so on every other platform
 * headers stay below the top inset.
 */
const useStatusRingHeaderLayout: UseStatusRingHeaderLayout = () => undefined;

export default useStatusRingHeaderLayout;
