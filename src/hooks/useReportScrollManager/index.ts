import {useActionListContext} from '@pages/inbox/ActionListContext';

import type {ReportScrollManagerData, ScrollToIndexOptions} from './types';

function useReportScrollManager(): ReportScrollManagerData {
    const {getListRef} = useActionListContext();

    /**
     * Scroll to the provided index. When `isEditing` is set we skip the scroll so the list doesn't
     * jump while the user is editing a message.
     */
    const scrollToIndex = (index: number, {isEditing = false, animated = true, viewOffset, viewPosition}: ScrollToIndexOptions = {}) => {
        const listRef = getListRef();
        if (!listRef?.current || isEditing) {
            return;
        }

        // When LegendList scrolls instantly while a smooth scroll still animates, iOS 18 Safari moves the page but not what
        // it shows, so the chat goes blank and later jumps snap back to the smooth scroll's target. Browsers without
        // `scrollend` (Safari before 26.2) jump instead, like the Latest messages pill does.
        listRef.current.scrollToIndex({index, animated: animated && 'onscrollend' in HTMLElement.prototype, viewOffset, viewPosition});
    };

    /** Scroll to the bottom of the chronological action list. */
    const scrollToBottom = () => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }

        listRef.current.scrollToEnd({animated: false});
    };

    const scrollToOffset = (offset: number) => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }

        listRef.current.scrollToOffset({animated: true, offset});
    };

    return {scrollToIndex, scrollToBottom, scrollToOffset};
}

export default useReportScrollManager;
