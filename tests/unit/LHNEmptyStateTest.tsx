import {render, screen} from '@testing-library/react-native';

import LHNEmptyState from '@components/LHNOptionsList/LHNEmptyState';

import CONST from '@src/CONST';

import React from 'react';

jest.mock('@hooks/useLocalize', () => ({__esModule: true, default: () => ({translate: (key: string) => key})}));
jest.mock('@components/LHNOptionsList/useEmptyLHNIllustration', () => ({__esModule: true, default: () => ({})}));
jest.mock('@hooks/useSidebarOrderedReports', () => ({
    useSidebarOrderedReportsState: () => ({activeTab: 'all'}),
    useSidebarOrderedReportsActions: () => ({setActiveTab: jest.fn()}),
}));

describe('LHNEmptyState', () => {
    it.each([
        [CONST.INBOX_TAB.UNREAD, 'common.emptyLHN.noUnreadChats'],
        [CONST.INBOX_TAB.TODO, 'common.emptyLHN.noTodos'],
    ])('shows the copy of the %s tab while another tab is active', (tab, title) => {
        // Given All is the active tab, as it is while a swipe pulls in the tab next to it

        // When the empty state of the pulled in tab renders
        render(<LHNEmptyState tab={tab} />);

        // Then it shows its own copy, because copy taken from the active tab would change once the swipe lands
        expect(screen.getByText(title)).toBeOnTheScreen();
        expect(screen.queryByText('common.emptyLHN.title')).toBeNull();
    });
});
