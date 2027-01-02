/**
 * Points the shared action list ref at LegendList, so scroll managers and pills can drive it, and records the header
 * and footer sizes LegendList reports: its state leaves out the header, and pagination measures past the footer.
 */
import {useActionListRef} from '@pages/inbox/ActionListContext';
import type {ActionListRef} from '@pages/inbox/ActionListTypes';

import type {LegendListRef} from '@legendapp/list/react-native';

import {useImperativeHandle, useRef} from 'react';

function useLegendListActionListRef() {
    const listRef = useActionListRef();
    const legendListRef = useRef<LegendListRef>(null);
    const headerSizeRef = useRef(0);
    const footerSizeRef = useRef(0);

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

    const recordHeaderAndFooterSizes = ({headerSize, footerSize}: {headerSize: number; footerSize: number}) => {
        headerSizeRef.current = headerSize;
        footerSizeRef.current = footerSize;
    };

    return {listRef, legendListRef, footerSizeRef, recordHeaderAndFooterSizes};
}

export default useLegendListActionListRef;
