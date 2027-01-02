import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {isChronosStartOrStopMessage, isConsecutiveChronosAutomaticTimerAction} from '@libs/ChronosUtils';
import {getEnvironmentURL} from '@libs/Environment/Environment';
import {formatPhoneNumber} from '@libs/LocalePhoneNumber';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getReportURLForCurrentContext from '@libs/Navigation/helpers/getReportURLForCurrentContext';
import {setHasRadio} from '@libs/NetworkState';
import Parser from '@libs/Parser';
import {isExpenseReport} from '@libs/ReportUtils';

import IntlStore from '@src/languages/IntlStore';
import ROUTES from '@src/ROUTES';

import type {ValueOf} from 'type-fest';

import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';
import {Str} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {CompanyAddressOriginalMessage, UpdateACHAccountOriginalMessage} from '../../src/libs/ReportActionsUtils';
import type {Card, DecisionName, PersonalDetails, PersonalDetailsList, Policy, Report, ReportAction, ReportActions} from '../../src/types/onyx';
import type {CompanyCardFeedWithNumber} from '../../src/types/onyx/CardFeeds';
import type {OriginalMessageExportIntegration} from '../../src/types/onyx/OriginalMessage';
import type {CompanyAddress} from '../../src/types/onyx/Policy';
import type {ReportCollectionDataSet} from '../../src/types/onyx/Report';
import type {ReportActionsCollectionDataSet} from '../../src/types/onyx/ReportAction';
import type {Reservation} from '../../src/types/onyx/Transaction';

import {actionR14932 as mockIOUAction, originalMessageR14932 as mockOriginalMessage} from '../../__mocks__/reportData/actions';
import {chatReportR14932 as mockChatReport, iouReportR14932 as mockIOUReport} from '../../__mocks__/reportData/reports';
import CONST from '../../src/CONST';
import * as ReportActionsUtils from '../../src/libs/ReportActionsUtils';
import {
    getAddedCardFeedMessage,
    getAddedOfficeLocationMessage,
    getAssignedCompanyCardMessage,
    getAutoPayApprovedReportsEnabledMessage,
    getAutoPayFeeDisclosureMessage,
    getAutoReimbursementMessage,
    getApprovalLimitUpdateMessage,
    getCardIssuedMessage,
    getCategoryTaxRateMessage,
    getCombinedReportActions,
    getCompanyAddressUpdateMessage,
    getCreatedReportForUnapprovedTransactionsMessage,
    getCurrencyConversionFeeMessage,
    getCurrencyDefaultTaxUpdateMessage,
    getCustomTaxNameUpdateMessage,
    getDeletedOfficeLocationMessage,
    getUpdatedEmployeeOfficeLocationMessage,
    getForeignCurrencyDefaultTaxUpdateMessage,
    getHumanAgentAccountIDFromReportAction,
    getSupportAccountIDFromReportAction,
    getHumanAgentFirstName,
    getIntegrationSyncFailedMessage,
    getInvoiceCompanyNameUpdateMessage,
    getInvoiceCompanyWebsiteUpdateMessage,
    getJoinRequestMessage,
    getMccGroupCategoryMessage,
    getModerationFlagState,
    getOneTransactionThreadReportID,
    getMergedReportsMessage,
    getOriginalMessage,
    getOverLimitForwardsToUpdateMessage,
    getPolicyChangeLogMaxExpenseAgeMessage,
    getPolicyChangeLogMaxExpenseAmountMessage,
    getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage,
    getPolicyChangeLogMaxExpenseAmountNoReceiptMessage,
    getRemovedCardFeedMessage,
    getRenamedCardFeedMessage,
    getReportActionActorAccountID,
    getRequireCompanyCardsEnabledMessage,
    getRequiresCategoryMessage,
    getRequiresTagMessage,
    getSendMoneyFlowAction,
    getTransactionThreadReportIDFromAction,
    getUnassignedCompanyCardMessage,
    getUpdateACHAccountMessage,
    getUpdatedAutoHarvestingMessage,
    getPolicyWorkArrangementMessage,
    getUpdatedCommuterExclusionsMessage,
    getUpdatedMemberWorkArrangementMessage,
    getUpdatedMemberTravelAccessMessage,
    getUpdatedCardFeedLiabilityMessage,
    getUpdatedCardFeedReimbursableMessage,
    getUpdatedCardFeedStatementPeriodMessage,
    getUpdatedOfficeLocationMessage,
    getWorkspaceUpdateFieldMessage,
    hasNextActionMadeBySameActor,
    hasReasoning,
    isConsecutiveActionMadeByPreviousActor,
    isIOUActionMatchingTransactionList,
    isNewerReportAction,
    isReportActionFromCurrentUser,
    shouldHideNewMarker,
    wasActionTakenByCurrentUser,
} from '../../src/libs/ReportActionsUtils';
import {buildOptimisticCreatedReportForUnapprovedAction} from '../../src/libs/ReportUtils';
import ONYXKEYS from '../../src/ONYXKEYS';
import shouldDisplayNewMarkerOnReportAction, {getUnreadMarkerReportAction} from '../../src/pages/inbox/report/shouldDisplayNewMarkerOnReportAction';
import createRandomReportAction from '../utils/collections/reportActions';
import {createRandomReport} from '../utils/collections/reports';
import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';
import * as LHNTestUtils from '../utils/LHNTestUtils';
import {getFakeReportAction} from '../utils/ReportTestUtils';
import {convertToDisplayString, translateLocal} from '../utils/TestHelper';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import wrapOnyxWithWaitForBatchedUpdates from '../utils/wrapOnyxWithWaitForBatchedUpdates';

type TakeControlAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL>;
type TakeControlOriginalMessageFixture = NonNullable<TakeControlAction['originalMessage']>;

type ConciergeAutoSelectDistanceRateAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE>;

type AddCustomUnitRateAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE>;

type UpdateFeatureEnabledAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED>;

type LegacyReportActionFields = {
    message?: string;
    originalMessage?: string;
};

type ExportedToIntegrationAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>;
type CompanyAddressUpdateAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS>;
type UpdateACHAccountAction = ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT>;

function buildTakeControlActionFixture(originalMessage: TakeControlOriginalMessageFixture, message?: TakeControlAction['message']): TakeControlAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
        reportActionID: '1',
        created: '2025-09-29',
        originalMessage,
        ...(message ? {message} : {}),
    };
}

// These specialized policy-change payloads use production types that are not exposed by the generic ReportAction original-message map.
// Keep that map boundary explicit in the test fixtures.
function buildCompanyAddressUpdateActionFixture(originalMessage: CompanyAddressOriginalMessage): CompanyAddressUpdateAction {
    const action: CompanyAddressUpdateAction = {
        actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS,
        reportActionID: '1',
        created: '',
    };
    Object.assign(action, {originalMessage});
    return action;
}

function buildUpdateACHAccountActionFixture(originalMessage: UpdateACHAccountOriginalMessage): UpdateACHAccountAction {
    const action: UpdateACHAccountAction = {
        actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT,
        reportActionID: '1',
        created: '',
    };
    Object.assign(action, {originalMessage});
    return action;
}

function addLegacyReportActionFields(action: ReportAction, fields: LegacyReportActionFields): ReportAction {
    Object.assign(action, fields);
    return action;
}

describe('ReportActionsUtils', () => {
    beforeAll(() =>
        Onyx.init({
            keys: ONYXKEYS,
            evictableKeys: [ONYXKEYS.COLLECTION.REPORT_ACTIONS],
        }),
    );

    beforeEach(() => {
        // Wrap Onyx each onyx action with waitForBatchedUpdates
        wrapOnyxWithWaitForBatchedUpdates(Onyx);
        IntlStore.load(CONST.LOCALES.DEFAULT);
        // Initialize the network key for OfflineWithFeedback
        setHasRadio(true);
        return waitForBatchedUpdates();
    });

    // Clear out Onyx after each test so that each test starts with a clean slate
    afterEach(() => {
        Onyx.clear();
    });

    describe('getSortedReportActions', () => {
        const buildReportActionWithoutCreated = (): ReportAction =>
            createMock<ReportAction>({
                reportActionID: '2962390724708756',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
            });

        const cases: Array<[ReportAction[], ReportAction[]]> = [
            [
                [
                    // This is the highest created timestamp, so should appear last
                    {
                        created: '2022-11-09 22:27:01.825',
                        reportActionID: '8401445780099176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:27:01.600',
                        reportActionID: '6401435781022176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },

                    // These reportActions were created in the same millisecond so should appear ordered by reportActionID
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '2962390724708756',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '1609646094152486',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '1661970171066218',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
                [
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '1609646094152486',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '1661970171066218',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.789',
                        reportActionID: '2962390724708756',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:27:01.600',
                        reportActionID: '6401435781022176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:27:01.825',
                        reportActionID: '8401445780099176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
            ],
            [
                [
                    // Given three reportActions with the same timestamp
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '3',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '2',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
                [
                    // The CREATED action should appear first, then we should sort by reportActionID
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '2',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '1',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2023-01-10 22:25:47.132',
                        reportActionID: '3',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
            ],
            [
                [
                    {
                        created: '2022-11-09 22:27:01.825',
                        reportActionID: '8401445780099176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:27:01.600',
                        reportActionID: '6401435781022176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    // this item has no created field, so it should appear right after CONST.REPORT.ACTIONS.TYPE.CREATED
                    buildReportActionWithoutCreated(),
                    {
                        created: '2022-11-09 22:26:48.889',
                        reportActionID: '1609646094152486',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.989',
                        reportActionID: '1661970171066218',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
                [
                    {
                        created: '2022-11-09 22:27:01.600',
                        reportActionID: '6401435781022176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    buildReportActionWithoutCreated(),
                    {
                        created: '2022-11-09 22:26:48.889',
                        reportActionID: '1609646094152486',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:26:48.989',
                        reportActionID: '1661970171066218',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                    {
                        created: '2022-11-09 22:27:01.825',
                        reportActionID: '8401445780099176',
                        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                        originalMessage: {
                            html: 'Hello world',
                            whisperedTo: [],
                        },
                    },
                ],
            ],
        ];

        test.each(cases)('sorts by created, then actionName, then reportActionID', (input, expectedOutput) => {
            const result = ReportActionsUtils.getSortedReportActions(input);
            expect(result).toStrictEqual(expectedOutput);
        });

        test.each(cases)('in descending order', (input, expectedOutput) => {
            const result = ReportActionsUtils.getSortedReportActions(input, true);
            expect(result).toStrictEqual(expectedOutput.reverse());
        });
    });

    describe('isIOUActionMatchingTransactionList', () => {
        const nonIOUAction = {
            created: '2022-11-13 22:27:01.825',
            reportActionID: '8401445780099176',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            originalMessage: {
                html: 'Hello world',
                whisperedTo: [],
            },
            message: [
                {
                    html: 'Hello world',
                    type: 'Action type',
                    text: 'Action text',
                },
            ],
        };

        it('returns false for non-money request actions when defaultToFalseForNonIOU is true', () => {
            expect(isIOUActionMatchingTransactionList(nonIOUAction, undefined, true)).toBeFalsy();
        });

        it('returns true for non-money request actions when defaultToFalseForNonIOU is false', () => {
            expect(isIOUActionMatchingTransactionList(nonIOUAction, undefined, false)).toBeTruthy();
        });

        it('returns true if no reportTransactionIDs are provided', () => {
            expect(isIOUActionMatchingTransactionList(mockIOUAction)).toBeTruthy();
        });

        it('returns true if action is of excluded type', () => {
            const action = {
                ...mockIOUAction,
                originalMessage: {
                    ...mockOriginalMessage,
                    type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
                },
            };
            expect(isIOUActionMatchingTransactionList(action, ['124', '125', '126'])).toBeTruthy();
        });

        it('returns true if IOUTransactionID matches any provided reportTransactionIDs', () => {
            expect(isIOUActionMatchingTransactionList(mockIOUAction, ['123', '124', mockOriginalMessage.IOUTransactionID])).toBeTruthy();
        });

        it('returns false if IOUTransactionID does not match any provided reportTransactionIDs', () => {
            expect(isIOUActionMatchingTransactionList(mockIOUAction, ['123', '124'])).toBeFalsy();
        });

        it('returns the same result for a Set of reportTransactionIDs as for the array', () => {
            // Given the same transaction IDs as an array and as a Set, because callers that loop over many actions pass a Set
            const matchingIDs = ['123', mockOriginalMessage.IOUTransactionID];
            const otherIDs = ['123', '124'];

            // When matching the IOU action against both forms
            const matchesArray = isIOUActionMatchingTransactionList(mockIOUAction, matchingIDs);
            const matchesSet = isIOUActionMatchingTransactionList(mockIOUAction, new Set(matchingIDs));
            const otherArray = isIOUActionMatchingTransactionList(mockIOUAction, otherIDs);
            const otherSet = isIOUActionMatchingTransactionList(mockIOUAction, new Set(otherIDs));

            // Then the Set gives the same answer as the array in both the matching and the non-matching case
            expect(matchesSet).toBe(matchesArray);
            expect(matchesSet).toBe(true);
            expect(otherSet).toBe(otherArray);
            expect(otherSet).toBe(false);
        });
    });

    describe('getIOUActionsByTransactionID', () => {
        const iouOriginalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(mockIOUAction);
        if (!iouOriginalMessage) {
            throw new Error('Expected the IOU mock action to have an original message');
        }
        const deletedMessage = [{deleted: '2025-11-27 09:06:16.568', type: 'COMMENT', text: ''}];

        const buildIOUAction = (
            reportActionID: string,
            IOUTransactionID: string,
            overrides: Partial<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> = {},
        ): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => ({
            ...mockIOUAction,
            reportActionID,
            originalMessage: {...iouOriginalMessage, IOUTransactionID},
            ...overrides,
        });

        const commentAction = createMock<ReportAction>({
            reportActionID: 'comment',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            originalMessage: {html: 'Hello', whisperedTo: [], IOUTransactionID: 't1'},
        });

        // t1 has a deleted action before a live one, t2 has two live duplicates, t3 has only deleted actions,
        // t4 has a pending delete action before a live one.
        const actions: ReportAction[] = [
            commentAction,
            buildIOUAction('1', 't1', {message: deletedMessage}),
            buildIOUAction('2', 't2'),
            buildIOUAction('3', 't1'),
            buildIOUAction('4', 't2'),
            buildIOUAction('5', 't3', {message: deletedMessage}),
            buildIOUAction('6', 't3', {message: deletedMessage}),
            buildIOUAction('7', 't4', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}),
            buildIOUAction('8', 't4'),
        ];
        const transactionIDs = ['t1', 't2', 't3', 't4', 'missing'];

        it.each([false, true])('matches getIOUActionForTransactionID for every transaction when shouldPreferLiveAction is %s', (shouldPreferLiveAction) => {
            // Given actions with duplicates, deleted and pending delete actions, and a comment carrying an IOUTransactionID,
            // because the index must be a drop-in replacement for looking up each transaction separately

            // When indexing the actions once
            const actionsByTransactionID = ReportActionsUtils.getIOUActionsByTransactionID(actions, shouldPreferLiveAction);

            // Then every transaction maps to the same action the per-transaction lookup returns
            for (const transactionID of transactionIDs) {
                expect(actionsByTransactionID.get(transactionID)).toBe(ReportActionsUtils.getIOUActionForTransactionID(actions, transactionID, shouldPreferLiveAction));
            }
        });

        it('keeps the first matching action when shouldPreferLiveAction is false', () => {
            // Given two actions for t1 where the first one is deleted, because getIOUActionForTransactionID uses find

            // When indexing without preferring live actions
            const actionsByTransactionID = ReportActionsUtils.getIOUActionsByTransactionID(actions);

            // Then the first action wins for each transaction, even the deleted one
            expect(actionsByTransactionID.get('t1')?.reportActionID).toBe('1');
            expect(actionsByTransactionID.get('t2')?.reportActionID).toBe('2');
            expect(actionsByTransactionID.get('t4')?.reportActionID).toBe('7');
        });

        it('prefers the first live action and falls back to the first match when none is live', () => {
            // Given t1 with a deleted then a live action, t3 with only deleted actions and t4 with a pending delete then a live action,
            // because after an undelete a live action and a deleted one can claim the same transaction

            // When indexing with shouldPreferLiveAction
            const actionsByTransactionID = ReportActionsUtils.getIOUActionsByTransactionID(actions, true);

            // Then the live action wins, a pending delete action is not treated as live, and t3 falls back to its first action
            expect(actionsByTransactionID.get('t1')?.reportActionID).toBe('3');
            expect(actionsByTransactionID.get('t2')?.reportActionID).toBe('2');
            expect(actionsByTransactionID.get('t3')?.reportActionID).toBe('5');
            expect(actionsByTransactionID.get('t4')?.reportActionID).toBe('8');
        });

        it('ignores actions that are not money requests', () => {
            // Given only a comment whose original message has an IOUTransactionID, because only IOU actions create expenses

            // When indexing it
            const actionsByTransactionID = ReportActionsUtils.getIOUActionsByTransactionID([commentAction]);

            // Then nothing is indexed
            expect(actionsByTransactionID.size).toBe(0);
        });

        it('gives the same result for a ReportActions object as for an array', () => {
            // Given the same actions keyed by reportActionID, because callers pass Onyx report actions directly
            const actionsObject: ReportActions = {};
            for (const action of actions) {
                actionsObject[action.reportActionID] = action;
            }

            // When indexing the object and the array of its values
            const fromObject = ReportActionsUtils.getIOUActionsByTransactionID(actionsObject, true);
            const fromArray = ReportActionsUtils.getIOUActionsByTransactionID(Object.values(actionsObject), true);

            // Then both indexes are equal, and an empty input gives an empty index
            expect(fromObject).toEqual(fromArray);
            expect(ReportActionsUtils.getIOUActionsByTransactionID(undefined).size).toBe(0);
        });
    });

    describe('getOneTransactionThreadReportAction', () => {
        const IOUReportID = `${ONYXKEYS.COLLECTION.REPORT}REPORT_IOU` as const;
        const IOUTransactionID = `${ONYXKEYS.COLLECTION.TRANSACTION}TRANSACTION_IOU` as const;
        const IOUExpenseTransactionID = `${ONYXKEYS.COLLECTION.TRANSACTION}TRANSACTION_EXPENSE` as const;
        const mockChatReportID = `${ONYXKEYS.COLLECTION.REPORT}${mockChatReport.reportID}` as const;
        const mockedReports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {
            [IOUReportID]: {...mockIOUReport, reportID: IOUReportID},
            [mockChatReportID]: mockChatReport,
        };
        const originalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(mockIOUAction);
        if (!originalMessage) {
            throw new Error('Expected the IOU mock action to have an original message');
        }

        const linkedActionWithChildReportID = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID},
            childReportID: 'existingChildReportID',
        };

        const deletedLinkedActionWithChildReportID: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            ...mockIOUAction,
            message: [{deleted: '2025-11-27 09:06:16.568', type: 'COMMENT', text: ''}],
            originalMessage: {...originalMessage, IOUTransactionID: '123'},
            childReportID: 'existingChildReportID',
        };

        const linkedActionWithoutChildReportID = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID},
            childReportID: undefined,
        };

        // A deleted IOU action that is still pending deletion (e.g. deleted while offline).
        const pendingDeleteLinkedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            ...mockIOUAction,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            message: [{deleted: '2025-11-27 09:06:16.568', type: 'COMMENT', text: ''}],
            originalMessage: {...originalMessage, IOUTransactionID: IOUExpenseTransactionID},
            childReportID: 'pendingDeleteChildReportID',
        };

        const unlinkedAction = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID: IOUExpenseTransactionID},
        };

        const payAction = {
            ...mockIOUAction,
            originalMessage: {
                ...originalMessage,
                IOUTransactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            },
        };

        it('should return action when single IOU action exists', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedActionWithChildReportID], false, [
                IOUTransactionID,
            ]);
            expect(result).toEqual(linkedActionWithChildReportID);
        });

        it('should return undefined when no linked actions exist', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(mockedReports[IOUReportID], mockedReports[mockChatReportID], [unlinkedAction], false, [IOUTransactionID]);
            expect(result).toBeUndefined();
        });

        it('should return undefined when multiple IOU actions exist', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(
                mockedReports[IOUReportID],
                mockedReports[mockChatReportID],
                [linkedActionWithChildReportID, linkedActionWithoutChildReportID],
                false,
                [IOUTransactionID],
            );
            expect(result).toBeUndefined();
        });

        it('should skip PAY actions and return valid IOU action', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(
                mockedReports[IOUReportID],
                mockedReports[mockChatReportID],
                [payAction, linkedActionWithoutChildReportID],
                false,
                [IOUTransactionID],
            );
            expect(result).toEqual(linkedActionWithoutChildReportID);
        });

        it('should return undefined when only PAY actions exist', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(mockedReports[IOUReportID], mockedReports[mockChatReportID], [payAction], false, [IOUTransactionID]);
            expect(result).toBeUndefined();
        });

        it('should return action when single IOU action and deleted IOU action exist', () => {
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(
                mockedReports[IOUReportID],
                mockedReports[mockChatReportID],
                [linkedActionWithChildReportID, deletedLinkedActionWithChildReportID],
                false,
            );
            expect(result).toEqual(linkedActionWithChildReportID);
        });

        it('should count a pending-delete IOU action when offline so the report is no longer treated as a one-transaction report', () => {
            // When offline, a pending-delete IOU action is still counted alongside the valid action,
            // so there are effectively two transactions and the report is not a one-transaction report.
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(
                mockedReports[IOUReportID],
                mockedReports[mockChatReportID],
                [linkedActionWithChildReportID, pendingDeleteLinkedAction],
                true,
            );
            expect(result).toBeUndefined();
        });

        it('should ignore a pending-delete IOU action when online and return the single valid action', () => {
            // When online, a pending-delete IOU action is excluded, leaving exactly one valid action.
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(
                mockedReports[IOUReportID],
                mockedReports[mockChatReportID],
                [linkedActionWithChildReportID, pendingDeleteLinkedAction],
                false,
            );
            expect(result).toEqual(linkedActionWithChildReportID);
        });

        it('should return undefined when the report has more than one visible transaction, even with a single IOU action', () => {
            // Given a single linked IOU action but two visible transactions, because legacy imports can create transactions without IOU actions

            // When looking for the one-transaction thread action
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedActionWithChildReportID], false, [
                IOUTransactionID,
                IOUExpenseTransactionID,
            ]);

            // Then the report is not treated as a one-transaction report
            expect(result).toBeUndefined();
        });

        it('should still return the send money action when there is more than one visible transaction', () => {
            // Given a single Pay action in a DM, because the send money flow is resolved before transactions are counted
            const sendMoneyChildReportID = 'sendMoneyChildReportID';
            const sendMoneyAction = {...payAction, childReportID: sendMoneyChildReportID};
            const dmChatReport = {...mockChatReport, chatType: undefined, parentReportID: undefined, parentReportActionID: undefined};

            // When looking for the one-transaction thread action with two visible transactions
            const result = ReportActionsUtils.getOneTransactionThreadReportAction(mockedReports[IOUReportID], dmChatReport, [sendMoneyAction], false, [
                IOUTransactionID,
                IOUExpenseTransactionID,
            ]);

            // Then the send money action is still returned
            expect(result?.childReportID).toBe(sendMoneyChildReportID);
        });

        describe('getTransactionThreadReportIDFromAction', () => {
            it('should return the childReportID of the action', () => {
                expect(getTransactionThreadReportIDFromAction(linkedActionWithChildReportID)).toEqual('existingChildReportID');
            });

            it('should return CONST.FAKE_REPORT_ID when the action has no childReportID, because the transaction thread is not always created optimistically', () => {
                expect(getTransactionThreadReportIDFromAction(linkedActionWithoutChildReportID)).toEqual(CONST.FAKE_REPORT_ID);
            });

            it('should return undefined when there is no action', () => {
                expect(getTransactionThreadReportIDFromAction(undefined)).toBeUndefined();
            });

            it('should produce the same reportID as getOneTransactionThreadReportID for the same inputs', () => {
                // getOneTransactionThreadReportID is defined in terms of this helper, so callers that already hold the
                // action can derive the ID from it instead of re-running the O(n) scan over the report actions.
                const args: Parameters<typeof getOneTransactionThreadReportID> = [
                    mockedReports[IOUReportID],
                    mockedReports[mockChatReportID],
                    [linkedActionWithChildReportID],
                    false,
                    [IOUTransactionID],
                ];

                expect(getTransactionThreadReportIDFromAction(ReportActionsUtils.getOneTransactionThreadReportAction(...args))).toEqual(getOneTransactionThreadReportID(...args));
            });
        });
    });

    describe('getOneTransactionThreadReportID', () => {
        const IOUReportID = `${ONYXKEYS.COLLECTION.REPORT}REPORT_IOU` as const;
        const IOUTransactionID = `${ONYXKEYS.COLLECTION.TRANSACTION}TRANSACTION_IOU` as const;
        const IOUExpenseTransactionID = `${ONYXKEYS.COLLECTION.TRANSACTION}TRANSACTION_EXPENSE` as const;
        const mockChatReportID = `${ONYXKEYS.COLLECTION.REPORT}${mockChatReport.reportID}` as const;
        const mockedReports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {
            [IOUReportID]: {...mockIOUReport, reportID: IOUReportID},
            [mockChatReportID]: mockChatReport,
        };

        const originalMessage = getOriginalMessage<typeof CONST.REPORT.ACTIONS.TYPE.IOU>(mockIOUAction);
        if (!originalMessage) {
            throw new Error('Expected the IOU mock action to have an original message');
        }
        const linkedCreateAction = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID},
        };

        const linkedCreateActionWithoutChildReportID = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID},
            childReportID: undefined,
        };

        const unlinkedCreateAction = {
            ...mockIOUAction,
            originalMessage: {...originalMessage, IOUTransactionID: IOUExpenseTransactionID},
        };

        const linkedDeleteAction = {
            ...mockIOUAction,
            originalMessage: {
                ...originalMessage,
                IOUTransactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.DELETE,
            },
        };

        const linkedPayAction = {
            ...mockIOUAction,
            originalMessage: {
                ...originalMessage,
                IOUTransactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
            },
        };

        const linkedPayActionWithIOUDetails = {
            ...mockIOUAction,
            originalMessage: {
                ...originalMessage,
                IOUTransactionID,
                type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                IOUDetails: {
                    amount: originalMessage?.amount,
                    currency: originalMessage?.currency,
                },
            },
        };

        // A deleted IOU action that is still pending deletion (e.g. deleted while offline).
        const pendingDeleteAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> = {
            ...mockIOUAction,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            message: [{deleted: '2025-11-27 09:06:16.568', type: 'COMMENT', text: ''}],
            originalMessage: {...originalMessage, IOUTransactionID: IOUExpenseTransactionID},
        };

        it('should return the childReportID for a valid single IOU action', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedCreateAction], false, [IOUTransactionID]);
            expect(result).toEqual(linkedCreateAction.childReportID);
        });

        it('should return the childReportID for a bill with one expense', () => {
            // Given a bill with one expense, which should look like a one-expense report
            const billReport = {...mockedReports[IOUReportID], type: CONST.REPORT.TYPE.BILL, transactionCount: 1};

            // When we look for the bill's only expense thread
            const result = getOneTransactionThreadReportID(billReport, mockedReports[mockChatReportID], [linkedCreateAction], false, [IOUTransactionID]);

            // Then the bill opens that expense like a one-expense report
            expect(result).toEqual(linkedCreateAction.childReportID);
        });

        it.each([0, 2, undefined])('should return undefined for a bill whose expense count from the server is %s', (transactionCount) => {
            // Given a bill whose loaded actions show one expense, but whose count from the server isn't one,
            // because the other actions haven't loaded or the count is unknown
            const billReport = {...mockedReports[IOUReportID], type: CONST.REPORT.TYPE.BILL, transactionCount};

            // When we look for the bill's only expense thread
            const result = getOneTransactionThreadReportID(billReport, mockedReports[mockChatReportID], [linkedCreateAction], false, [IOUTransactionID]);

            // Then the bill doesn't merge with one expense, so it never shows a single expense of a bill with several
            expect(result).toBeUndefined();
        });

        it('should return CONST.FAKE_REPORT_ID when action exists but childReportID is undefined', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedCreateActionWithoutChildReportID], false, [IOUTransactionID]);
            expect(result).toEqual(CONST.FAKE_REPORT_ID);
        });

        it('should return undefined for action with a transaction that is not linked to it', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [unlinkedCreateAction], false, [IOUTransactionID]);
            expect(result).toBeUndefined();
        });

        it('should return undefined if multiple IOU actions are present', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedCreateAction, linkedCreateAction], false, [IOUTransactionID]);
            expect(result).toBeUndefined();
        });

        it('should skip actions where original message type is PAY', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedPayAction, linkedCreateAction], false, [IOUTransactionID]);
            expect(result).toEqual(linkedCreateAction.childReportID);
        });

        it('should return the childReportID if original message type is PAY with IOUDetails', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedPayActionWithIOUDetails], false, [IOUTransactionID]);
            expect(result).toEqual(linkedPayActionWithIOUDetails.childReportID);
        });

        it('should return undefined if no valid IOU actions are present', () => {
            const result = getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [unlinkedCreateAction, linkedDeleteAction, linkedPayAction], false, [
                IOUTransactionID,
            ]);
            expect(result).toBeUndefined();
        });

        it('should respect the offline argument for a pending-delete IOU action', () => {
            // Offline: the pending-delete action is counted, so there are two transactions and this is not a one-transaction report.
            expect(getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedCreateAction, pendingDeleteAction], true)).toBeUndefined();
            // Online: the pending-delete action is excluded, leaving a single valid action.
            expect(getOneTransactionThreadReportID(mockedReports[IOUReportID], mockedReports[mockChatReportID], [linkedCreateAction, pendingDeleteAction], false)).toEqual(
                linkedCreateAction.childReportID,
            );
        });
    });

    describe('getSortedReportActionsForDisplay', () => {
        it('lists a whisper only for the account it is whispered to', () => {
            const WHISPER_TARGET_ACCOUNT_ID = 959;
            const whisper: ReportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '9590',
                reportID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [{html: 'whisper', type: 'COMMENT', text: 'whisper', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            };

            // Given a report whose only action is a comment whispered to one account
            // When the visible actions are sorted for display for a given account
            const getListedIDsFor = (accountID: number) =>
                ReportActionsUtils.getSortedReportActionsForDisplay([whisper], true, false, undefined, undefined, accountID).map((action) => action.reportActionID);

            // Then the whisper's target gets the whisper
            expect(getListedIDsFor(WHISPER_TARGET_ACCOUNT_ID)).toEqual([whisper.reportActionID]);

            // Then anyone else does not, because the whisper is targeted to someone else
            expect(getListedIDsFor(WHISPER_TARGET_ACCOUNT_ID + 1)).toEqual([]);
        });

        it('should filter out non-whitelisted actions', () => {
            const input: ReportAction[] = [
                {
                    created: '2022-11-13 22:27:01.825',
                    reportActionID: '8401445780099176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-12 22:27:01.825',
                    reportActionID: '6401435781022176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-11 22:27:01.825',
                    reportActionID: '2962390724708756',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {
                        amount: 0,
                        currency: 'USD',
                        type: 'split', // change to const
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-10 22:27:01.825',
                    reportActionID: '1609646094152486',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.RENAMED,
                    originalMessage: {
                        html: 'Hello world',
                        lastModified: '2022-11-10 22:27:01.825',
                        oldName: 'old name',
                        newName: 'new name',
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-09 22:27:01.825',
                    reportActionID: '8049485084562457',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                    originalMessage: {},
                    message: [{html: 'updated the Approval Mode from "Submit and Approve" to "Submit and Close"', type: 'Action type', text: 'Action text'}],
                },
                {
                    created: '2022-11-08 22:27:06.825',
                    reportActionID: '1661970171066216',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
                    originalMessage: {
                        paymentType: 'ACH',
                    },
                    message: [{html: 'Waiting for the bank account', type: 'Action type', text: 'Action text'}],
                },
                {
                    created: '2022-11-06 22:27:08.825',
                    reportActionID: '1661970171066220',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.TASK_EDITED,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [{html: 'I have changed the task', type: 'Action type', text: 'Action text'}],
                },
            ];

            // Expected output should have the `CREATED` action at last
            const expectedOutput: ReportAction[] = [...input.slice(0, 1), ...input.slice(2), input[1]];

            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, true);
            expect(result).toStrictEqual(expectedOutput);
        });

        it('should not show moved transaction system message when expense is moved from personal space', () => {
            const movedTransactionAction: ReportAction = {
                created: '2022-11-13 22:27:01.825',
                reportActionID: '8401445780099177',
                reportID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                originalMessage: {
                    fromReportID: CONST.REPORT.UNREPORTED_REPORT_ID,
                    toReportID: '123',
                },
            };

            const addCommentAction: ReportAction = {
                created: '2022-11-12 22:27:01.825',
                reportActionID: '6401435781022176',
                reportID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: [
                    {
                        html: 'Hello world',
                        type: 'Action type',
                        text: 'Action text',
                    },
                ],
            };

            const input: ReportAction[] = [movedTransactionAction, addCommentAction];
            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, true);

            expect(result).toStrictEqual([addCommentAction]);
        });

        it('should filter out closed actions', () => {
            const input: ReportAction[] = [
                {
                    created: '2022-11-13 22:27:01.825',
                    reportActionID: '8401445780099176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-12 22:27:01.825',
                    reportActionID: '6401435781022176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-11 22:27:01.825',
                    reportActionID: '2962390724708756',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    originalMessage: {
                        amount: 0,
                        currency: 'USD',
                        type: 'split', // change to const
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-10 22:27:01.825',
                    reportActionID: '1609646094152486',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.RENAMED,
                    originalMessage: {
                        html: 'Hello world',
                        lastModified: '2022-11-10 22:27:01.825',
                        oldName: 'old name',
                        newName: 'new name',
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-09 22:27:01.825',
                    reportActionID: '1661970171066218',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                    originalMessage: {
                        policyName: 'default', // change to const
                        reason: 'default', // change to const
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
            ];

            // Expected output should have the `CREATED` action at last and `CLOSED` action removed
            const expectedOutput: ReportAction[] = [...input.slice(0, 1), ...input.slice(2, -1), input[1]];

            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, true);
            expect(result).toStrictEqual(expectedOutput);
        });

        it('should filter out deleted, non-pending comments', () => {
            const input: ReportAction[] = [
                {
                    created: '2022-11-13 22:27:01.825',
                    reportActionID: '8401445780099176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [
                        {
                            html: 'Hello world',
                            type: 'Action type',
                            text: 'Action text',
                        },
                    ],
                },
                {
                    created: '2022-11-12 22:27:01.825',
                    reportActionID: '8401445780099175',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [{html: '', type: 'Action type', text: 'Action text'}],
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
                {
                    created: '2022-11-11 22:27:01.825',
                    reportActionID: '8401445780099174',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: 'Hello world',
                        whisperedTo: [],
                    },
                    message: [{html: '', type: 'Action type', text: 'Action text'}],
                },
            ];
            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, true);
            input.pop();
            expect(result).toStrictEqual(input);
        });

        it('should filter actionable whisper actions e.g. "join", "create room" when room is archived', () => {
            // Given several different action types, including actionable whispers for creating, inviting and joining rooms, as well as non-actionable whispers
            // - ADD_COMMENT
            // - ACTIONABLE_REPORT_MENTION_WHISPER
            // - ACTIONABLE_MENTION_WHISPER
            const input: ReportAction[] = [
                {
                    created: '2024-11-19 08:04:13.728',
                    reportActionID: '1607371725956675966',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: '<mention-user accountID="18414674"/>',
                        whisperedTo: [],
                        lastModified: '2024-11-19 08:04:13.728',
                        mentionedAccountIDs: [18301266],
                    },
                    message: [
                        {
                            html: '<mention-user accountID="18414674"/>',
                            text: '@as',
                            type: 'COMMENT',
                            whisperedTo: [],
                        },
                    ],
                },
                {
                    created: '2024-11-19 08:00:14.352',
                    reportActionID: '4655978522337302598',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: '#join',
                        whisperedTo: [],
                        lastModified: '2024-11-19 08:00:14.352',
                    },
                    message: [
                        {
                            html: '#join',
                            text: '#join',
                            type: 'COMMENT',
                            whisperedTo: [],
                        },
                    ],
                },
                {
                    created: '2022-11-09 22:27:01.825',
                    reportActionID: '8049485084562457',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                    originalMessage: {
                        lastModified: '2024-11-19 08:00:14.353',
                        mentionedAccountIDs: [],
                        whisperedTo: [18301266],
                    },
                    message: {
                        html: "Heads up, <mention-report>#join</mention-report> doesn't exist yet. Do you want to create it?",
                        text: "Heads up, #join doesn't exist yet. Do you want to create it?",
                        type: 'COMMENT',
                        whisperedTo: [18301266],
                    },
                },

                {
                    created: '2022-11-12 22:27:01.825',
                    reportActionID: '6401435781022176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                    originalMessage: {
                        inviteeAccountIDs: [18414674],
                        lastModified: '2024-11-19 08:04:25.813',
                        whisperedTo: [18301266],
                    },
                    message: [
                        {
                            html: "Heads up, <mention-user accountID=18414674></mention-user> isn't a member of this room.",
                            text: "Heads up,  isn't a member of this room.",
                            type: 'COMMENT',
                        },
                    ],
                },
            ];

            // When the report actions are sorted for display with the second parameter (canUserPerformWriteAction) set to false (to simulate a report that has been archived)
            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, false);
            // The output should correctly filter out the actionable whisper types for "join," "invite," and "create room" because the report is archived.
            // Taking these actions not only doesn't make sense from a UX standpoint,  but also leads to server errors since such actions are not possible.
            const expectedOutput: ReportAction[] = input.filter(
                (action) =>
                    action.actionName !== CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER &&
                    action.actionName !== CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST &&
                    action.actionName !== CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
            );

            expect(result).toStrictEqual(expectedOutput);
        });

        it('should filter out ACTIONABLE_MENTION_WHISPER when originalMessage.deleted is set', () => {
            // Given an ADD_COMMENT and an ACTIONABLE_MENTION_WHISPER whose originalMessage.deleted is set.
            // The backend sets this field when the parent comment is deleted (cascade deletion).
            // This test verifies that the frontend correctly hides the whisper when it receives that field.
            const input: ReportAction[] = [
                {
                    created: '2024-11-19 08:04:13.728',
                    reportActionID: '1607371725956675966',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    originalMessage: {
                        html: '<mention-user accountID="18414674"/>',
                        whisperedTo: [],
                        lastModified: '2024-11-19 08:04:13.728',
                    },
                    message: [
                        {
                            html: '<mention-user accountID="18414674"/>',
                            text: '@someone',
                            type: 'COMMENT',
                            whisperedTo: [],
                        },
                    ],
                },
                {
                    created: '2024-11-19 08:04:13.730',
                    reportActionID: '6401435781022176',
                    reportID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                    originalMessage: {
                        inviteeAccountIDs: [18414674],
                        lastModified: '2024-11-19 08:04:25.813',
                        whisperedTo: [18301266],
                        deleted: '2024-11-19 08:04:27.000',
                    },
                    message: [
                        {
                            html: "Heads up, <mention-user accountID=18414674></mention-user> isn't a member of this room.",
                            text: "Heads up,  isn't a member of this room.",
                            type: 'COMMENT',
                        },
                    ],
                },
            ];

            // When sorted for display with write access enabled
            const result = ReportActionsUtils.getSortedReportActionsForDisplay(input, true);

            // Then the whisper with deleted set should be filtered out, leaving only the ADD_COMMENT
            expect(result).toStrictEqual([input.at(0)]);
        });
    });

    describe('hasRequestFromCurrentAccount', () => {
        const currentUserAccountID = 1242;
        const deletedIOUReportID = '2';
        const activeIOUReportID = '3';

        const deletedIOUReportAction: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '22',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            message: [
                {
                    deleted: '2025-07-15 09:06:16.568',
                    html: '',
                    isDeletedParentAction: false,
                    isEdited: true,
                    text: '',
                    type: 'COMMENT',
                },
            ],
        };

        const activeIOUReportAction: ReportAction = {
            ...LHNTestUtils.getFakeReportAction(),
            reportActionID: '33',
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            actorAccountID: currentUserAccountID,
            message: [
                {
                    deleted: '',
                    html: '$87.00 expense',
                    isDeletedParentAction: false,
                    isEdited: true,
                    text: '',
                    type: 'COMMENT',
                },
            ],
        };

        beforeEach(() => {
            const updates: ReportActionsCollectionDataSet = {
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${deletedIOUReportID}`]: {[deletedIOUReportAction.reportActionID]: deletedIOUReportAction},
                [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${activeIOUReportID}`]: {[activeIOUReportAction.reportActionID]: activeIOUReportAction},
            };
            return Onyx.multiSet(updates).then(waitForBatchedUpdates);
        });

        it('should return false for a deleted IOU report action', () => {
            const result = ReportActionsUtils.hasRequestFromCurrentAccount({reportID: deletedIOUReportID} as Report, currentUserAccountID);
            expect(result).toBe(false);
        });

        it('should return true for an active IOU report action', () => {
            const result = ReportActionsUtils.hasRequestFromCurrentAccount({reportID: activeIOUReportID} as Report, currentUserAccountID);
            expect(result).toBe(true);
        });

        it('should return true for a report that has transactions from both sides when reportActions are unloaded', async () => {
            const unloadedActionsReportID = '5';
            const iouReport = {
                type: CONST.REPORT.TYPE.IOU,
                reportID: unloadedActionsReportID,
            };
            const transactionFromCurrentUser = {
                ...createRandomTransaction(1),
                reportID: unloadedActionsReportID,
                amount: -100,
            };
            const transactionFromOtherUser = {
                ...createRandomTransaction(2),
                reportID: unloadedActionsReportID,
                amount: 500,
            };

            // When: there are non-deleted transactions from both
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionFromCurrentUser.transactionID}`, transactionFromCurrentUser);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionFromOtherUser.transactionID}`, transactionFromOtherUser);

            // Then: should return true
            let result = ReportActionsUtils.hasRequestFromCurrentAccount(iouReport, currentUserAccountID);
            expect(result).toBe(true);

            // When: all transactions from the current user account have been deleted
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionFromCurrentUser.transactionID}`, {
                ...transactionFromCurrentUser,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            });

            // Then: should return false
            result = ReportActionsUtils.hasRequestFromCurrentAccount(iouReport, currentUserAccountID);
            expect(result).toBe(false);
        });

        it('should use explicit allReports parameter when provided and reportActions are unloaded', async () => {
            const unloadedActionsReportID = '6';
            const iouReport = {
                type: CONST.REPORT.TYPE.IOU,
                reportID: unloadedActionsReportID,
            };
            const transactionFromCurrentUser = {
                ...createRandomTransaction(1),
                reportID: unloadedActionsReportID,
                amount: -100,
            };
            const transactionFromOtherUser = {
                ...createRandomTransaction(2),
                reportID: unloadedActionsReportID,
                amount: 500,
            };

            // Set up transactions
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionFromCurrentUser.transactionID}`, transactionFromCurrentUser);
            await Onyx.set(`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionFromOtherUser.transactionID}`, transactionFromOtherUser);

            // Pass report explicitly instead of relying on Onyx state
            const result = ReportActionsUtils.hasRequestFromCurrentAccount(iouReport, currentUserAccountID);
            expect(result).toBe(true);
        });
    });

    describe('getLastVisibleAction', () => {
        it('should return the last visible action for a report', () => {
            const report: Report = {
                ...LHNTestUtils.getFakeReport([8401445480599174, 9401445480599174], 3, true),
                reportID: '1',
            };
            const action: ReportAction = {
                ...LHNTestUtils.getFakeReportAction('email1@test.com', 3),
                created: '2023-08-01 16:00:00',
                reportActionID: 'action1',
                reportID: '1',
                actionName: 'ADDCOMMENT',
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
            };
            const action2: ReportAction = {
                ...LHNTestUtils.getFakeReportAction('email2@test.com', 3),
                created: '2023-08-01 18:00:00',
                reportActionID: 'action2',
                reportID: '1',
                actionName: 'ADDCOMMENT',
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
            };
            return (
                waitForBatchedUpdates()
                    // When Onyx is updated with the data and the sidebar re-renders
                    .then(() => {
                        const reportDataSet: ReportCollectionDataSet = {
                            [`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`]: report,
                        };
                        const actionDataSet: ReportActionsCollectionDataSet = {
                            [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`]: {[action.reportActionID]: action, [action2.reportActionID]: action2},
                        };
                        return Onyx.multiSet({...reportDataSet, ...actionDataSet});
                    })
                    .then(
                        () =>
                            new Promise<void>((resolve) => {
                                const connection = Onyx.connect({
                                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`,
                                    callback: () => {
                                        connection.unsubscribe();
                                        const res = ReportActionsUtils.getLastVisibleAction(report.reportID);
                                        expect(res).toEqual(action2);
                                        resolve();
                                    },
                                });
                            }),
                    )
            );
        });

        it('keeps the first action when timestamps and IDs tie', () => {
            // Given two distinct stored actions with equal ordering fields
            const first = {...LHNTestUtils.getFakeReportAction('first@test.com', 3), reportID: 'tie', reportActionID: 'same', actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT};
            const second = {...first, actorAccountID: 123};
            const actions = {[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}tie`]: {first, second}};

            // When selecting the newest visible action in insertion order
            const result = ReportActionsUtils.getLastVisibleAction('tie', true, {}, actions);

            // Then the original first-match tie behavior is preserved
            expect(result).toBe(first);
        });

        it('should skip a whisper that targets somebody else when picking the last visible action', async () => {
            const reportID = '90210';
            const comment: ReportAction = {
                ...LHNTestUtils.getFakeReportAction('email1@test.com', 3),
                created: '2023-08-01 16:00:00',
                reportActionID: 'comment1',
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
            };
            const whisperTargetAccountID = 100;
            const whisper: ReportAction = {
                ...LHNTestUtils.getFakeReportAction('email2@test.com', 3),
                created: '2023-08-01 18:00:00',
                reportActionID: 'whisper1',
                reportID,
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER,
                message: [
                    {
                        type: 'COMMENT',
                        html: 'Do you want to invite them?',
                        text: 'Do you want to invite them?',
                        whisperedTo: [whisperTargetAccountID],
                    },
                ],
                originalMessage: {
                    inviteeAccountIDs: [1],
                    whisperedTo: [whisperTargetAccountID],
                },
            };

            // Given a report whose newest action is a whisper targeted at a single account
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {[comment.reportActionID]: comment, [whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();

            // When the user is the one the whisper targets, the whisper is the last visible action
            expect(ReportActionsUtils.getLastVisibleAction(reportID, true, {}, undefined, undefined, whisperTargetAccountID)?.reportActionID).toBe(whisper.reportActionID);

            // When the whisper targets somebody else, it is invisible and the older comment wins
            expect(ReportActionsUtils.getLastVisibleAction(reportID, true, {}, undefined, undefined, whisperTargetAccountID + 1)?.reportActionID).toBe(comment.reportActionID);
        });
    });

    describe('getLastVisibleMessage', () => {
        const REPORT_ID = '90301';
        const WHISPER_TARGET_ACCOUNT_ID = 111;

        const comment: ReportAction = {
            ...LHNTestUtils.getFakeReportAction('email1@test.com', 3),
            created: '2026-12-01 10:00:00.000',
            reportActionID: 'visibleMessageComment',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            message: [{type: 'COMMENT', html: 'Older comment', text: 'Older comment'}],
            originalMessage: {html: 'Older comment'},
        };

        /** Newer than `comment`, and only the whispered-to account can see it. */
        const whisper: ReportAction = {
            ...LHNTestUtils.getFakeReportAction('email2@test.com', 3),
            created: '2026-12-01 12:00:00.000',
            reportActionID: 'visibleMessageWhisper',
            reportID: REPORT_ID,
            actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
            message: [{type: 'COMMENT', html: 'changed the amount', text: 'changed the amount', whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]}],
            originalMessage: {whisperedTo: [WHISPER_TARGET_ACCOUNT_ID]},
        };

        beforeEach(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, {[comment.reportActionID]: comment, [whisper.reportActionID]: whisper});
            await waitForBatchedUpdates();
        });

        it.each([WHISPER_TARGET_ACCOUNT_ID, WHISPER_TARGET_ACCOUNT_ID + 1])('reuses the last visible action for the rollback preview of account %s', (accountID) => {
            // Given a newer whisper that only the targeted account can see
            const expectedMessage = ReportActionsUtils.getLastVisibleMessage(REPORT_ID, undefined, {}, undefined, undefined, accountID);

            // When sending passes the action it already resolved for the same account
            const lastVisibleAction = ReportActionsUtils.getLastVisibleAction(REPORT_ID, undefined, {}, undefined, undefined, accountID);
            const result = ReportActionsUtils.getLastVisibleMessage(REPORT_ID, undefined, {}, lastVisibleAction, undefined, accountID);

            // Then the rollback preview matches a fresh lookup, so the second scan is unnecessary
            expect(result).toEqual(expectedMessage);
        });

        it('should take the message from the whisper when the user is the one it targets', () => {
            // Given a report whose newest action is a whisper aimed at the user
            // When the last visible message is resolved for that user
            const result = ReportActionsUtils.getLastVisibleMessage(REPORT_ID, true, {}, undefined, undefined, WHISPER_TARGET_ACCOUNT_ID);

            // Then the whisper supplies the message
            expect(result.lastMessageText).toBe('changed the amount');
        });

        it('should skip the whisper and fall back to the older comment when it targets somebody else', () => {
            // Given the same report, seen by an account the whisper does not target
            // When the last visible message is resolved for that account
            const result = ReportActionsUtils.getLastVisibleMessage(REPORT_ID, true, {}, undefined, undefined, WHISPER_TARGET_ACCOUNT_ID + 1);

            // Then the whisper is invisible and the older comment supplies the message
            expect(result.lastMessageText).toBe('Older comment');
        });
    });

    describe('getExportIntegrationActionFragments', () => {
        function buildExportedToIntegrationAction(label: string, nonReimbursableUrls: string[], reimbursableUrls: string[] = []): ExportedToIntegrationAction {
            const action: ExportedToIntegrationAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                reportActionID: '1',
                reportID: '123',
                created: '2026-05-15 10:00:00.000',
                message: [],
            };
            const originalMessage: OriginalMessageExportIntegration = {
                label,
                lastModified: '2026-05-15 10:00:00.000',
                nonReimbursableUrls,
                reimbursableUrls,
            };
            // The OldDot map intersects this payload with an action wrapper, so keep the mismatch at this fixture boundary.
            Object.assign(action, {originalMessage});
            return action;
        }

        it('uses the stored IES label for a pending export', () => {
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE, []);
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

            expect(ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action)).toEqual([
                {text: `started exporting this report to ${CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE}...`, url: ''},
            ]);
        });

        it('says a Mark as exported queued offline already marked the report', () => {
            // Given a Mark as exported to Odoo made offline, so its action is still pending
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.ODOO, []);
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
            Object.assign(action, {originalMessage: {...ReportActionsUtils.getOriginalMessage(action), markedManually: true}});

            // When the export message is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then it says the report was marked as exported, because marking doesn't start an export in Odoo
            expect(fragments).toEqual([{text: `marked this report as manually exported to ${CONST.EXPORT_LABELS.ODOO}.`, url: ''}]);
        });

        it.each([CONST.EXPORT_LABELS.INTACCT, CONST.EXPORT_LABELS.SAGE_INTACCT, CONST.EXPORT_LABELS.QBD])('does not link ID-based %s company card export records', (label) => {
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, buildExportedToIntegrationAction(label, ['SI-123', 'SI-456']));

            expect(fragments).toEqual([
                {text: `exported to ${label}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: ''},
            ]);
        });

        it('says an export that created no record found the existing one', () => {
            // Given a NetSuite export whose expense report already existed, so NetSuite kept the earlier record
            const reimbursableUrl = 'https://system.netsuite.com/app/accounting/transactions/exprept.nl?id=5512';
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, [], [reimbursableUrl]);
            Object.assign(action, {originalMessage: {...ReportActionsUtils.getOriginalMessage(action), didReuseExistingRecords: true}});

            // When the export message is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then it links the existing record and does not say a record was created
            expect(fragments).toEqual([
                {text: `exported to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite}`, url: ''},
                {text: 'and found the existing record for', url: ''},
                {text: 'out-of-pocket expenses.', url: reimbursableUrl},
            ]);
        });

        it('keeps URL-based company card export records linked', () => {
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(
                translateLocal,
                buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero, ['1', '2']),
            );

            expect(fragments).toEqual([
                {text: `exported to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: 'https://go.xero.com/Bank/BankAccounts.aspx'},
            ]);
        });

        it('keeps QuickBooks Online company card export records linked', () => {
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, buildExportedToIntegrationAction(CONST.EXPORT_LABELS.QBO, ['1', '2']));

            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.QBO}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: 'https://qbo.intuit.com/app/expenses'},
            ]);
        });

        it('links several Digits card transactions to their Digits ledger', () => {
            // Given a Digits export that created a ledger transaction for each of two company card expenses
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.DIGITS, [
                'https://my.digits.com/@acme/transactions/ledger/txn-1',
                'https://my.digits.com/@acme/transactions/ledger/txn-2',
            ]);

            // When the export confirmation is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the company card link opens the company's Digits ledger instead of falling back to QuickBooks Online
            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.DIGITS}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: 'https://my.digits.com/@acme/transactions/ledger'},
            ]);
        });

        it('links several Odoo card journal entries to their Odoo journal entries list', () => {
            // Given an Odoo export that created a journal entry for each of two company card expenses
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.ODOO, ['https://acme.odoo.com/odoo/journal-entries/101', 'https://acme.odoo.com/odoo/journal-entries/102']);

            // When the export confirmation is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the company card link opens the Odoo journal entries list instead of falling back to QuickBooks Online
            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.ODOO}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: 'https://acme.odoo.com/odoo/journal-entries'},
            ]);
        });

        it('links several COUNT card transactions to their COUNT list instead of QuickBooks Online', () => {
            // Given a COUNT export that created a record for each of two company card expenses
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.COUNT, ['https://app.getcount.com/transactions/txn-1', 'https://app.getcount.com/transactions/txn-2']);

            // When the export confirmation is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the company card link opens the COUNT list the records are in, instead of falling back to QuickBooks Online
            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.COUNT}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'company card expenses', url: 'https://app.getcount.com/transactions'},
            ]);
        });

        it('does not link Business Central export record IDs', () => {
            // Given an export with one out-of-pocket record and multiple company card records stored as IDs
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.BUSINESS_CENTRAL, ['card-record-1', 'card-record-2'], ['reimbursable-record-1']);

            // When the export confirmation is formatted
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then both expense types remain visible without links to an unrelated accounting system
            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.BUSINESS_CENTRAL}`, url: ''},
                {text: 'and successfully created a record for', url: ''},
                {text: 'out-of-pocket expenses', url: ''},
                {text: 'and', url: ''},
                {text: 'company card expenses', url: ''},
            ]);
        });

        it('ends a single out-of-pocket expense link with a period by default', () => {
            // Given an export action whose only link is a single reimbursable expense URL
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, [], ['https://system.netsuite.com/1']);

            // When the fragments are built with default options
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the link text owns the sentence-ending period, because nothing else follows it
            expect(fragments.at(-1)).toEqual({text: 'out-of-pocket expenses.', url: 'https://system.netsuite.com/1'});
        });

        it('omits the trailing period when the caller appends its own punctuation', () => {
            // Given the same single out-of-pocket export action
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, [], ['https://system.netsuite.com/1']);

            // When the HTML is built with shouldOmitTrailingPeriod set, as ExportIntegration does before appending the "Explain" link
            const html = ReportActionsUtils.getExportIntegrationMessageHTML(translateLocal, action, undefined, true);

            // Then no period is baked into the link, so prefixing `AskToExplain` cannot produce a double period
            expect(html).toBe(
                `exported to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite} and successfully created a record for <a href="https://system.netsuite.com/1">out-of-pocket expenses</a>`,
            );
        });

        it('adds no dropped-fields fragment when droppedFields is absent', () => {
            // Given a standard NetSuite export with no droppedFields on the original message
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, [], ['https://system.netsuite.com/1']);

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then no dropped-fields note is appended
            expect(fragments.every((f) => !f.text.includes('ignored'))).toBe(true);
        });

        it('maps a well-known NetSuite field name to its display label in the dropped-fields fragment', () => {
            // Given a NetSuite export where the isBillable field was silently dropped
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: 'Unknown field name isBillable. The field does not exist on this record instance.',
                },
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the last fragment uses the singular message with the user-friendly display name "Billable"
            expect(fragments.at(-1)).toEqual({
                text: `NetSuite ignored this field because it isn't on your transaction form: Billable. To include it in future exports, show it on your <a href="${CONST.POLICY.CONNECTIONS.NETSUITE.FAQ_URL}">preferred form</a> in NetSuite. If this record needs the value, add it in NetSuite now.`,
                url: '',
                isHtml: true,
            });
        });

        it('shows a custom segment field name unchanged in the dropped-fields fragment', () => {
            // Given a NetSuite export where a custom body segment field was silently dropped
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: 'Unknown field name custbody_qa_project. The field does not exist on this record instance.',
                }, // cspell:ignore custbody
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the singular message shows the raw NetSuite field ID as-is
            expect(fragments.at(-1)).toEqual({
                text: `NetSuite ignored this field because it isn't on your transaction form: custbody_qa_project. To include it in future exports, show it on your <a href="${CONST.POLICY.CONNECTIONS.NETSUITE.FAQ_URL}">preferred form</a> in NetSuite. If this record needs the value, add it in NetSuite now.`, // cspell:ignore custbody
                url: '',
                isHtml: true,
            });
        });

        it('joins multiple dropped field names with a comma', () => {
            // Given a NetSuite export where two fields were dropped across two Journal Entries
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields:
                        'Unknown field name isBillable. The field does not exist on this record instance. Unknown field name location. The field does not exist on this record instance.',
                },
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then both display names appear, joined by ", "
            expect(fragments.at(-1)).toEqual({
                text: `NetSuite ignored these fields because they aren't on your transaction form: Billable, Location. To include them in future exports, show them on your <a href="${CONST.POLICY.CONNECTIONS.NETSUITE.FAQ_URL}">preferred form</a> in NetSuite. If this record needs the values, add them in NetSuite now.`,
                url: '',
                isHtml: true,
            });
        });

        it('passes an unparseable droppedFields value through as-is', () => {
            // Given a NetSuite export where the validation header has an unrecognized format
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            const rawHeader = 'Some unexpected validation message.';
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: rawHeader,
                },
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then the raw header text is used directly in the note
            expect(fragments.at(-1)).toEqual({
                text: `NetSuite ignored these fields because they aren't on your transaction form: ${rawHeader}. To include them in future exports, show them on your <a href="${CONST.POLICY.CONNECTIONS.NETSUITE.FAQ_URL}">preferred form</a> in NetSuite. If this record needs the values, add them in NetSuite now.`,
                url: '',
                isHtml: true,
            });
        });

        it('adds no dropped-fields fragment when the label is not NetSuite', () => {
            // Given a non-NetSuite export that happens to have a droppedFields value
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero, []);
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: 'Unknown field name isBillable. The field does not exist on this record instance.',
                },
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then no dropped-fields note is appended, because only NetSuite surfaces this
            expect(fragments.every((f) => !f.text.includes('ignored'))).toBe(true);
        });

        it('adds no dropped-fields fragment when the action is pending', () => {
            // Given a pending NetSuite export with droppedFields set
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            action.pendingAction = CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: 'Unknown field name isBillable. The field does not exist on this record instance.',
                },
            });

            // When the fragments are built
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action);

            // Then only the pending fragment is returned; the dropped-fields note is suppressed
            expect(fragments).toEqual([{text: `started exporting this report to ${CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite}...`, url: ''}]);
        });

        it('preserves the preferred-form hyperlink in the dropped-fields HTML output', () => {
            // Given a NetSuite export where a field was silently dropped
            const action = buildExportedToIntegrationAction(CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite, []);
            Object.assign(action, {
                originalMessage: {
                    label: CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                    lastModified: '2026-05-15 10:00:00.000',
                    nonReimbursableUrls: [],
                    reimbursableUrls: [],
                    droppedFields: 'Unknown field name isBillable. The field does not exist on this record instance.',
                },
            });

            // When the HTML is built
            const html = ReportActionsUtils.getExportIntegrationMessageHTML(translateLocal, action);

            // Then the preferred-form anchor tag is rendered as a real link, not escaped as literal text
            expect(html).toContain(`<a href="${CONST.POLICY.CONNECTIONS.NETSUITE.FAQ_URL}">preferred form</a>`);
            expect(html).not.toContain('&lt;a href');
        });

        it('renders View bill link for a bill report exported with a reimbursable URL', () => {
            // Given a bill report exported to QuickBooks Online with a single bill URL
            const billReport = {reportID: '123', type: CONST.REPORT.TYPE.BILL} as Report;
            const billUrl = 'https://app.qbo.intuit.com/app/bill?txnId=42';
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.QBO, [], [billUrl]);

            // When formatting fragments, HTML, and last message text for the bill report
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action, undefined, false, billReport);
            const html = ReportActionsUtils.getExportIntegrationMessageHTML(translateLocal, action, undefined, false, billReport);
            const lastMessageText = ReportActionsUtils.getExportIntegrationLastMessageText(translateLocal, action, undefined, billReport);

            // Then the message ends the export phrase with a period and links directly with View bill
            expect(fragments).toEqual([
                {text: `exported to ${CONST.EXPORT_LABELS.QBO}.`, url: ''},
                {text: 'View bill', url: billUrl},
            ]);
            expect(html).toBe(`exported to ${CONST.EXPORT_LABELS.QBO}. <a href="${billUrl}">View bill</a>`);
            expect(lastMessageText).toBe(` exported to ${CONST.EXPORT_LABELS.QBO}. View bill`);
        });

        it('renders View bill link after accounting settings for an automatic bill export with reasoning', () => {
            // Given an automatic export action on a bill report with a single accounting URL
            const billReport = {reportID: '123', type: CONST.REPORT.TYPE.BILL} as Report;
            const billUrl = 'https://app.qbo.intuit.com/app/bill?txnId=42';
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.QBO, [], [billUrl]);
            Object.assign(action, {originalMessage: {...ReportActionsUtils.getOriginalMessage(action), automaticAction: true}});

            // When building HTML with shouldOmitTrailingPeriod set for ReportActionItemMessageWithExplain
            const html = ReportActionsUtils.getExportIntegrationMessageHTML(translateLocal, action, undefined, true, billReport);

            // Then accounting settings ends the first sentence and View bill links without a trailing period
            expect(html).toBe(
                `exported to ${CONST.EXPORT_LABELS.QBO} via <a href="${CONST.HELP_DOC_LINKS[CONST.EXPORT_LABELS.QBO]}">accounting settings.</a> <a href="${billUrl}">View bill</a>`,
            );
        });

        it('omits View bill when a bill report export stores an ID instead of a URL', () => {
            // Given a bill report exported to an integration that stores a record ID rather than an https URL
            const billReport = {reportID: '123', type: CONST.REPORT.TYPE.BILL} as Report;
            const action = buildExportedToIntegrationAction(CONST.EXPORT_LABELS.SAGE_INTACCT, [], ['SI-BILL-123']);

            // When formatting fragments for the bill report
            const fragments = ReportActionsUtils.getExportIntegrationActionFragments(translateLocal, action, undefined, false, billReport);

            // Then neither out-of-pocket expenses nor an unlinked View bill label is rendered
            expect(fragments).toEqual([{text: `exported to ${CONST.EXPORT_LABELS.SAGE_INTACCT}`, url: ''}]);
        });
    });

    describe('parseDroppedFieldNames', () => {
        it('maps a single well-known field name to its display label', () => {
            // Given a header with a single well-known NetSuite field name
            // When the field names are parsed
            // Then the mapped display label and a count of 1 are returned
            expect(ReportActionsUtils.parseDroppedFieldNames(translateLocal, 'Unknown field name isBillable. The field does not exist on this record instance.')).toEqual({
                names: 'Billable',
                count: 1,
            });
        });

        it('returns a custom segment field name unchanged', () => {
            // Given a header with a custom body segment field name
            // When the field names are parsed
            // Then the raw field ID and a count of 1 are returned
            expect(ReportActionsUtils.parseDroppedFieldNames(translateLocal, 'Unknown field name custbody_qa_project. The field does not exist on this record instance.')).toEqual({
                // cspell:ignore custbody
                names: 'custbody_qa_project', // cspell:ignore custbody
                count: 1,
            });
        });

        it('joins two parsed field names with a comma', () => {
            // Given a header with two dropped field sentences
            // When the field names are parsed
            // Then both display names are returned joined by ", " and count is 2
            expect(
                ReportActionsUtils.parseDroppedFieldNames(
                    translateLocal,
                    'Unknown field name isBillable. The field does not exist on this record instance. Unknown field name location. The field does not exist on this record instance.',
                ),
            ).toEqual({names: 'Billable, Location', count: 2});
        });

        it('returns the raw string when the input does not match the expected pattern', () => {
            // Given a header value that does not contain the expected NetSuite pattern
            const raw = 'Some unexpected validation message.';

            // When the field names are parsed
            // Then the raw string is returned with a count of zero
            expect(ReportActionsUtils.parseDroppedFieldNames(translateLocal, raw)).toEqual({names: raw, count: 0});
        });
    });

    describe('getReportActionMessageFragments', () => {
        it('should keep the Concierge link in the html and drop the tags from the text for a Wise failed deposit', () => {
            // Given a REIMBURSEMENT_DEPOSIT_FAILED action before Auth fills in the reason, whose copy links to Concierge
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                message: [],
            };

            // When getting the message fragments of the action
            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then the report renders the link from html, while text, used where HTML can't render, reads as a plain sentence
            const sentence = "Payment failed: the recipient's bank rejected it. Funds will most likely return, though payment may still complete late. Look for another update.";
            expect(fragments).toEqual([
                {
                    text: `${sentence} Chat with Concierge.`,
                    html: `<muted-text>${sentence} Chat with <concierge-link>Concierge</concierge-link>.</muted-text>`,
                    type: 'COMMENT',
                },
            ]);
        });

        it('should return the correct fragment for the DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action', () => {
            // Given a DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                reportActionID: '1',
                created: '1',
                message: [],
                originalMessage: {
                    to: 'example@gmail.com',
                    message: '',
                },
            };

            // When getting the message fragments of the action
            const expectedMessage = ReportActionsUtils.getDynamicExternalWorkflowRoutedMessage(action, translateLocal);
            const expectedFragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then it should return the correct message fragments
            expect(expectedFragments).toEqual([{text: expectedMessage, html: `<muted-text>${expectedMessage}</muted-text>`, type: 'COMMENT'}]);
        });

        it('should return the correct fragment for DEW_SUBMIT_FAILED with harvesting', () => {
            const errorMessage = 'All expenses must be categorized before submitting';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                originalMessage: {
                    message: errorMessage,
                    harvesting: true,
                },
            };

            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);
            const expectedText = translateLocal('iou.failedToAutoSubmitViaDEW', errorMessage);
            const expectedHtml = `<muted-text>${expectedText}</muted-text>`;
            expect(fragments).toEqual([{text: expectedText, html: expectedHtml, type: 'COMMENT'}]);
        });

        it('should return the correct fragment for DEW_SUBMIT_FAILED without harvesting', () => {
            const errorMessage = 'All expenses must be categorized before submitting';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                originalMessage: {
                    message: errorMessage,
                },
            };

            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);
            const expectedText = translateLocal('iou.failedToSubmitViaDEW', errorMessage);
            const expectedHtml = `<muted-text>${expectedText}</muted-text>`;
            expect(fragments).toEqual([{text: expectedText, html: expectedHtml, type: 'COMMENT'}]);
        });

        it('should return the correct fragment for DEW_APPROVE_FAILED with automaticAction', () => {
            const errorMessage = 'This report cannot be approved';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                originalMessage: {
                    message: errorMessage,
                    automaticAction: true,
                },
            };

            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);
            const expectedText = translateLocal('iou.failedToAutoApproveViaDEW', errorMessage);
            const expectedHtml = `<muted-text>${expectedText}</muted-text>`;
            expect(fragments).toEqual([{text: expectedText, html: expectedHtml, type: 'COMMENT'}]);
        });

        it('should return the correct fragment for DEW_APPROVE_FAILED without automaticAction', () => {
            const errorMessage = 'This report cannot be approved';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                originalMessage: {
                    message: errorMessage,
                    automaticAction: false,
                },
            };

            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);
            const expectedText = translateLocal('iou.failedToApproveViaDEW', errorMessage);
            const expectedHtml = `<muted-text>${expectedText}</muted-text>`;
            expect(fragments).toEqual([{text: expectedText, html: expectedHtml, type: 'COMMENT'}]);
        });

        it('should preserve backend-provided CARDFROZEN fragments', () => {
            const cardFrozenMessage = 'A A froze their Expensify Card (ending in 1384). New transactions will be declined until the card is unfrozen.';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN,
                reportActionID: 'card-frozen-action-123',
                actorAccountID: 21052128,
                created: '2026-03-12 01:58:43.479',
                message: [
                    {
                        html: cardFrozenMessage,
                        text: cardFrozenMessage,
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    html: cardFrozenMessage,
                    isNewDot: true,
                    lastModified: '2026-03-12 01:58:43.479',
                },
            };

            expect(ReportActionsUtils.getReportActionMessageFragments(translateLocal, action)).toEqual(action.message);
        });

        it('should preserve backend-provided CARDUNFROZEN fragments', () => {
            const cardUnfrozenMessage = 'A A unfroze their Expensify Card (ending in 1384). This card can now be used for transactions.';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN,
                reportActionID: 'card-unfrozen-action-123',
                actorAccountID: 21052128,
                created: '2026-03-12 02:08:08.128',
                message: [
                    {
                        html: cardUnfrozenMessage,
                        text: cardUnfrozenMessage,
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    html: cardUnfrozenMessage,
                    isNewDot: true,
                    lastModified: '2026-03-12 02:08:08.128',
                },
            };

            expect(ReportActionsUtils.getReportActionMessageFragments(translateLocal, action)).toEqual(action.message);
        });

        it('formats a closed support ticket as a muted system message', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CLOSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                reportActionID: 'support-ticket-closed-action',
                created: '2026-10-05 12:00:00.000',
                message: [{text: 'Daniel resolved this support ticket.', type: CONST.REPORT.MESSAGE.TYPE.TEXT}],
                originalMessage: {
                    policyName: '',
                    reason: CONST.REPORT.ARCHIVE_REASON.DEFAULT,
                },
            };

            expect(ReportActionsUtils.getReportActionMessageFragments(translateLocal, action, true)).toEqual([
                {text: 'Daniel resolved this support ticket.', html: '<muted-text>Daniel resolved this support ticket.</muted-text>', type: 'COMMENT'},
            ]);
        });
    });

    describe('getConciergeAutoSelectDistanceRateMessage', () => {
        function buildConciergeAutoSelectDistanceRateAction(
            originalMessage: ConciergeAutoSelectDistanceRateAction['originalMessage'],
            backendText = 'rate updated by the backend',
        ): ConciergeAutoSelectDistanceRateAction {
            return {
                actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE,
                reportActionID: 'concierge-auto-select-distance-rate-1',
                created: '2026-09-10 12:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: backendText, html: backendText}],
                originalMessage,
            };
        }

        it('should name the workspace the report moved to', () => {
            // Given an action for a report whose workspace changed
            const action = buildConciergeAutoSelectDistanceRateAction({policyName: "Hal's Burgers"});

            // When building the message
            const message = ReportActionsUtils.getConciergeAutoSelectDistanceRateMessage(translateLocal, action);

            // Then it should name the new workspace, and no individual rate, because each expense on the report can land on a different one
            expect(message).toBe("distance rates updated for the new workspace - Hal's Burgers");
        });

        it('should not escape a workspace name that contains markup', () => {
            // Given a workspace name that looks like markup
            const action = buildConciergeAutoSelectDistanceRateAction({policyName: '<strong>Ops</strong>'});

            // When building the message
            const message = ReportActionsUtils.getConciergeAutoSelectDistanceRateMessage(translateLocal, action);

            // Then the name should be interpolated as-is, because this helper returns plain text
            expect(message).toBe('distance rates updated for the new workspace - <strong>Ops</strong>');
        });

        it('should fall back to the text of the action when the workspace name is missing', () => {
            // Given an action without a workspace name
            const backendText = 'rate updated by the backend';
            const action = buildConciergeAutoSelectDistanceRateAction({}, backendText);

            // When building the message
            const message = ReportActionsUtils.getConciergeAutoSelectDistanceRateMessage(translateLocal, action);

            // Then it should fall back to the text the backend provided
            expect(message).toBe(backendText);
        });

        it('should be used for the message fragments of the action', () => {
            // Given a CONCIERGE_AUTO_SELECT_DISTANCE_RATE action
            const action = buildConciergeAutoSelectDistanceRateAction({policyName: "Hal's Burgers"});

            // When getting the message fragments of the action
            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then the text fragment should be the message as-is, and the html fragment should carry its encoded form
            const message = ReportActionsUtils.getConciergeAutoSelectDistanceRateMessage(translateLocal, action);
            expect(fragments).toEqual([{text: message, html: `<muted-text>${Str.htmlEncode(message)}</muted-text>`, type: 'COMMENT'}]);
        });

        it('should keep a workspace name containing an HTML entity literal on the html fragment', () => {
            // Given a workspace name that contains an entity-shaped substring, which workspace name validation allows because it only rejects angle-bracket tags
            const action = buildConciergeAutoSelectDistanceRateAction({policyName: 'R&D &copy;'});

            // When getting the message fragments of the action
            const fragments = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then the text fragment should stay plain
            const message = 'distance rates updated for the new workspace - R&D &copy;';
            expect(fragments.at(0)?.text).toBe(message);

            // And decoding the html fragment should give that same string back, rather than parsing the entity into a copyright sign
            expect(Parser.htmlToText(fragments.at(0)?.html ?? '')).toBe(message);
        });

        it('should be visible in the report', () => {
            // Given a CONCIERGE_AUTO_SELECT_DISTANCE_RATE action
            const action = buildConciergeAutoSelectDistanceRateAction({policyName: "Hal's Burgers"});

            // Then the action should not be filtered out as an unsupported action type
            expect(ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true)).toBe(true);
        });
    });

    describe('getWorkspaceCustomUnitRateAddedMessage', () => {
        function buildAddCustomUnitRateAction(originalMessage: AddCustomUnitRateAction['originalMessage']): AddCustomUnitRateAction {
            return {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE,
                reportActionID: 'add-custom-unit-rate-1',
                created: '2026-09-01 12:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: '', html: ''}],
                originalMessage,
            };
        }

        const fuelBandRateMessage = {
            customUnitName: CONST.CUSTOM_UNITS.NAME_DISTANCE,
            rateName: 'Cars & Vans (Petrol/Hybrid) - Up to 1400cc',
            rate: 55,
            currency: CONST.CURRENCY.GBP,
            unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
            startDate: '2026-09-01',
        };

        it('should append the reclaimable tax amount and tax rate name when the log has tax details', () => {
            // Given an added rate log for a UK fuel-band rate, whose reclaimable share is the 14p fuel rate out of the 55p rate
            const action = buildAddCustomUnitRateAction({...fuelBandRateMessage, taxClaimablePercentage: 14 / 55, taxRateName: 'Standard VAT (20%)'});

            // When building the message
            const message = ReportActionsUtils.getWorkspaceCustomUnitRateAddedMessage(translateLocal, undefined, action);

            // Then it should show the reclaimable amount per mile, rate × taxClaimablePercentage, under the tax rate name
            expect(message).toBe(
                'added "Cars & Vans (Petrol/Hybrid) - Up to 1400cc" rate of £0.55/mile, valid from September 1, 2026, with £0.14/mile tax reclaimable under "Standard VAT (20%)"',
            );
        });

        it('should show a zero reclaimable amount when the reclaimable share is zero', () => {
            // Given an added rate log for a fuel band with no reclaimable fuel cost
            const action = buildAddCustomUnitRateAction({
                ...fuelBandRateMessage,
                rateName: 'Cars & Vans (Electric) - Home charged',
                taxClaimablePercentage: 0,
                taxRateName: 'Standard VAT (20%)',
            });

            // When building the message
            const message = ReportActionsUtils.getWorkspaceCustomUnitRateAddedMessage(translateLocal, undefined, action);

            // Then the tax details should still be shown, because the log carries them
            expect(message).toBe(
                'added "Cars & Vans (Electric) - Home charged" rate of £0.55/mile, valid from September 1, 2026, with £0.00/mile tax reclaimable under "Standard VAT (20%)"',
            );
        });

        it('should not append tax details when the log has no tax rate name', () => {
            // Given an added rate log with a reclaimable share but no tax rate name
            const action = buildAddCustomUnitRateAction({...fuelBandRateMessage, taxClaimablePercentage: 14 / 55});

            // When building the message
            const message = ReportActionsUtils.getWorkspaceCustomUnitRateAddedMessage(translateLocal, undefined, action);

            // Then it should render the same text as a log without tax details
            expect(message).toBe('added "Cars & Vans (Petrol/Hybrid) - Up to 1400cc" rate of £0.55/mile, valid from September 1, 2026');
        });
    });

    describe('getWorkspaceFeatureEnabledMessage', () => {
        function buildUpdateFeatureEnabledAction(featureName: string, enabled: boolean): UpdateFeatureEnabledAction {
            return {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED,
                reportActionID: 'update-feature-enabled-1',
                created: '2026-12-10 12:00:00.000',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: '', html: ''}],
                originalMessage: {featureName, enabled},
            };
        }

        it.each(['consolidated travel billing', 'travel invoicing'])('should name Consolidated Travel Billing when the log calls the feature "%s"', (featureName) => {
            // Given workspace history entries that turned the travel billing feature on and off
            const enabledAction = buildUpdateFeatureEnabledAction(featureName, true);
            const disabledAction = buildUpdateFeatureEnabledAction(featureName, false);

            // When building their messages
            const enabledMessage = ReportActionsUtils.getWorkspaceFeatureEnabledMessage(translateLocal, enabledAction);
            const disabledMessage = ReportActionsUtils.getWorkspaceFeatureEnabledMessage(translateLocal, disabledAction);

            // Then both use the product name, whichever name the log has
            expect(enabledMessage).toBe('enabled Consolidated Travel Billing');
            expect(disabledMessage).toBe('disabled Consolidated Travel Billing');
        });
    });

    describe('getMessageOfOldDotReportAction', () => {
        it('should return the removed field message when a field with a value is cleared', () => {
            // Given a field change whose new value is empty while the old value was set, which is what clearing a text field sends
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
                originalMessage: {fieldName: 'Project', oldValue: 'Apollo', newValue: ''},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it says the field was removed and shows the old value, instead of `changed Project to ""`
            expect(message).toBe('removed Project (previously "Apollo")');
        });

        it('should return the cleared field message when a field without a saved value is cleared', () => {
            // Given a field change where both values are empty, which is what clearing a field that only showed its default can send
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
                originalMessage: {fieldName: 'Project', oldValue: '', newValue: ''},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it says the field was removed, instead of `set Project to ""`
            expect(message).toBe('removed Project');
        });

        it('should return the set field message when a field without a value is filled in', () => {
            // Given a field change whose old value is empty
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
                originalMessage: {fieldName: 'Project', oldValue: '', newValue: 'Apollo'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it says the field was set, because there is no previous value to show
            expect(message).toBe('set Project to "Apollo"');
        });

        it('should return the changed field message when a field value is replaced', () => {
            // Given a field change where both the old and the new value are set
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
                originalMessage: {fieldName: 'Project', oldValue: 'Apollo', newValue: 'Gemini'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it shows both the new and the previous value
            expect(message).toBe('changed Project to "Gemini" (previously "Apollo")');
        });

        it('should return the ACH bounce message with return reason when provided', () => {
            const returnReason = 'R03 - No Account/Unable to Locate Account';
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
                originalMessage: {returnReason},
            };

            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            expect(message).toBe(translateLocal('report.actions.type.reimbursementACHBounceWithReason', {returnReason}));
        });

        it('should return the default ACH bounce message when return reason is missing', () => {
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
                originalMessage: {},
            };

            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            expect(message).toBe(translateLocal('report.actions.type.reimbursementACHBounceDefault'));
        });

        it('should return a reconciled integrations message as-is, without the export error framing', () => {
            const reconciledMessage = "A payment for this report already exists in NetSuite and the report is fully paid there, so there's nothing left to sync.";
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                originalMessage: {
                    label: 'NetSuite',
                    result: {
                        messages: [reconciledMessage],
                        reconciled: true,
                    },
                },
            };

            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            expect(message).toBe(reconciledMessage);
        });

        it('should return an integrations error message with the export error framing when not reconciled', () => {
            const errorMessage = 'NS0196 Sync Error: Could not mark expense reports as paid. This record already exists';
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                originalMessage: {
                    label: 'NetSuite',
                    result: {
                        messages: [errorMessage],
                    },
                },
            };

            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            expect(message).toBe(translateLocal('report.actions.type.integrationsMessage', errorMessage, 'NetSuite', '', ''));
        });

        it('should keep the stored IES label for an integrations error message after switching to QBO', () => {
            const errorMessage = 'Failed to export';
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
                originalMessage: {
                    label: CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE,
                    result: {
                        messages: [errorMessage],
                    },
                },
            };
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            expect(message).toBe(translateLocal('report.actions.type.integrationsMessage', errorMessage, 'Intuit Enterprise Suite', '', ''));
        });

        it('should keep the delayed message when a fraud review hold sends no estimate', () => {
            // Given a REIMBURSEMENT_DELAYED action from the fraud review hold, which carries neither an estimate nor a completion
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it keeps the existing delay copy, because this path did not change
            expect(message).toBe('Processed the payment but it’s delayed by 1-2 more business days.');
        });

        it('should show the new delivery estimate when Wise changes it', () => {
            // Given a REIMBURSEMENT_DELAYED action Wise posted with a new estimate
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: '2026-08-20'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it names the new date instead of the generic 1-2 business day delay
            expect(message).toBe('Funds are now expected to arrive by August 20, 2026.');
        });

        it('should announce an earlier delivery estimate as good news', () => {
            // Given a REIMBURSEMENT_DELAYED action Wise posted when the estimate moved earlier
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: '2026-08-17', previousExpectedDate: '2026-08-20'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it uses the sooner copy, because the employee gets the money earlier than promised
            expect(message).toBe('Great news, funds are now expected to arrive by August 17, 2026.');
        });

        it('should use the plain estimate copy when the delivery estimate moves later', () => {
            // Given a REIMBURSEMENT_DELAYED action Wise posted when the estimate moved later
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: '2026-08-20', previousExpectedDate: '2026-08-17'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it states the new date without calling it good news
            expect(message).toBe('Funds are now expected to arrive by August 20, 2026.');
        });

        it('should compare delivery estimates sent in the Auth date-time format', () => {
            // Given a REIMBURSEMENT_DELAYED action whose dates use Auth's "yyyy-MM-dd HH:mm:ss" format and moved earlier
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: '2026-08-17 00:00:00', previousExpectedDate: '2026-08-20 00:00:00'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it still recognizes the earlier date, because both dates are parsed in UTC
            expect(message).toBe('Great news, funds are now expected to arrive by August 17, 2026.');
        });

        it.each([
            ['the estimate is unchanged', '2026-08-20', '2026-08-20'],
            ['the estimate moved earlier within the same day', '2026-08-20 08:00:00', '2026-08-20 17:00:00'],
            ['a date-only estimate replaces a date-time one on the same day', '2026-08-20', '2026-08-20 12:00:00'],
            ['the previous estimate cannot be parsed', '2026-08-20', 'not a date'],
        ])('should not call it good news when %s', (_, expectedDate, previousExpectedDate) => {
            // Given a REIMBURSEMENT_DELAYED action whose shown day is not earlier than the previous estimate
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate, previousExpectedDate},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it uses the plain copy, because the message only shows the day and "Great news" next to the same date reads as a mistake
            expect(message).toBe('Funds are now expected to arrive by August 20, 2026.');
        });

        it('should confirm the funds arrived when the arrival date cannot be parsed', () => {
            // Given a completed REIMBURSEMENT_DELAYED action with a malformed date
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: 'not a date', completed: true},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it still says the money landed, without an empty "arrived on ." date
            expect(message).toBe('Funds arrived.');
        });

        it('should keep the delay copy when the delivery estimate cannot be parsed', () => {
            // Given a REIMBURSEMENT_DELAYED action with a malformed date
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: 'not a date'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it never shows "arrive by ." with an empty date
            expect(message).toBe('Processed the payment but it’s delayed by 1-2 more business days.');
        });

        it('should say when the funds arrived once a delayed or failed deposit completes', () => {
            // Given a REIMBURSEMENT_DELAYED action Wise posted when the deposit completed, carrying the arrival date
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {expectedDate: '2026-08-20', completed: true},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it confirms the arrival, because a new estimate would be wrong for a payment that already landed
            expect(message).toBe('Funds arrived on August 20, 2026.');
        });

        it('should confirm the funds arrived even without an arrival date', () => {
            // Given a completed REIMBURSEMENT_DELAYED action that has no date
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
                originalMessage: {completed: true},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it still says the money landed instead of falling back to the fraud review delay copy
            expect(message).toBe('Funds arrived.');
        });

        it.each([
            ['WRONG_ACCOUNT_NUMBER', 'incorrect account number'],
            ['WRONG_ACCOUNT_DETAILS', 'incorrect account number or bank code'],
            ['WRONG_BANK_CODE', 'incorrect bank code'],
            ['WRONG_BRANCH_CODE', 'incorrect branch code'],
            ['WRONG_ACCOUNT_TYPE', 'incorrect account type'],
            ['WRONG_CARD_NUMBER', 'incorrect card number'],
            ['WRONG_CARD_TYPE', "the recipient's bank doesn't accept this card type"],
            ['WRONG_NAME', "the account holder name doesn't match"],
            ['WRONG_PHONE_NUMBER', 'incorrect recipient phone number'],
            ['WRONG_ID_NUMBER', 'incorrect recipient ID number'],
            ['WRONG_RUT_NUMBER', 'incorrect recipient tax ID'],
            ['TAX_ID_NOT_MATCHING', "the tax ID doesn't match the recipient's name"],
            ['WRONG_CURRENCY', 'the recipient account is in a different currency'],
            ['ACCOUNT_DOES_NOT_EXIST', "the account doesn't exist at the recipient's bank"],
            ['EXTERNAL_IDENTIFIER_DETAILS_HAVE_CHANGED', "the recipient's bank details have changed"],
            ['ACCOUNT_CLOSED', 'the recipient account is closed'],
            ['ACCOUNT_FROZEN', 'the recipient account is frozen'],
            ['ACCOUNT_BLOCKED', 'the recipient account is blocked'],
            ['ACCOUNT_LIMIT_REACHED', 'the recipient account has reached a limit'],
            ['TAX_ID_SUSPENDED', "the recipient's tax ID is suspended"],
            ['CANNOT_ACCEPT_FROM_3RD_PARTY', "the recipient's bank doesn't accept third-party payments"],
            ['CREDITING_ACCOUNT_FORBIDDEN', "the recipient account can't be credited"],
            ['BUSINESS_PAYMENTS_FORBIDDEN', "the recipient account doesn't accept business payments"],
            ['RETURN_REQUESTED_BY_RECIPIENT', 'the recipient asked for it to be returned'],
            ['FUNDS_NOT_EXPECTED_RETURNED', "the recipient's bank wasn't expecting it and returned it"],
            ['DUPLICATE_ENTRY', "the recipient's bank saw it as a duplicate payment"],
            ['MANDATE_NOT_FILLED_IN', "the recipient didn't complete their bank's form in time"],
            ['REQUEST_FOR_INFORMATION_EXPIRED', 'a request for more information expired'],
            ['WRONG_REFERENCE', 'the payment reference was rejected'],
            ['WRONG_PAYMENT_PURPOSE', 'the payment purpose was rejected'],
            ['SENDER_REQUESTED_TO_CANCEL', 'the payment was cancelled'],
            ['TECHNICAL_ISSUE', 'a technical issue at our payments partner'],
            ['TECHNICAL_ISSUE_RETRYABLE', 'a technical issue at our payments partner, which will retry'],
        ])('should name the reason when a deposit fails with Wise code %s', (reason, words) => {
            // Given a REIMBURSEMENT_DEPOSIT_FAILED action with a Wise failure code we have words for
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
                originalMessage: {reason},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it shows the approved wording for that code, never Wise's raw code, so a swapped mapping or a copy change fails here
            expect(message).toBe(
                `Payment failed: ${words}. Funds will most likely return, though payment may still complete late. Look for another update. Chat with <concierge-link>Concierge</concierge-link>.`,
            );
            expect(message).not.toContain(reason);
        });

        it.each([
            ['the reason has not arrived yet', undefined],
            ['the reason is empty', ''],
            ['Wise did not specify a reason', 'REASON_NOT_SPECIFIED'],
            ['the Wise code is unknown to the App', 'SOME_NEW_CODE'],
            ['the code matches an Object prototype key', 'toString'],
        ])('should say the bank rejected the deposit when %s', (_, reason) => {
            // Given a REIMBURSEMENT_DEPOSIT_FAILED action without a reason we have words for
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
                originalMessage: {reason},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it uses the generic reason, because Auth fills the reason in later and Wise can add new codes
            expect(message).toBe(
                "Payment failed: the recipient's bank rejected it. Funds will most likely return, though payment may still complete late. Look for another update. Chat with <concierge-link>Concierge</concierge-link>.",
            );
        });

        it('should name the bank account the refund went back to', () => {
            // Given a REIMBURSEMENT_REFUNDED action with the payer's bank account
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
                originalMessage: {amount: 1000, currency: 'USD', debitBankAccountLast4: '1234'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then the payer knows which account to check before retrying
            expect(message).toBe('Funds were returned to bank account 1234. You can retry the payment.');
        });

        it('should still offer a retry when the refund has no bank account', () => {
            // Given a REIMBURSEMENT_REFUNDED action without the payer's bank account
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
                originalMessage: {},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it leaves the account out instead of showing an empty number
            expect(message).toBe('Funds were returned. You can retry the payment.');
        });

        it('should show the App copy for a held payment', () => {
            // Given a Wise hold action, which carries no fields
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD,
                originalMessage: {},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it uses the approved App copy instead of Auth's English fallback
            expect(message).toBe('Payment on hold while our partner completes a review. Look for another update. Chat with <concierge-link>Concierge</concierge-link>.');
        });

        it('should give the delivery estimate when a held payment is released', () => {
            // Given a Wise release action with the estimate Wise gave once the hold cleared
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
                originalMessage: {expectedDate: '2026-08-20'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then the employee learns when the funds arrive, and nothing about the exchange rate, which Wise locked when we created the transfer
            expect(message).toBe('Payment released, funds are expected to arrive by August 20, 2026.');
        });

        it.each([
            ['carries no date', {}],
            ['carries a date that cannot be read', {expectedDate: 'not a date'}],
        ])('should say a held payment was released when the action %s', (_, originalMessage) => {
            // Given a Wise release action without a usable delivery estimate
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
                originalMessage,
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then it still says the payment was released, without an empty date
            expect(message).toBe('Payment released.');
        });

        it.each([
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
            CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
        ])('should keep %s visible in the report', (actionName) => {
            // Given a new Wise action as Auth sends it, which the visibility filter drops unless the App knows its name
            const authText = "Concierge couldn't deposit the reimbursement because the employee's bank rejected it.";
            const reportAction: ReportAction = {
                actionName,
                reportActionID: '1',
                created: '2026-08-10',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: authText, text: authText}],
            };

            // When visibility is checked
            const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);

            // Then the employee sees it in the report
            expect(isVisible).toBe(true);
        });

        it('should write the delivery estimate the way the language does', async () => {
            // cspell:ignore Zahlung freigegeben werden voraussichtlich eingehen
            // Given a Wise release action with a delivery estimate, read by a German user
            await IntlStore.load(CONST.LOCALES.DE);
            const action: Parameters<typeof ReportActionsUtils.getMessageOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
                originalMessage: {expectedDate: '2026-08-20'},
            };

            // When the message is built
            const message = ReportActionsUtils.getMessageOfOldDotReportAction(translateLocal, action);

            // Then the date puts the day first and names the month in German, instead of the English "August 20, 2026"
            expect(message).toBe('Zahlung freigegeben, die Gelder werden voraussichtlich bis zum 20. August 2026 eingehen.');
        });
    });

    describe('getActionableCardFraudAlertMessage', () => {
        const fraudAlertAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT> = {
            reportActionID: '1',
            created: '2026-10-05 15:45:00.000',
            actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT,
            originalMessage: {cardID: 1, maskedCardNumber: 'XXXXXXXXXXXX1234', triggerAmount: 4200, triggerMerchant: 'Coffee Shop', currency: CONST.CURRENCY.USD},
        };

        // The tests run in UTC, so reading `created` as UTC keeps the shown time the same as the stored one
        const getLocalDateFromDatetime = (datetime?: string) => new Date(`${datetime ?? ''}Z`);

        it.each([
            ['English', enUS, 'Oct 5, 2026, 3:45 PM'],
            ['German', de, '5. Okt. 2026 15:45'],
        ])('should write the charge date and time the way %s does', (_, dateFnsLocale, expectedDate) => {
            // Given a card fraud alert for a charge made on October 5, 2026 at 15:45
            // When the alert message is built with the language's date-fns locale
            const message = ReportActionsUtils.getActionableCardFraudAlertMessage(translateLocal, dateFnsLocale, fraudAlertAction, getLocalDateFromDatetime, convertToDisplayString);

            // Then the date and time follow the language's own order and clock, instead of the US order and 12-hour clock for everyone
            expect(message).toContain(`Coffee Shop - ${expectedDate}`);
        });
    });

    describe('getMessageTextOfOldDotReportAction', () => {
        it.each([
            [CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD, 'Payment on hold while our partner completes a review. Look for another update. Chat with Concierge.'],
            [
                CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
                "Payment failed: the recipient's bank rejected it. Funds will most likely return, though payment may still complete late. Look for another update. Chat with Concierge.",
            ],
        ] as const)('should return %s without HTML tags', (actionName, expectedText) => {
            // Given a Wise action whose copy contains a <concierge-link> tag
            const action: Parameters<typeof ReportActionsUtils.getMessageTextOfOldDotReportAction>[1] = {
                reportActionID: '1',
                created: '2026-08-10 00:00:00.000',
                actionName,
                originalMessage: {},
            };

            // When the plain text used by the LHN, thread title and clipboard is built
            const text = ReportActionsUtils.getMessageTextOfOldDotReportAction(translateLocal, action);

            // Then the tag is gone, because those surfaces would show it as raw markup
            expect(text).toBe(expectedText);
        });
    });

    describe('getSendMoneyFlowAction', () => {
        const mockChatReportID = `${ONYXKEYS.COLLECTION.REPORT}REPORT` as const;
        const mockDMChatReportID = `${ONYXKEYS.COLLECTION.REPORT}REPORT_DM` as const;
        const childReportID = `${ONYXKEYS.COLLECTION.REPORT}childReport123` as const;

        const mockedReports: Record<`${typeof ONYXKEYS.COLLECTION.REPORT}${string}`, Report> = {
            [mockChatReportID]: {...mockChatReport, reportID: mockChatReportID},
            [mockDMChatReportID]: {
                ...mockChatReport,
                reportID: mockDMChatReportID,
                chatType: undefined,
                parentReportID: undefined,
                parentReportActionID: undefined,
            },
        };

        const originalMessage = getOriginalMessage(mockIOUAction);
        if (!originalMessage) {
            throw new Error('Expected the IOU mock action to have an original message');
        }
        const createAction = {
            ...mockIOUAction,
            childReportID,
            originalMessage: {...originalMessage, type: CONST.IOU.TYPE.CREATE},
        };

        const nonIOUAction = {
            ...mockIOUAction,
            childReportID,
            type: CONST.REPORT.ACTIONS.TYPE.CREATED,
        };

        const payAction = {
            ...mockIOUAction,
            childReportID,
            originalMessage: {...originalMessage, type: CONST.IOU.TYPE.PAY},
        };

        it('should return undefined for a single non-IOU action', () => {
            expect(getSendMoneyFlowAction([nonIOUAction], mockedReports[mockDMChatReportID])?.childReportID).toBeUndefined();
        });

        it('should return undefined for multiple IOU actions regardless of type', () => {
            expect(getSendMoneyFlowAction([payAction, payAction], mockedReports[mockDMChatReportID])?.childReportID).toBeUndefined();
        });

        it('should return undefined for a single IOU action that is not `Pay`', () => {
            expect(getSendMoneyFlowAction([createAction], mockedReports[mockDMChatReportID])?.childReportID).toBeUndefined();
        });

        it('should return the appropriate childReportID for a valid single `Pay` IOU action in DM chat', () => {
            expect(getSendMoneyFlowAction([payAction], mockedReports[mockDMChatReportID])?.childReportID).toEqual(childReportID);
        });

        it('should return undefined for a valid single `Pay` IOU action in a chat that is not DM', () => {
            expect(getSendMoneyFlowAction([payAction], mockedReports[mockChatReportID])?.childReportID).toBeUndefined();
        });

        it('should return undefined for a valid `Pay` IOU action in DM chat that has also a create IOU action', () => {
            expect(getSendMoneyFlowAction([payAction, createAction], mockedReports[mockDMChatReportID])?.childReportID).toBeUndefined();
        });
    });

    describe('SendMoney phantom type=create filtering', () => {
        // Modern SendMoney pay action: type=pay AND IOUDetails present. This is what makes
        // isSentMoneyReportAction() return true and triggers our filter branch.
        const sendMoneyPayAction = {
            ...mockIOUAction,
            reportActionID: 'expense-pay-1',
            originalMessage: {
                ...mockOriginalMessage,
                type: CONST.IOU.TYPE.PAY,
                IOUDetails: {amount: 100, comment: '', currency: 'USD'},
                IOUTransactionID: 'txn-1',
                paymentType: 'Elsewhere',
            },
        };

        // Phantom IOU create action that OpenReport synthesizes for legacy SendMoney transactions.
        const phantomCreateAction = {
            ...mockIOUAction,
            reportActionID: 'phantom-create-1',
            originalMessage: {
                ...mockOriginalMessage,
                type: CONST.IOU.TYPE.CREATE,
                IOUTransactionID: 'txn-1',
            },
        };

        // Plain mark-as-paid-elsewhere pay action: type=pay, NO IOUDetails. Does not trigger the
        // SendMoney filter branch, so type=create actions are not dropped from these reports.
        const markAsPaidElsewhereAction = {
            ...mockIOUAction,
            reportActionID: 'mark-paid-1',
            originalMessage: {
                ...mockOriginalMessage,
                type: CONST.IOU.TYPE.PAY,
                IOUDetails: undefined,
                paymentType: 'Elsewhere',
            },
        };

        // Legitimate IOU create action used to verify it survives when no SendMoney pay is present.
        const legitimateCreateAction = {
            ...mockIOUAction,
            reportActionID: 'create-1',
            originalMessage: {
                ...mockOriginalMessage,
                type: CONST.IOU.TYPE.CREATE,
                IOUTransactionID: 'txn-1',
            },
        };

        describe('getCombinedReportActions', () => {
            it('drops type=create IOU actions when a SendMoney pay action is present on the report', () => {
                const result = getCombinedReportActions([sendMoneyPayAction, phantomCreateAction], 'thread-1', []);
                expect(result.some((action) => action.reportActionID === sendMoneyPayAction.reportActionID)).toBe(true);
                expect(result.some((action) => action.reportActionID === phantomCreateAction.reportActionID)).toBe(false);
            });

            it('keeps type=create when only a plain pay (no IOUDetails) action is present', () => {
                const result = getCombinedReportActions([markAsPaidElsewhereAction, legitimateCreateAction], null, []);
                expect(result.some((action) => action.reportActionID === legitimateCreateAction.reportActionID)).toBe(true);
            });

            it('keeps the SendMoney pay action itself (filter only drops type=create)', () => {
                const result = getCombinedReportActions([sendMoneyPayAction, phantomCreateAction], 'thread-1', []);
                const sendMoneyRendered = result.find((action) => action.reportActionID === sendMoneyPayAction.reportActionID);
                expect(sendMoneyRendered).toBeDefined();
            });
        });
    });

    describe('shouldShowAddMissingDetails', () => {
        it('should return true if personal detail is not completed', () => {
            const mockPersonalDetail = {
                address: {
                    street: '123 Main St',
                    city: 'New York',
                    state: 'NY',
                    postalCode: '10001',
                },
            };
            const res = ReportActionsUtils.shouldShowAddMissingDetails(CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS, mockPersonalDetail);
            expect(res).toEqual(true);
        });
        it('should still return true when personal detail is completed but has not been confirmed yet', () => {
            const mockPersonalDetail = {
                addresses: [
                    {
                        street: '123 Main St',
                        city: 'New York',
                        state: 'NY',
                        postalCode: '10001',
                    },
                ],
                legalFirstName: 'John',
                legalLastName: 'David',
                phoneNumber: '+162992973',
                dob: '9-9-2000',
            };
            const cardState = CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED;
            const res = ReportActionsUtils.shouldShowAddMissingDetails(CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS, mockPersonalDetail, cardState);
            expect(res).toEqual(true);
        });
        it('should return false if personal detail is completed and has been confirmed by the user', () => {
            const mockPersonalDetail = {
                addresses: [
                    {
                        street: '123 Main St',
                        city: 'New York',
                        state: 'NY',
                        postalCode: '10001',
                    },
                ],
                legalFirstName: 'John',
                legalLastName: 'David',
                phoneNumber: '+162992973',
                dob: '9-9-2000',
            };
            const cardState = CONST.EXPENSIFY_CARD.STATE.NOT_ACTIVATED;
            const res = ReportActionsUtils.shouldShowAddMissingDetails(CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS, mockPersonalDetail, cardState);
            expect(res).toEqual(false);
        });
    });

    describe('isDeletedAction', () => {
        it('should return true if reportAction is undefined', () => {
            expect(ReportActionsUtils.isDeletedAction(undefined)).toBe(true);
        });

        it('should return false for POLICY_CHANGE_LOG.INVITE_TO_ROOM action', () => {
            const reportAction: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM,
                originalMessage: {
                    html: '',
                    whisperedTo: [],
                },
                reportActionID: '1',
                created: '1',
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should return false for a MERGED_REPORTS action whose message is an empty array', () => {
            // Given a merged reports action as OpenReport returns it, with no message fragments
            const reportAction: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
                originalMessage: {sourceReports: [{reportID: '1', reportName: 'Taxi'}], movedTransactionCount: 1},
                message: [],
                reportActionID: '1',
                created: '1',
            };

            // When it is checked for deletion
            // Then it is not deleted, because its text comes from originalMessage and the history must keep showing it
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should return true if message is an empty array', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(true);
        });

        it('should return true if message html is empty', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: {
                    html: '',
                    type: 'Action type',
                    text: 'Action text',
                },
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(true);
        });

        it('should return true if message is not an array and deleted is not empty', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: {
                    html: 'Hello world',
                    deleted: 'deleted',
                    type: 'Action type',
                    text: 'Action text',
                },
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(true);
        });

        it('should return true if message an array and first element deleted is not empty', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: [
                    {
                        html: 'Hello world',
                        deleted: 'deleted',
                        type: 'Action type',
                        text: 'Action text',
                    },
                ],
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(true);
        });

        it('should return true if message is an object with html field with empty string as value is empty', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: [
                    {
                        html: '',
                        type: 'Action type',
                        text: 'Action text',
                    },
                ],
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(true);
        });

        it('should return false otherwise', () => {
            const reportAction = {
                created: '2022-11-09 22:27:01.825',
                reportActionID: '8401445780099176',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                },
                message: [
                    {
                        html: 'Hello world',
                        type: 'Action type',
                        text: 'Action text',
                    },
                ],
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should return false for CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS action with empty message array', () => {
            const reportAction = buildOptimisticCreatedReportForUnapprovedAction('123456', '789012');
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it.each<{message: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT>['message']}>([
            {message: []},
            {message: [{html: '', text: '', type: CONST.REPORT.MESSAGE.TYPE.COMMENT}]},
        ])('should keep delegate submit actions visible when their message is $message', ({message}) => {
            // Given a delegate submit action whose text is rendered from originalMessage rather than message
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
                reportActionID: '1',
                created: '2026-11-19 12:00:00.000',
                message,
                originalMessage: {originalManager: '1', delegate: '2', isOnPolicy: false},
            };

            // When the live action is checked before OpenReport supplies rendered message fragments
            const isDeleted = ReportActionsUtils.isDeletedAction(reportAction);
            const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID);

            // Then the system message must remain visible without reopening the report
            expect(isDeleted).toBe(false);
            expect(isVisible).toBe(true);
        });

        it('should return false for CARD_ISSUED_VIRTUAL action with empty message array', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL,
                reportActionID: 'card-issued-virtual-123',
                actorAccountID: 21052128,
                created: '2026-05-19 01:00:00.000',
                message: [],
                originalMessage: {
                    assigneeAccountID: 21052128,
                    cardID: 12345,
                },
            };
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should return false for POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_DISPLAY_NAME action with an empty message html', () => {
            // Given the display name whisper as the backend sends it after a reaction, with an empty message html
            const reportAction: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_DISPLAY_NAME,
                reportActionID: '1',
                created: '2026-10-13 12:00:03.573',
                message: [{html: '', text: '', type: CONST.REPORT.MESSAGE.TYPE.COMMENT, whisperedTo: [590]}],
                originalMessage: {oldValue: 'cathy@boulderdev.com', newValue: 'Cathy Miller', whisperedTo: [590]},
            };

            // When checking whether it is deleted
            const isDeleted = ReportActionsUtils.isDeletedAction(reportAction);

            // Then it is not, because its text comes from originalMessage
            expect(isDeleted).toBe(false);
        });

        it('should return false for CARDFROZEN action with a backend-provided message fragment', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN,
                reportActionID: 'card-frozen-action-123',
                actorAccountID: 21052128,
                created: '2026-03-12 01:58:43.479',
                message: [
                    {
                        html: 'A A froze their Expensify Card (ending in 1384). New transactions will be declined until the card is unfrozen.',
                        text: 'A A froze their Expensify Card (ending in 1384). New transactions will be declined until the card is unfrozen.',
                        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                        whisperedTo: [],
                    },
                ],
                originalMessage: {
                    html: 'A A froze their Expensify Card (ending in 1384). New transactions will be declined until the card is unfrozen.',
                    isNewDot: true,
                    lastModified: '2026-03-12 01:58:43.479',
                },
            };

            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should not crash and should return false when originalMessage is a plain string (legacy/OldDot expense-update shape)', () => {
            const legacyNotificationString = 'The August 31, 2021 expense has been updated with official data from an imported card';
            const reportAction = addLegacyReportActionFields(
                {
                    created: '2021-08-31 10:00:00.000',
                    reportActionID: '8401445780099176',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    message: [
                        {
                            html: legacyNotificationString,
                            type: 'COMMENT',
                            text: legacyNotificationString,
                        },
                    ],
                },
                {originalMessage: legacyNotificationString},
            );

            expect(() => ReportActionsUtils.isDeletedAction(reportAction)).not.toThrow();
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });

        it('should not crash and should return false when message is a non-array string and originalMessage is missing', () => {
            const legacyNotificationString = 'The August 31, 2021 expense has been updated with official data from an imported card';
            const reportAction = addLegacyReportActionFields(
                {
                    created: '2021-08-31 10:00:00.000',
                    reportActionID: '8401445780099177',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                },
                {message: legacyNotificationString},
            );

            expect(() => ReportActionsUtils.isDeletedAction(reportAction)).not.toThrow();
            expect(ReportActionsUtils.isDeletedAction(reportAction)).toBe(false);
        });
    });

    describe('getFirstVisibleReportActionID', () => {
        it('does not crash when sortedReportActions contains a legacy action whose originalMessage is a string', () => {
            const legacyNotificationString = 'The August 31, 2021 expense has been updated with official data from an imported card';
            const createdAction: ReportAction = {
                created: '2021-08-31 09:00:00.000',
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                message: [{html: '__FAKE__', type: 'COMMENT', text: '__FAKE__'}],
            };

            const legacyExpenseUpdateAction = addLegacyReportActionFields(
                {
                    created: '2021-08-31 10:00:00.000',
                    reportActionID: '2',
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    message: [{html: legacyNotificationString, type: 'COMMENT', text: legacyNotificationString}],
                },
                {originalMessage: legacyNotificationString},
            );

            const visibleAction: ReportAction = {
                created: '2021-08-31 11:00:00.000',
                reportActionID: '3',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                originalMessage: {html: 'Hello', whisperedTo: []},
                message: [{html: 'Hello', type: 'COMMENT', text: 'Hello'}],
            };

            // Mirror the production sort used by getSortedReportActionsForDisplay (descending, CREATED last)
            // so this test exercises the same ordering invariant the helper relies on.
            const sorted = ReportActionsUtils.getSortedReportActions([createdAction, legacyExpenseUpdateAction, visibleAction], true);

            expect(() => ReportActionsUtils.getFirstVisibleReportActionID(sorted)).not.toThrow();
            expect(ReportActionsUtils.getFirstVisibleReportActionID(sorted)).toBe(legacyExpenseUpdateAction.reportActionID);
        });
    });

    describe('getRenamedAction', () => {
        it('should return the correct translated message for a renamed action', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.RENAMED,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                    lastModified: '2022-11-09 22:27:01.825',
                    oldName: 'Old name',
                    newName: 'New name',
                },
                reportActionID: '1',
                created: '1',
            };
            const report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.CHAT};
            expect(ReportActionsUtils.getRenamedAction(translateLocal, reportAction, isExpenseReport(report), 'John')).toBe('John renamed this room to "New name" (previously "Old name")');
        });

        it('should return the correct translated message for a renamed action in expense report', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.RENAMED,
                originalMessage: {
                    html: 'Hello world',
                    whisperedTo: [],
                    lastModified: '2022-11-09 22:27:01.825',
                    oldName: 'Old name',
                    newName: 'New name',
                },
                reportActionID: '1',
                created: '1',
            };
            const report = {...createRandomReport(2, undefined), type: CONST.REPORT.TYPE.EXPENSE};

            expect(ReportActionsUtils.getRenamedAction(translateLocal, reportAction, isExpenseReport(report), 'John')).toBe('John renamed to "New name" (previously "Old name")');
        });
    });
    describe('getChangedApproverActionMessage', () => {
        const buildReassignApproverAction = (originalMessage: Record<string, unknown>) =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER,
                reportActionID: 'reassign-approver-1',
                actorAccountID: 1,
                created: '2024-01-01 00:00:00.000',
                originalMessage,
            }) as ReportAction;

        it('names the workflow update for a reassignment a workflow change made', () => {
            const reportAction = buildReassignApproverAction({newApproverID: 2, previousApproverID: 3, actorAccountID: 1, reasoning: 'admin@test.com changed the approval workflow'});
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe('reassigned the approver to <mention-user accountID="2"/> via a workflow update');
        });

        it('returns an empty message when the new approver is missing', () => {
            const reportAction = buildReassignApproverAction({previousApproverID: 3});
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe('');
        });

        it('names the mentioned approver for a reroute an admin asked for', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                reportActionID: 'reroute-1',
                actorAccountID: 1,
                created: '2024-01-01 00:00:00.000',
                originalMessage: {mentionedAccountIDs: [2], newApproverID: 2, previousApproverID: 3},
            } as ReportAction;
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe('changed the approver to <mention-user accountID="2"/>');
        });

        it('names the skipped approver for a reroute that reassigned approval', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                reportActionID: 'reroute-2',
                actorAccountID: 1,
                created: '2024-01-01 00:00:00.000',
                originalMessage: {mentionedAccountIDs: [2], newApproverID: 2, previousApproverID: 3, isReassignment: true},
            } as ReportAction;
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe(
                'changed the approver to <mention-user accountID="2"/>, skipped <mention-user accountID="3"/>',
            );
        });

        it('omits the skipped approver for a reassignment on a report that had no approver', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REROUTE,
                reportActionID: 'reroute-3',
                actorAccountID: 1,
                created: '2024-01-01 00:00:00.000',
                originalMessage: {mentionedAccountIDs: [2], newApproverID: 2, previousApproverID: 0, isReassignment: true},
            } as ReportAction;
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe('changed the approver to <mention-user accountID="2"/>');
        });

        it('falls back to the actor for a take control action with no mentioned accounts', () => {
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
                reportActionID: 'take-control-1',
                actorAccountID: 4,
                created: '2024-01-01 00:00:00.000',
                originalMessage: {},
            } as ReportAction;
            expect(ReportActionsUtils.getChangedApproverActionMessage(translateLocal, reportAction)).toBe('changed the approver to <mention-user accountID="4"/>');
        });
    });

    describe('getJoinRequestMessage', () => {
        const joinRequestAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST,
            reportActionID: 'join-request-1',
            created: '2024-10-01 10:00:00.000',
            originalMessage: {
                choice: CONST.REPORT.ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION.ACCEPT,
                policyID: '1',
                accountID: 2,
                email: 'requester@expensify.com',
            },
        };

        it('should use the display name and login when the requester has a first name', () => {
            const userDetail: PersonalDetails = {
                accountID: 2,
                firstName: 'John',
                displayName: 'John Doe',
                login: 'john.doe@expensify.com',
            };

            expect(getJoinRequestMessage(translateLocal, 'Expensify', joinRequestAction, userDetail)).toBe('John Doe (john.doe@expensify.com) requested to join Expensify');
        });

        it('should use only the login when the requester has no first name', () => {
            const userDetail: PersonalDetails = {
                accountID: 2,
                displayName: 'John Doe',
                login: 'john.doe@expensify.com',
            };

            expect(getJoinRequestMessage(translateLocal, 'Expensify', joinRequestAction, userDetail)).toBe('john.doe@expensify.com requested to join Expensify');
        });

        it('should fall back to the email from the original message when the personal details are missing', () => {
            expect(getJoinRequestMessage(translateLocal, 'Expensify', joinRequestAction, undefined)).toBe('requester@expensify.com requested to join Expensify');
        });

        it('should fall back to an empty user when there are neither personal details nor an email', () => {
            const actionWithoutEmail: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST> = {
                ...joinRequestAction,
                originalMessage: {
                    choice: CONST.REPORT.ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION.ACCEPT,
                    policyID: '1',
                    accountID: 2,
                },
            };

            expect(getJoinRequestMessage(translateLocal, 'Expensify', actionWithoutEmail, undefined)).toBe(' requested to join Expensify');
        });
    });

    describe('getAutoPayFeeDisclosureMessage', () => {
        const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE> = {
            actionName: CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE,
            reportActionID: 'auto-pay-fee-disclosure-1',
            created: '2026-11-03 10:00:00.000',
            originalMessage: {policyID: 'ABC123', accountID: 2, bankName: 'Bank <&> Trust', lastFour: '1234'},
        };
        let autoPaySettingsURL: string;

        beforeAll(async () => {
            autoPaySettingsURL = `${await getEnvironmentURL()}/${ROUTES.RULES_AUTO_PAY_REPORTS_UNDER.getRoute('ABC123')}`;
        });

        it('should name the admin and the bank and link to the auto-pay settings', () => {
            const adminDetails: PersonalDetails = {accountID: 2, displayName: 'Jane Admin', login: 'jane@expensify.com'};

            expect(getAutoPayFeeDisclosureMessage(translateLocal, action, adminDetails)).toBe(
                `Global Reimbursements was enabled by Jane Admin on the Bank &lt;&amp;&gt; Trust account ending in 1234. Exact exchange rates and fees cannot be previewed prior to payment when cross-border reports are auto-paid. Review your <a href="${autoPaySettingsURL}">auto-pay settings</a> for more information on rates and fees.`,
            );
        });

        it('should omit an empty bank name and fall back to hidden when the admin details are missing', () => {
            const actionWithoutBankName: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE> = {
                ...action,
                originalMessage: {policyID: 'ABC123', accountID: 2, bankName: '', lastFour: '1234'},
            };

            expect(getAutoPayFeeDisclosureMessage(translateLocal, actionWithoutBankName, undefined)).toBe(
                `Global Reimbursements was enabled by Hidden on the account ending in 1234. Exact exchange rates and fees cannot be previewed prior to payment when cross-border reports are auto-paid. Review your <a href="${autoPaySettingsURL}">auto-pay settings</a> for more information on rates and fees.`,
            );
        });
    });

    describe('getCardIssuedMessage', () => {
        const mockVirtualCardIssuedAction: ReportAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL,
            reportActionID: 'virtual-card-action-123',
            actorAccountID: 123,
            created: '2024-01-01',
            message: [],
            originalMessage: {
                assigneeAccountID: 456,
                cardID: 789,
            },
        } as ReportAction;

        const activeExpensifyCard: Card = {
            cardID: 789,
            state: CONST.EXPENSIFY_CARD.STATE.OPEN,
            bank: 'Expensify Card',
            availableSpend: 0,
            domainName: '',
            lastFourPAN: '',
            lastUpdated: '2024-01-01',
            fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
        } as Card;

        const testPolicyID = 'test-policy-123';
        describe('render virtual card issued messages', () => {
            it('should render a plain text message without card link when no card data is available', () => {
                const messageResult = getCardIssuedMessage({
                    reportAction: mockVirtualCardIssuedAction,
                    shouldRenderHTML: true,
                    policyID: testPolicyID,
                    expensifyCard: undefined,
                    translate: translateLocal,
                    currentUserAccountID: 1,
                    buildDynamicRoute: createDynamicRoute,
                });

                expect(messageResult).toBe('issued <mention-user accountID="456"/> a virtual Expensify Card! The card can be used right away.');
            });

            it('should render a message with clickable card link when the card is active', () => {
                const messageResult = getCardIssuedMessage({
                    reportAction: mockVirtualCardIssuedAction,
                    shouldRenderHTML: true,
                    policyID: testPolicyID,
                    expensifyCard: activeExpensifyCard,
                    translate: translateLocal,
                    currentUserAccountID: 1,
                    buildDynamicRoute: createDynamicRoute,
                });

                expect(messageResult).toBe(
                    `issued <mention-user accountID="456"/> a virtual Expensify Card! The <a href='https://dev.new.expensify.com:8082/settings/card/789'>card</a> can be used right away.`,
                );
            });
        });

        describe('render company card assigned messages with currentUserAccountID', () => {
            const mockCardAssignedAction: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED,
                reportActionID: 'card-assigned-action-123',
                actorAccountID: 123,
                created: '2024-01-01',
                message: [],
                originalMessage: {
                    assigneeAccountID: 456,
                    cardID: 789,
                },
            } as ReportAction;

            const mockCompanyCard: Card = {
                cardID: 789,
                state: CONST.EXPENSIFY_CARD.STATE.OPEN,
                bank: CONST.EXPENSIFY_CARD.BANK,
                availableSpend: 0,
                domainName: '',
                lastFourPAN: '',
                lastUpdated: '2024-01-01',
                fraud: CONST.EXPENSIFY_CARD.FRAUD_TYPES.NONE,
            };

            it('should render company card link when current user is assignee', () => {
                const messageResult = getCardIssuedMessage({
                    reportAction: mockCardAssignedAction,
                    shouldRenderHTML: true,
                    companyCard: mockCompanyCard,
                    translate: translateLocal,
                    currentUserAccountID: 456,
                    buildDynamicRoute: createDynamicRoute,
                });

                expect(messageResult).toContain(`<a href='https://dev.new.expensify.com:8082/settings/wallet'>`);
            });

            it('should render plain text company card when current user is not assignee', () => {
                const messageResult = getCardIssuedMessage({
                    reportAction: mockCardAssignedAction,
                    shouldRenderHTML: true,
                    companyCard: mockCompanyCard,
                    translate: translateLocal,
                    currentUserAccountID: 1,
                    buildDynamicRoute: createDynamicRoute,
                });

                expect(messageResult).not.toContain('<a href=');
            });
        });
    });

    describe('wasActionTakenByCurrentUser', () => {
        const mockAction: ReportAction = {
            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            reportActionID: '1',
            actorAccountID: 42,
            created: '2024-01-01',
            message: [],
        } as ReportAction;

        it('returns true when currentUserAccountID matches actorAccountID', () => {
            expect(wasActionTakenByCurrentUser(mockAction, 42)).toBe(true);
        });

        it('returns false when currentUserAccountID does not match actorAccountID', () => {
            expect(wasActionTakenByCurrentUser(mockAction, 99)).toBe(false);
        });

        it('returns false for undefined reportAction', () => {
            expect(wasActionTakenByCurrentUser(undefined, 42)).toBe(false);
        });

        it('returns false for null reportAction', () => {
            expect(wasActionTakenByCurrentUser(null, 42)).toBe(false);
        });
    });

    describe('isReportActionFromCurrentUser', () => {
        const currentUserAccountID = 42;
        const otherUserAccountID = 99;

        it('returns true for a regular action whose actor is the current user', () => {
            // Given a comment written by the current user
            const action = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, actorAccountID: currentUserAccountID} as ReportAction;

            // When checking whether the action is from the current user
            // Then it matches because actorAccountID equals currentUserAccountID
            expect(isReportActionFromCurrentUser(action, currentUserAccountID)).toBe(true);
        });

        it('returns false for a regular action whose actor is another user', () => {
            // Given a comment written by someone else
            const action = {...createRandomReportAction(1), actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, actorAccountID: otherUserAccountID} as ReportAction;

            // When checking whether the action is from the current user
            // Then it does not match because actorAccountID belongs to another user
            expect(isReportActionFromCurrentUser(action, currentUserAccountID)).toBe(false);
        });

        it('uses childLastActorAccountID for a report preview', () => {
            // Given a report preview where actorAccountID belongs to another user
            // and childLastActorAccountID belongs to the current user
            const action = {
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                actorAccountID: otherUserAccountID,
                childLastActorAccountID: currentUserAccountID,
            } as ReportAction;

            // When checking whether each preview is from the current user
            // Then childLastActorAccountID determines the result, regardless of actorAccountID
            expect(isReportActionFromCurrentUser(action, currentUserAccountID)).toBe(true);
            expect(isReportActionFromCurrentUser({...action, childLastActorAccountID: otherUserAccountID, actorAccountID: currentUserAccountID}, currentUserAccountID)).toBe(false);
        });

        it('returns false for an undefined action', () => {
            // Given no report action
            // When checking whether it is from the current user
            // Then the check returns false because there is no author to match
            expect(isReportActionFromCurrentUser(undefined, currentUserAccountID)).toBe(false);
        });
    });

    describe('isPushScopedToOthers', () => {
        const cardholderAccountID = 1;
        const auditorAccountID = 2;
        const buildDecline = (originalMessage: Record<string, unknown>): ReportAction =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPENSIFY_CARD_SYSTEM_MESSAGE,
                reportActionID: '1',
                actorAccountID: 3,
                created: '2026-10-06',
                message: [],
                originalMessage,
            }) as ReportAction;

        it('returns true for an account outside actionableForAccountIDs when the push is scoped', () => {
            const decline = buildDecline({actionableForAccountIDs: [cardholderAccountID], shouldScopePushToActionableAccounts: true});
            expect(ReportActionsUtils.isPushScopedToOthers(decline, auditorAccountID)).toBe(true);
        });

        it('returns false for an account in actionableForAccountIDs', () => {
            const decline = buildDecline({actionableForAccountIDs: [cardholderAccountID], shouldScopePushToActionableAccounts: true});
            expect(ReportActionsUtils.isPushScopedToOthers(decline, cardholderAccountID)).toBe(false);
        });

        it('returns false when the action does not ask to scope its push', () => {
            const decline = buildDecline({actionableForAccountIDs: [cardholderAccountID]});
            expect(ReportActionsUtils.isPushScopedToOthers(decline, auditorAccountID)).toBe(false);
        });

        it('returns false for an empty reportAction', () => {
            expect(ReportActionsUtils.isPushScopedToOthers(undefined, auditorAccountID)).toBe(false);
        });
    });

    describe('isImportantForCurrentUser', () => {
        const currentUserAccountID = 1;
        const otherAccountID = 2;
        const buildAction = (originalMessage: Record<string, unknown>): ReportAction =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '1',
                actorAccountID: 3,
                created: '2026-10-06',
                message: [],
                originalMessage,
            }) as ReportAction;

        it('returns true when currentUserAccountID is in importantForAccountIDs', () => {
            const action = buildAction({importantForAccountIDs: [currentUserAccountID, otherAccountID]});
            expect(ReportActionsUtils.isImportantForCurrentUser(action, currentUserAccountID)).toBe(true);
        });

        it('returns false when currentUserAccountID is not in importantForAccountIDs', () => {
            const action = buildAction({importantForAccountIDs: [otherAccountID]});
            expect(ReportActionsUtils.isImportantForCurrentUser(action, currentUserAccountID)).toBe(false);
        });

        it('returns false when importantForAccountIDs is an empty array', () => {
            const action = buildAction({importantForAccountIDs: []});
            expect(ReportActionsUtils.isImportantForCurrentUser(action, currentUserAccountID)).toBe(false);
        });

        it('returns false when importantForAccountIDs is absent from the originalMessage', () => {
            const action = buildAction({});
            expect(ReportActionsUtils.isImportantForCurrentUser(action, currentUserAccountID)).toBe(false);
        });

        it('returns false for an undefined reportAction', () => {
            expect(ReportActionsUtils.isImportantForCurrentUser(undefined, currentUserAccountID)).toBe(false);
        });
    });

    describe('doesReportHaveVisibleActions', () => {
        const reportID = 'report_1';
        const visibleComment: ReportAction = {
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            created: '2025-01-01 00:00:00.000',
            message: [{type: 'COMMENT', html: 'hello', text: 'hello'}],
        };
        const createdAction: ReportAction = {
            reportActionID: '2',
            actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
            created: '2025-01-01 00:00:01.000',
            message: [{type: 'COMMENT', html: '', text: ''}],
        };
        const taskCompletedAction: ReportAction = {
            reportActionID: '3',
            actionName: CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED,
            created: '2025-01-01 00:00:02.000',
            message: [{type: 'COMMENT', html: 'completed', text: 'completed'}],
        };

        it('returns false when reportActions is undefined', () => {
            expect(ReportActionsUtils.doesReportHaveVisibleActions(reportID, undefined)).toBe(false);
        });

        it('returns false when reportActions is empty', () => {
            expect(ReportActionsUtils.doesReportHaveVisibleActions(reportID, {})).toBe(false);
        });

        it('returns true when there is a visible comment action', () => {
            expect(ReportActionsUtils.doesReportHaveVisibleActions(reportID, {[visibleComment.reportActionID]: visibleComment})).toBe(true);
        });

        it('returns false when the only action is the CREATED system message', () => {
            expect(ReportActionsUtils.doesReportHaveVisibleActions(reportID, {[createdAction.reportActionID]: createdAction})).toBe(false);
        });

        it('returns false when the only action is a task system message', () => {
            expect(ReportActionsUtils.doesReportHaveVisibleActions(reportID, {[taskCompletedAction.reportActionID]: taskCompletedAction})).toBe(false);
        });

        it('returns true when a visible comment coexists with system messages', () => {
            expect(
                ReportActionsUtils.doesReportHaveVisibleActions(reportID, {
                    [createdAction.reportActionID]: createdAction,
                    [taskCompletedAction.reportActionID]: taskCompletedAction,
                    [visibleComment.reportActionID]: visibleComment,
                }),
            ).toBe(true);
        });
    });

    describe('shouldReportActionBeVisible', () => {
        it.each([
            [true, false],
            [false, true],
        ])('shows an invoice preview only when the invoice is not hidden for the bill receiver (isHiddenForBillReceiver: %s)', async (isHiddenForBillReceiver, expectedVisibility) => {
            // Given an invoice room preview of an invoice that the current user may pay through its linked bill
            const invoiceReportID = '9100';
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${invoiceReportID}`, {reportID: invoiceReportID, type: CONST.REPORT.TYPE.INVOICE, isHiddenForBillReceiver});
            await waitForBatchedUpdates();
            const reportPreviewAction = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({
                reportActionID: '9101',
                reportID: '9102',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2026-11-01 00:00:00.000',
                message: [{type: 'COMMENT', html: 'Invoice', text: 'Invoice'}],
                originalMessage: {linkedReportID: invoiceReportID},
            });

            // When the chat checks whether to show the preview, with and without the cached visibility
            const visibility = ReportActionsUtils.shouldReportActionBeVisible(reportPreviewAction, reportPreviewAction.reportActionID, true);
            const cachedVisibility = ReportActionsUtils.isReportActionVisible(reportPreviewAction, '9102', true, {});

            // Then the bill receiver doesn't see the invoice preview, so the whole message row stays out of the chat
            expect(visibility).toBe(expectedVisibility);
            expect(cachedVisibility).toBe(expectedVisibility);
        });

        it('keeps a closed support ticket action visible', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CLOSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    policyName: '',
                    reason: CONST.REPORT.ARCHIVE_REASON.DEFAULT,
                },
            };

            expect(ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true)).toBe(false);
            expect(ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true, undefined, undefined, true)).toBe(true);
        });

        it('should return false for moved transaction if the report destination is unavailable', () => {
            // Given a moved transaction action but the report destination is not available
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    fromReportID: '2',
                },
            };

            // Then the action should not be visible
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(false);
        });

        it('should return false for actionable card fraud alert if the resolution is recognized', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT,
                reportActionID: '1',
                originalMessage: {
                    resolution: CONST.CARD_FRAUD_ALERT_RESOLUTION.RECOGNIZED,
                    cardID: 123,
                    maskedCardNumber: '1234',
                    triggerAmount: 0,
                    triggerMerchant: 'Merchant',
                },
                created: '2025-09-29',
            };

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, false);
            expect(actual).toBe(false);
        });

        it('should return true for moved transaction if the report destination is available', () => {
            // Given a moved transaction action with a valid message
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    toReportID: '2',
                    fromReportID: '1',
                },
                message: [
                    {
                        type: 'COMMENT',
                        html: 'moved',
                        text: 'moved',
                    },
                ],
            };

            // Then the action should be visible
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return true for REIMBURSED action from OldDot', () => {
            // Given a REIMBURSED action created from OldDot (no isNewDot flag)
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01',
                message: [
                    {
                        type: 'TEXT',
                        style: 'normal',
                        text: 'Reimbursed via ACH',
                    },
                ],
            };

            // Then the action should be visible
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return false for REIMBURSED action that Auth hides', () => {
            // Given a REIMBURSED action created from NewDot, which Auth sends with shouldShow false
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01',
                message: [
                    {
                        type: 'TEXT',
                        style: 'normal',
                        text: 'Reimbursed via ACH',
                    },
                ],
                originalMessage: {isNewDot: true},
                shouldShow: false,
            };

            // Then the action should NOT be visible (IOU PAY action is shown instead)
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(false);
        });

        it('should return false for TAKE_CONTROL when automaticAction is true and mentionedAccountIDs is empty', () => {
            const reportAction = buildTakeControlActionFixture({
                lastModified: '2025-09-29',
                mentionedAccountIDs: [],
                automaticAction: true,
            });

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(false);
        });

        it('should return true for MARKED_REIMBURSED action from OldDot', () => {
            // Given a MARKED_REIMBURSED action created from OldDot (no isNewDot flag)
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01',
                message: [
                    {
                        type: 'TEXT',
                        style: 'normal',
                        text: 'Marked as reimbursed',
                    },
                ],
                originalMessage: {},
            };

            // Then the action should be visible
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return true for TAKE_CONTROL when automaticAction is true but mentionedAccountIDs has values', () => {
            const reportAction = buildTakeControlActionFixture(
                {
                    lastModified: '2025-09-29',
                    mentionedAccountIDs: [123],
                    automaticAction: true,
                },
                [{html: 'took control', type: 'COMMENT', text: 'took control'}],
            );

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return false for MARKED_REIMBURSED action that Auth hides', () => {
            // Given a MARKED_REIMBURSED action created from NewDot, which Auth sends with shouldShow false
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                created: '2025-01-01',
                message: [
                    {
                        type: 'TEXT',
                        style: 'normal',
                        text: 'Marked as reimbursed',
                    },
                ],
                originalMessage: {isNewDot: true},
                shouldShow: false,
            };

            // Then the action should NOT be visible (IOU PAY action is shown instead)
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(false);
        });

        it.each([CONST.REPORT.ACTIONS.TYPE.REIMBURSED, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED] as const)('shows a NewDot %s action that Auth shows', (actionName) => {
            // Given a NewDot payment action on an invoice. Auth sends it with shouldShow true, because paying a bill adds no IOU PAY action to its invoice.
            const reportAction = {
                actionName,
                reportActionID: '1',
                created: '2025-01-01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid this report'}],
                originalMessage: {isNewDot: true},
                shouldShow: true,
            } as ReportAction;

            // When the action's visibility is checked
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);

            // Then it shows, because App follows shouldShow instead of isNewDot
            expect(actual).toBe(true);
        });

        it('hides a NewDot MARKED_REIMBURSED action on an invoice that has an IOU PAY action', async () => {
            // Given an invoice paid in NewDot. PayInvoice adds a MARKED_REIMBURSED action and an IOU PAY action for the same payment, and Auth shows payment actions on invoices.
            const reportID = 'paidInvoiceWithPaySibling';
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
                reportID,
                type: CONST.REPORT.TYPE.INVOICE,
            });
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [
                    {
                        type: 'TEXT',
                        style: 'normal',
                        text: 'marked this report as reimbursed',
                    },
                ],
                originalMessage: {isNewDot: true, message: ''},
                shouldShow: true,
            };
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                reportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {
                    type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                    IOUReportID: reportID,
                    amount: 100,
                    currency: CONST.CURRENCY.USD,
                },
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
                [payAction.reportActionID]: payAction,
            });

            // When the action's visibility is checked for the invoice
            const actual = ReportActionsUtils.shouldReportActionBeVisible(markedReimbursedAction, markedReimbursedAction.reportActionID, true, undefined, reportID);

            // Then it stays hidden, because the IOU PAY action already shows the payment
            expect(actual).toBe(false);
        });

        it('should return false for MARKED_REIMBURSED with stale flags when the report has a sibling IOU PAY action', async () => {
            // Given a MARKED_REIMBURSED action with stale write-time flags (no isNewDot, shouldShow not false)
            const reportID = 'reportWithPaySibling';
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            // And the report also contains a sibling IOU PAY action
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                reportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
                [payAction.reportActionID]: payAction,
            });

            // Then the MARKED_REIMBURSED action should NOT be visible (the IOU PAY action represents the same event)
            const actual = ReportActionsUtils.shouldReportActionBeVisible(markedReimbursedAction, markedReimbursedAction.reportActionID, true);
            expect(actual).toBe(false);
        });

        describe('REIMBURSED next to a Wise PAY action', () => {
            const ENTRY_ID = 30631842;
            const wiseDetails = {creditedAmount: 90711, creditedCurrency: 'EUR', debitBankAccountLast4: '1111', creditBankAccountLast4: '3000'};

            // The update that adds the Wise details also sets shouldShow true on REIMBURSED, which is how the duplicate appears
            const buildReimbursedAction = (reportID: string, entryID = ENTRY_ID) =>
                ({
                    actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                    reportActionID: '1',
                    reportID,
                    created: '2025-01-01 00:00:00',
                    shouldShow: true,
                    message: [{type: 'TEXT', style: 'normal', text: 'reimbursed this report'}],
                    originalMessage: {entryID, method: 'ACH', ...wiseDetails},
                }) as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED>;

            const buildPayAction = (reportID: string, originalMessage: Record<string, unknown> = {}) =>
                ({
                    actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                    reportActionID: '2',
                    reportID,
                    created: '2025-01-01 00:00:01',
                    message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                    originalMessage: {
                        type: CONST.IOU.REPORT_ACTION_TYPE.PAY,
                        IOUReportID: reportID,
                        amount: 100000,
                        currency: CONST.CURRENCY.USD,
                        paymentType: CONST.IOU.PAYMENT_TYPE.VBBA,
                        entryID: ENTRY_ID,
                        ...wiseDetails,
                        ...originalMessage,
                    },
                }) as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;

            const setReportActions = (reportID: string, actions: ReportAction[]) =>
                Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, Object.fromEntries(actions.map((action) => [action.reportActionID, action])));

            it('hides REIMBURSED when the PAY action of the same payment shows the Wise amount and both accounts', async () => {
                // Given a Wise payment whose REIMBURSED action was rewritten with shouldShow true
                const reportID = 'wisePaymentReport';
                const reimbursedAction = buildReimbursedAction(reportID);
                await setReportActions(reportID, [reimbursedAction, buildPayAction(reportID)]);

                // When the REIMBURSED action's visibility is checked
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true);

                // Then it is hidden, because the PAY message already says the same thing
                expect(isVisible).toBe(false);
            });

            it('keeps REIMBURSED visible when the PAY action is a domestic payment', async () => {
                // Given a payment in one currency, whose PAY action has no credited amount
                const reportID = 'domesticPaymentReport';
                const reimbursedAction = buildReimbursedAction(reportID);
                await setReportActions(reportID, [reimbursedAction, buildPayAction(reportID, {creditedAmount: undefined, creditedCurrency: undefined})]);

                // When the REIMBURSED action's visibility is checked
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true);

                // Then it stays visible, because only REIMBURSED names the bank accounts of a domestic payment
                expect(isVisible).toBe(true);
            });

            it('keeps REIMBURSED visible when the Wise PAY action belongs to another payment', async () => {
                // Given an earlier Wise PAY and the REIMBURSED action of a later payment, with no cancellation between them
                const reportID = 'twoPaymentsReport';
                const reimbursedAction = buildReimbursedAction(reportID, 30631999);
                await setReportActions(reportID, [reimbursedAction, buildPayAction(reportID)]);

                // When the REIMBURSED action's visibility is checked
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true);

                // Then it stays visible, because the actions are matched by entry ID, not by their order on the report
                expect(isVisible).toBe(true);
            });

            it('keeps REIMBURSED visible when the Wise PAY action has no employee account to show', async () => {
                // Given a Wise PAY action without the last four digits of the employee's account
                const reportID = 'wisePaymentWithoutCreditAccountReport';
                const reimbursedAction = buildReimbursedAction(reportID);
                await setReportActions(reportID, [reimbursedAction, buildPayAction(reportID, {creditBankAccountLast4: undefined})]);

                // When the REIMBURSED action's visibility is checked
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true);

                // Then it stays visible, because hiding it would lose the account the money went to
                expect(isVisible).toBe(true);
            });

            it('keeps REIMBURSED visible when the Wise PAY action was deleted', async () => {
                // Given a Wise PAY action that was deleted
                const reportID = 'deletedWisePaymentReport';
                const reimbursedAction = buildReimbursedAction(reportID);
                const deletedPayAction = {...buildPayAction(reportID), message: [{type: 'TEXT', style: 'normal', text: '', html: '', deleted: '2025-01-02 00:00:00'}]} as ReportAction<
                    typeof CONST.REPORT.ACTIONS.TYPE.IOU
                >;
                await setReportActions(reportID, [reimbursedAction, deletedPayAction]);

                // When the REIMBURSED action's visibility is checked
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true);

                // Then it stays visible, because no visible PAY message shows the payment
                expect(isVisible).toBe(true);
            });

            it('hides REIMBURSED when only the passed collection has the PAY action with the Wise details', async () => {
                // Given a loaded PAY action that hasn't received the Wise details yet, as for the admin who paid
                const reportID = 'stalePayReport';
                const reimbursedAction = buildReimbursedAction(reportID);
                const stalePayAction = buildPayAction(reportID, {creditedAmount: undefined, creditedCurrency: undefined, creditBankAccountLast4: undefined});
                await setReportActions(reportID, [reimbursedAction, stalePayAction]);

                // When the visibility is checked against a collection, such as a Search snapshot, that has the Wise details
                const snapshotActions = {[reimbursedAction.reportActionID]: reimbursedAction, [stalePayAction.reportActionID]: buildPayAction(reportID)};
                const isVisible = ReportActionsUtils.shouldReportActionBeVisible(reimbursedAction, reimbursedAction.reportActionID, true, undefined, reportID, false, snapshotActions);

                // Then it is hidden, because the snapshot's PAY message already shows the same payment
                expect(isVisible).toBe(false);
            });
        });

        it('should return true for MARKED_REIMBURSED when the report has no sibling IOU PAY action', async () => {
            // Given a MARKED_REIMBURSED action (e.g. created by an ABA/paycheck/non-instant-submit path) with no IOU PAY twin
            const reportID = 'reportWithoutPaySibling';
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
            });

            // Then the MARKED_REIMBURSED action should remain visible (there is no IOU PAY action to fall back on)
            const actual = ReportActionsUtils.shouldReportActionBeVisible(markedReimbursedAction, markedReimbursedAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return false for MARKED_REIMBURSED with a sibling IOU PAY action in the passed collection when the report timeline is not loaded into Onyx', () => {
            // Given a MARKED_REIMBURSED action with stale write-time flags on a report whose actions are not in the Onyx collection
            const reportID = 'reportOnlyInSearchSnapshot';
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            // And a caller-provided collection (e.g. a Search snapshot) that contains a sibling IOU PAY action
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                reportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            const snapshotReportActions = {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
                [payAction.reportActionID]: payAction,
            };

            // When visibility is checked with the caller's collection
            const actual = ReportActionsUtils.isReportActionVisible(markedReimbursedAction, reportID, true, undefined, undefined, snapshotReportActions);

            // Then the MARKED_REIMBURSED action should NOT be visible, because the sibling is found in the passed collection
            expect(actual).toBe(false);
        });

        it('should return false for MARKED_REIMBURSED when Onyx only has the action and the passed collection has the sibling IOU PAY action', async () => {
            // Given a partially loaded Onyx history that contains the MARKED_REIMBURSED action but no PAY action
            const reportID = 'reportPartiallyLoadedInOnyx';
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
            });
            // And a caller-provided collection (e.g. a Search snapshot) that contains the sibling IOU PAY action
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '2',
                reportID,
                created: '2025-01-01 00:00:01',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            const snapshotReportActions = {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
                [payAction.reportActionID]: payAction,
            };

            // When visibility is checked with the caller's collection
            const actual = ReportActionsUtils.isReportActionVisible(markedReimbursedAction, reportID, true, undefined, undefined, snapshotReportActions);

            // Then the MARKED_REIMBURSED action should NOT be visible, because Onyx can't answer and the caller's collection holds the sibling
            expect(actual).toBe(false);
        });

        it('should return true for MARKED_REIMBURSED when the loaded Onyx history separates the PAY action with a cancellation, even if the passed collection has the PAY action', async () => {
            // Given a loaded Onyx history where a PAY was canceled before the manual MARKED_REIMBURSED action
            const reportID = 'reportWithCanceledPayInOnyx';
            const payAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'paid'}],
                originalMessage: {type: CONST.IOU.REPORT_ACTION_TYPE.PAY, IOUReportID: reportID, amount: 100, currency: CONST.CURRENCY.USD},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>;
            const canceledAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
                reportActionID: '2',
                reportID,
                created: '2025-01-01 00:00:10',
                message: [{type: 'TEXT', style: 'normal', text: 'canceled payment'}],
                originalMessage: {},
            } as ReportAction;
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '3',
                reportID,
                created: '2025-01-01 00:00:20',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
                [payAction.reportActionID]: payAction,
                [canceledAction.reportActionID]: canceledAction,
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
            });
            // And a filtered caller-provided collection that omits the cancellation
            const snapshotReportActions = {
                [payAction.reportActionID]: payAction,
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
            };

            // When visibility is checked with the caller's collection
            const actual = ReportActionsUtils.isReportActionVisible(markedReimbursedAction, reportID, true, undefined, undefined, snapshotReportActions);

            // Then the MARKED_REIMBURSED action should stay visible, because the complete Onyx history shows it belongs to a new payment attempt
            expect(actual).toBe(true);
        });

        it('should return true for MARKED_REIMBURSED when the passed collection has no PAY action', () => {
            // Given a MARKED_REIMBURSED action on a report whose actions are not in the Onyx collection
            const reportID = 'reportOnlyInSearchSnapshotWithoutPay';
            const markedReimbursedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
                reportActionID: '1',
                reportID,
                created: '2025-01-01 00:00:00',
                message: [{type: 'TEXT', style: 'normal', text: 'Marked as reimbursed'}],
                originalMessage: {},
            };

            // When visibility is checked with a caller-provided collection that only contains the MARKED_REIMBURSED action
            const actual = ReportActionsUtils.isReportActionVisible(markedReimbursedAction, reportID, true, undefined, undefined, {
                [markedReimbursedAction.reportActionID]: markedReimbursedAction,
            });

            // Then the MARKED_REIMBURSED action should stay visible, because there is no PAY action to replace it
            expect(actual).toBe(true);
        });

        it('should return true for TAKE_CONTROL when automaticAction is false', () => {
            const reportAction = buildTakeControlActionFixture(
                {
                    lastModified: '2025-09-29',
                    mentionedAccountIDs: [],
                    automaticAction: false,
                },
                [{html: 'took control', type: 'COMMENT', text: 'took control'}],
            );

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return true for TAKE_CONTROL when automaticAction is not set', () => {
            const reportAction = buildTakeControlActionFixture(
                {
                    lastModified: '2025-09-29',
                    mentionedAccountIDs: [456],
                },
                [{html: 'took control', type: 'COMMENT', text: 'took control'}],
            );

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true);
            expect(actual).toBe(true);
        });

        it('should return false for a whisper targeted to another user when currentUserAccountID is provided', () => {
            const OTHER_USER_ACCOUNT_ID = 999;
            const CURRENT_USER_ACCOUNT_ID = 123;
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '1',
                created: '2025-09-29',
                message: [{html: 'secret', type: 'COMMENT', text: 'secret', whisperedTo: [OTHER_USER_ACCOUNT_ID]}],
                originalMessage: {html: 'secret', whisperedTo: [OTHER_USER_ACCOUNT_ID]},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>;

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true, CURRENT_USER_ACCOUNT_ID);
            expect(actual).toBe(false);
        });

        it('should return true for a whisper targeted to the current user when currentUserAccountID is provided', () => {
            const CURRENT_USER_ACCOUNT_ID = 123;
            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '1',
                created: '2025-09-29',
                message: [{html: 'secret', type: 'COMMENT', text: 'secret', whisperedTo: [CURRENT_USER_ACCOUNT_ID]}],
                originalMessage: {html: 'secret', whisperedTo: [CURRENT_USER_ACCOUNT_ID]},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>;

            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true, CURRENT_USER_ACCOUNT_ID);
            expect(actual).toBe(true);
        });

        it('should return false for an actionable report mention whisper when the user cannot create rooms on the policy', () => {
            // Given a policy chat where the current user has the approve-only role
            const reportID = '9001';
            const policyID = 'policy_approve_only';
            const policy: Policy = {
                id: policyID,
                name: 'Approve Only Policy',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.APPROVE_ONLY,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
            };

            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                reportActionID: '1',
                reportID,
                created: '2025-09-29',
                message: [{html: 'create room?', type: 'COMMENT', text: 'create room?'}],
                originalMessage: {},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER>;

            // When checking visibility of the room creation whisper
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true, undefined, reportID, false, undefined, policy, 'member@test.com');

            // Then it is hidden because approve-only members cannot create policy rooms
            expect(actual).toBe(false);
        });

        it('should return true for an actionable report mention whisper when the user can create rooms on the policy', () => {
            // Given a policy chat where the current user has the member role
            const reportID = '9002';
            const policyID = 'policy_member';
            const policy: Policy = {
                id: policyID,
                name: 'Member Policy',
                type: CONST.POLICY.TYPE.CORPORATE,
                role: CONST.POLICY.ROLE.USER,
                owner: 'owner@test.com',
                outputCurrency: CONST.CURRENCY.USD,
            };

            const reportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER,
                reportActionID: '1',
                reportID,
                created: '2025-09-29',
                message: [{html: 'create room?', type: 'COMMENT', text: 'create room?'}],
                originalMessage: {},
            } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER>;

            // When checking visibility of the room creation whisper
            const actual = ReportActionsUtils.shouldReportActionBeVisible(reportAction, reportAction.reportActionID, true, undefined, reportID, false, undefined, policy, 'member@test.com');

            // Then it is visible because regular members can create policy rooms
            expect(actual).toBe(true);
        });
    });

    describe('getPolicyChangeLogUpdateEmployee', () => {
        it('should remove SMS domain when the email is a phone number', () => {
            const email = '+919383833920@expensify.sms';
            const newValue = 'test';
            const previousValue = '';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    field: CONST.CUSTOM_FIELD_KEYS.customField1,
                    newValue,
                    oldValue: previousValue,
                },
            };

            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            const expected = translateLocal('report.actions.type.updatedCustomField1', formatPhoneNumber(email), newValue, previousValue);
            expect(actual).toBe(expected);
        });

        it('should concatenate multiple field changes when fields array is present', () => {
            const email = 'employee@example.com';
            const newRole = CONST.POLICY.ROLE.ADMIN;
            const previousRole = CONST.POLICY.ROLE.USER;
            const customFieldNewValue = '12';
            const customFieldOldValue = '10';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    fields: [
                        {
                            field: CONST.CUSTOM_FIELD_KEYS.customField1,
                            newValue: customFieldNewValue,
                            oldValue: customFieldOldValue,
                        },
                        {
                            field: 'role',
                            newValue: newRole,
                            oldValue: previousRole,
                        },
                    ],
                },
            };

            const formattedEmail = formatPhoneNumber(email);
            const expectedCustomFieldMessage = translateLocal('report.actions.type.updatedCustomField1', formattedEmail, customFieldNewValue, customFieldOldValue);
            const expectedRoleMessage = translateLocal(
                'report.actions.type.updateRole',
                formattedEmail,
                translateLocal('workspace.common.roleName', previousRole).toLowerCase(),
                translateLocal('workspace.common.roleName', newRole).toLowerCase(),
            );

            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(actual).toBe(`${expectedCustomFieldMessage}, ${expectedRoleMessage}`);
        });

        it('should show an approval workflow message instead of a role change when submitsTo changes', () => {
            // Given an employee update where only the approver (submitsTo) changed
            const email = 'employee@example.com';
            const newApprover = 'new.approver@example.com';
            const previousApprover = 'old.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.SUBMITS_TO,
                    newValue: newApprover,
                    oldValue: previousApprover,
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it describes the approver change, because the user's role did not change
            expect(actual).toBe(translateLocal('workspaceActions.changedSubmitsToApprover', {members: email, approver: newApprover, previousApprover}));
        });

        it('should show a default approver message when submitsTo is cleared', () => {
            // Given an employee update where submitsTo was cleared, like a member import with a blank Submit To value
            const email = 'employee@example.com';
            const previousApprover = 'old.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.SUBMITS_TO,
                    newValue: '',
                    oldValue: previousApprover,
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it says reports now go to the default approver, because an empty submitsTo means the member uses the default approver
            expect(actual).toBe(translateLocal('workspaceActions.changedSubmitsToDefault', {members: email, previousApprover}));
        });

        it('should show a stopped forwarding message when forwardsTo is cleared', () => {
            // Given an employee update where forwardsTo was removed
            const email = 'approver@example.com';
            const previousForwardsTo = 'final.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.FORWARDS_TO,
                    newValue: '',
                    oldValue: previousForwardsTo,
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it says forwarding stopped, because there is no new forwardsTo approver
            expect(actual).toBe(translateLocal('workspaceActions.removedForwardsTo', {approver: email, previousForwardsTo}));
        });

        it('should fall back to the server message for a field without dedicated copy', () => {
            // Given an employee update for a field App has no copy for, alongside a role change
            const serverText = 'updated the someNewField of employee@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: serverText, text: serverText}],
                previousMessage: [],
                originalMessage: {
                    email: 'employee@example.com',
                    fields: [
                        {field: 'someNewField', newValue: 'new', oldValue: 'old'},
                        {field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.ROLE, newValue: CONST.POLICY.ROLE.ADMIN, oldValue: CONST.POLICY.ROLE.USER},
                    ],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then the server message is used, so the unknown field is not reported as a role change or silently dropped
            expect(actual).toBe(serverText);
        });

        it('should show an approval limit message in the currency saved on the action when approvalLimit changes', () => {
            // Given an employee update where only the approval limit changed, with the currency and limits saved on the action
            const email = 'approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    currency: CONST.CURRENCY.EUR,
                    limit: 200000,
                    previousLimit: 100000,
                    fields: [{field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT, newValue: 200000, oldValue: 100000}],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it describes the new and previous limits in the saved currency, so the log doesn't change when the workspace currency changes later
            expect(actual).toBe(
                translateLocal('workspaceActions.changedApprovalLimit', {
                    member: email,
                    limit: convertToDisplayString(200000, CONST.CURRENCY.EUR),
                    previousLimit: convertToDisplayString(100000, CONST.CURRENCY.EUR),
                }),
            );
        });

        it('should fall back to the server message for an older approvalLimit change without a saved currency', () => {
            // Given an approval limit change logged before the currency was saved on the action
            const serverText = 'added a approvalLimit of "" to approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: serverText, text: serverText}],
                previousMessage: [],
                originalMessage: {
                    email: 'approver@example.com',
                    fields: [{field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT, newValue: 200000, oldValue: 100000}],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then the server message is used, because guessing the currency could show the wrong amount
            expect(actual).toBe(serverText);
        });

        it('should use the limit saved on the action when only overLimitForwardsTo changes', () => {
            // Given an employee update where only the over-limit approver changed, and the member's unchanged limit is saved on the action
            const email = 'approver@example.com';
            const newApprover = 'new.approver@example.com';
            const previousApprover = 'old.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    currency: CONST.CURRENCY.USD,
                    limit: 100000,
                    previousLimit: 100000,
                    fields: [{field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO, newValue: newApprover, oldValue: previousApprover}],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it describes the new over-limit approver with the saved limit, without a previous limit because it didn't change
            expect(actual).toBe(
                translateLocal('workspaceActions.changedOverLimitForwardsTo', {
                    member: email,
                    approver: newApprover,
                    limit: convertToDisplayString(100000, CONST.CURRENCY.USD),
                    previousApprover,
                }),
            );
        });

        it('should show one stopped forwarding message when overLimitForwardsTo and approvalLimit are cleared together', () => {
            // Given an employee update that clears both the approval limit and the over-limit approver
            const email = 'approver@example.com';
            const previousApprover = 'old.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    currency: CONST.CURRENCY.USD,
                    limit: 0,
                    previousLimit: 200000,
                    fields: [
                        {field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT, newValue: '', oldValue: 200000},
                        {field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO, newValue: '', oldValue: previousApprover},
                    ],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then the cleared limit is folded into a single message, because the removed over-limit approver already names the previous limit
            expect(actual).toBe(
                translateLocal('workspaceActions.removedOverLimitForwardsTo', {member: email, previousApprover, previousLimit: convertToDisplayString(200000, CONST.CURRENCY.USD)}),
            );
        });

        it('should show the limit and approver together when overLimitForwardsTo is set with a new approvalLimit', () => {
            // Given an employee update that sets an approval limit and an over-limit approver for the first time
            const email = 'approver@example.com';
            const newApprover = 'new.approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    currency: CONST.CURRENCY.USD,
                    limit: 100000,
                    previousLimit: 0,
                    fields: [
                        {field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT, newValue: 100000, oldValue: ''},
                        {field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO, newValue: newApprover, oldValue: ''},
                    ],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then it shows a single "set" message with the new limit saved on the action
            expect(actual).toBe(
                translateLocal('workspaceActions.changedOverLimitForwardsTo', {member: email, approver: newApprover, limit: convertToDisplayString(100000, CONST.CURRENCY.USD)}),
            );
        });

        it('should fall back to the server message when the approval limit is unknown', () => {
            // Given an older over-limit approver change with no currency or limit saved on the action
            const serverText = 'updated the overLimitForwardsTo of approver@example.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: serverText, text: serverText}],
                previousMessage: [],
                originalMessage: {
                    email: 'approver@example.com',
                    fields: [{field: CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO, newValue: 'new.approver@example.com', oldValue: 'old.approver@example.com'}],
                },
            };

            // When the message is built
            const actual = ReportActionsUtils.getPolicyChangeLogUpdateEmployee(translateLocal, formatPhoneNumber, action, convertToDisplayString);

            // Then the server message is used, because the over-limit copy needs a limit and we should not invent one
            expect(actual).toBe(serverText);
        });
    });

    describe('getPolicyChangeLogDeleteMemberMessage', () => {
        it('should remove SMS domain when the email is a phone number', () => {
            const email = '+919383833920@expensify.sms';
            const role = CONST.POLICY.ROLE.USER;
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE,
                message: [],
                previousMessage: [],
                originalMessage: {
                    email,
                    role,
                },
            };

            const actual = ReportActionsUtils.getPolicyChangeLogDeleteMemberMessage(translateLocal, formatPhoneNumber, action);
            const expected = translateLocal('report.actions.type.removeMember', formatPhoneNumber(email), translateLocal('workspace.common.roleName', role).toLowerCase());
            expect(actual).toBe(expected);
        });
    });

    describe('getAgentPromptUpdatedMessageHTML', () => {
        it('renders the modifier as a mention and escapes the prompts', () => {
            const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED>>({
                actionName: CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED,
                reportActionID: '1',
                originalMessage: {
                    previousPrompt: '<strong>Review every expense</strong>',
                    newPrompt: 'Review expenses over $100',
                    updatedByAccountID: 1,
                    updatedBy: 'owner@expensify.com',
                },
            });

            const message = ReportActionsUtils.getAgentPromptUpdatedMessageHTML(translateLocal, action);

            expect(message).toContain('<mention-user accountID="1"/>');
            expect(message).toContain('&lt;strong&gt;Review every expense&lt;/strong&gt;');
            expect(message).not.toContain('<strong>');
        });
    });

    describe('isDeletedAction', () => {
        it('should keep an agent prompt update with an empty message visible', () => {
            const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED>>({
                actionName: CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED,
                reportActionID: '1',
                message: [],
                originalMessage: {
                    previousPrompt: 'Review every expense',
                    newPrompt: 'Review expenses over $100',
                    updatedByAccountID: 1,
                    updatedBy: 'owner@expensify.com',
                },
            });

            expect(ReportActionsUtils.isDeletedAction(action)).toBe(false);
            expect(ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true)).toBe(true);
        });

        it('should keep a merged expense deleted action with an empty message visible', () => {
            // Given the action the backend adds to the submitter's report when an admin merges their expenses, which has no message fragments
            const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MERGED_EXPENSE_DELETED>>({
                actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_EXPENSE_DELETED,
                reportActionID: '1',
                message: [],
            });

            // When checking whether the action is deleted and whether it is visible
            const isDeleted = ReportActionsUtils.isDeletedAction(action);
            const isVisible = ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true);

            // Then it is not treated as deleted and is shown in the report
            expect(isDeleted).toBe(false);
            expect(isVisible).toBe(true);
        });

        it('should return false if the action is a hold or unhold action', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.HOLD | typeof CONST.REPORT.ACTIONS.TYPE.UNHOLD> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
                created: '2025-09-29',
                reportActionID: '1',
                originalMessage: undefined,
                message: [
                    {
                        type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                        text: 'Hold',
                    },
                ],
                previousMessage: [],
            };
            expect(ReportActionsUtils.isDeletedAction(action)).toBe(false);
        });

        it('should return false for a policy copy action with an empty message', () => {
            // Given a policy copy action, which has an empty message by design and would otherwise look like a legacy deleted comment
            const action = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_OVERVIEW,
                reportActionID: '1',
                message: [],
            });

            // When we check whether it is deleted
            const isDeleted = ReportActionsUtils.isDeletedAction(action);

            // Then it is not treated as deleted, because policy copy actions are excluded from the deleted message check
            expect(isDeleted).toBe(false);
        });

        it('should return true when only the original message is marked as deleted', () => {
            // Given a comment whose message still has html but whose original message is marked as deleted
            const action = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '1',
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: 'Hello', text: 'Hello'}],
                originalMessage: {html: 'Hello', deleted: '2025-01-01 00:00:00.000'},
            });

            // When we check whether it is deleted
            const isDeleted = ReportActionsUtils.isDeletedAction(action);

            // Then it is treated as deleted, because the original message deletion flag is still checked after the message fragment checks
            expect(isDeleted).toBe(true);
        });
    });

    describe('getFilteredReportActionsForReportView', () => {
        it('should filter out only money request actions whose parent action is deleted', () => {
            // Given an IOU action and a comment, both flagged as deleted parent actions with visible children
            const deletedParentMessage = [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: '', text: '', isDeletedParentAction: true}];
            const moneyRequestAction = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                reportActionID: '1',
                childVisibleActionCount: 2,
                message: deletedParentMessage,
            });
            const commentAction = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '2',
                childVisibleActionCount: 2,
                message: deletedParentMessage,
            });

            // When we filter the actions for the report view
            const filteredActions = ReportActionsUtils.getFilteredReportActionsForReportView([moneyRequestAction, commentAction]);

            // Then only the comment remains, because the deleted parent filter applies to money request actions only
            expect(filteredActions).toEqual([commentAction]);
        });
    });

    describe('getHarvestCreatedExpenseReportMessage', () => {
        let environmentURL: string;
        beforeAll(async () => {
            environmentURL = await getEnvironmentURL();
        });

        it('should return the correct message with a valid report ID and report name', () => {
            const reportID = '12345';
            const reportName = 'Test Expense Report';
            const expectedMessage = translateLocal('reportAction.harvestCreatedExpenseReport', `${environmentURL}/${ROUTES.REPORT_WITH_ID.getRoute(reportID)}`, reportName);

            const result = ReportActionsUtils.getHarvestCreatedExpenseReportMessage(reportID, reportName, translateLocal);

            expect(result).toBe(expectedMessage);
        });

        // Guards regression #90422: when the harvest report is absent from Onyx, getReportName returns ''
        // and the message previously rendered an empty hyperlink on screen and an empty span when copied.
        it('should fall back to "#<reportID>" when the report name is empty', () => {
            const reportID = '12345';
            const expectedMessage = translateLocal('reportAction.harvestCreatedExpenseReport', `${environmentURL}/${ROUTES.REPORT_WITH_ID.getRoute(reportID)}`, `#${reportID}`);

            const result = ReportActionsUtils.getHarvestCreatedExpenseReportMessage(reportID, '', translateLocal);

            expect(result).toBe(expectedMessage);
        });
    });

    describe('getCreatedReportForUnapprovedTransactionsMessage', () => {
        it('should describe the unapproved expenses after partial approval', () => {
            // Given a report split because only selected expenses were approved
            // When the new report's system message is built
            const result = getCreatedReportForUnapprovedTransactionsMessage('123456', 'Original Report', false, translateLocal, true);

            // Then the submitter sees why the remaining expenses need review
            expect(result).toContain('expenses left for review');
            expect(result).not.toContain('held expenses');
        });

        it('should return the correct message with a valid report ID and report name when report is not deleted', () => {
            const reportID = '67890';
            const reportName = 'Original Report';
            const isReportDeleted = false;
            const reportUrl = getReportURLForCurrentContext(reportID);
            const expectedMessage = translateLocal('reportAction.createdReportForUnapprovedTransactions', reportUrl, reportName, reportID, isReportDeleted);

            const result = getCreatedReportForUnapprovedTransactionsMessage(reportID, reportName, isReportDeleted, translateLocal);

            expect(result).toBe(expectedMessage);
        });

        it('should return a message with plain reportID when report is deleted', () => {
            const isReportDeleted = true;
            const result = getCreatedReportForUnapprovedTransactionsMessage('123456', 'Some Name', isReportDeleted, translateLocal);

            expect(result).toBe('created this report for any held expenses from deleted report #123456');
        });

        it('should handle undefined reportID and report is deleted', () => {
            const isReportDeleted = true;
            const result = getCreatedReportForUnapprovedTransactionsMessage(undefined, 'Some Name', isReportDeleted, translateLocal);

            expect(result).toBe('');
        });
    });

    describe('isDynamicExternalWorkflowSubmitFailedAction', () => {
        it('should return true for DEW_SUBMIT_FAILED action type', () => {
            // Given a report action with DEW_SUBMIT_FAILED action type
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                created: '2025-11-21',
                reportActionID: '1',
                originalMessage: {
                    message: 'This report contains an Airfare expense that is missing the Flight Destination tag.',
                    automaticAction: true,
                },
                message: [],
                previousMessage: [],
            };

            // When checking if the action is a DEW submit failed action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitFailedAction(action);

            // Then it should return true because the action type is DEW_SUBMIT_FAILED
            expect(result).toBe(true);
        });

        it('should return false for non-DEW_SUBMIT_FAILED action type', () => {
            // Given a report action with SUBMITTED action type (not DEW_SUBMIT_FAILED)
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '2025-11-21',
                reportActionID: '1',
                originalMessage: {
                    amount: 10000,
                    currency: 'USD',
                },
                message: [],
                previousMessage: [],
            };

            // When checking if the action is a DEW submit failed action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitFailedAction(action);

            // Then it should return false because the action type is not DEW_SUBMIT_FAILED
            expect(result).toBe(false);
        });

        it('should return false for null action', () => {
            // Given a null action

            // When checking if the action is a DEW submit failed action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitFailedAction(null);

            // Then it should return false because the action is null
            expect(result).toBe(false);
        });
    });

    describe('getMostRecentActiveDEWSubmitFailedAction', () => {
        it('should return the DEW action when DEW_SUBMIT_FAILED exists and no SUBMITTED action exists', () => {
            // Given report actions containing only a DEW_SUBMIT_FAILED action
            const actionId1 = '1';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return the DEW action because there's no subsequent SUBMITTED action
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe(actionId1);
        });

        it('should return the DEW action when DEW_SUBMIT_FAILED is more recent than SUBMITTED', () => {
            // Given report actions where DEW_SUBMIT_FAILED occurred after SUBMITTED
            const actionId1 = '1';
            const actionId2 = '2';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        amount: 10000,
                        currency: 'USD',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId2,
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return the DEW action because it's more recent than the SUBMITTED action
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe(actionId2);
        });

        it('should return undefined when SUBMITTED is more recent than DEW_SUBMIT_FAILED', () => {
            // Given report actions where SUBMITTED occurred after DEW_SUBMIT_FAILED
            const actionId1 = '1';
            const actionId2 = '2';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId2,
                    originalMessage: {
                        amount: 10000,
                        currency: 'USD',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return undefined because a successful SUBMITTED action supersedes the DEW failure
            expect(result).toBeUndefined();
        });

        it('should return undefined when no DEW_SUBMIT_FAILED action exists', () => {
            // Given report actions containing only a SUBMITTED action (no DEW failures)
            const actionId1 = '1';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        amount: 10000,
                        currency: 'USD',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return undefined because there are no DEW failures
            expect(result).toBeUndefined();
        });

        it('should return undefined for empty report actions', () => {
            // Given an empty report actions object

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction({});

            // Then it should return undefined because there are no actions
            expect(result).toBeUndefined();
        });

        it('should handle array input and return the DEW action when it is most recent', () => {
            // Given an array of report actions where DEW_SUBMIT_FAILED is more recent
            const reportActionsArray: ReportAction[] = [
                {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: '1',
                    originalMessage: {
                        amount: 10000,
                        currency: 'USD',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
                {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: '2',
                    originalMessage: {
                        message: 'DEW submit failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
            ];

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActionsArray);

            // Then it should return the DEW action because it's the most recent
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe('2');
        });

        it('should return the most recent DEW action when multiple DEW failures and submissions exist', () => {
            // Given report actions with multiple DEW failures and submissions, where the latest DEW failure is most recent
            const actionId1 = '1';
            const actionId2 = '2';
            const actionId3 = '3';
            const actionId4 = '4';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 08:00:00',
                    reportActionID: actionId1,
                    originalMessage: {amount: 10000, currency: 'USD'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId2,
                    originalMessage: {message: 'First DEW failure'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
                [actionId3]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId3,
                    originalMessage: {amount: 10000, currency: 'USD'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
                [actionId4]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 11:00:00',
                    reportActionID: actionId4,
                    originalMessage: {message: 'Second DEW failure'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return the most recent DEW action (11:00) because it's after the most recent SUBMITTED (10:00)
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe(actionId4);
        });

        it('should return undefined when most recent SUBMITTED is after all DEW failures', () => {
            // Given report actions where SUBMITTED is more recent than all DEW failures
            const actionId1 = '1';
            const actionId2 = '2';
            const actionId3 = '3';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 08:00:00',
                    reportActionID: actionId1,
                    originalMessage: {message: 'First DEW failure'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId2,
                    originalMessage: {message: 'Second DEW failure'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED>,
                [actionId3]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId3,
                    originalMessage: {amount: 10000, currency: 'USD'},
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
            };

            // When getting the most recent active DEW submit failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWSubmitFailedAction(reportActions);

            // Then it should return undefined because the successful submission supersedes all prior DEW failures
            expect(result).toBeUndefined();
        });
    });

    describe('hasPendingDEWSubmit', () => {
        it('should return true when pendingExpenseAction is SUBMIT and isDEWPolicy is true', () => {
            // Given reportMetadata with pendingExpenseAction SUBMIT and isDEWPolicy is true
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
            };

            // When checking if there's a pending DEW submit
            const result = ReportActionsUtils.hasPendingDEWSubmit(reportMetadata, true);

            // Then it should return true
            expect(result).toBe(true);
        });

        it('should return false when pendingExpenseAction is SUBMIT but isDEWPolicy is false', () => {
            // Given reportMetadata with pendingExpenseAction SUBMIT but isDEWPolicy is false
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
            };

            // When checking if there's a pending DEW submit with isDEWPolicy false
            const result = ReportActionsUtils.hasPendingDEWSubmit(reportMetadata, false);

            // Then it should return false because the policy is not DEW
            expect(result).toBe(false);
        });

        it('should return false when pendingExpenseAction is not SUBMIT', () => {
            // Given reportMetadata with pendingExpenseAction APPROVE (not SUBMIT)
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
            };

            // When checking if there's a pending DEW submit
            const result = ReportActionsUtils.hasPendingDEWSubmit(reportMetadata, true);

            // Then it should return false because pendingExpenseAction is APPROVE, not SUBMIT
            expect(result).toBe(false);
        });

        it('should return false when pendingExpenseAction is undefined', () => {
            // Given reportMetadata without pendingExpenseAction
            const reportMetadata = {};

            // When checking if there's a pending DEW submit
            const result = ReportActionsUtils.hasPendingDEWSubmit(reportMetadata, true);

            // Then it should return false
            expect(result).toBe(false);
        });

        it('should return false when reportMetadata is undefined', () => {
            // Given undefined reportMetadata

            // When checking if there's a pending DEW submit
            const result = ReportActionsUtils.hasPendingDEWSubmit(undefined, true);

            // Then it should return false
            expect(result).toBe(false);
        });
    });

    describe('getMostRecentActiveDEWApproveFailedAction', () => {
        it('should return the DEW action when DEW_APPROVE_FAILED exists and no approval action exists', () => {
            // Given report actions containing only a DEW_APPROVE_FAILED action
            const actionId1 = '1';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        message: 'DEW approve failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED>,
            };

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction(reportActions);

            // Then it should return the DEW action because there's no subsequent approval action
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe(actionId1);
        });

        it('should return the DEW action when DEW_APPROVE_FAILED is more recent than APPROVED', () => {
            // Given report actions where DEW_APPROVE_FAILED occurred after APPROVED
            const actionId1 = '1';
            const actionId2 = '2';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        expenseReportID: actionId1,
                        amount: 1,
                        currency: CONST.CURRENCY.USD,
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId2,
                    originalMessage: {
                        message: 'DEW approve failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED>,
            };

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction(reportActions);

            // Then it should return the DEW action because it's more recent than the APPROVED action
            expect(result).toBeDefined();
            expect(result?.reportActionID).toBe(actionId2);
        });

        it('should return undefined when APPROVED is more recent than DEW_APPROVE_FAILED', () => {
            // Given report actions where APPROVED occurred after DEW_APPROVE_FAILED
            const actionId1 = '1';
            const actionId2 = '2';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        message: 'DEW approve failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId2,
                    originalMessage: {
                        expenseReportID: actionId2,
                        amount: 1,
                        currency: CONST.CURRENCY.USD,
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED>,
            };

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction(reportActions);

            // Then it should return undefined because a successful APPROVED action supersedes the DEW failure
            expect(result).toBeUndefined();
        });

        it('should return undefined when FORWARDED is more recent than DEW_APPROVE_FAILED', () => {
            // Given report actions where FORWARDED occurred after DEW_APPROVE_FAILED
            const actionId1 = '1';
            const actionId2 = '2';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                    created: '2025-11-21 09:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        message: 'DEW approve failed',
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED>,
                [actionId2]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId2,
                    originalMessage: {
                        expenseReportID: actionId2,
                        amount: 1,
                        currency: CONST.CURRENCY.USD,
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED>,
            };

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction(reportActions);

            // Then it should return undefined because a successful FORWARDED action supersedes the DEW failure
            expect(result).toBeUndefined();
        });

        it('should return undefined when no DEW_APPROVE_FAILED action exists', () => {
            // Given report actions containing only an APPROVED action (no DEW failures)
            const actionId1 = '1';
            const reportActions: ReportActions = {
                [actionId1]: {
                    ...createRandomReportAction(0),
                    actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                    created: '2025-11-21 10:00:00',
                    reportActionID: actionId1,
                    originalMessage: {
                        expenseReportID: actionId1,
                        amount: 1,
                        currency: CONST.CURRENCY.USD,
                    },
                    message: [],
                    previousMessage: [],
                } as ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED>,
            };

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction(reportActions);

            // Then it should return undefined because there are no DEW failures
            expect(result).toBeUndefined();
        });

        it('should return undefined for empty report actions', () => {
            // Given an empty report actions object

            // When getting the most recent active DEW approve failed action
            const result = ReportActionsUtils.getMostRecentActiveDEWApproveFailedAction({});

            // Then it should return undefined because there are no actions
            expect(result).toBeUndefined();
        });
    });

    describe('hasPendingDEWApprove', () => {
        it('should return true when pendingExpenseAction is APPROVE and isDEWPolicy is true', () => {
            // Given reportMetadata with pendingExpenseAction APPROVE and isDEWPolicy is true
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
            };

            // When checking if there's a pending DEW approve
            const result = ReportActionsUtils.hasPendingDEWApprove(reportMetadata, true);

            // Then it should return true
            expect(result).toBe(true);
        });

        it('should return false when pendingExpenseAction is APPROVE but isDEWPolicy is false', () => {
            // Given reportMetadata with pendingExpenseAction APPROVE but isDEWPolicy is false
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.APPROVE,
            };

            // When checking if there's a pending DEW approve with isDEWPolicy false
            const result = ReportActionsUtils.hasPendingDEWApprove(reportMetadata, false);

            // Then it should return false because the policy is not DEW
            expect(result).toBe(false);
        });

        it('should return false when pendingExpenseAction is not APPROVE', () => {
            // Given reportMetadata with pendingExpenseAction SUBMIT (not APPROVE)
            const reportMetadata = {
                pendingExpenseAction: CONST.EXPENSE_PENDING_ACTION.SUBMIT,
            };

            // When checking if there's a pending DEW approve
            const result = ReportActionsUtils.hasPendingDEWApprove(reportMetadata, true);

            // Then it should return false because pendingExpenseAction is SUBMIT, not APPROVE
            expect(result).toBe(false);
        });

        it('should return false when pendingExpenseAction is undefined', () => {
            // Given reportMetadata without pendingExpenseAction
            const reportMetadata = {};

            // When checking if there's a pending DEW approve
            const result = ReportActionsUtils.hasPendingDEWApprove(reportMetadata, true);

            // Then it should return false
            expect(result).toBe(false);
        });

        it('should return false when reportMetadata is undefined', () => {
            // Given undefined reportMetadata

            // When checking if there's a pending DEW approve
            const result = ReportActionsUtils.hasPendingDEWApprove(undefined, true);

            // Then it should return false
            expect(result).toBe(false);
        });
    });

    describe('isDynamicExternalWorkflowSubmitAction', () => {
        it('should return true for SUBMITTED action if workflow is DYNAMICEXTERNAL', () => {
            // Given a report action with SUBMITTED action type and workflow is DYNAMICEXTERNAL
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW submit action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitAction(action);

            // Then it should return true
            expect(result).toBe(true);
        });

        it('should return false for SUBMITTED action if workflow is not DYNAMICEXTERNAL', () => {
            // Given a report action with SUBMITTED action type and workflow is not DYNAMICEXTERNAL
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    workflow: CONST.POLICY.APPROVAL_MODE.BASIC,
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW submit action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitAction(action);

            // Then it should return false
            expect(result).toBe(false);
        });

        it('should return false for non SUBMITTED action', () => {
            // Given a report action with non SUBMITTED action type
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    expenseReportID: '1',
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW submit action
            const result = ReportActionsUtils.isDynamicExternalWorkflowSubmitAction(action);

            // Then it should return false
            expect(result).toBe(false);
        });
    });

    describe('isDynamicExternalWorkflowForwardedAction', () => {
        it('should return true for FORWARDED action if workflow is DYNAMICEXTERNAL', () => {
            // Given a report action with FORWARDED action type and workflow is DYNAMICEXTERNAL
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
                    expenseReportID: '1',
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW forwarded action
            const result = ReportActionsUtils.isDynamicExternalWorkflowForwardedAction(action);

            // Then it should return true
            expect(result).toBe(true);
        });

        it('should return false for FORWARDED action if workflow is not DYNAMICEXTERNAL', () => {
            // Given a report action with FORWARDED action type and workflow is not DYNAMICEXTERNAL
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    workflow: CONST.POLICY.APPROVAL_MODE.BASIC,
                    expenseReportID: '1',
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW forwarded action
            const result = ReportActionsUtils.isDynamicExternalWorkflowForwardedAction(action);

            // Then it should return false
            expect(result).toBe(false);
        });

        it('should return false for non FORWARDED action', () => {
            // Given a report action with non FORWARDED action type
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
                created: '2025-11-21',
                previousMessage: [],
                message: [],
                originalMessage: {
                    expenseReportID: '1',
                    amount: 1,
                    currency: CONST.CURRENCY.USD,
                },
            };

            // When checking if the action is a DEW forwarded action
            const result = ReportActionsUtils.isDynamicExternalWorkflowForwardedAction(action);

            // Then it should return false
            expect(result).toBe(false);
        });
    });

    describe('withDEWRoutedActionsArray', () => {
        it('should add a DEW routed action for each DEW SUBMITTED and FORWARDED action', () => {
            // Given a report actions array with DEW SUBMITTED and FORWARDED actions
            const reportActions: ReportAction[] = [
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'},
                {
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '',
                    reportActionID: '2',
                    originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example@gmail.com'},
                },
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'},
                {
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    created: '',
                    reportActionID: '4',
                    originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example2@gmail.com'},
                },
            ];

            // When extending the array with DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const expected: Array<Partial<ReportAction>> = [
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'},
                {
                    actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                    created: '',
                    reportActionID: '2',
                    originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example@gmail.com'},
                },
                {actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED, reportActionID: '2DEW', originalMessage: {to: 'example@gmail.com', message: ''}},
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'},
                {
                    actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                    created: '',
                    reportActionID: '4',
                    originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example2@gmail.com'},
                },
                {actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED, reportActionID: '4DEW', originalMessage: {to: 'example2@gmail.com', message: ''}},
            ];
            const actual = ReportActionsUtils.withDEWRoutedActionsArray(reportActions);

            // Then DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action should be added for each SUBMITTED and FORWARDED actions to the array
            for (let i = 0; i < expected.length; i++) {
                expect(actual.at(i)).toEqual(expect.objectContaining(expected.at(i)));
            }
        });

        it(`should not add a DEW routed action if we don't have DEW SUBMITTED or FORWARDED action`, () => {
            // Given a report actions array with no DEW SUBMITTED or FORWARDED actions
            const reportActions: ReportAction[] = [
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '', reportActionID: '2'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '', reportActionID: '4'},
            ];

            // When extending the array with DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const expected: ReportAction[] = [
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '', reportActionID: '2'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'},
                {actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '', reportActionID: '4'},
            ];
            const actual = ReportActionsUtils.withDEWRoutedActionsArray(reportActions);

            // Then no DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action should be added to the array
            expect(actual).toEqual(expected);
        });
    });

    describe('withDEWRoutedActionsObject', () => {
        it('should add a DEW routed action for each DEW SUBMITTED and FORWARDED action', () => {
            // Given a report actions collection with DEW SUBMITTED and FORWARDED actions
            const firstAction = {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'};
            const secondAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '',
                reportActionID: '2',
                originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example@gmail.com'},
            };
            const thirdAction = {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'};
            const fourthAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                created: '',
                reportActionID: '4',
                originalMessage: {workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL, to: 'example2@gmail.com'},
            };
            const reportActions: ReportActions = {
                [firstAction.reportActionID]: firstAction,
                [secondAction.reportActionID]: secondAction,
                [thirdAction.reportActionID]: thirdAction,
                [fourthAction.reportActionID]: fourthAction,
            };

            // When extending the collection with DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const secondDEWAction = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                reportActionID: '2DEW',
                originalMessage: {to: 'example@gmail.com', message: ''},
            });
            const fourthDEWAction = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                reportActionID: '4DEW',
                originalMessage: {to: 'example2@gmail.com', message: ''},
            });
            const expected: ReportActions = {
                [firstAction.reportActionID]: firstAction,
                [secondAction.reportActionID]: secondAction,
                [secondDEWAction.reportActionID]: secondDEWAction,
                [thirdAction.reportActionID]: thirdAction,
                [fourthAction.reportActionID]: fourthAction,
                [fourthDEWAction.reportActionID]: fourthDEWAction,
            };
            const actual = ReportActionsUtils.withDEWRoutedActionsObject(reportActions);

            // Then DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action should be added for each SUBMITTED and FORWARDED actions to the collection
            expect(actual).toMatchObject(expected);
        });

        it(`should not add a DEW routed action if we don't have DEW SUBMITTED or FORWARDED action`, () => {
            // Given a report actions collection with no DEW SUBMITTED or FORWARDED actions
            const firstAction = {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '1'};
            const secondAction = {actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, created: '', reportActionID: '2'};
            const thirdAction = {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '', reportActionID: '3'};
            const fourthAction = {actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED, created: '', reportActionID: '4'};
            const reportActions: ReportActions = {
                [firstAction.reportActionID]: firstAction,
                [secondAction.reportActionID]: secondAction,
                [thirdAction.reportActionID]: thirdAction,
                [fourthAction.reportActionID]: fourthAction,
            };

            // When extending the collection with DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const expected: ReportActions = {
                [firstAction.reportActionID]: firstAction,
                [secondAction.reportActionID]: secondAction,
                [thirdAction.reportActionID]: thirdAction,
                [fourthAction.reportActionID]: fourthAction,
            };
            const actual = ReportActionsUtils.withDEWRoutedActionsObject(reportActions);

            // Then no DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action should be added to the collection
            expect(actual).toEqual(expected);
        });
    });

    describe('getDynamicExternalWorkflowRoutedMessage', () => {
        it('should return the routed message', () => {
            // Given a DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action
            const to = 'example@gmail.com';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                created: '',
                originalMessage: {to, message: ''},
            };

            // When getting the DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action message
            const actual = ReportActionsUtils.getDynamicExternalWorkflowRoutedMessage(action, translateLocal);

            // Then it should return the routed due to DEW message with the correct "to" value
            const expected = translateLocal('iou.routedDueToDEW', to, '');
            expect(actual).toBe(expected);
        });

        it('should return the routed message with reason', () => {
            // Given a DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action with a reason message
            const to = 'example@gmail.com';
            const reason = 'the report total exceeds the auto-approval limit';
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
                created: '',
                originalMessage: {to, message: reason},
            };

            // When getting the DYNAMIC_EXTERNAL_WORKFLOW_ROUTED action message
            const actual = ReportActionsUtils.getDynamicExternalWorkflowRoutedMessage(action, translateLocal);

            // Then it should return the routed due to DEW message with the correct "to" value and reason
            const expected = translateLocal('iou.routedDueToDEW', to, reason);
            expect(actual).toBe(expected);
        });
    });

    describe('getForwardedReportActionMessage', () => {
        const buildForwardedAction = (
            originalMessage: Partial<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED>['originalMessage']> = {},
        ): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.FORWARDED,
                created: '2026-06-05 10:00:00',
                reportActionID: '1',
                originalMessage: {
                    amount: 10000,
                    currency: CONST.CURRENCY.USD,
                    expenseReportID: '1',
                    ...originalMessage,
                },
            };

            return action;
        };

        it('should include the memo for a non-DEW forwarded action', () => {
            const memo = 'Testing approval memo';
            const action = buildForwardedAction({message: memo});

            expect(ReportActionsUtils.getForwardedReportActionMessage(action, translateLocal)).toBe(translateLocal('iou.forwarded', memo));
        });

        it('should suppress the memo for a DEW forwarded action with a routed action', () => {
            const action = buildForwardedAction({
                message: 'Testing approval memo',
                to: 'approver@example.com',
                workflow: CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL,
            });

            expect(ReportActionsUtils.getForwardedReportActionMessage(action, translateLocal)).toBe(translateLocal('iou.forwarded'));
        });
    });

    describe('getDelegateSubmitMessage', () => {
        const originalManagerEmail = 'manager@example.com';
        const delegateEmail = 'delegate@example.com';
        const thirdPartyEmail = 'thirdparty@example.com';

        const buildDelegateSubmitAction = (
            originalMessage: Partial<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT>['originalMessage']> = {},
        ): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT> => ({
            actionName: CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
            created: '2026-06-05 10:00:00',
            reportActionID: '1',
            originalMessage: {
                originalManager: originalManagerEmail,
                delegate: delegateEmail,
                ...originalMessage,
            },
        });

        it('returns an empty string when originalManager is missing', () => {
            const action = buildDelegateSubmitAction({originalManager: undefined});

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, thirdPartyEmail)).toBe('');
        });

        it('returns an empty string when delegate is missing', () => {
            const action = buildDelegateSubmitAction({delegate: undefined});

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, thirdPartyEmail)).toBe('');
        });

        it('returns the wingman message when the delegate is not on the policy', () => {
            const action = buildDelegateSubmitAction({isOnPolicy: false});

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, delegateEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitNotOnPolicyForWingman', originalManagerEmail),
            );
        });

        it('returns the original manager message when the delegate is not on the policy', () => {
            const action = buildDelegateSubmitAction({isOnPolicy: false});

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, originalManagerEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitNotOnPolicyAsOriginalManager', originalManagerEmail, delegateEmail),
            );
        });

        it('returns the third-party message when the delegate is not on the policy', () => {
            const action = buildDelegateSubmitAction({isOnPolicy: false});

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, thirdPartyEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitNotOnPolicy', originalManagerEmail, delegateEmail),
            );
        });

        it('returns the wingman message for the cannot-approve-own-report case', () => {
            const action = buildDelegateSubmitAction();

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, delegateEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitCannotApproveOwnReportForWingman', originalManagerEmail),
            );
        });

        it('returns the original manager message for the cannot-approve-own-report case', () => {
            const action = buildDelegateSubmitAction();

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, originalManagerEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitCannotApproveOwnReportAsOriginalManager', delegateEmail),
            );
        });

        it('returns the third-party message for the cannot-approve-own-report case', () => {
            const action = buildDelegateSubmitAction();

            expect(ReportActionsUtils.getDelegateSubmitMessage(translateLocal, action, thirdPartyEmail)).toBe(
                translateLocal('iou.changeApprover.delegateSubmitCannotApproveOwnReport', originalManagerEmail, delegateEmail),
            );
        });
    });

    describe('getPolicyChangeLogMaxExpenseAmountMessage', () => {
        it('should return set message when setting from disabled to a value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmount: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                    newMaxExpenseAmount: 10000,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('set max expense amount to "$100.00"');
        });

        it('should return removed message when setting to disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmount: 10000,
                    newMaxExpenseAmount: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('removed max expense amount (previously "$100.00")');
        });

        it('should return changed message when changing from one value to another', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmount: 10000,
                    newMaxExpenseAmount: 50000,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('changed max expense amount to "$500.00" (previously "$100.00")');
        });
    });

    describe('getOverLimitForwardsToUpdateMessage', () => {
        const member = {email: 'member@example.com', name: 'Member', accountID: 100};
        const approver = {email: 'approver@example.com', name: 'Approver', accountID: 200};
        const previousApprover = {email: 'oldapprover@example.com', name: 'Old Approver', accountID: 300};

        it('should return set message when overLimitForwardsTo is set for the first time', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                reportActionID: '1',
                created: '',
                originalMessage: {member, overLimitForwardsTo: approver, limit: 10000, currency: 'USD'},
            } as ReportAction;
            const result = getOverLimitForwardsToUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe('set the approval workflow for member@example.com to forward reports over $100.00 to approver@example.com');
        });

        it('should return changed message naming only the previous approver when the limit did not change', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                reportActionID: '1',
                created: '',
                originalMessage: {member, overLimitForwardsTo: approver, previousOverLimitForwardsTo: previousApprover, limit: 10000, previousLimit: 10000, currency: 'USD'},
            } as ReportAction;
            const result = getOverLimitForwardsToUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe(
                'changed the approval workflow for member@example.com to forward reports over $100.00 to approver@example.com (previously forwarded to oldapprover@example.com)',
            );
        });

        it('should return changed message naming the previous limit as well when both changed', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                reportActionID: '1',
                created: '',
                originalMessage: {member, overLimitForwardsTo: approver, previousOverLimitForwardsTo: previousApprover, limit: 20000, previousLimit: 10000, currency: 'USD'},
            } as ReportAction;
            const result = getOverLimitForwardsToUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe(
                'changed the approval workflow for member@example.com to forward reports over $200.00 to approver@example.com (previously forwarded reports over $100.00 to oldapprover@example.com)',
            );
        });

        it('should return removed message naming the limit that is going away', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                reportActionID: '1',
                created: '',
                originalMessage: {member, previousOverLimitForwardsTo: previousApprover, previousLimit: 10000, currency: 'USD'},
            } as ReportAction;
            const result = getOverLimitForwardsToUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe('changed the approval workflow for member@example.com to stop forwarding reports over $100.00 (previously forwarded to oldapprover@example.com)');
        });

        it('should not pass a previous limit to the translator when there is no previous approver, even if the limit field changed', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO,
                reportActionID: '1',
                created: '',
                originalMessage: {member, overLimitForwardsTo: approver, limit: 20000, previousLimit: 10000, currency: 'USD'},
            } as ReportAction;
            const translate: LocalizedTranslate = jest.fn().mockReturnValue('translated');

            getOverLimitForwardsToUpdateMessage(translate, formatPhoneNumber, action, convertToDisplayString);

            expect(translate).toHaveBeenCalledWith('workspaceActions.changedOverLimitForwardsTo', {
                member: 'member@example.com',
                approver: 'approver@example.com',
                limit: '$200.00',
                previousApprover: undefined,
                previousLimit: undefined,
            });
        });
    });

    describe('getApprovalLimitUpdateMessage', () => {
        it('should return changed message naming the new and the previous limit and no approver', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    member: {email: 'member@example.com', name: 'Member', accountID: 100},
                    limit: 20000,
                    previousLimit: 10000,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getApprovalLimitUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe('changed the approval workflow for member@example.com to forward reports over $200.00 (previously $100.00)');
        });

        it('should fall back to the report action text when limit or previousLimit is missing', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT,
                reportActionID: '1',
                created: '',
                message: [{type: 'COMMENT', text: 'fallback text'}],
                originalMessage: {
                    member: {email: 'member@example.com', name: 'Member', accountID: 100},
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getApprovalLimitUpdateMessage(translateLocal, formatPhoneNumber, action, convertToDisplayString);
            expect(result).toBe('fallback text');
        });
    });

    describe('getPolicyChangeLogMaxExpenseAgeMessage', () => {
        it('should return set message when setting from disabled to a value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAge: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                    newMaxExpenseAge: 30,
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAgeMessage(translateLocal, action);
            expect(result).toBe('set max expense age to "30" days');
        });

        it('should return removed message when setting to disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAge: 30,
                    newMaxExpenseAge: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAgeMessage(translateLocal, action);
            expect(result).toBe('removed max expense age (previously "30" days)');
        });

        it('should return changed message when changing from one value to another', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAge: 30,
                    newMaxExpenseAge: 60,
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAgeMessage(translateLocal, action);
            expect(result).toBe('changed max expense age to "60" days (previously "30")');
        });
    });

    describe('getWorkspaceUpdateFieldMessage', () => {
        it.each([
            {
                locale: CONST.LOCALES.EN,
                oldValue: '',
                newValue: 'lastDayOfMonth',
                expected: 'set the second semi-monthly report submission date to "Last day of the month"',
            },
            {
                locale: CONST.LOCALES.EN,
                oldValue: undefined,
                newValue: 'lastDayOfMonth',
                expected: 'set the second semi-monthly report submission date to "Last day of the month"',
            },
            {
                locale: CONST.LOCALES.EN,
                oldValue: 'lastDayOfMonth',
                newValue: '20',
                expected: 'updated the second semi-monthly report submission date to "20th" (previously "Last day of the month")',
            },
            {
                locale: CONST.LOCALES.EN,
                oldValue: 20,
                newValue: 'lastBusinessDayOfMonth',
                expected: 'updated the second semi-monthly report submission date to "Last business day of the month" (previously "20th")',
            },
            {
                locale: CONST.LOCALES.ES,
                oldValue: '',
                newValue: 'lastDayOfMonth',
                // cspell:disable-next-line -- Spanish audit copy
                expected: 'establecer la segunda fecha de envío del informe semimensual a "Último día del mes"',
            },
            {
                locale: CONST.LOCALES.ES,
                oldValue: 'lastDayOfMonth',
                newValue: 20,
                // cspell:disable-next-line -- Spanish audit copy
                expected: 'actualizar la segunda fecha de envío del informe semimensual a "20º" (previamente "Último día del mes")',
            },
        ])('localizes the second submission date in $locale from $oldValue to $newValue', async ({locale, oldValue, newValue, expected}) => {
            // Given a second-date action whose server message contains untranslated internal keys
            await IntlStore.load(locale);
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                reportActionID: '1',
                created: '',
                message: [{type: 'COMMENT', text: 'set autoReportingOffsetSecondSemiMonthly to "lastDayOfMonth"'}],
                originalMessage: {
                    updatedField: CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET_SECOND_SEMI_MONTHLY,
                    oldValue,
                    newValue,
                },
            } as ReportAction;

            // When formatting the admins-room entry in the selected language
            const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

            // Then the second date and any previous date are localized rather than using server text
            expect(result).toBe(expected);
        });

        describe.each([
            [1, '1st'],
            [2, '2nd'],
            [3, '3rd'],
            [21, '21st'],
            ['1', '1st'],
            ['15', '15th'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_DAY_OF_MONTH, 'Last day of the month'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_BUSINESS_DAY_OF_MONTH, 'Last business day of the month'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_MONDAY_OF_MONTH, 'Last Monday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_TUESDAY_OF_MONTH, 'Last Tuesday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_WEDNESDAY_OF_MONTH, 'Last Wednesday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_THURSDAY_OF_MONTH, 'Last Thursday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH, 'Last Friday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SATURDAY_OF_MONTH, 'Last Saturday'],
            [CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_SUNDAY_OF_MONTH, 'Last Sunday'],
        ])('monthly offset %s', (offset, displayName) => {
            it('should display the new date instead of the server message', () => {
                // Given a valid monthly date change whose server text must not replace the localized message
                const action = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                    reportActionID: '1',
                    created: '',
                    message: [{type: 'COMMENT', text: 'server message'}],
                    originalMessage: {
                        updatedField: CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET,
                        oldValue: 1,
                        newValue: offset,
                    },
                } as ReportAction;

                // When building the admin log message
                const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

                // Then both dates remain visible, including named weekday offsets
                expect(result).toBe(`updated the monthly report submission date to "${displayName}" (previously "1st")`);
            });

            it('should display the previous date rather than treating it as unset', () => {
                // Given a change away from a saved monthly offset
                const action = {
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                    reportActionID: '1',
                    created: '',
                    originalMessage: {
                        updatedField: CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET,
                        oldValue: offset,
                        newValue: 1,
                    },
                } as ReportAction;

                // When building the admin log message
                const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

                // Then a named previous date keeps the updated wording and is not lost
                expect(result).toBe(`updated the monthly report submission date to "1st" (previously "${displayName}")`);
            });
        });

        it('should use set wording when the previous monthly offset is empty', () => {
            // Given a workspace without a previous monthly date
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    updatedField: CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET,
                    oldValue: '',
                    newValue: CONST.POLICY.AUTO_REPORTING_OFFSET.LAST_FRIDAY_OF_MONTH,
                },
            } as ReportAction;

            // When building the admin log message
            const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

            // Then the new date is translated without inventing a previous date
            expect(result).toBe('set the monthly report submission date to "Last Friday"');
        });

        it('should return the App message when the workspace timezone changes', () => {
            // Given a timezone update whose server text would otherwise be shown as is
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                reportActionID: '1',
                created: '',
                message: [{type: 'COMMENT', text: 'updated timeZone from "America/New_York" to "Asia/Kolkata"'}],
                originalMessage: {
                    updatedField: CONST.POLICY.COLLECTION_KEYS.TIME_ZONE,
                    oldValue: 'America/New_York',
                    newValue: 'Asia/Kolkata',
                },
            } as ReportAction;

            // When building the message
            const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

            // Then App wording is used so the text stays the same whichever server message arrives last
            expect(result).toBe('updated the workspace timezone to "Asia/Kolkata" (previously "America/New_York")');
        });

        it('should return the App message when the workspace had no timezone before', () => {
            // Given a timezone update for a workspace that never had a timezone, so the server sends no old value
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
                reportActionID: '1',
                created: '',
                message: [{type: 'COMMENT', text: 'updated timeZone to "Asia/Kolkata"'}],
                originalMessage: {
                    updatedField: CONST.POLICY.COLLECTION_KEYS.TIME_ZONE,
                    newValue: 'Asia/Kolkata',
                },
            } as ReportAction;

            // When building the message
            const result = getWorkspaceUpdateFieldMessage(translateLocal, action);

            // Then App wording is still used instead of falling back to the server text
            expect(result).toBe('set the workspace timezone to "Asia/Kolkata"');
        });
    });

    describe('getPolicyChangeLogMaxExpenseAmountNoReceiptMessage', () => {
        it('should return set message when setting from disabled to a value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoReceipt: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                    newMaxExpenseAmountNoReceipt: 2500,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('set receipt required amount to "$25.00"');
        });

        it('should return removed message when setting to disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoReceipt: 2500,
                    newMaxExpenseAmountNoReceipt: CONST.POLICY.DISABLED_MAX_EXPENSE_AGE,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('removed receipt required amount (previously "$25.00")');
        });

        it('should return changed message when changing from one value to another', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoReceipt: 2500,
                    newMaxExpenseAmountNoReceipt: 7500,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('changed receipt required amount to "$75.00" (previously "$25.00")');
        });
    });

    describe('getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage', () => {
        it('should return set message when setting from disabled to a value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
                    newMaxExpenseAmountNoItemizedReceipt: 2500,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('set itemized receipt required amount to "$25.00"');
        });

        it('should return removed message when setting to disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoItemizedReceipt: 2500,
                    newMaxExpenseAmountNoItemizedReceipt: CONST.DISABLED_MAX_EXPENSE_VALUE,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('removed itemized receipt required amount (previously "$25.00")');
        });

        it('should return changed message when changing from one value to another', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldMaxExpenseAmountNoItemizedReceipt: 2500,
                    newMaxExpenseAmountNoItemizedReceipt: 7500,
                    currency: 'USD',
                },
            } as ReportAction;
            const result = getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('changed itemized receipt required amount to "$75.00" (previously "$25.00")');
        });
    });

    describe('getAddedCardFeedMessage', () => {
        it('should return translated message when feedName is present', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Visa Commercial',
                },
            } as ReportAction;
            const result = getAddedCardFeedMessage(translateLocal, action);
            expect(result).toBe('added card feed "Visa Commercial"');
        });

        it('should return the Expensify Card message when feedType is ExpensifyCard', () => {
            // Given an added card feed action for an Expensify Card feed shared to the workspace
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'acme.com',
                    feedType: CONST.COMPANY_CARD.LINK_FEED_TYPE.EXPENSIFY_CARD,
                },
            } as ReportAction;

            // When the message is built
            const result = getAddedCardFeedMessage(translateLocal, action);

            // Then it uses the Expensify Card wording so admins can tell it apart from a company card feed
            expect(result).toBe('added "acme.com" Expensify Card feed');
        });
    });

    describe('getRemovedCardFeedMessage', () => {
        it('should return translated message when feedName is present', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Amex Corporate',
                },
            } as ReportAction;
            const result = getRemovedCardFeedMessage(translateLocal, action);
            expect(result).toBe('removed card feed "Amex Corporate"');
        });
    });

    describe('getRenamedCardFeedMessage', () => {
        it('should return translated message when oldName and newName are present', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldName: 'Old Feed Name',
                    newName: 'New Feed Name',
                },
            } as ReportAction;
            const result = getRenamedCardFeedMessage(translateLocal, action);
            expect(result).toBe('renamed card feed to "New Feed Name" (previously "Old Feed Name")');
        });
    });

    describe('getAssignedCompanyCardMessage', () => {
        it('should return translated message when email and cardLastFour are present', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    email: 'user@example.com',
                    feedName: 'US Bank',
                    cardLastFour: '1234',
                },
            } as ReportAction;
            const result = getAssignedCompanyCardMessage(translateLocal, action);
            expect(result).toBe('assigned user@example.com "US Bank" company card ending in 1234');
        });
    });

    describe('getUnassignedCompanyCardMessage', () => {
        it('should return translated message when email and cardLastFour are present', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    email: 'user@example.com',
                    feedName: 'US Bank',
                    cardLastFour: '5678',
                },
            } as ReportAction;
            const result = getUnassignedCompanyCardMessage(translateLocal, action);
            expect(result).toBe('unassigned user@example.com "US Bank" company card ending in 5678');
        });
    });

    describe('getUpdatedAutoHarvestingMessage', () => {
        it('should return enabled message when submissions is enabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    value: true,
                },
                message: [],
            } as ReportAction;

            const result = getUpdatedAutoHarvestingMessage(translateLocal, action);
            expect(result).toBe('enabled submissions');
        });

        it('should return disabled message when submissions is disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    value: false,
                },
                message: [],
            } as ReportAction;

            const result = getUpdatedAutoHarvestingMessage(translateLocal, action);
            expect(result).toBe('disabled submissions');
        });
    });

    describe('getUpdatedCommuterExclusionsMessage', () => {
        const buildMethodChangeAction = (newValue: string, oldValue?: string) =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_COMMUTER_EXCLUSIONS,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    updatedField: CONST.POLICY.COMMUTER_EXCLUSION_TYPE.METHOD,
                    newValue,
                    ...(oldValue ? {oldValue} : {}),
                },
                message: [],
            }) as ReportAction;

        it.each([
            [CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE, undefined, 'changed exclude commutes to calculate by home and office (previously do not exclude commutes)'],
            [
                CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                'changed exclude commutes to calculate by home and office (previously fixed distance per claim)',
            ],
            [
                CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE,
                CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE,
                'changed exclude commutes to a fixed distance per claim (previously home and office)',
            ],
            [CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE, undefined, 'changed exclude commutes to a fixed distance per claim (previously do not exclude commutes)'],
        ])('names both the new and the previous method for %s from %s', (newValue, oldValue, expected) => {
            expect(getUpdatedCommuterExclusionsMessage(translateLocal, buildMethodChangeAction(newValue, oldValue))).toBe(expected);
        });

        it('formats the previous distance using its original unit after a unit change', () => {
            // Given a unit-only commuter exclusion change from 5 miles to 5 kilometers
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_COMMUTER_EXCLUSIONS,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    updatedField: CONST.POLICY.COMMUTER_EXCLUSION_TYPE.FIXED_DISTANCE,
                    newValue: 5,
                    oldValue: 5,
                    unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS,
                    oldUnit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES,
                },
                message: [],
            } as ReportAction;

            // When NewDot formats the workspace audit action
            const message = getUpdatedCommuterExclusionsMessage(translateLocal, action);

            // Then it preserves each value's own unit in the message
            expect(message).toBe('changed fixed distance exclusion to 5.00 kilometers per claim (previously 5.00 miles)');
        });
    });

    describe('getPolicyWorkArrangementMessage', () => {
        const buildWorkArrangementAction = (originalMessage: Record<string, unknown>) =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_POLICY_WORK_ARRANGEMENT,
                reportActionID: '1',
                created: '',
                originalMessage,
                message: [{type: 'COMMENT', html: 'raw text', text: 'raw text'}],
            }) as ReportAction;

        it.each([
            [true, 'set the default work arrangement to Office-based'],
            [false, 'set the default work arrangement to Remote or mobile'],
        ])('reports only the new arrangement the first time it is set to %s', (newValue, expected) => {
            // Given a change log for the first time an admin picks a work arrangement, which has no previous value
            const action = buildWorkArrangementAction({newValue});

            // When the message is built
            const result = getPolicyWorkArrangementMessage(translateLocal, action);

            // Then it names the new arrangement without claiming the workspace had a previous one
            expect(result).toBe(expected);
        });

        it.each([
            [true, false, 'changed the default work arrangement to Office-based (previously Remote or mobile)'],
            [false, true, 'changed the default work arrangement to Remote or mobile (previously Office-based)'],
        ])('names both arrangements when changing to %s from %s', (newValue, oldValue, expected) => {
            // Given a change log for an admin switching an arrangement the workspace already had
            const action = buildWorkArrangementAction({newValue, oldValue});

            // When the message is built
            const result = getPolicyWorkArrangementMessage(translateLocal, action);

            // Then it names what the arrangement became and what it was
            expect(result).toBe(expected);
        });

        it('falls back to the stored text when the action is of another type', () => {
            // Given an action the resolver does not own, which can happen when a change log type is mapped wrongly
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_COMMUTER_EXCLUSIONS,
                reportActionID: '1',
                created: '',
                originalMessage: {newValue: true},
                message: [{type: 'COMMENT', html: 'raw text', text: 'raw text'}],
            } as ReportAction;

            // When the message is built
            const result = getPolicyWorkArrangementMessage(translateLocal, action);

            // Then the text the server sent is shown rather than an arrangement invented from the wrong payload
            expect(result).toBe('raw text');
        });

        it('falls back to the stored text when the arrangement is missing from the payload', () => {
            // Given a change log whose newValue never arrived, so there is no arrangement to name
            const action = buildWorkArrangementAction({});

            // When the message is built
            const result = getPolicyWorkArrangementMessage(translateLocal, action);

            // Then the text the server sent is shown instead of a half-built sentence
            expect(result).toBe('raw text');
        });
    });

    describe('getUpdatedMemberTravelAccessMessage', () => {
        const buildAction = (originalMessage: Record<string, unknown>, actionName: ReportAction['actionName'] = CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_TRAVEL_ACCESS) =>
            ({
                actionName,
                reportActionID: '1',
                created: '',
                originalMessage,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'fallback message', html: 'fallback message'}],
            }) as ReportAction;

        it('falls back to the report action text for another action type or a malformed message', () => {
            // Given actions this message doesn't apply to, or whose new value isn't a boolean
            const otherAction = buildAction({name: 'Member One', newValue: true}, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING);
            const malformedAction = buildAction({name: 'Member One', newValue: 'on'});

            // When the message is built
            // Then it falls back to the text the server sent
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, otherAction)).toBe(ReportActionsUtils.getReportActionText(otherAction));
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, malformedAction)).toBe(ReportActionsUtils.getReportActionText(malformedAction));
        });

        it('names the member, falling back to their formatted email', () => {
            // Given a member turned off by name, and another turned on with only a phone login
            const email = '+919383833920@expensify.sms';
            const turnedOff = buildAction({name: 'Member One', newValue: false, oldValue: true});
            const turnedOn = buildAction({email, newValue: true, oldValue: false});

            // When the messages are built
            // Then each says whether travel booking was turned on or off for that member
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, turnedOff)).toBe(
                translateLocal('workspaceActions.updatedMemberTravelAccess', {displayName: 'Member One', canUseTravel: false}),
            );
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, turnedOn)).toBe(
                translateLocal('workspaceActions.updatedMemberTravelAccess', {displayName: formatPhoneNumber(email), canUseTravel: true}),
            );
        });

        it('uses the email when the name is empty, and the server text when neither is sent', () => {
            // Given one action with an empty name and an email, and one with neither
            const email = 'member@example.com';
            const emptyName = buildAction({name: '', email, newValue: false, oldValue: true});
            const noMember = buildAction({newValue: true, oldValue: false});

            // When the messages are built
            // Then the empty name falls back to the email, and an action naming no member keeps the server's text
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, emptyName)).toBe(
                translateLocal('workspaceActions.updatedMemberTravelAccess', {displayName: formatPhoneNumber(email), canUseTravel: false}),
            );
            expect(getUpdatedMemberTravelAccessMessage(translateLocal, formatPhoneNumber, noMember)).toBe(ReportActionsUtils.getReportActionText(noMember));
        });
    });

    describe('getUpdatedMemberWorkArrangementMessage', () => {
        const buildAction = (originalMessage: Record<string, unknown>, actionName: ReportAction['actionName'] = CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_WORK_ARRANGEMENT) =>
            ({
                actionName,
                reportActionID: '1',
                created: '',
                originalMessage,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'fallback message', html: 'fallback message'}],
            }) as ReportAction;

        it('falls back to the report action text for another action type', () => {
            const action = buildAction({newValue: true, oldValue: false}, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING);

            expect(getUpdatedMemberWorkArrangementMessage(translateLocal, formatPhoneNumber, action)).toBe(ReportActionsUtils.getReportActionText(action));
        });

        it('falls back to the report action text when arrangement values are not booleans', () => {
            const action = buildAction({newValue: 'office', oldValue: false});

            expect(getUpdatedMemberWorkArrangementMessage(translateLocal, formatPhoneNumber, action)).toBe(ReportActionsUtils.getReportActionText(action));
        });

        it('uses the member name when available', () => {
            const action = buildAction({name: 'Member One', newValue: true, oldValue: false});

            expect(getUpdatedMemberWorkArrangementMessage(translateLocal, formatPhoneNumber, action)).toBe(
                translateLocal('workspaceActions.updatedMemberWorkArrangement', {
                    displayName: 'Member One',
                    newArrangement: translateLocal('workspace.people.officeBased'),
                    oldArrangement: translateLocal('workspace.people.noRegularWorkspace'),
                }),
            );
        });

        it('formats the email when a member name is missing', () => {
            const email = '+919383833920@expensify.sms';
            const action = buildAction({email, newValue: true, oldValue: false});

            expect(getUpdatedMemberWorkArrangementMessage(translateLocal, formatPhoneNumber, action)).toBe(
                translateLocal('workspaceActions.updatedMemberWorkArrangement', {
                    displayName: formatPhoneNumber(email),
                    newArrangement: translateLocal('workspace.people.officeBased'),
                    oldArrangement: translateLocal('workspace.people.noRegularWorkspace'),
                }),
            );
        });

        it('uses the default arrangement message when no member name or email is present', () => {
            const action = buildAction({name: '', newValue: true, oldValue: false});

            expect(getUpdatedMemberWorkArrangementMessage(translateLocal, formatPhoneNumber, action)).toBe(
                translateLocal('workspaceActions.updatedDefaultWorkArrangement', {
                    newArrangement: translateLocal('workspace.people.officeBased'),
                    oldArrangement: translateLocal('workspace.people.noRegularWorkspace'),
                }),
            );
        });
    });

    describe('office location change logs', () => {
        const headquartersAddress: CompanyAddress = {addressStreet: '88 Kearny St', city: 'San Francisco', state: 'CA', zipCode: '94108', country: 'US'};
        const newJerseyAddress: CompanyAddress = {addressStreet: '900 Asbury Ave\nSuite 2', city: 'Ocean City', state: 'NJ', zipCode: '08226', country: 'US'};

        it('names the added office and its address', () => {
            // Given an office added to the workspace
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_OFFICE_LOCATION,
                reportActionID: '1',
                created: '',
                originalMessage: {officeID: 'OFFICE1', name: 'Headquarters', address: headquartersAddress, isDefault: true},
            };

            // When the change log is rendered
            // Then it reads the same as the message Auth stores for it
            expect(getAddedOfficeLocationMessage(translateLocal, action)).toBe('added the office location "Headquarters" (88 Kearny St, San Francisco, CA 94108)');
        });

        it.each([
            ['a rename', {updatedField: CONST.POLICY.OFFICE_LOCATION_FIELD.NAME, name: 'HQ', newValue: 'HQ', oldValue: 'Headquarters'}, 'renamed the office location "Headquarters" to "HQ"'],
            [
                'an address change',
                {updatedField: CONST.POLICY.OFFICE_LOCATION_FIELD.ADDRESS, name: 'HQ', newAddress: newJerseyAddress, oldAddress: headquartersAddress},
                'changed the address of the office location "HQ" to "900 Asbury Ave, Suite 2, Ocean City, NJ 08226" (previously "88 Kearny St, San Francisco, CA 94108")',
            ],
            ['a new primary office', {updatedField: CONST.POLICY.OFFICE_LOCATION_FIELD.IS_DEFAULT, name: 'HQ', newValue: true, oldValue: false}, 'set the office location "HQ" as primary'],
            [
                'the company address becoming primary',
                {updatedField: CONST.POLICY.OFFICE_LOCATION_FIELD.IS_DEFAULT, name: 'HQ', newValue: false, oldValue: true},
                'set the company address as primary',
            ],
        ])('describes %s', (_description, originalMessage, expected) => {
            // Given an office update that changed a single field
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OFFICE_LOCATION,
                reportActionID: '1',
                created: '',
                originalMessage: {officeID: 'OFFICE1', ...originalMessage},
            };

            // When the change log is rendered
            // Then it describes the field that changed, the same way Auth does
            expect(getUpdatedOfficeLocationMessage(translateLocal, action)).toBe(expected);
        });

        it('names the deleted office', () => {
            // Given an office deleted from the workspace
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_OFFICE_LOCATION,
                reportActionID: '1',
                created: '',
                originalMessage: {officeID: 'OFFICE2', name: 'New Jersey Office'},
            };

            // When the change log is rendered
            // Then it reads the same as the message Auth stores for it
            expect(getDeletedOfficeLocationMessage(translateLocal, action)).toBe('removed the office location "New Jersey Office"');
        });

        it.each([
            [
                'an office assigned to a member who followed the primary office',
                {name: 'Bob Smith', email: 'bob@smith.com', officeID: 'OFFICE2', officeName: 'New Jersey Office', oldOfficeID: '', oldOfficeName: ''},
                `changed Bob Smith's office location to "New Jersey Office" (previously the primary office)`,
            ],
            [
                'a member moved from the company address to an office',
                {name: 'Bob Smith', email: 'bob@smith.com', officeID: 'OFFICE1', officeName: 'Headquarters', oldOfficeID: CONST.POLICY.COMPANY_ADDRESS_OFFICE_ID, oldOfficeName: ''},
                `changed Bob Smith's office location to "Headquarters" (previously the company address)`,
            ],
            [
                'a cleared assignment',
                {name: 'Bob Smith', email: 'bob@smith.com', officeID: '', officeName: '', oldOfficeID: 'OFFICE1', oldOfficeName: 'Headquarters'},
                `changed Bob Smith's office location to the primary office (previously "Headquarters")`,
            ],
            [
                'a member without a name moved off an office that was removed since',
                {email: 'bob@smith.com', officeID: CONST.POLICY.COMPANY_ADDRESS_OFFICE_ID, officeName: '', oldOfficeID: 'OFFICE9', oldOfficeName: ''},
                `changed bob@smith.com's office location to the company address (previously the primary office)`,
            ],
        ])('describes %s', (_description, originalMessage, expected) => {
            // Given a member whose office assignment changed
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_OFFICE_LOCATION,
                reportActionID: '1',
                created: '',
                originalMessage: {accountID: 1, ...originalMessage},
            };

            // When the change log is rendered
            // Then it reads the same as the message Auth stores for it
            expect(getUpdatedEmployeeOfficeLocationMessage(translateLocal, formatPhoneNumber, action)).toBe(expected);
        });
    });

    describe('getUpdatedCardFeedLiabilityMessage', () => {
        it('should return enabled message when liabilityType is ALLOW', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Visa Commercial',
                    liabilityType: CONST.TRANSACTION.LIABILITY_TYPE.ALLOW,
                },
            } as ReportAction;
            const result = getUpdatedCardFeedLiabilityMessage(translateLocal, action);
            expect(result).toBe('enabled cardholders to delete card transactions for card feed "Visa Commercial"');
        });
    });

    describe('getUpdatedCardFeedStatementPeriodMessage', () => {
        it('should return translated message with numeric day values', () => {
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Visa Commercial',
                    statementPeriodEndDay: '15',
                    previousStatementPeriodEndDay: '20',
                },
            };
            const result = getUpdatedCardFeedStatementPeriodMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Visa Commercial" statement period end day to "15" (previously "20")');
        });

        it('should translate LAST_DAY_OF_MONTH value', () => {
            const action: ReportAction = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Amex Corporate',
                    statementPeriodEndDay: CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH,
                    previousStatementPeriodEndDay: '10',
                },
            };
            const result = getUpdatedCardFeedStatementPeriodMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Amex Corporate" statement period end day to "Last day of the month" (previously "10")');
        });

        it('should translate LAST_BUSINESS_DAY_OF_MONTH value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Mastercard',
                    statementPeriodEndDay: CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH,
                    previousStatementPeriodEndDay: CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH,
                },
            } as ReportAction;
            const result = getUpdatedCardFeedStatementPeriodMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Mastercard" statement period end day to "Last business day of the month" (previously "Last day of the month")');
        });
    });

    describe('getUpdatedCardFeedReimbursableMessage', () => {
        it('should translate force and default values', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Visa Commercial',
                    forceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES,
                    previousForceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_NO,
                },
            } as ReportAction;
            const result = getUpdatedCardFeedReimbursableMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Visa Commercial" reimbursable setting to "Always reimbursable" (previously "Non-reimbursable")');
        });

        it('should show legacy none as Non-reimbursable', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Mastercard',
                    forceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_NO,
                    previousForceReimbursable: 'none',
                },
            } as ReportAction;
            const result = getUpdatedCardFeedReimbursableMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Mastercard" reimbursable setting to "Always non-reimbursable" (previously "Non-reimbursable")');
        });

        it('should show a localized message without the previous value when it is missing', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    feedName: 'Visa Commercial',
                    forceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.DEFAULT_YES,
                },
            } as ReportAction;
            const result = getUpdatedCardFeedReimbursableMessage(translateLocal, action);
            expect(result).toBe('changed card feed "Visa Commercial" reimbursable setting to "Reimbursable"');
        });

        it('should fall back to the server text when a value is unrecognized', () => {
            const originalMessage = {
                feedName: 'Visa Commercial',
                forceReimbursable: CONST.COMPANY_CARDS.FEED_REIMBURSABLE.FORCE_YES,
            };
            // Server data can contain unknown rules despite the static type, so exercise the fallback with an unknown previous rule
            Object.assign(originalMessage, {previousForceReimbursable: 'unexpected_value'});
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE,
                reportActionID: '1',
                created: '',
                message: [{type: 'COMMENT', html: 'server text', text: 'server text'}],
                originalMessage,
            } as ReportAction;
            const result = getUpdatedCardFeedReimbursableMessage(translateLocal, action);
            expect(result).toBe('server text');
        });
    });

    describe('getCompanyAddressUpdateMessage', () => {
        it('should return "set" message when setting address for first time', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '123 Main St',
                    city: 'San Francisco',
                    state: 'CA',
                    zipCode: '94102',
                    country: 'US',
                },
                oldAddress: null,
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);
            expect(result).toBe('set the company address to "123 Main St, San Francisco, CA 94102"');
        });

        it('should return "changed" message when updating existing address', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '456 New Ave',
                    city: 'Los Angeles',
                    state: 'CA',
                    zipCode: '90001',
                    country: 'US',
                },
                oldAddress: {
                    addressStreet: '123 Old St',
                    city: 'San Francisco',
                    state: 'CA',
                    zipCode: '94102',
                    country: 'US',
                },
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);
            expect(result).toBe('changed the company address to "456 New Ave, Los Angeles, CA 90001" (previously "123 Old St, San Francisco, CA 94102")');
        });
        it('should handle address with street2 (newline separated)', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '123 Main St\nSuite 500',
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10001',
                    country: 'US',
                },
                oldAddress: null,
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);

            // The new line should be replaced with a comma
            expect(result).toBe('set the company address to "123 Main St, Suite 500, New York, NY 10001"');
        });

        it('should handle address with separate addressStreet2 field', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '123 Main St',
                    addressStreet2: 'Suite 500',
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10001',
                    country: 'US',
                },
                oldAddress: null,
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);
            expect(result).toBe('set the company address to "123 Main St, Suite 500, New York, NY 10001"');
        });

        it('should prefer addressStreet2 over newline-split second line when both are present', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '123 Main St\nOld Unit',
                    addressStreet2: 'Suite 500',
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10001',
                    country: 'US',
                },
                oldAddress: null,
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);
            expect(result).toBe('set the company address to "123 Main St, Suite 500, New York, NY 10001"');
        });

        it('should fallback to newline-split second line when addressStreet2 is empty', () => {
            const action = buildCompanyAddressUpdateActionFixture({
                newAddress: {
                    addressStreet: '123 Main St\nSuite 500',
                    addressStreet2: '   ',
                    city: 'New York',
                    state: 'NY',
                    zipCode: '10001',
                    country: 'US',
                },
                oldAddress: null,
            });

            const result = getCompanyAddressUpdateMessage(translateLocal, action);
            expect(result).toBe('set the company address to "123 Main St, Suite 500, New York, NY 10001"');
        });
    });

    describe('getUpdateACHAccountMessage', () => {
        it('should return "set" message when setting the default bank account for the first time', () => {
            // Given an UPDATE_ACH_ACCOUNT action with only new bank account info
            const action = buildUpdateACHAccountActionFixture({
                bankAccountName: 'Business Checking',
                maskedBankAccountNumber: 'XXXX1234',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('set the default business bank account to "Business Checking: XXXX1234"');
        });

        it('should return "set" message without bank name when bankAccountName is empty', () => {
            // Given an UPDATE_ACH_ACCOUNT action with only new bank account maskedBankAccountNumber
            const action = buildUpdateACHAccountActionFixture({
                bankAccountName: '',
                maskedBankAccountNumber: 'XXXX1234',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('set the default business bank account to "XXXX1234"');
        });

        it('should return "removed" message when removing the default bank account', () => {
            // Given an UPDATE_ACH_ACCOUNT action with only old bank account info
            const action = buildUpdateACHAccountActionFixture({
                oldBankAccountName: 'Business Checking',
                oldMaskedBankAccountNumber: 'XXXX5678',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('removed the default business bank account "Business Checking: XXXX5678"');
        });

        it('should return "removed" message without bank name when oldBankAccountName is empty', () => {
            // Given an UPDATE_ACH_ACCOUNT action with only old bank account maskedBankAccountNumber
            const action = buildUpdateACHAccountActionFixture({
                oldBankAccountName: '',
                oldMaskedBankAccountNumber: 'XXXX5678',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('removed the default business bank account "XXXX5678"');
        });

        it('should return "changed" message when changing from one bank account to another', () => {
            // Given an UPDATE_ACH_ACCOUNT action with both new and old bank account info
            const action = buildUpdateACHAccountActionFixture({
                bankAccountName: 'Savings Account',
                maskedBankAccountNumber: 'XXXX5678',
                oldBankAccountName: 'Business Checking',
                oldMaskedBankAccountNumber: 'XXXX1234',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('changed the default business bank account to "Savings Account: XXXX5678" (previously "Business Checking: XXXX1234")');
        });

        it('should return "changed" message with partial bank names when some names are empty', () => {
            // Given an UPDATE_ACH_ACCOUNT action where new bank has a name but old bank does not
            const action = buildUpdateACHAccountActionFixture({
                bankAccountName: 'Savings Account',
                maskedBankAccountNumber: 'XXXX5678',
                oldBankAccountName: '',
                oldMaskedBankAccountNumber: 'XXXX1234',
            });

            // When getting the update message
            const result = getUpdateACHAccountMessage(translateLocal, action);

            // Then it should return the correct message
            expect(result).toBe('changed the default business bank account to "Savings Account: XXXX5678" (previously "XXXX1234")');
        });
    });

    describe('getWorkspaceCustomUnitRateUpdatedMessage', () => {
        it('should return the correct message when a rate is enabled', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'enabled',
                    oldValue: false,
                    newValue: true,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('enabled the Distance rate "Default Rate"');
        });

        it('should return the correct message when a rate is disabled', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'enabled',
                    oldValue: true,
                    newValue: false,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('disabled the Distance rate "Default Rate"');
        });

        it('should return the correct message when a rate is renamed', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'name',
                    oldValue: 'Default Rate',
                    newValue: 'Custom Rate',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('renamed the Distance rate "Default Rate" to "Custom Rate"');
        });

        it('should format the amount from raw oldRate/newRate/currency instead of the preformatted strings', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'rate',
                    oldValue: 'AR$1.30',
                    newValue: 'AR$1.40',
                    oldRate: 130,
                    newRate: 140,
                    currency: 'ARS',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the rate of the Distance rate "Default Rate" to "ARS 1.40" (previously "ARS 1.30")');
        });

        it('should fall back to the preformatted strings when raw rate fields are missing', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'rate',
                    oldValue: '$0.50',
                    newValue: '$0.55',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the rate of the Distance rate "Default Rate" to "$0.55" (previously "$0.50")');
        });

        it('should return the tax reclaimable portion as a percentage of the rate', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0.5,
                    newValue: 0.7,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "70%" (previously "50%")');
        });

        it('should keep two decimal places on a fractional tax reclaimable percentage', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0.075,
                    newValue: 0.1234,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "12.34%" (previously "7.5%")');
        });

        it('should round a repeating tax reclaimable fraction to two decimal places', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 1 / 3,
                    newValue: 0.123456,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "12.35%" (previously "33.33%")');
        });

        it('should treat a previous tax reclaimable portion of zero as a change', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0,
                    newValue: 0.7,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "70%" (previously "0%")');
        });

        it('should return the correct message when the whole rate is reclaimable', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    oldValue: 0.5,
                    newValue: 1,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('changed the tax reclaimable portion on the distance rate "Default Rate" to "100%" (previously "50%")');
        });

        it('should return the correct message when a tax reclaimable portion is added', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxClaimablePercentage',
                    newValue: 0.7,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('added a tax reclaimable portion of "70%" to the distance rate "Default Rate"');
        });

        it('should return the correct message when a start date is set on a rate without dates', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'dateRange',
                    newStartDate: '2026-04-01',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('updated the distance rate "Default Rate" to apply from April 1, 2026 (previously for all dates)');
        });

        it('should return the correct message when both start and end dates are changed', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'dateRange',
                    newStartDate: '2026-04-01',
                    newEndDate: '2026-05-31',
                    oldStartDate: '2026-03-01',
                    oldEndDate: '2026-04-30',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('updated the distance rate "Default Rate" to apply from April 1, 2026 - May 31, 2026 (previously March 1, 2026 - April 30, 2026)');
        });

        it('should return the correct message when an end date is changed', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'dateRange',
                    newEndDate: '2026-05-31',
                    oldEndDate: '2026-04-30',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('updated the distance rate "Default Rate" to apply until May 31, 2026 (previously until April 30, 2026)');
        });

        it('should return the correct message when all dates are cleared', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'dateRange',
                    oldStartDate: '2026-03-01',
                    oldEndDate: '2026-04-30',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);
            expect(actual).toBe('updated the distance rate "Default Rate" to apply for all dates (previously March 1, 2026 - April 30, 2026)');
        });

        it('should show the tax rate names instead of their codes when the log has them', () => {
            // Given a rate moved from an integration tax rate to one created in Expensify, with both names stored
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxRateExternalID',
                    oldValue: 'INPUT2',
                    newValue: 'id_STANDARD_VAT__20__',
                    oldTaxPercentage: '5%',
                    newTaxPercentage: '20%',
                    oldTaxRateName: 'Reduced',
                    newTaxRateName: 'Standard VAT (20%)',
                },
            };

            // When the log message is built
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);

            // Then the names are shown, each with its percentage once
            expect(actual).toBe('changed the tax rate on the distance rate "Default Rate" to "Standard VAT (20%)" (previously "Reduced (5%)")');
        });

        it('should show the tax rate code when the stored name is empty', () => {
            // Given a log whose old tax rate name is empty, which the backend stores when it can't find the tax rate's name
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxRateExternalID',
                    oldValue: 'INPUT2',
                    newValue: 'id_VAT_20',
                    oldTaxPercentage: '5%',
                    newTaxPercentage: '20%',
                    oldTaxRateName: '',
                    newTaxRateName: 'VAT 20',
                },
            };

            // When the log message is built
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);

            // Then the old tax rate falls back to its code, because an empty name would leave nothing to show
            expect(actual).toBe('changed the tax rate on the distance rate "Default Rate" to "VAT 20 (20%)" (previously "INPUT2 (5%)")');
        });

        it('should not repeat the percentage when a tax rate added to a rate already ends with it', () => {
            // Given a tax rate whose code was built from the name `Standard VAT (20%)`, so the code already ends with its percentage
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxRateExternalID',
                    oldValue: '',
                    newValue: 'id_STANDARD_VAT_(20%)',
                    oldTaxPercentage: '',
                    newTaxPercentage: '20%',
                },
            };

            // When the log message is built
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);

            // Then the percentage is shown once
            expect(actual).toBe('added the tax rate "id_STANDARD_VAT_(20%)" to the distance rate "Default Rate"');
        });

        it('should not repeat the percentage when the previous tax rate of a rate already ends with it', () => {
            // Given a rate moved from a tax rate whose code ends with its percentage to one whose code doesn't
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    customUnitRateName: 'Default Rate',
                    updatedField: 'taxRateExternalID',
                    oldValue: 'id_STANDARD_VAT_(20%)',
                    newValue: 'id_TAX_RATE_1',
                    oldTaxPercentage: '20%',
                    newTaxPercentage: '5%',
                },
            };

            // When the log message is built
            const actual = ReportActionsUtils.getWorkspaceCustomUnitRateUpdatedMessage(translateLocal, undefined, action);

            // Then the previous tax rate shows its percentage once, and the new one still gets its percentage added
            expect(actual).toBe('changed the tax rate on the distance rate "Default Rate" to "id_TAX_RATE_1 (5%)" (previously "id_STANDARD_VAT_(20%)")');
        });
    });

    describe('getWorkspaceCustomUnitUpdatedMessage', () => {
        it('should return the correct message when the default category is changed', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    updatedField: 'defaultCategory',
                    oldValue: 'Car',
                    newValue: 'Travel',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitUpdatedMessage(translateLocal, action);
            expect(actual).toBe('changed the Distance default category to "Travel" (previously "Car")');
        });

        it('should return the correct message when the default category is set for the first time', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    updatedField: 'defaultCategory',
                    oldValue: '',
                    newValue: 'Travel',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitUpdatedMessage(translateLocal, action);
            expect(actual).toBe('changed the Distance default category to "Travel" ');
        });

        it('should return the correct message when tax tracking is enabled', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    updatedField: 'taxEnabled',
                    oldValue: false,
                    newValue: true,
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitUpdatedMessage(translateLocal, action);
            expect(actual).toBe('enabled tax tracking on distance rates');
        });

        it('should return the correct message when another field is changed', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
                created: '',
                originalMessage: {
                    customUnitName: 'Distance',
                    updatedField: 'unit',
                    oldValue: 'mi',
                    newValue: 'km',
                },
            };
            const actual = ReportActionsUtils.getWorkspaceCustomUnitUpdatedMessage(translateLocal, action);
            expect(actual).toBe('changed the Distance unit to "km" (previously "mi")');
        });
    });

    describe('didMessageMentionCurrentUser', () => {
        const currentUserEmail = 'currentuser@example.com';
        const otherUserEmail = 'otheruser@example.com';
        const otherUserAccountID = 456;

        it('should return true when email matches', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        html: `<mention-user>@${currentUserEmail}</mention-user>`,
                        type: 'COMMENT',
                        text: `@${currentUserEmail}`,
                    },
                ],
                originalMessage: {
                    html: `<mention-user>@${currentUserEmail}</mention-user>`,
                    whisperedTo: [],
                    mentionedAccountIDs: [],
                },
            };

            const result = ReportActionsUtils.didMessageMentionCurrentUser(reportAction, currentUserEmail);
            expect(result).toBe(true);
        });

        it('should return true when message includes mention-here', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        html: 'Hello <mention-here>',
                        type: 'COMMENT',
                        text: 'Hello @here',
                    },
                ],
                originalMessage: {
                    html: 'Hello <mention-here>',
                    whisperedTo: [],
                    mentionedAccountIDs: [],
                },
            };

            const result = ReportActionsUtils.didMessageMentionCurrentUser(reportAction, currentUserEmail);
            expect(result).toBe(true);
        });

        it('should return false when user is not mentioned', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        html: `<mention-user>@${otherUserEmail}</mention-user>`,
                        type: 'COMMENT',
                        text: `@${otherUserEmail}`,
                    },
                ],
                originalMessage: {
                    html: `<mention-user>@${otherUserEmail}</mention-user>`,
                    whisperedTo: [],
                    mentionedAccountIDs: [otherUserAccountID],
                },
            };

            const result = ReportActionsUtils.didMessageMentionCurrentUser(reportAction, currentUserEmail);
            expect(result).toBe(false);
        });
    });

    describe('getReportActionActorAccountID', () => {
        it('should return report owner account id if action is REPORTPREVIEW and report is a policy expense chat', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(10);
        });

        it('should return report manager account id if action is REPORTPREVIEW and report is not a policy expense chat', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, undefined),
                type: CONST.REPORT.TYPE.CHAT,
                chatType: undefined,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(20);
        });

        it('should return admin account id if action is SUBMITTED taken by an admin on behalf the submitter', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                adminAccountID: 30,
                actorAccountID: 10,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(30);
        });

        it('should return report owner account id if action is SUBMITTED taken by the submitter himself', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                actorAccountID: 10,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(10);
        });

        it('should return admin account id if action is SUBMITTED_AND_CLOSED taken by an admin on behalf the submitter', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
                adminAccountID: 30,
                actorAccountID: 10,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(30);
        });

        it('should return report owner account id if action is SUBMITTED_AND_CLOSED taken by the submitter himself', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
                actorAccountID: 10,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(10);
        });

        it('should return original actor account id if action is ADDCOMMENT', () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: 123,
            };
            const iouReport: Report = {
                ...createRandomReport(0, undefined),
                type: CONST.REPORT.TYPE.IOU,
                ownerAccountID: 10,
                managerID: 20,
            };
            const report: Report = {
                ...createRandomReport(1, CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT),
                type: CONST.REPORT.TYPE.CHAT,
            };
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toEqual(123);
        });

        it('returns CONCIERGE for CREATED action when report is harvest-created', async () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 9999,
            };

            const iouReport: Report = {...createRandomReport(0, undefined)};
            const report: Report = {
                ...createRandomReport(1, undefined),
                reportID: 'harvest-report-1',
            };

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`, {
                origin: 'harvest',
                originalID: 'orig-123',
            });
            await waitForBatchedUpdates();

            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toBe(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('returns reportAction.actorAccountID for CREATED action when not harvest-created', async () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 9999,
            };

            const iouReport: Report = {...createRandomReport(0, undefined)};
            const report: Report = {
                ...createRandomReport(2, undefined),
                reportID: 'normal-report-2',
            };

            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`, {});
            await waitForBatchedUpdates();

            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report);
            expect(actorAccountID).toBe(9999);
        });

        it('returns CONCIERGE for automatic DEW_APPROVE_FAILED when shouldUseRealActor is false', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                actorAccountID: 2701545,
                originalMessage: {automaticAction: true, message: 'failed'},
            };
            const iouReport: Report = {...createRandomReport(0, undefined)};
            const report: Report = {...createRandomReport(1, undefined)};

            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report, undefined, false);
            expect(actorAccountID).toBe(CONST.ACCOUNT_ID.CONCIERGE);
        });

        it('returns real actorAccountID for automatic DEW_APPROVE_FAILED when shouldUseRealActor is true', () => {
            const reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
                reportActionID: '1',
                created: '1',
                message: [],
                actorAccountID: 2701545,
                originalMessage: {automaticAction: true, message: 'failed'},
            };
            const iouReport: Report = {...createRandomReport(0, undefined)};
            const report: Report = {...createRandomReport(1, undefined)};

            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report, undefined, true);
            expect(actorAccountID).toBe(2701545);
        });

        it('returns real actorAccountID for harvest-created CREATED action when shouldUseRealActor is true', async () => {
            const reportAction: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
                actorAccountID: 9999,
            };
            const iouReport: Report = {...createRandomReport(0, undefined)};
            const report: Report = {...createRandomReport(3, undefined), reportID: 'harvest-report-shouldUseRealActor'};

            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport.reportID}`, {
                origin: 'harvest',
                originalID: 'orig-456',
            });
            await waitForBatchedUpdates();

            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, report, undefined, true);
            expect(actorAccountID).toBe(9999);
        });

        it.each([
            [CONST.REPORT.TYPE.BILL, false, CONST.REPORT.ACTIONS.TYPE.CREATED, 456, 456],
            [CONST.REPORT.TYPE.BILL, false, CONST.REPORT.ACTIONS.TYPE.SUBMITTED, undefined, CONST.ACCOUNT_ID.CONCIERGE],
            [CONST.REPORT.TYPE.INVOICE, true, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED, 456, 456],
            [CONST.REPORT.TYPE.INVOICE, true, CONST.REPORT.ACTIONS.TYPE.CREATED, undefined, CONST.ACCOUNT_ID.CONCIERGE],
        ] as const)('credits the bill creator for %s %s action %s with processor %s', (type, isInvoiceLinkedToBill, actionName, processorAccountID, expectedAccountID) => {
            // Given bill intake saved the action with the receiver's or vendor's token.
            const reportAction: ReportAction = {...createRandomReportAction(0), actionName, actorAccountID: 9999};
            const iouReport: Report = {...createRandomReport(0, undefined), type};

            // When the history resolves the actor with the creation processor, which is missing for emailed invoices.
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, undefined, undefined, false, {isInvoiceLinkedToBill, processorAccountID});

            // Then it names the person who created the bill, or Concierge, instead of the token's owner.
            expect(actorAccountID).toBe(expectedAccountID);
        });

        it('keeps the stored actor on an invoice that is not linked to a bill', () => {
            // Given an ordinary invoice submission, which bill intake did not create.
            const reportAction: ReportAction = {...createRandomReportAction(0), actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED, actorAccountID: 9999};
            const iouReport: Report = {...createRandomReport(0, undefined), type: CONST.REPORT.TYPE.INVOICE};

            // When the history resolves the actor without a linked bill.
            const actorAccountID = getReportActionActorAccountID(reportAction, iouReport, undefined, undefined, false, {isInvoiceLinkedToBill: false, processorAccountID: 456});

            // Then the vendor who submitted it stays the actor.
            expect(actorAccountID).toBe(9999);
        });
    });

    describe('getInvoiceCompanyNameUpdateMessage', () => {
        it('should return the correct message when changing invoice company name with previous value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    newValue: 'New Company Name',
                    oldValue: 'Old Company Name',
                },
                message: [],
            } as ReportAction;

            const result = getInvoiceCompanyNameUpdateMessage(translateLocal, action);
            expect(result).toBe('changed the invoice company name to "New Company Name" (previously "Old Company Name")');
        });

        it('should return the correct message when setting invoice company name without previous value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    newValue: 'New Company Name',
                },
                message: [],
            } as ReportAction;

            const result = getInvoiceCompanyNameUpdateMessage(translateLocal, action);
            expect(result).toBe('set the invoice company name to "New Company Name"');
        });
    });

    describe('getInvoiceCompanyWebsiteUpdateMessage', () => {
        it('should return the correct message when changing invoice company website with previous value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    newValue: 'https://newwebsite.com',
                    oldValue: 'https://oldwebsite.com',
                },
                message: [],
            } as ReportAction;

            const result = getInvoiceCompanyWebsiteUpdateMessage(translateLocal, action);
            expect(result).toBe('changed the invoice company website to "https://newwebsite.com" (previously "https://oldwebsite.com")');
        });

        it('should return the correct message when setting invoice company website without previous value', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    newValue: 'https://newwebsite.com',
                },
                message: [],
            } as ReportAction;

            const result = getInvoiceCompanyWebsiteUpdateMessage(translateLocal, action);
            expect(result).toBe('set the invoice company website to "https://newwebsite.com"');
        });
    });

    describe('getCustomTaxNameUpdateMessage', () => {
        it('should return the correct message when updating custom tax name', () => {
            // Given an UPDATE_CUSTOM_TAX_NAME action with old and new names
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldName: 'Sales Tax',
                    newName: 'VAT',
                },
                message: [],
            } as ReportAction;

            // When getting the update message
            const result = getCustomTaxNameUpdateMessage(translateLocal, action);

            // Then it should return the correct message with old and new names
            expect(result).toBe('changed the custom tax name to "VAT" (previously "Sales Tax")');
        });
    });

    describe('getCurrencyDefaultTaxUpdateMessage', () => {
        it('should return the correct message when updating workspace currency default tax', () => {
            // Given an UPDATE_CURRENCY_DEFAULT_TAX action with old and new names
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldName: 'Standard Rate',
                    newName: 'Reduced Rate',
                },
                message: [],
            } as ReportAction;

            // When getting the update message
            const result = getCurrencyDefaultTaxUpdateMessage(translateLocal, action);

            // Then it should return the correct message with old and new names
            expect(result).toBe('changed the workspace currency default tax rate to "Reduced Rate" (previously "Standard Rate")');
        });
    });

    describe('getForeignCurrencyDefaultTaxUpdateMessage', () => {
        it('should return the correct message when updating foreign currency default tax', () => {
            // Given an UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX action with old and new names
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldName: 'Foreign Tax (15%)',
                    newName: 'Foreign Tax (10%)',
                },
                message: [],
            } as ReportAction;

            // When getting the update message
            const result = getForeignCurrencyDefaultTaxUpdateMessage(translateLocal, action);

            // Then it should return the correct message with old and new names
            expect(result).toBe('changed the foreign currency default tax rate to "Foreign Tax (10%)" (previously "Foreign Tax (15%)")');
        });
    });

    describe('getAutoPayApprovedReportsEnabledMessage', () => {
        it('should return enabled message when auto-pay is enabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: true,
                },
                message: [],
            } as ReportAction;

            const result = getAutoPayApprovedReportsEnabledMessage(translateLocal, action);
            expect(result).toBe('enabled auto-pay approved reports');
        });

        it('should return disabled message when auto-pay is disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: false,
                },
                message: [],
            } as ReportAction;

            const result = getAutoPayApprovedReportsEnabledMessage(translateLocal, action);
            expect(result).toBe('disabled auto-pay approved reports');
        });
    });

    describe('getRequireCompanyCardsEnabledMessage', () => {
        it('should return enabled message when the company card requirement is enabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: true,
                },
                message: [],
            } as ReportAction;

            const result = getRequireCompanyCardsEnabledMessage(translateLocal, action);
            expect(result).toBe('enabled the company card purchases requirement');
        });

        it('should return disabled message when the company card requirement is disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: false,
                },
                message: [],
            } as ReportAction;

            const result = getRequireCompanyCardsEnabledMessage(translateLocal, action);
            expect(result).toBe('disabled the company card purchases requirement');
        });
    });

    describe('getRequiresCategoryMessage', () => {
        it('should return enabled message when the category requirement is enabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: true,
                },
                message: [],
            } as ReportAction;

            const result = getRequiresCategoryMessage(translateLocal, action);
            expect(result).toBe('enabled the expense categorization requirement');
        });

        it('should return disabled message when the category requirement is disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: false,
                },
                message: [],
            } as ReportAction;

            const result = getRequiresCategoryMessage(translateLocal, action);
            expect(result).toBe('disabled the expense categorization requirement');
        });
    });

    describe('getRequiresTagMessage', () => {
        it('should return enabled message when the tag requirement is enabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: true,
                },
                message: [],
            } as ReportAction;

            const result = getRequiresTagMessage(translateLocal, action);
            expect(result).toBe('enabled the expense tagging requirement');
        });

        it('should return disabled message when the tag requirement is disabled', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    enabled: false,
                },
                message: [],
            } as ReportAction;

            const result = getRequiresTagMessage(translateLocal, action);
            expect(result).toBe('disabled the expense tagging requirement');
        });

        it('should resolve user mentions in the fallback text with the passed names', () => {
            // Given an action of another type, so the message falls back to the server text, which mentions a user by accountID
            const mentionedAccountID = 123456;
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '1',
                created: '',
                message: [{html: `hello <mention-user accountID="${mentionedAccountID}"></mention-user>`, text: '', type: CONST.REPORT.MESSAGE.TYPE.COMMENT}],
            } as ReportAction;

            // When building the message with the name of that user
            const result = getRequiresTagMessage(translateLocal, action, {[mentionedAccountID]: 'mentioned@expensify.com'});

            // Then the wrapper passes the names down, so the user name is shown instead of @Hidden
            expect(result).toBe('hello @mentioned@expensify.com');
        });
    });

    describe('getCurrencyConversionFeeMessage', () => {
        const buildAction = (preference?: ValueOf<typeof CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE>) =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE,
                reportActionID: '1',
                created: '',
                originalMessage: preference ? {preference} : {},
                message: [],
            }) as ReportAction;

        it('should name the company when the company pays the fees', () => {
            expect(getCurrencyConversionFeeMessage(translateLocal, buildAction(CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY))).toBe(
                'updated the currency conversion fee setting to "Company pays"',
            );
        });

        it('should name the employee when the employee pays the fees', () => {
            expect(getCurrencyConversionFeeMessage(translateLocal, buildAction(CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.EMPLOYEE))).toBe(
                'updated the currency conversion fee setting to "Employee pays"',
            );
        });

        it('should fall back to the employee, who pays unless the company opts in', () => {
            expect(getCurrencyConversionFeeMessage(translateLocal, buildAction())).toBe('updated the currency conversion fee setting to "Employee pays"');
        });
    });

    describe('getReimbursedMessage', () => {
        const buildReimbursedAction = (originalMessage: Record<string, unknown>): ReportAction =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
                reportActionID: '1',
                created: '',
                originalMessage,
                message: [],
            }) as ReportAction;

        const buildFastACHAction = () =>
            buildReimbursedAction({
                paymentMethod: 'Fast_ACH',
                creditBankAccountLast4: '1111',
                expectedDate: '2025-03-15',
            });

        it('shows the funding bank account from the masked accountNumber when debitBankAccountLast4 is absent', () => {
            // Given a reimbursed action carrying the raw masked accountNumber, as delivered by real-time Pusher updates
            const action = buildReimbursedAction({
                paymentMethod: 'ACH',
                accountNumber: 'XXXXXX4321',
                creditBankAccountLast4: '5678',
            });

            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, 2, undefined, undefined, convertToDisplayString, 2);

            // Then the message shows the last 4 digits of the account that funded the payment
            const expected = `${translateLocal('iou.reimbursedThisReport')} ${translateLocal('iou.reimbursedFromBankAccount', '4321')}${translateLocal('iou.reimbursedWithACH', {
                creditBankAccount: '5678',
                expectedDate: undefined,
            })}`;
            expect(result).toBe(expected);
        });

        it('prefers debitBankAccountLast4 over accountNumber when both are present', () => {
            const action = buildReimbursedAction({
                paymentMethod: 'ACH',
                debitBankAccountLast4: '9999',
                accountNumber: 'XXXXXX4321',
                creditBankAccountLast4: '5678',
            });

            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, 2, undefined, undefined, convertToDisplayString, 2);

            expect(result).toBe(
                `${translateLocal('iou.reimbursedThisReport')} ${translateLocal('iou.reimbursedFromBankAccount', '9999')}${translateLocal('iou.reimbursedWithACH', {
                    creditBankAccount: '5678',
                    expectedDate: undefined,
                })}`,
            );
        });

        it('shows the credited amount and both accounts for a cross-border FX reimbursement', () => {
            // Given a reimbursed action carrying the credited amount and currency of a cross-border payment
            const action = buildReimbursedAction({
                paymentMethod: 'ACH',
                debitBankAccountLast4: '9999',
                creditBankAccountLast4: '5678',
                creditedAmount: 8050,
                creditedCurrency: 'USD',
            });

            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, 2, undefined, undefined, convertToDisplayString, 2);

            // Then the message reports the credited amount instead of the report total and names both accounts
            expect(result).toBe(translateLocal('iou.reimbursedCrossBorder', {amount: '$80.50', debitBankAccount: '9999', creditBankAccount: '5678'}));
        });

        it('uses the standard wording when a credited amount arrives without its currency', () => {
            // Given a reimbursed action whose credited amount is missing the currency it is denominated in
            const action = buildReimbursedAction({
                paymentMethod: 'ACH',
                debitBankAccountLast4: '9999',
                creditBankAccountLast4: '5678',
                creditedAmount: 8050,
            });

            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, 2, undefined, undefined, convertToDisplayString, 2);

            // Then we describe the payment without an amount rather than guessing a currency
            expect(result).toBe(
                `${translateLocal('iou.reimbursedThisReport')} ${translateLocal('iou.reimbursedFromBankAccount', '9999')}${translateLocal('iou.reimbursedWithACH', {
                    creditBankAccount: '5678',
                    expectedDate: undefined,
                })}`,
            );
        });

        it('keeps the hold-release wording when the submitter adds a bank account for a cross-border payment', () => {
            // Given a cross-border payment retried because the submitter added a deposit account
            const action = buildReimbursedAction({
                paymentMethod: 'ACH',
                isSubmitterAddingBankAccount: true,
                debitBankAccountLast4: '9999',
                creditBankAccountLast4: '5678',
                creditedAmount: 8050,
                creditedCurrency: 'USD',
            });

            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, 2, 'submitter@expensify.com', undefined, convertToDisplayString, 2);

            // Then the message announces the submitter taking the report off hold rather than the credited amount
            expect(result).toBe(
                `${translateLocal('iou.reimbursedSubmitterAddedBankAccount', 'submitter@expensify.com')}${translateLocal('iou.reimbursedWithACH', {
                    creditBankAccount: '5678',
                    expectedDate: undefined,
                })}`,
            );
        });

        it('shows "your" wording for Fast_ACH when the current user is the report owner', () => {
            const action = buildReimbursedAction({
                paymentMethod: 'Fast_ACH',
                creditBankAccountLast4: '1111',
                expectedDate: '2025-03-15',
            });

            const ownerAccountID = 42;
            const submitterLogin = 'submitter@example.com';

            const resultCurrentUser = ReportActionsUtils.getReimbursedMessage(
                translateLocal,
                undefined,
                action,
                ownerAccountID,
                submitterLogin,
                undefined,
                convertToDisplayString,
                ownerAccountID,
            );
            expect(resultCurrentUser).toContain('your');
            expect(resultCurrentUser).not.toContain(submitterLogin);

            const resultOtherUser = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, ownerAccountID, submitterLogin, undefined, convertToDisplayString, 999);
            expect(resultOtherUser).toContain(submitterLogin);
            expect(resultOtherUser).not.toContain('your');
        });

        it('shows "your" wording for StripeConnect when the current user is the report owner', () => {
            const action = buildReimbursedAction({
                paymentMethod: 'StripeConnect',
                creditBankAccountLast4: '2222',
                stripePaymentType: 'bank_transfer',
            });

            const ownerAccountID = 42;
            const submitterLogin = 'submitter@example.com';

            const resultCurrentUser = ReportActionsUtils.getReimbursedMessage(
                translateLocal,
                undefined,
                action,
                ownerAccountID,
                submitterLogin,
                undefined,
                convertToDisplayString,
                ownerAccountID,
            );
            expect(resultCurrentUser).toContain('your');

            const resultOtherUser = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, ownerAccountID, submitterLogin, undefined, convertToDisplayString, 999);
            expect(resultOtherUser).toContain(submitterLogin);
        });

        it('names the submitter when the signed-in session owns the report but the current user does not', async () => {
            // Given a signed-in session whose account owns the report
            const ownerAccountID = 42;
            const submitterLogin = 'submitter@example.com';
            const action = buildFastACHAction();
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: ownerAccountID});
            await waitForBatchedUpdates();

            // When the message is built for a different current user
            const result = ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, ownerAccountID, submitterLogin, undefined, convertToDisplayString, 999);

            // Then it names the submitter, and matches what the same call produces with no session at all
            expect(result).toContain(submitterLogin);
            expect(result).not.toContain('your');

            await Onyx.set(ONYXKEYS.SESSION, null);
            await waitForBatchedUpdates();
            expect(ReportActionsUtils.getReimbursedMessage(translateLocal, undefined, action, ownerAccountID, submitterLogin, undefined, convertToDisplayString, 999)).toBe(result);
        });

        it('shows "your" wording when the report has no owner and the current user is unknown', () => {
            // Given a report with no owner, so the submitter also resolves to the default account ID
            const submitterLogin = 'submitter@example.com';

            // When the current user is unknown and passed as the default account ID
            const result = ReportActionsUtils.getReimbursedMessage(
                translateLocal,
                undefined,
                buildFastACHAction(),
                undefined,
                submitterLogin,
                undefined,
                convertToDisplayString,
                CONST.DEFAULT_NUMBER_ID,
            );

            // Then both sides resolve to the same ID and the message addresses the current user directly
            expect(result).toContain('your');
        });
    });

    describe('getAutoReimbursementMessage', () => {
        it('should return set message when setting limit for the first time from zero', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldLimit: 0,
                    newLimit: 50000,
                    currency: 'USD',
                },
                message: [],
            } as ReportAction;

            const result = getAutoReimbursementMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('set the auto-pay approved reports threshold to "$500.00"');
        });

        it('should return removed message when limit is set to zero', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldLimit: 100000,
                    newLimit: 0,
                    currency: 'USD',
                },
                message: [],
            } as ReportAction;

            const result = getAutoReimbursementMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('removed the auto-pay approved reports threshold');
        });

        it('should return changed message when changing from one value to another', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    oldLimit: 50000,
                    newLimit: 100000,
                    currency: 'USD',
                },
                message: [],
            } as ReportAction;

            const result = getAutoReimbursementMessage(translateLocal, action, convertToDisplayString);
            expect(result).toBe('changed the auto-pay approved reports threshold to "$1,000.00" (previously "$500.00")');
        });
    });

    describe('getCategoryTaxRateMessage', () => {
        it.each<[unknown, string]>([
            [0, 'changed the "0" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")'],
            [6000, 'changed the "6000" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")'],
            ['Food &amp; Drink', 'changed the "Food & Drink" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")'],
            [{}, 'Existing category tax message'],
            [null, 'Existing category tax message'],
            [Infinity, 'Existing category tax message'],
        ])('handles category audit name %p', (categoryName, expected) => {
            // Given a historical tax update with a numeric, encoded, or unsupported category name
            const action = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'Existing category tax message'}],
                originalMessage: {
                    // @ts-expect-error - Historical category names can violate the declared string type.
                    categoryName,
                    oldTaxName: 'Tax Exempt',
                    oldTaxPercentage: '0%',
                    newTaxName: 'Tax Rate 1',
                    newTaxPercentage: '5%',
                },
            });

            // When formatting the tax update
            const actual = getCategoryTaxRateMessage(translateLocal, action);

            // Then valid names are readable and unsupported names preserve the stored message
            expect(actual).toBe(expected);
        });

        it('should render the changed-tax-rate message with both name and percentage on each side', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    categoryName: 'Office Supplies',
                    oldTaxName: 'Tax Exempt',
                    oldTaxPercentage: '0%',
                    newTaxName: 'Tax Rate 1',
                    newTaxPercentage: '5%',
                },
                message: [],
            } as ReportAction;

            const result = getCategoryTaxRateMessage(translateLocal, action);
            expect(result).toBe('changed the "Office Supplies" category default tax rate to "Tax Rate 1 (5%)" (previously "Tax Exempt (0%)")');
        });

        it('should drop the parens on the side with an empty percentage (e.g. previous tax was deleted)', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    categoryName: 'Office Supplies',
                    oldTaxName: 'Deleted Tax Rate',
                    oldTaxPercentage: '',
                    newTaxName: 'Tax Rate 1',
                    newTaxPercentage: '5%',
                },
                message: [],
            } as ReportAction;

            const result = getCategoryTaxRateMessage(translateLocal, action);
            expect(result).toBe('changed the "Office Supplies" category default tax rate to "Tax Rate 1 (5%)" (previously "Deleted Tax Rate")');
        });

        it('should not repeat the percentage of a tax rate whose name already ends with it', () => {
            // Given a category default moved to the tax rate created for UK fuel-band distance rates, whose name already ends with its percentage
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    categoryName: 'Car',
                    oldTaxName: 'Tax Rate 1',
                    oldTaxPercentage: '5%',
                    newTaxName: 'Standard VAT (20%)',
                    newTaxPercentage: '20%',
                },
                message: [],
            } as ReportAction;

            // When the log message is built
            const result = getCategoryTaxRateMessage(translateLocal, action);

            // Then the new rate shows its percentage once, and the old rate still gets its percentage added
            expect(result).toBe('changed the "Car" category default tax rate to "Standard VAT (20%)" (previously "Tax Rate 1 (5%)")');
        });
    });

    describe('getMccGroupCategoryMessage', () => {
        it('should render the friendly MCC group label that the emitter already resolved', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    mccGroupName: 'Airlines',
                    oldCategory: 'Insurance',
                    newCategory: 'Travel',
                },
                message: [],
            } as ReportAction;

            const result = getMccGroupCategoryMessage(translateLocal, action);
            expect(result).toBe('changed the default spend category for "Airlines" to "Travel" (previously "Insurance")');
        });

        it('should pass through a fallback raw groupID when the emitter could not resolve it', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY,
                reportActionID: '1',
                created: '',
                originalMessage: {
                    mccGroupName: 'spaceflight',
                    oldCategory: 'Travel',
                    newCategory: 'Equipment',
                },
                message: [],
            } as ReportAction;

            const result = getMccGroupCategoryMessage(translateLocal, action);
            expect(result).toBe('changed the default spend category for "spaceflight" to "Equipment" (previously "Travel")');
        });
    });

    describe('isNewerReportAction', () => {
        const makeAction = (overrides: Partial<ReportAction>): ReportAction =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                reportActionID: '1',
                created: '2024-01-01 00:00:00.000',
                ...overrides,
            }) as ReportAction;

        it('should return true when a has a later timestamp than b', () => {
            const a = makeAction({created: '2024-01-02 00:00:00.000', reportActionID: '1'});
            const b = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '2'});
            expect(isNewerReportAction(a, b)).toBeTruthy();
        });

        it('should return false when a has an earlier timestamp than b', () => {
            const a = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '1'});
            const b = makeAction({created: '2024-01-02 00:00:00.000', reportActionID: '2'});
            expect(isNewerReportAction(a, b)).toBeFalsy();
        });

        it('should treat CREATED action as always oldest', () => {
            const created = makeAction({actionName: CONST.REPORT.ACTIONS.TYPE.CREATED, created: '2024-12-31 00:00:00.000', reportActionID: '1'});
            const comment = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '2'});

            expect(isNewerReportAction(created, comment)).toBeFalsy();
            expect(isNewerReportAction(comment, created)).toBeTruthy();
        });

        it('should treat undefined created as oldest', () => {
            const withUndefined = makeAction({created: undefined, reportActionID: '1'});
            const withDate = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '2'});

            expect(isNewerReportAction(withUndefined, withDate)).toBeFalsy();
            expect(isNewerReportAction(withDate, withUndefined)).toBeTruthy();
        });

        it('should prefer REPORT_PREVIEW over other actions when timestamps match', () => {
            const preview = makeAction({actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW, created: '2024-01-01 00:00:00.000', reportActionID: '1'});
            const comment = makeAction({actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, created: '2024-01-01 00:00:00.000', reportActionID: '2'});

            expect(isNewerReportAction(preview, comment)).toBeTruthy();
            expect(isNewerReportAction(comment, preview)).toBeFalsy();
        });

        it('should fall back to reportActionID comparison when timestamps and action types match', () => {
            const higher = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '200'});
            const lower = makeAction({created: '2024-01-01 00:00:00.000', reportActionID: '100'});

            expect(isNewerReportAction(higher, lower)).toBeTruthy();
            expect(isNewerReportAction(lower, higher)).toBeFalsy();
        });
    });

    describe('isOriginalReportDeleted', () => {
        it('should return true when action.isOriginalReportDeleted is true', () => {
            const action = {
                ...createRandomReportAction(1),
                isOriginalReportDeleted: true,
            };
            const originalReport = createRandomReport(1, undefined);

            expect(ReportActionsUtils.isOriginalReportDeleted(action, originalReport)).toBe(true);
        });

        it('should return true when originalReport.pendingFields.preview is DELETE', () => {
            const action = createRandomReportAction(1);
            const originalReport = {
                ...createRandomReport(1, undefined),
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
            };

            expect(ReportActionsUtils.isOriginalReportDeleted(action, originalReport)).toBe(true);
        });

        it('should return false when both conditions are not met', () => {
            const action = {
                ...createRandomReportAction(1),
                isOriginalReportDeleted: false,
            };
            const originalReport = createRandomReport(1, undefined);

            expect(ReportActionsUtils.isOriginalReportDeleted(action, originalReport)).toBe(false);
        });

        it('should return false when originalReport.pendingFields.preview is not DELETE', () => {
            const action = {
                ...createRandomReportAction(1),
                isOriginalReportDeleted: false,
            };
            const originalReport = {
                ...createRandomReport(1, undefined),
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            };

            expect(ReportActionsUtils.isOriginalReportDeleted(action, originalReport)).toBe(false);
        });
    });

    describe('isRejectedAction', () => {
        it('should return true for REJECTED action type', () => {
            // Given a report action with REJECTED action type
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REJECTED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED,
                created: '2025-11-21',
                reportActionID: '1',
                originalMessage: undefined,
                message: [],
                previousMessage: [],
            };

            // When checking if the action is a rejected action
            const result = ReportActionsUtils.isRejectedAction(action);

            // Then it should return true
            expect(result).toBe(true);
        });

        it('should return true for REJECTED_TO_SUBMITTER action type', () => {
            // Given a report action with REJECTED_TO_SUBMITTER action type
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER,
                created: '2025-11-21',
                reportActionID: '1',
                originalMessage: undefined,
                message: [],
                previousMessage: [],
            };

            // When checking if the action is a rejected action
            const result = ReportActionsUtils.isRejectedAction(action);

            // Then it should return true because REJECTED_TO_SUBMITTER is also a rejected action
            expect(result).toBe(true);
        });

        it('should return false for non-rejected action type', () => {
            // Given a report action with SUBMITTED action type (not rejected)
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
                created: '2025-11-21',
                reportActionID: '1',
                originalMessage: {
                    amount: 10000,
                    currency: 'USD',
                },
                message: [],
                previousMessage: [],
            };

            // When checking if the action is a rejected action
            const result = ReportActionsUtils.isRejectedAction(action);

            // Then it should return false
            expect(result).toBe(false);
        });

        it('should return false for null action', () => {
            // Given a null action

            // When checking if the action is a rejected action
            const result = ReportActionsUtils.isRejectedAction(null);

            // Then it should return false because the action is null
            expect(result).toBe(false);
        });
    });

    describe('hasReasoning', () => {
        it('should return true when the action has a non-empty reasoning field', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    fromReportID: '2',
                    toReportID: '3',
                    reasoning: 'This expense was moved because it violated the max amount rule.',
                },
            };

            expect(hasReasoning(action)).toBe(true);
        });

        it('should return false when the action has no reasoning field', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    fromReportID: '2',
                    toReportID: '3',
                },
            };

            expect(hasReasoning(action)).toBe(false);
        });

        it('should return false when reasoning is an empty string', () => {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> = {
                actionName: CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
                reportActionID: '1',
                created: '2025-09-29',
                originalMessage: {
                    fromReportID: '2',
                    toReportID: '3',
                    reasoning: '',
                },
            };

            expect(hasReasoning(action)).toBe(false);
        });

        it('should return false when the action is null or undefined', () => {
            expect(hasReasoning(null)).toBe(false);
            expect(hasReasoning(undefined)).toBe(false);
        });
    });

    describe('isConsecutiveActionMadeByPreviousActor', () => {
        const accountID = 1;

        it('returns false if current action is missing', () => {
            expect(isConsecutiveActionMadeByPreviousActor([getFakeReportAction(accountID)], 0, false)).toBe(false);
        });

        it('returns false if actions are more than 5 minutes apart', () => {
            const actions = [getFakeReportAction(accountID, {created: '2025-01-01T02:00:00Z'}), getFakeReportAction(accountID, {created: '2025-01-01T01:01:00Z'})];
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, false)).toBe(false);
        });

        it('returns true when same actor and within 5 minutes', () => {
            const actions = [
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}),
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}),
            ];
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, false)).toBe(true);
        });

        it('skips pending-delete actions when online', () => {
            const actions = [getFakeReportAction(accountID), getFakeReportAction(accountID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), getFakeReportAction(accountID)];
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, false)).toBe(true);
        });

        it('does not skip pending-delete actions when offline', () => {
            const actions = [getFakeReportAction(accountID), getFakeReportAction(2, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), getFakeReportAction(accountID)];
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, true)).toBe(false);
        });

        it('returns false when only the newer action was taken by a support agent', () => {
            // Given the customer's own comment followed, within 5 minutes, by an action a support agent took as the customer
            const actions = [
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, supportAccountID: 777}),
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}),
            ];
            // When deciding whether the newer action is grouped under the previous one
            // Then it isn't, so its header and "via Expensify Support" label still show
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, false)).toBe(false);
        });

        it('returns true when the same support agent took both actions', () => {
            // Given two actions a support agent took as the customer within 5 minutes
            const actions = [
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, supportAccountID: 777}),
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, supportAccountID: 777}),
            ];
            // When deciding whether the newer action is grouped under the previous one
            // Then they group, because the label on the first row covers both
            expect(isConsecutiveActionMadeByPreviousActor(actions, 0, false)).toBe(true);
        });
    });

    describe('hasNextActionMadeBySameActor', () => {
        const accountID = 1;

        it('returns false if inspecting first item on the list', () => {
            expect(hasNextActionMadeBySameActor([], 0, false)).toBe(false);
        });

        it('returns false if actions are more than 5 minutes apart', () => {
            const actions = [getFakeReportAction(accountID, {created: '2025-01-01T01:01:00Z'}), getFakeReportAction(accountID, {created: '2025-01-01T02:00:00Z'})];
            expect(hasNextActionMadeBySameActor(actions, 1, false)).toBe(false);
        });

        it('returns true when same actor and within 5 minutes', () => {
            const actions = [
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}),
                getFakeReportAction(accountID, {actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT}),
            ];
            expect(hasNextActionMadeBySameActor(actions, 1, false)).toBe(true);
        });

        it('skips pending-delete actions when online', () => {
            const actions = [getFakeReportAction(accountID), getFakeReportAction(accountID, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), getFakeReportAction(accountID)];
            expect(hasNextActionMadeBySameActor(actions, 2, false)).toBe(true);
        });

        it('does not skip pending-delete actions when offline', () => {
            const actions = [getFakeReportAction(accountID), getFakeReportAction(2, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), getFakeReportAction(accountID)];
            expect(hasNextActionMadeBySameActor(actions, 2, true)).toBe(false);
        });
    });

    describe('isConsecutiveChronosAutomaticTimerAction', () => {
        const accountID = 1;

        function makeChronosAction(text: string, overrides: Parameters<typeof getFakeReportAction>[1] = {}) {
            return getFakeReportAction(accountID, {
                message: [{html: text, isDeletedParentAction: false, isEdited: false, text, type: 'TEXT', whisperedTo: []}],
                ...overrides,
            });
        }

        it('returns false when isChronosReport is false', () => {
            const actions = [makeChronosAction('started'), makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, false, false)).toBe(false);
        });

        it('returns false when current action is not a timer action', () => {
            const actions = [makeChronosAction('hello'), makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, false)).toBe(false);
        });

        it('returns false when previous action is not a timer action', () => {
            const actions = [makeChronosAction('started'), makeChronosAction('hello')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, false)).toBe(false);
        });

        it('returns true when both current and previous are timer actions', () => {
            const actions = [makeChronosAction('started'), makeChronosAction('stopped')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, false)).toBe(true);
        });

        it('returns false when there is no previous action', () => {
            const actions = [makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, false)).toBe(false);
        });

        it('skips pending-delete previous action when online', () => {
            const actions = [makeChronosAction('started'), makeChronosAction('stopped', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, false)).toBe(true);
        });

        it('does not skip pending-delete previous action when offline', () => {
            const actions = [makeChronosAction('hello'), makeChronosAction('stopped', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, true)).toBe(false);
        });

        it('includes pending-delete timer action as previous when offline', () => {
            const actions = [makeChronosAction('started'), makeChronosAction('stopped', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}), makeChronosAction('started')];
            expect(isConsecutiveChronosAutomaticTimerAction(actions, 0, true, true)).toBe(true);
        });
    });

    describe('isChronosStartOrStopMessage', () => {
        it('returns stop when stop pattern matches', () => {
            expect(isChronosStartOrStopMessage('stop')).toBe(CONST.CHRONOS.TIMER_COMMAND.STOP);
            expect(isChronosStartOrStopMessage('stopped')).toBe(CONST.CHRONOS.TIMER_COMMAND.STOP);
            expect(isChronosStartOrStopMessage('stop now')).toBe(CONST.CHRONOS.TIMER_COMMAND.STOP);
            expect(isChronosStartOrStopMessage('stopped at 10:00 AM')).toBe(CONST.CHRONOS.TIMER_COMMAND.STOP);
            expect(isChronosStartOrStopMessage('Stopped at 3pm')).toBe(CONST.CHRONOS.TIMER_COMMAND.STOP);
        });

        it('returns start when only start pattern matches', () => {
            expect(isChronosStartOrStopMessage('start')).toBe(CONST.CHRONOS.TIMER_COMMAND.START);
            expect(isChronosStartOrStopMessage('started')).toBe(CONST.CHRONOS.TIMER_COMMAND.START);
            expect(isChronosStartOrStopMessage('start now')).toBe(CONST.CHRONOS.TIMER_COMMAND.START);
            expect(isChronosStartOrStopMessage('started at 9:00')).toBe(CONST.CHRONOS.TIMER_COMMAND.START);
            expect(isChronosStartOrStopMessage('Started at noon')).toBe(CONST.CHRONOS.TIMER_COMMAND.START);
        });

        it('returns null when start or stop appears only inside a longer message', () => {
            expect(isChronosStartOrStopMessage('stop then start')).toBe(null);
            expect(isChronosStartOrStopMessage('I will start later')).toBe(null);
            expect(isChronosStartOrStopMessage('please stop by later')).toBe(null);
            expect(isChronosStartOrStopMessage('stop at the corner')).toBe(null);
            expect(isChronosStartOrStopMessage('start at home')).toBe(null);
        });

        it('returns null for unrelated text', () => {
            expect(isChronosStartOrStopMessage('hello chronos')).toBe(null);
        });

        it('returns null when start or stop appears only inside other words', () => {
            expect(isChronosStartOrStopMessage('kickstart')).toBe(null);
            expect(isChronosStartOrStopMessage('nonstop')).toBe(null);
            expect(isChronosStartOrStopMessage('upstart')).toBe(null);
        });
    });

    describe('shouldHideNewMarker', () => {
        it('returns true when reportAction is undefined', () => {
            expect(shouldHideNewMarker(undefined, false)).toBe(true);
        });

        it('returns true when online and reportAction has pendingAction DELETE', () => {
            const reportAction = getFakeReportAction(1, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            expect(shouldHideNewMarker(reportAction, false)).toBe(true);
        });

        it('returns false when offline and reportAction has pendingAction DELETE', () => {
            const reportAction = getFakeReportAction(1, {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            expect(shouldHideNewMarker(reportAction, true)).toBe(false);
        });

        it('returns false when online and reportAction has no pendingAction', () => {
            const reportAction = getFakeReportAction(1, {pendingAction: null});
            expect(shouldHideNewMarker(reportAction, false)).toBe(false);
        });

        it('returns false when offline and reportAction has no pendingAction', () => {
            const reportAction = getFakeReportAction(1, {pendingAction: null});
            expect(shouldHideNewMarker(reportAction, true)).toBe(false);
        });
    });

    describe('shouldDisplayNewMarkerOnReportAction', () => {
        const unreadMarkerTime = '2023-01-01 10:00:00.000';
        const currentUserAccountID = 1;

        function makeAction(overrides: Partial<ReportAction> = {}): ReportAction {
            return getFakeReportAction(2, {
                actorAccountID: 99,
                created: '2023-01-01 11:00:00.000',
                ...overrides,
            });
        }

        const baseParams = {
            nextMessage: undefined,
            isEarliestReceivedOfflineMessage: false,
            unreadMarkerTime,
            currentUserAccountID,
            prevSortedVisibleReportActionsObjects: {},
            isScrolledOverThreshold: true,
        };

        it('returns true when isEarliestReceivedOfflineMessage is true and next message is not unread', () => {
            const message = makeAction();
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    isEarliestReceivedOfflineMessage: true,
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('returns false when online and message has pendingAction DELETE (shouldHideNewMarker = true)', () => {
            const message = makeAction({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns true when offline and message has pendingAction DELETE (shouldHideNewMarker = false)', () => {
            const message = makeAction({pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    isOffline: true,
                }),
            ).toBe(true);
        });

        it('returns false when message created time is before unreadMarkerTime (message is read)', () => {
            const message = makeAction({created: '2023-01-01 09:00:00.000'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns false when nextMessage is also unread', () => {
            const message = makeAction({created: '2023-01-01 11:00:00.000'});
            const nextMessage = makeAction({created: '2023-01-01 11:30:00.000'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    nextMessage,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns false when message is from current user and is new', () => {
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'new-action-id'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects: {},
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns false when message is from current user and was previously optimistic (now confirmed)', () => {
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'confirmed-action-id', pendingAction: null});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({
                    actorAccountID: currentUserAccountID,
                    reportActionID: 'confirmed-action-id',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                }),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns false for a self-authored already-present action on a cold open when no marker exists and it was not explicitly marked unread (Expensify/App#91940 guard)', () => {
            // A persisted self-authored action (e.g. a reimbursable toggle) that reads as unread must not anchor
            // the marker on a cold open. An explicit mark-as-unread is handled separately, by the tests below.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'existing-action-id'});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({actorAccountID: currentUserAccountID, reportActionID: 'existing-action-id'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    prevUnreadMarkerReportActionID: null,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns true when message is from current user, already present, and marker is being relocated after deletion', () => {
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'existing-action-id'});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({actorAccountID: currentUserAccountID, reportActionID: 'existing-action-id'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    prevUnreadMarkerReportActionID: 'deleted-action-id',
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('does not move the marker from one self-authored action to a different self-authored action while the previous anchor is still present', () => {
            // The previous anchor is still present, so `isDifferentUnread` stops this action stealing the marker
            // off it (the Expensify/App#91940 hop) even though it reads as unread.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-b'});
            const prevMarkedAction = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-a'});
            const prevSortedVisibleReportActionsObjects = {
                [prevMarkedAction.reportActionID]: prevMarkedAction,
                [message.reportActionID]: makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-b'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    prevUnreadMarkerReportActionID: 'self-action-a',
                    isPrevUnreadMarkerReportActionPresent: true,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('moves the marker to another self-authored action once the previous anchor has been deleted', () => {
            // The previous anchor was deleted, so the marker must be free to relocate to the next unread message.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-b'});
            const prevMarkedAction = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-a'});
            const prevSortedVisibleReportActionsObjects = {
                [prevMarkedAction.reportActionID]: prevMarkedAction,
                [message.reportActionID]: makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-b'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    prevUnreadMarkerReportActionID: 'self-action-a',
                    isPrevUnreadMarkerReportActionPresent: false,
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('keeps the marker on the same self-authored action it was previously anchored on', () => {
            // The action being evaluated is the previous anchor, so `isDifferentUnread` is false and it keeps the marker.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-a'});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({actorAccountID: currentUserAccountID, reportActionID: 'self-action-a'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    prevUnreadMarkerReportActionID: 'self-action-a',
                    isPrevUnreadMarkerReportActionPresent: true,
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('returns true when an unread message from another user is new and the list is scrolled over the threshold', () => {
            const message = makeAction({reportActionID: 'other-new-id'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects: {},
                    isScrolledOverThreshold: true,
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('returns false when an unread message from another user is new and the list is within the threshold', () => {
            const message = makeAction({reportActionID: 'other-new-id'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects: {},
                    isScrolledOverThreshold: false,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns true for an already-present unread message from another user regardless of scroll threshold', () => {
            const message = makeAction({reportActionID: 'other-existing-id'});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({reportActionID: 'other-existing-id'}),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    isScrolledOverThreshold: false,
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('anchors the marker on the explicitly marked-unread action even after its confirmed created drifts before unreadMarkerTime', () => {
            // The offline→online case: the confirmed `created` lands before unreadMarkerTime, so the timestamp
            // check reads the action as "read" and only the stable id can still anchor the marker.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'marked-action-id', pendingAction: null, created: '2023-01-01 09:00:00.000'});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({
                    actorAccountID: currentUserAccountID,
                    reportActionID: 'marked-action-id',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                }),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    manuallyMarkedUnreadReportActionID: 'marked-action-id',
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('does not anchor the marker on a just-sent self-message when no action is marked unread', () => {
            // Same confirmed self-message, but with nothing marked unread the just-sent suppression still applies,
            // keeping the #91443 fix intact.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'confirmed-action-id', pendingAction: null});
            const prevSortedVisibleReportActionsObjects = {
                [message.reportActionID]: makeAction({
                    actorAccountID: currentUserAccountID,
                    reportActionID: 'confirmed-action-id',
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                }),
            };
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    prevSortedVisibleReportActionsObjects,
                    manuallyMarkedUnreadReportActionID: null,
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('keeps the marker on the explicitly marked-unread action even when a newer message is present', () => {
            // The marked action is the oldest unread by construction (lastReadTime = its created - 1ms), so a
            // newer message arriving after the mark must not steal the marker off it.
            const message = makeAction({actorAccountID: currentUserAccountID, reportActionID: 'marked-action-id', created: '2023-01-01 11:00:00.000'});
            const nextMessage = makeAction({created: '2023-01-01 11:30:00.000'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    nextMessage,
                    manuallyMarkedUnreadReportActionID: 'marked-action-id',
                    isOffline: false,
                }),
            ).toBe(true);
        });

        it('returns false for any action that is not the marked one while a manual mark is active (sole anchor)', () => {
            // The marked action is the sole anchor, so even an unread message from another user is suppressed.
            const message = makeAction({actorAccountID: 99, reportActionID: 'other-action-id', created: '2023-01-01 11:00:00.000'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    manuallyMarkedUnreadReportActionID: 'marked-action-id',
                    isOffline: false,
                }),
            ).toBe(false);
        });

        it('returns false for the earliest-received-offline message while a different action is marked unread', () => {
            // The manual mark takes precedence over the earliest-received-offline branch.
            const message = makeAction({actorAccountID: 99, reportActionID: 'offline-action-id', created: '2023-01-01 11:00:00.000'});
            expect(
                shouldDisplayNewMarkerOnReportAction({
                    ...baseParams,
                    message,
                    isEarliestReceivedOfflineMessage: true,
                    manuallyMarkedUnreadReportActionID: 'marked-action-id',
                    isOffline: false,
                }),
            ).toBe(false);
        });
    });

    describe('getUnreadMarkerReportAction', () => {
        const unreadMarkerTime = '2023-01-01 10:00:00.000';
        const currentUserAccountID = 1;

        function makeAction(overrides: Partial<ReportAction> = {}): ReportAction {
            return getFakeReportAction(2, {
                actorAccountID: 99,
                created: '2023-01-01 11:00:00.000',
                ...overrides,
            });
        }

        const baseScanParams = {
            earliestReceivedOfflineMessageIndex: undefined,
            currentUserAccountID,
            prevSortedVisibleReportActionsObjects: {},
            unreadMarkerTime,
            isScrolledOverThreshold: true,
            isOffline: false,
            isReversed: false,
        };

        it.each([
            {actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, originalMessage: {label: CONST.EXPORT_LABELS.NETSUITE, lastModified: '2023-01-01 11:00:00.000'}, expected: null},
            {
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                originalMessage: {label: CONST.EXPORT_LABELS.QBO, lastModified: '2023-01-01 11:00:00.000'},
                expected: 'system-action',
            },
            {actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED, originalMessage: {actionableForAccountIDs: [currentUserAccountID]}, expected: 'system-action'},
            {actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED, originalMessage: {actionableForAccountIDs: [99]}, expected: null},
            {actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED, originalMessage: {}, expected: 'system-action'},
        ])('limits automatic markers for $actionName with $originalMessage', ({actionName, originalMessage, expected}) => {
            // Given an unread system action, including legacy reimbursements without recipient metadata
            const action = makeAction({reportActionID: 'system-action', actionName, originalMessage});

            // When scanning online or offline in either list direction
            for (const isOffline of [false, true]) {
                for (const isReversed of [false, true]) {
                    // Then only NetSuite exports and reimbursements targeted to someone else are suppressed
                    expect(getUnreadMarkerReportAction({...baseScanParams, visibleReportActions: [action], isOffline, isReversed})).toEqual([expected, expected ? 0 : -1]);
                }
            }
        });

        it.each([
            {actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION, originalMessage: {label: CONST.EXPORT_LABELS.NETSUITE, lastModified: '2023-01-01 11:00:00.000'}},
            {actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSED, originalMessage: {actionableForAccountIDs: [99]}},
        ])('skips informational $actionName without hiding a real unread message', ({actionName, originalMessage}) => {
            // Given a real unread comment next to a filtered informational action
            const comment = makeAction({reportActionID: 'comment', created: '2023-01-01 12:00:00.000'});
            const informational = makeAction({reportActionID: 'informational', actionName, originalMessage});
            const read = makeAction({reportActionID: 'read', created: '2023-01-01 09:00:00.000'});

            // When the informational action falls before or after the comment in either list direction
            for (const informationalIsNewer of [false, true]) {
                const filtered = {...informational, created: informationalIsNewer ? '2023-01-01 13:00:00.000' : informational.created};
                const newestFirst = informationalIsNewer ? [filtered, comment, read] : [comment, filtered, read];
                for (const isReversed of [false, true]) {
                    const actions = isReversed ? [...newestFirst].reverse() : newestFirst;
                    // Then the real comment keeps the divider at its original list index
                    expect(getUnreadMarkerReportAction({...baseScanParams, visibleReportActions: actions, isReversed})).toEqual(['comment', actions.indexOf(comment)]);
                }
            }
        });

        it('preserves the existing explicit message-level unread override for a NetSuite export', () => {
            // Given a NetSuite export explicitly marked unread by the user
            const action = makeAction({
                reportActionID: 'manual-export',
                actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
                originalMessage: {label: CONST.EXPORT_LABELS.NETSUITE, lastModified: '2023-01-01 11:00:00.000'},
            });

            // When scanning with the manual anchor main already stores
            // Then automatic filtering must not change that explicit message-level command
            expect(getUnreadMarkerReportAction({...baseScanParams, visibleReportActions: [action], manuallyMarkedUnreadReportActionID: action.reportActionID})).toEqual([
                action.reportActionID,
                0,
            ]);
        });

        it('short-circuits to [null, -1] for an anonymous user', () => {
            const visibleReportActions = [makeAction({reportActionID: 'a'})];
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                    isAnonymousUser: true,
                }),
            ).toEqual([null, -1]);
        });

        it('returns [null, -1] when no action qualifies (all read)', () => {
            const visibleReportActions = [makeAction({reportActionID: 'a', created: '2023-01-01 09:00:00.000'}), makeAction({reportActionID: 'b', created: '2023-01-01 08:00:00.000'})];
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                }),
            ).toEqual([null, -1]);
        });

        it('returns the [reportActionID, index] of the first qualifying unread action in a forward scan', () => {
            const visibleReportActions = [makeAction({reportActionID: 'newest'}), makeAction({reportActionID: 'older', created: '2023-01-01 09:00:00.000'})];
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                }),
            ).toEqual(['newest', 0]);
        });

        it('starts the forward scan at earliestReceivedOfflineMessageIndex', () => {
            const visibleReportActions = [makeAction({reportActionID: 'before-offline'}), makeAction({reportActionID: 'offline-anchor'})];
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                    earliestReceivedOfflineMessageIndex: 1,
                }),
            ).toEqual(['offline-anchor', 1]);
        });

        it('scans from high index to low when isReversed is true', () => {
            const visibleReportActions = [makeAction({reportActionID: 'read-older', created: '2023-01-01 09:00:00.000'}), makeAction({reportActionID: 'unread-newer'})];
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                    isReversed: true,
                }),
            ).toEqual(['unread-newer', 1]);
        });

        it.each([null, 'older-unread'])('keeps older unread actions before the offline boundary with manual anchor %s', (manuallyMarkedUnreadReportActionID) => {
            // Given an older unread action before the remembered offline row in an oldest-first list
            const visibleReportActions = [makeAction({reportActionID: 'older-unread'}), makeAction({reportActionID: 'offline-newer', created: '2023-01-01 12:00:00.000'})];

            // When either the timestamp or an explicit manual anchor selects that older action
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                    earliestReceivedOfflineMessageIndex: 1,
                    isReversed: true,
                    manuallyMarkedUnreadReportActionID,
                }),
            ).toEqual(['older-unread', 0]);
        });

        it('still marks the first offline row when earlier visible actions are already read', () => {
            // Given a remembered offline message and a read older row
            const visibleReportActions = [makeAction({reportActionID: 'read-older'}), makeAction({reportActionID: 'offline-anchor', created: '2023-01-01 12:00:00.000'})];

            // Then scanning all visible rows still preserves the existing offline marker rule
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions,
                    unreadMarkerTime: '2023-01-01 13:00:00.000',
                    earliestReceivedOfflineMessageIndex: 1,
                    isReversed: true,
                }),
            ).toEqual(['offline-anchor', 1]);
        });

        it("clears the marker entirely when the only unread action is the current user's own new message", () => {
            const ownNew = makeAction({reportActionID: 'own-new', actorAccountID: currentUserAccountID});
            const olderRead = makeAction({reportActionID: 'older-read', created: '2023-01-01 09:00:00.000'});
            expect(
                getUnreadMarkerReportAction({
                    ...baseScanParams,
                    visibleReportActions: [ownNew, olderRead],
                    prevSortedVisibleReportActionsObjects: {},
                }),
            ).toEqual([null, -1]);
        });
    });

    describe('getCompanyCardConsentExpiringMessage', () => {
        const amexFeed = `${CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT} 1001` as CompanyCardFeedWithNumber;
        const buildConsentExpiringAction = (originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING>['originalMessage']) =>
            ({
                actionName: CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING,
                reportActionID: 'consent-expiring-1',
                actorAccountID: 1,
                created: '2026-11-04',
                message: [],
                originalMessage,
            }) as ReportAction;

        it('shows the bank name when the feed has no custom name', () => {
            // Given a warning for a feed without a custom name, so Auth sends the internal feed name as the feed name
            const action = buildConsentExpiringAction({policyID: 'pol123', bank: amexFeed, feedName: amexFeed, warningDaysBeforeExpiry: 14});

            // When the warning message is built
            const result = ReportActionsUtils.getCompanyCardConsentExpiringMessage(translateLocal, action);

            // Then it names the feed the way the Company cards page does instead of showing the internal feed name
            expect(result).toContain('<strong>American Express</strong>');
            expect(result).not.toContain(CONST.COMPANY_CARD.FEED_BANK_NAME.AMEX_DIRECT);
        });

        it('warns one month ahead for a Capital One feed without a custom name', () => {
            // Given a one-month warning for a Capital One feed without a custom name, so Auth sends the internal feed name as the feed name
            const capitalOneFeed = CONST.COMPANY_CARD.FEED_BANK_NAME.CAPITAL_ONE;
            const action = buildConsentExpiringAction({policyID: 'pol123', bank: capitalOneFeed, feedName: capitalOneFeed, warningDaysBeforeExpiry: 30});

            // When the warning message is built
            const result = ReportActionsUtils.getCompanyCardConsentExpiringMessage(translateLocal, action);

            // Then it names the bank and says consent is needed in one month
            expect(result).toContain('<strong>Capital One</strong> card connection will need renewed consent in one month');
        });

        it('keeps the custom feed name', () => {
            // Given a warning for a feed the admin renamed
            const action = buildConsentExpiringAction({policyID: 'pol123', bank: amexFeed, feedName: 'Travel cards', warningDaysBeforeExpiry: 14});

            // When the warning message is built
            const result = ReportActionsUtils.getCompanyCardConsentExpiringMessage(translateLocal, action);

            // Then the admin's custom name is shown
            expect(result).toContain('<strong>Travel cards</strong>');
        });

        it('mentions the admin who can renew consent', () => {
            // Given a warning addressed to the admin who can renew consent
            const action = buildConsentExpiringAction({policyID: 'pol123', bank: amexFeed, feedName: 'Travel cards', warningDaysBeforeExpiry: 7, mentionedAccountIDs: [12]});

            // When the warning message is built
            const result = ReportActionsUtils.getCompanyCardConsentExpiringMessage(translateLocal, action);

            // Then the warning starts by mentioning that admin so the room knows who should act
            expect(result.startsWith('<mention-user accountID="12"/>, your <strong>Travel cards</strong>')).toBe(true);
        });

        it('addresses the room when no admin is mentioned', () => {
            // Given a warning with no admin to mention
            const action = buildConsentExpiringAction({policyID: 'pol123', bank: amexFeed, feedName: 'Travel cards', warningDaysBeforeExpiry: 7});

            // When the warning message is built
            const result = ReportActionsUtils.getCompanyCardConsentExpiringMessage(translateLocal, action);

            // Then the warning starts without a mention
            expect(result.startsWith('Your <strong>Travel cards</strong>')).toBe(true);
            expect(result).not.toContain('<mention-user');
        });
    });

    describe('getIntegrationSyncFailedMessage', () => {
        const testPolicyID = 'test-policy-123';

        it.each([false, true])('only includes settings links when Connections is accessible (Classic: %s)', (shouldShowOldDotLink) => {
            // Given a sync failure with an error and repeated attempts
            const getConnectionsRoute = jest.spyOn(ROUTES.WORKSPACE_CONNECTIONS, 'getRoute');
            const action = createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED>>({
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
                originalMessage: {label: 'QuickBooks Online', source: 'AUTOSYNC', errorMessage: 'Invalid &lt;token&gt; &amp; credentials', recurrenceCount: 3},
            });

            // When formatting for viewers with and without access to Connections
            const accessibleMessage = getIntegrationSyncFailedMessage(translateLocal, action, testPolicyID, shouldShowOldDotLink);
            getConnectionsRoute.mockClear();
            const inaccessibleMessage = getIntegrationSyncFailedMessage(translateLocal, action, undefined, shouldShowOldDotLink);

            // Then authorized admins keep their preferred destination and everyone else receives readable text
            expect(getConnectionsRoute).not.toHaveBeenCalled();
            getConnectionsRoute.mockRestore();
            expect(accessibleMessage).toContain('<a href=');
            expect(accessibleMessage).toContain(
                shouldShowOldDotLink ? '#connections' : ROUTES.WORKSPACE_CONNECTIONS.getRoute(testPolicyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING),
            );
            expect(inaccessibleMessage).toBe(
                'there was a problem syncing with QuickBooks Online ("Invalid &lt;token&gt; &amp; credentials"). Please fix the issue in workspace settings. (Repeated 3 times.)',
            );
        });

        it('should render message without recurrence text when recurrenceCount is absent', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
                reportActionID: 'sync-fail-1',
                actorAccountID: 1,
                created: '2024-01-01',
                message: [],
                originalMessage: {
                    label: 'QuickBooks Online',
                    source: 'NEWEXPENSIFY',
                    errorMessage: 'Auth token expired',
                },
            } as ReportAction;

            const result = getIntegrationSyncFailedMessage(translateLocal, action, testPolicyID);
            expect(result).toContain('Auth token expired');
            expect(result).not.toContain('Repeated');
        });

        it('should keep the stored IES label after switching to a QBO workspace', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
                reportActionID: 'sync-fail-ies',
                actorAccountID: 1,
                created: '2024-01-01',
                message: [],
                originalMessage: {
                    label: CONST.EXPORT_LABELS.INTUIT_ENTERPRISE_SUITE,
                    source: 'NEWEXPENSIFY',
                    errorMessage: 'Auth token expired',
                },
            } as ReportAction;
            const result = getIntegrationSyncFailedMessage(translateLocal, action, testPolicyID);
            expect(result).toContain('Intuit Enterprise Suite');
            expect(result).not.toContain('QuickBooks Online');
        });

        it('should append recurrence text when recurrenceCount > 1', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
                reportActionID: 'sync-fail-2',
                actorAccountID: 1,
                created: '2024-01-01',
                message: [],
                originalMessage: {
                    label: 'NetSuite',
                    source: 'AUTOSYNC',
                    errorMessage: 'Login Error',
                    recurrenceCount: 3,
                },
            } as ReportAction;

            const result = getIntegrationSyncFailedMessage(translateLocal, action, testPolicyID);
            expect(result).toContain('Login Error');
            expect(result).toContain('Repeated 3 times');
        });

        it('should not append recurrence text when recurrenceCount is 1', () => {
            const action = {
                actionName: CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
                reportActionID: 'sync-fail-3',
                actorAccountID: 1,
                created: '2024-01-01',
                message: [],
                originalMessage: {
                    label: 'Xero',
                    source: 'NEWEXPENSIFY',
                    errorMessage: 'Rate limit',
                    recurrenceCount: 1,
                },
            } as ReportAction;

            const result = getIntegrationSyncFailedMessage(translateLocal, action, testPolicyID);
            expect(result).toContain('Rate limit');
            expect(result).not.toContain('Repeated');
        });
    });

    describe('getSupportAccountIDFromReportAction', () => {
        const SUPPORT_ACCOUNT_ID = 777;

        function makeCommentAction(originalMessageOverrides: Record<string, unknown> = {}): ReportAction {
            return {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: 1,
                supportAccountID: undefined,
                originalMessage: {
                    html: 'hello',
                    lastModified: '2026-01-01 00:00:00.000',
                    whisperedTo: [],
                    ...originalMessageOverrides,
                },
            };
        }

        it('returns undefined when the action has no support agent', () => {
            // Given an action the customer took themselves
            // When reading the support agent
            // Then there is none, so the action gets no "via Expensify Support" label
            expect(getSupportAccountIDFromReportAction(makeCommentAction())).toBeUndefined();
        });

        it('reads the support agent from the top level, where real-time updates put it', () => {
            // Given an action pushed to the client while a support agent was logged in as the customer
            const action: ReportAction = {...makeCommentAction(), supportAccountID: SUPPORT_ACCOUNT_ID};
            // When reading the support agent
            // Then the top-level field is used
            expect(getSupportAccountIDFromReportAction(action)).toBe(SUPPORT_ACCOUNT_ID);
        });

        it('reads the support agent from originalMessage, where loaded report history keeps it', () => {
            // Given an action loaded with the report history, which only carries the agent in the stored message
            const action = makeCommentAction({supportAccountID: SUPPORT_ACCOUNT_ID});
            // When reading the support agent
            // Then the agent is still found, so history and real-time updates are labeled the same way
            expect(getSupportAccountIDFromReportAction(action)).toBe(SUPPORT_ACCOUNT_ID);
        });

        it('ignores a supportAccountID that is not a number', () => {
            // Given a malformed value
            const action = makeCommentAction({supportAccountID: '777'});
            // When reading the support agent
            // Then it's ignored instead of labeling the action
            expect(getSupportAccountIDFromReportAction(action)).toBeUndefined();
        });

        it('ignores the support agent on an action Concierge took in the same request', () => {
            // Given a Concierge action the server added while a support agent was logged in as the customer, so it carries the agent too
            const action: ReportAction = {...makeCommentAction({supportAccountID: SUPPORT_ACCOUNT_ID}), actorAccountID: CONST.ACCOUNT_ID.CONCIERGE, supportAccountID: SUPPORT_ACCOUNT_ID};
            // When reading the support agent
            // Then there is none, because Concierge took the action and the agent didn't
            expect(getSupportAccountIDFromReportAction(action)).toBeUndefined();
        });
    });

    describe('getHumanAgentAccountIDFromReportAction', () => {
        const HUMAN_AGENT_ACCOUNT_ID = 12345;

        function makeConciergeAction(originalMessageOverrides: Record<string, unknown> = {}): ReportAction {
            return {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                originalMessage: {
                    html: 'hello',
                    lastModified: '2026-01-01 00:00:00.000',
                    whisperedTo: [],
                    ...originalMessageOverrides,
                },
            };
        }

        it('returns undefined when the report action is null', () => {
            expect(getHumanAgentAccountIDFromReportAction(null)).toBeUndefined();
        });

        it('returns undefined when the report action is undefined', () => {
            expect(getHumanAgentAccountIDFromReportAction(undefined)).toBeUndefined();
        });

        it('returns undefined when the actor is not Concierge', () => {
            const action: ReportAction = {
                ...makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID}),
                actorAccountID: 42,
            };
            expect(getHumanAgentAccountIDFromReportAction(action)).toBeUndefined();
        });

        it('returns undefined when the Concierge action has no original message', () => {
            const action: ReportAction = {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                originalMessage: undefined,
            };
            expect(getHumanAgentAccountIDFromReportAction(action)).toBeUndefined();
        });

        it('returns undefined when humanAgentAccountID is missing from originalMessage', () => {
            expect(getHumanAgentAccountIDFromReportAction(makeConciergeAction())).toBeUndefined();
        });

        it('returns undefined when humanAgentAccountID is not a number (e.g. a string)', () => {
            const action = makeConciergeAction({humanAgentAccountID: '12345'});
            expect(getHumanAgentAccountIDFromReportAction(action)).toBeUndefined();
        });

        it('returns the humanAgentAccountID when the Concierge action carries one', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentAccountIDFromReportAction(action)).toBe(HUMAN_AGENT_ACCOUNT_ID);
        });
    });

    describe('getHumanAgentFirstName', () => {
        const HUMAN_AGENT_ACCOUNT_ID = 54321;

        function makeConciergeAction(originalMessageOverrides: Record<string, unknown> = {}): ReportAction {
            return {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                originalMessage: {
                    html: 'hello',
                    lastModified: '2026-01-01 00:00:00.000',
                    whisperedTo: [],
                    ...originalMessageOverrides,
                },
            };
        }

        function makePersonalDetails(firstName: string | undefined, displayName = 'Pat Agent'): PersonalDetailsList {
            return {
                [HUMAN_AGENT_ACCOUNT_ID]: {
                    accountID: HUMAN_AGENT_ACCOUNT_ID,
                    firstName,
                    displayName,
                },
            };
        }

        it('returns undefined when there is no human agent on the action', () => {
            const action = makeConciergeAction();
            expect(getHumanAgentFirstName(action, makePersonalDetails('Pat'))).toBeUndefined();
        });

        it('returns the agent firstName (not the full displayName) when available', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentFirstName(action, makePersonalDetails('Pat', 'Pat Agent'))).toBe('Pat');
        });

        it('returns undefined when personalDetails has no entry for the agent', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentFirstName(action, {})).toBeUndefined();
        });

        it('returns undefined when personalDetails are not loaded yet', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentFirstName(action, undefined)).toBeUndefined();
        });

        it('returns undefined when the agent firstName is an empty string so the generic fallback can be used', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentFirstName(action, makePersonalDetails(''))).toBeUndefined();
        });

        it('returns undefined when the agent firstName is only whitespace so the generic fallback can be used', () => {
            const action = makeConciergeAction({humanAgentAccountID: HUMAN_AGENT_ACCOUNT_ID});
            expect(getHumanAgentFirstName(action, makePersonalDetails('   '))).toBeUndefined();
        });
    });

    describe('getCombinedReportActions', () => {
        const makeAction = (id: string, actionName: ReportAction['actionName'], created: string, overrides: Partial<ReportAction> = {}): ReportAction => ({
            reportActionID: id,
            actionName,
            created,
            message: [{type: 'TEXT', html: '', text: '', isEdited: false, isDeletedParentAction: false}],
            ...overrides,
        });

        const makeIOUAction = (id: string, created: string, type: string, hasIOUDetails = false): ReportAction =>
            makeAction(id, CONST.REPORT.ACTIONS.TYPE.IOU, created, {
                originalMessage: {
                    type,
                    ...(hasIOUDetails ? {IOUDetails: {amount: 100, currency: 'USD'}} : {}),
                },
            } as Partial<ReportAction>);

        it('returns original reportActions when transactionThreadReportID is null', () => {
            const actions = [makeAction('1', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00')];
            const result = getCombinedReportActions(actions, null, []);
            expect(result).toEqual(actions);
        });

        it('returns original reportActions for sent money reports', () => {
            const sentMoneyAction = makeIOUAction('1', '2024-01-01 10:00:00', CONST.IOU.REPORT_ACTION_TYPE.PAY, true);
            const actions = [sentMoneyAction];
            const result = getCombinedReportActions(actions, 'txnThread1', [makeAction('2', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 11:00:00')]);
            expect(result).toEqual(actions);
        });

        it('combines and sorts actions from parent and transaction thread', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const parentComment = makeAction('2', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 09:00:00');
            const txnCreated = makeAction('4', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 09:30:00');

            const result = getCombinedReportActions([parentCreated, parentComment], 'txnThread1', [txnCreated, txnComment]);

            // parentCreated should be kept since it's older; txnCreated should be filtered out
            // Result should be sorted descending by created, with CREATED last
            const resultIDs = result.map((a) => a.reportActionID);
            expect(resultIDs).toContain('1');
            expect(resultIDs).toContain('2');
            expect(resultIDs).toContain('3');
        });

        it('keeps transaction thread CREATED when it is older than parent CREATED', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 10:00:00');
            const txnCreated = makeAction('2', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');

            const result = getCombinedReportActions([parentCreated], 'txnThread1', [txnCreated]);
            const actionNames = result.map((a) => a.actionName);
            // Only one CREATED should be present
            expect(actionNames.filter((name) => name === CONST.REPORT.ACTIONS.TYPE.CREATED).length).toBe(1);
        });

        it('filters out IOU CREATE actions in non-selfDM context', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const iouCreateAction = makeIOUAction('2', '2024-01-01 09:00:00', CONST.IOU.REPORT_ACTION_TYPE.CREATE);
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');

            const result = getCombinedReportActions([parentCreated, iouCreateAction], 'txnThread1', [txnComment]);
            const resultIDs = result.map((a) => a.reportActionID);
            expect(resultIDs).not.toContain('2');
        });

        it('filters out IOU TRACK actions in non-selfDM context', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const iouTrackAction = makeIOUAction('2', '2024-01-01 09:00:00', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');

            const result = getCombinedReportActions([parentCreated, iouTrackAction], 'txnThread1', [txnComment]);
            const resultIDs = result.map((a) => a.reportActionID);
            expect(resultIDs).not.toContain('2');
        });

        it('keeps IOU TRACK actions in selfDM context', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const iouTrackAction = makeIOUAction('2', '2024-01-01 09:00:00', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');

            const result = getCombinedReportActions([parentCreated, iouTrackAction], 'txnThread1', [txnComment], true);
            const resultIDs = result.map((a) => a.reportActionID);
            expect(resultIDs).toContain('2');
        });

        it('filters out IOU CREATE actions even in selfDM context', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const iouCreateAction = makeIOUAction('2', '2024-01-01 09:00:00', CONST.IOU.REPORT_ACTION_TYPE.CREATE);
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');

            const result = getCombinedReportActions([parentCreated, iouCreateAction], 'txnThread1', [txnComment], true);
            const resultIDs = result.map((a) => a.reportActionID);
            expect(resultIDs).not.toContain('2');
        });

        it('passes report parameter correctly to determine selfDM behavior', () => {
            const parentCreated = makeAction('1', CONST.REPORT.ACTIONS.TYPE.CREATED, '2024-01-01 08:00:00');
            const iouTrackAction = makeIOUAction('2', '2024-01-01 09:00:00', CONST.IOU.REPORT_ACTION_TYPE.TRACK);
            const txnComment = makeAction('3', CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, '2024-01-01 10:00:00');

            // Without report - TRACK should be filtered
            const resultWithoutReport = getCombinedReportActions([parentCreated, iouTrackAction], 'txnThread1', [txnComment], false);
            expect(resultWithoutReport.map((a) => a.reportActionID)).not.toContain('2');

            // With selfDM report - TRACK should be kept
            const resultWithReport = getCombinedReportActions([parentCreated, iouTrackAction], 'txnThread1', [txnComment], true);
            expect(resultWithReport.map((a) => a.reportActionID)).toContain('2');
        });
    });

    describe('getModerationFlagState', () => {
        function makeActionWithDecision(decision: DecisionName | undefined): ReportAction {
            return {
                ...createRandomReportAction(0),
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                message: [
                    {
                        type: 'COMMENT',
                        html: 'hello',
                        text: 'hello',
                        moderationDecision: decision ? {decision} : undefined,
                    },
                ],
            } as ReportAction;
        }

        it('returns undefined and not flagged when the action is null', () => {
            expect(getModerationFlagState(null)).toEqual({latestDecision: undefined, hasBeenFlagged: false});
        });

        it('returns undefined and not flagged when the action is undefined', () => {
            expect(getModerationFlagState(undefined)).toEqual({latestDecision: undefined, hasBeenFlagged: false});
        });

        it('returns undefined and not flagged when the message has no moderation decision', () => {
            expect(getModerationFlagState(makeActionWithDecision(undefined))).toEqual({latestDecision: undefined, hasBeenFlagged: false});
        });

        it('returns approved and not flagged', () => {
            expect(getModerationFlagState(makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_APPROVED))).toEqual({
                latestDecision: CONST.MODERATION.MODERATOR_DECISION_APPROVED,
                hasBeenFlagged: false,
            });
        });

        it('returns pending and not flagged', () => {
            expect(getModerationFlagState(makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_PENDING))).toEqual({
                latestDecision: CONST.MODERATION.MODERATOR_DECISION_PENDING,
                hasBeenFlagged: false,
            });
        });

        it('returns pendingRemove and not flagged', () => {
            expect(getModerationFlagState(makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE))).toEqual({
                latestDecision: CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE,
                hasBeenFlagged: false,
            });
        });

        it('returns pendingHide and flagged', () => {
            expect(getModerationFlagState(makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE))).toEqual({
                latestDecision: CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE,
                hasBeenFlagged: true,
            });
        });

        it('returns hidden and flagged', () => {
            expect(getModerationFlagState(makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_HIDDEN))).toEqual({
                latestDecision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN,
                hasBeenFlagged: true,
            });
        });

        it('returns the safe default for non-ADD_COMMENT actions even when the message carries a flagged decision', () => {
            const action = {
                ...makeActionWithDecision(CONST.MODERATION.MODERATOR_DECISION_HIDDEN),
                actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
            } as ReportAction;
            expect(getModerationFlagState(action)).toEqual({latestDecision: undefined, hasBeenFlagged: false});
        });
    });

    describe('isPolicyCopyReportAction', () => {
        function buildAction(actionName: ReportAction['actionName']): ReportAction {
            return {
                actionName,
                reportActionID: '1',
                reportID: '123',
                created: '2026-05-15 10:00:00.000',
                message: [],
            };
        }

        it.each([
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_OVERVIEW,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CURRENCY,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_EMPLOYEES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_REPORT_FIELDS,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_ACCOUNTING,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RECEIPT_PARTNERS,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_HR,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CATEGORIES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAGS,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAXES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TIME_TRACKING,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_WORKFLOWS,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RULES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CODING_RULES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_DISTANCE,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_PER_DIEM,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_INVOICES,
            CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TRAVEL,
        ])('returns true for the policy copy action %s', (actionName) => {
            expect(ReportActionsUtils.isPolicyCopyReportAction(buildAction(actionName))).toBe(true);
        });

        it.each([CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT, CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME, CONST.REPORT.ACTIONS.TYPE.CREATED])(
            'returns false for the non-copy action %s',
            (actionName) => {
                expect(ReportActionsUtils.isPolicyCopyReportAction(buildAction(actionName))).toBe(false);
            },
        );

        it('returns false for an undefined action', () => {
            expect(ReportActionsUtils.isPolicyCopyReportAction(undefined)).toBe(false);
        });
    });

    describe('getWorkspaceCategoryUpdateMessage', () => {
        describe.each(['originalMessage', 'message'] as const)('category renames using %s', (messageField) => {
            function buildRenameAction(oldName: unknown, newName: unknown, categoryName?: unknown): ReportAction {
                const originalMessage = {oldName, newName, categoryName};
                return createMock<ReportAction>({
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME,
                    message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'Existing category rename message'}],
                    [messageField]: {...originalMessage, text: 'Existing category rename message'},
                });
            }

            it.each([
                [6000, 'Marketing', '6000', 'Marketing'],
                ['Advertising', 7000, 'Advertising', '7000'],
                [0, 6000, '0', '6000'],
                [6000, 0, '6000', '0'],
                ['Food &amp; Drink', 'Meals &amp; Travel', 'Food & Drink', 'Meals & Travel'],
                ['006000', '007000', '006000', '007000'],
            ])('renders supported names %p and %p', (oldName, newName, expectedOldName, expectedNewName) => {
                // Given a historical rename with numeric or encoded category names
                const action = buildRenameAction(oldName, newName);

                // When formatting the audit message
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then numeric names and HTML entities remain readable without losing leading zeroes in strings
                expect(actual).toBe(`renamed the category "${expectedOldName}" to "${expectedNewName}"`);
            });

            it.each([{}, [], true, false, null, undefined, '', NaN, Infinity])('falls back for unsupported name %p', (name) => {
                // Given an unsupported value in either rename field
                const actions = [buildRenameAction(name, 'Marketing'), buildRenameAction('Advertising', name)];

                // When formatting each audit message
                const messages = actions.map((action) => ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action));

                // Then the existing text is preserved instead of decoding malformed values
                expect(messages).toEqual(['Existing category rename message', 'Existing category rename message']);
            });

            it('ignores an unrelated malformed categoryName on rename actions', () => {
                // Given a rename with valid names but an unused malformed categoryName
                const action = buildRenameAction('Advertising', 'Marketing', {});

                // When formatting the audit message
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then the unused field does not prevent the rename from rendering
                expect(actual).toBe('renamed the category "Advertising" to "Marketing"');
            });
        });

        it.each([
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY, 0, 'added the category "0"'],
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY, 6000, 'removed the category "6000"'],
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY, 6000, 'enabled the category "6000"'],
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY, {}, 'Existing category message'],
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY, true, 'Existing category message'],
            [CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY, [], 'Existing category message'],
        ])('handles %s with categoryName %p', (actionName, categoryName, expected) => {
            // Given a category action whose name would otherwise reach the eager decoder unchecked
            const action = createMock<ReportAction>({
                actionName,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'Existing category message'}],
                // @ts-expect-error - Historical category names can violate the declared string type.
                originalMessage: {categoryName, updatedField: 'enabled', oldValue: false},
            });

            // When formatting the audit message
            const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

            // Then numeric names are supported and malformed names preserve the existing text
            expect(actual).toBe(expected);
        });

        function buildUpdateCategoryAction(originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY>['originalMessage']) {
            const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY> = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY,
                created: '',
                originalMessage,
            };
            return action;
        }

        it('should return the correct message when required attendees are enabled for the first time', () => {
            const action = buildUpdateCategoryAction({
                categoryName: 'Advertising',
                updatedField: 'areAttendeesRequired',
                oldValue: '',
                newValue: true,
            });
            const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
            expect(actual).toBe('changed the "Advertising" category attendees to required (previously not required)');
        });

        it('should return the correct message when required attendees are disabled', () => {
            const action = buildUpdateCategoryAction({
                categoryName: 'Advertising',
                updatedField: 'areAttendeesRequired',
                oldValue: true,
                newValue: false,
            });
            const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
            expect(actual).toBe('changed the "Advertising" category attendees to not required (previously required)');
        });

        it('should return the correct message when a required description is enabled', () => {
            const action = buildUpdateCategoryAction({
                categoryName: 'Advertising',
                updatedField: 'areCommentsRequired',
                oldValue: false,
                newValue: true,
            });
            const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
            expect(actual).toBe('changed the "Advertising" category description to required (previously not required)');
        });

        it('should return the correct message when a required description is disabled', () => {
            const action = buildUpdateCategoryAction({
                categoryName: 'Advertising',
                updatedField: 'areCommentsRequired',
                oldValue: true,
                newValue: false,
            });
            const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
            expect(actual).toBe('changed the "Advertising" category description to not required (previously required)');
        });

        describe('category visibility', () => {
            const BOB_ACCOUNT_ID = 1;
            const CATHY_ACCOUNT_ID = 2;
            const MANY_CATEGORY_NAMES = Array.from({length: 14}, (_, index) => `Category ${index + 1}`);
            const MANY_ACCOUNT_IDS = Array.from({length: 12}, (_, index) => 100 + index);

            function buildSetCategoryVisibilityAction(originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY>['originalMessage']) {
                const action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY> = {
                    reportActionID: '1',
                    actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY,
                    created: '',
                    originalMessage,
                };
                return action;
            }

            beforeEach(async () => {
                const personalDetails: PersonalDetailsList = {
                    [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Bob Sterling', login: 'bob@example.com'},
                    [CATHY_ACCOUNT_ID]: {accountID: CATHY_ACCOUNT_ID, displayName: 'Cathy Parker', login: 'cathy@example.com'},
                };
                for (const accountID of MANY_ACCOUNT_IDS) {
                    personalDetails[accountID] = {accountID, displayName: `Member ${accountID}`, login: `member${accountID}@example.com`};
                }
                await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, personalDetails);
                await waitForBatchedUpdates();
            });

            it.each<[unknown[], string]>([
                [[0], 'set everyone to only see the "0" category'],
                [[6000, 'Food &amp; Drink'], 'set everyone to only see the "6000" and "Food & Drink" categories'],
                [[{}], 'Existing category visibility message'],
                [['Meals', null], 'Existing category visibility message'],
                [[Infinity], 'Existing category visibility message'],
            ])('handles category audit names %p', (categoryNames, expected) => {
                // Given a restriction whose historical category names may not be strings
                const action = buildSetCategoryVisibilityAction({
                    // @ts-expect-error - Historical category names can violate the declared string array type.
                    categoryNames,
                    accountIDs: [],
                    hadRestriction: false,
                });
                action.message = [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: 'Existing category visibility message'}];

                // When formatting the restriction in the chat and at the top of its thread
                const chatMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
                const threadMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, true);

                // Then malformed entries preserve the stored message rather than claiming the restriction was cleared
                expect(chatMessage).toBe(expected);
                expect(threadMessage).toBe(expected);
            });

            it('normalizes numeric names in the full category list shown in a thread', () => {
                // Given a long restriction containing zero alongside ordinary category names
                const action = buildSetCategoryVisibilityAction({
                    // @ts-expect-error - Historical category names can violate the declared string array type.
                    categoryNames: [0, ...MANY_CATEGORY_NAMES],
                    accountIDs: [],
                    hadRestriction: false,
                });

                // When formatting the restriction at the top of its thread
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, true);

                // Then the count and full list retain the numeric category instead of crashing or dropping it
                expect(actual).toBe(
                    `set everyone to only see 15 categories\nCategories: "0", ${MANY_CATEGORY_NAMES.slice(0, -1)
                        .map((name) => `"${name}"`)
                        .join(', ')}, and "Category 14"`,
                );
            });

            it('says the admin set a member to see only the listed categories when they had no restriction', () => {
                // Given an admin restricting Bob, who had no restriction, to two categories
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Meals', 'Fuel'],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: false,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then it uses "set" and quotes each category, so admins can tell which categories Bob now sees
                expect(actual).toBe('set Bob Sterling to only see the "Meals" and "Fuel" categories');
            });

            it('says the admin changed a member who was already restricted', () => {
                // Given Bob, who was already restricted, being changed to a single category
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Meals'],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: true,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then it uses "changed" and the singular category wording
                expect(actual).toBe('changed Bob Sterling to only see the "Meals" category');
            });

            it('says a member can see all categories when the restriction is cleared', () => {
                // Given Bob's restriction being cleared, which Auth sends as an empty category list
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: [],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: true,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then it says Bob can see all categories
                expect(actual).toBe('changed Bob Sterling to see all categories');
            });

            it('says everyone when the change applies to every member', () => {
                // Given a restriction applied to every member, which Auth sends as an empty member list
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Meals', 'Fuel'],
                    accountIDs: [],
                    hadRestriction: false,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then it names everyone instead of listing members
                expect(actual).toBe('set everyone to only see the "Meals" and "Fuel" categories');
            });

            it('shows a count for long category lists, and the full list at the top of the thread', () => {
                // Given Cathy being changed to 14 categories
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: MANY_CATEGORY_NAMES,
                    accountIDs: [CATHY_ACCOUNT_ID],
                    hadRestriction: true,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built for #admins and for the top of the thread
                const adminsMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
                const threadMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, true);

                // Then #admins shows a count so the entry stays short, and the thread repeats that message and then names every category
                expect(adminsMessage).toBe('changed Cathy Parker to only see 14 categories');
                expect(threadMessage).toBe(
                    `changed Cathy Parker to only see 14 categories\nCategories: ${MANY_CATEGORY_NAMES.slice(0, -1)
                        .map((name) => `"${name}"`)
                        .join(', ')}, and "Category 14"`,
                );
            });

            it('shows a count for long member lists, and the full list at the top of the thread', () => {
                // Given 12 members being restricted to one category
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Fees'],
                    accountIDs: MANY_ACCOUNT_IDS,
                    hadRestriction: false,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built for #admins and for the top of the thread
                const adminsMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);
                const threadMessage = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, true);

                // Then #admins shows a count, and the thread repeats that message and then names every member
                expect(adminsMessage).toBe('set 12 members to only see the "Fees" category');
                expect(threadMessage).toBe(
                    `set 12 members to only see the "Fees" category\nMembers: ${MANY_ACCOUNT_IDS.slice(0, -1)
                        .map((accountID) => `Member ${accountID}`)
                        .join(', ')}, and Member 111`,
                );
            });

            it('keeps the short message at the top of the thread when no list is long', () => {
                // Given a change with short lists
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Meals', 'Fuel'],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: false,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });

                // When the message is built for the top of the thread
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, true);

                // Then it is the same as in #admins, since there is no hidden list to show
                expect(actual).toBe('set Bob Sterling to only see the "Meals" and "Fuel" categories');
            });

            it('uses the personal details passed in, so the row shows names from the component subscription', () => {
                // Given Bob's details as the component's subscription returns them, with a newer name than the cache
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: ['Meals'],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: false,
                    reason: CONST.POLICY.CATEGORY_VISIBILITY.REASON.SET_BY_ADMIN,
                });
                const subscribedPersonalDetails: PersonalDetailsList = {
                    [BOB_ACCOUNT_ID]: {accountID: BOB_ACCOUNT_ID, displayName: 'Robert Sterling', login: 'bob@example.com'},
                };

                // When the message is built with those details
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action, undefined, false, subscribedPersonalDetails);

                // Then it uses the subscribed name, so a name change shows without waiting for an unrelated render
                expect(actual).toBe('set Robert Sterling to only see the "Meals" category');
            });

            it.each([
                [CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DELETED, 'deleted'],
                [CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DISABLED, 'disabled'],
            ])('explains why the restriction was cleared when the reason is %s', (reason, verb) => {
                // Given Bob's only category being removed, which clears his restriction automatically
                const action = buildSetCategoryVisibilityAction({
                    categoryNames: [],
                    accountIDs: [BOB_ACCOUNT_ID],
                    hadRestriction: true,
                    reason,
                });

                // When the message is built
                const actual = ReportActionsUtils.getWorkspaceCategoryUpdateMessage(translateLocal, action);

                // Then it tells the admin why, so they know to review Bob's category visibility
                expect(actual).toBe(`changed Bob Sterling to see all categories, since their only category was ${verb}. Update their category visibility if needed.`);
            });
        });
    });

    describe('getLatestConciergeFeedbackActionID', () => {
        function conciergeComment(reportActionID: string, created: string, overrides: Partial<ReportAction> = {}): ReportAction {
            return {
                reportActionID,
                reportID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                created,
                message: [{type: 'COMMENT', html: 'hi', text: 'hi'}],
                originalMessage: {html: 'hi', whisperedTo: []},
                shouldShow: true,
                ...overrides,
            } as ReportAction;
        }

        function persisted(actions: ReportAction[]): string[] {
            return actions.map((action) => action.reportActionID);
        }

        it('returns the newest persisted Concierge comment', () => {
            const older = conciergeComment('100', '2026-09-01 00:00:00.000');
            const newer = conciergeComment('200', '2026-09-02 00:00:00.000');
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID([newer, older], persisted([newer, older]))).toBe('200');
        });

        it('shows nothing while a Concierge draft streams, then moves to it once it lands in Onyx', () => {
            const draft = conciergeComment('300', '2026-09-04 00:00:00.000');
            const previous = conciergeComment('200', '2026-09-02 00:00:00.000');
            // Falling back to the previous answer would ask the user to rate an older reply
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID([draft, previous], persisted([previous]))).toBeUndefined();
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID([draft, previous], persisted([draft, previous]))).toBe('300');
        });

        it('skips Concierge whispers and deleted Concierge comments', () => {
            const whisper = conciergeComment('400', '2026-09-05 00:00:00.000', {originalMessage: {html: 'w', whisperedTo: [1]}} as Partial<ReportAction>);
            const deleted = conciergeComment('350', '2026-09-04 00:00:00.000', {message: [{type: 'COMMENT', html: '', text: ''}]} as Partial<ReportAction>);
            const real = conciergeComment('200', '2026-09-02 00:00:00.000');
            const sorted = [whisper, deleted, real];
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID(sorted, persisted(sorted))).toBe('200');
        });

        it('ignores non-Concierge authors and non-comment actions', () => {
            const userComment = conciergeComment('500', '2026-09-06 00:00:00.000', {actorAccountID: 12345});
            const created = conciergeComment('450', '2026-09-05 00:00:00.000', {actionName: CONST.REPORT.ACTIONS.TYPE.CREATED});
            const real = conciergeComment('200', '2026-09-02 00:00:00.000');
            const sorted = [userComment, created, real];
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID(sorted, persisted(sorted))).toBe('200');
        });

        it('skips a Concierge comment that failed to save', () => {
            const failed = conciergeComment('600', '2026-09-07 00:00:00.000', {errors: {someError: 'error'}});
            const real = conciergeComment('200', '2026-09-02 00:00:00.000');
            const sorted = [failed, real];
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID(sorted, persisted(sorted))).toBe('200');
        });

        it('picks the newest Concierge comment out of a report actions collection', () => {
            const older = conciergeComment('100', '2026-09-01 00:00:00.000');
            const newer = conciergeComment('200', '2026-09-02 00:00:00.000');
            const userComment = conciergeComment('300', '2026-09-03 00:00:00.000', {actorAccountID: 12345});
            const collection = {[older.reportActionID]: older, [newer.reportActionID]: newer, [userComment.reportActionID]: userComment};

            expect(ReportActionsUtils.getLatestConciergeFeedbackActionIDFromReportActions(collection)).toBe('200');
        });

        it('returns undefined when the collection holds no Concierge comment to rate', () => {
            const whisper = conciergeComment('400', '2026-09-05 00:00:00.000', {originalMessage: {html: 'w', whisperedTo: [1]}});
            const failed = conciergeComment('500', '2026-09-06 00:00:00.000', {errors: {someError: 'error'}});

            expect(ReportActionsUtils.getLatestConciergeFeedbackActionIDFromReportActions({[whisper.reportActionID]: whisper, [failed.reportActionID]: failed})).toBeUndefined();
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionIDFromReportActions(undefined)).toBeUndefined();
        });

        it('returns undefined for an empty report', () => {
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionID([], persisted([]))).toBeUndefined();
        });

        it('returns the newest comment of Concierge and of each custom agent', () => {
            // Given a report where Concierge and two custom agents each wrote twice, and a human wrote last
            const firstAgentAccountID = 1001;
            const secondAgentAccountID = 1002;
            const sorted = [
                conciergeComment('700', '2026-09-07 00:00:00.000', {actorAccountID: 12345}),
                conciergeComment('600', '2026-09-06 00:00:00.000', {actorAccountID: firstAgentAccountID}),
                conciergeComment('500', '2026-09-05 00:00:00.000'),
                conciergeComment('400', '2026-09-04 00:00:00.000', {actorAccountID: secondAgentAccountID}),
                conciergeComment('300', '2026-09-03 00:00:00.000', {actorAccountID: firstAgentAccountID}),
                conciergeComment('200', '2026-09-02 00:00:00.000', {actorAccountID: secondAgentAccountID}),
                conciergeComment('100', '2026-09-01 00:00:00.000'),
            ];

            // When the comments that show the prompt are picked
            const actionIDs = ReportActionsUtils.getFeedbackPromptActionIDs(sorted, persisted(sorted), [firstAgentAccountID, secondAgentAccountID]);

            // Then each AI author gets one prompt on its newest comment, so an agent reply does not take the prompt away from Concierge, and the human gets none
            expect([...actionIDs].sort()).toEqual(['400', '500', '600']);
        });

        it('hides the prompt of an agent whose newest comment is not in Onyx yet, and keeps the prompt of Concierge', () => {
            // Given an agent comment that exists only on the client, above saved comments of Concierge and of the same agent
            const agentAccountID = 1001;
            const unsavedAgentComment = conciergeComment('300', '2026-09-03 00:00:00.000', {actorAccountID: agentAccountID});
            const concierge = conciergeComment('200', '2026-09-02 00:00:00.000');
            const olderAgentComment = conciergeComment('100', '2026-09-01 00:00:00.000', {actorAccountID: agentAccountID});
            const sorted = [unsavedAgentComment, concierge, olderAgentComment];

            // When the comments that show the prompt are picked
            const actionIDs = ReportActionsUtils.getFeedbackPromptActionIDs(sorted, persisted([concierge, olderAgentComment]), [agentAccountID]);

            // Then the older agent comment does not stand in for the unsaved one, which would ask the user to rate an older reply
            expect(actionIDs).toEqual(['200']);
        });

        it('returns the same empty list for every report without a comment to rate', () => {
            // Given two renders of a chat where only a person wrote, so no comment can carry the prompt
            const sorted = [conciergeComment('100', '2026-09-01 00:00:00.000', {actorAccountID: 12345})];

            // When the comments that show the prompt are picked on each render
            const firstActionIDs = ReportActionsUtils.getFeedbackPromptActionIDs(sorted, persisted(sorted), []);
            const secondActionIDs = ReportActionsUtils.getFeedbackPromptActionIDs(sorted, persisted(sorted), []);

            // Then both renders get the same empty list, because a new list on each render makes the report list re-render every row
            expect(firstActionIDs).toHaveLength(0);
            expect(secondActionIDs).toBe(firstActionIDs);
        });

        it('picks the newest comment of the given author out of a report actions collection', () => {
            // Given a parent report where an agent wrote twice after Concierge
            const agentAccountID = 1001;
            const concierge = conciergeComment('100', '2026-09-01 00:00:00.000');
            const olderAgentComment = conciergeComment('200', '2026-09-02 00:00:00.000', {actorAccountID: agentAccountID});
            const newerAgentComment = conciergeComment('300', '2026-09-03 00:00:00.000', {actorAccountID: agentAccountID});
            const collection = {
                [concierge.reportActionID]: concierge,
                [olderAgentComment.reportActionID]: olderAgentComment,
                [newerAgentComment.reportActionID]: newerAgentComment,
            };

            // When a thread checks the message it hangs off against the newest comment of that message's author
            // Then each author gets its own newest comment, so the agent's comments do not hide Concierge's
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionIDFromReportActions(collection, agentAccountID)).toBe('300');
            expect(ReportActionsUtils.getLatestConciergeFeedbackActionIDFromReportActions(collection, CONST.ACCOUNT_ID.CONCIERGE)).toBe('100');
        });
    });
    describe('getReportActionMessageText', () => {
        it('reads an edited file attachment as the attachment token', () => {
            // Given an edited text-and-file comment as the server returns it, which drops data-expensify-source but keeps the attachment ID
            const html =
                'test 2<br /><br /><a href="https://www.expensify.com/chat-attachments/123/w_abc.csv" data-attachment-id="456" target="_blank" rel="noreferrer noopener">renamed.csv</a>';
            const reportAction = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-09-21 10:00:00.000',
                message: [{type: 'COMMENT', html, text: 'test 2 renamed.csv'}],
            } as ReportAction;

            // When the text for the chat list row is read
            const text = ReportActionsUtils.getReportActionMessageText(reportAction);

            // Then the file reads as an attachment, as it does before the edit, instead of its file name
            expect(text).toContain(CONST.ATTACHMENT_MESSAGE_TEXT);
            expect(text).not.toContain('renamed.csv');
        });

        it('keeps a plain link as its label', () => {
            // Given a comment with an ordinary link
            const reportAction = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-09-21 10:00:00.000',
                message: [{type: 'COMMENT', html: '<a href="https://example.com/a.csv">a.csv</a>', text: 'a.csv'}],
            } as ReportAction;

            // When the text is read
            // Then the label is kept
            expect(ReportActionsUtils.getReportActionMessageText(reportAction)).toBe('a.csv');
        });

        it('keeps a link to another host as its label even when it carries an attachment ID', () => {
            // Given a file anchor edited to point at another host, which the server returns with only the attachment ID
            const reportAction = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-09-21 10:00:00.000',
                message: [{type: 'COMMENT', html: 'see <a href="https://example.com/file.csv" data-attachment-id="456">the file</a>', text: 'see the file'}],
            } as ReportAction;

            // When the text for the chat list row is read
            // Then the label is kept, because the chat draws it as a link and not a file card
            expect(ReportActionsUtils.getReportActionMessageText(reportAction)).toBe('see the file');
        });

        it("reads a link to the action's own uploaded file as the attachment token", () => {
            // Given an edited file anchor with no attachment attributes left, whose URL names the action it was uploaded to
            const reportAction = {
                reportActionID: '123',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-09-21 10:00:00.000',
                message: [{type: 'COMMENT', html: '<a href="https://www.expensify.com/chat-attachments/123/w_abc.csv">renamed.csv</a><br />notes', text: 'renamed.csv\nnotes'}],
            } as ReportAction;

            // When the text for the chat list row is read
            // Then the file reads as an attachment and the text after it stays on its own line
            expect(ReportActionsUtils.getReportActionMessageText(reportAction)).toBe(`${CONST.ATTACHMENT_MESSAGE_TEXT}\nnotes`);
        });

        it('keeps a pasted attachment link as its label', () => {
            // Given a typed link to an uploaded file, which the server stores without an attachment ID
            const reportAction = {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: '2026-09-21 10:00:00.000',
                message: [
                    {
                        type: 'COMMENT',
                        html: 'see <a href="https://www.expensify.com/chat-attachments/123/w_abc.csv" target="_blank" rel="noreferrer noopener">old sheet</a>',
                        text: 'see old sheet',
                    },
                ],
            } as ReportAction;

            // When the text for the chat list row is read
            // Then the link keeps its label, because only an uploaded file is an attachment
            expect(ReportActionsUtils.getReportActionMessageText(reportAction)).toBe('see old sheet');
        });
    });

    describe('getWorkspaceRulesDocumentUpdatedMessage', () => {
        const buildRulesDocumentAction = (isReplacement?: boolean) =>
            ({
                ...createRandomReportAction(1),
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT,
                originalMessage: {isReplacement},
            }) as ReportAction;

        it('says a document was added when none existed before', () => {
            // Given change logs for a first upload, where the backend sends either an explicit false or leaves the flag out
            const explicitFirstUpload = buildRulesDocumentAction(false);
            const omittedFlag = buildRulesDocumentAction();

            // When the message is built for each of them
            const explicitMessage = ReportActionsUtils.getWorkspaceRulesDocumentUpdatedMessage(translateLocal, explicitFirstUpload);
            const omittedMessage = ReportActionsUtils.getWorkspaceRulesDocumentUpdatedMessage(translateLocal, omittedFlag);

            // Then both read as an addition, because an absent flag must not be mistaken for a replacement
            expect(explicitMessage).toBe('added an expense policy document');
            expect(omittedMessage).toBe('added an expense policy document');
        });

        it('says the document was replaced when one already existed', () => {
            // Given a change log for an upload that overwrote an existing document
            const action = buildRulesDocumentAction(true);

            // When the message is built
            const message = ReportActionsUtils.getWorkspaceRulesDocumentUpdatedMessage(translateLocal, action);

            // Then admins see a replacement, so they know the previous document is gone
            expect(message).toBe('replaced the expense policy document');
        });

        it('links to the workspace Overview page in the rendered message only', () => {
            // Given a change log that carries the workspace it happened in
            const action = {...buildRulesDocumentAction(false), originalMessage: {isReplacement: false, policyID: 'ABC123'}} as ReportAction;

            // When the room renders its message fragments
            const [fragment] = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then the HTML points admins to the Overview page where the file can be opened, while the text stays plain for search and previews
            expect(fragment.text).toBe('added an expense policy document');
            expect(fragment.html).toMatch(/^<muted-text>added an expense policy document in <a href=".*\/workspaces\/ABC123\/overview">Workspace &gt; Overview<\/a><\/muted-text>$/);
        });

        it('stays plain text when the change log has no workspace', () => {
            // Given a change log without a policyID, such as one written before the backend started sending it
            const action = buildRulesDocumentAction(false);

            // When the room renders its message fragments
            const [fragment] = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action);

            // Then no link is built, because there is no workspace to point to
            expect(fragment.html).toBe('<muted-text>added an expense policy document</muted-text>');
        });
    });

    describe('pay failure mirrored onto a chat report preview', () => {
        const PAY_FAILURE_KEY = CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY;
        const PAY_FAILURE_MESSAGE = 'The payment failed because the expense report was deleted.';
        // A real error is keyed on microseconds. Named so the key stays a computed one, which the naming-convention rule requires.
        const OTHER_ERROR_KEY = 1700000000000000;
        const OTHER_ERROR_MESSAGE = 'Unexpected error. Please try again later.';

        function buildReportPreview(isDeleted: boolean, errors?: ReportAction['errors']): ReportAction {
            return {
                reportActionID: '90001',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                actorAccountID: 1,
                created: '2026-01-01 00:00:00.000',
                // An empty message array is how a deleted preview reaches the client, see hasDeletedMessage.
                message: isDeleted ? [] : [{type: 'COMMENT', html: 'Expense', text: 'Expense'}],
                originalMessage: {linkedReportID: '90002'},
                shouldShow: true,
                errors,
            };
        }

        describe('isDeletedReportPreviewWithError', () => {
            it('matches a deleted preview carrying the mirrored failure', () => {
                // Given a preview whose expense report was deleted while it still holds the mirrored pay failure
                const action = buildReportPreview(true, {[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});

                // When callers ask whether this is the deleted-preview case
                const result = ReportActionsUtils.isDeletedReportPreviewWithError(action);

                // Then it is, because this is the only row left that can tell the payer the payment failed
                expect(result).toBe(true);
            });

            it('does not match while the preview is still live', () => {
                // Given the same mirrored failure on a preview whose expense report still exists
                const action = buildReportPreview(false, {[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});

                // When callers ask whether this is the deleted-preview case
                const result = ReportActionsUtils.isDeletedReportPreviewWithError(action);

                // Then it is not, because the pay action inside the expense report is still reachable and owns the error
                expect(result).toBe(false);
            });

            it('does not match a deleted preview whose errors are ordinary', () => {
                // Given a deleted preview carrying a microsecond-keyed error rather than the mirror
                const action = buildReportPreview(true, {[OTHER_ERROR_KEY]: OTHER_ERROR_MESSAGE});

                // When callers ask whether this is the deleted-preview case
                const result = ReportActionsUtils.isDeletedReportPreviewWithError(action);

                // Then it is not, so the marker key stays the only thing that resurrects a deleted preview
                expect(result).toBe(false);
            });
        });

        describe('getVisibleReportActionErrors', () => {
            it('hides the mirror while the preview is live', () => {
                // Given a live preview holding only the mirrored copy of the failure
                const action = buildReportPreview(false, {[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});

                // When a consumer asks for the errors it should act on
                const result = ReportActionsUtils.getVisibleReportActionErrors(action);

                // Then it sees none, so the chat does not duplicate the error the expense report already shows
                expect(result).toEqual({});
            });

            it('keeps a real error on a live preview alongside the hidden mirror', () => {
                // Given a live preview that picked up a genuine error as well as the mirror
                const action = buildReportPreview(false, {
                    [PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE,
                    [OTHER_ERROR_KEY]: OTHER_ERROR_MESSAGE,
                });

                // When a consumer asks for the errors it should act on
                const result = ReportActionsUtils.getVisibleReportActionErrors(action);

                // Then only the mirror is dropped, because hiding it must not silence unrelated failures
                expect(result).toEqual({[OTHER_ERROR_KEY]: OTHER_ERROR_MESSAGE});
            });

            it('exposes the mirror once the preview is deleted', () => {
                // Given the expense report was deleted, taking the pay action and its inline error with it
                const action = buildReportPreview(true, {[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});

                // When a consumer asks for the errors it should act on
                const result = ReportActionsUtils.getVisibleReportActionErrors(action);

                // Then the mirror surfaces, because it is now the payer's only feedback
                expect(result).toEqual({[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});
            });

            it('passes through the errors of an action that is not a preview', () => {
                // Given a comment that happens to use the same numeric key
                const action = {
                    ...createRandomReportAction(90003),
                    actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                    errors: {[PAY_FAILURE_KEY]: 'Unexpected error. Please try again later.'},
                } as ReportAction;

                // When a consumer asks for the errors it should act on
                const result = ReportActionsUtils.getVisibleReportActionErrors(action);

                // Then nothing is hidden, because the marker key only ever means a pay failure on a preview
                expect(result).toEqual({[PAY_FAILURE_KEY]: 'Unexpected error. Please try again later.'});
            });
        });

        describe('shouldReportActionBeVisible', () => {
            it('keeps a deleted preview on screen while it carries the mirrored failure', () => {
                // Given a deleted preview holding the mirrored pay failure
                const action = buildReportPreview(true, {[PAY_FAILURE_KEY]: PAY_FAILURE_MESSAGE});

                // When the report decides what to render
                const result = ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true);

                // Then it stays, or the payer would have nowhere to read why the payment failed
                expect(result).toBe(true);
            });

            it('still hides a deleted preview with no errors', () => {
                // Given an ordinary deleted preview, which is the usual case after an expense report is removed
                const action = buildReportPreview(true);

                // When the report decides what to render
                const result = ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true);

                // Then it is hidden as before, so the new rule only brings back previews that have something to say
                expect(result).toBe(false);
            });
        });
    });

    describe('getMergedReportsMessage', () => {
        const buildMergedReportsAction = (sourceReports: Array<{reportID: string; reportName: string}>): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS> => ({
            reportActionID: '1',
            actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
            created: '2025-01-01 00:00:00',
            originalMessage: {sourceReports, movedTransactionCount: 3},
        });

        it('names the single merged report', () => {
            // Given an action for a merge of one report
            const action = buildMergedReportsAction([{reportID: '1', reportName: 'Taxi'}]);

            // When the message is built
            const message = getMergedReportsMessage(translateLocal, action);

            // Then it names that report, since the merge deleted it and there is nothing to link to
            expect(message).toBe('merged Taxi into this report');
        });

        it('counts and lists several merged reports', () => {
            // Given an action for a merge of two reports
            const action = buildMergedReportsAction([
                {reportID: '1', reportName: 'Lunch with client'},
                {reportID: '2', reportName: 'Taxi'},
            ]);

            // When the message is built
            const message = getMergedReportsMessage(translateLocal, action);

            // Then it gives the count and lists every report name, so the history shows where the expenses came from
            expect(message).toBe('merged 2 reports into this report: Lunch with client, Taxi');
        });

        it('names a merged report without a name as New Report', () => {
            // Given an action from the server for a merge of a report whose stored name is empty
            const action = buildMergedReportsAction([
                {reportID: '1', reportName: ''},
                {reportID: '2', reportName: 'Taxi'},
            ]);

            // When the message is built
            const message = getMergedReportsMessage(translateLocal, action);

            // Then the unnamed report shows as New Report like it does elsewhere, so the list never has a blank name
            expect(message).toBe(`merged 2 reports into this report: ${CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME}, Taxi`);
        });
    });

    describe('getReportActionBefore and isCurrentActionUnread', () => {
        const buildAction = (reportActionID: string, created: string): ReportAction => ({reportActionID, created, actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT});
        const firstAction = buildAction('first', '2026-01-01 00:00:01.000');
        const secondAction = buildAction('second', '2026-01-01 00:00:02.000');
        const thirdAction = buildAction('third', '2026-01-01 00:00:03.000');
        const sortedActions = [firstAction, secondAction, thirdAction];

        it('returns the action sorted right before, none for the first one, and not found for a missing one', () => {
            // Given three actions sorted oldest first
            // When the action before each one, and before an action that is not in the list, is looked up
            // Then the middle one gets the first one, the first one gets none, and a missing one is reported as not found
            expect(ReportActionsUtils.getReportActionBefore(sortedActions, 'second')).toEqual({isFound: true, previousReportAction: firstAction});
            expect(ReportActionsUtils.getReportActionBefore(sortedActions, 'first')).toEqual({isFound: true, previousReportAction: undefined});
            expect(ReportActionsUtils.getReportActionBefore(sortedActions, 'missing')).toEqual({isFound: false, previousReportAction: undefined});
        });

        it('marks only the first unread action as the current unread one', () => {
            // Given a report read up to the first action, so the second and third are unread
            const report = {reportID: '1', lastReadTime: '2026-01-01 00:00:01.500'};

            // When each action is checked against the sorted list
            // Then only the second one is the current unread action, because the action before the third is unread too
            expect(ReportActionsUtils.isCurrentActionUnread(report, firstAction, sortedActions)).toBe(false);
            expect(ReportActionsUtils.isCurrentActionUnread(report, secondAction, sortedActions)).toBe(true);
            expect(ReportActionsUtils.isCurrentActionUnread(report, thirdAction, sortedActions)).toBe(false);
            expect(ReportActionsUtils.isCurrentActionUnread(report, buildAction('missing', '2026-01-01 00:00:04.000'), sortedActions)).toBe(false);
        });
    });

    describe('getTravelBookingDecisionMessage', () => {
        const APPROVER_ACCOUNT_ID = 5;

        function buildDecisionAction(
            decision: ValueOf<typeof CONST.TRAVEL.BOOKING_APPROVAL.DECISION>,
            actorAccountID: number,
        ): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION> {
            return {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION,
                created: '2026-12-14 10:00:00.000',
                actorAccountID,
                originalMessage: {pnrID: '1234567890', bookingTitle: 'Flight to Oslo', decision},
            };
        }

        it('keeps the message in the trip room once it stops being pending', () => {
            // Given a decision message the server confirmed, which has no message text of its own
            const action = {...buildDecisionAction(CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED, APPROVER_ACCOUNT_ID), message: []};
            // When the trip room checks which actions to show
            // Then it still shows, rather than reading as a deleted message
            expect(ReportActionsUtils.shouldReportActionBeVisible(action, action.reportActionID, true)).toBe(true);
        });

        it.each([
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED, expected: 'approved Flight to Oslo'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED, expected: 'rejected Flight to Oslo'},
        ])('names the booking after the approver when they $decision it in Expensify', ({decision, expected}) => {
            // Given a decision the approver made in Expensify, which shows under their name
            const action = buildDecisionAction(decision, APPROVER_ACCOUNT_ID);
            // When the trip room message is built
            // Then it reads as the approver's action on that booking
            expect(ReportActionsUtils.getTravelBookingDecisionMessage(translateLocal, action)).toBe(expected);
        });

        it.each([
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED, expected: 'Flight to Oslo was approved'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED, expected: 'Flight to Oslo was rejected'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.AUTO_APPROVED, expected: 'Flight to Oslo was approved automatically'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.CANCELED, expected: "Flight to Oslo was canceled because it wasn't approved in time"},
        ])('says what happened to the booking when Concierge posts a $decision decision', ({decision, expected}) => {
            // Given a decision made in Spotnana or by the deadline, which Concierge posts
            const action = buildDecisionAction(decision, CONST.ACCOUNT_ID.CONCIERGE);
            // When the trip room message is built
            // Then it names the booking without crediting Concierge with the decision
            expect(ReportActionsUtils.getTravelBookingDecisionMessage(translateLocal, action)).toBe(expected);
        });

        it.each([
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED, actorAccountID: APPROVER_ACCOUNT_ID, expected: 'approved a booking'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED, actorAccountID: APPROVER_ACCOUNT_ID, expected: 'rejected a booking'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED, actorAccountID: CONST.ACCOUNT_ID.CONCIERGE, expected: 'A booking was approved'},
            {decision: CONST.TRAVEL.BOOKING_APPROVAL.DECISION.CANCELED, actorAccountID: CONST.ACCOUNT_ID.CONCIERGE, expected: "A booking was canceled because it wasn't approved in time"},
        ])('falls back to "a booking" for a $decision decision without a booking title', ({decision, actorAccountID, expected}) => {
            // Given a decision the backend sent without bookingTitle, because it couldn't find one
            const action = {...buildDecisionAction(decision, actorAccountID), originalMessage: {pnrID: '1234567890', decision}};
            // When the trip room message is built
            // Then it still reads as a full sentence instead of ending after the verb
            expect(ReportActionsUtils.getTravelBookingDecisionMessage(translateLocal, action)).toBe(expected);
        });
    });

    describe('getTravelUpdateMessage', () => {
        const formatDate = (datetime: string) => datetime;

        function buildTravelUpdateAction(reservation: Partial<Reservation>): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE> {
            return {
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE,
                created: '2026-11-20 10:00:00.000',
                originalMessage: {
                    operation: CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_CREATED,
                    type: CONST.RESERVATION_TYPE.HOTEL,
                    start: {date: '2026-12-01'},
                    end: {date: '2026-12-03'},
                    pnrID: '1234567890',
                    tripID: '9876543210',
                    ...reservation,
                },
            };
        }

        it('describes a new hotel booking with the hotel name and check-in date', () => {
            // Given a new hotel booking whose name Spotnana sent in all caps
            const action = buildTravelUpdateAction({start: {date: '2026-12-01', longName: 'HILTON GARDEN INN'}, end: {date: '2026-12-03', longName: 'HILTON GARDEN INN'}});
            // When the trip room message is built
            // Then it names the hotel in normal capitalization with the check-in date, so the traveler can tell which stay was booked
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your hotel reservation at Hilton Garden Inn (check-in 2026-12-01) has been booked.');
        });

        it('describes a new car booking with the vendor and pick-up date', () => {
            // Given a new car rental booking with its vendor
            const action = buildTravelUpdateAction({type: CONST.RESERVATION_TYPE.CAR, vendor: 'Hertz'});
            // When the trip room message is built
            // Then it names the vendor and pick-up date, so the traveler can tell which rental was booked
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your Hertz car rental (pick-up 2026-12-01) has been booked.');
        });

        it('describes a new rail booking with the route and date', () => {
            // Given a new rail booking that has both station cities
            const action = buildTravelUpdateAction({
                type: CONST.RESERVATION_TYPE.TRAIN,
                start: {date: '2026-12-01', cityName: 'London', shortName: 'STP'},
                end: {date: '2026-12-01', cityName: 'Paris', shortName: 'PNO'},
            });
            // When the trip room message is built
            // Then it shows the route and date instead of the generic "was updated" copy
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your rail ticket for London → Paris on 2026-12-01 has been booked.');
        });

        it('falls back to a generic booked message when the hotel has no name', () => {
            // Given a new hotel booking that arrived without a hotel name
            const action = buildTravelUpdateAction({});
            // When the trip room message is built
            // Then it falls back to the generic booked copy rather than showing an empty hotel name
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your hotel reservation has been booked.');
        });

        it('falls back to a generic booked message when the rail stations are missing', () => {
            // Given a new rail booking that arrived without station names
            const action = buildTravelUpdateAction({type: CONST.RESERVATION_TYPE.TRAIN});
            // When the trip room message is built
            // Then it falls back to the generic booked copy rather than showing an empty route
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your train reservation has been booked.');
        });

        it('falls back to a generic booked message for other reservation types', () => {
            // Given a new booking for a type without its own booked copy
            const action = buildTravelUpdateAction({type: CONST.RESERVATION_TYPE.FLIGHT});
            // When the trip room message is built
            // Then it still reads as a booking instead of falling through to the generic "was updated" copy
            expect(ReportActionsUtils.getTravelUpdateMessage(translateLocal, action, formatDate)).toBe('Your flight reservation has been booked.');
        });
    });

    describe('getDismissedViolationMessageText', () => {
        it('returns the key path without translating a dismissal pair that has no text', () => {
            // Given a dismissal reason that no language has text for, and a translator that counts its calls
            let translateCalls = 0;
            const countingTranslate: LocalizedTranslate = (path, ...parameters) => {
                translateCalls += 1;
                return translateLocal(path, ...parameters);
            };

            // When the message is built for that pair
            const message = ReportActionsUtils.getDismissedViolationMessageText(countingTranslate, {violationName: CONST.VIOLATIONS.RTER, reason: 'unknownReason'});

            // Then it shows the same key path production showed before, without asking for a translation that does not exist
            expect(message).toBe('violationDismissal.rter.unknownReason');
            expect(translateCalls).toBe(0);
        });
    });

    describe('getWorkspaceDescriptionUpdatedMessage', () => {
        it('names the rooms of a cleared description from the map it is given', () => {
            // Given a workspace description changelog without a new description, whose message mentions a room by reportID
            const roomReportID = '123';
            const action = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION,
                originalMessage: {oldDescription: `<mention-report reportID="${roomReportID}" />`, newDescription: ''},
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: `removed the description (previously <mention-report reportID="${roomReportID}" />)`, text: ''}],
            });

            // When building the message with the room's name
            const message = ReportActionsUtils.getWorkspaceDescriptionUpdatedMessage(translateLocal, action, {[roomReportID]: '#announce'});

            // Then the message, which falls back to the action's own HTML and converts it to text, names the room instead of showing #Hidden
            expect(message).toBe('removed the description (previously #announce)');
        });

        it('names the rooms of a cleared description in the fragments the chat renders', () => {
            // Given a workspace description changelog without a new description, whose message mentions a room by reportID
            const roomReportID = '123';
            const action = createMock<ReportAction>({
                actionName: CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION,
                originalMessage: {oldDescription: `<mention-report reportID="${roomReportID}" />`, newDescription: ''},
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: `removed the description (previously <mention-report reportID="${roomReportID}" />)`, text: ''}],
            });

            // When the chat builds the fragments with the room's name
            const [fragment] = ReportActionsUtils.getReportActionMessageFragments(translateLocal, action, false, {[roomReportID]: '#announce'});

            // Then the fragment, whose HTML holds text the message was already converted to, names the room instead of showing #Hidden
            expect(fragment.html).toBe('<muted-text>removed the description (previously #announce)</muted-text>');
        });
    });

    describe('canReportActionTriggerUnreadMarker', () => {
        const CURRENT_USER_ACCOUNT_ID = 1;
        const OTHER_USER_ACCOUNT_ID = 2;

        function buildReportPreview(actionableForAccountIDs?: number[]) {
            return createMock<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>({
                reportActionID: '1',
                actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
                created: '2025-01-01 00:00:00.000',
                message: [{type: 'COMMENT', html: 'preview', text: 'preview'}],
                originalMessage: {linkedReportID: '2', actionableForAccountIDs},
            });
        }

        it('does not let an ordinary submission preview trigger the marker', () => {
            // Given a report preview with no actionable recipients, as an ordinary submission produces
            const reportAction = buildReportPreview();

            // When checking whether it can trigger the in-chat unread marker for the current user
            const result = ReportActionsUtils.canReportActionTriggerUnreadMarker(reportAction, CURRENT_USER_ACCOUNT_ID);

            // Then it cannot, matching the backend keeping the chat read
            expect(result).toBe(false);
        });

        it('lets a preview actionable for the current user trigger the marker', () => {
            // Given a report preview actionable for the current user
            const reportAction = buildReportPreview([CURRENT_USER_ACCOUNT_ID]);

            // When checking whether it can trigger the in-chat unread marker for the current user
            const result = ReportActionsUtils.canReportActionTriggerUnreadMarker(reportAction, CURRENT_USER_ACCOUNT_ID);

            // Then it can
            expect(result).toBe(true);
        });

        it('does not let a preview actionable only for another user trigger the marker', () => {
            // Given a report preview actionable only for a different user
            const reportAction = buildReportPreview([OTHER_USER_ACCOUNT_ID]);

            // When checking whether it can trigger the in-chat unread marker for the current user
            const result = ReportActionsUtils.canReportActionTriggerUnreadMarker(reportAction, CURRENT_USER_ACCOUNT_ID);

            // Then it cannot
            expect(result).toBe(false);
        });
    });
});
