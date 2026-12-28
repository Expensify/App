import {useEffect} from 'react';
import {measure, scrollTo, useFrameCallback, useScrollOffset, useSharedValue} from 'react-native-reanimated';

import type UseKeepComposerInView from './types';

/** Keeps the view after the card in place, which is the first one the scroll view looks at */
const MAINTAIN_CARD_END_POSITION = {minIndexForVisible: 1};

// While the composer is focused, the end of the card stays at the bottom of the view. When a comment or a line of text
// grows the card, the scroll view keeps the card's end in place itself, in the same frame. When the keyboard or the
// footer changes the view's height, a frame callback scrolls on the UI thread in the frame the height changes. A drag
// changes neither, so the user can still scroll up to read the card.
const useKeepComposerInView: UseKeepComposerInView = ({scrollViewRef, cardEndRef, isComposerFocused}) => {
    const scrollOffset = useScrollOffset(scrollViewRef);
    const followedViewHeight = useSharedValue<number | null>(null);

    const follower = useFrameCallback(() => {
        'worklet';

        const cardEnd = measure(cardEndRef);
        const view = measure(scrollViewRef);
        if (!cardEnd || !view || followedViewHeight.get() === view.height) {
            return;
        }
        followedViewHeight.set(view.height);
        const overflow = cardEnd.pageY - (view.pageY + view.height);
        scrollTo(scrollViewRef, 0, Math.max(scrollOffset.get() + overflow, 0), false);
    }, false);

    useEffect(() => follower.setActive(isComposerFocused), [follower, isComposerFocused]);

    return {
        // The follower's first frame after focus brings the composer into view
        scrollToComposer: () => followedViewHeight.set(null),
        maintainVisibleContentPosition: isComposerFocused ? MAINTAIN_CARD_END_POSITION : undefined,
    };
};

export default useKeepComposerInView;
