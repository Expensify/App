/**
 * Measures the four report attributes parts on accounts shaped like a workspace admin's: workspace chats full of
 * expense reports, plus DMs. Attention and emptiness are computed for every report, names and statuses only for the
 * reports a screen shows.
 */
import {getReportAttention, resetReportAttentionCache} from '@libs/ReportAttributes/ReportAttentionCache';
import {getReportEmptiness, resetReportEmptinessCache} from '@libs/ReportAttributes/ReportEmptinessCache';
import {getReportNames, resetReportNamesCache} from '@libs/ReportAttributes/ReportNamesCache';
import {getReportStatuses, resetReportStatusCache} from '@libs/ReportAttributes/ReportStatusCache';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, Policy, Report, ReportAction, Transaction} from '@src/types/onyx';

import type {OnyxMultiSetInput, OnyxStateView} from 'react-native-onyx';

import {measureFunction} from 'reassure';

const ADMIN_ACCOUNT_ID = 1;
const ADMIN_EMAIL = 'admin@test.com';
const WORKSPACE_COUNT = 10;
const COMMENTS_PER_WORKSPACE_CHAT = 50;
const COMMENTS_PER_DM = 20;
const PERSONAL_DETAILS_COUNT = 1000;
const EXPENSE_REPORT_ERROR_EVERY = 100;
/** About as many rows as the LHN or a report list shows at once */
const VISIBLE_REPORT_COUNT = 30;

type AccountData = OnyxMultiSetInput;

const created = (index: number) => `2026-11-${String((index % 28) + 1).padStart(2, '0')} 10:00:${String(index % 60).padStart(2, '0')}.000`;

const comment = (reportActionID: string, actorAccountID: number, index: number): ReportAction => ({
    reportActionID,
    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    actorAccountID,
    created: created(index),
    message: [{type: 'COMMENT', html: `comment ${index}`, text: `comment ${index}`}],
});

/** About 90% of the reports are expense reports spread over 10 workspace chats, the rest are DMs. */
function buildAccount(reportCount: number): {data: AccountData; firstDMReportID: string} {
    const data: AccountData = {
        [ONYXKEYS.SESSION]: {accountID: ADMIN_ACCOUNT_ID, email: ADMIN_EMAIL},
        [ONYXKEYS.NVP_PREFERRED_LOCALE]: CONST.LOCALES.EN,
    };
    const expenseReportsPerWorkspace = Math.floor((reportCount * 0.9) / WORKSPACE_COUNT);
    const dmCount = reportCount - WORKSPACE_COUNT * (expenseReportsPerWorkspace + 1);

    for (let workspace = 1; workspace <= WORKSPACE_COUNT; workspace++) {
        const policyID = `policy${workspace}`;
        const employeeAccountID = 1000 + workspace;
        const chatReportID = String(workspace * 1_000_000);
        data[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`] = {
            id: policyID,
            name: `Workspace ${workspace}`,
            type: CONST.POLICY.TYPE.CORPORATE,
            role: CONST.POLICY.ROLE.ADMIN,
            owner: ADMIN_EMAIL,
            outputCurrency: CONST.CURRENCY.USD,
            isPolicyExpenseChatEnabled: true,
        } as Policy;
        data[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`] = {
            reportID: chatReportID,
            type: CONST.REPORT.TYPE.CHAT,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
            policyID,
            ownerAccountID: employeeAccountID,
            participants: {[ADMIN_ACCOUNT_ID]: {notificationPreference: 'always'}, [employeeAccountID]: {notificationPreference: 'always'}},
            lastMessageText: 'comment',
            lastVisibleActionCreated: created(COMMENTS_PER_WORKSPACE_CHAT),
        } satisfies Report;

        const chatActions: Record<string, ReportAction> = {};
        for (let index = 1; index <= expenseReportsPerWorkspace; index++) {
            const reportID = String(workspace * 1_000_000 + index);
            const previewActionID = `${reportID}9`;
            data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
                reportID,
                type: CONST.REPORT.TYPE.EXPENSE,
                chatReportID,
                parentReportID: chatReportID,
                parentReportActionID: previewActionID,
                policyID,
                ownerAccountID: employeeAccountID,
                managerID: ADMIN_ACCOUNT_ID,
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                total: -1000,
                currency: CONST.CURRENCY.USD,
                reportName: `Expense Report ${reportID}`,
                lastMessageText: 'comment',
                errorFields: index % EXPENSE_REPORT_ERROR_EVERY === 0 ? {generic: {[reportID]: 'Generic error'}} : undefined,
            } satisfies Report;
            data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = {[`${reportID}1`]: comment(`${reportID}1`, employeeAccountID, index)};
            data[`${ONYXKEYS.COLLECTION.TRANSACTION}${reportID}1`] = {
                transactionID: `${reportID}1`,
                reportID,
                amount: -1000,
                currency: CONST.CURRENCY.USD,
                created: created(index),
                merchant: 'Merchant',
                comment: {},
            } satisfies Partial<Transaction>;
            chatActions[previewActionID] = {
                reportActionID: previewActionID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                actorAccountID: employeeAccountID,
                created: created(index),
                childReportID: reportID,
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- getOriginalMessage reads a preview's linkedReportID from here
                originalMessage: {linkedReportID: reportID},
                message: [{type: 'COMMENT', html: 'preview', text: 'preview'}],
            };
        }
        for (let index = 1; index <= COMMENTS_PER_WORKSPACE_CHAT; index++) {
            chatActions[`${chatReportID}${index}`] = comment(`${chatReportID}${index}`, employeeAccountID, index);
        }
        data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`] = chatActions;
    }

    const firstDMReportID = String(90_000_000);
    for (let dm = 0; dm < dmCount; dm++) {
        const reportID = String(90_000_000 + dm);
        const otherAccountID = 2 + (dm % PERSONAL_DETAILS_COUNT);
        data[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {
            reportID,
            type: CONST.REPORT.TYPE.CHAT,
            participants: {[ADMIN_ACCOUNT_ID]: {notificationPreference: 'always'}, [otherAccountID]: {notificationPreference: 'always'}},
            lastMessageText: 'comment',
            lastVisibleActionCreated: created(COMMENTS_PER_DM),
        } satisfies Report;
        const actions: Record<string, ReportAction> = {};
        for (let index = 1; index <= COMMENTS_PER_DM; index++) {
            actions[`${reportID}${index}`] = comment(`${reportID}${index}`, index % 2 ? ADMIN_ACCOUNT_ID : otherAccountID, index);
        }
        data[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = actions;
    }

    const personalDetailsList: Record<string, PersonalDetails> = {};
    for (let accountID = 1; accountID <= PERSONAL_DETAILS_COUNT + 1; accountID++) {
        personalDetailsList[accountID] = {accountID, login: `user${accountID}@test.com`, displayName: `User ${accountID}`};
    }
    data[ONYXKEYS.PERSONAL_DETAILS_LIST] = personalDetailsList;

    return {data, firstDMReportID};
}

const COLLECTION_KEYS = [ONYXKEYS.COLLECTION.REPORT, ONYXKEYS.COLLECTION.REPORT_ACTIONS, ONYXKEYS.COLLECTION.POLICY, ONYXKEYS.COLLECTION.TRANSACTION] as const;

/** The state the parts read: each collection key holds its whole collection, the way Onyx hands it to useOnyxState */
function buildState(data: AccountData): Record<string, unknown> {
    const state: Record<string, unknown> = {[ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING]: false};
    const collections: Record<string, Record<string, unknown>> = Object.fromEntries(COLLECTION_KEYS.map((collectionKey) => [collectionKey, {}]));
    for (const [key, value] of Object.entries(data)) {
        const collectionKey = COLLECTION_KEYS.find((prefix) => key.startsWith(prefix));
        if (collectionKey) {
            collections[collectionKey][key] = value;
        } else {
            state[key] = value;
        }
    }
    return {...state, ...collections};
}

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- a plain object is enough for the parts, which only read keys
const toStateView = (state: Record<string, unknown>) => state as unknown as OnyxStateView;

/** The reports a screen shows: the first workspace chat, its first expense reports and the first DMs */
function getVisibleReportIDs(state: Record<string, unknown>, firstDMReportID: string): string[] {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- buildState puts the reports collection under its key
    const reportIDs = Object.keys(state[ONYXKEYS.COLLECTION.REPORT] as Record<string, Report>).map((reportKey) => reportKey.slice(ONYXKEYS.COLLECTION.REPORT.length));
    const firstWorkspaceReportIDs = reportIDs.filter((reportID) => Number(reportID) < 2_000_000).slice(0, VISIBLE_REPORT_COUNT / 2);
    const firstDMReportIDs = reportIDs.filter((reportID) => Number(reportID) >= Number(firstDMReportID)).slice(0, VISIBLE_REPORT_COUNT / 2);
    return [...firstWorkspaceReportIDs, ...firstDMReportIDs];
}

function resetAllParts() {
    resetReportNamesCache();
    resetReportEmptinessCache();
    resetReportAttentionCache();
    resetReportStatusCache();
}

/** Reads the names and statuses of the given reports, the way the rows on screen do */
function readVisibleNamesAndStatuses(state: OnyxStateView, reportIDs: string[]) {
    const reportNames = getReportNames(state);
    const statuses = getReportStatuses(state);
    for (const reportID of reportIDs) {
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading a name or a status is what computes it
        reportNames[reportID]?.reportName;
        // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- same as above
        statuses[reportID]?.brickRoadStatus;
    }
}

const REPORT_COUNTS = [1000, 5000, 10000, 20000];

describe('report attributes parts, computed from scratch', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
    afterEach(resetAllParts);

    for (const reportCount of REPORT_COUNTS) {
        test(`[attention + emptiness] every report on an account with ${reportCount / 1000}k reports`, async () => {
            // Given an account with nothing computed yet
            const state = toStateView(buildState(buildAccount(reportCount).data));

            // When the attention and emptiness of every report are computed, like at startup
            await measureFunction(() => {
                resetReportAttentionCache();
                resetReportEmptinessCache();
                getReportAttention(state);
                getReportEmptiness(state);
            });
            // Then reassure measures the full compute of the two parts the LHN filters every report by
        });

        test(`[names] the visible reports on an account with ${reportCount / 1000}k reports`, async () => {
            // Given an account with nothing computed yet
            const {data, firstDMReportID} = buildAccount(reportCount);
            const stateValues = buildState(data);
            const state = toStateView(stateValues);
            const visibleReportIDs = getVisibleReportIDs(stateValues, firstDMReportID);

            // When the names of the reports on screen are read
            await measureFunction(() => {
                resetReportNamesCache();
                const reportNames = getReportNames(state);
                for (const reportID of visibleReportIDs) {
                    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading a name is what computes it
                    reportNames[reportID]?.reportName;
                }
            });
            // Then reassure measures only the names on screen, which should not depend on how many other reports exist
        });

        test(`[statuses] the visible reports on an account with ${reportCount / 1000}k reports`, async () => {
            // Given an account whose attention is computed, since every status is built on it
            const {data, firstDMReportID} = buildAccount(reportCount);
            const stateValues = buildState(data);
            const state = toStateView(stateValues);
            const visibleReportIDs = getVisibleReportIDs(stateValues, firstDMReportID);
            getReportAttention(state);

            // When the statuses of the reports on screen are read
            await measureFunction(() => {
                resetReportStatusCache();
                const statuses = getReportStatuses(state);
                for (const reportID of visibleReportIDs) {
                    // eslint-disable-next-line @typescript-eslint/no-unused-expressions -- reading a status is what computes it
                    statuses[reportID]?.brickRoadStatus;
                }
            });
            // Then reassure measures the statuses on screen with the red dots their children propagate
        });
    }
});

describe('report attributes parts when one DM changes', () => {
    beforeAll(() => IntlStore.load(CONST.LOCALES.EN));
    afterEach(resetAllParts);

    for (const reportCount of REPORT_COUNTS) {
        test(`[all parts] one changed DM on an account with ${reportCount / 1000}k reports`, async () => {
            // Given an account with every part computed and the visible names and statuses read
            const {data, firstDMReportID} = buildAccount(reportCount);
            const initialValues = buildState(data);
            const visibleReportIDs = getVisibleReportIDs(initialValues, firstDMReportID);
            const dmKey = `${ONYXKEYS.COLLECTION.REPORT}${firstDMReportID}`;
            // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- buildState puts the reports collection under its key
            const initialReports = initialValues[ONYXKEYS.COLLECTION.REPORT] as Record<string, Report>;
            let isInitialState = false;

            // When only that DM changes, like after a new comment, alternating between two states so every run diffs a change
            await measureFunction(() => {
                isInitialState = !isInitialState;
                const reports = isInitialState ? initialReports : {...initialReports, [dmKey]: {...initialReports[dmKey], lastMessageText: 'new comment'}};
                const state = toStateView({...initialValues, [ONYXKEYS.COLLECTION.REPORT]: reports});
                getReportAttention(state);
                getReportEmptiness(state);
                readVisibleNamesAndStatuses(state, visibleReportIDs);
            });
            // Then reassure measures one incremental update of every part, which should not depend on how many other reports exist
        });
    }
});
