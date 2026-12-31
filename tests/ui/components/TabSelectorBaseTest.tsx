import {render, screen, within} from '@testing-library/react-native';

import TabSelectorBase from '@components/TabSelector/TabSelectorBase';
import TabSelectorContextProvider from '@components/TabSelector/TabSelectorContext';
import Tooltip from '@components/Tooltip';

import CONST from '@src/CONST';

import React from 'react';
import {StyleSheet} from 'react-native';

// The real Tooltip portals its content, which RNTL can't render
jest.mock('@components/Tooltip');

const TABS = [
    {key: 'expenses', title: 'Expenses', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
    {key: 'reports', title: 'Reports', sentryLabel: CONST.SENTRY_LABEL.TEST.LABEL},
];

function renderTabs(itemRole?: typeof CONST.ROLE.TAB | typeof CONST.ROLE.RADIO) {
    return render(
        <TabSelectorContextProvider activeTabKey="reports">
            <TabSelectorBase
                tabs={TABS}
                activeTabKey="reports"
                itemRole={itemRole}
            />
        </TabSelectorContextProvider>,
    );
}

describe('TabSelectorBase', () => {
    beforeEach(() => {
        jest.mocked(Tooltip).mockImplementation(({children}) => children);
    });

    it('groups its tabs in a tab list so screen readers read the tab role, the selection and the position of each tab', () => {
        // Given a row of tabs like the ones at the top of Spend and Insights
        renderTabs();

        // When a screen reader looks for the row
        // RNTL's role queries only match focusable elements, and a tab list is a container, so it is found by its props
        const tabList = screen.UNSAFE_getByProps({role: CONST.ROLE.TABLIST});

        // Then every tab sits inside it, and the active one is marked as selected
        expect(within(tabList).getAllByRole(CONST.ROLE.TAB)).toHaveLength(TABS.length);
        expect(within(tabList).getByRole(CONST.ROLE.TAB, {name: 'Reports', selected: true})).toBeOnTheScreen();
        expect(within(tabList).getByRole(CONST.ROLE.TAB, {name: 'Expenses', selected: false})).toBeOnTheScreen();
    });

    it('wraps the tabs in a tab bar on iOS, since VoiceOver reads tab positions only inside a direct container with the tab bar trait', () => {
        // Given a row of tabs rendered on iOS, which is the platform the tests run as
        renderTabs();

        // When VoiceOver looks for the container of the tabs
        const tabBar = screen.UNSAFE_getByProps({accessibilityRole: 'tabbar'});

        // Then every tab sits inside it
        expect(within(tabBar).getAllByRole(CONST.ROLE.TAB)).toHaveLength(TABS.length);
    });

    it('lets the scroll content fill the row on iOS, so short tab rows like Manual and Scan stay full width', () => {
        // Given a short row of tabs rendered on iOS, where the tab bar container takes the content style
        renderTabs();

        // When the horizontal ScrollView lays out its content
        const scrollView = screen.UNSAFE_getByProps({horizontal: true});

        // Then its content still grows to the viewport, since growing only the tab bar inside it can't make the row wider
        expect(StyleSheet.flatten(scrollView.props.contentContainerStyle)).toMatchObject({flexGrow: 1});
    });

    it('leaves the group to the caller when the items are radio buttons, so they are not exposed as a tab list', () => {
        // Given a row whose items answer a form question, which its caller wraps in a radio group
        renderTabs(CONST.ROLE.RADIO);

        // When a screen reader looks for a tab list
        // Then there is none, since radio buttons belong to a radio group
        expect(screen.UNSAFE_queryByProps({role: CONST.ROLE.TABLIST})).toBeNull();
        expect(screen.UNSAFE_queryByProps({accessibilityRole: 'tabbar'})).toBeNull();
        expect(screen.getAllByRole(CONST.ROLE.RADIO)).toHaveLength(TABS.length);
    });
});
