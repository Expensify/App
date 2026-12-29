import {fireEvent, render, screen} from '@testing-library/react-native';

import NativeSidePanelButton from '@components/SidePanel/SidePanelButton/index.native';
import SidePanelButtonBase from '@components/SidePanel/SidePanelButton/SidePanelButtonBase';
import SidePanelExpandButton from '@components/SidePanel/SidePanelExpandButton';

import type * as OnyxHook from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import getFocusedWorkspacePolicyID from '@libs/Navigation/helpers/getFocusedWorkspacePolicyID';
import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import type ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import React from 'react';

import createMock from '../utils/createMock';

const REPORT_ID = '1';
const CONCIERGE_REPORT_ID = '3';
const SOURCE_POLICY_ID = 'workspace-policy';
const mockCloseSidePanel = jest.fn();
let mockFocusedReportID: string | undefined;

jest.mock('@hooks/useIsInSidePanel', () => jest.fn(() => true));
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
jest.mock('@hooks/useSidePanelActions', () => jest.fn(() => ({closeSidePanel: mockCloseSidePanel, openSidePanel: jest.fn()})));
jest.mock('@hooks/useLocalize', () => jest.fn(() => ({translate: (key: string) => key})));
jest.mock('@hooks/useRootNavigationState', () => jest.fn((selector: (state: undefined) => unknown) => selector(undefined)));
jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getFocusedReportId: () => mockFocusedReportID,
    getTopmostReportId: () => REPORT_ID,
    navigationRef: {getRootState: jest.fn()},
}));
jest.mock('@libs/Navigation/helpers/getFocusedWorkspacePolicyID', () => jest.fn());
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => true}));
jest.mock('@hooks/useSidePanelState', () => () => ({
    shouldHideHelpButton: false,
}));
jest.mock('@hooks/useOnyx', () => {
    const actual = jest.requireActual<typeof OnyxHook>('@hooks/useOnyx');
    const {default: keys} = jest.requireActual<{default: typeof ONYXKEYS}>('@src/ONYXKEYS');
    return {
        ...actual,
        __esModule: true,
        default: (...args: Parameters<typeof actual.default>) => (args[0] === keys.CONCIERGE_REPORT_ID ? [CONCIERGE_REPORT_ID] : actual.default(...args)),
    };
});

const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockNavigate = jest.mocked(Navigation.navigate);

function renderButton() {
    return render(<SidePanelExpandButton reportID={REPORT_ID} />);
}

describe('SidePanelExpandButton', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockFocusedReportID = undefined;
        jest.mocked(getFocusedWorkspacePolicyID).mockReturnValue(undefined);
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: false}));
    });

    it('closes the side panel and opens the same report in the Inbox', () => {
        // Given the side panel shows a report on a wide layout
        renderButton();

        // When the user presses Expand
        fireEvent.press(screen.getByLabelText('common.expand'));

        // Then the panel closes and the report opens in the Inbox at its newest messages
        expect(mockCloseSidePanel).toHaveBeenCalledTimes(1);
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID));
    });

    it('is hidden when the same report is already the focused screen', () => {
        // Given the Inbox already shows the report that is open in the side panel
        mockFocusedReportID = REPORT_ID;

        // When the header renders
        renderButton();

        // Then there is nothing to expand into, so the button is not shown
        expect(screen.queryByLabelText('common.expand')).toBeNull();
    });

    it('is shown when a different report is the focused screen', () => {
        // Given the Inbox shows a different report than the side panel
        mockFocusedReportID = '2';

        // When the header renders
        renderButton();

        // Then the button is offered
        expect(screen.getByLabelText('common.expand')).toBeTruthy();
    });

    it('is hidden on a narrow layout', () => {
        // Given a narrow layout, where the side panel covers the whole screen
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: true}));

        // When the header renders
        renderButton();

        // Then the button is not shown
        expect(screen.queryByLabelText('common.expand')).toBeNull();
    });

    describe.each([
        {platform: 'native', HelpButton: NativeSidePanelButton},
        {platform: 'narrow web', HelpButton: SidePanelButtonBase},
    ])('$platform Help', ({HelpButton}) => {
        it.each([
            {
                sourcePolicyID: undefined,
                expectedParams: {sourceReportID: REPORT_ID},
            },
            {
                sourcePolicyID: SOURCE_POLICY_ID,
                expectedParams: {sourcePolicyID: SOURCE_POLICY_ID},
            },
        ])('keeps the context when sourcePolicyID is $sourcePolicyID', ({sourcePolicyID, expectedParams}) => {
            // Given Help opened from a report or workspace with the Concierge page enabled
            mockFocusedReportID = REPORT_ID;
            mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: true}));
            jest.mocked(getFocusedWorkspacePolicyID).mockReturnValue(sourcePolicyID);
            render(<HelpButton />);

            // When the user asks for help
            fireEvent.press(screen.getByLabelText('common.help'));

            // Then the Concierge route carries only the context of the page the user was viewing
            const route = mockNavigate.mock.calls.at(-1)?.[0];
            const url = new URL(route ?? '', CONST.NEW_EXPENSIFY_URL);
            expect(url.pathname).toBe(`/${ROUTES.CONCIERGE_CONVERSATION.getRoute(CONCIERGE_REPORT_ID)}`);
            expect(Object.fromEntries(url.searchParams)).toEqual(expectedParams);
        });
    });

    it('does not pass an inactive Inbox report when narrow-web Help opens from another tab', () => {
        // Given Home or Spend is focused while the Inbox retains the previously viewed report
        mockUseResponsiveLayout.mockReturnValue(createMock<ReturnType<typeof useResponsiveLayout>>({shouldUseNarrowLayout: true}));
        render(<SidePanelButtonBase />);

        // When the user asks for help from the current tab
        fireEvent.press(screen.getByLabelText('common.help'));

        // Then Concierge receives no report context from the inactive Inbox
        expect(mockNavigate).toHaveBeenCalledWith(ROUTES.CONCIERGE_CONVERSATION.getRoute(CONCIERGE_REPORT_ID));
    });
});
