// Lets a swipe over the Inbox list open the tab next to the active one on narrow layouts.
import TabSwipeArea from '@components/TabSwipeArea';
import type {TabSwipeDirection} from '@components/TabSwipeArea/types';

import useResponsiveLayout from '@hooks/useResponsiveLayout';
import {useSidebarOrderedReportsActions, useSidebarOrderedReportsState} from '@hooks/useSidebarOrderedReports';

import type {ReactNode} from 'react';

import React from 'react';

import INBOX_TAB_ORDER from './INBOX_TAB_ORDER';

type InboxTabSwipeAreaProps = {
    children: ReactNode;
};

function InboxTabSwipeArea({children}: InboxTabSwipeAreaProps) {
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const {activeTab} = useSidebarOrderedReportsState();
    const {setActiveTab} = useSidebarOrderedReportsActions();

    const getAdjacentTab = (direction: TabSwipeDirection) => {
        const adjacentIndex = INBOX_TAB_ORDER.indexOf(activeTab) + direction;

        // at() counts a negative index from the end, and there is no tab before the first one.
        return adjacentIndex < 0 ? undefined : INBOX_TAB_ORDER.at(adjacentIndex);
    };

    return (
        <TabSwipeArea
            isEnabled={shouldUseNarrowLayout}
            contentKey={activeTab}
            hasAdjacentTab={(direction) => !!getAdjacentTab(direction)}
            onSwipe={(direction) => {
                const adjacentTab = getAdjacentTab(direction);
                if (!adjacentTab) {
                    return;
                }
                setActiveTab(adjacentTab);
            }}
        >
            {children}
        </TabSwipeArea>
    );
}

export default InboxTabSwipeArea;
