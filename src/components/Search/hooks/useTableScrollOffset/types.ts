import type {ComponentRef, RefObject} from 'react';
import type {View} from 'react-native';

/** Where the Spend table was last scrolled sideways, kept outside React so a new search can restore it before paint. */
type HorizontalScrollOffsetStore = {
    get: () => number;
    set: (offset: number) => void;
};

type UseTableScrollOffset = (
    containerRef: RefObject<ComponentRef<typeof View> | null>,
    isListScrollingBothAxes: boolean,
    scrollOffset: HorizontalScrollOffsetStore,
    restoreKey: unknown,
) => void;

export default HorizontalScrollOffsetStore;
export type {UseTableScrollOffset};
