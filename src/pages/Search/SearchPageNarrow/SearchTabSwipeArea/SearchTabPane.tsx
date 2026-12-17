// One Spend tab inside the swipe area. The page can only show the results of the search it is on, so a tab that is pulled in
// starts with a peek of its results. The peek stays on top after the swipe until the page's own results have laid out below it.
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {useEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';

import type {SearchTabSwipeAreaProps} from './types';

type SearchTabPaneProps = Pick<SearchTabSwipeAreaProps, 'resultsHash' | 'isShowingSkeleton' | 'renderResults'> & {
    /** Whether the page is on the search of this tab */
    isActive: boolean;
    peek: ReactNode;
};

function SearchTabPane({isActive, resultsHash, isShowingSkeleton, renderResults, peek}: SearchTabPaneProps) {
    const styles = useThemeStyles();
    const [isPeekShown, setIsPeekShown] = useState(!isActive);
    const [readyHash, setReadyHash] = useState<number>();

    if (isPeekShown && isActive && (isShowingSkeleton || readyHash === resultsHash)) {
        setIsPeekShown(false);
    }

    const isCoveringResults = isPeekShown && isActive;
    useEffect(() => {
        if (!isCoveringResults) {
            return;
        }
        const timeoutID = setTimeout(() => setIsPeekShown(false), CONST.TAB_SWIPE.MAX_CONTENT_WAIT);
        return () => clearTimeout(timeoutID);
    }, [isCoveringResults]);

    return (
        <>
            {isActive && renderResults({isCovered: isPeekShown, onResultsReady: setReadyHash})}
            {isPeekShown && (
                <View
                    style={[StyleSheet.absoluteFill, styles.appBG]}
                    // The peek is gone in a moment, so a tap on it must not open a row or reach the results below.
                    pointerEvents="box-only"
                >
                    {peek}
                </View>
            )}
        </>
    );
}

export default SearchTabPane;
