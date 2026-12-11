import {fireEvent, render, screen} from '@testing-library/react-native';

import PopoverMenu from '@components/PopoverMenu';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import MockText from '@components/Text';

import Navigation from '@libs/Navigation/Navigation';
import {startInsightsDashboardContentLoadSpan} from '@libs/telemetry/insightsDashboardSpans';

import InsightsDashboardSwitcher from '@pages/Insights/InsightsDashboardSwitcher';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';

import React from 'react';

const {SPEND, EFFICIENCY, COMPLIANCE} = CONST.INSIGHTS.DASHBOARD;

jest.mock('@components/PopoverMenu', () => jest.fn(() => null));
jest.mock('@components/Icon', () => () => null);
jest.mock('@components/Navigation/TopBar', () => ({Title: ({children}: {children: string}) => <MockText>{children}</MockText>}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: () => ({DownArrow: 'DownArrow', UpArrow: 'UpArrow', Checkmark: 'Checkmark'}),
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));
jest.mock('@libs/telemetry/insightsDashboardSpans', () => ({startInsightsDashboardContentLoadSpan: jest.fn()}));

function renderSwitcher(activeDashboardID: InsightsDashboardID, dashboardIDs: InsightsDashboardID[]) {
    render(
        <InsightsDashboardSwitcher
            activeDashboardID={activeDashboardID}
            dashboardIDs={dashboardIDs}
        />,
    );
}

function getSheetProps() {
    const props = jest.mocked(PopoverMenu).mock.calls.at(-1)?.[0];
    if (!props) {
        throw new Error('The sheet was not rendered');
    }
    return props;
}

function getSheetItem(dashboardID: InsightsDashboardID): PopoverMenuItem {
    const item = getSheetProps().menuItems.find((menuItem) => menuItem.key === dashboardID);
    if (!item) {
        throw new Error(`No ${dashboardID} row`);
    }
    return item;
}

describe('InsightsDashboardSwitcher', () => {
    beforeEach(() => jest.clearAllMocks());

    it('opens the sheet when the title is pressed', () => {
        // Given Spend on screen for a user who can open another dashboard, with the sheet closed
        renderSwitcher(SPEND, [SPEND, EFFICIENCY]);
        expect(getSheetProps().isVisible).toBe(false);

        // When the title is pressed
        fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'common.spend'}));

        // Then the sheet opens, headed Insights since the title it opens from only names the current dashboard
        expect(getSheetProps().isVisible).toBe(true);
        expect(getSheetProps().headerText).toBe('common.insights');
    });

    it('lists the dashboards in order and marks only the current one', () => {
        // Given Efficiency on screen for a user who can open all three dashboards
        // When the switcher renders
        renderSwitcher(EFFICIENCY, [SPEND, EFFICIENCY, COMPLIANCE]);

        // Then the sheet keeps the order it is given, so it matches the dashboard tabs of the other layouts
        expect(getSheetProps().menuItems.map((item) => item.key)).toEqual([SPEND, EFFICIENCY, COMPLIANCE]);
        // And only Efficiency has the checkmark and the selected state, so sighted and screen reader users both see where they are
        expect(getSheetItem(EFFICIENCY).rightIcon).toBe('Checkmark');
        expect(getSheetItem(EFFICIENCY).accessibilityState).toEqual({selected: true});
        expect(getSheetItem(SPEND).rightIcon).toBeUndefined();
        expect(getSheetItem(SPEND).accessibilityState).toEqual({selected: false});
    });

    it('opens the dashboard that is picked, once the sheet has closed', () => {
        // Given the switcher over Spend
        renderSwitcher(SPEND, [SPEND, EFFICIENCY, COMPLIANCE]);

        // When Compliance is picked
        getSheetItem(COMPLIANCE).onSelected?.();

        // Then its page opens and its load is timed like a tab switch on the other layouts
        expect(startInsightsDashboardContentLoadSpan).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(COMPLIANCE));
        // And navigating waits for the sheet to hide, so no screen moves under the closing sheet
        expect(getSheetItem(COMPLIANCE).shouldCallAfterModalHide).toBe(true);
    });

    it('does nothing when the current dashboard is picked', () => {
        // Given the switcher over Spend
        renderSwitcher(SPEND, [SPEND, EFFICIENCY]);

        // When Spend is picked again
        getSheetItem(SPEND).onSelected?.();

        // Then the page is not reopened, which would only restart its load span
        expect(Navigation.navigate).not.toHaveBeenCalled();
        expect(startInsightsDashboardContentLoadSpan).not.toHaveBeenCalled();
    });

    it('stays a plain title when the user can open only one dashboard', () => {
        // Given a user who can only open Spend
        renderSwitcher(SPEND, [SPEND]);

        // When the switcher renders
        // Then the title is text with no button and no sheet, since there is nothing to switch to
        expect(screen.getByText('common.spend')).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.BUTTON)).toBeNull();
        expect(PopoverMenu).not.toHaveBeenCalled();
    });
});
