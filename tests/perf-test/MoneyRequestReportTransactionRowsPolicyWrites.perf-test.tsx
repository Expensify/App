/**
 * Measures what wide expense report rows pay for policy writes when Onyx holds thousands of policies.
 */
import {act, render, screen} from '@testing-library/react-native';

import MoneyRequestReportActionsList from '@components/MoneyRequestReportView/MoneyRequestReportActionsList';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import ScreenWrapperStatusContext from '@components/ScreenWrapper/ScreenWrapperStatusContext';
import {SearchContextProvider} from '@components/Search/SearchContextProvider';

import type Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import {setHasRadio} from '@libs/NetworkState';

import {ActionListContext} from '@pages/inbox/ActionListContext';
import {ReactionListContext} from '@pages/inbox/ReactionListContext';
import {AttachmentModalContextProvider} from '@pages/media/AttachmentModalScreen/AttachmentModalContext';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import ComposeProviders from '@src/components/ComposeProviders';
import {LocaleContextProvider} from '@src/components/LocaleContextProvider';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import type {Policy, ReportAction, ReportActions, Transaction} from '@src/types/onyx';

import type React from 'react';

import {NavigationContainer} from '@react-navigation/native';
import Onyx from 'react-native-onyx';
import {makeMutable} from 'react-native-reanimated';
import {measureAsyncFunction} from 'reassure';

import * as ReportTestUtils from '../utils/ReportTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

const REPORT_ID = '1';

// Real Reanimated returns one animated style handle per component for its whole life, while the global mock returns a
// new object on every render. Keep one object per component so rows get the same style identities they get on a device.
jest.mock('react-native-reanimated', () => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- jest.requireActual returns an untyped module
    const actual = jest.requireActual('react-native-reanimated/mock');
    const {useState} = jest.requireActual<typeof React>('react');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return -- the mock spreads the untyped reanimated mock module
    return {
        ...actual,
        createAnimatedPropAdapter: jest.fn,
        dispatchCommand: jest.fn(),
        useReducedMotion: jest.fn,
        useScrollViewOffset: jest.fn(() => 0),
        useAnimatedRef: jest.fn(() => jest.fn()),
        LayoutAnimationConfig: ({children}: {children: React.ReactNode}) => children,
        makeShareableCloneRecursive: jest.fn,
        useAnimatedStyle: (updater: () => Record<string, unknown>) => {
            const [style] = useState<Record<string, unknown>>(() => ({}));
            return Object.assign(style, updater());
        },
    };
});

// Jest's window is narrow. Only the wide rows mount the inline edit hook that reads policies.
jest.mock('@hooks/useResponsiveLayout', () => {
    const actual = jest.requireActual<{default: () => Record<string, unknown>}>('@hooks/useResponsiveLayout');
    return {
        __esModule: true,
        default: () => {
            const layout = actual.default();
            return {...layout, shouldUseNarrowLayout: false, isSmallScreenWidth: false, isInNarrowPaneModal: false, isMediumScreenWidth: false, isLargeScreenWidth: true};
        },
    };
});

jest.mock('@react-navigation/native', () => {
    const actualNav = jest.requireActual<typeof Navigation>('@react-navigation/native');
    const SCREENS_MOCK = jest.requireActual<{default: typeof SCREENS}>('@src/SCREENS').default;
    return {
        ...actualNav,
        useRoute: () => ({
            key: 'test-key',
            name: SCREENS_MOCK.REPORT,
            // jest.mock hoisting forbids referencing REPORT_ID here.
            params: {reportID: '1'},
        }),
        useIsFocused: () => true,
    };
});

jest.mock('@rnmapbox/maps', () => ({
    default: jest.fn(),
    MarkerView: jest.fn(),
    setAccessToken: jest.fn(),
}));

beforeAll(() => {
    Onyx.init({
        keys: ONYXKEYS,
        evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
    });
    initOnyxDerivedValues();
});

const mockOnLayout = jest.fn();
function buildActionListContextValue() {
    return {
        scrollOffsetRef: {current: 0},
        scrollMetricsSV: makeMutable({offset: 0, distanceToOldestEnd: 0, distanceToNewestEnd: 0, viewportHeight: 0}),
        syncScrollSharedValues: () => {},
        collapsedHeaderHeightSV: makeMutable(0),
        getScrollOffset: () => 0,
        registerListRef: () => {},
        getListRef: () => null,
    };
}
const actionListContextValue = buildActionListContextValue();
const mockReactionListContextValue = {
    showReactionList: () => {},
    hideReactionList: () => {},
    isActiveReportAction: () => false,
};
const screenWrapperStatusContextValue = {
    didScreenTransitionEnd: true,
    isSafeAreaTopPaddingApplied: false,
    isSafeAreaBottomPaddingApplied: false,
};

const TEST_USER_ACCOUNT_ID = 1;
const TEST_USER_LOGIN = 'test@test.com';
const POLICY_ID = 'PERF_POLICY_1';
const TRANSACTIONS_COUNT = 10;

const signUpWithTestUser = () => {
    TestHelper.signInWithTestUser(TEST_USER_ACCOUNT_ID, TEST_USER_LOGIN);
};

const policy = {
    id: POLICY_ID,
    name: 'Perf workspace',
    type: CONST.POLICY.TYPE.CORPORATE,
    role: CONST.POLICY.ROLE.ADMIN,
    owner: TEST_USER_LOGIN,
    outputCurrency: CONST.CURRENCY.USD,
    approvalMode: CONST.POLICY.APPROVAL_MODE.BASIC,
    isPolicyExpenseChatEnabled: true,
    employeeList: {[TEST_USER_LOGIN]: {email: TEST_USER_LOGIN, role: CONST.POLICY.ROLE.ADMIN}},
} as Policy;

const sortedReportActions = ReportTestUtils.getMockedSortedReportActions(500);
const reportActions: ReportActions = Object.fromEntries(sortedReportActions.map((action: ReportAction) => [action.reportActionID, action]));
const report = {
    ...ReportTestUtils.createMockReport({reportID: REPORT_ID, lastVisibleActionCreated: sortedReportActions.at(0)?.created}),
    type: CONST.REPORT.TYPE.EXPENSE,
    policyID: POLICY_ID,
    total: 10000 * TRANSACTIONS_COUNT,
    currency: CONST.CURRENCY.USD,
    lastReadTime: sortedReportActions.at(0)?.created,
};

function buildTransaction(index: number): Transaction {
    return {
        transactionID: `PERF_TXN_${index + 1}`,
        reportID: REPORT_ID,
        amount: 10000,
        currency: CONST.CURRENCY.USD,
        merchant: `Merchant ${index + 1}`,
        created: '2025-01-01',
        status: CONST.TRANSACTION.STATUS.POSTED,
    };
}

const transactions = Array.from({length: TRANSACTIONS_COUNT}, (unused, index) => buildTransaction(index));

beforeEach(async () => {
    global.fetch = TestHelper.getGlobalFetchMock();
    setHasRadio(true);
    wrapOnyxWithWaitForBatchedUpdates(Onyx);
    await act(async () => {
        signUpWithTestUser();
        await Onyx.merge(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.DEFAULT);

        await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, policy);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, reportActions);
        for (const transaction of transactions) {
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
        }
        await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {
            isLoadingInitialReportActions: false,
            hasOnceLoadedReportActions: true,
            isLoadingOlderReportActions: false,
            hasLoadingOlderReportActionsError: false,
            isLoadingNewerReportActions: false,
            hasLoadingNewerReportActionsError: false,
        });
        await waitForBatchedUpdates();
    });
});

afterEach(async () => {
    await Onyx.clear();
    await waitForBatchedUpdates();
});

function MoneyRequestReportActionsListWrapper() {
    return (
        <NavigationContainer ref={navigationRef}>
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider, AttachmentModalContextProvider]}>
                <SearchContextProvider>
                    <ReactionListContext.Provider value={mockReactionListContextValue}>
                        <ActionListContext.Provider value={actionListContextValue}>
                            <ScreenWrapperStatusContext.Provider value={screenWrapperStatusContextValue}>
                                <MoneyRequestReportActionsList onLayout={mockOnLayout} />
                            </ScreenWrapperStatusContext.Provider>
                        </ActionListContext.Provider>
                    </ReactionListContext.Provider>
                </SearchContextProvider>
            </ComposeProviders>
        </NavigationContainer>
    );
}

const WRITES_PER_RUN = 10;
const LARGE_POLICY_COUNT = 3000;

async function seedLargePolicyCollection() {
    const policies: Record<`${typeof ONYXKEYS.COLLECTION.POLICY}${string}`, Policy> = {};
    for (let index = 0; index < LARGE_POLICY_COUNT; index++) {
        const id = `PERF_BULK_POLICY_${index}`;
        policies[`${ONYXKEYS.COLLECTION.POLICY}${id}`] = {...policy, id, name: `Bulk workspace ${index}`};
    }
    await act(async () => {
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.POLICY, policies);
        await waitForBatchedUpdates();
    });
}

async function measurePolicyWrites(write: (run: number, index: number) => Promise<unknown>) {
    await seedLargePolicyCollection();
    render(<MoneyRequestReportActionsListWrapper />);
    await screen.findByTestId('money-request-report-actions-list');
    await waitForBatchedUpdates();

    // Every run writes values that do not exist yet, so no write is a no-op.
    let run = 0;
    await measureAsyncFunction(async () => {
        const currentRun = run;
        for (let index = 0; index < WRITES_PER_RUN; index++) {
            await act(async () => {
                await write(currentRun, index);
                await waitForBatchedUpdates();
            });
        }
        run++;
    });
}

test('[MoneyRequestReportTransactionRows] should handle writes to unrelated policies in a large collection', async () => {
    // Given an expense report with 10 transaction rows in the wide layout and 3,000 policies in Onyx
    // When policies the report does not use are written
    // Then the time covers the subscriber and selector work every row does for a policy it has no use for
    await measurePolicyWrites((run, index) =>
        Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}PERF_BULK_POLICY_${(run * WRITES_PER_RUN + index) % LARGE_POLICY_COUNT}`, {name: `Renamed ${run}-${index}`}),
    );
});

test('[MoneyRequestReportTransactionRows] should handle writes to the report policy in a large collection', async () => {
    // Given an expense report with 10 transaction rows in the wide layout and 3,000 policies in Onyx
    // When the report's own policy is renamed
    // Then the time covers the related write, which still has to update the rows
    await measurePolicyWrites((run, index) => Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}`, {name: `Workspace ${run}-${index}`}));
});
