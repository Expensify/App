/* eslint-disable @typescript-eslint/naming-convention */
import {act, renderHook} from '@testing-library/react-native';

import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import useReportIsArchived from '@hooks/useReportIsArchived';

import {getAddAgentRuleMessage, getDeleteAgentRuleMessage, getUpdateAgentRuleMessage} from '@libs/AgentRuleChangeLogUtils';
import DateUtils from '@libs/DateUtils';
import type {BillPayHistoryParticipantInfo} from '@libs/getBillPayHistoryText';
import {getBillPayHistoryParticipant} from '@libs/getBillPayHistoryText';
import {translate} from '@libs/Localize';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import Parser from '@libs/Parser';
import {
    getAddedCardFeedMessage,
    getAssignedCompanyCardMessage,
    getChangedApproverActionMessage,
    getCurrencyDefaultTaxUpdateMessage,
    getCustomTaxNameUpdateMessage,
    getDynamicExternalWorkflowRoutedMessage,
    getForeignCurrencyDefaultTaxUpdateMessage,
    getRemovedCardFeedMessage,
    getRenamedCardFeedMessage,
    getRequireCompanyCardsEnabledMessage,
    getRequiresCategoryMessage,
    getRequiresTagMessage,
    getPolicyWorkArrangementMessage,
    getAddedOfficeLocationMessage,
    getUpdatedOfficeLocationMessage,
    getDeletedOfficeLocationMessage,
    getUpdatedEmployeeOfficeLocationMessage,
    getUnassignedCompanyCardMessage,
    getUpdatedAutoHarvestingMessage,
    getUpdatedCardFeedLiabilityMessage,
    getUpdatedCardFeedStatementPeriodMessage,
    getWorkspaceCustomUnitRateUpdatedMessage,
    getApprovalLimitUpdateMessage,
    getOverLimitForwardsToUpdateMessage,
    getLastVisibleAction,
} from '@libs/ReportActionsUtils';
import {
    getLastActorDisplayName,
    getLastActorDisplayNameFromLastVisibleActions,
    getLastMessageTextForReport,
    getReportAlternateText,
    getSplitAndTrackTransactionIDs,
    getWelcomeMessage,
    resolveLastActionContext,
    shouldShowLastActorDisplayName,
} from '@libs/ReportAlternateTextUtils';
import {
    buildOptimisticIOUReportAction,
    formatReportLastMessageText,
    getMovedActionMessage,
    getMovedTransactionMessage,
    getReportPreviewMessage,
    parseMovedTransactionReportIDs,
} from '@libs/ReportUtils';
import {isScanning} from '@libs/TransactionUtils';

import initOnyxDerivedValues from '@userActions/OnyxDerived';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetails, PersonalDetailsList, Policy, Report, ReportAction, Transaction} from '@src/types/onyx';
import type {ReportNamesDerivedValue} from '@src/types/onyx/DerivedValues';

import Onyx from 'react-native-onyx';

import createRandomPolicy from '../utils/collections/policies';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import {convertToDisplayString, convertToDisplayStringWithoutCurrency, formatPhoneNumber, getCurrencyDecimalsLocal, localeCompare, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@libs/Navigation/helpers/isSearchTopmostFullScreenRoute', () => jest.fn());

const CURRENT_USER_LOGIN = 'test@example.com';
const CURRENT_USER_ACCOUNT_ID = 5;

const PERSONAL_DETAILS: PersonalDetailsList = {
    1: {accountID: 1, login: 'alice@test.com', displayName: 'Alice Aluminum', firstName: 'Alice'},
    2: {accountID: 2, login: 'bob@test.com', displayName: 'Bob Boron', firstName: 'Bob'},
    [CURRENT_USER_ACCOUNT_ID]: {accountID: CURRENT_USER_ACCOUNT_ID, login: CURRENT_USER_LOGIN, displayName: 'Current User'},
};

const policyID = 'ABC123';

const POLICY: Policy = {
    id: policyID,
    name: 'Hero Policy',
    role: 'user',
    type: CONST.POLICY.TYPE.TEAM,
    owner: 'reedrichards@expensify.com',
    outputCurrency: '',
    approvalMode: CONST.POLICY.APPROVAL_MODE.OPTIONAL,
};

function makeReport(overrides: Partial<Report> = {}): Report {
    return {
        reportID: '100',
        type: CONST.REPORT.TYPE.CHAT,
        reportName: '#test-room',
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
        policyID: '6',
        lastVisibleActionCreated: '2024-01-01 00:00:00.000',
        participants: {
            1: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
            [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
        },
        ...overrides,
    };
}

function makeAction(actionName: ReportAction['actionName'], overrides: Partial<ReportAction> = {}): ReportAction {
    return {
        reportActionID: '1',
        actionName,
        created: '2024-01-01 00:00:00.000',
        actorAccountID: 1,
        person: [{type: 'TEXT', style: 'strong', text: 'Alice Aluminum'}],
        message: [{type: 'COMMENT', html: '<em>Fixture message html</em>', text: 'Fixture message text', isDeletedParentAction: false, deleted: ''}],
        ...overrides,
    } as ReportAction;
}

type AlternateTextCase = {
    report?: Report;
    lastAction?: ReportAction;
    lastMessageTextFromReport?: string;
    isReportArchived?: boolean;
    personalDetails?: PersonalDetailsList;
    policy?: Policy;
    reportAttributesDerived?: ReportNamesDerivedValue;
    billProcessorAccountID?: number;
    billParticipant?: BillPayHistoryParticipantInfo;
    lastOriginalAction?: ReportAction;
};

function getAlternateText({
    report = makeReport(),
    lastAction,
    lastMessageTextFromReport = 'Fixture last message',
    isReportArchived = false,
    personalDetails = PERSONAL_DETAILS,
    policy,
    reportAttributesDerived,
    billProcessorAccountID,
    billParticipant,
    lastOriginalAction,
}: AlternateTextCase): string | undefined {
    return getReportAlternateText({
        billProcessorAccountID,
        billParticipant,
        lastOriginalAction,
        report,
        lastAction,
        lastActionReport: undefined,
        card: undefined,
        lastMessageTextFromReport,
        personalDetails,
        policy,
        invoiceReceiverPolicy: undefined,
        isReportArchived,
        isWaitingOnBankAccount: false,
        privateIsArchived: isReportArchived,
        conciergeReportID: '999',
        reportAttributesDerived,
        currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
        currentUserLogin: CURRENT_USER_LOGIN,
        translate: translateLocal,
        localeCompare,
        formatPhoneNumber,
        dateFnsLocale: undefined,
        convertToDisplayString,
        convertToDisplayStringWithoutCurrency,
        rules: undefined,
    });
}

describe('ReportAlternateTextUtils', () => {
    beforeAll(async () => {
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        });
        IntlStore.load(CONST.LOCALES.EN);
        initOnyxDerivedValues();
        await waitForBatchedUpdatesWithAct();
    });

    afterEach(async () => {
        await act(async () => {
            await Onyx.clear();
        });
    });

    describe('getLastActorDisplayName', () => {
        it('should return an empty string when lastActorDetails is null', () => {
            expect(getLastActorDisplayName(null, CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe('');
        });

        it('should return the Concierge display name for the Concierge account', () => {
            expect(getLastActorDisplayName({accountID: CONST.ACCOUNT_ID.CONCIERGE}, CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe(CONST.CONCIERGE_DISPLAY_NAME);
        });

        it('should return the "you" translation when the actor is the current user', () => {
            expect(getLastActorDisplayName(PERSONAL_DETAILS[CURRENT_USER_ACCOUNT_ID], CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe(translateLocal('common.you'));
        });

        it('should prefer firstName for other users', () => {
            expect(getLastActorDisplayName(PERSONAL_DETAILS[1], CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe('Alice');
        });

        it('should fall back to displayName when firstName is missing', () => {
            const details: Partial<PersonalDetails> = {accountID: 42, displayName: 'Mystery Person'};
            expect(getLastActorDisplayName(details, CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe('Mystery Person');
        });

        it('should resolve the you label and hidden fallback through the provided translate function', () => {
            const translateWithMarkers: LocalizedTranslate = (path, ...parameters) => {
                if (path === 'common.you') {
                    return 'YouMarker';
                }
                if (path === 'common.hidden') {
                    return 'HiddenMarker';
                }
                return translateLocal(path, ...parameters);
            };

            expect(getLastActorDisplayName(PERSONAL_DETAILS[CURRENT_USER_ACCOUNT_ID], CURRENT_USER_ACCOUNT_ID, translateWithMarkers, formatPhoneNumber)).toBe('YouMarker');
            expect(getLastActorDisplayName({accountID: 999}, CURRENT_USER_ACCOUNT_ID, translateWithMarkers, formatPhoneNumber)).toBe('HiddenMarker');
        });
    });

    describe('shouldShowLastActorDisplayName', () => {
        const lastActorDetails: Partial<PersonalDetails> = PERSONAL_DETAILS[1] ?? {};

        it('should return false when there is no last action and no report lastActionType', () => {
            expect(shouldShowLastActorDisplayName(makeReport(), lastActorDetails, undefined, CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe(false);
        });

        it('should return false for a self DM', () => {
            const report = makeReport({chatType: CONST.REPORT.CHAT_TYPE.SELF_DM});
            expect(
                shouldShowLastActorDisplayName(report, lastActorDetails, makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT), CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber),
            ).toBe(false);
        });

        it('should return false for a DM when the actor is another user', () => {
            const report = makeReport({
                chatType: undefined,
                participants: {
                    1: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                    [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                },
            });
            expect(
                shouldShowLastActorDisplayName(report, lastActorDetails, makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT), CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber),
            ).toBe(false);
        });

        it('should return false when the last action is an IOU action', () => {
            expect(
                shouldShowLastActorDisplayName(makeReport(), lastActorDetails, makeAction(CONST.REPORT.ACTIONS.TYPE.IOU), CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber),
            ).toBe(false);
        });

        it('should return true in a room when the actor is known', () => {
            expect(
                shouldShowLastActorDisplayName(makeReport(), lastActorDetails, makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT), CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber),
            ).toBe(true);
        });

        it('should return false when lastActorDetails is null', () => {
            expect(shouldShowLastActorDisplayName(makeReport(), null, makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT), CURRENT_USER_ACCOUNT_ID, translateLocal, formatPhoneNumber)).toBe(
                false,
            );
        });

        it('should return true in a group chat when the last actor is the current user', () => {
            expect(
                shouldShowLastActorDisplayName(
                    makeReport({chatType: CONST.REPORT.CHAT_TYPE.GROUP}),
                    PERSONAL_DETAILS[CURRENT_USER_ACCOUNT_ID],
                    makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT),
                    CURRENT_USER_ACCOUNT_ID,
                    translateLocal,
                    formatPhoneNumber,
                ),
            ).toBe(true);
        });

        it('should return true in a DM when the last actor is the current user', () => {
            expect(
                shouldShowLastActorDisplayName(
                    makeReport({
                        chatType: undefined,
                        participants: {
                            1: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                            [CURRENT_USER_ACCOUNT_ID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
                        },
                    }),
                    PERSONAL_DETAILS[CURRENT_USER_ACCOUNT_ID],
                    makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT),
                    CURRENT_USER_ACCOUNT_ID,
                    translateLocal,
                    formatPhoneNumber,
                ),
            ).toBe(true);
        });
    });

    describe('getLastActorDisplayNameFromLastVisibleActions', () => {
        it('should resolve the actor from personal details via the last action actorAccountID', () => {
            const result = getLastActorDisplayNameFromLastVisibleActions(
                makeReport(),
                null,
                CURRENT_USER_ACCOUNT_ID,
                PERSONAL_DETAILS,
                false,
                translateLocal,
                formatPhoneNumber,
                undefined,
                makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT),
            );
            expect(result).toBe('Alice');
        });

        it('should fall back to the action person text when personal details miss the actor', () => {
            const result = getLastActorDisplayNameFromLastVisibleActions(
                makeReport(),
                null,
                CURRENT_USER_ACCOUNT_ID,
                PERSONAL_DETAILS,
                false,
                translateLocal,
                formatPhoneNumber,
                undefined,
                makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {actorAccountID: 42, person: [{type: 'TEXT', style: 'strong', text: 'Mystery Person'}]}),
            );
            expect(result).toBe('Mystery Person');
        });

        it('should fall back to the action person text when the actor personal details have no name', () => {
            // Given an actor from another company, like the payer on an invoice, whose personal details have no name or login
            const personalDetails = {...PERSONAL_DETAILS, 42: {accountID: 42}};

            // When the LHN names the actor of the last action
            const result = getLastActorDisplayNameFromLastVisibleActions(
                makeReport(),
                null,
                CURRENT_USER_ACCOUNT_ID,
                personalDetails,
                false,
                translateLocal,
                formatPhoneNumber,
                undefined,
                makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                    actorAccountID: 42,
                    person: [{type: 'TEXT', style: 'strong', text: 'payer@company.com'}],
                }),
            );

            // Then it uses the name saved on the action instead of Hidden
            expect(result).toBe('payer@company.com');
        });

        it('should keep the personal details name over the action person text', () => {
            // Given an actor whose personal details have a name, and an action that saved an older name
            // When the LHN names the actor of the last action
            const result = getLastActorDisplayNameFromLastVisibleActions(
                makeReport(),
                null,
                CURRENT_USER_ACCOUNT_ID,
                PERSONAL_DETAILS,
                false,
                translateLocal,
                formatPhoneNumber,
                undefined,
                makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                    person: [{type: 'TEXT', style: 'strong', text: 'Old Name'}],
                }),
            );

            // Then it uses the current name from personal details
            expect(result).toBe('Alice');
        });

        it('should fall back to the passed lastActorDetails when there is no last action', () => {
            const result = getLastActorDisplayNameFromLastVisibleActions(
                makeReport(),
                PERSONAL_DETAILS[2] ?? null,
                CURRENT_USER_ACCOUNT_ID,
                PERSONAL_DETAILS,
                false,
                translateLocal,
                formatPhoneNumber,
            );
            expect(result).toBe('Bob');
        });

        // These cases don't pass lastAction, so the actor is resolved through getLastVisibleAction reading report actions from Onyx
        describe('with Onyx-backed last visible actions', () => {
            const SPIDER_MAN_DETAILS: Partial<PersonalDetails> = {
                accountID: 3,
                displayName: 'Spider-Man',
                login: 'spiderman@test.com',
            };
            const PERSONAL_DETAILS_WITH_SPIDER_MAN: PersonalDetailsList = {
                ...PERSONAL_DETAILS,
                3: {accountID: 3, login: 'spiderman@test.com', displayName: 'Spider-Man'},
            };

            function makeCommentAction(actorAccountID: number | undefined, overrides: Partial<ReportAction> = {}): ReportAction {
                return {
                    ...createRandomReportAction(actorAccountID ?? CONST.DEFAULT_NUMBER_ID),
                    reportActionID: 'action-1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    actorAccountID,
                    created: DateUtils.getDBTime(),
                    message: [
                        {
                            type: 'COMMENT',
                            text: 'Test message',
                            html: 'Test message',
                            isEdited: false,
                            isDeletedParentAction: false,
                            whisperedTo: [],
                        },
                    ],
                    shouldShow: true,
                    pendingAction: null,
                    ...overrides,
                } as ReportAction;
            }

            async function mergeReportWithAction(reportID: string, report: Report, reportAction: ReportAction) {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                    [reportAction.reportActionID]: reportAction,
                });
                await waitForBatchedUpdates();
            }

            it('should return display name from lastActorDetails when no last visible action exists', () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'test-report-1',
                };

                const result = getLastActorDisplayNameFromLastVisibleActions(
                    report,
                    SPIDER_MAN_DETAILS,
                    CURRENT_USER_ACCOUNT_ID,
                    PERSONAL_DETAILS,
                    undefined,
                    translateLocal,
                    formatPhoneNumber,
                );

                expect(result).toBe('Spider-Man');
            });

            it('should return display name from personalDetails when last visible action exists and actor is found in personalDetails', async () => {
                const reportID = 'test-report-2';
                const actorAccountID = 3;
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID,
                    lastActorAccountID: actorAccountID,
                };
                const lastActorDetails: Partial<PersonalDetails> = PERSONAL_DETAILS[1] ?? {};

                await mergeReportWithAction(reportID, report, makeCommentAction(actorAccountID));

                const result = getLastActorDisplayNameFromLastVisibleActions(
                    report,
                    lastActorDetails,
                    CURRENT_USER_ACCOUNT_ID,
                    PERSONAL_DETAILS_WITH_SPIDER_MAN,
                    undefined,
                    translateLocal,
                    formatPhoneNumber,
                );

                expect(result).toBe('Spider-Man');
            });

            it('should return display name from reportAction.person when actor is not found in personalDetails', async () => {
                const reportID = 'test-report-3';
                const actorAccountID = 999;
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID,
                    lastActorAccountID: actorAccountID,
                };
                const lastActorDetails: Partial<PersonalDetails> = PERSONAL_DETAILS[1] ?? {};

                await mergeReportWithAction(reportID, report, makeCommentAction(actorAccountID, {reportActionID: 'action-2', person: [{text: 'Unknown User', type: 'TEXT'}]}));

                const result = getLastActorDisplayNameFromLastVisibleActions(
                    report,
                    lastActorDetails,
                    CURRENT_USER_ACCOUNT_ID,
                    PERSONAL_DETAILS,
                    undefined,
                    translateLocal,
                    formatPhoneNumber,
                );

                expect(result).toBe('Unknown User');
            });

            it('should return "You" when the last actor is the current user', async () => {
                const reportID = 'test-report-4';
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID,
                    lastActorAccountID: CURRENT_USER_ACCOUNT_ID,
                };
                const lastActorDetails: Partial<PersonalDetails> = PERSONAL_DETAILS[1] ?? {};

                await mergeReportWithAction(reportID, report, makeCommentAction(CURRENT_USER_ACCOUNT_ID, {reportActionID: 'action-3'}));

                const result = getLastActorDisplayNameFromLastVisibleActions(
                    report,
                    lastActorDetails,
                    CURRENT_USER_ACCOUNT_ID,
                    PERSONAL_DETAILS,
                    undefined,
                    translateLocal,
                    formatPhoneNumber,
                );

                expect(result).toBe('You');
            });

            it('should fall back to lastActorDetails when last visible action exists but actor cannot be determined', async () => {
                const reportID = 'test-report-5';
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID,
                };
                const lastActorDetails: Partial<PersonalDetails> = {
                    ...SPIDER_MAN_DETAILS,
                    firstName: 'Spider',
                };

                // Empty person array so no actorDetails can be built from the action itself
                await mergeReportWithAction(reportID, report, makeCommentAction(undefined, {reportActionID: 'action-4', person: []}));

                const result = getLastActorDisplayNameFromLastVisibleActions(
                    report,
                    lastActorDetails,
                    CURRENT_USER_ACCOUNT_ID,
                    PERSONAL_DETAILS,
                    undefined,
                    translateLocal,
                    formatPhoneNumber,
                );

                // getLastActorDisplayName prefers firstName when available
                expect(result).toBe('Spider');
            });

            it('should use privateIsArchived string to determine archived status', () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'test-report-archived',
                };

                const result = getLastActorDisplayNameFromLastVisibleActions(report, SPIDER_MAN_DETAILS, CURRENT_USER_ACCOUNT_ID, PERSONAL_DETAILS, true, translateLocal, formatPhoneNumber);

                // Still resolves from lastActorDetails since there's no last visible action
                expect(result).toBe('Spider-Man');
            });
        });
    });

    describe('resolveLastActionContext', () => {
        const parentReportID = '9001';
        const transactionThreadReportID = '9002';
        const chatReportID = '9003';
        const makeCommentAction = (reportActionID: string, created: string): ReportAction => ({
            reportActionID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: 1,
            created,
            message: [{type: 'COMMENT', html: reportActionID, text: reportActionID}],
            person: [{type: 'TEXT', style: 'strong', text: 'User'}],
            shouldShow: true,
        });
        const parentComment = makeCommentAction('9100', '2024-01-01 10:00:00.000');
        const iouAction: ReportAction = {
            reportActionID: '9101',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: 1,
            childReportID: transactionThreadReportID,
            created: '2024-01-01 09:00:00.000',
            message: [{type: 'COMMENT', html: '$1.00', text: '$1.00'}],
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- the fixture must carry an IOU originalMessage so the module cache maps the report to its transaction thread
            originalMessage: {
                IOUTransactionID: 'txn9101',
                IOUReportID: parentReportID,
                amount: 100,
                currency: CONST.CURRENCY.USD,
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            },
            shouldShow: true,
        };
        const threadComment = makeCommentAction('9200', '2024-01-02 10:00:00.000');
        const expenseReport: Report = {
            ...createRandomReport(Number(parentReportID), undefined),
            reportID: parentReportID,
            type: CONST.REPORT.TYPE.EXPENSE,
            chatReportID,
        };

        beforeEach(async () => {
            // Seed a one-transaction expense report whose transaction thread has the newest comment
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`, expenseReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`, {...createRandomReport(Number(chatReportID), undefined), reportID: chatReportID, type: CONST.REPORT.TYPE.CHAT});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[parentComment.reportActionID]: parentComment, [iouAction.reportActionID]: iouAction});
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, {[threadComment.reportActionID]: threadComment});
            await waitForBatchedUpdates();
        });

        it('returns the transaction thread action when the one-transaction thread ID is passed', () => {
            // Given the caller resolved the one-transaction thread ID from the sorted report actions derived value
            // When the last action context is resolved
            const {lastAction} = resolveLastActionContext(expenseReport, false, undefined, CURRENT_USER_ACCOUNT_ID, transactionThreadReportID);

            // Then the newer action from the transaction thread wins
            expect(lastAction?.reportActionID).toBe(threadComment.reportActionID);
        });

        it('only uses the parent report actions when the report has no one-transaction thread', () => {
            // Given the caller has no one-transaction thread for the report (e.g. the derived value has no entry for it)
            // When the last action context is resolved without a thread ID
            const {lastAction} = resolveLastActionContext(expenseReport, false, undefined, CURRENT_USER_ACCOUNT_ID, undefined);

            // Then only the parent's own actions are considered, because the thread ID is no longer read from a module-level cache
            expect(lastAction?.reportActionID).toBe(parentComment.reportActionID);
        });
    });

    describe('getReportAlternateText', () => {
        it('preserves encoded error text in the integration sync failure preview', () => {
            // Given a sync error whose angle brackets must remain text rather than become HTML tags
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED, {
                originalMessage: {label: 'QuickBooks Online', source: 'AUTOSYNC', errorMessage: 'Invalid &lt;token&gt; &amp; credentials'},
            });

            // When the Inbox preview converts the alert to plain text
            const alternateText = getAlternateText({lastAction});

            // Then it retains the complete error without link markup
            expect(alternateText).toBe('there was a problem syncing with QuickBooks Online ("Invalid <token> & credentials"). Please fix the issue in workspace settings.');
        });

        it('should prefix a room comment with the actor display name', () => {
            expect(getAlternateText({lastAction: makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT)})).toBe('Alice: Fixture last message');
        });

        it('should use the "you" prefix for the current user comment', () => {
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {actorAccountID: CURRENT_USER_ACCOUNT_ID, person: [{type: 'TEXT', style: 'strong', text: 'Current User'}]});
            expect(getAlternateText({lastAction})).toBe(`${translateLocal('common.you')}: Fixture last message`);
        });

        it('should not prefix the message when the report is archived', () => {
            expect(getAlternateText({lastAction: makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT), isReportArchived: true})).toBe('Fixture last message');
        });

        it('should strip the SMS domain from the last message text', () => {
            expect(getAlternateText({lastMessageTextFromReport: `+15857527441${CONST.SMS.DOMAIN}`, lastAction: makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT)})).toBe(
                'Alice: +15857527441',
            );
        });

        it('should return the renamed room message for a RENAMED action', () => {
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.RENAMED, {originalMessage: {oldName: '#old-room', newName: '#new-room', lastModified: ''}});
            expect(getAlternateText({lastAction})).toBe('Alice renamed this room to "#new-room" (previously "#old-room")');
        });

        it('should show where the expense policy document lives, matching the #admins room message', () => {
            // Given a change log for a policy document upload that carries its workspace
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT, {originalMessage: {isReplacement: false, policyID: 'ABC123'}});

            // When the LHN builds its preview
            const alternateText = getAlternateText({lastAction});

            // Then the preview carries the same "in Workspace > Overview" wording as the room message, without the link markup
            expect(alternateText).toBe('added an expense policy document in Workspace > Overview');
        });

        it('names a room that the last comment mentions by reportID when the preview is computed from the action', () => {
            // Given no precomputed last message and a last comment that mentions a room by reportID, whose name is only in the derived report names
            const mentionedRoomID = '777';
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                message: [{type: 'COMMENT', html: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`, text: 'see', isDeletedParentAction: false, deleted: ''}],
            });

            // When the LHN builds its preview
            const alternateText = getReportAlternateText({
                report: makeReport(),
                lastAction,
                lastOriginalAction: lastAction,
                lastActionReport: undefined,
                card: undefined,
                lastMessageTextFromReport: '',
                personalDetails: PERSONAL_DETAILS,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                isReportArchived: false,
                isWaitingOnBankAccount: false,
                privateIsArchived: false,
                conciergeReportID: '999',
                reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}},
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                currentUserLogin: CURRENT_USER_LOGIN,
                translate: translateLocal,
                localeCompare,
                formatPhoneNumber,
                dateFnsLocale: undefined,
                convertToDisplayString,
                convertToDisplayStringWithoutCurrency,
                rules: undefined,
            });

            // Then the preview shows the room name instead of #Hidden
            expect(alternateText).toBe('Alice: see #mentioned-room');
        });

        it('names a room that a room description changelog mentions by reportID', () => {
            // Given the last action sets a room description that mentions a room by reportID, whose name is only in the derived report names
            const mentionedRoomID = '777';
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION, {
                originalMessage: {description: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`},
            });

            // When the LHN builds its preview
            const alternateText = getAlternateText({lastAction, reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}}});

            // Then the preview shows the room name instead of #Hidden
            expect(alternateText).toContain('see #mentioned-room');
            expect(alternateText).not.toContain('#Hidden');
        });

        it('names a room that a workspace description changelog mentions by reportID', () => {
            // Given the last action changes the workspace description to one that mentions a room by reportID
            const mentionedRoomID = '777';
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION, {
                originalMessage: {oldDescription: 'old', newDescription: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`},
            });

            // When the LHN builds its preview
            const alternateText = getAlternateText({lastAction, reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}}});

            // Then the preview shows the room name instead of #Hidden
            expect(alternateText).toContain('see #mentioned-room');
            expect(alternateText).not.toContain('#Hidden');
        });

        it('names a room that the room description mentions by reportID when an empty room shows its welcome message', () => {
            // Given a room without messages whose description mentions another room by reportID
            const mentionedRoomID = '777';
            const report = makeReport({reportID: '8801', description: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`});

            // When the LHN builds its preview
            const alternateText = getAlternateText({
                report,
                lastMessageTextFromReport: '',
                reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}},
            });

            // Then the welcome message names the room instead of #Hidden
            expect(alternateText).toBe('see #mentioned-room');
        });

        it('names a room that the workspace description mentions by reportID when an empty workspace chat shows its welcome message', () => {
            // Given a workspace chat without messages whose workspace description mentions a room by reportID
            const mentionedRoomID = '777';
            const report = makeReport({reportID: '8802', chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, reportName: 'Workspace chat'});
            const policy: Policy = {...createRandomPolicy(6), description: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`};

            // When the LHN builds its preview
            const alternateText = getAlternateText({
                report,
                policy,
                lastMessageTextFromReport: '',
                reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}},
            });

            // Then the welcome message names the room instead of #Hidden
            expect(alternateText).toBe('see #mentioned-room');
        });

        it('builds the MERGED_REPORTS preview from originalMessage when the server sends an empty message', () => {
            // Given a MERGED_REPORTS action from the server, which has no message text
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS, {
                message: [],
                originalMessage: {
                    sourceReports: [
                        {reportID: '201', reportName: 'Hotel stay'},
                        {reportID: '202', reportName: 'Lunch with client'},
                    ],
                    movedTransactionCount: 2,
                },
            });

            // When the LHN builds its preview
            const alternateText = getAlternateText({lastAction});

            // Then the preview names the merged reports instead of being blank
            expect(alternateText).toBe('merged 2 reports into this report: Hotel stay, Lunch with client');
        });

        it('should return the plain last message for a report preview in a workspace chat', () => {
            const report = makeReport({chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, reportName: 'Workspace chat'});
            expect(getAlternateText({report, lastAction: makeAction(CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW), lastMessageTextFromReport: 'owes $1.00'})).toBe('owes $1.00');
        });
    });

    describe('resolveLastActionContext', () => {
        it("resolves the last action from the current user's own whisper visibility", async () => {
            const REPORT_ID = '77001';
            const WHISPER_TARGET_ACCOUNT_ID = 959;
            const report = makeReport({reportID: REPORT_ID});
            const olderComment = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {reportActionID: '77002', reportID: REPORT_ID, created: '2024-01-01 10:00:00.000'});
            /** Newer than `olderComment`, and only the whispered-to account can see it. */
            const whisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '77003',
                reportID: REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });

            // Given a report whose newest action is a whisper aimed at one account, after an older visible comment
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [olderComment.reportActionID]: olderComment,
                [whisper.reportActionID]: whisper,
            });
            await waitForBatchedUpdates();

            // When the last action context is resolved for a given user
            const getLastActionIDFor = (currentUserAccountID: number) => resolveLastActionContext(report, false, undefined, currentUserAccountID, undefined).lastAction?.reportActionID;

            // Then the whisper's target gets the whisper as the last action
            expect(getLastActionIDFor(WHISPER_TARGET_ACCOUNT_ID)).toBe(whisper.reportActionID);

            // Then anyone else cannot see the whisper, so the older comment is the last action
            expect(getLastActionIDFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe(olderComment.reportActionID);
        });
    });

    it.each([
        [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ARCHIVE_POLICY, 'archived this workspace'],
        [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNARCHIVE_POLICY, 'unarchived this workspace'],
    ] as const)('localizes workspace history previews for %s', (actionName, expectedMessage) => {
        // Given a changelog whose backend fallback text differs from the localized message.
        const report = makeReport();
        const lastAction = makeAction(actionName, {originalMessage: {}});

        // When report and sidebar previews resolve the action.
        const lastMessage = getLastMessageTextForReport({
            lastOriginalAction: undefined,
            dateFnsLocale: undefined,
            conciergeReportID: undefined,
            currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            personalDetails: undefined,
            translate: translateLocal,
            convertToDisplayString,
            report,
            lastActorDetails: null,
            isReportArchived: false,
            lastAction,
            currentUserLogin: CURRENT_USER_LOGIN,
            formatPhoneNumber,
            rules: undefined,
        });
        const alternateText = getAlternateText({report, lastAction});

        // Then both previews use the localized changelog instead of the fallback.
        expect(lastMessage).toBe(expectedMessage);
        expect(alternateText).toContain(expectedMessage);
    });

    describe('getSplitAndTrackTransactionIDs', () => {
        const groupChat: Report = {...createRandomReport(0, undefined), reportID: 'splitTrackGroupChat', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.GROUP};
        const selfDM: Report = {...createRandomReport(1, undefined), reportID: 'splitTrackSelfDM', type: CONST.REPORT.TYPE.CHAT, chatType: CONST.REPORT.CHAT_TYPE.SELF_DM};

        const buildIOUAction = (
            report: Report,
            type: typeof CONST.IOU.REPORT_ACTION_TYPE.SPLIT | typeof CONST.IOU.REPORT_ACTION_TYPE.TRACK | typeof CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            transactionID: string,
        ): ReportAction => ({
            ...createRandomReportAction(1),
            reportID: report.reportID,
            reportActionID: `iou_${transactionID}`,
            created: '2026-11-01 10:00:00.000',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            message: [{type: 'COMMENT', text: 'expense'}],
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- getSplitAndTrackTransactionIDs reads the transaction ID through getOriginalMessage, which needs this field
            originalMessage: {IOUTransactionID: transactionID, type, amount: 1000, currency: CONST.CURRENCY.USD},
            pendingAction: undefined,
            errors: undefined,
            shouldShow: true,
        });

        const buildComment = (report: Report, overrides: Partial<ReportAction> = {}): ReportAction => ({
            ...createRandomReportAction(2),
            reportID: report.reportID,
            reportActionID: 'newerComment',
            created: '2026-11-01 11:00:00.000',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: 'COMMENT', html: 'hi', text: 'hi'}],
            // eslint-disable-next-line @typescript-eslint/no-deprecated -- the random fixture's whisperedTo would hide this comment, so the visibility check needs it overridden
            originalMessage: {html: 'hi', whisperedTo: []},
            pendingAction: undefined,
            errors: undefined,
            shouldShow: true,
            ...overrides,
        });

        const toOptions = (...reports: Report[]) => reports.map((report) => ({item: report, private_isArchived: false}));

        it('returns the transaction of a split that is the newest action', () => {
            // Given a group chat whose newest action is a split
            const split = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, 'splitTransaction1');

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [split]});

            // Then the split's transaction is returned
            expect(result).toEqual(['splitTransaction1']);
        });

        it('returns the transaction of a split when a newer comment was deleted', () => {
            // Given a split followed by a newer comment that was deleted, so the preview still renders the split
            const split = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, 'splitTransaction2');
            const deletedComment = buildComment(groupChat, {
                message: [{type: 'COMMENT', html: '', text: '', deleted: '2026-11-01 11:05:00.000', isDeletedParentAction: false}],
            });

            // When the transaction IDs are collected, with the newest action first like the sorted actions
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [deletedComment, split]});

            // Then the split's transaction is still returned, because the deleted comment isn't the last visible action
            expect(result).toEqual(['splitTransaction2']);
        });

        it('returns the transaction of a split when a newer comment is pending delete', () => {
            // Given a split followed by a newer comment that was deleted offline and is still pending delete
            const split = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, 'splitTransaction3');
            const pendingDeleteComment = buildComment(groupChat, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [pendingDeleteComment, split]});

            // Then the split's transaction is still returned
            expect(result).toEqual(['splitTransaction3']);
        });

        it('returns the transaction of a split when a newer comment failed to send', () => {
            // Given a split followed by a newer comment that has an error
            const split = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, 'splitTransaction4');
            const failedComment = buildComment(groupChat, {errors: {error1: 'failed'}});

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [failedComment, split]});

            // Then the split's transaction is still returned
            expect(result).toEqual(['splitTransaction4']);
        });

        it('returns nothing when a newer comment is visible', () => {
            // Given a split followed by a newer comment that is visible, so the preview renders the comment
            const split = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, 'splitTransaction5');
            const comment = buildComment(groupChat);

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [comment, split]});

            // Then no transaction is needed
            expect(result).toEqual([]);
        });

        it('returns the transaction of a track action in the self DM', () => {
            // Given a self DM whose newest action is a tracked expense
            const track = buildIOUAction(selfDM, CONST.IOU.REPORT_ACTION_TYPE.TRACK, 'trackTransaction1');

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(selfDM), {[selfDM.reportID]: [track]});

            // Then the tracked transaction is returned
            expect(result).toEqual(['trackTransaction1']);
        });

        it('ignores money request actions that are neither split nor track', () => {
            // Given a group chat whose last action is a regular expense, whose transaction belongs to the report
            const create = buildIOUAction(groupChat, CONST.IOU.REPORT_ACTION_TYPE.CREATE, 'createTransaction1');

            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat), {[groupChat.reportID]: [create]});

            // Then nothing is returned
            expect(result).toEqual([]);
        });

        it('returns nothing for reports without actions', () => {
            // Given reports that have no sorted actions, or no entry at all
            // When the transaction IDs are collected
            const result = getSplitAndTrackTransactionIDs(toOptions(groupChat, selfDM), {[groupChat.reportID]: []});

            // Then nothing is returned
            expect(result).toEqual([]);
        });
    });

    describe('getLastMessageTextForReport', () => {
        it('describes the last visible message instead of an invoice hidden for the bill receiver', async () => {
            // Given an invoice room whose newest action previews an invoice that the receiver pays through its linked bill
            const room: Report = {
                ...createRandomReport(0, CONST.REPORT.CHAT_TYPE.INVOICE),
                reportID: '9200',
                lastMessageText: 'Vendor sent an invoice',
            };
            const invoice: Report = {...createRandomReport(1, undefined), reportID: '9201', type: CONST.REPORT.TYPE.INVOICE, isHiddenForBillReceiver: true};
            const commentAction = createMock<ReportAction>({
                reportActionID: '9202',
                actorAccountID: CURRENT_USER_ACCOUNT_ID,
                reportID: room.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-11-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Thanks for the order', text: 'Thanks for the order'}],
                pendingAction: null,
                isOptimisticAction: false,
            });
            const invoicePreviewAction = createMock<ReportAction>({
                reportActionID: '9203',
                actorAccountID: CURRENT_USER_ACCOUNT_ID,
                reportID: room.reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2026-11-01 11:00:00.000',
                message: {linkedReportID: invoice.reportID},
                pendingAction: null,
                isOptimisticAction: false,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${room.reportID}`, room);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoice.reportID}`, invoice);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${room.reportID}`, {
                [commentAction.reportActionID]: commentAction,
                [invoicePreviewAction.reportActionID]: invoicePreviewAction,
            });
            await waitForBatchedUpdatesWithAct();

            // When the Inbox picks the room's last visible action and computes its last message
            const lastMessage = getLastMessageTextForReport({
                lastAction: getLastVisibleAction(room.reportID),
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                convertToDisplayString,
                report: room,
                lastActorDetails: null,
                isReportArchived: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then it shows the comment, because the receiver must not see the invoice in the Inbox
            expect(lastMessage).toBe('Thanks for the order');
        });

        it("previews a DM's IOU report as paid while its payment waits for the payee's bank account", async () => {
            // Given a DM whose last action previews an approved IOU report that Alice owes the current user
            const chat = makeReport({reportID: '9300', chatType: undefined, reportName: undefined, policyID: CONST.POLICY.ID_FAKE, iouReportID: '9301'});
            const iouReport = makeReport({
                reportID: '9301',
                type: CONST.REPORT.TYPE.IOU,
                chatType: undefined,
                chatReportID: chat.reportID,
                policyID: CONST.POLICY.ID_FAKE,
                ownerAccountID: CURRENT_USER_ACCOUNT_ID,
                managerID: 1,
                currency: CONST.CURRENCY.USD,
                total: 1000,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
            });
            const previewAction = makeAction(CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, {
                reportActionID: '9302',
                reportID: chat.reportID,
                originalMessage: {linkedReportID: iouReport.reportID},
                childReportID: iouReport.reportID,
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${chat.reportID}`, chat);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chat.reportID}`, {[previewAction.reportActionID]: previewAction});
            await waitForBatchedUpdates();

            const getLastMessage = (isIOUReportWaitingOnBankAccount: boolean) =>
                getLastMessageTextForReport({
                    lastAction: previewAction,
                    lastOriginalAction: undefined,
                    dateFnsLocale: undefined,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    convertToDisplayString,
                    report: chat,
                    lastActorDetails: null,
                    isReportArchived: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    rules: undefined,
                    isIOUReportWaitingOnBankAccount,
                });

            // When the IOU report's payment doesn't wait on a bank account, Then the preview says what Alice owes
            expect(getLastMessage(false)).toContain('owes');

            // When the payment waits for the payee to add a bank account, Then the preview says Alice paid
            expect(getLastMessage(true)).toContain('paid');
        });

        it("resolves a closed report's fallback last message from the current user's own whisper visibility", async () => {
            const REPORT_ID = '83001';
            const WHISPER_TARGET_ACCOUNT_ID = 959;
            const report = makeReport({reportID: REPORT_ID, lastActionType: CONST.REPORT.ACTIONS.TYPE.CLOSED});
            /** The report's only action, and only the whispered-to account can see it. */
            const whisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '83002',
                reportID: REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });

            // Given a non-archived report whose last action was closing it, and whose only action is a whisper aimed at one account
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();

            // When the last message text is resolved with no last action, so the closed report falls back to its own last message
            const getLastMessageFor = (currentUserAccountID: number) =>
                getLastMessageTextForReport({
                    dateFnsLocale: undefined,
                    conciergeReportID: undefined,
                    currentUserAccountID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    convertToDisplayString,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    lastAction: undefined,
                    lastOriginalAction: undefined,
                    formatPhoneNumber,
                    rules: undefined,
                });

            // Then the whisper's target sees the whisper as the fallback last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID)).toBe('changed the amount');

            // Then anyone else cannot see the whisper, so there is no last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe('');
        });

        it("falls back to the parent's last action from the current user's own whisper visibility when the thread's newest action is the expense itself", async () => {
            const REPORT_ID = '81001';
            const THREAD_REPORT_ID = '81002';
            const WHISPER_TARGET_ACCOUNT_ID = 979;
            const report = makeReport({reportID: REPORT_ID});
            const olderComment = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                reportActionID: '81003',
                reportID: REPORT_ID,
                created: '2024-01-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            });
            /** Newer than `olderComment` in the parent, and only the whispered-to account can see it. */
            const parentWhisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '81004',
                reportID: REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });
            /** The thread's newest action is the expense's own IOU CREATE, which the preview skips in favor of the parent's last action. */
            const threadExpense = buildOptimisticIOUReportAction({
                type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                amount: 100,
                currency: CONST.CURRENCY.USD,
                comment: '',
                participants: [],
                transactionID: '81006',
                iouReportID: THREAD_REPORT_ID,
                created: '2024-01-01 13:00:00.000',
                reportActionID: '81005',
                getCurrencyDecimals: getCurrencyDecimalsLocal,
            });

            // Given a one-transaction report whose thread ends with the expense, and whose parent ends with a whisper aimed at one account
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[olderComment.reportActionID]: olderComment, [parentWhisper.reportActionID]: parentWhisper});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {[threadExpense.reportActionID]: threadExpense});
            await waitForBatchedUpdates();

            // When the last message text is resolved with the last action each account can see, as callers resolve it
            const getLastMessageFor = (currentUserAccountID: number) =>
                getLastMessageTextForReport({
                    formatPhoneNumber,
                    dateFnsLocale: undefined,
                    conciergeReportID: undefined,
                    currentUserAccountID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    convertToDisplayString,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    oneTransactionThreadReportID: THREAD_REPORT_ID,
                    lastAction: resolveLastActionContext(report, false, undefined, currentUserAccountID, THREAD_REPORT_ID).lastAction,
                    lastOriginalAction: undefined,
                    rules: undefined,
                });

            // Then the whisper's target gets the parent's whisper, not the older comment, as the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID)).not.toBe('Older comment');

            // Then anyone else cannot see the whisper, so the parent's older comment is the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe('Older comment');
        });

        it('has no last message for a one-transaction report when its only action is a whisper aimed at somebody else', async () => {
            const REPORT_ID = '82001';
            const THREAD_REPORT_ID = '82002';
            const WHISPER_TARGET_ACCOUNT_ID = 989;
            const report = makeReport({reportID: REPORT_ID});
            /** The report's only action, and only the whispered-to account can see it. */
            const whisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '82003',
                reportID: REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });

            // Given a one-transaction report with an empty thread, whose only action is a whisper aimed at the signed-in account
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: WHISPER_TARGET_ACCOUNT_ID});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();

            // When the last message text is resolved for an account the whisper does not target
            const lastMessage = getLastMessageTextForReport({
                formatPhoneNumber,
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: WHISPER_TARGET_ACCOUNT_ID + 1,
                personalDetails: PERSONAL_DETAILS,
                translate: translateLocal,
                convertToDisplayString,
                report,
                lastActorDetails: null,
                isReportArchived: false,
                currentUserLogin: CURRENT_USER_LOGIN,
                oneTransactionThreadReportID: THREAD_REPORT_ID,
                lastAction: resolveLastActionContext(report, false, undefined, WHISPER_TARGET_ACCOUNT_ID + 1, THREAD_REPORT_ID).lastAction,
                lastOriginalAction: undefined,
                rules: undefined,
            });

            // Then the passed account cannot see the whisper, so there is no last message, even though the signed-in account could see it
            expect(lastMessage).toBe('');
        });

        it("resolves the last message across the transaction thread from the current user's own whisper visibility", async () => {
            const REPORT_ID = '78001';
            const THREAD_REPORT_ID = '78002';
            const WHISPER_TARGET_ACCOUNT_ID = 969;
            const report = makeReport({reportID: REPORT_ID});
            const olderComment = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                reportActionID: '78003',
                reportID: REPORT_ID,
                created: '2024-01-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            });
            /** Lives in the one-transaction thread, is newer than `olderComment`, and only the whispered-to account can see it. */
            const threadWhisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '78004',
                reportID: THREAD_REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });

            // Given a one-transaction report whose thread's newest action is a whisper aimed at one account, newer than the parent's comment
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[olderComment.reportActionID]: olderComment});
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {[threadWhisper.reportActionID]: threadWhisper});
            await waitForBatchedUpdates();

            // When the last message text is resolved with the last action each account can see, as callers resolve it
            const getLastMessageFor = (currentUserAccountID: number) =>
                getLastMessageTextForReport({
                    formatPhoneNumber,
                    dateFnsLocale: undefined,
                    conciergeReportID: undefined,
                    currentUserAccountID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    convertToDisplayString,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    oneTransactionThreadReportID: THREAD_REPORT_ID,
                    lastAction: resolveLastActionContext(report, false, undefined, currentUserAccountID, THREAD_REPORT_ID).lastAction,
                    lastOriginalAction: undefined,
                    rules: undefined,
                });

            // Then the whisper's target gets the thread's whisper, not the parent's comment, as the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID)).not.toBe('Older comment');

            // Then anyone else cannot see the whisper, so the parent's comment is the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe('Older comment');
        });

        it("resolves the last message from the current user's own whisper visibility", async () => {
            const REPORT_ID = '76001';
            const WHISPER_TARGET_ACCOUNT_ID = 949;
            const report = makeReport({reportID: REPORT_ID});
            const olderComment = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                reportActionID: '76002',
                reportID: REPORT_ID,
                created: '2024-01-01 10:00:00.000',
                message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            });
            /** Newer than `olderComment`, and only the whispered-to account can see it. */
            const whisper = makeAction(CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE, {
                reportActionID: '76003',
                reportID: REPORT_ID,
                created: '2024-01-01 12:00:00.000',
                message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            });

            // Given a report whose newest action is a whisper aimed at one account, after an older visible comment
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {
                [olderComment.reportActionID]: olderComment,
                [whisper.reportActionID]: whisper,
            });
            await waitForBatchedUpdates();

            // When the last message text is resolved with the last action each account can see, as callers resolve it
            const getLastMessageFor = (currentUserAccountID: number) =>
                getLastMessageTextForReport({
                    formatPhoneNumber,
                    dateFnsLocale: undefined,
                    conciergeReportID: undefined,
                    currentUserAccountID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    convertToDisplayString,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    lastAction: resolveLastActionContext(report, false, undefined, currentUserAccountID, undefined).lastAction,
                    lastOriginalAction: undefined,
                    rules: undefined,
                });

            // Then the whisper's target gets the whisper, not the older comment, as the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID)).not.toBe('Older comment');

            // Then anyone else cannot see the whisper, so the older comment is the last message
            expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe('Older comment');
        });

        it('formats an agent prompt update from its original message', () => {
            const report: Report = createRandomReport(0, undefined);
            const agentPromptUpdatedAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED,
                originalMessage: {
                    previousPrompt: 'Summarize expenses.',
                    newPrompt: 'Summarize expenses and flag policy exceptions.',
                    updatedByAccountID: CURRENT_USER_ACCOUNT_ID,
                    updatedBy: CURRENT_USER_LOGIN,
                },
            };

            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                convertToDisplayString,
                report,
                lastActorDetails: null,
                isReportArchived: false,
                lastAction: agentPromptUpdatedAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            });

            expect(lastMessage).toBe(
                `${CURRENT_USER_LOGIN} updated this agent's instructions.\nPrevious instructions:\nSummarize expenses.\nNew instructions:\nSummarize expenses and flag policy exceptions.`,
            );
        });

        it('names a room that the last comment mentions by reportID', () => {
            // Given a last comment that mentions a room by reportID, as the server sends it, and the room's name only in the derived report names
            const mentionedRoomID = '777';
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                message: [{type: 'COMMENT', html: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`, text: 'see', isDeletedParentAction: false, deleted: ''}],
            });

            // When the LHN builds the last message text
            const lastMessage = getLastMessageTextForReport({
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                convertToDisplayString,
                report: makeReport(),
                lastActorDetails: null,
                isReportArchived: false,
                lastAction,
                lastOriginalAction: lastAction,
                reportAttributesDerived: {[mentionedRoomID]: {reportName: '#mentioned-room', rawReportName: '#mentioned-room'}},
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the room keeps its name instead of showing as #Hidden
            expect(lastMessage).toBe('see #mentioned-room');
        });

        it('names a room that the parent action mentions when a one-expense report swaps it in for the expense action', async () => {
            // Given a one-expense report whose last action is the expense's IOU CREATE, and whose newest visible action is a comment
            // that mentions a room by reportID. The IOU CREATE is filtered out, so the preview is built from that comment instead.
            const report = makeReport({reportID: '200'});
            const swappedInRoomID = '888';
            const expenseAction = makeAction(CONST.REPORT.ACTIONS.TYPE.IOU, {
                reportActionID: '2',
                created: '2024-01-01 00:00:00.000',
                // eslint-disable-next-line @typescript-eslint/no-deprecated -- the fixture must carry an IOU CREATE originalMessage so the one-expense filter swaps in the parent's action
                originalMessage: {amount: 100, currency: CONST.CURRENCY.USD, type: CONST.IOU.REPORT_ACTION_TYPE.CREATE},
            });
            const parentComment = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                reportActionID: '3',
                created: '2024-01-02 00:00:00.000',
                message: [{type: 'COMMENT', html: `see <mention-report reportID="${swappedInRoomID}"></mention-report>`, text: 'see', isDeletedParentAction: false, deleted: ''}],
            });
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {[parentComment.reportActionID]: parentComment});
            await waitForBatchedUpdates();

            // When the LHN builds the last message text, with the room's name only in the derived report names
            const lastMessage = getLastMessageTextForReport({
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                convertToDisplayString,
                report,
                lastActorDetails: null,
                isReportArchived: false,
                lastAction: expenseAction,
                lastOriginalAction: expenseAction,
                oneTransactionThreadReportID: '201',
                reportAttributesDerived: {[swappedInRoomID]: {reportName: '#swapped-in-room', rawReportName: '#swapped-in-room'}},
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the room in the swapped-in comment keeps its name instead of showing as #Hidden
            expect(lastMessage).toBe('see #swapped-in-room');
        });

        it('names a mentioned archived room the same way the message does', () => {
            // Given a last comment that mentions an archived room, whose derived display name carries the archived suffix while its raw report name does not
            const archivedRoomID = '555';
            const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, {
                message: [{type: 'COMMENT', html: `see <mention-report reportID="${archivedRoomID}"></mention-report>`, text: 'see', isDeletedParentAction: false, deleted: ''}],
            });

            // When the LHN builds the last message text
            const lastMessage = getLastMessageTextForReport({
                dateFnsLocale: undefined,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                convertToDisplayString,
                report: makeReport(),
                lastActorDetails: null,
                isReportArchived: false,
                lastAction,
                lastOriginalAction: lastAction,
                reportAttributesDerived: {[archivedRoomID]: {reportName: '#archived-room (archived) ', rawReportName: '#archived-room'}},
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                rules: undefined,
            });

            // Then the preview uses the raw report name, matching the rendered mention and the thread title, not the derived display name
            expect(lastMessage).toBe('see #archived-room');
        });

        describe('getReportPreviewMessage', () => {
            it.each([
                {chatType: CONST.REPORT.CHAT_TYPE.INVOICE, reportName: 'Invoice #R123', hasChildReport: true, isComment: false},
                {chatType: CONST.REPORT.CHAT_TYPE.INVOICE, reportName: 'Invoice #R123', hasChildReport: true, isComment: false, hasDerivedName: false},
                {chatType: CONST.REPORT.CHAT_TYPE.INVOICE, reportName: 'Custom invoice title', hasChildReport: true, isComment: false},
                {chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT, reportName: 'Formula report title', hasChildReport: true, isComment: false},
                {chatType: CONST.REPORT.CHAT_TYPE.INVOICE, reportName: 'Invoice #R123', hasChildReport: false, isComment: false},
                {chatType: CONST.REPORT.CHAT_TYPE.INVOICE, reportName: 'Invoice #R123', hasChildReport: true, isComment: true},
            ])('uses the report title only for loaded report previews: %j', async ({chatType, reportName, hasChildReport, isComment, hasDerivedName = true}) => {
                // Given an invoice room or workspace chat with a report preview, or a newer comment
                const report = makeReport({chatType});
                const childReport = makeReport({
                    reportID: '200',
                    type: chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT ? CONST.REPORT.TYPE.EXPENSE : CONST.REPORT.TYPE.INVOICE,
                    reportName,
                });
                const lastAction: ReportAction = {
                    ...makeAction(isComment ? CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT : CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW),
                    reportID: report.reportID,
                    message: {type: 'COMMENT', text: 'Fixture message text', html: '<em>Fixture message html</em>', linkedReportID: childReport.reportID},
                };
                if (hasChildReport) {
                    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${childReport.reportID}`, childReport);
                    await waitForBatchedUpdates();
                }

                // When the Inbox builds its secondary preview
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: PERSONAL_DETAILS,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                    reportAttributesDerived: hasDerivedName ? {[childReport.reportID]: {reportName}} : undefined,
                });

                // Then loaded previews use the title, while missing reports and comments retain their existing preview
                const expected = isComment
                    ? 'Fixture message html'
                    : formatReportLastMessageText(
                          Parser.htmlToText(
                              getReportPreviewMessage(
                                  translateLocal,
                                  convertToDisplayString,
                                  {
                                      personalDetails: PERSONAL_DETAILS,
                                      policy: undefined,
                                      reportOrID: null,
                                      iouReportAction: lastAction,
                                      isPreviewMessageForParentChatReport: true,
                                      shouldConsiderScanningReceiptOrPendingRoute: true,
                                      isForListPreview: true,
                                      originalReportAction: lastAction,
                                      bankAccountList: undefined,
                                  },
                                  formatPhoneNumber,
                              ),
                          ),
                      );
                expect(lastMessage).toBe(hasChildReport && !isComment ? reportName : expected);
            });

            it('should format report preview message correctly for non-policy expense chat with IOU action', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    isOwnPolicyExpenseChat: false,
                };
                const iouReport: Report = {
                    ...createRandomReport(1, undefined),
                    isOwnPolicyExpenseChat: false,
                    type: CONST.REPORT.TYPE.IOU,
                    currency: CONST.CURRENCY.USD,
                    total: 100,
                    unheldTotal: 100,
                };
                const reportPreviewAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                    childMoneyRequestCount: 1,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        linkedReportID: iouReport.reportID,
                    },
                    shouldShow: true,
                };
                const transaction: Transaction = {
                    ...createRandomTransaction(0),
                    // The preview reads the IOU action's transaction from the IOU report's own transactions
                    reportID: iouReport.reportID,
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                    merchant: '',
                    modifiedMerchant: '',
                    comment: {
                        comment: '<strong>A</strong><br />A<br />A',
                    },
                };
                const iouAction: ReportAction = {
                    ...createRandomReportAction(2),
                    reportID: iouReport.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        IOUTransactionID: transaction.transactionID,
                        type: 'create',
                    },
                    shouldShow: true,
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [reportPreviewAction.reportActionID]: reportPreviewAction,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {
                    [iouAction.reportActionID]: iouAction,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                const reportPreviewMessage = getReportPreviewMessage(
                    translateLocal,
                    convertToDisplayString,
                    {
                        reportOrID: iouReport,
                        iouReportAction: iouAction,
                        shouldConsiderScanningReceiptOrPendingRoute: true,
                        policy: null,
                        isForListPreview: true,
                        originalReportAction: reportPreviewAction,
                        bankAccountList: undefined,
                    },
                    formatPhoneNumber,
                );
                const formattedMessage = formatReportLastMessageText(Parser.htmlToText(reportPreviewMessage));
                expect(formattedMessage).toBe('$1.00 for A A A');
            });
        });
        describe('canonical money request preview fallback', () => {
            it('should preserve the minus sign when formatting negative expense previews', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-1',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(1),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(2),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 10:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -2500,
                        currency: CONST.CURRENCY.USD,
                        comment: '<strong>Dinner</strong>',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('-$25.00 for Dinner');
            });

            it('should build the expense preview from a whispered expense only for the account it is whispered to', async () => {
                const WHISPER_TARGET_ACCOUNT_ID = 959;
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-whisper',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(1),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                };
                const moneyRequestAction = buildOptimisticIOUReportAction({
                    type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    amount: 2500,
                    currency: CONST.CURRENCY.USD,
                    comment: 'Dinner',
                    participants: [],
                    transactionID: 'expense-report-whisper-transaction',
                    iouReportID: report.reportID,
                    created: '2026-04-01 10:00:00.000',
                    reportActionID: 'expense-report-whisper-action',
                    getCurrencyDecimals: getCurrencyDecimalsLocal,
                });
                const whisperedMoneyRequestAction: ReportAction = {
                    ...moneyRequestAction,
                    reportID: report.reportID,
                    message: [{type: 'COMMENT', html: '', text: '', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
                };

                // Given an expense report whose only expense action is whispered to one account
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [whisperedMoneyRequestAction.reportActionID]: whisperedMoneyRequestAction,
                });
                await waitForBatchedUpdates();

                // When the last message text is built for a given account
                const getLastMessageFor = (accountID: number) =>
                    getLastMessageTextForReport({
                        lastOriginalAction: undefined,
                        rules: undefined,
                        dateFnsLocale: undefined,
                        convertToDisplayString,
                        conciergeReportID: undefined,
                        currentUserAccountID: accountID,
                        personalDetails: undefined,
                        translate: translateLocal,
                        report,
                        lastActorDetails: null,
                        isReportArchived: false,
                        lastAction: createdAction,
                        currentUserLogin: CURRENT_USER_LOGIN,
                        formatPhoneNumber,
                    });

                // Then the whisper's target gets the expense preview
                expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID)).toBe('$25.00 for Dinner');

                // Then anyone else does not, because the expense is whispered to someone else
                expect(getLastMessageFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toBe('');
            });

            it('should ignore deleted money request actions when building canonical expense preview', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-2',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(3),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const deletedMoneyRequestAction: ReportAction = {
                    ...createRandomReportAction(4),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 11:00:00.000',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -9900,
                        currency: CONST.CURRENCY.USD,
                        comment: 'Deleted comment',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };
                const visibleMoneyRequestAction: ReportAction = {
                    ...createRandomReportAction(5),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 10:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -4500,
                        currency: CONST.CURRENCY.USD,
                        comment: 'Visible comment',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [deletedMoneyRequestAction.reportActionID]: deletedMoneyRequestAction,
                    [visibleMoneyRequestAction.reportActionID]: visibleMoneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('-$45.00 for Visible comment');
            });

            it('should format amount-only preview when the canonical money request has an empty comment', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-3',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(6),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(7),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 12:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -2500,
                        currency: CONST.CURRENCY.USD,
                        comment: '',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('-$25.00');
            });

            it('should format zero-value expense previews without adding a minus sign', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-zero',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(14),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(15),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 16:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: 0,
                        currency: CONST.CURRENCY.USD,
                        comment: 'Zero amount',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('$0.00 for Zero amount');
            });

            it('should format preview correctly for non-USD currencies', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-4',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.EUR,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(8),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(9),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 13:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -2500,
                        currency: CONST.CURRENCY.EUR,
                        comment: 'Lunch',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('-€25.00 for Lunch');
            });

            it('should return an empty preview when the canonical money request is missing amount', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-5',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(10),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(11),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 14:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        currency: CONST.CURRENCY.USD,
                        comment: 'Missing amount',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('');
            });

            it('should return an empty preview when only a created action is visible after expense deletion', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-deleted',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                    lastMessageText: '-$25.00 for Deleted expense',
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(16),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('');
            });

            it('should preserve last visible message fallback for non-expense IOU reports', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'iou-report-created-last-action',
                    type: CONST.REPORT.TYPE.IOU,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                    ownerAccountID: 1,
                    managerID: CURRENT_USER_ACCOUNT_ID,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(17),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    created: '2026-04-01 09:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const transaction: Transaction = {
                    ...createRandomTransaction(1),
                    amount: 2500,
                    currency: CONST.CURRENCY.USD,
                    merchant: 'Coffee',
                    modifiedMerchant: '',
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(18),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    actorAccountID: 1,
                    created: '2026-04-01 10:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -2500,
                        currency: CONST.CURRENCY.USD,
                        IOUTransactionID: transaction.transactionID,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('');
            });

            it('should fall back to the report currency when the canonical money request is missing currency', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-6',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(12),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(13),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 15:00:00.000',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: -2500,
                        comment: 'Missing currency',
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await waitForBatchedUpdates();

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('-$25.00 for Missing currency');
            });

            it.each([
                {description: '', storedComment: '{"comment":""}', expected: '-$25.00'},
                {description: 'Team lunch', storedComment: '{"comment":"Team lunch"}', expected: '-$25.00 for Team lunch'},
            ])('should use the linked transaction description "$description" instead of the raw split comment on the action', async ({description, storedComment, expected}) => {
                // Given an expense report whose only expense is a split, where the server stored the raw split payload as the action comment
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    reportID: 'expense-report-split',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    currency: CONST.CURRENCY.USD,
                    transactionCount: 1,
                };
                const createdAction: ReportAction = {
                    ...createRandomReportAction(19),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    message: {type: 'COMMENT', text: ''},
                };
                const transaction: Transaction = {
                    ...createRandomTransaction(2),
                    transactionID: 'split-transaction',
                    reportID: report.reportID,
                    amount: 2500,
                    modifiedAmount: '',
                    currency: CONST.CURRENCY.USD,
                    modifiedCurrency: '',
                    receipt: undefined,
                    comment: {comment: description, source: CONST.IOU.TYPE.SPLIT, originalTransactionID: 'original-transaction'},
                };
                const moneyRequestAction: ReportAction = {
                    ...createRandomReportAction(20),
                    reportID: report.reportID,
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    created: '2026-04-01 16:00:00.000',
                    message: {
                        text: '',
                        amount: -2500,
                        currency: CONST.CURRENCY.USD,
                        comment: storedComment,
                        IOUTransactionID: transaction.transactionID,
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [createdAction.reportActionID]: createdAction,
                    [moneyRequestAction.reportActionID]: moneyRequestAction,
                });
                await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, transaction);
                await waitForBatchedUpdates();

                // When the LHN builds the preview from the latest expense action
                const lastMessage = getLastMessageTextForReport({
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: createdAction,
                    lastOriginalAction: undefined,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                // Then the loaded transaction is the source of truth, so the stored JSON never leaks into the preview
                expect(lastMessage).toBe(expected);
            });
        });
        it('MOVED_TRANSACTION action', async () => {
            const mockIsSearchTopmostFullScreenRoute = jest.mocked(isSearchTopmostFullScreenRoute);
            mockIsSearchTopmostFullScreenRoute.mockReturnValue(false);
            const report: Report = createRandomReport(2, undefined);
            const report2: Report = {
                ...createRandomReport(1, undefined),
                reportName: 'Expense Report #123',
            };
            const movedTransactionAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    toReportID: report2.reportID,
                    fromReportID: report.reportID,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report2.reportID}`, report2);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [movedTransactionAction.reportActionID]: movedTransactionAction,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: movedTransactionAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            const {fromReportID, toReportID} = parseMovedTransactionReportIDs(movedTransactionAction);
            expect(lastMessage).toBe(Parser.htmlToText(getMovedTransactionMessage({translate: translateLocal, fromReportID, toReportID})));
        });
        describe('SUBMITTED action', () => {
            it('previews an emailed bill with Concierge and the receiver', () => {
                // Given email intake stored the submission under the receiver's account, and its loaded creation action names no processor
                const report: Report = {reportID: '100', type: CONST.REPORT.TYPE.BILL, ownerAccountID: 1};
                const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, {originalMessage: {submittedTo: 1}});

                // When the inbox builds the preview before anyone comments, crediting Concierge as the bill's history does
                const preview = getAlternateText({
                    report,
                    lastAction,
                    lastMessageTextFromReport: '',
                    billProcessorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                    billParticipant: getBillPayHistoryParticipant(report, lastAction, undefined),
                });

                // Then both the author and the message should match the bill conversation
                expect(preview).toBe('Concierge: sent this bill to Alice Aluminum');
            });

            it('previews a bill created in Classic with its processor and the bill message instead of submitted', () => {
                // Given a bill created in Classic by a person, whose submission is a plain SUBMITTED action rather than SUBMITTED_AND_CLOSED
                const report: Report = {reportID: '100', type: CONST.REPORT.TYPE.BILL, ownerAccountID: 1};
                const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {originalMessage: {submittedTo: 1}});

                // When the inbox builds the preview with the processor from the bill's creation action
                const preview = getAlternateText({
                    report,
                    lastAction,
                    lastMessageTextFromReport: '',
                    billProcessorAccountID: 2,
                    billParticipant: getBillPayHistoryParticipant(report, lastAction, undefined),
                });

                // Then it credits the processor and shows the same message as the bill's history row
                expect(preview).toBe('Bob: sent this bill to Alice Aluminum');
            });

            it('keeps the generic preview when the caller has no bill participant', () => {
                // Given a bill submission shown by a list that does not read the bill's creation action, so it cannot name the processor
                const report: Report = {reportID: '100', type: CONST.REPORT.TYPE.BILL, ownerAccountID: 1};
                const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {originalMessage: {submittedTo: 1}});

                // When the preview is built without the bill participant
                const preview = getAlternateText({report, lastAction, lastMessageTextFromReport: ''});

                // Then it keeps the regular submission preview and its stored actor
                expect(preview).toBe('Alice: submitted');
            });

            it('names the stored actor, not the processor, when a closed account archived the linked invoice', () => {
                // Given an archived invoice linked to a bill whose last visible action is the submission and whose account was closed
                const report: Report = {reportID: '100', type: CONST.REPORT.TYPE.INVOICE, ownerAccountID: 1, managerID: 2};
                const lastAction = makeAction(CONST.REPORT.ACTIONS.TYPE.SUBMITTED, {originalMessage: {submittedTo: 2}});
                const lastOriginalAction = makeAction(CONST.REPORT.ACTIONS.TYPE.CLOSED, {
                    reportActionID: '2',
                    originalMessage: {policyName: '', reason: CONST.REPORT.ARCHIVE_REASON.ACCOUNT_CLOSED},
                });
                const archived = {report, lastAction, lastOriginalAction, lastMessageTextFromReport: '', isReportArchived: true};

                // When the inbox builds the preview with the bill's processor
                const preview = getAlternateText({...archived, billProcessorAccountID: 2, billParticipant: getBillPayHistoryParticipant(report, lastAction, undefined)});

                // Then the archive reason names the same person as without Bill Pay attribution
                expect(preview).toBe(getAlternateText(archived));
            });

            it('should return automatic submitted message if submitted via harvesting', async () => {
                const report: Report = createRandomReport(0, undefined);
                const submittedAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        amount: 1,
                        harvesting: true,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [submittedAction.reportActionID]: submittedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: submittedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(Parser.htmlToText(translate(CONST.LOCALES.EN, 'iou.automaticallySubmitted')));
            });
        });
        describe('MERGED_REPORTS action', () => {
            it('should build the message from originalMessage when the server sends an empty message', () => {
                // Given a MERGED_REPORTS action from the server, which has no message text
                const report: Report = {...createRandomReport(0, undefined), type: CONST.REPORT.TYPE.EXPENSE};
                const mergedReportsAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
                    message: [],
                    originalMessage: {
                        sourceReports: [
                            {reportID: '201', reportName: 'Hotel stay'},
                            {reportID: '202', reportName: 'Lunch with client'},
                        ],
                        movedTransactionCount: 2,
                    },
                };

                // When the last message text is computed for the report
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: mergedReportsAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                // Then it names the merged reports instead of being blank
                expect(lastMessage).toBe('merged 2 reports into this report: Hotel stay, Lunch with client');
            });
        });
        describe('APPROVED action', () => {
            it('should return automatic approved message if approved automatically', async () => {
                const report: Report = createRandomReport(0, undefined);
                const approvedAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
                        automaticAction: true,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [approvedAction.reportActionID]: approvedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: approvedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(Parser.htmlToText(translate(CONST.LOCALES.EN, 'iou.automaticallyApproved')));
            });
        });
        describe('FORWARDED action', () => {
            it('should return forwarded message with memo', async () => {
                const report: Report = createRandomReport(0, undefined);
                const memo = 'Testing approval memo';
                const forwardedAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        automaticAction: false,
                        message: memo,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [forwardedAction.reportActionID]: forwardedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: forwardedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(translateLocal('iou.forwarded', memo));
            });

            it('should return automatic forwarded message if forwarded automatically', async () => {
                const report: Report = createRandomReport(0, undefined);
                const forwardedAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.CREATE,
                        automaticAction: true,
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [forwardedAction.reportActionID]: forwardedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: forwardedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(Parser.htmlToText(translate(CONST.LOCALES.EN, 'iou.automaticallyForwarded')));
            });
        });
        describe('POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE action', () => {
            it('should return forced corporate upgrade message', async () => {
                const report: Report = createRandomReport(0, undefined);
                const corporateForceUpgradeAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [corporateForceUpgradeAction.reportActionID]: corporateForceUpgradeAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: corporateForceUpgradeAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(Parser.htmlToText(translate(CONST.LOCALES.EN, 'workspaceActions.forcedCorporateUpgrade')));
            });
        });
        it('UPDATE_CUSTOM_TAX_NAME action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {oldName: 'Sales Tax', newName: 'VAT'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getCustomTaxNameUpdateMessage(translateLocal, action));
        });
        it('UPDATE_CURRENCY_DEFAULT_TAX action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {oldName: 'Standard Rate', newName: 'Reduced Rate'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getCurrencyDefaultTaxUpdateMessage(translateLocal, action));
        });
        it('CONCIERGE_AUTO_SELECT_DISTANCE_RATE action', async () => {
            // Given a report whose last action is an automatic distance rate change
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE,
                message: [{type: 'COMMENT', text: 'rate updated by the backend'}],
                originalMessage: {
                    policyName: "Hal's Burgers",
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });

            // When getting the last message text of the report
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });

            // Then it should be built from the translation rather than the text the backend provided
            expect(lastMessage).toBe("distance rates updated for the new workspace - Hal's Burgers");
        });
        it('ADD_AGENT_RULE action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_AGENT_RULE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {ruleTitle: 'Receipts required', prompt: 'Flag any expense over $25 that is missing a receipt'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                conciergeReportID: undefined,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getAddAgentRuleMessage(translateLocal, action));
        });
        it('UPDATE_AGENT_RULE action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AGENT_RULE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {ruleTitle: 'Receipts required', prompt: 'Reject any expense that includes alcohol'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                conciergeReportID: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getUpdateAgentRuleMessage(translateLocal, action));
        });
        it('DELETE_AGENT_RULE action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_AGENT_RULE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {ruleTitle: 'Receipts required'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                conciergeReportID: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getDeleteAgentRuleMessage(translateLocal, action));
        });
        it('UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    oldName: 'Foreign Tax (15%)',
                    newName: 'Foreign Tax (10%)',
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getForeignCurrencyDefaultTaxUpdateMessage(translateLocal, action));
        });
        it('UPDATE_REQUIRE_COMPANY_CARDS_ENABLED action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {enabled: true},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getRequireCompanyCardsEnabledMessage(translateLocal, action));
        });
        it('UPDATE_REQUIRES_CATEGORY action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {enabled: true},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getRequiresCategoryMessage(translateLocal, action));
        });
        it.each([
            [CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY, 'updated the currency conversion fee setting to "Company pays"'],
            [CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE, 'updated the currency conversion fee setting to "Employee pays"'],
        ])('UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE action with the %s preference', async (preference, expectedMessage) => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {preference},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(expectedMessage);
        });
        it('UPDATE_POLICY_WORK_ARRANGEMENT action', async () => {
            // Given a change log for an admin switching the workspace-wide work arrangement
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_POLICY_WORK_ARRANGEMENT,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {newValue: false, oldValue: true},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });

            // When the sidebar resolves the report's last message
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });

            // Then the preview reads the same as the in-chat change log rather than the raw stored text
            expect(lastMessage).toBe(getPolicyWorkArrangementMessage(translateLocal, action));
        });
        it.each([
            [
                CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_OFFICE_LOCATION,
                {officeID: 'OFFICE1', name: 'Headquarters', address: {addressStreet: '88 Kearny St', city: 'San Francisco', state: 'CA', zipCode: '94108', country: 'US'}},
                (t: typeof translateLocal, action: ReportAction) => getAddedOfficeLocationMessage(t, action),
            ],
            [
                CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OFFICE_LOCATION,
                {officeID: 'OFFICE1', name: 'HQ', updatedField: CONST.POLICY.OFFICE_LOCATION_FIELD.NAME, newValue: 'HQ', oldValue: 'Headquarters'},
                (t: typeof translateLocal, action: ReportAction) => getUpdatedOfficeLocationMessage(t, action),
            ],
            [
                CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_OFFICE_LOCATION,
                {officeID: 'OFFICE1', name: 'Headquarters'},
                (t: typeof translateLocal, action: ReportAction) => getDeletedOfficeLocationMessage(t, action),
            ],
            [
                CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_OFFICE_LOCATION,
                {accountID: 1, email: 'member@test.com', name: 'Member One', officeID: 'OFFICE2', officeName: 'New Jersey Office', oldOfficeID: '', oldOfficeName: ''},
                (t: typeof translateLocal, action: ReportAction) => getUpdatedEmployeeOfficeLocationMessage(t, formatPhoneNumber, action),
            ],
        ] as const)('%s action', async (actionName, originalMessage, getMessage) => {
            // Given an office location change log, whose stored text is Auth's English message
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName,
                message: [{type: 'COMMENT', text: 'stored message'}],
                originalMessage,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });

            // When the sidebar resolves the report's last message
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });

            // Then the preview reads the same translated text as the in-chat change log rather than the stored text
            expect(lastMessage).toBe(getMessage(translateLocal, action));
        });
        it('UPDATE_AUTO_HARVESTING action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {value: true},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getUpdatedAutoHarvestingMessage(translateLocal, action));
        });
        it('UPDATE_MEMBER_WORK_ARRANGEMENT action', () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_WORK_ARRANGEMENT,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {name: 'Member One', oldValue: false, newValue: true},
            };

            const lastMessage = getLastMessageTextForReport({
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                lastOriginalAction: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });

            expect(lastMessage).toBe(
                translateLocal('workspaceActions.updatedMemberWorkArrangement', {
                    displayName: 'Member One',
                    newArrangement: translateLocal('workspace.people.officeBased'),
                    oldArrangement: translateLocal('workspace.people.noRegularWorkspace'),
                }),
            );
        });
        it('UPDATE_CUSTOM_UNIT_RATE action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0.5,
                    newValue: 0.7,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action));
        });
        it('UPDATE_REQUIRES_TAG action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {enabled: false},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getRequiresTagMessage(translateLocal, action));
        });
        it('ADD_CARD_FEED action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {feedName: 'Visa Commercial'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getAddedCardFeedMessage(translateLocal, action));
        });
        it('DELETE_CARD_FEED action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {feedName: 'Amex Corporate'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getRemovedCardFeedMessage(translateLocal, action));
        });
        it('RENAME_CARD_FEED action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {oldName: 'Old Feed', newName: 'New Feed'},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getRenamedCardFeedMessage(translateLocal, action));
        });
        it('ASSIGN_COMPANY_CARD action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    email: 'user@example.com',
                    feedName: 'US Bank',
                    cardLastFour: '1234',
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getAssignedCompanyCardMessage(translateLocal, action));
        });
        it('UNASSIGN_COMPANY_CARD action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    email: 'user@example.com',
                    feedName: 'US Bank',
                    cardLastFour: '5678',
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getUnassignedCompanyCardMessage(translateLocal, action));
        });
        it('UPDATE_CARD_FEED_LIABILITY action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    feedName: 'Visa Commercial',
                    liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.ALLOW,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getUpdatedCardFeedLiabilityMessage(translateLocal, action));
        });
        it('UPDATE_CARD_FEED_STATEMENT_PERIOD action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {
                    feedName: 'Visa Commercial',
                    statementPeriodEndDay: '15',
                    previousStatementPeriodEndDay: '20',
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(getUpdatedCardFeedStatementPeriodMessage(translateLocal, action));
        });
        it('TAKE_CONTROL action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const takeControlAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [takeControlAction.reportActionID]: takeControlAction,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: takeControlAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(Parser.htmlToText(getChangedApproverActionMessage(translateLocal, takeControlAction)));
        });
        it('REROUTE action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const rerouteAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [rerouteAction.reportActionID]: rerouteAction,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: rerouteAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(Parser.htmlToText(getChangedApproverActionMessage(translateLocal, rerouteAction)));
        });
        it('MOVED action', async () => {
            const report: Report = createRandomReport(0, undefined);
            const movedAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [movedAction.reportActionID]: movedAction,
            });
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: movedAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(Parser.htmlToText(getMovedActionMessage(translateLocal, movedAction, report)));
        });
        it('DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action', async () => {
            // Given a DYNAMIC_EXTERNAL_WORKFLOW_ROUTED as the last action
            const report: Report = createRandomReport(0, undefined);
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED> = {
                reportActionID: '1',
                created: '',
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                message: [{type: 'COMMENT', text: ''}],
                originalMessage: {to: 'example@gmail.com', message: ''},
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [action.reportActionID]: action,
            });

            // When getting the last message text for the report
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: action,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });

            // Then it should return the DYNAMIC_EXTERNAL_WORKFLOW_ROUTED message
            expect(lastMessage).toBe(Parser.htmlToText(getDynamicExternalWorkflowRoutedMessage(action, translateLocal)));
        });
        it('should return last visible message text when last action is hidden (e.g. whisper)', async () => {
            const report: Report = {
                ...createRandomReport(0, undefined),
                lastMessageText: 'joined the chat',
            };
            const whisperAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [whisperAction.reportActionID]: whisperAction,
            });
            await waitForBatchedUpdates();

            const expectedVisibleText = '';
            const result = getLastMessageTextForReport({
                lastOriginalAction: whisperAction,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(result).toBe(expectedVisibleText);
        });
        it('should return "@Hidden" when last action is an ADD_COMMENT mentioning a user not in personal details', async () => {
            // Given a chat report whose last action is an ADD_COMMENT that mentions a user who does not exist in personal details
            const mentionedAccountID = 999999;
            const report: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                lastActionType: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            };
            const addCommentAction: ReportAction = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: DateUtils.getDBTime(),
                message: [
                    {
                        type: 'COMMENT',
                        html: `<mention-user accountID="${mentionedAccountID}"></mention-user>`,
                        text: '',
                        isEdited: false,
                        isDeletedParentAction: false,
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    html: `<mention-user accountID="${mentionedAccountID}"></mention-user>`,
                    mentionedAccountIDs: [mentionedAccountID],
                },
                shouldShow: true,
                pendingAction: null,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [addCommentAction.reportActionID]: addCommentAction,
            });
            await waitForBatchedUpdates();

            // When we get the last message text while the mentioned user is absent from personal details
            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: addCommentAction,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
            });

            // Then the mention should fall back to the hidden placeholder
            expect(lastMessage).toBe(`@${translateLocal('common.hidden')}`);
        });
        it('should return "No activity yet" for MoneyRequestReport with zero transactions', async () => {
            const report: Report = {
                ...createRandomReport(0, undefined),
                type: Math.floor(Math.random() * 2) === 1 ? CONST.REPORT.TYPE.IOU : CONST.REPORT.TYPE.EXPENSE,
                transactionCount: 0,
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);

            const lastMessage = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(lastMessage).toBe(translateLocal('report.noActivityYet'));
        });
        it('should return "Receipt scanning..." for MoneyRequestReport with scanning transactions', async () => {
            const report: Report = {
                ...createRandomReport(0, undefined),
                type: Math.floor(Math.random() * 2) === 1 ? CONST.REPORT.TYPE.IOU : CONST.REPORT.TYPE.EXPENSE,
                transactionCount: 1,
            };
            const scannedTransaction: Transaction = {
                ...createRandomTransaction(2),
                reportID: report.reportID,
                merchant: CONST.TRANSACTION.PARTIAL_TRANSACTION_MERCHANT,
                modifiedMerchant: '',
                amount: 0,
                receipt: {
                    state: CONST.IOU.RECEIPT_STATE.SCANNING,
                },
            };
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.merge(`${ONYXKEYS.COLLECTION.TRANSACTION}${scannedTransaction.transactionID}`, scannedTransaction);
            await waitForBatchedUpdates();

            const result = getLastMessageTextForReport({
                lastOriginalAction: undefined,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                translate: translateLocal,
                report,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            const transactions = [scannedTransaction];
            const scanningTransactions = transactions.filter((transaction) => isScanning(transaction));
            expect(result).toBe(
                translateLocal('iou.receiptScanning', {
                    count: scanningTransactions.length,
                }),
            );
        });
        it('should NOT leak fraud alert text when user cannot perform write actions', async () => {
            const report: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.EXPENSE,
                permissions: [CONST.REPORT.PERMISSIONS.READ],
                lastMessageText: 'Fraud alert: Sensitive transaction details',
            };
            const fraudAction: ReportAction = {
                ...createRandomReportAction(2),
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT,
                message: [
                    {
                        text: 'Sensitive',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    whisperedTo: [],
                },
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                [fraudAction.reportActionID]: fraudAction,
            });
            await waitForBatchedUpdates();

            const result = getLastMessageTextForReport({
                lastOriginalAction: fraudAction,
                rules: undefined,
                dateFnsLocale: undefined,
                convertToDisplayString,
                conciergeReportID: undefined,
                currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                personalDetails: undefined,
                report,
                translate: translateLocal,
                lastActorDetails: null,
                policy: undefined,
                isReportArchived: false,
                lastAction: undefined,
                currentUserLogin: CURRENT_USER_LOGIN,
                formatPhoneNumber,
            });
            expect(result).toBe('');
        });

        describe('DEW (Dynamic External Workflow)', () => {
            it('should show queued message for SUBMITTED action with DEW policy when offline and pending submit', async () => {
                const reportID = 'dewReport1';
                const report: Report = {
                    reportID,
                    reportName: 'Test Report',
                    type: CONST.REPORT.TYPE.EXPENSE,
                    policyID: 'dewPolicy1',
                };
                const policy: Policy = {
                    ...POLICY,
                    id: 'dewPolicy1',
                    name: 'Test Policy',
                    type: CONST.POLICY.TYPE.CORPORATE,
                    approvalMode: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                };
                const submittedAction: ReportAction = {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2024-01-01 00:00:00',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    message: [{type: 'COMMENT', text: 'submitted'}],
                    originalMessage: {},
                };
                const reportMetadata = {
                    pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`, policy);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                    [submittedAction.reportActionID]: submittedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    isReportArchived: false,
                    lastAction: submittedAction,
                    policy,
                    reportMetadata,

                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(translate(CONST.LOCALES.EN, 'iou.queuedToSubmitViaDEW'));
            });

            it('should show custom error message for DEW_SUBMIT_FAILED action', async () => {
                const reportID = 'dewReport2';
                const report: Report = {
                    reportID,
                    reportName: 'Test Report',
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                const customErrorMessage = 'This report contains an expense missing required fields.';
                const dewSubmitFailedAction: ReportAction = {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2024-01-01 00:00:00',
                    message: [{type: 'COMMENT', text: customErrorMessage}],
                    originalMessage: {
                        message: customErrorMessage,
                    },
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                    [dewSubmitFailedAction.reportActionID]: dewSubmitFailedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: dewSubmitFailedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(customErrorMessage);
            });

            it('should show fallback message for DEW_SUBMIT_FAILED action without message', async () => {
                const reportID = 'dewReport3';
                const report: Report = {
                    reportID,
                    reportName: 'Test Report',
                    type: CONST.REPORT.TYPE.EXPENSE,
                };
                const dewSubmitFailedAction: ReportAction = {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2024-01-01 00:00:00',
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {},
                };

                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, report);
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                    [dewSubmitFailedAction.reportActionID]: dewSubmitFailedAction,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: dewSubmitFailedAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(translate(CONST.LOCALES.EN, 'iou.error.genericCreateFailureMessage'));
            });
        });

        describe('archived report with policy', () => {
            it('should use the passed policy name for POLICY_DELETED archive reason', async () => {
                const testPolicyID = 'archivePolicyTest';
                const policy: Policy = {
                    ...POLICY,
                    id: testPolicyID,
                    name: 'Test Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                };
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    policyID: testPolicyID,
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const closedAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                    originalMessage: {
                        policyName: policy.name,
                        reason: CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED,
                    },
                } as ReportAction;
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [closedAction.reportActionID]: closedAction,
                });

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: closedAction,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy,
                    isReportArchived: true,
                    lastAction: closedAction,
                    currentUserLogin: '',
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe(translateLocal('reportArchiveReasons.policyDeleted', {policyName: policy.name}));
            });

            it('should use the passed policy name for REMOVED_FROM_POLICY archive reason', async () => {
                const testPolicyID = 'archivePolicyTest2';
                const policy: Policy = {
                    ...POLICY,
                    id: testPolicyID,
                    name: 'My Workspace',
                    type: CONST.POLICY.TYPE.TEAM,
                };
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    policyID: testPolicyID,
                    type: CONST.REPORT.TYPE.CHAT,
                };
                const closedAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                    originalMessage: {
                        policyName: policy.name,
                        reason: CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY,
                    },
                } as ReportAction;
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [closedAction.reportActionID]: closedAction,
                });

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: closedAction,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy,
                    isReportArchived: true,
                    lastAction: closedAction,
                    currentUserLogin: '',
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe(translateLocal('reportArchiveReasons.removedFromPolicy', {displayName: 'Hidden', policyName: policy.name}));
            });

            it('resolves the workspace-unavailable fallback through the provided translate function when the archived policy is unavailable', async () => {
                const report: Report = {
                    ...createRandomReport(0, undefined),
                    type: CONST.REPORT.TYPE.CHAT,
                    // No resolvable policy, so the archived preview name falls back to the unavailable label.
                    policyID: 'missing-archive-policy',
                    policyName: undefined,
                    reportName: undefined,
                };
                const closedAction = createMock<ReportAction>({
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                    originalMessage: {
                        reason: CONST.REPORT.ARCHIVE_REASON.REMOVED_FROM_POLICY,
                    },
                });
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [closedAction.reportActionID]: closedAction,
                });
                const translateWithUnavailableMarker: LocalizedTranslate = (path, ...parameters) =>
                    path === 'workspace.common.unavailable' ? 'UnavailableMarker' : translateLocal(path, ...parameters);

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: closedAction,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    personalDetails: undefined,
                    translate: translateWithUnavailableMarker,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: true,
                    lastAction: closedAction,
                    currentUserLogin: '',
                    formatPhoneNumber,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                });

                expect(lastMessage).toContain('UnavailableMarker');
            });
        });
        describe('UPDATE_CATEGORY_TAX_RATE action', () => {
            it('should surface the rendered category default tax rate change in the last-message preview', async () => {
                const report: Report = createRandomReport(0, undefined);
                const changelogAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        categoryName: 'Office Supplies',
                        oldTaxName: 'Tax Exempt',
                        oldTaxPercentage: '0%',
                        newTaxName: 'Tax Rate 1',
                        newTaxPercentage: '5%',
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [changelogAction.reportActionID]: changelogAction,
                });

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    personalDetails: undefined,
                    isReportArchived: false,
                    lastAction: changelogAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('changed the "Office Supplies" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")');
            });
        });

        describe('UPDATE_MCC_GROUP_CATEGORY action', () => {
            it('should surface the friendly MCC group label in the last-message preview', async () => {
                const report: Report = createRandomReport(0, undefined);
                const changelogAction: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        mccGroupName: 'Airlines',
                        oldCategory: 'Insurance',
                        newCategory: 'Travel',
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [changelogAction.reportActionID]: changelogAction,
                });

                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: changelogAction,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });

                expect(lastMessage).toBe('changed the default spend category for "Airlines" to "Travel" (previously "Insurance")');
            });
        });

        describe('UPDATE_OVER_LIMIT_FORWARDS_TO action', () => {
            it('should display the correct message for over limit forwards update', async () => {
                const report: Report = createRandomReport(0, undefined);
                const action: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        member: {email: 'member@example.com', name: 'Member', accountID: 100},
                        overLimitForwardsTo: {email: 'approver@example.com', name: 'Approver', accountID: 200},
                        limit: 10000,
                        currency: 'USD',
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [action.reportActionID]: action,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: action,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(getOverLimitForwardsToUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString));
            });
        });

        describe('UPDATE_APPROVAL_LIMIT action', () => {
            it('should display the correct message for approval limit update', async () => {
                const report: Report = createRandomReport(0, undefined);
                const action: ReportAction = {
                    ...createRandomReportAction(1),
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                    message: [{type: 'COMMENT', text: ''}],
                    originalMessage: {
                        member: {email: 'member@example.com', name: 'Member', accountID: 100},
                        limit: 20000,
                        previousLimit: 10000,
                        currency: 'USD',
                    },
                };
                await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`, {
                    [action.reportActionID]: action,
                });
                const lastMessage = getLastMessageTextForReport({
                    lastOriginalAction: undefined,
                    rules: undefined,
                    dateFnsLocale: undefined,
                    convertToDisplayString,
                    conciergeReportID: undefined,
                    currentUserAccountID: CURRENT_USER_ACCOUNT_ID,
                    personalDetails: undefined,
                    translate: translateLocal,
                    report,
                    lastActorDetails: null,
                    policy: undefined,
                    isReportArchived: false,
                    lastAction: action,
                    currentUserLogin: CURRENT_USER_LOGIN,
                    formatPhoneNumber,
                });
                expect(lastMessage).toBe(getApprovalLimitUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString));
            });
        });
    });

    describe('getWelcomeMessage', () => {
        const MOCK_CONCIERGE_REPORT_ID = 'concierge-report-id';

        it('names the rooms that the room description mentions by reportID in the text', () => {
            // Given a room whose description mentions another room by reportID
            const mentionedRoomID = '777';
            const report: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ROOM,
                description: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`,
            };

            // When building the welcome message with the name of that room
            const result = getWelcomeMessage({
                report,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
                reportIDToName: {[mentionedRoomID]: '#mentioned-room'},
            });

            // Then the text names the room instead of #Hidden, and the HTML keeps the mention for the renderer
            expect(result.messageText).toBe('see #mentioned-room');
            expect(result.messageHtml).toContain(`<mention-report reportID="${mentionedRoomID}">`);
        });

        it('names the rooms that the workspace description mentions by reportID in the text', () => {
            // Given a workspace chat whose workspace description mentions a room by reportID
            const mentionedRoomID = '777';
            const report: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const policy: Policy = {...createRandomPolicy(6), description: `see <mention-report reportID="${mentionedRoomID}"></mention-report>`};

            // When building the welcome message with the name of that room
            const result = getWelcomeMessage({
                report,
                policy,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
                reportIDToName: {[mentionedRoomID]: '#mentioned-room'},
            });

            // Then the text names the room instead of #Hidden
            expect(result.messageText).toBe('see #mentioned-room');
        });

        it('resolves the policy expense chat owner name through the provided translate function', async () => {
            const hiddenOwnerAccountID = 780080;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: hiddenOwnerAccountID,
            };

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                        ...LHNTestUtils.fakePersonalDetails,
                        // Owner without displayName/login resolves to the hidden label provided by translate.
                        [hiddenOwnerAccountID]: {accountID: hiddenOwnerAccountID, login: '', displayName: ''},
                    },
                });
            });
            const translateWithHiddenMarker: LocalizedTranslate = (path, ...parameters) => (path === 'common.hidden' ? 'HiddenMarker' : translateLocal(path, ...parameters));

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateWithHiddenMarker,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('HiddenMarker');
        });

        it('resolves the policy expense chat workspace name through the provided translate function', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                policyID: 'non-existent-policy-id',
            };

            await waitForBatchedUpdates();

            // A translate that tags the "unavailable" workspace copy so we can prove getPolicyName used the provided translate
            const translateWithUnavailableMarker: LocalizedTranslate = (path, ...parameters) =>
                path === 'workspace.common.unavailable' ? 'UnavailableWorkspaceMarker' : translateLocal(path, ...parameters);

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateWithUnavailableMarker,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('UnavailableWorkspaceMarker');
        });

        it('resolves users mentioned in the workspace description with the provided accountIDToName map', () => {
            // Given a policy expense chat whose workspace description mentions a user that is not in PERSONAL_DETAILS_LIST,
            // so the name can only come from the map passed in by the caller
            const mentionedAccountID = 990099;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
            };
            const MOCK_POLICY: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                description: `Ask <mention-user accountID="${mentionedAccountID}"></mention-user> for help`,
            };

            // When the welcome message is built with an accountIDToName map that names the mentioned user
            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: MOCK_POLICY,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
                accountIDToName: {[mentionedAccountID]: 'mentioned@test.com'},
            });

            // Then the plain-text welcome message shows the mentioned user's name from the map
            expect(result.messageText).toBe('Ask @mentioned@test.com for help');
        });

        it('resolves the admin room workspace name through the provided translate function', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
                type: CONST.REPORT.TYPE.CHAT,
                policyID: 'non-existent-policy-id',
            };

            await waitForBatchedUpdates();

            const translateWithUnavailableMarker: LocalizedTranslate = (path, ...parameters) =>
                path === 'workspace.common.unavailable' ? 'UnavailableWorkspaceMarker' : translateLocal(path, ...parameters);

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateWithUnavailableMarker,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('UnavailableWorkspaceMarker');
        });

        it('resolves the invoice room receiver name through the provided translate function', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                type: CONST.REPORT.TYPE.CHAT,
                policyID: 'non-existent-policy-id',
            };

            await waitForBatchedUpdates();

            const translateWithUnavailableMarker: LocalizedTranslate = (path, ...parameters) =>
                path === 'workspace.common.unavailable' ? 'UnavailableWorkspaceMarker' : translateLocal(path, ...parameters);

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateWithUnavailableMarker,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('UnavailableWorkspaceMarker');
        });

        it('do not return pronouns in the welcome message text when it is group chat', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: 'group',
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, avatar: 'https://example.com/one.png', pronouns: 'they/them', login: 'email1@test.com'},
                {accountID: 2, avatar: 'https://example.com/two.png', pronouns: 'she/her', login: 'two@example.com'},
            ];

            return (
                waitForBatchedUpdates()
                    // When Onyx is updated to contain that report
                    .then(() =>
                        act(async () => {
                            await Onyx.multiSet({
                                [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                            });
                        }),
                    )
                    .then(() => {
                        const result = getWelcomeMessage({
                            report: MOCK_REPORT,
                            policy: undefined,
                            invoiceReceiverPolicy: undefined,
                            participantPersonalDetailList,
                            translate: translateLocal,
                            localeCompare,
                            conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                            formatPhoneNumber,
                        });
                        expect(result.messageHtml).toContain('This chat is with');
                        expect(result.messageHtml).toContain('<user-details accountid="1">');
                        expect(result.messageHtml).toContain('<user-details accountid="2">');
                        expect(result.messageHtml).toContain('</user-details> and');
                    })
            );
        });

        it('returns correct messageText for a single user DM chat', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: undefined,
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [{accountID: 1, displayName: 'Email One', avatar: 'https://example.com/one.png', login: 'email1@test.com'}];

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList,
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageText).toBe('This chat is with Email One.');
            expect(result.messageHtml).toContain('<user-details accountid="1">Email One</user-details>');
        });

        it('returns correct messageText for two users in a group chat', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: 'group',
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, displayName: 'Email One', avatar: 'https://example.com/one.png', login: 'email1@test.com'},
                {accountID: 2, displayName: 'Email Two', avatar: 'https://example.com/two.png', login: 'email2@test.com'},
            ];

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList,
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageText).toMatch(/^This chat is with .+ and .+\.$/);
            expect(result.messageText).toContain(' and ');
            expect(result.messageText).not.toContain('<user-details');
        });

        it('returns correct messageText for three users in a group chat', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: 'group',
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, displayName: 'Email One', avatar: 'https://example.com/one.png', login: 'email1@test.com'},
                {accountID: 2, displayName: 'Email Two', avatar: 'https://example.com/two.png', login: 'email2@test.com'},
                {accountID: 3, displayName: 'Email Three', avatar: 'https://example.com/three.png', login: 'email3@test.com'},
            ];

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList,
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageText).toMatch(/^This chat is with .+, .+, and .+\.$/);
            expect(result.messageText).toContain(', and ');
            expect(result.messageText).not.toContain('<user-details');
        });

        it('returns a welcome message for an archived chat room', () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE,
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, displayName: 'One', avatar: 'https://example.com/one.png', pronouns: 'they/them', login: 'One'},
                {accountID: 2, displayName: 'Two', avatar: 'https://example.com/two.png', pronouns: 'she/her', login: 'Two'},
            ];
            return (
                waitForBatchedUpdates()
                    // Given a "chat room" report (ie. a policy announce room) is stored in Onyx
                    .then(() =>
                        act(async () => {
                            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}`, MOCK_REPORT);
                        }),
                    )

                    // And that report is archived
                    .then(() =>
                        act(async () => {
                            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${MOCK_REPORT.reportID}`, {private_isArchived: new Date().toString()});
                        }),
                    )

                    // When the welcome message is retrieved
                    .then(() => {
                        // Simulate how components call getWelcomeMessage() by using the hook useReportIsArchived() to see if the report is archived
                        const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
                        return getWelcomeMessage({
                            report: MOCK_REPORT,
                            policy: undefined,
                            invoiceReceiverPolicy: undefined,
                            participantPersonalDetailList,
                            translate: translateLocal,
                            localeCompare,
                            conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                            derivedReportName: 'Report (archived)',
                            isReportArchived: isReportArchived.current,
                            formatPhoneNumber,
                        });
                    })

                    // Then the welcome message should indicate the report is archived
                    .then((result) => expect(result.messageText).toBe("You missed the party in Report (archived), there's nothing to see here."))
            );
        });

        it('returns a welcome message for a non-archived chat room', () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE,
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, displayName: 'One', avatar: 'https://example.com/one.png', pronouns: 'they/them', login: 'one@example.com'},
                {accountID: 2, displayName: 'Two', avatar: 'https://example.com/two.png', pronouns: 'she/her', login: 'two@example.com'},
            ];
            return (
                waitForBatchedUpdates()
                    // Given a "chat room" report (ie. a policy announce room) is stored in Onyx
                    .then(() =>
                        act(async () => {
                            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${MOCK_REPORT.reportID}`, MOCK_REPORT);
                        }),
                    )

                    // When the welcome message is retrieved
                    .then(() => {
                        // Simulate how components call getWelcomeMessage() by using the hook useReportIsArchived() to see if the report is archived
                        const {result: isReportArchived} = renderHook(() => useReportIsArchived(MOCK_REPORT?.reportID));
                        return getWelcomeMessage({
                            report: MOCK_REPORT,
                            policy: undefined,
                            invoiceReceiverPolicy: undefined,
                            participantPersonalDetailList,
                            translate: translateLocal,
                            localeCompare,
                            conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                            isReportArchived: isReportArchived.current,
                            formatPhoneNumber,
                        });
                    })

                    // Then the welcome message should explain the purpose of the room
                    .then((result) => expect(result.messageText).toBe('This chat is with everyone in Unavailable workspace. Use it for the most important announcements.'))
            );
        });

        it('should return correct welcome message for invoice room with business receiver', () => {
            const invoiceReceiverPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                name: 'Client Corporation',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const senderPolicy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                name: 'Vendor Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const invoiceRoom: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                policyID: senderPolicy.id,
                policyName: senderPolicy.name,
                invoiceReceiver: {
                    type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                    policyID: invoiceReceiverPolicy.id,
                },
            };

            const result = getWelcomeMessage({
                report: invoiceRoom,
                policy: senderPolicy,
                invoiceReceiverPolicy,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });

            expect(result.messageText).toContain('Client Corporation');
            expect(result.messageText).toContain('Vendor Workspace');
            expect(result.messageHtml).toContain('Client Corporation');
            expect(result.messageHtml).toContain('Vendor Workspace');
        });

        it('should return correct welcome message for invoice room with individual receiver', () => {
            const senderPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                name: 'Service Provider',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const payerAccountID = 54321;
            const invoiceRoom: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                policyID: senderPolicy.id,
                policyName: senderPolicy.name,
                invoiceReceiver: {
                    type: CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL,
                    accountID: payerAccountID,
                },
            };

            const result = getWelcomeMessage({
                report: invoiceRoom,
                policy: senderPolicy,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });

            // When invoiceReceiverPolicy is undefined (individual payer), it should handle gracefully
            expect(result.messageText).toBeTruthy();
            expect(result.messageText).toContain('Service Provider');
        });

        it('should not return invoice room message for non-invoice rooms even with invoiceReceiverPolicy', () => {
            const invoiceReceiverPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                name: 'Some Policy',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const policy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                name: 'Regular Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const regularRoom: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE,
                policyID: policy.id,
                policyName: policy.name,
            };

            const result = getWelcomeMessage({
                report: regularRoom,
                policy,
                invoiceReceiverPolicy,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });

            // Should not contain invoice-specific messaging
            expect(result.messageText).not.toContain('Some Policy');
            expect(result.messageText).toContain('Regular Workspace');
        });

        it('should handle archived invoice room with invoiceReceiverPolicy', () => {
            const invoiceReceiverPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                name: 'Archived Client',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const senderPolicy: Policy = {
                ...createRandomPolicy(2, CONST.POLICY.TYPE.TEAM),
                name: 'Archived Sender',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const archivedInvoiceRoom: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                policyID: senderPolicy.id,
                policyName: senderPolicy.name,
                reportName: 'Invoice Room',
                invoiceReceiver: {
                    type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                    policyID: invoiceReceiverPolicy.id,
                },
            };

            const result = getWelcomeMessage({
                report: archivedInvoiceRoom,
                policy: senderPolicy,
                invoiceReceiverPolicy,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                derivedReportName: `${senderPolicy.name} owes ${invoiceReceiverPolicy.name}`,
                isReportArchived: true,
                reportDetailsLink: 'https://example.com/report',
                formatPhoneNumber,
            });

            // Should show archived message
            expect(result.messageText).toContain('You missed the party');
            expect(result.messageText).toContain(senderPolicy.name);
        });

        it('should handle invoice room when invoiceReceiverPolicy is null', () => {
            const senderPolicy: Policy = {
                ...createRandomPolicy(1, CONST.POLICY.TYPE.TEAM),
                name: 'Sender Workspace',
                role: CONST.POLICY.ROLE.ADMIN,
            };

            const invoiceRoom: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.INVOICE),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: CONST.REPORT.CHAT_TYPE.INVOICE,
                policyID: senderPolicy.id,
                policyName: senderPolicy.name,
                invoiceReceiver: {
                    type: CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS,
                    policyID: '999',
                },
            };

            const result = getWelcomeMessage({
                report: invoiceRoom,
                policy: senderPolicy,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });

            // Should still return a message, even if invoiceReceiverPolicy is missing
            expect(result.messageText).toBeTruthy();
            expect(result.messageText).toContain('Sender Workspace');
        });

        it('returns concierge welcome message when report is a concierge chat', async () => {
            const conciergeReportID = 'concierge-42';
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                reportID: conciergeReportID,
                chatType: undefined,
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [
                {accountID: 1, displayName: 'Concierge', avatar: 'https://example.com/concierge.png', login: 'concierge@expensify.com'},
            ];

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                });
            });

            // When the report ID matches the conciergeReportID, the welcome message should be the concierge message
            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList,
                translate: translateLocal,
                localeCompare,
                conciergeReportID,
                formatPhoneNumber,
            });
            expect(result.messageText).toBe('Concierge can answer questions, update expenses, and more.');
        });

        it('does not return concierge welcome message when conciergeReportID does not match', async () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                reportID: 'some-other-report',
                chatType: undefined,
                type: 'chat',
            };
            const participantPersonalDetailList: PersonalDetails[] = [{accountID: 1, displayName: 'Email One', avatar: 'https://example.com/one.png', login: 'email1@test.com'}];

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                });
            });

            // When the report ID does NOT match the conciergeReportID, the welcome message should be the normal DM message
            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList,
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageText).toBe('This chat is with Email One.');
            expect(result.messageText).not.toContain('Concierge');
        });

        it('returns empty welcome message for chat thread even with conciergeReportID', () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: undefined,
                type: 'chat',
                parentReportID: 'parent-123',
                parentReportActionID: 'action-456',
            };

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toBeUndefined();
            expect(result.messageText).toBeUndefined();
        });

        it('returns selfDM welcome message regardless of conciergeReportID', () => {
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
                type: 'chat',
            };

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: undefined,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                formatPhoneNumber,
            });
            expect(result.messageText).toBeTruthy();
            expect(result.messageText).not.toContain('Concierge');
        });

        it('returns track-intent welcome message for policy expense chat when user is track-intent and owns the report', async () => {
            const currentUserAccountID = 1;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: currentUserAccountID,
                policyID: 'testPolicy',
            };
            const MOCK_POLICY = createMock<Policy>({
                id: 'testPolicy',
                name: 'Test Workspace',
                type: CONST.POLICY.TYPE.TEAM,
            });

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                    [ONYXKEYS.SESSION]: {accountID: currentUserAccountID},
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: MOCK_POLICY,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                isTrackIntentUser: true,
                currentUserAccountID,
                formatPhoneNumber,
            });
            expect(result.messageText).toBe("This is where you'll track expenses.");
        });

        it('returns standard welcome message for policy expense chat when user is track-intent but does NOT own the report', async () => {
            const currentUserAccountID = 1;
            const otherUserAccountID = 2;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: otherUserAccountID,
                policyID: 'testPolicy',
            };
            const MOCK_POLICY = createMock<Policy>({
                id: 'testPolicy',
                name: 'Test Workspace',
                type: CONST.POLICY.TYPE.TEAM,
            });

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
                        ...LHNTestUtils.fakePersonalDetails,
                        [otherUserAccountID]: {
                            accountID: otherUserAccountID,
                            displayName: 'Other User',
                            login: 'other@test.com',
                            avatar: '',
                        },
                    },
                    [ONYXKEYS.SESSION]: {accountID: currentUserAccountID},
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: MOCK_POLICY,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                isTrackIntentUser: true,
                currentUserAccountID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('will submit expenses to');
        });

        it('returns standard welcome message for policy expense chat when user is NOT track-intent', async () => {
            const currentUserAccountID = 1;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: currentUserAccountID,
                policyID: 'testPolicy',
            };
            const MOCK_POLICY = createMock<Policy>({
                id: 'testPolicy',
                name: 'Test Workspace',
                type: CONST.POLICY.TYPE.TEAM,
            });

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                    [ONYXKEYS.SESSION]: {accountID: currentUserAccountID},
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: MOCK_POLICY,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                isTrackIntentUser: false,
                currentUserAccountID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toContain('will submit expenses to');
        });

        it('returns standard welcome message when policy has a custom description even for track-intent users', async () => {
            const currentUserAccountID = 1;
            const MOCK_REPORT: Report = {
                ...LHNTestUtils.getFakeReport(),
                chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
                type: CONST.REPORT.TYPE.CHAT,
                ownerAccountID: currentUserAccountID,
                policyID: 'testPolicy',
            };
            const MOCK_POLICY = createMock<Policy>({
                id: 'testPolicy',
                name: 'Test Workspace',
                description: 'Custom workspace description',
                type: CONST.POLICY.TYPE.TEAM,
            });

            await waitForBatchedUpdates();
            await act(async () => {
                await Onyx.multiSet({
                    [ONYXKEYS.PERSONAL_DETAILS_LIST]: LHNTestUtils.fakePersonalDetails,
                    [ONYXKEYS.SESSION]: {accountID: currentUserAccountID},
                });
            });

            const result = getWelcomeMessage({
                report: MOCK_REPORT,
                policy: MOCK_POLICY,
                invoiceReceiverPolicy: undefined,
                participantPersonalDetailList: [],
                translate: translateLocal,
                localeCompare,
                conciergeReportID: MOCK_CONCIERGE_REPORT_ID,
                isTrackIntentUser: true,
                currentUserAccountID,
                formatPhoneNumber,
            });
            expect(result.messageHtml).toBe('Custom workspace description');
        });
    });
});
