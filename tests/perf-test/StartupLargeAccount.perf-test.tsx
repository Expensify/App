import {screen} from '@testing-library/react-native';

import {setHasRadio} from '@libs/NetworkState';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report, Transaction} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import {measureAsyncFunction, measureRenders} from 'reassure';

import * as LHNTestUtils from '../utils/LHNTestUtils';
import * as TestHelper from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@libs/Permissions');
jest.mock('../../src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    isActiveRoute: jest.fn(),
    getTopmostReportId: jest.fn(),
    getActiveRoute: jest.fn(),
    getTopmostReportActionId: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    isDisplayedInModal: jest.fn(() => false),
    getActiveRouteWithoutParams: jest.fn(() => ''),
}));
jest.mock('../../src/libs/Navigation/navigationRef', () => ({
    getState: () => ({
        routes: [{name: 'Report'}],
    }),
    getRootState: () => ({
        routes: [],
    }),
    addListener: () => () => {},
    isReady: () => true,
}));
jest.mock('@react-navigation/native');

const CURRENT_USER_ACCOUNT_ID = 1;
const CURRENT_USER_EMAIL = 'email1@test.com';

// Sized like a large real account: about 4,400 reports and 4,000 transactions over 50 workspaces.
const POLICY_COUNT = 50;
const OTHER_MEMBERS_PER_POLICY = 10;
const EXPENSE_REPORT_COUNT = 2000;
const DIRECT_CHAT_COUNT = 1850;
const TRANSACTIONS_PER_EXPENSE_REPORT = 2;
const SPLIT_CHILD_EVERY = 20;

function buildLargeAccount(): OnyxMultiSetInput {
    const policies: Record<string, Policy> = {};
    const reports: Record<string, Report> = {};
    const transactions: Record<string, Transaction> = {};
    const ownWorkspaceChatIDs: string[] = [];
    let nextReportID = 1;
    let nextTransactionID = 1;

    for (let policyIndex = 0; policyIndex < POLICY_COUNT; policyIndex++) {
        const policyID = `POLICY${policyIndex}`;
        policies[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`] = LHNTestUtils.getFakePolicy(policyID, `Workspace ${policyIndex}`);

        for (let memberIndex = 0; memberIndex <= OTHER_MEMBERS_PER_POLICY; memberIndex++) {
            const reportID = `${nextReportID++}`;
            const ownerAccountID = memberIndex === 0 ? CURRENT_USER_ACCOUNT_ID : 1000 + memberIndex;
            if (memberIndex === 0) {
                ownWorkspaceChatIDs.push(reportID);
            }
            reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
                ...LHNTestUtils.getFakeReport([ownerAccountID, CURRENT_USER_ACCOUNT_ID], nextReportID * 1000),
                reportID,
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                policyID,
                ownerAccountID,
                isOwnPolicyExpenseChat: memberIndex === 0,
            };
        }
    }

    for (let expenseIndex = 0; expenseIndex < EXPENSE_REPORT_COUNT; expenseIndex++) {
        const reportID = `${nextReportID++}`;
        const policyIndex = expenseIndex % POLICY_COUNT;
        reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
            ...LHNTestUtils.getFakeReport([CURRENT_USER_ACCOUNT_ID, 2], nextReportID * 1000),
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: `POLICY${policyIndex}`,
            chatReportID: ownWorkspaceChatIDs.at(policyIndex),
            ownerAccountID: CURRENT_USER_ACCOUNT_ID,
            stateNum: expenseIndex % 3 === 0 ? CONST.REPORT.STATE_NUM.SUBMITTED : CONST.REPORT.STATE_NUM.OPEN,
            statusNum: expenseIndex % 3 === 0 ? CONST.REPORT.STATUS_NUM.SUBMITTED : CONST.REPORT.STATUS_NUM.OPEN,
            currency: CONST.CURRENCY.USD,
            total: -2000,
        };

        for (let transactionIndex = 0; transactionIndex < TRANSACTIONS_PER_EXPENSE_REPORT; transactionIndex++) {
            const transactionID = `${nextTransactionID++}`;
            const isSplitChild = nextTransactionID % SPLIT_CHILD_EVERY === 0;
            transactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`] = {
                transactionID,
                reportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                created: '2026-12-01',
                merchant: `Merchant ${transactionID}`,
                comment: isSplitChild ? {originalTransactionID: `${nextTransactionID - 2}`} : {},
            };
        }
    }

    for (let chatIndex = 0; chatIndex < DIRECT_CHAT_COUNT; chatIndex++) {
        const reportID = `${nextReportID++}`;
        reports[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
            ...LHNTestUtils.getFakeReport([CURRENT_USER_ACCOUNT_ID, 2000 + chatIndex], nextReportID * 1000),
            reportID,
            lastMessageText: 'hey',
        };
    }

    return {
        [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
        [ONYXKEYS.BETAS]: [CONST.BETAS.DEFAULT_ROOMS],
        [ONYXKEYS.NVP_PRIORITY_MODE]: CONST.PRIORITY_MODE.DEFAULT,
        [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
        ...policies,
        ...reports,
        ...transactions,
    };
}

const largeAccount = buildLargeAccount();

async function resetToSignedInUser() {
    await Onyx.clear();
    await Onyx.merge(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID, email: CURRENT_USER_EMAIL});
    await waitForBatchedUpdates();
}

async function loadLargeAccount() {
    await Onyx.multiSet(largeAccount);
    await waitForBatchedUpdates();
}

describe('Startup with a large account', () => {
    beforeAll(() => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        // The app computes its derived values on startup too. Required lazily so LHNTestUtils registers its
        // @react-navigation/native mock before the engine's imports load it.
        // eslint-disable-next-line @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access
        require('@userActions/OnyxDerived').default();
    });

    beforeEach(async () => {
        global.fetch = TestHelper.getGlobalFetchMock();
        setHasRadio(true);
        await resetToSignedInUser();
    });

    afterEach(async () => {
        await Onyx.clear();
    });

    test('[Startup] should load a large account into Onyx', async () => {
        // Given a signed-in user with nothing loaded yet, reset before every run so each run starts cold
        // When the whole account lands in Onyx at once, as it does when the app loads its data on startup
        // Then the time covers the write and every subscriber the app libraries register, including any index build
        await measureAsyncFunction(loadLargeAccount, {beforeEach: resetToSignedInUser});
    });

    test('[Startup] should render the LHN of a large account right after it loads', async () => {
        // Given a large account freshly loaded before every run
        const scenario = async () => {
            // When the LHN mounts for the first time
            await screen.findByTestId('lhn-options-list');
        };

        // Then the renders cover the first read of every lookup the LHN rows need
        await measureRenders(<LHNTestUtils.MockedSidebarLinks />, {
            scenario,
            beforeEach: async () => {
                await resetToSignedInUser();
                await loadLargeAccount();
            },
        });
    });
});
