import {act, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useConciergeAskState from '@hooks/useConciergeAskState';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import EnableNotificationsBanner from '@pages/inbox/report/EnableNotificationsBanner';
import ReportActionCompose from '@pages/inbox/report/ReportActionCompose/ReportActionCompose';
import ReportFooter from '@pages/inbox/report/ReportFooter';
import useShouldShowEnableNotificationsBanner from '@pages/inbox/report/useShouldShowEnableNotificationsBanner';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type * as ReactNavigation from '@react-navigation/native';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// Mock useResponsiveLayout so each test can pin an exact layout combination.
jest.mock('@hooks/useResponsiveLayout', () => jest.fn());
const mockedUseResponsiveLayout = jest.mocked(useResponsiveLayout);

jest.mock('@pages/inbox/report/useShouldShowEnableNotificationsBanner', () => jest.fn(() => false));
jest.mock('@components/MerchantRuleSuggestionBanner', () => jest.fn(() => null));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useRoute: jest.fn(),
        useIsFocused: () => true,
    };
});
const mockedUseRoute = jest.mocked(useRoute);

jest.mock('@hooks/useConciergeAskState', () => ({
    __esModule: true,
    default: jest.fn(jest.requireActual<{default: typeof useConciergeAskState}>('@hooks/useConciergeAskState').default),
}));

const mockComposerMount = jest.fn();
const mockComposerUnmount = jest.fn();

jest.mock('@pages/inbox/report/ReportActionCompose/ReportActionCompose', () => {
    const {useEffect} = jest.requireActual<typeof React>('react');
    const MockReportActionCompose = Object.assign(
        () => {
            useEffect(() => {
                mockComposerMount();
                return mockComposerUnmount;
            }, []);
            return null;
        },
        {EditOnly: () => null},
    );
    return {__esModule: true, default: MockReportActionCompose};
});

const REPORT_ID = '1';
const POLICY_ID = 'policy1';
const PARENT_REPORT_ID = '2';
const PARENT_ACTION_ID = '3';
const OFFLINE_MESSAGE = 'You appear to be offline.';

const mockLayout = ({isSmallScreenWidth, isInNarrowPaneModal}: {isSmallScreenWidth: boolean; isInNarrowPaneModal: boolean}) =>
    mockedUseResponsiveLayout.mockReturnValue({
        // This mirrors the real hook: shouldUseNarrowLayout is true on small screens OR in a narrow pane modal (RHP).
        shouldUseNarrowLayout: isSmallScreenWidth || isInNarrowPaneModal,
        isSmallScreenWidth,
        isInNarrowPaneModal,
        isSmallScreen: isSmallScreenWidth,
        isMediumScreenWidth: false,
        isLargeScreenWidth: !isSmallScreenWidth,
        isExtraLargeScreenWidth: !isSmallScreenWidth,
        isExtraSmallScreenWidth: false,
        isExtraSmallScreenHeight: false,
        onboardingIsMediumOrLargerScreenWidth: !isSmallScreenWidth,
        isInLandscapeMode: false,
    });

/** Archived chat: canUserPerformWriteAction() is false, so ReportFooter renders the archived branch. */
const setUpArchivedReport = async () => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`, {private_isArchived: new Date().toString()});
    });
};

/** Read-only chat: a non-empty permissions array without "write"/"auditor" hits the read-only branch. */
const setUpReadOnlyReport = async () => {
    await act(async () => {
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
            reportID: REPORT_ID,
            type: CONST.REPORT.TYPE.CHAT,
            permissions: [CONST.REPORT.PERMISSIONS.READ],
        });
    });
};

const renderReportFooter = () =>
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <ReportFooter />
        </ComposeProviders>,
    );

describe('ReportFooter', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        jest.mocked(useShouldShowEnableNotificationsBanner).mockReturnValue(false);
        mockedUseRoute.mockReturnValue({key: 'report', name: 'Report', params: {reportID: REPORT_ID}});
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: true});
        });
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
        jest.clearAllMocks();
        jest.mocked(useConciergeAskState).mockImplementation(jest.requireActual<{default: typeof useConciergeAskState}>('@hooks/useConciergeAskState').default);
    });

    it('keeps the composer mounted when the notification banner appears and disappears', async () => {
        // Given a mounted composer before the notification banner is eligible.
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        });
        const {rerender} = renderReportFooter();
        await waitForBatchedUpdatesWithAct();
        expect(mockComposerMount).toHaveBeenCalledTimes(1);
        expect(screen.UNSAFE_queryByType(EnableNotificationsBanner)).toBeNull();

        // When acknowledgment reveals the banner and dismissal hides it again.
        for (const shouldShowBanner of [true, false]) {
            jest.mocked(useShouldShowEnableNotificationsBanner).mockReturnValue(shouldShowBanner);
            rerender(
                <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                    <ReportFooter />
                </ComposeProviders>,
            );
            await waitForBatchedUpdatesWithAct();

            // Then attachment preview callbacks still belong to the mounted composer.
            expect(screen.UNSAFE_queryByType(EnableNotificationsBanner) !== null).toBe(shouldShowBanner);
            expect(mockComposerMount).toHaveBeenCalledTimes(1);
            expect(mockComposerUnmount).not.toHaveBeenCalled();
        }
    });

    it('labels the composer `Ask a new question` once the Concierge chat history is expanded', async () => {
        // Given the main Concierge chat with its history expanded
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        jest.mocked(useConciergeAskState).mockReturnValue({
            isHistoryExpanded: true,
            shouldShowWelcome: false,
            shouldCenterWelcomeWithComposer: false,
            hasUnreadMessageFromOthers: false,
        });
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID, type: CONST.REPORT.TYPE.CHAT});
        });

        // When the footer renders
        renderReportFooter();
        await waitForBatchedUpdatesWithAct();

        // Then the composer is labeled, so the user knows a new message starts a new question
        expect(screen.getByText('Ask a new question')).toBeOnTheScreen();
    });

    it('hides the composer after a support ticket is resolved and restores it after reopening', async () => {
        // Given an open ticket viewed by someone other than the customer
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        await act(async () => {
            await Onyx.merge(ONYXKEYS.NETWORK, {shouldForceOffline: false});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.SUPPORT_TICKET,
                ownerAccountID: 1,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            });
        });
        renderReportFooter();
        await waitForBatchedUpdatesWithAct();
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).not.toBeNull();

        // When the rep resolves the ticket, replies are no longer allowed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {stateNum: CONST.REPORT.STATE_NUM.APPROVED, statusNum: CONST.REPORT.STATUS_NUM.CLOSED});
        });

        // Then the composer disappears until the customer reopens the ticket
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).toBeNull();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {stateNum: CONST.REPORT.STATE_NUM.OPEN, statusNum: CONST.REPORT.STATUS_NUM.OPEN});
        });
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).not.toBeNull();
    });

    it('shows the composer in an admins-only room once the user becomes a workspace admin', async () => {
        // Given a member viewing a room where only admins can post
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {id: POLICY_ID, role: CONST.POLICY.ROLE.USER});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.CHAT,
                policyID: POLICY_ID,
                writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ADMINS,
            });
        });
        renderReportFooter();
        await waitForBatchedUpdatesWithAct();
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).toBeNull();

        // When only their workspace role changes, because the report itself gets no update
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {role: CONST.POLICY.ROLE.ADMIN});
        });

        // Then they can post without reopening the room
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).not.toBeNull();
    });

    it('hides the composer once the open expense report is being deleted', async () => {
        // Given an expense report whose preview lives in the workspace chat
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        const parentReportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}` as const;
        await act(async () => {
            await Onyx.merge(parentReportActionsKey, {[PARENT_ACTION_ID]: {reportActionID: PARENT_ACTION_ID, actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW}});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
                reportID: REPORT_ID,
                type: CONST.REPORT.TYPE.EXPENSE,
                parentReportID: PARENT_REPORT_ID,
                parentReportActionID: PARENT_ACTION_ID,
            });
        });
        renderReportFooter();
        await waitForBatchedUpdatesWithAct();
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).not.toBeNull();

        // When the deletion marks only the preview, because the report itself gets no update
        await act(async () => {
            await Onyx.merge(parentReportActionsKey, {[PARENT_ACTION_ID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
        });

        // Then nobody can comment on a report that is going away
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).toBeNull();
    });

    it('shows the composer in an archived expense thread once its expense report loads', async () => {
        // Given an archived thread that looks like an ordinary chat because its parent report is not loaded yet
        mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: false});
        await setUpArchivedReport();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${PARENT_REPORT_ID}`, {
                [PARENT_ACTION_ID]: {
                    reportActionID: PARENT_ACTION_ID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.CREATE, IOUTransactionID: '1'},
                },
            });
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {parentReportID: PARENT_REPORT_ID, parentReportActionID: PARENT_ACTION_ID});
        });
        renderReportFooter();
        await waitForBatchedUpdatesWithAct();
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).toBeNull();

        // When the parent arrives and shows the thread belongs to an expense
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${PARENT_REPORT_ID}`, {reportID: PARENT_REPORT_ID, type: CONST.REPORT.TYPE.EXPENSE});
        });

        // Then the composer appears, because archiving a workspace does not close its expenses to comments
        expect(screen.UNSAFE_queryByType(ReportActionCompose)).not.toBeNull();
    });

    describe.each([
        {name: 'archived', setUpReport: setUpArchivedReport, bannerText: 'This chat room has been archived.'},
        {name: 'read-only', setUpReport: setUpReadOnlyReport, bannerText: 'This conversation is read-only.'},
    ])('$name footer while offline', ({setUpReport, bannerText}) => {
        it('shows the offline indicator in an RHP chat on a wide screen', async () => {
            // RHP makes shouldUseNarrowLayout true, but ScreenWrapper only renders the page-level indicator on
            // small screens, so the footer has to render its own inline one here.
            mockLayout({isSmallScreenWidth: false, isInNarrowPaneModal: true});
            await setUpReport();
            renderReportFooter();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText(bannerText)).toBeOnTheScreen();
            expect(screen.getByText(OFFLINE_MESSAGE)).toBeOnTheScreen();
        });

        it('hides the offline indicator on a small screen so it is not duplicated', async () => {
            // The page-level ScreenWrapper indicator already covers small screens.
            mockLayout({isSmallScreenWidth: true, isInNarrowPaneModal: false});
            await setUpReport();
            renderReportFooter();
            await waitForBatchedUpdatesWithAct();

            // Assert the branch actually rendered, so the absence of the indicator below is meaningful.
            expect(screen.getByText(bannerText)).toBeOnTheScreen();
            expect(screen.queryByText(OFFLINE_MESSAGE)).not.toBeOnTheScreen();
        });
    });
});
