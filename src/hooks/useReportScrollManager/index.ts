import {useActionListContext} from '@pages/inbox/ActionListContext';

import type {ReportScrollManagerData, ScrollToIndexOptions} from './types';

function useReportScrollManager(): ReportScrollManagerData {
    const {getListRef} = useActionListContext();

    /**
     * Scroll to the provided index without animating unless `animated` is set. `isEditing` only matters on web,
     * so the native list scrolls while the user edits a message.
     */
    const scrollToIndex = (index: number, {animated = false, viewOffset, viewPosition}: ScrollToIndexOptions = {}) => {
        const listRef = getListRef();
        if (!listRef?.current) {
            return;
        }
        listRef.current.scrollToIndex({index, animated, viewOffset, viewPosition});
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
        listRef.current.scrollToOffset({offset, animated: false});
    };

    return {scrollToIndex, scrollToBottom, scrollToOffset};
}

export default useReportScrollManager;
