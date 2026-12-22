// Lets a swipe over the Inbox list pull in the tab next to the active one on narrow layouts.
import {DEFAULT_SCROLL_OFFSET_CONTEXT, ScrollOffsetContext} from '@components/ScrollOffsetContextProvider';
import TabSwipeArea from '@components/TabSwipeArea';
import type {TabSwipeAreaProps} from '@components/TabSwipeArea/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {useSidebarOrderedReportsActions, useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';

import type CONST from '@src/CONST';

import type {ReactNode} from 'react';
import type {ValueOf} from 'type-fest';

import React, {useContext, useState} from 'react';

import INBOX_TAB_ORDER from './INBOX_TAB_ORDER';

type InboxTab = ValueOf<typeof CONST.INBOX_TAB>;

type InboxTabSwipeAreaProps = Pick<TabSwipeAreaProps<InboxTab>, 'swipeProgress'> & {
    /** Renders the list of a tab from the IDs of its reports */
    renderList: (reportIDs: string[], tab: InboxTab) => ReactNode;
};

type InboxTabListProps = Pick<InboxTabSwipeAreaProps, 'renderList'> & {
    tab: InboxTab;
    isActive: boolean;
};

function InboxTabList({tab, isActive, renderList}: InboxTabListProps) {
    const {filteredReportIDs} = useSidebarOrderedReportsState();
    const {getReportIDsForTab} = useSidebarOrderedReportsActions();
    const scrollOffset = useContext(ScrollOffsetContext);

    // The provider only keeps the active tab's list up to date. A swipe is short, so the list it had at the start is enough.
    const [peekedReportIDs] = useState(() => (isActive ? undefined : getReportIDsForTab(tab)));

    // Every tab shares the Inbox route's saved offset, so a list that peeks in would open at the active list's offset and overwrite it.
    return (
        <ScrollOffsetContext value={isActive ? scrollOffset : DEFAULT_SCROLL_OFFSET_CONTEXT}>
            {renderList(isActive || !peekedReportIDs ? filteredReportIDs : peekedReportIDs, tab)}
        </ScrollOffsetContext>
    );
}

function InboxTabSwipeArea({swipeProgress, renderList}: InboxTabSwipeAreaProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {activeTab} = useSidebarOrderedReportsState();
    const {setActiveTab} = useSidebarOrderedReportsActions();
    const activeIndex = INBOX_TAB_ORDER.indexOf(activeTab);

    return (
        <TabSwipeArea<InboxTab>
            activeTab={activeTab}
            // at() counts a negative index from the end, and there is no tab before the first one.
            previousTab={activeIndex > 0 ? INBOX_TAB_ORDER.at(activeIndex - 1) : undefined}
            nextTab={INBOX_TAB_ORDER.at(activeIndex + 1)}
            isEnabled={shouldUseNarrowLayout}
            openTab={setActiveTab}
            swipeProgress={swipeProgress}
            renderTab={(tab, isActive) => (
                <InboxTabList
                    tab={tab}
                    isActive={isActive}
                    renderList={renderList}
                />
            )}
        />
    );
}

export default InboxTabSwipeArea;
