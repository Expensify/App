/** Keeps the content at the bottom edge of the report-actions list in place when the list viewport changes height. */
import usePrevious from '@hooks/usePrevious';

import {useIsFocused} from '@react-navigation/native';
import {useEffect} from 'react';

import type {UseViewportBottomAnchorParams, ViewportBottomAnchor} from './types';

import useViewportBottomScrollCorrection from './useViewportBottomScrollCorrection';

function useViewportBottomAnchor({legendListRef, listData, listID}: UseViewportBottomAnchorParams): ViewportBottomAnchor {
    const scrollCorrection = useViewportBottomScrollCorrection({legendListRef, listData, listID});
    const {startViewportAnchor} = scrollCorrection;
    const isFocused = useIsFocused();
    const wasFocused = usePrevious(isFocused);

    // The keyboard can close while a thread covers the chat. The list restores its scroll position
    // when it reappears, so the next resize must start from that visible bottom edge.
    useEffect(() => {
        if (!isFocused || wasFocused) {
            return;
        }
        startViewportAnchor();
    }, [isFocused, wasFocused, startViewportAnchor]);

    // LegendList renders its own scroll view on web.
    return {...scrollCorrection, renderScrollComponent: undefined};
}

export default useViewportBottomAnchor;
