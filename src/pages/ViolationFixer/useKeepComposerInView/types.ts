import type {KeyboardScrollable} from '@hooks/useKeyboardDrivenScroll/types';

import type Animated from 'react-native-reanimated';
import type {AnimatedRef} from 'react-native-reanimated';

type UseKeepComposerInViewParams = {
    scrollViewRef: AnimatedRef<KeyboardScrollable>;

    /** An empty view right after the card, at index 1 of the scroll view's content */
    cardEndRef: AnimatedRef<Animated.View>;

    isComposerFocused: boolean;
};

/** Brings the composer into view when it gets focus, and props for the scroll view that keep it there as the user writes */
type KeepComposerInView = {
    scrollToComposer: () => void;
    onLayout?: () => void;
    onContentSizeChange?: () => void;
    maintainVisibleContentPosition?: {minIndexForVisible: number};
};

type UseKeepComposerInView = (params: UseKeepComposerInViewParams) => KeepComposerInView;

export default UseKeepComposerInView;
