import {act, render, screen, waitFor} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {ModalProvider} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import WorkspaceDistanceRatesTable from '@components/Tables/WorkspaceDistanceRatesTable';

import {CurrentReportIDContextProvider} from '@hooks/useCurrentReportID';
import * as useResponsiveLayoutModule from '@hooks/useResponsiveLayout';
import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {PortalProvider} from '@gorhom/portal';
import {NavigationContainer} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import {AUTO_GENERATED_RATE, buildDistanceRateTableItem} from '../utils/DistanceRatesTableTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Forces the editable cells into the wide layout, which jsdom's default viewport doesn't naturally satisfy.
jest.mock('@hooks/useResponsiveLayoutOnWideRHP', () => ({
    __esModule: true,
    default: () => ({isLargeScreenWidth: true, shouldUseNarrowLayout: false, isInNarrowPaneModal: false}),
    useIsDisplayedInWideRHP: () => false,
}));

// EditableCell only enables the edit button while the cell is hovered, which jsdom can't simulate reliably.
jest.mock('@components/Hoverable', () => ({
    __esModule: true,
    default: ({children}: {children: ((isHovered: boolean) => React.ReactNode) | React.ReactNode}) => (typeof children === 'function' ? children(true) : children),
}));

const WIDE_LAYOUT: ResponsiveLayoutResult = {
    shouldUseNarrowLayout: false,
    isSmallScreenWidth: false,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: true,
    isExtraLargeScreenWidth: false,
    isExtraSmallScreenWidth: false,
    isSmallScreen: false,
    onboardingIsMediumOrLargerScreenWidth: true,
    isInLandscapeMode: false,
};

const SCREEN_WRAPPER_STATUS = {didScreenTransitionEnd: true, isSafeAreaTopPaddingApplied: true, isSafeAreaBottomPaddingApplied: true};

const FORMATTED_RATE = buildDistanceRateTableItem(AUTO_GENERATED_RATE).formattedRate;

type RenderOptions = {
    canWriteDistanceRates: boolean;
    canEditRate: boolean;
};

function buildTable({canWriteDistanceRates, canEditRate}: RenderOptions) {
    return (
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, CurrentReportIDContextProvider]}>
            <PortalProvider>
                <ModalProvider>
                    <NavigationContainer>
                        <ScreenWrapperStatusContext.Provider value={SCREEN_WRAPPER_STATUS}>
                            <WorkspaceDistanceRatesTable
                                // The name isn't editable, so any edit button on screen belongs to the rate cell.
                                ratesData={[buildDistanceRateTableItem(AUTO_GENERATED_RATE, {canEditName: false, canEditRate})]}
                                policyID="policy-1"
                                unit={CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES}
                                selectionEnabled={false}
                                selectedKeys={[]}
                                canWriteDistanceRates={canWriteDistanceRates}
                                isDistanceRateTaxEnabled={false}
                                isGovernmentRateAutoUpdateEnabled
                                onRowSelectionChange={jest.fn()}
                            />
                        </ScreenWrapperStatusContext.Provider>
                    </NavigationContainer>
                </ModalProvider>
            </PortalProvider>
        </ComposeProviders>
    );
}

/** Renders the table and returns a function that rerenders it with new options, like a row changing on screen. */
async function renderTable(options: RenderOptions) {
    const {rerender} = render(buildTable(options));
    await waitForBatchedUpdatesWithAct();

    return async (nextOptions: RenderOptions) => {
        rerender(buildTable(nextOptions));
        await waitForBatchedUpdatesWithAct();
    };
}

/** The rate cell's edit button is named after the column and the value, so each row's button reads differently. */
function getEditRateButtonLabel() {
    return new RegExp(`^${TestHelper.translateLocal('common.edit')}, ${TestHelper.translateLocal('workspace.distanceRates.rate')}, `);
}

/** The row that lays out the rate text and the bolt after it: the closest view around the rate text. */
function getRateTextRow() {
    let node = screen.getByText(FORMATTED_RATE).parent;
    while (node && typeof node.type !== 'string') {
        node = node.parent;
    }
    if (!node) {
        throw new Error('Expected the rate text to sit in a view');
    }

    // Without the bolt the text would sit straight in the cell, so a row here also shows the bolt is rendered.
    expect(node).toHaveStyle({flexDirection: 'row'});
    return node;
}

describe('WorkspaceDistanceRatesTable rate cell', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await act(async () => {
            await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        });
        jest.spyOn(useResponsiveLayoutModule, 'default').mockReturnValue(WIDE_LAYOUT);
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
    });

    it('keeps the edit button clear of the bolt for a member who can edit the rate', async () => {
        // Given a member who can edit rates, viewing an auto-generated rate whose cell shows a bolt after the amount
        // When the table renders the row
        await renderTable({canWriteDistanceRates: true, canEditRate: true});

        // Then the edit button shows and keeps its room after the bolt, so it never covers the bolt
        await waitFor(() => {
            expect(screen.getByLabelText(getEditRateButtonLabel())).toBeOnTheScreen();
        });
        expect(getRateTextRow()).toHaveStyle({paddingRight: variables.editableCellEditButtonClearance});
    });

    it('keeps the room for the edit button when the rate stops being editable, as in selection mode', async () => {
        // Given a member who can edit rates, with the edit button showing after the bolt
        const rerenderTable = await renderTable({canWriteDistanceRates: true, canEditRate: true});
        await waitFor(() => {
            expect(screen.getByLabelText(getEditRateButtonLabel())).toBeOnTheScreen();
        });

        // When the rate stops being editable, as when selection mode starts
        await rerenderTable({canWriteDistanceRates: true, canEditRate: false});

        // Then the button goes away but its room stays, so the bolt doesn't move
        expect(screen.queryByLabelText(getEditRateButtonLabel())).not.toBeOnTheScreen();
        expect(getRateTextRow()).toHaveStyle({paddingRight: variables.editableCellEditButtonClearance});
    });

    it('leaves no room for the edit button when the member cannot edit rates', async () => {
        // Given a member who can't edit distance rates, who never gets the edit button
        // When the table renders the row
        await renderTable({canWriteDistanceRates: false, canEditRate: false});

        // Then nothing is kept clear after the bolt, matching the column width the table measures for this member
        expect(getRateTextRow()).not.toHaveStyle({paddingRight: variables.editableCellEditButtonClearance});
    });
});
