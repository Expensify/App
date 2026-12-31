import {act, fireEvent, render, screen} from '@testing-library/react-native';

import {useAppLoadSkeletonVisibility} from '@hooks/useInFlightRequests';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTodoCounts from '@hooks/useTodoCounts';

import {WRITE_COMMANDS} from '@libs/API/types';
import Navigation from '@libs/Navigation/Navigation';
import type * as NetworkStateModule from '@libs/NetworkState';
import {buildQueryStringFromFilterFormValues} from '@libs/SearchQueryUtils';

import ForYouSection from '@pages/home/ForYouSection';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {AnyRequest, Domain, Policy, TransactionViolations} from '@src/types/onyx';

import type * as ReactNavigation from '@react-navigation/native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import getOnyxValue from '../utils/getOnyxValue';
import {createMockReport} from '../utils/ReportTestUtils';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

let mockIsOffline = false;

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
}));

jest.mock('@hooks/useResponsiveLayout', () => jest.fn());

jest.mock('@hooks/useTodoCounts', () => jest.fn());

let mockEnabledBetas: string[] = [];
jest.mock('@hooks/usePermissions', () =>
    jest.fn(() => ({
        isBetaEnabled: (beta: string) => mockEnabledBetas.includes(beta),
    })),
);

// `useNetwork` reads this through `useSyncExternalStore` without a notification, so set it before the render
// under test rather than after.
jest.mock('@libs/NetworkState', () => ({
    ...jest.requireActual<typeof NetworkStateModule>('@libs/NetworkState'),
    getIsOffline: () => mockIsOffline,
}));

jest.mock('@pages/home/ForYouSection/ForYouSkeleton', () => () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    return ReactModule.createElement('View', {testID: 'for-you-skeleton'});
});

// Stubbed, but the stub forwards `isCopyLoading` so these tests can tell whether the date, greeting and placeholder
// are behind skeleton bars. What the bars actually look like is exercised in ConciergePromptBoxTest.
jest.mock('@pages/home/ForYouSection/ConciergePromptBox', () => ({isCopyLoading}: {isCopyLoading: boolean}) => {
    const ReactModule = jest.requireActual<typeof React>('react');
    return ReactModule.createElement('View', {testID: 'concierge-prompt-box'}, isCopyLoading ? ReactModule.createElement('View', {testID: 'concierge-copy-skeleton'}) : null);
});

jest.mock('@pages/home/TimeSensitiveSection/useTimeSensitiveItems', () => jest.fn(() => []));

// ForYouSection calls useIsFocused() to freeze useTodoCounts when unfocused; this test renders it outside a
// NavigationContainer, so stub the focus hook (useTodoCounts is mocked, so the focus value itself is irrelevant).
jest.mock('@react-navigation/native', () => {
    const actualNavigation: typeof ReactNavigation = jest.requireActual('@react-navigation/native');

    return {
        ...actualNavigation,
        useIsFocused: jest.fn(() => true),
        useFocusEffect: jest.fn(),
    };
});

const mockNavigateToTransactionThread = jest.fn();
jest.mock('@hooks/useNavigateToTransactionThread', () => jest.fn(() => mockNavigateToTransactionThread));

// useReviewFlaggedExpenses runs the flagged-expense scan only while the screen is focused. The test harness has
// no real navigation state, so mock useIsFocused with a toggleable flag: default focused so the review row
// renders, flip it to exercise the blurred path (scan skipped, last count retained).
let mockIsFocused = true;
jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof ReactNavigation>('@react-navigation/native');
    return {
        ...actualNav,
        useIsFocused: () => mockIsFocused,
        useFocusEffect: jest.fn(),
    };
});

jest.mock('@hooks/useLocalize', () =>
    jest.fn(() => ({
        translate: jest.fn((key: string, params?: Record<string, unknown>) => {
            if (key === 'homePage.forYouSection.begin') {
                return 'Begin';
            }
            return params ? `${key}:${JSON.stringify(params)}` : key;
        }),
        numberFormat: jest.fn((num: number) => num.toString()),
        localeCompare: jest.fn((a: string, b: string) => a.localeCompare(b)),
    })),
);

jest.mock('@hooks/useThemeStyles', () =>
    jest.fn(
        () =>
            new Proxy(
                {},
                {
                    get: () => jest.fn(() => ({})),
                },
            ),
    ),
);

jest.mock('@hooks/useTheme', () => jest.fn(() => ({})));

const RECEIPT_SEARCH_ASSET = {testID: 'receipt-search-icon'};
const USER_SHIELD_ASSET = {testID: 'user-shield-icon'};

// Onyx's key for a domain's pending adminship requesters. Referenced through a variable (rather than a literal
// property name) so the snake_case key doesn't trip the naming-convention lint rule on these object literals.
const DOMAIN_ADMIN_REQUESTERS_KEY = 'domain_adminRequesters' as const;

jest.mock('@hooks/useLazyAsset', () => ({
    useMemoizedLazyExpensifyIcons: jest.fn(() => ({
        MoneyBag: null,
        Send: null,
        ThumbsUp: null,
        Export: null,
        ReceiptSearch: RECEIPT_SEARCH_ASSET,
        UserShield: USER_SHIELD_ASSET,
    })),
    useMemoizedLazyIllustrations: jest.fn(() => ({
        ThumbsUpStars: null,
        Fireworks: null,
    })),
}));

jest.mock('react-native-reanimated', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return require('react-native-reanimated/mock');
});

const mockNavigate = jest.mocked(Navigation.navigate);
const mockUseResponsiveLayout = jest.mocked(useResponsiveLayout);
const mockUseTodoCounts = jest.mocked(useTodoCounts);

const ACCOUNT_ID = 12345;

type TodoReport = {reportID: string};
type TodoFixture = {
    reportsToSubmit: TodoReport[];
    reportsToApprove: TodoReport[];
    reportsToPay: TodoReport[];
    reportsToExport: TodoReport[];
};

const BASE_TODOS: TodoFixture = {
    reportsToSubmit: [],
    reportsToApprove: [],
    reportsToPay: [],
    reportsToExport: [],
};

/**
 * Seeds the Onyx collections the ForYouSection hook scans so that each provided transaction surfaces as a
 * flagged expense: an OPEN expense report owned by the current user, a transaction on it, and a
 * reviewable (MISSING_CATEGORY) violation. Mirrors the data shape exercised in FlaggedExpensesTest.
 */
async function seedFlaggedExpenses(...expenses: Array<{transactionID: string; reportID: string}>) {
    const violations: TransactionViolations = [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY}];
    await Promise.all(
        expenses.flatMap(({transactionID, reportID}) => [
            Onyx.set(
                `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                createMockReport({
                    reportID,
                    type: CONST.REPORT.TYPE.EXPENSE,
                    ownerAccountID: ACCOUNT_ID,
                    stateNum: CONST.REPORT.STATE_NUM.OPEN,
                    statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                }),
            ),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`, {transactionID, reportID, amount: 100, currency: 'USD', created: '2024-01-01', merchant: 'Test Merchant'}),
            Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`, violations),
        ]),
    );
}
/**
 * Seeds a domain where ACCOUNT_ID is an admin, along with a set of pending domain_adminRequesters entries.
 */
async function seedDomainAdmin(domainAccountID: number, requesterAccountIDs: number[]) {
    const domain: Domain = {
        validated: true,
        accountID: domainAccountID,
        email: `domain${domainAccountID}@example.com`,
        // eslint-disable-next-line hosted/naming-convention
        domain_defaultSecurityGroupID: '',
        [DOMAIN_ADMIN_REQUESTERS_KEY]: Object.fromEntries(requesterAccountIDs.map((requesterAccountID) => [requesterAccountID, 'read' as const])),
    };
    Reflect.set(domain, `${CONST.DOMAIN.EXPENSIFY_ADMIN_ACCESS_PREFIX}1`, ACCOUNT_ID);
    await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${domainAccountID}`, domain);
}

// Drive the component by controlling the mocked hook's return value from the report-bucket fixtures.
function setTodoCounts(todos: TodoFixture) {
    const reportIDs = (reports: TodoReport[]) => reports.map((report) => report.reportID);
    mockUseTodoCounts.mockReturnValue({
        counts: {
            [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: todos.reportsToSubmit.length,
            [CONST.SEARCH.SEARCH_KEYS.APPROVE]: todos.reportsToApprove.length,
            [CONST.SEARCH.SEARCH_KEYS.PAY]: todos.reportsToPay.length,
            [CONST.SEARCH.SEARCH_KEYS.EXPORT]: todos.reportsToExport.length,
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: 0,
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: 0,
        },
        reportIDs: {
            [CONST.SEARCH.SEARCH_KEYS.SUBMIT]: reportIDs(todos.reportsToSubmit),
            [CONST.SEARCH.SEARCH_KEYS.APPROVE]: reportIDs(todos.reportsToApprove),
            [CONST.SEARCH.SEARCH_KEYS.PAY]: reportIDs(todos.reportsToPay),
            [CONST.SEARCH.SEARCH_KEYS.EXPORT]: reportIDs(todos.reportsToExport),
            [CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE]: [],
            [CONST.SEARCH.SEARCH_KEYS.BILLS_PAY]: [],
        },
    });
}

// ConciergePromptBox is mocked, so these props are inert here. They only satisfy ForYouSection's required prop types.
const conciergeMenuProps = {isConciergeMenuVisible: false, setIsConciergeMenuVisible: () => {}};

// ForYouSection takes the app load gate as a prop, so the harness reads it the way HomePage does. That keeps the
// cases below driving the gate through Onyx.
function ForYouSectionHarness() {
    const isInitialLoad = useAppLoadSkeletonVisibility();

    return (
        <ForYouSection
            isInitialLoad={isInitialLoad}
            {...conciergeMenuProps}
        />
    );
}

function renderForYouSection() {
    return render(<ForYouSectionHarness />);
}

function pressFirstBeginButton() {
    const [firstButton] = screen.getAllByText('Begin');
    fireEvent.press(firstButton);
}

const buildRequest = (command: AnyRequest['command'], extra: Partial<AnyRequest> = {}): AnyRequest => ({
    command,
    data: {},
    ...extra,
});

async function setAppLoadState({hasLoadedApp, isLoadingApp, requests = []}: {hasLoadedApp: boolean; isLoadingApp: boolean; requests?: AnyRequest[]}) {
    await act(async () => {
        await Onyx.multiSet({
            [ONYXKEYS.HAS_LOADED_APP]: hasLoadedApp,
            [ONYXKEYS.IS_LOADING_APP]: isLoadingApp,
            [ONYXKEYS.PERSISTED_REQUESTS]: requests,
            [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: null,
            [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: true},
        });
    });
    await waitForBatchedUpdatesWithAct();
}

describe('ForYouSection', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockIsOffline = false;
        mockIsFocused = true;
        mockEnabledBetas = [CONST.BETAS.NEW_DOT_BILL_PAY];
        mockUseResponsiveLayout.mockReturnValue({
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
        });

        setTodoCounts(BASE_TODOS);

        await act(async () => {
            await Onyx.multiSet({
                [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: 'test@example.com'},
                [ONYXKEYS.IS_LOADING_APP]: false,
            });
        });
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        jest.clearAllMocks();
        await act(async () => {
            await Onyx.clear();
        });
        await waitForBatchedUpdatesWithAct();
    });

    describe('app load gate', () => {
        it('shows the skeleton during a cold OpenApp load', async () => {
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: false,
                requests: [buildRequest(WRITE_COMMANDS.OPEN_APP)],
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('for-you-skeleton')).toBeOnTheScreen();
        });

        it('uses IS_LOADING_APP as a cold restart recovery fallback after HAS_LOADED_APP hydrates false', async () => {
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: true,
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('for-you-skeleton')).toBeOnTheScreen();
        });

        it('does not show the skeleton after loading settles without an OpenApp request', async () => {
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: false,
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
        });

        it('does not show the skeleton on a cached start with a stranded loading flag', async () => {
            await setAppLoadState({
                hasLoadedApp: true,
                isLoadingApp: true,
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
        });

        it('does not show the skeleton for a warm ReconnectApp', async () => {
            await setAppLoadState({
                hasLoadedApp: true,
                isLoadingApp: true,
                requests: [buildRequest(WRITE_COMMANDS.RECONNECT_APP)],
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
        });

        it('does not show the skeleton for an account switch after the app has loaded', async () => {
            await setAppLoadState({
                hasLoadedApp: true,
                isLoadingApp: true,
                requests: [buildRequest(WRITE_COMMANDS.OPEN_APP)],
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
        });

        it('ignores IS_LOADING_REPORT_DATA while the app is unloaded', async () => {
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: false,
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            await act(async () => {
                await Onyx.set(ONYXKEYS.IS_LOADING_REPORT_DATA, true);
            });
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
        });

        it('drops both skeletons for an OpenApp initiated offline', async () => {
            mockIsOffline = true;
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: false,
                requests: [buildRequest(WRITE_COMMANDS.OPEN_APP, {initiatedOffline: true})],
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
            expect(screen.queryByTestId('concierge-copy-skeleton')).not.toBeOnTheScreen();
        });

        it('drops both skeletons on an offline restart with a stranded loading flag and no request', async () => {
            mockIsOffline = true;
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: true,
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
            expect(screen.queryByTestId('concierge-copy-skeleton')).not.toBeOnTheScreen();
        });

        it('keeps both skeletons while an OpenApp queued online is pending', async () => {
            mockIsOffline = true;
            await setAppLoadState({
                hasLoadedApp: false,
                isLoadingApp: false,
                requests: [buildRequest(WRITE_COMMANDS.OPEN_APP)],
            });

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('for-you-skeleton')).toBeOnTheScreen();
            expect(screen.getByTestId('concierge-copy-skeleton')).toBeOnTheScreen();
        });
    });

    describe('EmptyState', () => {
        it('renders EmptyState when there are no todos', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('Begin')).not.toBeOnTheScreen();
        });
    });

    describe('new-vs-old user visibility', () => {
        // The cutoff splits "new" (on/after) from "old" (before) users.
        const NEW_USER_TRIAL_START = '2099-01-01';
        const OLD_USER_TRIAL_START = '2000-01-01';

        it('renders nothing for a new user with no todos', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText('homePage.toDos')).not.toBeOnTheScreen();
            expect(screen.queryByTestId('forYouEmptyState')).not.toBeOnTheScreen();
            expect(screen.queryByText('Begin')).not.toBeOnTheScreen();
        });

        it('renders the empty state for an old user with no todos', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, OLD_USER_TRIAL_START);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('forYouEmptyState')).toBeOnTheScreen();
        });

        it('renders to-do items for a new user who has todos', async () => {
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToSubmit: [{reportID: '1'}],
                });
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.toDos')).toBeOnTheScreen();
            expect(screen.getByText('Begin')).toBeOnTheScreen();
        });

        it('keeps the section visible for a new user after to-dos clear once a to-do has been seen', async () => {
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToSubmit: [{reportID: '1'}],
                });
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
            });
            await waitForBatchedUpdatesWithAct();

            const {rerender} = renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // The section renders to-dos and persists the "has seen a to-do" flag.
            expect(screen.getByText('Begin')).toBeOnTheScreen();

            // Clearing the to-dos must not unmount the section. It should stay visible (now the empty state).
            setTodoCounts(BASE_TODOS);
            rerender(<ForYouSectionHarness />);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('forYouEmptyState')).toBeOnTheScreen();
            expect(screen.queryByText('Begin')).not.toBeOnTheScreen();
        });

        it('renders nothing for a user still going through onboarding before the trial date arrives', async () => {
            await act(async () => {
                // No NVP_FIRST_DAY_FREE_TRIAL yet (the NVP arrives later during onboarding).
                setTodoCounts(BASE_TODOS);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('forYouEmptyState')).not.toBeOnTheScreen();
            expect(screen.queryByText('Begin')).not.toBeOnTheScreen();
        });

        it('still shows the skeleton during the initial load for a new user', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: true});
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
                await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [buildRequest(WRITE_COMMANDS.OPEN_APP)]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('concierge-prompt-box')).toBeOnTheScreen();
            expect(screen.getByTestId('for-you-skeleton')).toBeOnTheScreen();
            expect(screen.queryByText('homePage.toDos')).not.toBeOnTheScreen();
        });

        it('shows the skeleton during the initial load before the onboarding NVP arrives', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, null);
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
                await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [buildRequest(WRITE_COMMANDS.OPEN_APP)]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByTestId('for-you-skeleton')).toBeOnTheScreen();
        });

        it('drops the skeleton once the onboarding NVP reports the user is still onboarding', async () => {
            await act(async () => {
                await Onyx.set(ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL, NEW_USER_TRIAL_START);
                await Onyx.set(ONYXKEYS.NVP_ONBOARDING, {hasCompletedGuidedSetupFlow: false});
                await Onyx.set(ONYXKEYS.IS_LOADING_APP, true);
                await Onyx.set(ONYXKEYS.PERSISTED_REQUESTS, [buildRequest(WRITE_COMMANDS.OPEN_APP)]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByTestId('for-you-skeleton')).not.toBeOnTheScreen();
            expect(screen.getByTestId('concierge-prompt-box')).toBeOnTheScreen();
        });
    });

    describe('review row', () => {
        it('is not rendered when there are no flagged expenses', async () => {
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToSubmit: [{reportID: '1'}],
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(/homePage\.forYouSection\.reviewExpenses/)).not.toBeOnTheScreen();
        });

        it('renders with the count-1 string when exactly one expense is flagged', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'});
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewExpenses:{"count":1}')).toBeOnTheScreen();
        });

        it('renders with the count-N string when multiple expenses are flagged', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'}, {transactionID: 't2', reportID: 'r2'}, {transactionID: 't3', reportID: 'r3'});
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewExpenses:{"count":3}')).toBeOnTheScreen();
        });

        it('renders the review row above submit/approve/pay/export rows', async () => {
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToSubmit: [{reportID: 's1'}],
                    reportsToApprove: [{reportID: 'a1'}],
                    reportsToPay: [{reportID: 'p1'}],
                    reportsToExport: [{reportID: 'e1'}],
                });
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'});
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            const reviewTitle = screen.getByText('homePage.forYouSection.reviewExpenses:{"count":1}');
            const submitTitle = screen.getByText('homePage.forYouSection.submit:{"count":1}');
            const approveTitle = screen.getByText('homePage.forYouSection.approve:{"count":1}');
            const payTitle = screen.getByText('homePage.forYouSection.pay:{"count":1}');
            const exportTitle = screen.getByText('homePage.forYouSection.export:{"count":1}');

            // jest-native renderer assigns sequential _nativeTag-like positions; we rely on
            // the order returned by getAllByText to verify rendering order.
            const allTitles = screen.getAllByText(/homePage\.forYouSection\.(reviewExpenses|submit|approve|pay|export):/);
            const getChildren = (node: {props: {children?: unknown}}) => node.props.children;
            const titleOrder = allTitles.map(getChildren);

            expect(titleOrder.at(0)).toBe(getChildren(reviewTitle));
            expect(titleOrder).toEqual([getChildren(reviewTitle), getChildren(submitTitle), getChildren(approveTitle), getChildren(payTitle), getChildren(exportTitle)]);
        });

        it('exposes a Begin CTA and uses the ReceiptSearch icon asset', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'});
            });
            await waitForBatchedUpdatesWithAct();

            const {UNSAFE_root: unsafeRoot} = renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Begin')).toBeOnTheScreen();

            // The ReceiptSearch asset should be passed as the `icon` prop on at least one BaseWidgetItem.
            // We look for any rendered element whose `icon` prop is the RECEIPT_SEARCH_ASSET reference.
            const matchingNodes = unsafeRoot.findAll((node) => node.props && (node.props as {icon?: unknown}).icon === RECEIPT_SEARCH_ASSET);
            expect(matchingNodes.length).toBeGreaterThan(0);
        });

        it('does not surface flagged expenses while the Home tab is blurred (scan skipped)', async () => {
            mockIsFocused = false;
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'});
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(/homePage\.forYouSection\.reviewExpenses/)).not.toBeOnTheScreen();
        });

        it('keeps the last flagged count after the Home tab is blurred (no flash to empty)', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'});
            });
            await waitForBatchedUpdatesWithAct();

            const {rerender} = renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewExpenses:{"count":1}')).toBeOnTheScreen();

            // While the Home tab is blurred the scan is skipped, but the hook retains the last computed count
            // in state, so the row keeps its count instead of flashing back to the empty state.
            mockIsFocused = false;
            rerender(<ForYouSectionHarness />);
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewExpenses:{"count":1}')).toBeOnTheScreen();
        });
    });

    describe('review row navigation', () => {
        it('delegates to useNavigateToTransactionThread with the first flagged expense and all sibling transaction IDs', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedFlaggedExpenses({transactionID: 't1', reportID: 'r1'}, {transactionID: 't2', reportID: 'r2'});
                await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}r1`, {
                    action1: {
                        reportActionID: 'action1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                        childReportID: 'thread-r1',
                        message: {IOUTransactionID: 't1'},
                    },
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            pressFirstBeginButton();

            expect(mockNavigateToTransactionThread).toHaveBeenCalledTimes(1);
            expect(mockNavigateToTransactionThread).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID: 't1',
                    report: expect.objectContaining({reportID: 'r1'}),
                    transaction: expect.objectContaining({transactionID: 't1'}),
                    reportActions: expect.arrayContaining([expect.objectContaining({reportActionID: 'action1', childReportID: 'thread-r1'})]),
                    siblingTransactionIDs: ['t1', 't2'],
                    backTo: ROUTES.HOME,
                }),
            );
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('opens the flagged expense thread when a lone flagged expense sits inside a multi-transaction report', async () => {
            // Repro of the deploy blocker: an OPEN expense report with two transactions where only one is still
            // flagged. transactionCount is 2, so pressing the row must open the flagged expense's thread rather
            // than the whole report (which would show both the flagged and unflagged expenses).
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.REPORT}r1`,
                    createMockReport({
                        reportID: 'r1',
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: ACCOUNT_ID,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        transactionCount: 2,
                    }),
                );
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}t1`, {transactionID: 't1', reportID: 'r1', amount: 100, currency: 'USD', created: '2024-01-01', merchant: 'Test Merchant'});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}t2`, {transactionID: 't2', reportID: 'r1', amount: 200, currency: 'USD', created: '2024-01-01', merchant: 'Test Merchant'});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}t1`, [
                    {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY},
                ] as TransactionViolations);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            pressFirstBeginButton();

            expect(mockNavigateToTransactionThread).toHaveBeenCalledTimes(1);
            expect(mockNavigateToTransactionThread).toHaveBeenCalledWith(
                expect.objectContaining({
                    transactionID: 't1',
                    report: expect.objectContaining({reportID: 'r1'}),
                    siblingTransactionIDs: ['t1'],
                    backTo: ROUTES.HOME,
                }),
            );
            // The whole-report route must not be used when the report holds more than one transaction.
            expect(mockNavigate).not.toHaveBeenCalled();
        });

        it('opens the report directly when the lone flagged expense is the report only transaction', async () => {
            // A genuine one-transaction report keeps the shortcut: the transaction thread would be a redundant
            // duplicate of the report, so navigate straight to the expense report.
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.REPORT}r1`,
                    createMockReport({
                        reportID: 'r1',
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: ACCOUNT_ID,
                        stateNum: CONST.REPORT.STATE_NUM.OPEN,
                        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                        transactionCount: 1,
                    }),
                );
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}t1`, {transactionID: 't1', reportID: 'r1', amount: 100, currency: 'USD', created: '2024-01-01', merchant: 'Test Merchant'});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}t1`, [
                    {type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY},
                ] as TransactionViolations);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            pressFirstBeginButton();

            // Wide layout (default in beforeEach) → EXPENSE_REPORT_RHP.
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: 'r1', backTo: ROUTES.HOME}));
            expect(mockNavigateToTransactionThread).not.toHaveBeenCalled();
        });

        it('does not render the review row or navigate when a violated transaction is not on a current-user OPEN expense report', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.REPORT}r1`,
                    createMockReport({
                        reportID: 'r1',
                        type: CONST.REPORT.TYPE.EXPENSE,
                        ownerAccountID: ACCOUNT_ID,
                        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    }),
                );
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}t1`, {transactionID: 't1', reportID: 'r1'});
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}t1`, [{type: CONST.VIOLATION_TYPES.VIOLATION, name: CONST.VIOLATIONS.MISSING_CATEGORY}]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(/homePage\.forYouSection\.reviewExpenses/)).not.toBeOnTheScreen();
            expect(mockNavigateToTransactionThread).not.toHaveBeenCalled();
        });
    });

    describe('navigation with multiple reports (Home to-do review)', () => {
        it('opens the first submit report over Home and hands the rest to the review', async () => {
            // Given two reports waiting to be submitted
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToSubmit: [{reportID: '1'}, {reportID: '2'}],
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Begin on the submit row
            pressFirstBeginButton();
            await waitForBatchedUpdatesWithAct();

            // Then the first report opens in the RHP instead of the Spend search, so the user stays on Home
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: '1', backTo: ROUTES.HOME}));

            // And both reports are kept for the report screen to page through after each submission
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW)).toEqual({searchKey: CONST.SEARCH.SEARCH_KEYS.SUBMIT, reportIDs: ['1', '2']});
        });

        it('opens the first approve report over Home and hands the rest to the review', async () => {
            // Given two reports waiting for the user's approval
            await act(async () => {
                setTodoCounts({
                    ...BASE_TODOS,
                    reportsToApprove: [{reportID: '3'}, {reportID: '4'}],
                });
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Begin on the approve row
            pressFirstBeginButton();
            await waitForBatchedUpdatesWithAct();

            // Then the first report opens in the RHP with the approve list behind it
            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: '3', backTo: ROUTES.HOME}));
            expect(await getOnyxValue(ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW)).toEqual({searchKey: CONST.SEARCH.SEARCH_KEYS.APPROVE, reportIDs: ['3', '4']});
        });
    });

    describe('navigation with a single report (direct report route)', () => {
        describe('wide layout', () => {
            beforeEach(() => {
                mockUseResponsiveLayout.mockReturnValue({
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
                });
            });

            it('navigates to EXPENSE_REPORT_RHP when submit has exactly one report on wide layout', async () => {
                const reportID = '42';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToSubmit: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID, backTo: ROUTES.HOME}));
            });

            it('navigates to EXPENSE_REPORT_RHP when approve has exactly one report on wide layout', async () => {
                const reportID = '55';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToApprove: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID, backTo: ROUTES.HOME}));
            });

            it('navigates to EXPENSE_REPORT_RHP when pay has exactly one report on wide layout', async () => {
                const reportID = '66';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToPay: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID, backTo: ROUTES.HOME}));
            });

            it('navigates to EXPENSE_REPORT_RHP when export has exactly one report on wide layout', async () => {
                const reportID = '77';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToExport: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID, backTo: ROUTES.HOME}));
            });
        });

        describe('narrow layout', () => {
            beforeEach(() => {
                mockUseResponsiveLayout.mockReturnValue({
                    shouldUseNarrowLayout: true,
                    isSmallScreenWidth: true,
                    isInNarrowPaneModal: false,
                    isExtraSmallScreenHeight: false,
                    isMediumScreenWidth: false,
                    isLargeScreenWidth: false,
                    isExtraLargeScreenWidth: false,
                    isExtraSmallScreenWidth: false,
                    isSmallScreen: true,
                    onboardingIsMediumOrLargerScreenWidth: false,
                    isInLandscapeMode: false,
                });
            });

            it('navigates to REPORT_WITH_ID when submit has exactly one report on narrow layout', async () => {
                const reportID = '99';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToSubmit: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, ROUTES.HOME));
            });

            it('navigates to REPORT_WITH_ID when approve has exactly one report on narrow layout', async () => {
                const reportID = '100';
                await act(async () => {
                    setTodoCounts({
                        ...BASE_TODOS,
                        reportsToApprove: [{reportID}],
                    });
                });
                await waitForBatchedUpdatesWithAct();

                renderForYouSection();
                await waitForBatchedUpdatesWithAct();

                pressFirstBeginButton();

                expect(mockNavigate).toHaveBeenCalledTimes(1);
                expect(mockNavigate).toHaveBeenCalledWith(ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, ROUTES.HOME));
            });
        });
    });

    describe('domain admin requests row', () => {
        it('is not rendered when there are no pending domain admin requests', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(/homePage\.forYouSection\.reviewDomainAdminRequests/)).not.toBeOnTheScreen();
        });

        it('renders with the count-1 string when exactly one request is pending', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [999]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewDomainAdminRequests:{"count":1}')).toBeOnTheScreen();
        });

        it('renders with the count-N string when multiple requests are pending', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [998, 999]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewDomainAdminRequests:{"count":2}')).toBeOnTheScreen();
        });

        it('exposes a Begin CTA and uses the UserShield icon asset', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [999]);
            });
            await waitForBatchedUpdatesWithAct();

            const {UNSAFE_root: unsafeRoot} = renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('Begin')).toBeOnTheScreen();

            const matchingNodes = unsafeRoot.findAll((node) => node.props && (node.props as {icon?: unknown}).icon === USER_SHIELD_ASSET);
            expect(matchingNodes.length).toBeGreaterThan(0);
        });

        it('navigates to DOMAIN_ADMINS when only one domain has pending requests', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [999]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            pressFirstBeginButton();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.DOMAIN_ADMINS.getRoute(1));
        });

        it('navigates to DOMAINS_LIST when multiple domains have pending requests', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [999]);
                await seedDomainAdmin(2, [998]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            pressFirstBeginButton();

            expect(mockNavigate).toHaveBeenCalledTimes(1);
            expect(mockNavigate).toHaveBeenCalledWith(ROUTES.DOMAINS_LIST.getRoute());
        });

        it('disappears once the last pending request is cleared (set to a tombstone)', async () => {
            await act(async () => {
                setTodoCounts(BASE_TODOS);
                await seedDomainAdmin(1, [999]);
            });
            await waitForBatchedUpdatesWithAct();

            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            expect(screen.getByText('homePage.forYouSection.reviewDomainAdminRequests:{"count":1}')).toBeOnTheScreen();

            const clearedRequesterAccountID = 999;
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.DOMAIN}1`, {[DOMAIN_ADMIN_REQUESTERS_KEY]: {[clearedRequesterAccountID]: null}});
            });
            await waitForBatchedUpdatesWithAct();

            expect(screen.queryByText(/homePage\.forYouSection\.reviewDomainAdminRequests/)).not.toBeOnTheScreen();
        });
    });

    describe('bill tasks', () => {
        const BILL_POLICY_ID = 'billPolicy';

        // Seeds a bill that waits for the current user's approval and an approved bill on a policy the current user can pay from.
        async function seedBills() {
            const policy: Policy = {
                ...createRandomPolicy(1),
                id: BILL_POLICY_ID,
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.ADMIN,
                approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
                preventSelfApproval: false,
                reimbursementChoice: CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES,
            };
            await act(async () => {
                await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${BILL_POLICY_ID}`, policy);
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.REPORT}bill1`,
                    createMockReport({
                        reportID: 'bill1',
                        type: CONST.REPORT.TYPE.BILL,
                        ownerAccountID: ACCOUNT_ID + 2,
                        policyID: BILL_POLICY_ID,
                        managerID: ACCOUNT_ID,
                        total: -100,
                        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
                        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
                    }),
                );
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}billTx1`, {
                    transactionID: 'billTx1',
                    reportID: 'bill1',
                    amount: -100,
                    currency: CONST.CURRENCY.USD,
                    created: '2026-10-01',
                    merchant: 'Vendor',
                });
                await Onyx.set(
                    `${ONYXKEYS.COLLECTION.REPORT}bill2`,
                    createMockReport({
                        reportID: 'bill2',
                        type: CONST.REPORT.TYPE.BILL,
                        policyID: BILL_POLICY_ID,
                        managerID: ACCOUNT_ID + 1,
                        total: -200,
                        stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                        statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    }),
                );
            });
            await waitForBatchedUpdatesWithAct();
        }

        it('shows a task for the bills that wait for approval and for payment', async () => {
            // Given one bill that waits for the user's approval and one approved bill the user can pay
            await seedBills();

            // When Home renders the For You tasks
            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // Then each kind of bill gets its own task with its count
            expect(screen.getByText('billPay.approveBills:{"count":1}')).toBeOnTheScreen();
            expect(screen.getByText('billPay.payBills:{"count":1}')).toBeOnTheScreen();
        });

        it('hides the bill tasks from users without the newDotBillPay beta', async () => {
            // Given bills that wait for the user, but no newDotBillPay beta
            mockEnabledBetas = [];
            await seedBills();

            // When Home renders the For You tasks
            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // Then no bill task shows, because New Expensify hides bills from users without the beta
            expect(screen.queryByText(/billPay\.approveBills/)).not.toBeOnTheScreen();
            expect(screen.queryByText(/billPay\.payBills/)).not.toBeOnTheScreen();
        });

        it('opens Spend > Bills > Needs approval from the approve task', async () => {
            // Given a bill that waits for the user's approval
            await seedBills();
            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Begin on the first task, which is the approve task
            pressFirstBeginButton();

            // Then Home opens the Bills search that lists the bills the user must approve
            expect(mockNavigate).toHaveBeenCalledWith(
                ROUTES.SEARCH_ROOT.getRoute({
                    query: buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.BILL, action: CONST.SEARCH.ACTION_FILTERS.APPROVE, to: [`${ACCOUNT_ID}`]}),
                    searchKey: CONST.SEARCH.SEARCH_KEYS.BILLS_APPROVE,
                }),
            );
        });

        it('opens Spend > Bills > Ready to pay from the pay task', async () => {
            // Given one bill that waits for approval and one approved bill that the user can pay
            await seedBills();
            renderForYouSection();
            await waitForBatchedUpdatesWithAct();

            // When the user presses Begin on the second task, which is the pay task
            const [, payButton] = screen.getAllByText('Begin');
            fireEvent.press(payButton);

            // Then Home opens the Bills search that lists the bills ready for the user to pay
            expect(mockNavigate).toHaveBeenCalledWith(
                ROUTES.SEARCH_ROOT.getRoute({
                    query: buildQueryStringFromFilterFormValues({type: CONST.SEARCH.DATA_TYPES.BILL, action: CONST.SEARCH.ACTION_FILTERS.PAY, payer: `${ACCOUNT_ID}`}),
                    searchKey: CONST.SEARCH.SEARCH_KEYS.BILLS_PAY,
                }),
            );
        });
    });
});
