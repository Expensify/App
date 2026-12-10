import {useActionListContext} from '@pages/inbox/ActionListContext';

import type {ReportScrollManagerData, ScrollToIndexOptions} from './types';

type NativeScrollRef = {
    scrollToEnd: (params?: {animated?: boolean}) => void;
};

function canScrollToEnd(scrollView: unknown): scrollView is NativeScrollRef {
    return typeof scrollView === 'object' && scrollView !== null && 'scrollToEnd' in scrollView && typeof scrollView.scrollToEnd === 'function';
}

function useReportScrollManager(): ReportScrollManagerData {
    const {getListRef} = useActionListContext();

    /**
     * Scroll to the provided index. `isEditing` is accepted for signature parity with the web
     * implementation but is a no-op here, matching the previous native behavior. `animated`
     * defaults to `false` to match FlashList's default (the previous native call omitted it).
     */
    const scrollToIndex = (index: number, {animated = false, viewOffset, viewPosition}: ScrollToIndexOptions = {}) => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }
        listRef.current.scrollToIndex({index, animated, viewOffset, viewPosition});
    };

    /**
     * Scroll to the bottom of the inverted FlatList.
     * When FlatList is inverted it's "bottom" is really it's top
     */
    const scrollToBottom = () => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }

        listRef.current.scrollToIndex({animated: false, index: 0});
    };

    /**
     * Scroll to the end of the FlatList.
     */
    const scrollToEnd = () => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }

        const scrollViewRef = listRef.current.getNativeScrollRef?.();
        // Try to scroll on underlying scrollView if available, fallback to usual listRef
        if (canScrollToEnd(scrollViewRef)) {
            scrollViewRef.scrollToEnd({animated: false});
            return;
        }

        listRef.current.scrollToEnd({animated: false});
    };

    const scrollToOffset = (offset: number) => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }
        listRef.current.scrollToOffset({offset, animated: false});
    };

    return {scrollToIndex, scrollToBottom, scrollToEnd, scrollToOffset};
}

export default useReportScrollManager;
