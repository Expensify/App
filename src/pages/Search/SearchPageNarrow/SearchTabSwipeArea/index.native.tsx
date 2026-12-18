// Lets a swipe over the Spend results pull in the results of the tab next to the active one.
import {useSearchQueryContext} from '@components/Search/SearchContext';
import TabSwipeArea from '@components/TabSwipeArea';

import type {SearchKey} from '@libs/SearchKeyUtils';

import React from 'react';

import type {SearchTabSwipeAreaProps} from './types';

import SearchTabPane from './SearchTabPane';
import SearchTabPeek from './SearchTabPeek';
import {useSearchTabKeys, useSearchTypeMenuTabsActions} from './SearchTypeMenuTabsContext';

function SearchTabSwipeArea({isEnabled, resultsHash, isShowingSkeleton, onSwipeStart, swipeProgress, topInset, topBarOffset, renderResults}: SearchTabSwipeAreaProps) {
    const {currentSearchKey} = useSearchQueryContext();
    const tabKeys = useSearchTabKeys();
    const {getTabs} = useSearchTypeMenuTabsActions();
    const activeIndex = tabKeys.findIndex((tabKey) => tabKey === currentSearchKey);

    return (
        <TabSwipeArea<SearchKey | undefined>
            activeTab={currentSearchKey}
            // at() counts a negative index from the end, and there is no tab before the first one.
            previousTab={activeIndex > 0 ? tabKeys.at(activeIndex - 1) : undefined}
            nextTab={activeIndex === -1 ? undefined : tabKeys.at(activeIndex + 1)}
            isEnabled={isEnabled}
            onSwipeStart={onSwipeStart}
            swipeProgress={swipeProgress}
            topInset={topInset}
            openTab={(tab) => {
                if (!tab) {
                    return;
                }
                getTabs()?.openTab(tab);
            }}
            renderTab={(tab, isActive) => (
                <SearchTabPane
                    isActive={isActive}
                    resultsHash={resultsHash}
                    isShowingSkeleton={isShowingSkeleton}
                    renderResults={renderResults}
                    peek={
                        !!tab && (
                            <SearchTabPeek
                                searchKey={tab}
                                topBarOffset={topBarOffset}
                            />
                        )
                    }
                />
            )}
        />
    );
}

export default SearchTabSwipeArea;
