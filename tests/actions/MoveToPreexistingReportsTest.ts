import {bulkDuplicateExpenses} from '@libs/actions/IOU/Duplicate';
import {commitTrackExpense, planTrackExpense, trackExpense} from '@libs/actions/IOU/TrackExpense';
import type {CreateTrackExpenseParams} from '@libs/actions/IOU/types/CreateTrackExpenseParams';
import moveToPreexistingReports from '@libs/actions/moveToPreexistingReports';
import * as PersistedRequests from '@libs/actions/PersistedRequests';
import {flushQueue, queueOnyxUpdates, registerPreexistingReportsMove} from '@libs/actions/QueuedOnyxUpdates';
import {deleteAppReport, leaveGroupChat, openReport, readNewestAction} from '@libs/actions/Report';
import {paginate, write} from '@libs/API';
import type {AddCommentOrAttachmentParams, OpenReportParams} from '@libs/API/parameters';
import {WRITE_COMMANDS} from '@libs/API/types';
import HttpUtils from '@libs/HttpUtils';
import {setForceOffline} from '@libs/NetworkState';
import {registerMovedReportID, registerPreexistingReportID} from '@libs/PreexistingReportIDMapping';
import {isActionableTrackExpense, isCreatedAction, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {buildOptimisticAddCommentReportAction} from '@libs/ReportUtils';

import CONST from '@src/CONST';
// This import is needed to initialize the Onyx connections that move the data of replaced reports
import '@src/libs/actions/replaceOptimisticReportWithActualReport';
import * as SequentialQueue from '@src/libs/Network/SequentialQueue';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction, Transaction} from '@src/types/onyx';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import Onyx from 'react-native-onyx';

import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import {createGlobalFetchMock, formatPhoneNumber, getCurrencyDecimalsLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@src/libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
    getActiveRoute: jest.fn(() => ''),
    getTopmostReportId: jest.fn(),
    getTopmostSuperWideRHPReportID: jest.fn(),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    navigationRef: {
        isReady: () => false,
        getRootState: jest.fn(),
    },
}));

const ACCOUNT_ID = 3;
const EMAIL = 'rory@expensifail.com';

/** Optimistic IDs are random, and the record of replaced IDs lives as long as the app, so every test needs its own. */
let lastReportID = 7000000000000000;
function generateTestReportID(): string {
    lastReportID += 1;
    return String(lastReportID);
}

type SentRequest = {command: string; chatReportID: unknown; jsonCode: number};

function buildTrackExpenseParams(merchant: string, optimisticChatReportID?: string): CreateTrackExpenseParams {
    return {
        optimisticChatReportID,
        personalDetailsByLogins: {},
        isDraftChatReport: false,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        conciergeChat: undefined,
        report: undefined,
        isDraftPolicy: false,
        action: CONST.IOU.ACTION.CREATE,
        participantParams: {
            payeeEmail: EMAIL,
            payeeAccountID: ACCOUNT_ID,
            participant: {accountID: ACCOUNT_ID},
        },
        transactionParams: {
            amount: 1000,
            currency: CONST.CURRENCY.USD,
            created: '2026-01-01',
            merchant,
            billable: false,
        },
        isASAPSubmitBetaEnabled: false,
        currentUser: {accountID: ACCOUNT_ID, email: EMAIL},
        currentUserPersonalDetails: {accountID: ACCOUNT_ID, login: EMAIL},
        introSelected: undefined,
        quickAction: undefined,
        recentWaypoints: [],
        isSelfTourViewed: false,
        currentUserLocalCurrency: undefined,
        delegateAccountID: undefined,
        reportActionsList: undefined,
        rules: undefined,
    };
}

function trackTestExpense(merchant: string) {
    trackExpense(buildTrackExpenseParams(merchant));
}

function bulkDuplicateTestExpenses(merchants: string[]) {
    const transactions = merchants.map((merchant, index): Transaction => ({
        ...createRandomTransaction(index),
        transactionID: `duplicated_${index}`,
        reportID: CONST.REPORT.UNREPORTED_REPORT_ID,
        amount: 1000,
        currency: CONST.CURRENCY.USD,
        merchant,
        modifiedMerchant: '',
        comment: {},
        receipt: undefined,
    }));
    bulkDuplicateExpenses({
        transactionIDs: transactions.map(({transactionID}) => transactionID),
        allTransactions: Object.fromEntries(transactions.map((transaction) => [`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction])),
        sourcePolicyIDMap: {},
        targetPolicy: undefined,
        targetPolicyCategories: undefined,
        targetPolicyTags: undefined,
        targetReport: undefined,
        policyDraft: undefined,
        personalDetails: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL}},
        personalDetailsByLogins: {},
        isASAPSubmitBetaEnabled: false,
        introSelected: undefined,
        quickAction: undefined,
        policyRecentlyUsedCurrencies: [],
        isSelfTourViewed: false,
        transactionDrafts: {},
        recentWaypoints: [],
        currentUser: {accountID: ACCOUNT_ID, email: EMAIL},
        currentUserPersonalDetails: {accountID: ACCOUNT_ID, login: EMAIL},
        currentUserLocalCurrency: undefined,
        isTrackIntentUser: false,
        delegateAccountID: undefined,
        policyTagList: {},
        formatPhoneNumber,
        getCurrencyDecimals: getCurrencyDecimalsLocal,
        participantsPolicyTags: {},
        conciergeChat: undefined,
        rules: undefined,
        isVendorMatchingBetaEnabled: false,
    });
}

/** Saves reports and their actions, which have different types and so can't share one typed Onyx.multiSet. */
async function setReportData(data: {reports: Report[]; reportActions: Record<string, ReportAction[]>}) {
    for (const report of data.reports) {
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
    }
    for (const [reportID, actions] of Object.entries(data.reportActions)) {
        Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, Object.fromEntries(actions.map((action) => [action.reportActionID, action])));
    }
    await waitForBatchedUpdates();
}

async function waitForQueue() {
    for (let i = 0; i < 10; i++) {
        // eslint-disable-next-line no-await-in-loop -- every request of the queue needs its own round
        await waitForBatchedUpdates();
    }
}

async function getReportActions(reportID: string): Promise<ReportAction[]> {
    return Object.values((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`)) ?? {});
}

describe('moving the data of optimistic reports to the preexisting reports', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        registerPreexistingReportsMove(moveToPreexistingReports);
    });

    beforeEach(async () => {
        global.fetch = createGlobalFetchMock();
        await Onyx.clear();
        await PersistedRequests.clear();
        SequentialQueue.resetQueue();
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: ACCOUNT_ID, email: EMAIL},
            [ONYXKEYS.PERSONAL_DETAILS_LIST]: {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, login: EMAIL}},
        });
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        setForceOffline(false);
        jest.restoreAllMocks();
    });

    /**
     * Answers like a server whose user already has a self DM: creating one returns the preexisting ID, an expense sent to it succeeds,
     * and any other chat ID is not found. The connection drops after the first answer when asked to.
     */
    function mockServer(
        preexistingReportID: string,
        {shouldDropConnectionAfterFirstAnswer, failingMerchant, failureMessage}: {shouldDropConnectionAfterFirstAnswer: boolean; failingMerchant?: string; failureMessage?: string},
    ) {
        const sentRequests: SentRequest[] = [];
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => {
            if (command !== WRITE_COMMANDS.TRACK_EXPENSE) {
                return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS});
            }
            const {chatReportID, merchant} = data ?? {};
            const optimisticReportID = typeof data?.optimisticReportID === 'string' ? data.optimisticReportID : undefined;
            const isKnownChat = !!optimisticReportID || chatReportID === preexistingReportID;
            const jsonCode = isKnownChat && merchant !== failingMerchant ? CONST.JSON_CODE.SUCCESS : 404;
            sentRequests.push({command, chatReportID, jsonCode});
            if (shouldDropConnectionAfterFirstAnswer && sentRequests.length === 1) {
                setForceOffline(true);
            }
            const onyxData: AnyOnyxUpdate[] = optimisticReportID
                ? [
                      {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`, value: {preexistingReportID}},
                      {
                          onyxMethod: Onyx.METHOD.MERGE,
                          key: `${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`,
                          value: {reportID: preexistingReportID, type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM},
                      },
                  ]
                : [];
            if (failureMessage && merchant === failingMerchant) {
                onyxData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${preexistingReportID}`,
                    value: {[String(data?.reportActionID)]: {errors: {[`1`]: failureMessage}}},
                });
            }
            return Promise.resolve({jsonCode, onyxData});
        });
        return sentRequests;
    }

    async function trackAcrossConnectionDrop() {
        // The first expense creates an optimistic self DM, the second one joins it, and both are queued before the first answer
        setForceOffline(true);
        trackTestExpense('Expense A');
        await waitForQueue();
        const optimisticReportID = (await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)) ?? '';
        trackTestExpense('Expense B');
        await waitForQueue();

        // The first expense is answered, and then the connection drops
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // The third expense is tracked while the answer still waits for the rest of the queue
        trackTestExpense('Expense C');
        await waitForQueue();
        return optimisticReportID;
    }

    it('keeps every expense in one self DM when the connection drops after the first answer', async () => {
        // Given a self DM the app doesn't know about, and a connection that drops once the server has answered with it
        const preexistingReportID = generateTestReportID();
        const sentRequests = mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: true});

        // When expenses are tracked before and after the answer
        const optimisticReportID = await trackAcrossConnectionDrop();

        // Then they stay together while offline, because the user would otherwise see some of them disappear
        expect(sentRequests).toHaveLength(1);
        expect((await getReportActions(optimisticReportID)).filter(isMoneyRequestAction)).toHaveLength(3);
        expect(await getReportActions(preexistingReportID)).toHaveLength(0);

        // When the connection is back and the queue drains
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then every expense reached the server under an ID it knows, instead of getting a 404
        expect(sentRequests.map(({jsonCode}) => jsonCode)).toEqual([200, 200, 200]);
        expect(sentRequests.slice(1).map(({chatReportID}) => chatReportID)).toEqual([preexistingReportID, preexistingReportID]);

        // Then all of them and their prompts moved together and nothing is left pending
        const actions = await getReportActions(preexistingReportID);
        expect(actions.filter(isMoneyRequestAction)).toHaveLength(3);
        expect(actions.filter(isActionableTrackExpense)).toHaveLength(3);
        expect(actions.filter((action) => !!action.pendingAction || !!action.errors)).toHaveLength(0);
        // The server has its own created message, so a second one would show twice
        expect(actions.filter(isCreatedAction)).toHaveLength(0);
        // An update of a message that didn't move would leave an empty entry
        expect(actions.filter((action) => !action.actionName)).toHaveLength(0);

        // Then nothing is left under the optimistic ID, and later writes use the preexisting self DM
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeUndefined();
        expect(await getReportActions(optimisticReportID)).toHaveLength(0);
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(preexistingReportID);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`)).toEqual(
            expect.objectContaining({reportID: preexistingReportID, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM}),
        );

        // Then the threads of the expenses open from the preexisting self DM
        for (const action of actions.filter(isMoneyRequestAction)) {
            // eslint-disable-next-line no-await-in-loop -- a handful of sequential reads keeps the assertion readable
            const thread = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${action.childReportID}`);
            expect(thread?.parentReportID).toBe(preexistingReportID);
        }
    });

    it('keeps every expense of a bulk duplicate, and the error of a failed one', async () => {
        // Given a user whose self DM isn't loaded, so every copy creates the same optimistic one, and a server that rejects the second copy
        const preexistingReportID = generateTestReportID();
        const sentRequests = mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: false, failingMerchant: 'Expense B'});
        setForceOffline(true);

        // When three expenses are duplicated together while offline
        bulkDuplicateTestExpenses(['Expense A', 'Expense B', 'Expense C']);
        await waitForQueue();

        // Then all the copies show in one chat with one created message, because a copy must not remove the ones before it
        const optimisticReportID = (await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)) ?? '';
        const optimisticActions = await getReportActions(optimisticReportID);
        expect(optimisticActions.filter(isMoneyRequestAction)).toHaveLength(3);
        expect(optimisticActions.filter(isCreatedAction)).toHaveLength(1);

        // When the connection is back and the queue drains
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then all the copies moved to the preexisting self DM, and only the rejected one shows an error the user can dismiss
        expect(sentRequests.map(({jsonCode}) => jsonCode)).toEqual([200, 404, 200]);
        const actions = await getReportActions(preexistingReportID);
        expect(actions.filter(isMoneyRequestAction)).toHaveLength(3);
        expect(actions.filter((action) => isMoneyRequestAction(action) && !!action.errors)).toHaveLength(1);
        expect(actions.filter((action) => !action.actionName)).toHaveLength(0);

        // Then later expenses use the preexisting self DM, because the rejected copy must not stop the optimistic one from being replaced
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(preexistingReportID);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`)).toBeUndefined();
    });

    it.each(['Expense A', 'Expense B', 'Expense C'])('keeps the accepted copies of a bulk duplicate in a new self DM when the server rejects %s', async (failingMerchant) => {
        // Given a user without a self DM on the server, so the server creates it with the ID of the app, and rejects one of the copies
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => Promise.resolve({jsonCode: data?.merchant === failingMerchant ? 404 : CONST.JSON_CODE.SUCCESS}));
        setForceOffline(true);
        bulkDuplicateTestExpenses(['Expense A', 'Expense B', 'Expense C']);
        await waitForQueue();
        const reportID = (await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)) ?? '';

        // When the queue drains
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then every copy is still there and only the rejected one has an error, because the other ones are on the server
        const expenses = (await getReportActions(reportID)).filter(isMoneyRequestAction);
        expect(expenses).toHaveLength(3);
        expect(expenses.filter((action) => !!action.errors)).toHaveLength(1);
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.reportID).toBe(reportID);
    });

    it('creates another self DM for an expense tracked after the first creation failed', async () => {
        // Given two expenses in an optimistic self DM, which the server rejects together with the self DM
        jest.spyOn(HttpUtils, 'xhr').mockResolvedValue({jsonCode: 404});
        setForceOffline(true);
        trackTestExpense('Expense A');
        await waitForQueue();
        const failedReportID = await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID);
        trackTestExpense('Expense B');
        await waitForQueue();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // When another expense is tracked
        setForceOffline(true);
        trackTestExpense('Expense C');
        await waitForQueue();

        // Then it is in a complete self DM, because the failure of the second expense only left a part of the first one
        const reportID = (await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)) ?? '';
        expect(reportID).not.toBe(failedReportID);
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`))?.reportID).toBe(reportID);
        expect((await getReportActions(reportID)).filter(isMoneyRequestAction)).toHaveLength(1);
    });

    it('shows only the reason of the server on a rejected expense', async () => {
        // Given two expenses in an optimistic self DM, and a server that rejects the second one with a reason
        const preexistingReportID = generateTestReportID();
        const failureMessage = 'The amount is too high';
        mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: false, failingMerchant: 'Expense B', failureMessage});
        setForceOffline(true);
        trackTestExpense('Expense A');
        await waitForQueue();
        trackTestExpense('Expense B');
        await waitForQueue();

        // When the queue drains
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then the generic error isn't added to the reason, although the app saved that error under the optimistic ID
        const errors = (await getReportActions(preexistingReportID)).filter(isMoneyRequestAction).flatMap((action): unknown[] => Object.values(action.errors ?? {}));
        expect(errors).toEqual([failureMessage]);
    });

    it.each([
        {title: 'after the answer was saved', shouldDropConnectionAfterFirstAnswer: false},
        {title: 'while the answer still waits for the queue', shouldDropConnectionAfterFirstAnswer: true},
    ])('creates every copy of a bulk duplicate that follows another duplicate, $title', async ({shouldDropConnectionAfterFirstAnswer}) => {
        // Given duplicates that were answered with an existing self DM the app didn't know about
        const preexistingReportID = generateTestReportID();
        const sentRequests = mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer});
        setForceOffline(true);
        bulkDuplicateTestExpenses(['Expense A']);
        await waitForQueue();
        bulkDuplicateTestExpenses(['Expense B']);
        await waitForQueue();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();
        expect(sentRequests).toHaveLength(shouldDropConnectionAfterFirstAnswer ? 1 : 2);

        // When many expenses are duplicated next
        const copies = Array.from({length: 17}, (_, index) => `Copy ${index}`);
        bulkDuplicateTestExpenses(copies);
        await waitForQueue();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();
        await waitForQueue();

        // Then the server accepts all of them, because none uses the self DM ID it never created
        expect(sentRequests).toHaveLength(copies.length + 2);
        expect(sentRequests.filter(({jsonCode}) => jsonCode !== CONST.JSON_CODE.SUCCESS)).toHaveLength(0);
        expect(await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)).toBe(preexistingReportID);

        // Then every copy is in the preexisting self DM without an error, and nothing waits for another answer
        const actions = await getReportActions(preexistingReportID);
        expect(actions.filter(isMoneyRequestAction)).toHaveLength(copies.length + 2);
        expect(actions.filter((action) => !!action.pendingAction || !!action.errors)).toHaveLength(0);
    });

    it('keeps the history of the preexisting self DM when an expense planned before the move is saved after it', async () => {
        // Given an expense that is planned to create an optimistic self DM, and then waits for a transition
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: false});
        const plan = planTrackExpense(buildTrackExpenseParams('Expense A', reportID));

        // Given the server answered meanwhile that the self DM exists, and that one has a message
        const comment: ReportAction = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, reportActionID: '401', childReportID: undefined};
        const preexistingReport: Report = {...createRandomReport(2, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID: preexistingReportID, lastMessageText: 'Old message', pendingFields: undefined};
        await setReportData({
            reports: [{...createRandomReport(1, CONST.REPORT.CHAT_TYPE.SELF_DM), reportID, parentReportID: undefined, parentReportActionID: undefined}, preexistingReport],
            reportActions: {[preexistingReportID]: [comment]},
        });
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT>([{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}}]);
        await flushQueue();
        await waitForBatchedUpdates();
        setForceOffline(true);

        // When the expense is saved
        if (!plan) {
            throw new Error('The expense could not be planned');
        }
        commitTrackExpense(plan);
        await waitForQueue();

        // Then it is added to the preexisting self DM, which keeps its own message and isn't shown as being created
        const actions = await getReportActions(preexistingReportID);
        expect(actions.some((action) => action.reportActionID === comment.reportActionID)).toBe(true);
        expect(actions.filter(isMoneyRequestAction)).toHaveLength(1);
        expect(actions.filter(isCreatedAction)).toHaveLength(0);
        const report = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        expect(report?.pendingFields?.createChat).toBeUndefined();
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${preexistingReportID}`))?.isOptimisticReport).not.toBe(true);

        // Then the chat keeps its own details, because the ones of a new chat are blank and a rejected expense can't restore them
        expect(report?.lastMessageText).toBe(preexistingReport.lastMessageText);
        expect(report?.lastActorAccountID).toBe(preexistingReport.lastActorAccountID);

        // When the server accepts it
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then nothing is left pending, and the created message that was left out doesn't come back as an empty one
        const savedActions = await getReportActions(preexistingReportID);
        expect(savedActions.filter((action) => isMoneyRequestAction(action) && !!action.pendingAction)).toHaveLength(0);
        expect(savedActions.filter((action) => !action.actionName)).toHaveLength(0);
    });

    it('shows the error of a failed expense in the preexisting self DM', async () => {
        // Given a server that rejects the expense tracked after its first answer
        const preexistingReportID = generateTestReportID();
        mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: true, failingMerchant: 'Expense C'});

        // When the queue drains
        await trackAcrossConnectionDrop();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then the error is shown where the expense now is, because the user can't open the removed optimistic chat to dismiss it
        const failedActions = (await getReportActions(preexistingReportID)).filter((action) => !!action.errors);
        expect(failedActions).toHaveLength(1);
        expect(failedActions.filter(isMoneyRequestAction)).toHaveLength(1);
    });

    it('moves the comments of a replaced chat and the threads under them', async () => {
        // Given an optimistic chat with a comment that is still pending and has a thread
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const threadReportID = generateTestReportID();
        const createdAction: ReportAction = {...createRandomReportAction(2), actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, reportActionID: '100', childReportID: undefined};
        const comment: ReportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            reportActionID: '101',
            childReportID: threadReportID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            errors: undefined,
        };
        const chatReport: Report = {...createRandomReport(1, undefined), reportID, parentReportID: undefined, parentReportActionID: undefined};
        await setReportData({
            reports: [chatReport, {...createRandomReport(2, undefined), reportID: threadReportID, parentReportID: reportID, chatReportID: reportID}],
            reportActions: {[reportID]: [createdAction, comment]},
        });

        // When the answers of the queued requests reach Onyx, and one of them says that the chat already exists
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[createdAction.reportActionID]: {pendingAction: null}}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[comment.reportActionID]: {pendingAction: null}}},
            // The answer for a message that is no longer stored would otherwise add an empty one
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {removedActionID: {pendingAction: null}}},
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then only the comment moved, no longer pending, because the preexisting chat has its own created message
        const actions = await getReportActions(preexistingReportID);
        expect(actions.map((action) => action.reportActionID)).toEqual([comment.reportActionID]);
        expect(actions.at(0)?.pendingAction).toBeUndefined();

        // Then the thread belongs to the preexisting chat, so going back from it doesn't open the removed one
        const thread = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`);
        expect(thread).toEqual(expect.objectContaining({parentReportID: preexistingReportID, chatReportID: preexistingReportID}));
    });

    it('does not make the messages of the preexisting chat look loaded when there is nothing to move', async () => {
        // Given an optimistic chat that only has its created message
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const createdAction: ReportAction = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, reportActionID: '501', childReportID: undefined};
        await setReportData({
            reports: [{...createRandomReport(1, undefined), reportID, parentReportID: undefined, parentReportActionID: undefined}],
            reportActions: {[reportID]: [createdAction]},
        });

        // When the server answers that the chat already exists
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[createdAction.reportActionID]: {pendingAction: null}}},
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
                value: {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false},
            },
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then no empty list is saved, because the report screen treats any list as loaded messages
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${preexistingReportID}`)).toBeUndefined();
        // Only the optimistic chat was loaded, so the preexisting one still has to show that its messages are loading
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${preexistingReportID}`)).toBeUndefined();
    });

    it('points a replaced thread to the preexisting chat when its chat is replaced too', async () => {
        // Given an optimistic chat and an optimistic thread under one of its comments
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const threadReportID = generateTestReportID();
        const preexistingThreadReportID = generateTestReportID();
        const comment: ReportAction = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, reportActionID: '201', childReportID: threadReportID};
        const reply: ReportAction = {...createRandomReportAction(2), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, reportActionID: '202', childReportID: undefined};
        await setReportData({
            reports: [
                {...createRandomReport(1, undefined), reportID, parentReportID: undefined, parentReportActionID: undefined},
                {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    reportID: threadReportID,
                    parentReportID: reportID,
                    chatReportID: reportID,
                    parentReportActionID: comment.reportActionID,
                },
            ],
            reportActions: {[reportID]: [comment], [threadReportID]: [reply]},
        });

        // When both are replaced by the same batch of answers
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT>([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, value: {preexistingReportID: preexistingThreadReportID}},
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the comment, its thread and the reply link to each other by the preexisting IDs only
        const [movedComment] = await getReportActions(preexistingReportID);
        expect(movedComment).toEqual(expect.objectContaining({reportActionID: comment.reportActionID, childReportID: preexistingThreadReportID}));
        expect((await getReportActions(preexistingThreadReportID)).map((action) => action.reportActionID)).toEqual([reply.reportActionID]);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingThreadReportID}`)).toEqual(
            expect.objectContaining({parentReportID: preexistingReportID, chatReportID: preexistingReportID}),
        );
        expect(await getReportActions(reportID)).toHaveLength(0);
        expect(await getReportActions(threadReportID)).toHaveLength(0);
    });

    it('does not move the preview of an expense report that the server replaced too', async () => {
        // Given an optimistic chat with the preview of an optimistic expense report
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const expenseReportID = generateTestReportID();
        const preexistingExpenseReportID = generateTestReportID();
        const preview: ReportAction = {
            ...createRandomReportAction(1),
            actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            reportActionID: '301',
            childReportID: expenseReportID,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        };
        await setReportData({
            reports: [
                {...createRandomReport(1, undefined), reportID, iouReportID: expenseReportID, parentReportID: undefined, parentReportActionID: undefined},
                {
                    ...createRandomReport(2, undefined),
                    type: CONST.REPORT.TYPE.IOU,
                    reportID: expenseReportID,
                    chatReportID: reportID,
                    parentReportID: reportID,
                    parentReportActionID: preview.reportActionID,
                },
            ],
            reportActions: {[reportID]: [preview]},
        });
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {isOptimisticReport: true});

        // When the server answers that both the chat and the expense report already exist
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>([
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`, value: {preexistingReportID: preexistingExpenseReportID}},
            {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[preview.reportActionID]: {pendingAction: null}}},
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then the preview is gone, because the preexisting chat already shows the preexisting expense report
        expect(await getReportActions(preexistingReportID)).toHaveLength(0);
        expect(await getReportActions(reportID)).toHaveLength(0);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${expenseReportID}`)).toBeUndefined();

        // Then the chat points to the preexisting expense report, so the next expense is added to it instead of a new one
        expect((await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`))?.iouReportID).toBe(preexistingExpenseReportID);

        // Then nothing says that the replaced chat is still being created
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`)).toBeUndefined();
    });

    it('removes a replaced thread that the user deleted', async () => {
        // Given an optimistic thread whose expense was deleted, which clears its ID first and removes the rest after the answer
        const threadReportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const key = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}` as const;
        await setReportData({reports: [{...createRandomReport(1, undefined), reportID: threadReportID}], reportActions: {}});
        await Onyx.merge(key, {reportID: null, statusNum: CONST.REPORT.STATUS_NUM.CLOSED});

        // When the server answers the creation with a preexisting thread, and then confirms the deletion
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT>([
            {onyxMethod: Onyx.METHOD.MERGE, key, value: {preexistingReportID}},
            {onyxMethod: Onyx.METHOD.SET, key, value: null},
        ]);
        await flushQueue();
        await waitForBatchedUpdates();

        // Then nothing is left of it, because a report without an ID is never replaced and would stay forever
        expect(await getOnyxValue(key)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`)).toBeUndefined();
    });

    it('keeps the messages of a replaced thread when the server rejects its deletion', async () => {
        // Given an optimistic thread with a comment
        const threadReportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}` as const;
        const actionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${threadReportID}` as const;
        const thread: Report = {...createRandomReport(1, undefined), reportID: threadReportID, parentReportID: '411', parentReportActionID: '412'};
        const comment: ReportAction = {...createRandomReportAction(1), reportActionID: '413', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT};
        await setReportData({reports: [thread], reportActions: {[threadReportID]: [comment]}});

        // Given a server that already has that thread, and rejects the deletion of its expense
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command) =>
            Promise.resolve(
                command === WRITE_COMMANDS.OPEN_REPORT
                    ? {jsonCode: CONST.JSON_CODE.SUCCESS, onyxData: [{onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {preexistingReportID}}]}
                    : {jsonCode: 404},
            ),
        );

        // When the user opens the thread and deletes the expense before the queue drains
        setForceOffline(true);
        write(WRITE_COMMANDS.OPEN_REPORT, createMock<OpenReportParams>({reportID: threadReportID}), {});
        write(
            WRITE_COMMANDS.DELETE_MONEY_REQUEST,
            {transactionID: '414', reportActionID: '412'},
            {
                optimisticData: [
                    {onyxMethod: Onyx.METHOD.MERGE, key: reportKey, value: {reportID: null}},
                    {onyxMethod: Onyx.METHOD.SET, key: actionsKey, value: null},
                ],
                failureData: [
                    {onyxMethod: Onyx.METHOD.SET, key: reportKey, value: thread},
                    {onyxMethod: Onyx.METHOD.SET, key: actionsKey, value: {[comment.reportActionID]: comment}},
                ],
            },
        );
        await waitForQueue();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then the restored thread still shows its comment, because the thread wasn't replaced
        expect((await getOnyxValue(reportKey))?.reportID).toBe(threadReportID);
        expect((await getReportActions(threadReportID)).map(({reportActionID}) => reportActionID)).toEqual([comment.reportActionID]);
        expect(await getReportActions(preexistingReportID)).toHaveLength(0);
    });

    it('does not bring back a replaced thread that was deleted together with its report', async () => {
        // Given an optimistic thread in the expense report of another member
        const expenseReportID = generateTestReportID();
        const threadReportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const expenseReport: Report = {...createRandomReport(1, undefined), reportID: expenseReportID, type: CONST.REPORT.TYPE.EXPENSE, ownerAccountID: ACCOUNT_ID + 1};
        const iouAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            reportActionID: '401',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            childReportID: threadReportID,
            created: '2026-01-01 00:00:00.000',
            message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Expense', text: 'Expense'}],
            originalMessage: {amount: 100, currency: CONST.CURRENCY.USD, IOUTransactionID: '402', type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
        };
        await setReportData({
            reports: [expenseReport, {...createRandomReport(2, undefined), reportID: threadReportID, parentReportID: expenseReportID, parentReportActionID: iouAction.reportActionID}],
            reportActions: {
                [expenseReportID]: [iouAction],
                [threadReportID]: [{...createRandomReportAction(1), reportActionID: '403', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}],
            },
        });

        // Given a server that already has that thread, and removes it together with the report
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command) => {
            const onyxData: AnyOnyxUpdate[] =
                command === WRITE_COMMANDS.OPEN_REPORT
                    ? [
                          {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`, value: {preexistingReportID}},
                          {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, value: {reportID: preexistingReportID}},
                      ]
                    : [{onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`, value: null}];
            return Promise.resolve({jsonCode: CONST.JSON_CODE.SUCCESS, onyxData});
        });

        // When an admin opens the thread and deletes the report before the queue drains
        setForceOffline(true);
        write(WRITE_COMMANDS.OPEN_REPORT, createMock<OpenReportParams>({reportID: threadReportID}), {});
        deleteAppReport({
            report: expenseReport,
            reportActions: {[iouAction.reportActionID]: iouAction},
            parentReportAction: undefined,
            selfDMReport: undefined,
            currentUserEmailParam: EMAIL,
            currentUserAccountIDParam: ACCOUNT_ID,
            reportTransactions: {},
            allTransactionViolations: {},
            bankAccountList: {},
            delegateAccountID: undefined,
            isChatReportArchived: false,
        });
        await waitForQueue();
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then both threads are gone, because the admin lost access to them with the report
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${threadReportID}`)).toBeUndefined();
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`)).toBeUndefined();
        expect(await getReportActions(preexistingReportID)).toHaveLength(0);
    });

    it('leaves the preexisting report as it was when the server rejects a deletion confirmed after the move', async () => {
        // Given an optimistic expense report that was replaced while the user was confirming its deletion
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const optimisticReport: Report = {
            ...createRandomReport(1, undefined),
            reportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            reportName: 'Optimistic',
            pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        };
        const preexistingReport: Report = {...optimisticReport, reportID: preexistingReportID, reportName: 'Preexisting', pendingFields: {}};
        const comment: ReportAction = {...createRandomReportAction(1), reportActionID: '404', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, pendingAction: undefined};
        await setReportData({reports: [preexistingReport], reportActions: {[preexistingReportID]: [comment]}});
        registerMovedReportID(reportID, preexistingReportID);
        const reportBeforeDeletion = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);
        const actionsBeforeDeletion = await getReportActions(preexistingReportID);

        // When the confirmation deletes the copy it was opened with, and the server rejects it
        const deletedReportIDs: unknown[] = [];
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => {
            deletedReportIDs.push(data?.reportID);
            return Promise.resolve({jsonCode: 402});
        });
        deleteAppReport({
            report: optimisticReport,
            reportActions: {[comment.reportActionID]: {...comment, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
            parentReportAction: undefined,
            selfDMReport: undefined,
            currentUserEmailParam: EMAIL,
            currentUserAccountIDParam: ACCOUNT_ID,
            reportTransactions: {},
            allTransactionViolations: {},
            bankAccountList: {},
            delegateAccountID: undefined,
            isChatReportArchived: false,
        });
        await waitForQueue();

        // Then nothing is left of the deletion or of the older copy, because both would hide the report or show it as not sent yet
        expect(deletedReportIDs).toEqual([preexistingReportID]);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`)).toEqual(reportBeforeDeletion);
        expect(await getReportActions(preexistingReportID)).toEqual(actionsBeforeDeletion);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
    });

    it('leaves the preexisting chat as it was when the server refuses to let the user leave it', async () => {
        // Given an optimistic group chat that was replaced while its details page was open
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        const optimisticReport: Report = {
            ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.GROUP),
            reportID,
            reportName: 'Optimistic',
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
            participants: {[ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}},
            pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        };
        await setReportData({reports: [{...optimisticReport, reportID: preexistingReportID, reportName: 'Preexisting', pendingFields: {}}], reportActions: {}});
        registerMovedReportID(reportID, preexistingReportID);
        const reportBeforeLeaving = await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`);

        // When the user leaves from that page, and the server rejects it
        const leftReportIDs: unknown[] = [];
        jest.spyOn(HttpUtils, 'xhr').mockImplementation((command, data) => {
            leftReportIDs.push(data?.reportID);
            return Promise.resolve({jsonCode: 402});
        });
        leaveGroupChat(optimisticReport, false, ACCOUNT_ID, undefined, undefined, true, true, {}, generateTestReportID());
        await waitForQueue();

        // Then the chat is open again with its own name, and isn't shown as not sent yet like the older copy was
        expect(leftReportIDs).toEqual([preexistingReportID]);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${preexistingReportID}`)).toEqual(reportBeforeLeaving);
        expect(await getOnyxValue(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`)).toBeUndefined();
    });

    it('queues one read and one open request for a chat that the server already answered', async () => {
        // Given an optimistic chat the server answered with a preexisting one, and no connection
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        registerPreexistingReportID(reportID, preexistingReportID);
        setForceOffline(true);

        // When a screen that still has the optimistic ID reads and opens the chat twice
        for (let i = 0; i < 2; i++) {
            readNewestAction(reportID, true);
            openReport({
                reportID,
                introSelected: undefined,
                conciergeChat: undefined,
                hasCompletedGuidedSetupFlow: undefined,
                personalDetails: undefined,
                hasReportActions: true,
                currentUserAccountID: ACCOUNT_ID,
            });
            // eslint-disable-next-line no-await-in-loop -- the second round has to find the requests of the first one
            await waitForBatchedUpdates();
        }

        // Then the second request replaces the first one, although the queued one has the preexisting ID
        const requests = PersistedRequests.getAll().map(({command, data}) => ({command, reportID: data?.reportID}));
        expect(requests).toHaveLength(2);
        expect(requests).toEqual(
            expect.arrayContaining([
                {command: WRITE_COMMANDS.READ_NEWEST_ACTION, reportID: preexistingReportID},
                {command: WRITE_COMMANDS.OPEN_REPORT, reportID: preexistingReportID},
            ]),
        );
    });

    it('sends and saves a write built before the move to the preexisting report', async () => {
        // Given an optimistic chat whose data moved to the preexisting chat
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {...createRandomReport(1, undefined), reportID, parentReportID: undefined, parentReportActionID: undefined});
        await queueOnyxUpdates<typeof ONYXKEYS.COLLECTION.REPORT>([{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: {preexistingReportID}}]);
        await flushQueue();
        await waitForBatchedUpdates();
        setForceOffline(true);

        // When a comment that a screen built with the optimistic ID is sent after a transition
        const {reportAction} = buildOptimisticAddCommentReportAction({text: 'Hello', actorAccountID: ACCOUNT_ID, reportID, delegateAccountIDParam: undefined});
        write(WRITE_COMMANDS.ADD_COMMENT, createMock<AddCommentOrAttachmentParams>({reportID, reportActionID: reportAction.reportActionID}), {
            optimisticData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[reportAction.reportActionID]: reportAction}}],
            failureData: [{onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: null}],
        });
        await waitForBatchedUpdates();

        // Then it uses the preexisting chat everywhere, so the removed chat doesn't come back
        const request = PersistedRequests.getAll().find(({command}) => command === WRITE_COMMANDS.ADD_COMMENT);
        expect(request?.data?.reportID).toBe(preexistingReportID);
        expect((await getReportActions(preexistingReportID)).map((action) => action.reportActionID)).toEqual([reportAction.reportActionID]);
        expect(await getReportActions(reportID)).toHaveLength(0);

        // Then a failure that removes the optimistic chat can't remove the preexisting one
        expect(request?.failureData?.map((update) => String(update.key))).toEqual([`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]);
    });

    it('saves the messages of a page under the same report ID that the request is sent with', async () => {
        // Given an optimistic chat the server already answered with the preexisting one
        const reportID = generateTestReportID();
        const preexistingReportID = generateTestReportID();
        registerPreexistingReportID(reportID, preexistingReportID);
        setForceOffline(true);

        // When a screen that still has the optimistic ID opens the chat
        paginate(CONST.API_REQUEST_TYPE.WRITE, WRITE_COMMANDS.OPEN_REPORT, createMock<OpenReportParams>({reportID}), {}, {resourceID: reportID});
        await waitForBatchedUpdates();

        // Then both IDs match, because the page is looked up in the answer by the resource ID
        const request = PersistedRequests.getAll().find(({command}) => command === WRITE_COMMANDS.OPEN_REPORT);
        expect(request).toEqual(expect.objectContaining({data: expect.objectContaining({reportID: preexistingReportID}), resourceID: preexistingReportID}));
    });

    it('saves the messages of a page under the preexisting report when the page was requested before the answer', async () => {
        // Given an optimistic self DM that is opened while the expense that creates it is still queued
        const preexistingReportID = generateTestReportID();
        mockServer(preexistingReportID, {shouldDropConnectionAfterFirstAnswer: true});
        setForceOffline(true);
        trackTestExpense('Expense A');
        await waitForQueue();
        const reportID = (await getOnyxValue(ONYXKEYS.SELF_DM_REPORT_ID)) ?? '';
        paginate(CONST.API_REQUEST_TYPE.WRITE, WRITE_COMMANDS.OPEN_REPORT, createMock<OpenReportParams>({reportID}), {}, {resourceID: reportID});
        await waitForQueue();

        // When the server answers the expense with the preexisting self DM
        setForceOffline(false);
        SequentialQueue.flush();
        await waitForQueue();

        // Then both IDs of the queued request change, because the page is looked up in the answer by the resource ID
        const request = PersistedRequests.getAll().find(({command}) => command === WRITE_COMMANDS.OPEN_REPORT);
        expect(request).toEqual(expect.objectContaining({data: expect.objectContaining({reportID: preexistingReportID}), resourceID: preexistingReportID}));
    });
});
