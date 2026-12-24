import type UseKeepComposerInView from './types';

// Web's scroll view can't keep content in place as it grows, so it scrolls to the end of the card when the card or the
// view changes size while the composer is focused
const useKeepComposerInView: UseKeepComposerInView = ({scrollViewRef, isComposerFocused}) => {
    const scrollToFocusedComposer = () => {
        if (!isComposerFocused) {
            return;
        }
        // Not animated, so the composer doesn't slide down and back as a comment is added
        scrollViewRef.current?.scrollToEnd({animated: false});
    };

    return {
        scrollToComposer: () => scrollViewRef.current?.scrollToEnd(),
        onLayout: scrollToFocusedComposer,
        onContentSizeChange: scrollToFocusedComposer,
    };
};

export default useKeepComposerInView;
