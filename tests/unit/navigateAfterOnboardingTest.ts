import {
    exitOnboardingAfterAccountMerge,
    navigateAfterOnboarding,
    navigateAfterOnboardingWithMicrotaskQueue,
    navigateToConciergeAfterSubmitOnboardingWithMicrotaskQueue,
    setDeepLinkToOpenAfterOnboarding,
} from '@libs/navigateAfterOnboarding';
import dismissOnboardingModalBeforeExit from '@libs/Navigation/helpers/OnboardingNavigationUtils';
import {clearPendingNativeShare, deferPendingNativeShareUntilOnboardingExit, openPendingNativeShare, setPendingNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import Navigation from '@libs/Navigation/Navigation';
import type * as ReportUtils from '@libs/ReportUtils';
import {runSessionCleanupCallbacks} from '@libs/SessionCleanup';

import initOnyxDerivedValues from '@userActions/OnyxDerived';
import SidePanelActions from '@userActions/SidePanel';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ONBOARDING_ADMINS_CHAT_REPORT_ID = '1';
const ONBOARDING_POLICY_ID = '2';
const REPORT_ID = '3';
const USER_ID = '4';
const mockFindLastAccessedReport = jest.fn<ReportUtils.LastAccessedReport | undefined, Parameters<typeof ReportUtils.findLastAccessedReport>>();
const mockShouldOpenOnAdminRoom = jest.fn(() => false);
const mockIsReportTopmostSplitNavigator = jest.fn(() => false);

jest.mock('@expensify/react-native-hybrid-app', () => ({
    __esModule: true,
    default: {
        isHybridApp: jest.fn(() => false),
        shouldUseStaging: jest.fn(),
        closeReactNativeApp: jest.fn(),
        completeOnboarding: jest.fn(),
        switchAccount: jest.fn(),
        sendAuthToken: jest.fn(),
        getHybridAppSettings: jest.fn(() => Promise.resolve(null)),
        getInitialURL: jest.fn(() => Promise.resolve(null)),
        onURLListenerAdded: jest.fn(),
        signInToOldDot: jest.fn(),
        signOutFromOldDot: jest.fn(),
        startSignOut: jest.fn(),
        cancelSignOut: jest.fn(),
        clearOldDotAfterSignOut: jest.fn(),
    },
}));

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: jest.fn(),
        triggerTransitionEnd: jest.fn(),
    };
});

jest.mock('@libs/ReportUtils', () => ({
    findLastAccessedReport: (...args: Parameters<typeof mockFindLastAccessedReport>) => mockFindLastAccessedReport(...args),
    parseReportRouteParams: jest.fn(() => ({})),
    isConciergeChatReport: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isConciergeChatReport,
    isArchivedReport: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isArchivedReport,
    isThread: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isThread,
    getAllPolicyReports: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').getAllPolicyReports,
    isValidReport: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isValidReport,
    generateReportAttributes: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').generateReportAttributes,
    getAllReportActionsErrorsAndReportActionThatRequiresAttention: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').getAllReportActionsErrorsAndReportActionThatRequiresAttention,
    getAllReportErrors: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').getAllReportErrors,
    getViolatingReportIDForRBRInLHN: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').getViolatingReportIDForRBRInLHN,
    generateIsEmptyReport: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').generateIsEmptyReport,
    isExpenseReport: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isExpenseReport,
    isSelfDM: jest.requireActual<typeof ReportUtils>('@libs/ReportUtils').isSelfDM,
}));

jest.mock('@libs/Navigation/helpers/shouldOpenOnAdminRoom', () => ({
    __esModule: true,
    default: () => mockShouldOpenOnAdminRoom(),
}));

jest.mock('@libs/Navigation/helpers/OnboardingNavigationUtils', () => ({
    __esModule: true,
    default: jest.fn(),
}));

jest.mock('@libs/Navigation/helpers/isReportTopmostSplitNavigator', () => ({
    __esModule: true,
    default: () => mockIsReportTopmostSplitNavigator(),
}));

describe('navigateAfterOnboarding', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        initOnyxDerivedValues();
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        clearPendingNativeShare();
        mockIsReportTopmostSplitNavigator.mockReturnValue(false);
        return Onyx.clear();
    });

    afterEach(() => {
        // The parked link lives in a module-level variable, so a test that parks without consuming would leak into the next one.
        runSessionCleanupCallbacks();
    });

    it('should navigate to the admin room report if onboardingAdminsChatReportID is provided', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        const testSession = {email: 'realaccount@gmail.com'};

        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID, (testSession?.email ?? '').includes('+'));
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it('should navigate to home if onboardingAdminsChatReportID is not provided on larger screens and no report is topmost', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');

        navigateAfterOnboarding(false, true, '', {}, false, undefined, undefined);
        // Without an admins chat report, we fall back to HOME to trigger guard evaluation instead of opening a report.
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID));
        expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
    });

    it('should dismiss onboarding before navigating away from the final screen', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((navigationAction) => navigationAction());
        let finishDismissal: (() => void) | undefined;
        jest.mocked(dismissOnboardingModalBeforeExit).mockImplementation((afterTransition) => {
            finishDismissal = afterTransition;
        });

        navigateAfterOnboardingWithMicrotaskQueue(false, true, '', {}, false);

        expect(dismissOnboardingModalBeforeExit).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();

        finishDismissal?.();

        expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
    });

    it('should preserve the topmost report if onboardingAdminsChatReportID is not provided on larger screens', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        mockIsReportTopmostSplitNavigator.mockReturnValue(true);

        navigateAfterOnboarding(false, true, '', {}, false, undefined, undefined);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('should not navigate to last accessed report if it is a concierge chat on small screens', async () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        const lastAccessedReport = {
            reportID: REPORT_ID,
            participants: {
                [CONST.ACCOUNT_ID.CONCIERGE.toString()]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                [USER_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            },
            reportName: 'Concierge',
            type: CONST.REPORT.TYPE.CHAT,
        };
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, REPORT_ID);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, lastAccessedReport);
        mockFindLastAccessedReport.mockReturnValue(lastAccessedReport);
        mockShouldOpenOnAdminRoom.mockReturnValue(false);

        navigateAfterOnboarding(true, true, REPORT_ID, {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID));
    });

    it('should not navigate to last accessed report if it is onboarding expense chat on small screens', () => {
        const lastAccessedReport = {reportID: REPORT_ID, policyID: ONBOARDING_POLICY_ID};
        mockFindLastAccessedReport.mockReturnValue(lastAccessedReport);
        mockShouldOpenOnAdminRoom.mockReturnValue(false);

        navigateAfterOnboarding(true, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID));
    });

    it('should not navigate to last accessed report if it is selfDM chat on small screens', () => {
        const lastAccessedReport = {reportID: REPORT_ID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM};
        mockFindLastAccessedReport.mockReturnValue(lastAccessedReport);
        mockShouldOpenOnAdminRoom.mockReturnValue(false);

        navigateAfterOnboarding(true, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID));
    });

    it('should navigate to last accessed report if shouldOpenOnAdminRoom is true on small screens', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        const lastAccessedReport = {reportID: REPORT_ID};
        mockFindLastAccessedReport.mockReturnValue(lastAccessedReport);
        mockShouldOpenOnAdminRoom.mockReturnValue(true);

        navigateAfterOnboarding(true, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID), undefined);
    });

    it('should pass reportNameValuePairs and the anonymous flag when looking up last accessed report', () => {
        // Given archived report data and an anonymous caller
        const reportNameValuePairs = {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${REPORT_ID}`]: {private_isArchived: '2024-02-01 04:56:47.233'}};
        mockFindLastAccessedReport.mockReturnValue(undefined);
        mockShouldOpenOnAdminRoom.mockReturnValue(false);

        // When navigating after onboarding on a small screen
        navigateAfterOnboarding(true, true, '', reportNameValuePairs, true, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then both values reach findLastAccessedReport instead of being read from module state
        expect(mockFindLastAccessedReport).toHaveBeenCalledWith(false, undefined, true, false, undefined, reportNameValuePairs);
    });

    it('should navigate to Concierge room if user uses a test email', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        const lastAccessedReport = {reportID: REPORT_ID};
        mockFindLastAccessedReport.mockReturnValue(lastAccessedReport);
        mockShouldOpenOnAdminRoom.mockReturnValue(true);
        const testSession = {email: 'test+account@gmail.com'};

        navigateAfterOnboarding(true, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, (testSession?.email ?? '').includes('+'));
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID), undefined);
    });

    it('should navigate to the admin room when the inboxAdminsBespoke variant is assigned', () => {
        const navigate = jest.spyOn(Navigation, 'navigate');
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {variantOverride: CONST.ONBOARDING_RHP_VARIANT.INBOX_ADMINS_BESPOKE});
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it('should open a deep link parked before onboarding instead of the default destination', () => {
        // Given a deep link that was captured before the account finished onboarding
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openDeepLink = jest.fn(() => true);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When onboarding finishes
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then the parked link wins and no default destination is used
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('should open a parked deep link even when the trackExpensesWithConcierge variant would send the user to Home', () => {
        // Given an account assigned the variant whose branch returns before the default destination is chosen
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openDeepLink = jest.fn(() => true);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When onboarding finishes
        navigateAfterOnboarding(true, true, REPORT_ID, {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {
            variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE,
        });

        // Then the parked link is still opened, since the variant branch would otherwise skip it
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
    });

    it('should still use the default destination when the parked deep link throws', () => {
        // Given a parked link that fails to open, after the onboarding modal is already dismissed
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openDeepLink = jest.fn(() => {
            throw new Error('boom');
        });
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When onboarding finishes
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then the user still lands somewhere instead of on an empty screen
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it('should fall back to the default destination when the parked deep link cannot be opened', () => {
        // Given a parked link that reports it did not navigate
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openDeepLink = jest.fn(() => false);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When onboarding finishes
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then the default destination is used, because nothing else was opened
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it('should only replay a parked deep link once', () => {
        // Given a link parked once and two onboarding exits
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openDeepLink = jest.fn(() => true);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);

        // When onboarding exits twice
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID);
        navigateAfterOnboarding(false, true, '', {}, false, undefined, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then the link opens only the first time and the second exit uses the default destination
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        expect(navigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it('should land on Home instead of the admin room for the homePageNoRHP variant', () => {
        // Given an admin whose #admins room exists, which the control and inboxAdminsBespoke arms open after onboarding
        const navigate = jest.spyOn(Navigation, 'navigate');

        // When onboarding finishes with the homePageNoRHP arm of the experiment
        navigateAfterOnboarding(false, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {variantOverride: CONST.ONBOARDING_RHP_VARIANT.HOME_PAGE_NO_RHP});

        // Then the user starts on Home, so Home's Getting started is the only onboarding surface they see
        expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it.each([CONST.ONBOARDING_COMPANY_SIZE.MICRO_SMALL, CONST.ONBOARDING_COMPANY_SIZE.SMALL, CONST.ONBOARDING_COMPANY_SIZE.LARGE])(
        'should land on Home without opening the side panel at company size %s for the homePageNoRHP variant',
        async (companySize) => {
            // Given a new account at a company size that decides whether the older RHP arms open the side panel
            const navigate = jest.spyOn(Navigation, 'navigate');
            const openSidePanel = jest.spyOn(SidePanelActions, 'openSidePanel');
            await Onyx.set(ONYXKEYS.ONBOARDING_COMPANY_SIZE, companySize);

            // When onboarding finishes with the homePageNoRHP arm
            navigateAfterOnboarding(false, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {
                variantOverride: CONST.ONBOARDING_RHP_VARIANT.HOME_PAGE_NO_RHP,
            });
            await waitForBatchedUpdates();

            // Then the arm behaves the same at every company size: Home, and the side panel is never opened
            expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
            expect(openSidePanel).not.toHaveBeenCalled();
            const sidePanel = await getOnyxValue(ONYXKEYS.NVP_SIDE_PANEL);
            expect(sidePanel?.open).toBeFalsy();
            expect(sidePanel?.openNarrowScreen).toBeFalsy();
        },
    );

    it('should keep a report that is already on top for the homePageNoRHP variant', async () => {
        // Given a report is already showing, which the other paths that end on Home also leave in place
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openSidePanel = jest.spyOn(SidePanelActions, 'openSidePanel');
        mockIsReportTopmostSplitNavigator.mockReturnValue(true);

        // When onboarding finishes with the homePageNoRHP arm
        navigateAfterOnboarding(false, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {variantOverride: CONST.ONBOARDING_RHP_VARIANT.HOME_PAGE_NO_RHP});
        await waitForBatchedUpdates();

        // Then the report stays where it is, and the side panel is not opened over it
        expect(navigate).not.toHaveBeenCalled();
        expect(openSidePanel).not.toHaveBeenCalled();
    });

    it('should use the stored homePageNoRHP variant when the onboarding response does not carry one', async () => {
        // Given the variant was saved to Onyx earlier and the completion response has no variant of its own
        const navigate = jest.spyOn(Navigation, 'navigate');
        await Onyx.set(ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT, CONST.ONBOARDING_RHP_VARIANT.HOME_PAGE_NO_RHP);

        // When onboarding finishes without a variant override
        navigateAfterOnboarding(false, true, '', {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID);

        // Then the stored variant still applies and the user lands on Home rather than the admin room
        expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(ONBOARDING_ADMINS_CHAT_REPORT_ID), undefined);
    });

    it.each([false, true])('should land Track users on Home without opening the side panel (small screen: %s)', async (isSmallScreenWidth) => {
        // Given a Track user, whose onboarding happens in Home's Getting started section
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openSidePanel = jest.spyOn(SidePanelActions, 'openSidePanel');

        // When onboarding finishes with the trackExpensesWithConcierge variant
        navigateAfterOnboarding(isSmallScreenWidth, true, REPORT_ID, {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {
            variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE,
        });
        await waitForBatchedUpdates();

        // Then they land on Home on every screen size, and neither the Concierge DM nor the side panel shows a second onboarding chat
        expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
        expect(navigate).not.toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(REPORT_ID), undefined);
        expect(openSidePanel).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.NVP_SIDE_PANEL))?.open).toBeFalsy();
    });

    it('should keep a report that is already on top for Track users', async () => {
        // Given a report is already showing when a Track user finishes onboarding
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openSidePanel = jest.spyOn(SidePanelActions, 'openSidePanel');
        mockIsReportTopmostSplitNavigator.mockReturnValue(true);

        // When onboarding finishes with the trackExpensesWithConcierge variant
        navigateAfterOnboarding(false, true, REPORT_ID, {}, false, ONBOARDING_POLICY_ID, ONBOARDING_ADMINS_CHAT_REPORT_ID, false, {
            variantOverride: CONST.ONBOARDING_RHP_VARIANT.TRACK_EXPENSES_WITH_CONCIERGE,
        });
        await waitForBatchedUpdates();

        // Then the report stays where it is, and the side panel is not opened over it
        expect(navigate).not.toHaveBeenCalled();
        expect(openSidePanel).not.toHaveBeenCalled();
    });

    it.each([false, true])('restores Escape and resumes a pending share only after the merge exit settles (share: %s)', async (hasPendingShare) => {
        // Given onboarding disabled Escape and may have deferred a receipt shared before sign-up.
        await Onyx.merge(ONYXKEYS.RAM_ONLY_MODAL, {disableDismissOnEscape: true});
        const navigate = jest.spyOn(Navigation, 'navigate');
        const openSidePanel = jest.spyOn(SidePanelActions, 'openSidePanel');
        if (hasPendingShare) {
            setPendingNativeShare();
            deferPendingNativeShareUntilOnboardingExit();
        }
        let finishDismissal: (() => void) | undefined;
        let runQueuedAction: (() => void) | undefined;
        jest.mocked(dismissOnboardingModalBeforeExit).mockImplementation((afterTransition) => {
            finishDismissal = afterTransition;
        });
        const queueNavigation = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((action) => {
            runQueuedAction = action;
        });

        // When an established account exits onboarding, cleanup waits for dismissal and the navigation queue.
        exitOnboardingAfterAccountMerge();
        expect(dismissOnboardingModalBeforeExit).toHaveBeenCalledTimes(1);
        expect(queueNavigation).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL))?.disableDismissOnEscape).toBe(true);
        finishDismissal?.();
        expect(queueNavigation).toHaveBeenCalledTimes(1);
        expect(navigate).not.toHaveBeenCalled();
        expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL))?.disableDismissOnEscape).toBe(true);
        runQueuedAction?.();
        await waitForBatchedUpdates();

        // Then Escape works again and only a pending share opens, without changing the merged account's landing route.
        expect((await getOnyxValue(ONYXKEYS.RAM_ONLY_MODAL))?.disableDismissOnEscape).toBe(false);
        expect(openSidePanel).not.toHaveBeenCalled();
        if (hasPendingShare) {
            expect(navigate).toHaveBeenCalledTimes(1);
            expect(navigate).toHaveBeenCalledWith(ROUTES.SHARE_ROOT, {waitForTransition: true});
        } else {
            expect(navigate).not.toHaveBeenCalled();
        }
        expect(openPendingNativeShare({afterOnboarding: true})).toBe(false);
        queueNavigation.mockRestore();
    });

    it('opens a deep link parked before sign-up when the merge closes onboarding', () => {
        // Given a route the user opened before signing up, parked while onboarding owned the screen.
        const openDeepLink = jest.fn(() => true);
        setDeepLinkToOpenAfterOnboarding(openDeepLink);
        jest.mocked(dismissOnboardingModalBeforeExit).mockImplementation((afterTransition) => afterTransition());
        const queueNavigation = jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((action) => action());

        // When an established account exits onboarding after the merge, twice to check the link isn't replayed.
        exitOnboardingAfterAccountMerge();
        exitOnboardingAfterAccountMerge();

        // Then the parked route opens once, the same way the regular onboarding exit replays it.
        expect(openDeepLink).toHaveBeenCalledTimes(1);
        queueNavigation.mockRestore();
    });

    describe('parked native share', () => {
        function exitOnboarding(exit: () => void) {
            jest.spyOn(Navigation, 'setNavigationActionToMicrotaskQueue').mockImplementation((navigationAction) => navigationAction());
            let finishDismissal: (() => void) | undefined;
            jest.mocked(dismissOnboardingModalBeforeExit).mockImplementation((afterTransition) => {
                finishDismissal = afterTransition;
            });
            exit();
            finishDismissal?.();
        }

        it('opens a share deferred by onboarding on top of the landing screen', () => {
            // Given a photo was shared to the app while signed out and the new account went through onboarding
            const navigate = jest.spyOn(Navigation, 'navigate');
            setPendingNativeShare();
            deferPendingNativeShareUntilOnboardingExit();

            // When onboarding completes and the exit runs
            exitOnboarding(() => navigateAfterOnboardingWithMicrotaskQueue(false, true, '', {}, false));

            // Then the landing navigation still happens first (its side effects must not be replaced, see #102954) and the share flow is pushed on top of it
            expect(navigate).toHaveBeenNthCalledWith(1, ROUTES.HOME, undefined);
            expect(navigate).toHaveBeenNthCalledWith(2, ROUTES.SHARE_ROOT, {waitForTransition: true});
            expect(navigate).toHaveBeenCalledTimes(2);
        });

        it('opens a share deferred by onboarding after the Submit-workspace exit as well', () => {
            // Given a photo was shared to the app while signed out and the new account exits onboarding through the Submit-workspace path
            const navigate = jest.spyOn(Navigation, 'navigate');
            setPendingNativeShare();
            deferPendingNativeShareUntilOnboardingExit();

            // When that exit runs
            exitOnboarding(() => navigateToConciergeAfterSubmitOnboardingWithMicrotaskQueue(undefined));

            // Then the share flow is pushed after the landing navigation
            expect(navigate).toHaveBeenNthCalledWith(1, ROUTES.CONCIERGE);
            expect(navigate).toHaveBeenNthCalledWith(2, ROUTES.SHARE_ROOT, {waitForTransition: true});
        });

        it('opens a deferred share only once', () => {
            // Given a deferred share was already opened by one onboarding exit
            const navigate = jest.spyOn(Navigation, 'navigate');
            setPendingNativeShare();
            deferPendingNativeShareUntilOnboardingExit();
            exitOnboarding(() => navigateAfterOnboardingWithMicrotaskQueue(false, true, '', {}, false));

            // When another exit runs (e.g. a join-workspace task finishing later)
            navigate.mockClear();
            exitOnboarding(() => navigateAfterOnboardingWithMicrotaskQueue(false, true, '', {}, false));

            // Then only the landing navigation happens
            expect(navigate).toHaveBeenCalledTimes(1);
            expect(navigate).toHaveBeenCalledWith(ROUTES.HOME, undefined);
        });

        it('opens a share that is still pending when onboarding exits', () => {
            // Given a share was parked but the onboarding router never got to defer it, e.g. it arrived while onboarding was already on screen
            const navigate = jest.spyOn(Navigation, 'navigate');
            setPendingNativeShare();

            // When the onboarding exit runs
            exitOnboarding(() => navigateAfterOnboardingWithMicrotaskQueue(false, true, '', {}, false));

            // Then the exit opens it on top of the landing screen instead of leaving it stranded, and it is not opened again later
            expect(navigate).toHaveBeenNthCalledWith(1, ROUTES.HOME, undefined);
            expect(navigate).toHaveBeenNthCalledWith(2, ROUTES.SHARE_ROOT, {waitForTransition: true});
            expect(navigate).toHaveBeenCalledTimes(2);
            expect(openPendingNativeShare()).toBe(false);
        });
    });
});
