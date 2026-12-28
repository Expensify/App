/**
 * Points the shared action list ref at LegendList, so scroll managers and pills can drive it, and records the header
 * size LegendList reports, which its state leaves out.
 */
import {useActionListRef} from '@pages/inbox/ActionListContext';
import type {ActionListRef} from '@pages/inbox/ActionListTypes';

import type {LegendListRef} from '@legendapp/list/react-native';

import {useImperativeHandle, useRef} from 'react';

function useLegendListActionListRef() {
    const listRef = useActionListRef();
    const legendListRef = useRef<LegendListRef>(null);
    const headerSizeRef = useRef(0);

    useImperativeHandle(
        listRef,
        (): ActionListRef => ({
            getState: () => {
                const state = legendListRef.current?.getState();
                return state ? {...state, headerSize: headerSizeRef.current} : undefined;
            },
            computeVisibleIndices: () => {
                const state = legendListRef.current?.getState();
                // LegendList can return null bounds during layout despite its numeric public types.
                if (!state || typeof state.start !== 'number' || typeof state.end !== 'number' || state.start < 0 || state.end < state.start) {
                    return undefined;
                }
                return {startIndex: state.start, endIndex: state.end};
            },
            getNativeScrollRef: () => legendListRef.current?.getNativeScrollRef(),
            anchorVisibleContent: (options) => {
                legendListRef.current?.anchorVisibleContent(options);
            },
            scrollToEnd: (options) => {
                legendListRef.current?.scrollToEnd(options);
            },
            scrollToIndex: (options) => {
                legendListRef.current?.scrollToIndex(options);
            },
            scrollToOffset: (options) => {
                legendListRef.current?.scrollToOffset(options);
            },
        }),
        [],
    );

    const recordHeaderSize = ({headerSize}: {headerSize: number}) => {
        headerSizeRef.current = headerSize;
    };

    return {listRef, legendListRef, recordHeaderSize};
}

export default useLegendListActionListRef;
