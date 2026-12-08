import {fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import FlatNavInsightsSubnav from '@components/Navigation/FlatNavigationBar/FlatNavInsightsSubnav';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {InsightsDashboardID} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import {translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const {SPEND, EFFICIENCY, COMPLIANCE} = CONST.INSIGHTS.DASHBOARD;

let mockAccessibleDashboards: InsightsDashboardID[] = [SPEND, EFFICIENCY, COMPLIANCE];

jest.mock('@pages/Insights/useAccessibleDashboards', () => ({
    __esModule: true,
    default: () => [mockAccessibleDashboards],
}));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));
// The marker's slide is Reanimated's work. What the subnav owns is the position it hands the marker.
const mockSubnavMarker = jest.fn<null, [{top: number | undefined}]>(() => null);
jest.mock('@components/Navigation/FlatNavigationBar/FlatNavSubnavMarker', () => (props: {top: number | undefined}) => mockSubnavMarker(props));

function SubnavUnderTest({activeDashboardID}: {activeDashboardID?: InsightsDashboardID}) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <FlatNavInsightsSubnav
                activeDashboardID={activeDashboardID}
                isVisible
            />
        </ComposeProviders>
    );
}

function getRow(name: string) {
    return screen.getByRole(CONST.ROLE.TAB, {name});
}

describe('FlatNavInsightsSubnav', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockAccessibleDashboards = [SPEND, EFFICIENCY, COMPLIANCE];
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await waitForBatchedUpdatesWithAct();
    });

    it('lists only Spend for a user who cannot open the others', async () => {
        // Given a user without access to the workspace-wide dashboards
        mockAccessibleDashboards = [SPEND];

        // When the subnav renders
        render(<SubnavUnderTest />);
        await waitForBatchedUpdatesWithAct();

        // Then Spend alone is listed, still as a selectable sub-item
        expect(getRow(translateLocal('common.spend'))).toBeOnTheScreen();
        expect(
            screen.queryByRole(CONST.ROLE.TAB, {
                name: translateLocal('insightsPage.efficiency'),
            }),
        ).toBeNull();
        expect(
            screen.queryByRole(CONST.ROLE.TAB, {
                name: translateLocal('insightsPage.compliance'),
            }),
        ).toBeNull();
    });

    it('selects only the row of the dashboard on screen', async () => {
        // Given Efficiency on screen
        render(<SubnavUnderTest activeDashboardID={EFFICIENCY} />);
        await waitForBatchedUpdatesWithAct();

        // When the rows are read
        // Then Efficiency alone is selected
        expect(getRow(translateLocal('insightsPage.efficiency')).props.accessibilityState).toMatchObject({selected: true});
        expect(getRow(translateLocal('common.spend')).props.accessibilityState).toMatchObject({selected: false});
        expect(getRow(translateLocal('insightsPage.compliance')).props.accessibilityState).toMatchObject({selected: false});
    });

    it('points the marker at the row of the dashboard on screen', async () => {
        // Given Compliance, the third row, on screen
        render(<SubnavUnderTest activeDashboardID={COMPLIANCE} />);
        await waitForBatchedUpdatesWithAct();

        // When the marker is read
        // Then it sits below the two rows above it, centred on its own row
        const {flatNavigationBarSubnavItemHeight: itemHeight, flatNavigationBarSubnavMarkerHeight: markerHeight} = variables;
        expect(mockSubnavMarker).toHaveBeenLastCalledWith({
            top: 2 * itemHeight + (itemHeight - markerHeight) / 2,
        });
    });

    it('hides the marker when no dashboard is on screen', async () => {
        // Given the Insights tab has not shown a dashboard yet
        render(<SubnavUnderTest />);
        await waitForBatchedUpdatesWithAct();

        // When the marker is read
        // Then it has no row to point at
        expect(mockSubnavMarker).toHaveBeenLastCalledWith({top: undefined});
    });

    it('opens the dashboard of the row that is pressed', async () => {
        // Given the subnav on Spend
        render(<SubnavUnderTest activeDashboardID={SPEND} />);
        await waitForBatchedUpdatesWithAct();

        // When the Compliance row is pressed
        fireEvent.press(getRow(translateLocal('insightsPage.compliance')));

        // Then its page opens
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.INSIGHTS.getRoute(COMPLIANCE));
    });
});
