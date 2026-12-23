import ReceiptGeneric from '@assets/images/receipt-generic.png';

import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import * as API from '@libs/API';
import type {WriteReadyBarrier} from '@libs/API';
import type {AddTrackedExpenseToPolicyParams, CreateWorkspaceParams, DeleteMoneyRequestParams, RequestMoneyParams, ShareTrackedExpenseParams, TrackExpenseParams} from '@libs/API/parameters';
import type {ApiRequestCommandParameters, WriteCommand} from '@libs/API/types';
import {WRITE_COMMANDS} from '@libs/API/types';
import DateUtils from '@libs/DateUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getMicroSecondOnyxErrorWithTranslationKey} from '@libs/ErrorUtils';
import getWorkspaceCreatedAnalyticsEvent from '@libs/getWorkspaceCreatedAnalyticsEvent';
import GoogleTagManager from '@libs/GoogleTagManager';
import type {GoogleTagManagerEvent} from '@libs/GoogleTagManager/types';
import {isMovingTransactionFromTrackExpense as isMovingTransactionFromTrackExpenseIOUUtils} from '@libs/IOUUtils';
import isFileUploadable from '@libs/isFileUploadable';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {roundToTwoDecimalPlaces} from '@libs/NumberUtils';
import * as NumberUtils from '@libs/NumberUtils';
import Parser from '@libs/Parser';
import {getPersonalDetailsOnyxDataForOptimisticUsers} from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {getDistanceRateCustomUnit, getMemberAccountIDsForWorkspace} from '@libs/PolicyUtils';
import {
    getAllReportActions,
    getLastVisibleAction,
    getLastVisibleMessage,
    getOriginalMessage,
    getReportAction,
    getReportActionHtml,
    getReportActionText,
    getTrackExpenseActionableWhisper,
    isActionableTrackExpense,
    isCreatedAction,
    isMoneyRequestAction,
} from '@libs/ReportActionsUtils';
import type {OptimisticChatReport, OptimisticCreatedReportAction, OptimisticIOUReportAction, ReportStateAndStatus} from '@libs/ReportUtils';
import {
    buildOptimisticActionableTrackExpenseWhisper,
    buildOptimisticCreatedReportAction,
    buildOptimisticExpenseReport,
    buildOptimisticMoneyRequestEntities,
    buildOptimisticMovedTransactionAction,
    buildOptimisticReportPreview,
    buildOptimisticSelfDMReport,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    findSelfDMReportID,
    generateReportID,
    getChatReportFromMoneyRequestReport,
    getDefaultNotificationPreferenceForReport,
    getFinalizedDeferredBatchReportState,
    getParsedComment,
    getReportMetadata,
    getReportOrDraftReport,
    getReportRecipientAccountIDs,
    isHiddenForCurrentUser,
    isMoneyRequestReport as isMoneyRequestReportReportUtils,
    isPolicyExpenseChat as isPolicyExpenseChatReportUtil,
    isSelfDM,
    isThread,
    prepareOnboardingOnyxData,
    shouldCreateNewMoneyRequestReport as shouldCreateNewMoneyRequestReportReportUtils,
    updateReportPreview,
} from '@libs/ReportUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {
    buildOptimisticTransaction,
    getAmount,
    getCurrency,
    getMerchant,
    getRateID,
    getWaypoints,
    hasUploadedReceipt,
    isCustomUnitRateIDForP2P,
    isDistanceExpenseType,
    isDistanceRequest as isDistanceRequestTransactionUtils,
    isGPSDistanceRequest as isGPSDistanceRequestTransactionUtils,
    isManualDistanceRequest as isManualDistanceRequestTransactionUtils,
    isMapDistanceRequest,
    isOdometerDistanceRequest as isOdometerDistanceRequestTransactionUtils,
    isScanRequest as isScanRequestTransactionUtils,
} from '@libs/TransactionUtils';

import {clearByKey as clearPdfByOnyxKey} from '@userActions/CachedPDFPaths';
import {buildAddMembersToWorkspaceOnyxData, buildUpdateWorkspaceMembersRoleOnyxData} from '@userActions/Policy/Member';
import {buildPolicyData} from '@userActions/Policy/Policy';
import type {BuildPolicyDataKeys} from '@userActions/Policy/Policy';
import type {GuidedSetupData} from '@userActions/Report';
import {buildInviteToRoomOnyxData} from '@userActions/Report';
import {notifyNewAction} from '@userActions/Report/reportActionSubscribers';
import {getLocallyCreatedRouteOnyxData} from '@userActions/ReusableDistanceRoutes';
import {stringifyWaypointsForAPI} from '@userActions/Transaction';
import {getOnboardingMessages} from '@userActions/Welcome/OnboardingFlow';

import type {IOUAction} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {OnyxKey} from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES from '@src/ROUTES';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee, Participant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';
import type {Unit} from '@src/types/onyx/Policy';
import type {QuickActionName} from '@src/types/onyx/QuickAction';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {OnyxData} from '@src/types/onyx/Request';
import type {Receipt} from '@src/types/onyx/Transaction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxInputValue, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {fastMerge} from 'expensify-common';
import Onyx from 'react-native-onyx';

import type {BuildOnyxDataForMoneyRequestKeys, RequestMoneyInformation} from './MoneyRequestBuilder';
import type {ReplaceReceiptRetryParams} from './Receipt';
import type {StartSplitBilActionParams} from './Split';
import type BasePolicyParams from './types/BasePolicyParams';
import type {CreateTrackExpenseParams, TrackExpenseRetryParams} from './types/CreateTrackExpenseParams';
import type {
    BuildOnyxDataForTrackExpenseKeys,
    TrackedExpenseOnyxKeys,
    TrackedExpenseParams,
    TrackedExpensePolicyParams,
    TrackedExpenseReportInformation,
    TrackedExpenseTransactionParams,
} from './types/TrackedExpenseParams';

import {deleteMoneyRequest, getCleanUpTransactionThreadReportOnyxData, getNavigationUrlOnMoneyRequestDelete} from './DeleteMoneyRequest';
import {getAllReports, getAllTransactionDrafts, getAllTransactions, getAllTransactionViolations} from './index';
import {
    buildMinimalTransactionForFormula,
    getMoneyRequestInformation,
    getReceiptError,
    getReportPreviewReportAction,
    getTransactionWithPreservedLocalReceiptSource,
} from './MoneyRequestBuilder';
import resolveWriteBarrier, {IMMEDIATE} from './resolveWriteBarrier';
import {getSearchOnyxUpdate} from './SearchUpdate';
import signalExpenseAddedGrowl from './signalExpenseAddedGrowl';

type TrackExpenseInformation = {
    createdWorkspaceParams?: CreateWorkspaceParams;
    iouReport?: OnyxTypes.Report;
    chatReport: OnyxTypes.Report;
    transaction: OnyxTypes.Transaction;
    iouAction: OptimisticIOUReportAction;
    createdChatReportActionID?: string;
    createdIOUReportActionID?: string;
    reportPreviewAction?: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>;
    transactionThreadReportID: string;
    createdReportActionIDForThread: string | undefined;
    actionableWhisperReportActionIDParam?: string;
    optimisticReportID: string | undefined;
    optimisticReportActionID: string | undefined;
    onyxData: OnyxData<BuildOnyxDataForTrackExpenseKeys | BuildPolicyDataKeys | typeof ONYXKEYS.SELF_DM_REPORT_ID>;
};

type GetTrackExpenseInformationTransactionParams = {
    comment: string;
    amount: number;
    currency: string;
    created: string;
    merchant: string;
    receipt: OnyxEntry<Receipt>;

    /** Overrides the state carried on `receipt`, see `TrackExpenseTransactionParams.receiptState`. */
    receiptState?: ValueOf<typeof CONST.IOU.RECEIPT_STATE>;
    category?: string;
    tag?: string;
    taxCode?: string;
    taxAmount?: number;
    taxValue?: string;
    billable?: boolean;
    reimbursable?: boolean;
    linkedTrackedExpenseReportAction?: OnyxTypes.ReportAction;
    attendees?: Attendee[];
    distance?: number;
    odometerStart?: number;
    odometerEnd?: number;
    odometerUnit?: Unit;
    gpsCoordinates?: string;
    distanceRequestType?: string;
};

type GetTrackExpenseInformationParticipantParams = {
    payeeEmail?: string;
    payeeAccountID?: number;
    participant: Participant;
};

type GetTrackExpenseInformationParams = {
    parentChatReport: OnyxEntry<OnyxTypes.Report>;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    existingReportPreviewAction?: OnyxEntry<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    moneyRequestReportID?: string;
    action?: IOUAction;
    shouldDeferAutoSubmit?: boolean;
    existingTransaction?: OnyxEntry<OnyxTypes.Transaction>;
    existingTransactionID?: string;
    /** The draft at existingTransactionID, or at CONST.IOU.OPTIMISTIC_TRANSACTION_ID without one, used to build the expense when no existing transaction is given. Remove optional when all callers pass it. Tracked in https://github.com/Expensify/App/issues/108339 */
    existingTransactionDraft?: OnyxEntry<OnyxTypes.Transaction>;
    optimisticTransactionID?: string;
    currentReportActionID?: string;
    existingTransactionThreadReportID?: string;
    existingTransactionThreadCreatedReportActionID?: string;
    existingActionableWhisperReportActionID?: string;
    participantParams: GetTrackExpenseInformationParticipantParams;
    policyParams: BasePolicyParams;
    transactionParams: GetTrackExpenseInformationTransactionParams;
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    activePolicy?: OnyxEntry<OnyxTypes.Policy>;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    isSelfTourViewed: boolean;
    defaultWorkspaceName?: string;
    optimisticChatReportID?: string;
    currentUserLocalCurrency: string | undefined;
    delegateAccountID: number | undefined;
    isDraftChatReport: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
};

type DeleteTrackExpenseParams = {
    chatReportID: string | undefined;
    chatReport: OnyxEntry<OnyxTypes.Report> | undefined;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    transactionThreadReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    transactionID: string | undefined;
    reportAction: OnyxTypes.ReportAction;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatIOUReport: OnyxEntry<OnyxTypes.Report>;
    transactions: OnyxCollection<OnyxTypes.Transaction>;
    violations: OnyxCollection<OnyxTypes.TransactionViolations>;
    isSingleTransactionView: boolean | undefined;
    isChatReportArchived: boolean | undefined;
    isChatIOUReportArchived: boolean;
    isArchivedIOUReport: boolean;
    allTransactionViolationsParam: OnyxCollection<OnyxTypes.TransactionViolations>;
    currentUserAccountID: number;
    currentUserEmail: string;
    policy?: OnyxEntry<OnyxTypes.Policy>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];

    /** Delays the write and its optimistic data until it settles. READs started meanwhile wait for the write. */
    writeBarrier?: WriteReadyBarrier;
};

type BuildOnyxDataForTrackExpenseParams = {
    chat: {report: OnyxInputValue<OnyxTypes.Report>; previewAction: OnyxInputValue<ReportAction>};
    iou: {report: OnyxInputValue<OnyxTypes.Report>; createdAction: OptimisticCreatedReportAction; action: OptimisticIOUReportAction};
    transactionParams: {transaction: OnyxTypes.Transaction; threadReport: OptimisticChatReport | null; threadCreatedReportAction: OptimisticCreatedReportAction | null};
    shouldCreateNewMoneyRequestReport: boolean;
    existingTransactionThreadReportID?: string;
    actionableTrackExpenseWhisper?: OnyxInputValue<OnyxTypes.ReportAction>;
    retryParams?: StartSplitBilActionParams | CreateTrackExpenseParams | RequestMoneyInformation | ReplaceReceiptRetryParams;
    participant?: Participant;
    isASAPSubmitBetaEnabled: boolean;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    currentUserAccountID: number;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    /** Restores the report state in failureData when the final batch item transitions it out of OPEN and fails. */
    previousIOUReportState?: ReportStateAndStatus;
};

/** Builds the Onyx data for track expense */
function buildOnyxDataForTrackExpense({
    chat,
    iou,
    transactionParams,
    shouldCreateNewMoneyRequestReport,
    existingTransactionThreadReportID,
    actionableTrackExpenseWhisper,
    participant,
    isASAPSubmitBetaEnabled,
    quickAction,
    currentUserAccountID,
    currentUserPersonalDetails,
    previousIOUReportState,
}: BuildOnyxDataForTrackExpenseParams): OnyxData<BuildOnyxDataForTrackExpenseKeys> {
    const {report: chatReport, previewAction: reportPreviewAction} = chat;
    const {report: iouReport, createdAction: iouCreatedAction, action: iouAction} = iou;
    const {transaction, threadReport: transactionThreadReport, threadCreatedReportAction: transactionThreadCreatedReportAction} = transactionParams;
    const isScanRequest = isScanRequestTransactionUtils(transaction);
    const isDistanceRequest = isDistanceRequestTransactionUtils(transaction);
    const clearedPendingFields = Object.fromEntries(Object.keys(transaction.pendingFields ?? {}).map((key) => [key, null]));
    const onyxData: OnyxData<BuildOnyxDataForTrackExpenseKeys> = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };

    const isSelfDMReport = isSelfDM(chatReport);
    let newQuickAction: QuickActionName = isSelfDMReport ? CONST.QUICK_ACTIONS.TRACK_MANUAL : CONST.QUICK_ACTIONS.REQUEST_MANUAL;
    if (isScanRequest) {
        newQuickAction = isSelfDMReport ? CONST.QUICK_ACTIONS.TRACK_SCAN : CONST.QUICK_ACTIONS.REQUEST_SCAN;
    } else if (isDistanceRequest) {
        newQuickAction = isSelfDMReport ? CONST.QUICK_ACTIONS.TRACK_DISTANCE : CONST.QUICK_ACTIONS.REQUEST_DISTANCE;
    }
    const existingTransactionThreadReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${existingTransactionThreadReportID}`] ?? null;

    if (chatReport) {
        const currentUserNotificationPreference = chatReport.participants?.[currentUserAccountID]?.notificationPreference;
        const shouldUpdateSelfDMNotificationPreference = isSelfDMReport && isHiddenForCurrentUser(currentUserNotificationPreference);

        onyxData.optimisticData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                value: {
                    ...chatReport,
                    lastMessageText: getReportActionText(iouAction),
                    lastMessageHtml: getReportActionHtml(iouAction),
                    lastReadTime: DateUtils.getDBTime(),
                    // do not update iouReportID if auto submit beta is enabled and it is a scan request
                    iouReportID: isASAPSubmitBetaEnabled && isScanRequest ? null : iouReport?.reportID,
                    lastVisibleActionCreated: shouldCreateNewMoneyRequestReport ? reportPreviewAction?.created : chatReport.lastVisibleActionCreated,
                    ...(shouldUpdateSelfDMNotificationPreference
                        ? {
                              participants: {
                                  ...chatReport.participants,
                                  [currentUserAccountID]: {
                                      ...chatReport.participants?.[currentUserAccountID],
                                      notificationPreference: getDefaultNotificationPreferenceForReport(chatReport),
                                  },
                              },
                          }
                        : {}),
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
                value: {
                    action: newQuickAction,
                    chatReportID: chatReport.reportID,
                    isFirstQuickAction: isEmptyObject(quickAction),
                },
            },
        );

        if (actionableTrackExpenseWhisper && !iouReport) {
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    [actionableTrackExpenseWhisper.reportActionID]: actionableTrackExpenseWhisper,
                },
            });
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
                value: {
                    lastReadTime: actionableTrackExpenseWhisper.created,
                    lastVisibleActionCreated: actionableTrackExpenseWhisper.created,
                    lastMessageText: CONST.ACTIONABLE_TRACK_EXPENSE_WHISPER_MESSAGE,
                },
            });
            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    [actionableTrackExpenseWhisper.reportActionID]: {pendingAction: null, errors: null},
                },
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {[actionableTrackExpenseWhisper.reportActionID]: null},
            });
        }
    }

    if (iouReport) {
        onyxData.optimisticData?.push(
            {
                onyxMethod: shouldCreateNewMoneyRequestReport ? Onyx.METHOD.SET : Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                value: {
                    ...iouReport,
                    lastMessageText: getReportActionText(iouAction),
                    lastMessageHtml: getReportActionHtml(iouAction),
                    pendingFields: shouldCreateNewMoneyRequestReport ? {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD} : {preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                },
            },
            shouldCreateNewMoneyRequestReport
                ? {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                      value: {
                          [iouCreatedAction.reportActionID]: iouCreatedAction as OnyxTypes.ReportAction,
                          [iouAction.reportActionID]: iouAction as OnyxTypes.ReportAction,
                      },
                  }
                : {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                      value: {
                          [iouAction.reportActionID]: iouAction as OnyxTypes.ReportAction,
                      },
                  },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    ...(reportPreviewAction && {[reportPreviewAction.reportActionID]: reportPreviewAction}),
                },
            },
        );
        if (shouldCreateNewMoneyRequestReport) {
            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${iouReport.reportID}`,
                value: {
                    isOptimisticReport: true,
                },
            });
        }
    } else {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [iouAction.reportActionID]: iouAction as OnyxTypes.ReportAction,
            },
        });
    }

    onyxData.optimisticData?.push(
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: getTransactionWithPreservedLocalReceiptSource(transaction, isScanRequest),
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                ...transactionThreadReport,
                pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
                errorFields: {createChat: null},
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReport?.reportID}`,
            value: {
                isOptimisticReport: true,
            },
        },
    );

    if (!isEmptyObject(transactionThreadCreatedReportAction)) {
        onyxData.optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction.reportActionID]: transactionThreadCreatedReportAction,
            },
        });
    }

    if (iouReport) {
        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport?.reportID}`,
                value: {
                    pendingFields: null,
                    errorFields: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport?.reportID}`,
                value: {
                    ...(shouldCreateNewMoneyRequestReport
                        ? {
                              [iouCreatedAction.reportActionID]: {
                                  pendingAction: null,
                                  errors: null,
                              },
                          }
                        : {}),
                    [iouAction.reportActionID]: {
                        pendingAction: null,
                        errors: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
                value: {
                    ...(reportPreviewAction && {[reportPreviewAction.reportActionID]: {pendingAction: null}}),
                },
            },
        );
        if (shouldCreateNewMoneyRequestReport) {
            onyxData.successData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${iouReport.reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            });
        }
    } else {
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [iouAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
                ...(reportPreviewAction && {[reportPreviewAction.reportActionID]: {pendingAction: null}}),
            },
        });
    }

    onyxData.successData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                pendingFields: null,
                errorFields: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${transactionThreadReport?.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                pendingAction: null,
                pendingFields: clearedPendingFields,
                // Keep `routes`: the BE never returns it, so it's the only source `ConfirmedRoute`/the preview can draw the map from (GH #90057).
            },
        },
    );

    if (!isEmptyObject(transactionThreadCreatedReportAction)) {
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        });
    }

    onyxData.failureData?.push({
        onyxMethod: Onyx.METHOD.SET,
        key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
        value: quickAction ?? null,
    });

    // The failure deletes the whisper, so its ID goes with the receipt error. A retry reuses it instead of adding a second whisper.
    const receiptErrorRetryParams: TrackExpenseRetryParams | undefined =
        actionableTrackExpenseWhisper && !iouReport ? {actionableWhisperReportActionID: actionableTrackExpenseWhisper.reportActionID} : undefined;

    if (iouReport) {
        onyxData.failureData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`,
                value: {
                    ...previousIOUReportState,
                    pendingFields: null,
                    errorFields: shouldCreateNewMoneyRequestReport ? {createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')} : {},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`,
                value: shouldCreateNewMoneyRequestReport
                    ? {
                          [iouCreatedAction.reportActionID]: {
                              errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, undefined, CONST.IOU.ACTION_PARAMS.TRACK_EXPENSE),
                          },
                          [iouAction.reportActionID]: {
                              errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                          },
                      }
                    : {
                          [iouAction.reportActionID]: {
                              errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, undefined, CONST.IOU.ACTION_PARAMS.TRACK_EXPENSE),
                          },
                      },
            },
        );
    } else {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [iouAction.reportActionID]: {
                    errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, undefined, CONST.IOU.ACTION_PARAMS.TRACK_EXPENSE, receiptErrorRetryParams),
                },
            },
        });
    }

    onyxData.failureData?.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: {
                lastReadTime: chatReport?.lastReadTime,
                lastMessageText: chatReport?.lastMessageText,
                lastMessageHtml: chatReport?.lastMessageHtml,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReport?.reportID}`,
            value: {
                pendingFields: null,
                errorFields: existingTransactionThreadReport
                    ? null
                    : {
                          createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                      },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                errors: getReceiptError(transaction.receipt, transaction.receipt?.filename, isScanRequest, undefined, CONST.IOU.ACTION_PARAMS.TRACK_EXPENSE, receiptErrorRetryParams),
                pendingFields: clearedPendingFields,
            },
        },
    );

    if (transactionThreadCreatedReportAction?.reportActionID) {
        onyxData.failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReport?.reportID}`,
            value: {
                [transactionThreadCreatedReportAction?.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                },
            },
        });
    }

    const searchUpdate = getSearchOnyxUpdate({
        transaction,
        participant,
        currentUserPersonalDetails,
        transactionThreadReportID: transactionThreadReport?.reportID,
    });

    if (searchUpdate) {
        if (searchUpdate.optimisticData) {
            onyxData.optimisticData?.push(...searchUpdate.optimisticData);
        }
        if (searchUpdate.successData) {
            onyxData.successData?.push(...searchUpdate.successData);
        }
    }
    return onyxData;
}

type GetDeleteTrackExpenseInformationParams = {
    chatReport: OnyxEntry<OnyxTypes.Report>;
    transactionID: string | undefined;
    reportAction: OnyxTypes.ReportAction;
    isChatReportArchived: boolean | undefined;
    currentUserAccountID: number;
    transactionThreadReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    shouldDeleteTransactionFromOnyx?: boolean;
    isMovingTransactionFromTrackExpense?: boolean;
    actionableWhisperReportActionID?: string;
    resolution?: string;
    shouldRemoveIOUTransaction?: boolean;
    transactionThread: OnyxEntry<OnyxTypes.Report>;
};

function getDeleteTrackExpenseInformation({
    chatReport,
    transactionID,
    reportAction,
    isChatReportArchived,
    currentUserAccountID,
    transactionThreadReportActions,
    shouldDeleteTransactionFromOnyx = true,
    isMovingTransactionFromTrackExpense = false,
    actionableWhisperReportActionID = '',
    resolution = '',
    shouldRemoveIOUTransaction = true,
    transactionThread,
}: GetDeleteTrackExpenseInformationParams) {
    // STEP 1: Get all collections we're updating
    const transaction = getAllTransactions()?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
    // TODO: https://github.com/Expensify/App/issues/66512
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const transactionViolations = getAllTransactionViolations()?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`];
    const transactionThreadID = reportAction.childReportID;

    // STEP 2: Decide if we need to:
    // 1. Delete the transactionThread - delete if we're not moving the transaction
    // 2. Update the moneyRequestPreview to show [Deleted expense] - update if the transactionThread exists AND it isn't being deleted and we're not moving the transaction
    const shouldDeleteTransactionThread = !isMovingTransactionFromTrackExpense && !!transactionThreadID;

    const shouldShowDeletedRequestMessage = !isMovingTransactionFromTrackExpense && !!transactionThreadID && !shouldDeleteTransactionThread;

    // STEP 3: Update the IOU reportAction.
    const updatedReportAction: Record<string, NullishDeep<OnyxTypes.ReportAction>> = {
        [reportAction.reportActionID]: {
            pendingAction: shouldShowDeletedRequestMessage ? CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE : CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            previousMessage: reportAction.message,
            message: [
                {
                    type: 'COMMENT',
                    html: '',
                    text: '',
                    isEdited: true,
                    isDeletedParentAction: shouldShowDeletedRequestMessage,
                },
            ],
            originalMessage: {
                IOUTransactionID: shouldRemoveIOUTransaction ? null : transactionID,
            },
            errors: undefined,
        },
        ...(actionableWhisperReportActionID && {[actionableWhisperReportActionID]: {originalMessage: {resolution}}}),
    };
    let canUserPerformWriteAction = true;
    if (chatReport) {
        canUserPerformWriteAction = !!canUserPerformWriteActionReportUtils(chatReport, isChatReportArchived);
    }
    const lastVisibleAction = getLastVisibleAction(chatReport?.reportID, canUserPerformWriteAction, updatedReportAction, undefined, undefined, currentUserAccountID);
    const {lastMessageText = '', lastMessageHtml = ''} = getLastVisibleMessage(
        chatReport?.reportID,
        canUserPerformWriteAction,
        updatedReportAction,
        undefined,
        undefined,
        currentUserAccountID,
    );

    // STEP 4: Build Onyx data
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];

    if (shouldDeleteTransactionFromOnyx && shouldRemoveIOUTransaction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: null,
        });
    }
    if (!shouldRemoveIOUTransaction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
        });
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
        value: null,
    });

    const cleanUpTransactionThreadReportOnyxData = getCleanUpTransactionThreadReportOnyxData({
        transactionThreadID,
        shouldDeleteTransactionThread,
        transactionThread,
        currentUserAccountID,
        // isArchivedIOUReport is only read when reportAction is passed, and this call updates the transaction thread without one.
        isArchivedIOUReport: false,
        transactionThreadReportActionsParam: transactionThreadReportActions,
    });
    optimisticData.push(...cleanUpTransactionThreadReportOnyxData.optimisticData);

    optimisticData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: updatedReportAction,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: {
                lastMessageText,
                lastVisibleActionCreated: lastVisibleAction?.created,
                lastMessageHtml: !lastMessageHtml ? lastMessageText : lastMessageHtml,
            },
        },
    );

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        },
    ];

    // Ensure that any remaining data is removed upon successful completion, even if the server sends a report removal response.
    // This is done to prevent the removal update from lingering in the applyHTTPSOnyxUpdates function.
    successData.push(...cleanUpTransactionThreadReportOnyxData.successData);

    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];

    if (shouldDeleteTransactionFromOnyx && shouldRemoveIOUTransaction) {
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: transaction ? {...transaction, pendingAction: null, pendingFields: null} : null,
        });
    }
    if (!shouldRemoveIOUTransaction) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {
                pendingAction: null,
            },
        });
    }

    failureData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
        value: transactionViolations ?? null,
    });

    failureData.push(...cleanUpTransactionThreadReportOnyxData.failureData);

    if (actionableWhisperReportActionID) {
        const actionableWhisperReportAction = getReportAction(chatReport?.reportID, actionableWhisperReportActionID);
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [actionableWhisperReportActionID]: {
                    originalMessage: {
                        resolution: isActionableTrackExpense(actionableWhisperReportAction) ? (getOriginalMessage(actionableWhisperReportAction)?.resolution ?? null) : null,
                    },
                },
            },
        });
    }
    failureData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReport?.reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    ...reportAction,
                    pendingAction: null,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericDeleteFailureMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport?.reportID}`,
            value: chatReport ?? null,
        },
    );

    const parameters: DeleteMoneyRequestParams = {
        transactionID,
        reportActionID: reportAction.reportActionID,
    };

    return {parameters, optimisticData, successData, failureData, shouldDeleteTransactionThread, chatReport};
}

/**
 * Whether the server may not know this self-DM. It stays optimistic until a tracked expense is answered, because other requests don't tell which report the server used.
 * A user only has one, so a second one on the device means that either can be a leftover.
 */
function isUnconfirmedSelfDM(report: OnyxInputValue<OnyxTypes.Report>, currentUserAccountID: number): boolean {
    if (!report || !isSelfDM(report) || isThread(report)) {
        return false;
    }
    if (getReportMetadata(report.reportID)?.isOptimisticReport) {
        return true;
    }
    return Object.values(getAllReports() ?? {}).some(
        (otherReport) => otherReport?.reportID !== report.reportID && isSelfDM(otherReport) && !isThread(otherReport) && otherReport?.ownerAccountID === currentUserAccountID,
    );
}

/**
 * Gathers all the data needed to make an expense. It attempts to find existing reports, iouReports, and receipts. If it doesn't find them, then
 * it creates optimistic versions of them and uses those instead
 */
function getTrackExpenseInformation(params: GetTrackExpenseInformationParams): TrackExpenseInformation {
    const {
        parentChatReport,
        existingIOUReport,
        existingReportPreviewAction,
        moneyRequestReportID = '',
        action,
        shouldDeferAutoSubmit,
        existingTransaction,
        existingTransactionID,
        // Callers that don't pass the draft yet still read it from the deprecated Onyx.connect subscription, tracked in https://github.com/Expensify/App/issues/108339
        existingTransactionDraft = getAllTransactionDrafts()[`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${existingTransactionID ?? CONST.IOU.OPTIMISTIC_TRANSACTION_ID}`],
        optimisticTransactionID: providedOptimisticTransactionID,
        currentReportActionID,
        existingTransactionThreadReportID,
        existingTransactionThreadCreatedReportActionID,
        existingActionableWhisperReportActionID,
        participantParams,
        policyParams,
        transactionParams,
        retryParams,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        currentUserPersonalDetails,
        introSelected,
        activePolicy,
        conciergeChat,
        quickAction,
        isSelfTourViewed,
        defaultWorkspaceName,
        optimisticChatReportID,
        delegateAccountID,
        isDraftChatReport,
        currentUserLocalCurrency,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
    } = params;
    const {payeeAccountID = currentUserAccountIDParam, payeeEmail = currentUserEmailParam, participant} = participantParams;
    const {policy} = policyParams;
    const {
        comment,
        amount,
        currency,
        created,
        distance,
        merchant,
        receipt,
        receiptState,
        category,
        tag,
        taxCode,
        taxAmount,
        taxValue,
        billable,
        reimbursable,
        linkedTrackedExpenseReportAction,
        attendees,
        odometerStart,
        odometerEnd,
        odometerUnit,
        gpsCoordinates,
    } = transactionParams;

    const onyxData: OnyxData<BuildOnyxDataForTrackExpenseKeys | BuildPolicyDataKeys | typeof ONYXKEYS.SELF_DM_REPORT_ID> = {
        optimisticData: [],
        successData: [],
        failureData: [],
    };

    const isPolicyExpenseChat = participant.isPolicyExpenseChat;

    // STEP 1: Get existing chat report
    let chatReport = !isEmptyObject(parentChatReport) && parentChatReport?.reportID ? parentChatReport : null;

    // If no chat report is passed, defaults to the self-DM report
    if (!chatReport) {
        chatReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${findSelfDMReportID()}`] ?? null;
    }

    // If we are still missing the chat report then optimistically create the self-DM report and use it
    let optimisticReportID: string | undefined;
    let optimisticReportActionID: string | undefined;
    if (!chatReport) {
        const currentTime = DateUtils.getDBTime();
        const selfDMReport = buildOptimisticSelfDMReport(currentTime, optimisticChatReportID);
        const selfDMCreatedReportAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserEmailParam, created: currentTime});
        optimisticReportID = selfDMReport.reportID;
        optimisticReportActionID = selfDMCreatedReportAction.reportActionID;
        chatReport = selfDMReport;

        onyxData.optimisticData?.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                value: {
                    ...selfDMReport,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SELF_DM_REPORT_ID,
                value: selfDMReport.reportID,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReportID}`,
                value: {
                    [optimisticReportActionID]: selfDMCreatedReportAction,
                },
            },
        );
        onyxData.successData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
                value: {isOptimisticReport: false},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReportID}`,
                value: {
                    [optimisticReportActionID]: {
                        pendingAction: null,
                    },
                },
            },
        );
        onyxData.failureData?.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticReportID}`,
                value: null,
            },
        );
    } else if (isUnconfirmedSelfDM(chatReport, currentUserAccountIDParam)) {
        // The server answers an optimistic ID with the real self-DM, and returns a 404 for an unknown chatReportID
        const createdAction = Object.values(getAllReportActions(chatReport.reportID)).find((reportAction) => isCreatedAction(reportAction));
        optimisticReportID = chatReport.reportID;
        optimisticReportActionID = createdAction?.reportActionID ?? NumberUtils.rand64();
        onyxData.successData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${optimisticReportID}`,
            value: {isOptimisticReport: false},
        });
    }

    let createdWorkspaceParams: CreateWorkspaceParams | undefined;

    if (isDraftChatReport) {
        const workspaceData = buildPolicyData({
            policyOwner: undefined,
            makeMeAdmin: policy?.makeMeAdmin,
            policyName: policy?.name ?? defaultWorkspaceName ?? '',
            policyID: policy?.id,
            expenseReportId: chatReport?.reportID,
            engagementChoice: CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE,
            currency: currentUserLocalCurrency,
            currentUserAccountIDParam,
            currentUserEmailParam,
            introSelected,
            activePolicy,
            conciergeChat,
            // This workspace is created by AddTrackedExpenseToPolicy, which does not apply CreatePolicy's
            // paid-workspace check, so the #admins room keeps starting out pinned here.
            hasOwnedPaidPolicy: undefined,
            isSelfTourViewed,
            delegateAccountID,
        });
        createdWorkspaceParams = workspaceData.params;
        onyxData.optimisticData?.push(...(workspaceData.optimisticData ?? []));
        onyxData.successData?.push(...(workspaceData.successData ?? []));
        onyxData.failureData?.push(...(workspaceData.failureData ?? []));
    }

    // STEP 2: If not in the self-DM flow, we need to use the expense report.
    // For this, first use the chatReport.iouReportID property. Build a new optimistic expense report if needed.
    const shouldUseMoneyReport = !!isPolicyExpenseChat && chatReport.chatType !== CONST.REPORT.CHAT_TYPE.SELF_DM;

    let iouReport: OnyxInputValue<OnyxTypes.Report> = null;
    let shouldCreateNewMoneyRequestReport = false;
    let previousIOUReportState: ReportStateAndStatus | undefined;

    // Generate IDs upfront so we can pass them to buildOptimisticExpenseReport for formula computation
    const optimisticTransactionID = existingTransactionID ?? providedOptimisticTransactionID ?? NumberUtils.rand64();
    const optimisticExpenseReportID = generateReportID();

    if (shouldUseMoneyReport) {
        if (existingIOUReport) {
            iouReport = existingIOUReport;
        } else if (moneyRequestReportID) {
            iouReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${moneyRequestReportID}`] ?? null;
        } else {
            iouReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReport.iouReportID}`] ?? null;
        }
        const isScanRequest = isScanRequestTransactionUtils(existingTransaction);
        shouldCreateNewMoneyRequestReport = shouldCreateNewMoneyRequestReportReportUtils(
            iouReport,
            chatReport,
            isScanRequest,
            isASAPSubmitBetaEnabled,
            rules,
            action,
            !!moneyRequestReportID,
        );
        if (!iouReport || shouldCreateNewMoneyRequestReport) {
            const reportTransactions = buildMinimalTransactionForFormula(optimisticTransactionID, optimisticExpenseReportID, created, amount, currency, merchant);

            iouReport = buildOptimisticExpenseReport({
                chatReportID: chatReport.reportID,
                policyID: chatReport.policyID,
                payeeAccountID,
                total: amount,
                currency,
                nonReimbursableTotal: amount,
                isASAPSubmitBetaEnabled,
                optimisticIOUReportID: optimisticExpenseReportID,
                reportTransactions,
                getCurrencyDecimals,
                rules,
                personalDetailsByLogins,
                shouldDeferAutoSubmit,
            });
        } else {
            iouReport = {...iouReport};
            // Because of the Expense reports are stored as negative values, we subtract the total from the amount
            if (iouReport?.currency === currency) {
                if (!Number.isNaN(iouReport.total) && iouReport.total !== undefined && typeof iouReport.nonReimbursableTotal === 'number') {
                    iouReport.total -= amount;
                    iouReport.nonReimbursableTotal -= amount;
                }

                if (typeof iouReport.unheldTotal === 'number' && typeof iouReport.unheldNonReimbursableTotal === 'number') {
                    iouReport.unheldTotal -= amount;
                    iouReport.unheldNonReimbursableTotal -= amount;
                }
            }
            const finalizedBatchReportState = getFinalizedDeferredBatchReportState({
                iouReport,
                hasExistingIOUReport: !!existingIOUReport,
                shouldDeferAutoSubmit,
                policy,
                isASAPSubmitBetaEnabled,
            });
            if (finalizedBatchReportState) {
                iouReport.stateNum = finalizedBatchReportState.nextState.stateNum;
                iouReport.statusNum = finalizedBatchReportState.nextState.statusNum;
                previousIOUReportState = finalizedBatchReportState.previousState;
            }
        }
    }

    // If shouldUseMoneyReport is true, the iouReport was defined.
    // But we'll use the `shouldUseMoneyReport && iouReport` check further instead of `shouldUseMoneyReport` to avoid TS errors.

    // STEP 3: Build optimistic receipt and transaction
    const existingTransactionData = existingTransaction ?? existingTransactionDraft;
    const isDistanceRequest = existingTransactionData && isDistanceRequestTransactionUtils(existingTransactionData);
    const isManualDistanceRequest = existingTransactionData && isManualDistanceRequestTransactionUtils(existingTransactionData);
    const isOdometerDistanceRequest = existingTransactionData && isOdometerDistanceRequestTransactionUtils(existingTransactionData);
    const isGPSDistanceRequest = existingTransactionData && isGPSDistanceRequestTransactionUtils(existingTransactionData);
    let optimisticTransaction = buildOptimisticTransaction({
        existingTransactionID: optimisticTransactionID,
        existingTransaction: existingTransactionData,
        policy,
        transactionParams: {
            amount: -amount,
            currency,
            reportID: shouldUseMoneyReport && iouReport ? iouReport.reportID : CONST.REPORT.UNREPORTED_REPORT_ID,
            comment,
            distance,
            created,
            merchant,
            receipt,
            receiptState,
            category,
            tag,
            taxCode,
            taxAmount: taxAmount ? -taxAmount : undefined,
            taxValue,
            billable,
            // Odometer distance is computed locally, so there is no route for the server to fetch.
            pendingFields: isDistanceRequest && !isManualDistanceRequest && !isOdometerDistanceRequest ? {waypoints: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD} : undefined,
            reimbursable,
            filename: existingTransactionData?.receipt?.filename,
            attendees,
            odometerStart: isOdometerDistanceRequest ? odometerStart : undefined,
            odometerEnd: isOdometerDistanceRequest ? odometerEnd : undefined,
            odometerUnit: isOdometerDistanceRequest ? odometerUnit : undefined,
            gpsCoordinates: isGPSDistanceRequest ? gpsCoordinates : undefined,
        },
    });
    if (iouReport) {
        iouReport.transactionCount = (iouReport.transactionCount ?? 0) + 1;
    }

    // If there is an existing transaction (which is the case for distance requests), then the data from the existing transaction
    // needs to be manually merged into the optimistic transaction. This is because buildOnyxDataForMoneyRequest() uses `Onyx.set()` for the transaction
    // data. This is a big can of worms to change it to `Onyx.merge()` as explored in https://expensify.slack.com/archives/C05DWUDHVK7/p1692139468252109.
    // I want to clean this up at some point, but it's possible this will live in the code for a while so I've created https://github.com/Expensify/App/issues/25417
    // to remind me to do this.
    if (isDistanceRequest) {
        optimisticTransaction = fastMerge(existingTransactionData, optimisticTransaction, false);
    }

    // STEP 4: Build optimistic reportActions. We need:
    // 1. CREATED action for the iouReport (if tracking in the Expense chat)
    // 2. IOU action for the iouReport (if tracking in the Expense chat), otherwise – for chatReport
    // 3. The transaction thread, which requires the iouAction, and CREATED action for the transaction thread
    // 4. REPORT_PREVIEW action for the chatReport (if tracking in the Expense chat)
    const [, optimisticCreatedActionForIOUReport, iouAction, optimisticTransactionThread, newCreatedActionForTransactionThread] = buildOptimisticMoneyRequestEntities({
        getCurrencyDecimals,
        iouReport: shouldUseMoneyReport && iouReport ? iouReport : chatReport,
        type: CONST.IOU.REPORT_ACTION_TYPE.TRACK,
        amount,
        currency,
        comment,
        payeeEmail,
        participants: [participant],
        transactionID: optimisticTransaction.transactionID,
        isPersonalTrackingExpense: !shouldUseMoneyReport,
        existingTransactionThreadReportID: existingTransactionThreadReportID ?? linkedTrackedExpenseReportAction?.childReportID,
        linkedTrackedExpenseReportAction,
        reportActionID: currentReportActionID,
        currentUserAccountID: currentUserAccountIDParam,
        delegateAccountIDParam: delegateAccountID,
    });

    const optimisticCreatedActionForTransactionThread =
        existingTransactionThreadReportID && existingTransactionThreadCreatedReportActionID
            ? buildOptimisticCreatedReportAction({emailCreatingAction: payeeEmail, optimisticReportActionID: existingTransactionThreadCreatedReportActionID})
            : newCreatedActionForTransactionThread;

    let reportPreviewAction: OnyxInputValue<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>> = null;
    if (shouldUseMoneyReport && iouReport) {
        reportPreviewAction = shouldCreateNewMoneyRequestReport ? null : (getReportPreviewReportAction(chatReport.reportID, iouReport.reportID) ?? existingReportPreviewAction ?? null);

        if (reportPreviewAction) {
            reportPreviewAction = updateReportPreview(iouReport, reportPreviewAction, getCurrencyDecimals, false, comment, optimisticTransaction);
        } else {
            // Reuse the report preview action ID when a later batch item runs before Onyx caches the first preview.
            const previewActionID = shouldCreateNewMoneyRequestReport ? undefined : existingIOUReport?.parentReportActionID;
            reportPreviewAction = buildOptimisticReportPreview(chatReport, iouReport, getCurrencyDecimals, delegateAccountID, comment, optimisticTransaction, undefined, previewActionID);
            // Generated ReportPreview action is a parent report action of the iou report.
            // We are setting the iou report's parentReportActionID to display subtitle correctly in IOU page when offline.
            iouReport.parentReportActionID = reportPreviewAction.reportActionID;
        }
    }

    let actionableTrackExpenseWhisper: OnyxInputValue<OnyxTypes.ReportAction> = null;
    if (!isPolicyExpenseChat) {
        actionableTrackExpenseWhisper = buildOptimisticActionableTrackExpenseWhisper(iouAction, optimisticTransaction.transactionID, existingActionableWhisperReportActionID);
    }

    // STEP 5: Build Onyx Data
    const trackExpenseOnyxData = buildOnyxDataForTrackExpense({
        participant,
        chat: {report: chatReport, previewAction: reportPreviewAction},
        iou: {report: iouReport, action: iouAction, createdAction: optimisticCreatedActionForIOUReport},
        transactionParams: {
            transaction: optimisticTransaction,
            threadCreatedReportAction: optimisticCreatedActionForTransactionThread,
            threadReport: optimisticTransactionThread ?? {},
        },
        shouldCreateNewMoneyRequestReport,
        existingTransactionThreadReportID,
        actionableTrackExpenseWhisper,
        retryParams,
        isASAPSubmitBetaEnabled,
        quickAction,
        currentUserAccountID: currentUserAccountIDParam,
        currentUserPersonalDetails,
        previousIOUReportState,
    });

    onyxData.optimisticData?.push(...(trackExpenseOnyxData.optimisticData ?? []));
    onyxData.successData?.push(...(trackExpenseOnyxData.successData ?? []));
    onyxData.failureData?.push(...(trackExpenseOnyxData.failureData ?? []));

    return {
        createdWorkspaceParams,
        chatReport,
        iouReport: iouReport ?? undefined,
        transaction: optimisticTransaction,
        iouAction,
        createdIOUReportActionID: shouldCreateNewMoneyRequestReport ? optimisticCreatedActionForIOUReport.reportActionID : undefined,
        reportPreviewAction: reportPreviewAction ?? undefined,
        transactionThreadReportID: optimisticTransactionThread.reportID,
        createdReportActionIDForThread: optimisticCreatedActionForTransactionThread?.reportActionID,
        actionableWhisperReportActionIDParam: actionableTrackExpenseWhisper?.reportActionID,
        optimisticReportID,
        optimisticReportActionID,
        onyxData,
    };
}

const getConvertTrackedExpenseInformation = (
    transactionID: string | undefined,
    actionableWhisperReportActionID: string | undefined,
    moneyRequestReportID: string | undefined,
    linkedTrackedExpenseReportAction: OnyxTypes.ReportAction,
    linkedTrackedExpenseReportID: string,
    transactionThreadReportID: string | undefined,
    resolution: IOUAction,
    isLinkedTrackedExpenseReportArchived: boolean | undefined,
    currentUserAccountID: number,
) => {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>
    > = [];

    // Delete the transaction from the track expense report
    const {
        optimisticData: deleteOptimisticData,
        successData: deleteSuccessData,
        failureData: deleteFailureData,
    } = getDeleteTrackExpenseInformation({
        chatReport: getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${linkedTrackedExpenseReportID}`],
        transactionID,
        reportAction: linkedTrackedExpenseReportAction,
        isChatReportArchived: isLinkedTrackedExpenseReportArchived,
        currentUserAccountID,
        // isMovingTransactionFromTrackExpense is true, so the transaction thread is never deleted and these report actions are unused here.
        transactionThreadReportActions: undefined,
        transactionThread: undefined,
        shouldDeleteTransactionFromOnyx: false,
        isMovingTransactionFromTrackExpense: true,
        actionableWhisperReportActionID,
        resolution,
        shouldRemoveIOUTransaction: true,
    });

    optimisticData?.push(...deleteOptimisticData);
    successData?.push(...deleteSuccessData);
    failureData?.push(...deleteFailureData);

    // Build modified expense report action with the transaction changes
    const modifiedExpenseReportAction = buildOptimisticMovedTransactionAction(transactionThreadReportID, linkedTrackedExpenseReportID ?? CONST.REPORT.UNREPORTED_REPORT_ID);

    optimisticData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
        value: {
            [modifiedExpenseReportAction.reportActionID]: modifiedExpenseReportAction,
        },
    });
    successData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
        value: {
            [modifiedExpenseReportAction.reportActionID]: {pendingAction: null},
        },
    });
    failureData?.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
        value: {
            [modifiedExpenseReportAction.reportActionID]: {
                ...modifiedExpenseReportAction,
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericEditFailureMessage'),
            },
        },
    });

    return {optimisticData, successData, failureData, modifiedExpenseReportActionID: modifiedExpenseReportAction.reportActionID};
};

type GetConvertTrackedExpenseWorkspaceFailureDataParams = {
    iouReportID: string;
    iouCreatedReportActionID: string | undefined;
    iouReportActionID: string;
    chatReportID: string;
    chatPreviewReportActionID: string;
    transactionID: string;
    linkedTrackedExpenseReportID: string;
    linkedTrackedExpenseReportActionID: string;
    transactionThreadReportID: string | undefined;
    modifiedExpenseReportActionID: string;
};

function getConvertTrackedExpenseWorkspaceFailureData({
    iouReportID,
    iouCreatedReportActionID,
    iouReportActionID,
    chatReportID,
    chatPreviewReportActionID,
    transactionID,
    linkedTrackedExpenseReportID,
    linkedTrackedExpenseReportActionID,
    transactionThreadReportID,
    modifiedExpenseReportActionID,
}: GetConvertTrackedExpenseWorkspaceFailureDataParams): Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> {
    const additionalFailureData: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
    const previousIOUReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`];
    const shouldClearOptimisticIOUReport = !previousIOUReport || previousIOUReport.pendingFields?.createChat === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;

    if (shouldClearOptimisticIOUReport) {
        additionalFailureData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${iouReportID}`,
                value: null,
            },
        );
    } else {
        additionalFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`,
            value: previousIOUReport,
        });
    }

    const previousReportPreviewAction = getAllReportActions(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`)?.[chatPreviewReportActionID];
    additionalFailureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${chatReportID}`,
        value: {
            [chatPreviewReportActionID]: previousReportPreviewAction ?? null,
        },
    });

    const previousIOUReportActions = getAllReportActions(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`);
    const previousIOUAction = previousIOUReportActions?.[iouReportActionID];
    additionalFailureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`,
        value: {
            [iouReportActionID]: previousIOUAction ?? null,
            ...(iouCreatedReportActionID ? {[iouCreatedReportActionID]: previousIOUReportActions?.[iouCreatedReportActionID] ?? null} : {}),
        },
    });

    additionalFailureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
        value: {
            pendingAction: null,
            reportID: linkedTrackedExpenseReportID,
            status: CONST.TRANSACTION.STATUS.POSTED,
        },
    });

    if (transactionThreadReportID) {
        additionalFailureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {
                [modifiedExpenseReportActionID]: null,
            },
        });
    }

    additionalFailureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${linkedTrackedExpenseReportID}`,
        value: {
            [linkedTrackedExpenseReportActionID]: {
                errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage'),
                pendingAction: null,
            },
        },
    });

    return additionalFailureData;
}

type ConvertTrackedWorkspaceParams = {
    category: string | undefined;
    tag: string | undefined;
    taxCode: string;
    taxAmount: number;
    billable: boolean | undefined;
    policyID: string;
    receipt: Receipt | undefined;
    waypoints?: string;
    customUnitID?: string;
    customUnitRateID?: string;
    reimbursable?: boolean;
};

type ConvertTrackedExpenseToRequestParams = {
    payerParams: {
        accountID: number;
        email: string;
    };
    transactionParams: {
        transactionID: string;
        actionableWhisperReportActionID: string | undefined;
        linkedTrackedExpenseReportAction: OnyxTypes.ReportAction;
        linkedTrackedExpenseReportID: string;
        amount: number;
        currency: string;
        comment: string;
        merchant: string;
        created: string;
        attendees?: Attendee[];
        transactionThreadReportID?: string;
        distance?: number;
        isLinkedTrackedExpenseReportArchived: boolean | undefined;
        waypoints?: string;
        customUnitRateID?: string;
        isDistance?: boolean;
    };
    chatParams: {
        reportID: string;
        createdReportActionID: string | undefined;
        reportPreviewReportActionID: string;
    };
    iouParams: {
        reportID: string;
        createdReportActionID: string | undefined;
        reportActionID: string;
    };
    onyxData: OnyxData<BuildOnyxDataForMoneyRequestKeys>;
    workspaceParams?: ConvertTrackedWorkspaceParams;
    currentUserAccountID: number;
    shouldDeferAutoSubmit?: boolean;
};

/** A request built ahead of sending it, so an expense can be planned before anything is written. */
type MoneyRequestWrite<TCommand extends WriteCommand, TKey extends OnyxKey = BuildOnyxDataForMoneyRequestKeys> = {
    command: TCommand;
    parameters: ApiRequestCommandParameters[TCommand];
    onyxData: OnyxData<TKey>;
};

/** A tracked expense moved to a workspace sends AddTrackedExpenseToPolicy, and one moved to a person sends ConvertTrackedExpenseToRequest. */
type ConvertTrackedExpenseToRequestWrite =
    | MoneyRequestWrite<typeof WRITE_COMMANDS.ADD_TRACKED_EXPENSE_TO_POLICY>
    | MoneyRequestWrite<typeof WRITE_COMMANDS.CONVERT_TRACKED_EXPENSE_TO_REQUEST>;

/** An expense for another person that planRequestMoney built and commitRequestMoney writes. */
type RequestMoneyPlan = {
    iouReport: OnyxTypes.Report;
    reportPreviewAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>;
    transactionID: string;
    write: MoneyRequestWrite<typeof WRITE_COMMANDS.REQUEST_MONEY> | ConvertTrackedExpenseToRequestWrite;

    /** Set when the expense lands in a chat, whose report list is told about the new preview once the write starts. */
    newActionNotification: {reportID: string; reportAction: OnyxTypes.ReportAction; isFromCurrentUser: boolean} | undefined;
    isRetry: boolean;
    shouldPlaySound: boolean;
    shouldSignalExpenseAdded: boolean;
};

/** Moving a tracked expense into a workspace sends CategorizeTrackedExpense, and sharing it with an accountant sends ShareTrackedExpense. */
type TrackedExpenseMoveWrite =
    | MoneyRequestWrite<typeof WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE, TrackedExpenseOnyxKeys>
    | MoneyRequestWrite<typeof WRITE_COMMANDS.SHARE_TRACKED_EXPENSE, TrackedExpenseOnyxKeys>;

/** Tracking a new expense sends TrackExpense, and moving a tracked one out of the self DM sends one of the move commands above. */
type TrackExpenseWrite = MoneyRequestWrite<typeof WRITE_COMMANDS.TRACK_EXPENSE, TrackedExpenseOnyxKeys> | TrackedExpenseMoveWrite;

/** A tracked expense that planTrackExpense built and commitTrackExpense writes. */
type TrackExpensePlan = {
    /** Undefined when the expense stays in the self-DM, which has no expense report. */
    iouReport: OnyxTypes.Report | undefined;
    reportPreviewAction: OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> | undefined;
    transactionID: string;
    write: TrackExpenseWrite;

    /** The chat whose report list is told about the expense: once the write starts for TrackExpense, and last of all for CategorizeTrackedExpense and ShareTrackedExpense. */
    newActionNotification: {reportID: string | undefined; isFromCurrentUser: boolean};

    /** Set when categorizing turns a draft workspace into a real one, which is recorded as a workspace creation once the request is sent. */
    workspaceCreatedEvent: {event: GoogleTagManagerEvent; accountID: number; email: string} | undefined;
    isRetry: boolean;
    shouldPlaySound: boolean;
    shouldSignalExpenseAdded: boolean;
};

/**
 * Returns `true` when `customUnit.quantity` (in `distanceUnit`) diverges from
 * `customUnit.routeDistanceMeters` — i.e. the user typed a manual value on the "Manual" tab
 * after a map route had already populated the distance.
 *
 * Returns `false` for map-routed / GPS-tracked expenses (quantity matches the route) and any
 * case missing the data needed for a confident compare — those flows must keep `waypoints` so
 * BE can preserve / regenerate the map receipt.
 */
function hasManualDistanceOverride(transaction: OnyxEntry<OnyxTypes.Transaction>): boolean {
    const quantity = transaction?.comment?.customUnit?.quantity;
    const distanceUnit = transaction?.comment?.customUnit?.distanceUnit;
    const routeDistanceMeters = transaction?.comment?.customUnit?.routeDistanceMeters;
    if (typeof quantity !== 'number' || !distanceUnit || typeof routeDistanceMeters !== 'number' || routeDistanceMeters <= 0) {
        return false;
    }
    // Compare in display units — `quantity` is stored at 2dp, so a meters round-trip would
    // exceed any sub-meter tolerance from rounding alone (~5m km / ~8m mi).
    const routeQuantity = DistanceRequestUtils.convertDistanceUnit(routeDistanceMeters, distanceUnit);
    return Math.abs(quantity - routeQuantity) > 0.01;
}

function buildConvertTrackedExpenseToRequestWrite(convertTrackedExpenseParams: ConvertTrackedExpenseToRequestParams): ConvertTrackedExpenseToRequestWrite {
    const {payerParams, transactionParams, chatParams, iouParams, onyxData, workspaceParams, currentUserAccountID, shouldDeferAutoSubmit} = convertTrackedExpenseParams;
    const {accountID: payerAccountID, email: payerEmail} = payerParams;
    const {
        transactionID,
        actionableWhisperReportActionID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        amount,
        distance,
        currency,
        comment,
        merchant,
        created,
        attendees,
        transactionThreadReportID,
        isLinkedTrackedExpenseReportArchived,
        waypoints,
        customUnitRateID,
        isDistance,
    } = transactionParams;
    const optimisticData: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
    const successData: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];
    const failureData: Array<OnyxUpdate<BuildOnyxDataForMoneyRequestKeys>> = [];

    optimisticData?.push(...(onyxData.optimisticData ?? []));
    successData?.push(...(onyxData.successData ?? []));
    failureData?.push(...(onyxData.failureData ?? []));

    const convertTrackedExpenseInformation = getConvertTrackedExpenseInformation(
        transactionID,
        actionableWhisperReportActionID,
        iouParams.reportID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        transactionThreadReportID,
        CONST.IOU.ACTION.SUBMIT,
        isLinkedTrackedExpenseReportArchived,
        currentUserAccountID,
    );
    optimisticData?.push(...(convertTrackedExpenseInformation.optimisticData ?? []));
    successData?.push(...(convertTrackedExpenseInformation.successData ?? []));
    failureData?.push(...(convertTrackedExpenseInformation.failureData ?? []));

    if (transactionThreadReportID) {
        const transactionThreadReport = getReportOrDraftReport({reportID: transactionThreadReportID, reportDraft: {}});

        optimisticData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
            value: {
                parentReportActionID: iouParams.reportActionID,
                parentReportID: iouParams.reportID,
                chatReportID: iouParams.reportID,
                policyID: workspaceParams?.policyID,
            },
        });

        failureData?.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
            value: {
                parentReportActionID: transactionThreadReport?.parentReportActionID,
                parentReportID: transactionThreadReport?.parentReportID,
                chatReportID: transactionThreadReport?.chatReportID,
                policyID: transactionThreadReport?.policyID ?? null,
            },
        });
    }

    // Drop `waypoints` only when the transaction's stored distance diverges from the route's
    // computed distance, so BE doesn't recompute and overwrite the manual override. GPS-tracked
    // / map-routed expenses match the route — they must keep waypoints so BE can regenerate the
    // map receipt.
    const sourceTransaction = getAllTransactions()?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
    const hasManualDistanceOverrideForRequest = hasManualDistanceOverride(sourceTransaction);

    if (workspaceParams) {
        const additionalFailureData = getConvertTrackedExpenseWorkspaceFailureData({
            iouReportID: iouParams.reportID,
            iouCreatedReportActionID: iouParams.createdReportActionID,
            iouReportActionID: iouParams.reportActionID,
            chatReportID: chatParams.reportID,
            chatPreviewReportActionID: chatParams.reportPreviewReportActionID,
            transactionID,
            linkedTrackedExpenseReportID,
            linkedTrackedExpenseReportActionID: linkedTrackedExpenseReportAction.reportActionID,
            transactionThreadReportID,
            modifiedExpenseReportActionID: convertTrackedExpenseInformation.modifiedExpenseReportActionID,
        });

        // Removing the ghost IOU report on API failure which can cause unexpected errors.
        failureData?.push(...additionalFailureData);

        const workspaceParamsForAPI = hasManualDistanceOverrideForRequest ? {...workspaceParams, waypoints: undefined} : workspaceParams;
        const params = {
            amount,
            distance,
            currency,
            comment,
            created,
            merchant,
            attendees: attendees ? JSON.stringify(attendees) : undefined,
            reimbursable: true,
            transactionID,
            actionableWhisperReportActionID,
            moneyRequestReportID: iouParams.reportID,
            moneyRequestCreatedReportActionID: iouParams.createdReportActionID,
            moneyRequestPreviewReportActionID: iouParams.reportActionID,
            modifiedExpenseReportActionID: convertTrackedExpenseInformation.modifiedExpenseReportActionID,
            reportPreviewReportActionID: chatParams.reportPreviewReportActionID,
            shouldDeferAutoSubmit,
            ...workspaceParamsForAPI,
        };

        return {command: WRITE_COMMANDS.ADD_TRACKED_EXPENSE_TO_POLICY, parameters: params, onyxData: {optimisticData, successData, failureData}};
    }

    const parameters = {
        attendees,
        amount,
        distance,
        currency,
        comment,
        created,
        merchant,
        payerAccountID,
        payerEmail,
        chatReportID: chatParams.reportID,
        transactionID,
        actionableWhisperReportActionID,
        createdChatReportActionID: chatParams.createdReportActionID,
        moneyRequestReportID: iouParams.reportID,
        moneyRequestCreatedReportActionID: iouParams.createdReportActionID,
        moneyRequestPreviewReportActionID: iouParams.reportActionID,
        transactionThreadReportID,
        modifiedExpenseReportActionID: convertTrackedExpenseInformation.modifiedExpenseReportActionID,
        reportPreviewReportActionID: chatParams.reportPreviewReportActionID,
        isDistance,
        customUnitRateID,
        waypoints: hasManualDistanceOverrideForRequest ? undefined : waypoints,
    };
    return {command: WRITE_COMMANDS.CONVERT_TRACKED_EXPENSE_TO_REQUEST, parameters, onyxData: {optimisticData, successData, failureData}};
}

function convertTrackedExpenseToRequest(convertTrackedExpenseParams: ConvertTrackedExpenseToRequestParams) {
    const {command, parameters, onyxData} = buildConvertTrackedExpenseToRequestWrite(convertTrackedExpenseParams);
    API.writeWhenReady(command, parameters, onyxData, IMMEDIATE);
}

/**
 * Builds an expense for another person without writing anything, or returns undefined when a SUBMIT has no tracked expense to move.
 * The plan captures report state as it is now, so pass it to commitRequestMoney straight away.
 * The one exception to writing nothing is a test drive: building its onboarding data adds the assigned guide's personal details when they are not loaded yet.
 */
function planRequestMoney(requestMoneyInformation: RequestMoneyInformation): RequestMoneyPlan | undefined {
    const {
        report,
        existingIOUReport,
        existingReportPreviewAction,
        participantParams,
        policyParams = {},
        transactionParams,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        gpsPoint,
        action,
        shouldPlaySound = true,
        optimisticChatReportID,
        optimisticCreatedReportActionID,
        optimisticIOUCreatedReportActionID,
        optimisticIOUReportID,
        optimisticReportPreviewActionID,
        shouldGenerateTransactionThreadReport,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        transactionViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        existingTransactionDraft,
        existingTransaction: explicitExistingTransaction,
        isSelfTourViewed,
        conciergeChat,
        personalDetails,
        shouldDeferAutoSubmit,
        delegateAccountID,
        isTrackIntentUser,
        formatPhoneNumber,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        isVendorMatchingBetaEnabled,
        currentUserPersonalDetails,
    } = requestMoneyInformation;
    const {payeeAccountID} = participantParams;
    const parsedComment = getParsedComment(transactionParams.comment ?? '');
    const parsedTransactionParams = {...transactionParams, comment: parsedComment};
    const {
        amount,
        distance,
        currency,
        merchant,
        comment = '',
        receipt,
        receiptState,
        category,
        tag,
        taxCode = '',
        taxAmount = 0,
        billable,
        reimbursable,
        created,
        attendees,
        vendor,
        actionableWhisperReportActionID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        waypoints,
        customUnitRateID,
        isTestDrive,
        isLinkedTrackedExpenseReportArchived,
        type: transactionType,
        count,
        rate,
        unit,
        isFromGlobalCreate = false,
    } = parsedTransactionParams;

    const testDriveCommentReportActionID = isTestDrive ? NumberUtils.rand64() : undefined;

    const sanitizedWaypoints = waypoints ? stringifyWaypointsForAPI(waypoints) : undefined;

    // If the report is iou or expense report, we should get the linked chat report to be passed to the getMoneyRequestInformation function
    const isMoneyRequestReport = isMoneyRequestReportReportUtils(report);
    const currentChatReport = getChatReportFromMoneyRequestReport(report);
    const moneyRequestReportID = isMoneyRequestReport ? report?.reportID : '';
    const isMovingTransactionFromTrackExpense = isMovingTransactionFromTrackExpenseIOUUtils(action);
    const existingTransactionID = existingTransactionDraft?.transactionID;
    const existingTransaction =
        explicitExistingTransaction ?? (action === CONST.IOU.ACTION.SUBMIT ? existingTransactionDraft : getAllTransactions()[`${ONYXKEYS.COLLECTION.TRANSACTION}${existingTransactionID}`]);

    const retryParams = {
        ...requestMoneyInformation,
        // Retries run alone outside the original batch, so they must not reuse the batch report, preview, or defer auto-submit.
        existingIOUReport: undefined,
        existingReportPreviewAction: undefined,
        shouldDeferAutoSubmit: undefined,
        participantParams: {
            ...requestMoneyInformation.participantParams,
            participant: (({icons, ...rest}) => rest)(requestMoneyInformation.participantParams.participant),
        },
        transactionParams: {
            ...parsedTransactionParams,
            receipt: undefined,
        },
        existingTransaction: explicitExistingTransaction
            ? {
                  iouRequestType: explicitExistingTransaction.iouRequestType,
                  amount: 0,
                  currency: '',
                  created: '',
                  merchant: '',
                  reportID: '1',
                  transactionID: '1',
              }
            : undefined,
    };

    const {
        payerAccountID,
        payerEmail,
        iouReport,
        chatReport,
        transaction,
        iouAction,
        createdChatReportActionID,
        createdIOUReportActionID,
        reportPreviewAction,
        transactionThreadReportID,
        createdReportActionIDForThread,
        onyxData,
    } = getMoneyRequestInformation({
        shouldFlagNewTransactionForReportTable: true,
        isVendorMatchingBetaEnabled,
        parentChatReport: isMovingTransactionFromTrackExpense ? undefined : currentChatReport,
        existingIOUReport,
        existingReportPreviewAction,
        participantParams,
        policyParams,
        transactionParams: parsedTransactionParams,
        newReportTotal,
        newReimbursableTotal,
        newNonReimbursableTotal,
        newUnheldReimbursableTotal,
        moneyRequestReportID,
        existingTransactionID,
        optimisticTransactionID: requestMoneyInformation.optimisticTransactionID,
        currentReportActionID: requestMoneyInformation.currentReportActionID,
        existingTransactionThreadReportID: requestMoneyInformation.existingTransactionThreadReportID,
        isTransactionAlreadyOnReport: requestMoneyInformation.isTransactionAlreadyOnReport,
        existingTransaction,
        retryParams,
        testDriveCommentReportActionID,
        optimisticChatReportID,
        optimisticCreatedReportActionID,
        optimisticIOUCreatedReportActionID,
        optimisticIOUReportID,
        optimisticReportPreviewActionID,
        shouldGenerateTransactionThreadReport,
        action,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        transactionViolations,
        quickAction,
        policyRecentlyUsedCurrencies,
        personalDetails,
        delegateAccountID,
        isTrackIntentUser,
        formatPhoneNumber,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        // Refactor this call site to pass real report actions instead of undefined in https://github.com/Expensify/App/issues/66522
        parentChatReportActions: undefined,
        participantChatReportActions: undefined,
        shouldDeferAutoSubmit,
        currentUserPersonalDetails,
    });
    const activeReportID = isMoneyRequestReport ? report?.reportID : chatReport.reportID;

    let write: RequestMoneyPlan['write'];
    switch (action) {
        case CONST.IOU.ACTION.SUBMIT: {
            if (!linkedTrackedExpenseReportAction || !linkedTrackedExpenseReportID) {
                return undefined;
            }
            const customUnitParams = isDistanceRequestTransactionUtils(transaction)
                ? {
                      customUnitID: getDistanceRateCustomUnit(policyParams?.policy)?.customUnitID,
                      customUnitRateID,
                  }
                : {};
            const workspaceParams =
                isPolicyExpenseChatReportUtil(chatReport) && chatReport.policyID
                    ? {
                          receipt:
                              isFileUploadable(receipt) && !hasUploadedReceipt(getAllTransactions()?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`])
                                  ? receipt
                                  : undefined,
                          category,
                          tag,
                          taxCode,
                          taxAmount: Math.abs(taxAmount),
                          billable,
                          policyID: chatReport.policyID,
                          waypoints: sanitizedWaypoints,
                          reimbursable,
                          ...customUnitParams,
                      }
                    : undefined;
            const isDistanceRequest = isDistanceRequestTransactionUtils(transaction);
            write = buildConvertTrackedExpenseToRequestWrite({
                payerParams: {
                    accountID: payerAccountID,
                    email: payerEmail,
                },
                transactionParams: {
                    amount,
                    distance,
                    currency,
                    comment,
                    merchant,
                    created,
                    attendees,
                    transactionID: transaction.transactionID,
                    actionableWhisperReportActionID,
                    linkedTrackedExpenseReportAction,
                    linkedTrackedExpenseReportID,
                    transactionThreadReportID: transactionThreadReportID ?? iouAction?.childReportID,
                    isLinkedTrackedExpenseReportArchived,
                    isDistance: isDistanceRequest,
                    customUnitRateID: isDistanceRequest ? customUnitRateID : undefined,
                    waypoints: isDistanceRequest ? sanitizedWaypoints : undefined,
                },
                chatParams: {
                    reportID: chatReport.reportID,
                    createdReportActionID: createdChatReportActionID,
                    reportPreviewReportActionID: reportPreviewAction.reportActionID,
                },
                iouParams: {
                    reportID: iouReport.reportID,
                    createdReportActionID: createdIOUReportActionID,
                    reportActionID: iouAction.reportActionID,
                },
                onyxData,
                workspaceParams,
                currentUserAccountID: currentUserAccountIDParam,
                shouldDeferAutoSubmit,
            });
            break;
        }
        default: {
            // This is only required when inviting admins to test drive the app
            const guidedSetupData: GuidedSetupData | undefined = isTestDrive
                ? prepareOnboardingOnyxData({
                      introSelected: {choice: CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER},
                      engagementChoice: CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER,
                      onboardingMessage: getOnboardingMessages().onboardingMessages[CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER],
                      companySize: undefined,
                      isSelfTourViewed,
                      conciergeChat,
                      delegateAccountID,
                      currentUserAccountID: currentUserAccountIDParam,
                  })?.guidedSetupData
                : undefined;

            const parameters: RequestMoneyParams = {
                debtorEmail: payerEmail,
                debtorAccountID: payerAccountID,
                amount,
                currency,
                comment,
                created,
                merchant,
                iouReportID: iouReport.reportID,
                chatReportID: chatReport.reportID,
                transactionID: transaction.transactionID,
                reportActionID: iouAction.reportActionID,
                createdChatReportActionID,
                createdIOUReportActionID,
                reportPreviewReportActionID: reportPreviewAction.reportActionID,
                receipt: isFileUploadable(receipt) ? receipt : undefined,
                receiptState: receiptState ?? receipt?.state,
                category,
                tag,
                taxCode,
                // the existing taxAmount field was inadequate as it does not accept signed values,
                // the new field was added to preserve existing behavior of the existing field
                signedTaxAmount: taxAmount,
                billable,
                // This needs to be a string of JSON because of limitations with the fetch() API and nested objects
                receiptGpsPoints: gpsPoint ? JSON.stringify(gpsPoint) : undefined,
                transactionThreadReportID,
                createdReportActionIDForThread,
                reimbursable,
                description: parsedComment,
                attendees: attendees ? JSON.stringify(attendees) : undefined,
                isTestDrive,
                guidedSetupData: guidedSetupData ? JSON.stringify(guidedSetupData) : undefined,
                testDriveCommentReportActionID,
                ...(transactionType === CONST.TRANSACTION.TYPE.TIME
                    ? {
                          type: transactionType,
                          count,
                          rate,
                          unit,
                      }
                    : {}),
                shouldDeferAutoSubmit,
                ...(vendor?.externalID ? {vendorID: vendor.externalID, vendorName: vendor.name ?? ''} : {}),
            };

            write = {command: WRITE_COMMANDS.REQUEST_MONEY, parameters, onyxData};
        }
    }

    return {
        iouReport,
        reportPreviewAction,
        transactionID: transaction.transactionID,
        write,
        newActionNotification:
            activeReportID && !isMoneyRequestReport
                ? {reportID: activeReportID, reportAction: reportPreviewAction, isFromCurrentUser: payeeAccountID === currentUserAccountIDParam}
                : undefined,
        isRetry: !!requestMoneyInformation.isRetry,
        shouldPlaySound,
        shouldSignalExpenseAdded: !requestMoneyInformation.isRetry && isFromGlobalCreate,
    };
}

/**
 * Runs what planRequestMoney leaves out, in this order: the sound, the request, then the Expense added message.
 *
 * @param writeBarrier - Readiness barrier the API write waits on, handed down by whoever triggered the navigation.
 * Without one, the request is sent right away unless Search has a write pending, in which case it waits for Search. A retry never waits for Search.
 */
function commitRequestMoney(plan: RequestMoneyPlan, writeBarrier?: WriteReadyBarrier) {
    if (plan.shouldPlaySound) {
        playSound(SOUNDS.DONE);
    }

    const {newActionNotification} = plan;
    API.writeWhenReady(
        plan.write.command,
        plan.write.parameters,
        plan.write.onyxData,
        resolveWriteBarrier({writeBarrier, isRetry: plan.isRetry, optimisticWatchKey: `${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`}),
        {
            // The report list is told only once the write's optimistic data exists, otherwise it has nothing to scroll to.
            // The delay gives the destination report time to mount its subscriber.
            onWriteStarted: newActionNotification
                ? () =>
                      Navigation.setNavigationActionToMicrotaskQueue(() =>
                          setTimeout(() => {
                              notifyNewAction(newActionNotification.reportID, newActionNotification.reportAction, newActionNotification.isFromCurrentUser);
                          }, CONST.TIMING.NOTIFY_NEW_ACTION_DELAY),
                      )
                : undefined,
        },
    );

    if (plan.shouldSignalExpenseAdded) {
        signalExpenseAddedGrowl(plan.transactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
    }
}

/**
 * Submit expense to another user
 */
function requestMoney(requestMoneyInformation: RequestMoneyInformation) {
    const plan = planRequestMoney(requestMoneyInformation);
    if (!plan) {
        return;
    }
    commitRequestMoney(plan);
}

/**
 * Move multiple tracked expenses from self-DM to an IOU report
 */
function convertBulkTrackedExpensesToIOU({
    transactions,
    iouReport,
    chatReport,
    isASAPSubmitBetaEnabled,
    currentUserAccountIDParam,
    currentUserEmailParam,
    transactionViolations,
    policyRecentlyUsedCurrencies,
    quickAction,
    personalDetails,
    policyTagList,
    selfDMReportActions,
    delegateAccountID,
    isTrackIntentUser,
    formatPhoneNumber,
    getCurrencyDecimals,
    rules,
    isVendorMatchingBetaEnabled,
    chatReportActions,
    accountIDToName,
    currentUserPersonalDetails,
}: {
    isVendorMatchingBetaEnabled: boolean | undefined;
    transactions: OnyxTypes.Transaction[];
    iouReport: OnyxEntry<OnyxTypes.Report>;
    chatReport: OnyxEntry<OnyxTypes.Report>;
    isASAPSubmitBetaEnabled: boolean;
    currentUserAccountIDParam: number;
    currentUserEmailParam: string;
    transactionViolations: OnyxCollection<OnyxTypes.TransactionViolation[]>;
    policyRecentlyUsedCurrencies: string[];
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    personalDetails: OnyxEntry<OnyxTypes.PersonalDetailsList>;
    policyTagList: OnyxEntry<OnyxTypes.PolicyTagLists>;
    selfDMReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    delegateAccountID: number | undefined;
    isTrackIntentUser: boolean | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<OnyxTypes.Rule>;
    chatReportActions: OnyxEntry<OnyxTypes.ReportActions>;
    accountIDToName?: Record<string, string>;
    /** The current user, shown as the sender of the moved expenses in search results */
    currentUserPersonalDetails: CurrentUserPersonalDetails;
}) {
    const iouReportID = iouReport?.reportID;

    if (!iouReport || !isMoneyRequestReportReportUtils(iouReport)) {
        Log.warn('[convertBulkTrackedExpensesToIOU] Invalid IOU report', {iouReportID});
        return;
    }

    if (!chatReport?.reportID) {
        Log.warn('[convertBulkTrackedExpensesToIOU] No chat report found for IOU', {iouReportID});
        return;
    }

    const participantAccountIDs = getReportRecipientAccountIDs(iouReport, currentUserAccountIDParam);
    const payerAccountID = participantAccountIDs.at(0);

    if (!payerAccountID) {
        Log.warn('[convertBulkTrackedExpensesToIOU] No payer found', {iouReportID, participantAccountIDs});
        return;
    }

    const payerEmail = personalDetails?.[payerAccountID]?.login ?? '';
    const selfDMReportID = findSelfDMReportID();

    if (!selfDMReportID) {
        Log.warn('[convertBulkTrackedExpensesToIOU] Self DM not found');
        return;
    }

    for (const transaction of transactions) {
        const transactionID = transaction.transactionID;
        if (!transaction) {
            Log.warn('[convertBulkTrackedExpensesToIOU] Transaction not found', {transactionID});
            continue;
        }

        const linkedTrackedExpenseReportAction = Object.values(selfDMReportActions ?? {}).find((action) => {
            if (!isMoneyRequestAction(action)) {
                return false;
            }
            const originalMessage = getOriginalMessage(action);
            return originalMessage?.IOUTransactionID === transactionID;
        });

        if (!linkedTrackedExpenseReportAction) {
            Log.warn('[convertBulkTrackedExpensesToIOU] Tracked expense IOU action not found', {transactionID});
            continue;
        }

        const actionableWhisperReportActionID = getTrackExpenseActionableWhisper(transactionID, selfDMReportID, selfDMReportActions)?.reportActionID;

        const commentText = typeof transaction.comment === 'string' ? transaction.comment : (transaction.comment?.comment ?? '');
        const parsedComment = getParsedComment(Parser.htmlToMarkdown(commentText, {accountIDToName}));

        const attendees = transaction.comment?.attendees;

        const transactionThreadReportID = (linkedTrackedExpenseReportAction as OnyxTypes.ReportAction).childReportID;

        if (!transactionThreadReportID) {
            Log.warn('[convertBulkTrackedExpensesToIOU] No transaction thread found for tracked expense, skipping', {
                transactionID,
                actionReportActionID: (linkedTrackedExpenseReportAction as OnyxTypes.ReportAction).reportActionID,
            });
            continue;
        }

        const participantParams = {
            payeeAccountID: currentUserAccountIDParam,
            payeeEmail: currentUserEmailParam,
            participant: {
                accountID: payerAccountID,
                login: payerEmail,
            },
        };

        const transactionParams = {
            amount: getAmount(transaction),
            currency: getCurrency(transaction),
            comment: parsedComment,
            merchant: getMerchant(transaction),
            created: transaction.created,
            attendees,
            actionableWhisperReportActionID,
            linkedTrackedExpenseReportAction,
            linkedTrackedExpenseReportID: selfDMReportID,
            isLinkedTrackedExpenseReportArchived: false,
        };

        const {
            payerAccountID: moneyRequestPayerAccountID,
            payerEmail: moneyRequestPayerEmail,
            iouReport: moneyRequestIOUReport,
            chatReport: moneyRequestChatReport,
            transaction: moneyRequestTransaction,
            iouAction,
            createdChatReportActionID,
            createdIOUReportActionID,
            reportPreviewAction,
            transactionThreadReportID: moneyRequestTransactionThreadReportID,
            onyxData,
        } = getMoneyRequestInformation({
            shouldFlagNewTransactionForReportTable: true,
            isVendorMatchingBetaEnabled,
            parentChatReport: chatReport,
            participantParams,
            transactionParams,
            moneyRequestReportID: iouReportID,
            existingTransactionID: transactionID,
            existingTransaction: transaction,
            isASAPSubmitBetaEnabled,
            currentUserAccountIDParam,
            currentUserEmailParam,
            transactionViolations,
            quickAction,
            policyRecentlyUsedCurrencies,
            personalDetails,
            policyParams: {
                policyTagList,
            },
            delegateAccountID,
            isTrackIntentUser,
            formatPhoneNumber,
            getCurrencyDecimals,
            rules,
            // Only IOU reports are converted here, and they have no manager or next approver to look up
            personalDetailsByLogins: undefined,
            parentChatReportActions: chatReportActions,
            // The IOU report is already known here and its report preview action can only live in its own chat report,
            // so a chat found by participants would never contain it.
            participantChatReportActions: undefined,
            currentUserPersonalDetails,
        });

        const isDistanceRequest = isDistanceRequestTransactionUtils(transaction);
        const transactionWaypoints = getWaypoints(transaction);
        const sanitizedWaypointsForBulk = transactionWaypoints ? stringifyWaypointsForAPI(transactionWaypoints) : undefined;

        const convertParams: ConvertTrackedExpenseToRequestParams = {
            payerParams: {
                accountID: moneyRequestPayerAccountID,
                email: moneyRequestPayerEmail,
            },
            transactionParams: {
                amount: getAmount(transaction),
                currency: getCurrency(transaction),
                comment: parsedComment,
                merchant: getMerchant(transaction),
                created: transaction.created,
                attendees,
                transactionID: moneyRequestTransaction.transactionID,
                actionableWhisperReportActionID,
                linkedTrackedExpenseReportAction,
                linkedTrackedExpenseReportID: selfDMReportID,
                transactionThreadReportID: moneyRequestTransactionThreadReportID,
                isLinkedTrackedExpenseReportArchived: false,
                isDistance: isDistanceRequest,
                customUnitRateID: isDistanceRequest ? getRateID(transaction) : undefined,
                waypoints: isDistanceRequest ? sanitizedWaypointsForBulk : undefined,
                distance: isDistanceRequest ? (transaction.comment?.customUnit?.quantity ?? undefined) : undefined,
            },
            chatParams: {
                reportID: moneyRequestChatReport.reportID,
                createdReportActionID: createdChatReportActionID,
                reportPreviewReportActionID: reportPreviewAction.reportActionID,
            },
            iouParams: {
                reportID: moneyRequestIOUReport.reportID,
                createdReportActionID: createdIOUReportActionID,
                reportActionID: iouAction.reportActionID,
            },
            onyxData,
            currentUserAccountID: currentUserAccountIDParam,
        };

        convertTrackedExpenseToRequest(convertParams);
    }
}

function buildCategorizeTrackedExpenseWrite(trackedExpenseParams: TrackedExpenseParams): MoneyRequestWrite<typeof WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE, TrackedExpenseOnyxKeys> {
    const {onyxData, reportInformation, transactionParams, policyParams, createdWorkspaceParams, currentUser, shouldDeferAutoSubmit} = trackedExpenseParams;
    const {accountID: currentUserAccountID} = currentUser;
    const {optimisticData, successData, failureData} = onyxData ?? {};
    const {transactionID} = transactionParams;
    // `policy` is a full Onyx object used only for optimistic data — it must not be serialized into the API payload.
    // FormData turns it into "[object Object]" and non-Blob objects make the request fail on Android (see
    // validateFormDataParameter), which stamps the failureData "Unexpected error" on the expense preview.
    const {policy: omittedPolicy, ...policyApiParams} = policyParams;
    const {
        actionableWhisperReportActionID,
        moneyRequestReportID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        transactionThreadReportID,
        isLinkedTrackedExpenseReportArchived,
    } = reportInformation;
    const {
        optimisticData: moveTransactionOptimisticData,
        successData: moveTransactionSuccessData,
        failureData: moveTransactionFailureData,
        modifiedExpenseReportActionID,
    } = getConvertTrackedExpenseInformation(
        transactionID,
        actionableWhisperReportActionID,
        moneyRequestReportID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        transactionThreadReportID,
        CONST.IOU.ACTION.CATEGORIZE,
        isLinkedTrackedExpenseReportArchived,
        currentUserAccountID,
    );

    optimisticData?.push(...moveTransactionOptimisticData);
    successData?.push(...moveTransactionSuccessData);
    failureData?.push(...moveTransactionFailureData);

    const parameters: AddTrackedExpenseToPolicyParams & {linkedTrackedExpenseReportAction: undefined} = {
        ...reportInformation,
        linkedTrackedExpenseReportAction: undefined,
        ...policyApiParams,
        ...transactionParams,
        modifiedExpenseReportActionID,
        policyExpenseChatReportID: createdWorkspaceParams?.expenseChatReportID,
        policyExpenseCreatedReportActionID: createdWorkspaceParams?.expenseCreatedReportActionID,
        adminsChatReportID: createdWorkspaceParams?.adminsChatReportID,
        adminsCreatedReportActionID: createdWorkspaceParams?.adminsCreatedReportActionID,
        engagementChoice: createdWorkspaceParams?.engagementChoice,
        guidedSetupData: createdWorkspaceParams?.guidedSetupData,
        description: transactionParams.comment,
        attendees: transactionParams.attendees ? JSON.stringify(transactionParams.attendees) : undefined,
        shouldDeferAutoSubmit,
        customUnitID: createdWorkspaceParams?.customUnitID,
        customUnitRateID: createdWorkspaceParams?.customUnitRateID ?? transactionParams.customUnitRateID,
    };

    return {command: WRITE_COMMANDS.CATEGORIZE_TRACKED_EXPENSE, parameters, onyxData: {optimisticData, successData, failureData}};
}

/** Returns undefined when the workspace, its chat or the accountant is missing, since there is then nothing to share. */
function buildShareTrackedExpenseWrite(trackedExpenseParams: TrackedExpenseParams): MoneyRequestWrite<typeof WRITE_COMMANDS.SHARE_TRACKED_EXPENSE, TrackedExpenseOnyxKeys> | undefined {
    const {
        onyxData: trackedExpenseOnyxData,
        reportInformation,
        transactionParams,
        policyParams,
        createdWorkspaceParams,
        accountantParams,
        currentUser,
        reportActionsList,
        personalDetailsByLogins,
        shouldDeferAutoSubmit,
    } = trackedExpenseParams;
    const {accountID: currentUserAccountID} = currentUser;

    const policyID = policyParams?.policyID;
    const chatReportID = reportInformation?.chatReportID;
    const accountantEmail = addSMSDomainIfPhoneNumber(accountantParams?.accountant?.login);
    const accountantAccountID = accountantParams?.accountant?.accountID;

    if (!policyID || !chatReportID || !accountantEmail || !accountantAccountID || !accountantParams || !accountantParams.newLogins || !accountantParams.newAccountIDs) {
        return undefined;
    }

    const onyxData: OnyxData<TrackedExpenseOnyxKeys> = {
        optimisticData: trackedExpenseOnyxData?.optimisticData ?? [],
        successData: trackedExpenseOnyxData?.successData ?? [],
        failureData: trackedExpenseOnyxData?.failureData ?? [],
    };

    const {transactionID} = transactionParams;
    const {
        actionableWhisperReportActionID,
        moneyRequestPreviewReportActionID,
        moneyRequestCreatedReportActionID,
        reportPreviewReportActionID,
        moneyRequestReportID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        transactionThreadReportID,
        isLinkedTrackedExpenseReportArchived,
    } = reportInformation;

    const convertTrackedExpenseInformation = getConvertTrackedExpenseInformation(
        transactionID,
        actionableWhisperReportActionID,
        moneyRequestReportID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        transactionThreadReportID,
        CONST.IOU.ACTION.SHARE,
        isLinkedTrackedExpenseReportArchived,
        currentUserAccountID,
    );

    onyxData.optimisticData?.push(...(convertTrackedExpenseInformation.optimisticData ?? []));
    onyxData.successData?.push(...(convertTrackedExpenseInformation.successData ?? []));
    onyxData.failureData?.push(...(convertTrackedExpenseInformation.failureData ?? []));

    const policyEmployeeList = policyParams?.policy?.employeeList;
    if (policyParams.policy && !policyEmployeeList?.[accountantEmail]) {
        const policyMemberAccountIDs = Object.values(getMemberAccountIDsForWorkspace(policyEmployeeList, personalDetailsByLogins ?? {}, false, false));
        const {
            optimisticData: addAccountantToWorkspaceOptimisticData,
            successData: addAccountantToWorkspaceSuccessData,
            failureData: addAccountantToWorkspaceFailureData,
        } = buildAddMembersToWorkspaceOnyxData(
            {[accountantEmail]: accountantAccountID},
            getPersonalDetailsOnyxDataForOptimisticUsers(accountantParams.newLogins, accountantParams.newAccountIDs, accountantParams.formatPhoneNumber),
            policyParams.policy,
            policyMemberAccountIDs,
            CONST.POLICY.ROLE.ADMIN,
            {accountID: currentUserAccountID},
            reportActionsList,
        );
        onyxData.optimisticData?.push(...addAccountantToWorkspaceOptimisticData);
        onyxData.successData?.push(...addAccountantToWorkspaceSuccessData);
        onyxData.failureData?.push(...addAccountantToWorkspaceFailureData);
    } else if (policyEmployeeList?.[accountantEmail].role !== CONST.POLICY.ROLE.ADMIN) {
        const {
            optimisticData: addAccountantToWorkspaceOptimisticData,
            successData: addAccountantToWorkspaceSuccessData,
            failureData: addAccountantToWorkspaceFailureData,
        } = buildUpdateWorkspaceMembersRoleOnyxData(policyParams?.policy, [accountantEmail], [accountantAccountID], CONST.POLICY.ROLE.ADMIN);
        onyxData.optimisticData?.push(...addAccountantToWorkspaceOptimisticData);
        onyxData.successData?.push(...addAccountantToWorkspaceSuccessData);
        onyxData.failureData?.push(...addAccountantToWorkspaceFailureData);
    }

    const chatReport = getAllReports()?.[`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`];
    const chatReportParticipants = chatReport?.participants;
    if (chatReport && !chatReportParticipants?.[accountantAccountID]) {
        const {
            optimisticData: inviteAccountantToRoomOptimisticData,
            successData: inviteAccountantToRoomSuccessData,
            failureData: inviteAccountantToRoomFailureData,
        } = buildInviteToRoomOnyxData(chatReport, {[accountantEmail]: accountantAccountID}, accountantParams.newAccountIDs, accountantParams.newLogins, accountantParams.formatPhoneNumber);
        onyxData.optimisticData?.push(...inviteAccountantToRoomOptimisticData);
        onyxData.successData?.push(...inviteAccountantToRoomSuccessData);
        onyxData.failureData?.push(...inviteAccountantToRoomFailureData);
    }

    const parameters: ShareTrackedExpenseParams = {
        ...transactionParams,
        policyID,
        moneyRequestPreviewReportActionID,
        moneyRequestReportID,
        moneyRequestCreatedReportActionID,
        actionableWhisperReportActionID,
        modifiedExpenseReportActionID: convertTrackedExpenseInformation.modifiedExpenseReportActionID,
        reportPreviewReportActionID,
        policyExpenseChatReportID: createdWorkspaceParams?.expenseChatReportID,
        policyExpenseCreatedReportActionID: createdWorkspaceParams?.expenseCreatedReportActionID,
        adminsChatReportID: createdWorkspaceParams?.adminsChatReportID,
        adminsCreatedReportActionID: createdWorkspaceParams?.adminsCreatedReportActionID,
        engagementChoice: createdWorkspaceParams?.engagementChoice,
        guidedSetupData: createdWorkspaceParams?.guidedSetupData,
        policyName: createdWorkspaceParams?.policyName,
        description: transactionParams.comment,
        customUnitID: createdWorkspaceParams?.customUnitID,
        customUnitRateID: createdWorkspaceParams?.customUnitRateID ?? transactionParams.customUnitRateID,
        attendees: transactionParams.attendees ? JSON.stringify(transactionParams.attendees) : undefined,
        accountantEmail,
        shouldDeferAutoSubmit,
    };

    return {command: WRITE_COMMANDS.SHARE_TRACKED_EXPENSE, parameters, onyxData};
}

/**
 * Builds a tracked expense without writing anything, or returns undefined when there is nothing to send: categorizing or sharing without the tracked expense to move,
 * or sharing without the workspace, its chat or the accountant.
 * The plan captures report state as it is now, so pass it to commitTrackExpense straight away.
 * The one exception to writing nothing is a destination chat in a draft workspace: building that workspace can add the assigned guide's personal details when they are not loaded yet.
 */
function planTrackExpense(params: CreateTrackExpenseParams): TrackExpensePlan | undefined {
    const {
        report,
        existingIOUReport,
        existingReportPreviewAction,
        action,
        shouldDeferAutoSubmit,
        isDraftPolicy,
        participantParams,
        policyParams: policyData = {},
        existingTransaction,
        existingTransactionDraft,
        transactionParams: transactionData,
        accountantParams,
        shouldPlaySound = true,
        optimisticChatReportID,
        optimisticTransactionID,
        currentReportActionID,
        existingTransactionThreadReportID,
        existingTransactionThreadCreatedReportActionID,
        existingActionableWhisperReportActionID,
        isASAPSubmitBetaEnabled,
        currentUser,
        currentUserPersonalDetails,
        introSelected,
        activePolicy,
        conciergeChat,
        quickAction,
        recentWaypoints = [],
        isSelfTourViewed,
        defaultWorkspaceName,
        previousOdometerDraft,
        delegateAccountID,
        reportActionsList,
        isDraftChatReport,
        currentUserLocalCurrency,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        reusableDistanceRoutes,
    } = params;
    const {accountID: currentUserAccountIDParam, email: currentUserEmailParam = ''} = currentUser;
    const {participant, payeeAccountID, payeeEmail} = participantParams;
    const {policy, policyCategories, policyTagList} = policyData;
    const parsedComment = getParsedComment(transactionData.comment ?? '');
    const parsedTransactionData = {...transactionData, comment: parsedComment};
    const {
        amount,
        currency,
        created = '',
        merchant = '',
        comment = '',
        distance,
        modifiedDistance,
        receipt,
        receiptState,
        category,
        tag,
        taxCode = '',
        taxAmount = 0,
        taxValue,
        billable,
        reimbursable,
        gpsPoint,
        validWaypoints,
        actionableWhisperReportActionID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID,
        customUnitRateID,
        attendees,
        odometerStart,
        odometerEnd,
        odometerUnit,
        isFromGlobalCreate = false,
        gpsCoordinates,
        distanceRequestType,
        selectedRouteDistance,
    } = parsedTransactionData;
    const isMoneyRequestReport = isMoneyRequestReportReportUtils(report);
    const currentChatReport = getChatReportFromMoneyRequestReport(report);
    const moneyRequestReportID = isMoneyRequestReport ? report?.reportID : '';
    const isMovingTransactionFromTrackExpense = isMovingTransactionFromTrackExpenseIOUUtils(action);

    // Pass an open receipt so the distance expense will show a map with the route optimistically
    const trackedReceipt = validWaypoints ? {source: ReceiptGeneric, state: CONST.IOU.RECEIPT_STATE.OPEN, name: 'receipt-generic.png'} : receipt;
    // The generic distance receipt above carries its own state, so only a real receipt takes the caller's override.
    const trackedReceiptState = validWaypoints ? undefined : receiptState;
    const sanitizedWaypoints = validWaypoints ? stringifyWaypointsForAPI(validWaypoints) : undefined;

    const retryParams: CreateTrackExpenseParams = {
        ...params,
        report,
        // Retries run alone outside the original batch, so they must not reuse the batch report, preview, or defer auto-submit.
        existingIOUReport: undefined,
        existingReportPreviewAction: undefined,
        isDraftPolicy,
        action,
        shouldDeferAutoSubmit: undefined,
        // Strip reportActionsList from retryParams to keep the serialized error JSON small.
        reportActionsList: undefined,
        participantParams: {
            participant,
            payeeAccountID,
            payeeEmail,
        },
        transactionParams: {
            amount,
            currency,
            created,
            merchant,
            comment,
            distance,
            modifiedDistance,
            receipt: undefined,
            category,
            tag,
            taxCode,
            taxAmount,
            taxValue,
            billable,
            reimbursable,
            validWaypoints,
            gpsPoint,
            actionableWhisperReportActionID,
            linkedTrackedExpenseReportAction,
            linkedTrackedExpenseReportID,
            customUnitRateID,
            selectedRouteDistance,
        },
        quickAction,
        isSelfTourViewed,
        existingTransaction: existingTransaction
            ? {
                  iouRequestType: existingTransaction.iouRequestType,
                  amount: 0,
                  currency: '',
                  created: '',
                  merchant: '',
                  reportID: '1',
                  transactionID: '1',
              }
            : undefined,
    };

    const {
        createdWorkspaceParams,
        iouReport,
        chatReport,
        transaction,
        iouAction,
        createdChatReportActionID,
        createdIOUReportActionID,
        reportPreviewAction,
        transactionThreadReportID,
        createdReportActionIDForThread,
        actionableWhisperReportActionIDParam,
        optimisticReportID,
        optimisticReportActionID,
        onyxData: trackExpenseInformationOnyxData,
    } = getTrackExpenseInformation({
        parentChatReport: currentChatReport,
        existingIOUReport,
        existingReportPreviewAction,
        moneyRequestReportID,
        action,
        shouldDeferAutoSubmit,
        existingTransaction,
        existingTransactionDraft,
        optimisticTransactionID,
        currentReportActionID,
        existingTransactionThreadReportID,
        existingTransactionThreadCreatedReportActionID,
        existingActionableWhisperReportActionID,
        existingTransactionID:
            isMovingTransactionFromTrackExpense && linkedTrackedExpenseReportAction && isMoneyRequestAction(linkedTrackedExpenseReportAction)
                ? getOriginalMessage(linkedTrackedExpenseReportAction)?.IOUTransactionID
                : undefined,
        participantParams: {
            participant,
            payeeAccountID,
            payeeEmail,
        },
        transactionParams: {
            comment,
            amount,
            distance: modifiedDistance ?? distance,
            currency,
            created,
            merchant,
            receipt: trackedReceipt,
            receiptState: trackedReceiptState,
            category,
            tag,
            taxCode,
            taxAmount,
            taxValue,
            billable,
            reimbursable,
            linkedTrackedExpenseReportAction,
            attendees,
            odometerStart,
            odometerEnd,
            odometerUnit,
            gpsCoordinates,
        },
        policyParams: {
            policy,
            policyCategories,
            policyTagList,
        },
        retryParams,
        isASAPSubmitBetaEnabled,
        currentUserAccountIDParam,
        currentUserEmailParam,
        currentUserPersonalDetails,
        introSelected,
        activePolicy,
        conciergeChat,
        quickAction,
        isSelfTourViewed,
        defaultWorkspaceName,
        optimisticChatReportID,
        delegateAccountID,
        isDraftChatReport,
        currentUserLocalCurrency,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
    });
    const activeReportID = isMoneyRequestReport ? report?.reportID : chatReport.reportID;
    const onyxData: OnyxData<TrackedExpenseOnyxKeys> = trackExpenseInformationOnyxData;
    const sourceTransaction = getAllTransactions()?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction?.transactionID}`];

    const recentServerValidatedWaypoints = recentWaypoints.filter((item) => !item.pendingAction);
    onyxData?.failureData?.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.NVP_RECENT_WAYPOINTS}`,
        value: recentServerValidatedWaypoints,
    });

    const isGPSDistanceRequest = isGPSDistanceRequestTransactionUtils(transaction);

    const isDistanceRequest =
        isMapDistanceRequest(transaction) || isManualDistanceRequestTransactionUtils(transaction) || isOdometerDistanceRequestTransactionUtils(transaction) || isGPSDistanceRequest;

    if (isDistanceRequest && isDistanceExpenseType(transaction?.iouRequestType)) {
        onyxData?.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE,
            value: transaction?.iouRequestType,
        });
    }

    if (previousOdometerDraft !== undefined && (odometerStart !== undefined || odometerEnd !== undefined)) {
        onyxData?.optimisticData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.ODOMETER_DRAFT,
            value: null,
        });
        onyxData?.failureData?.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.ODOMETER_DRAFT,
            value: previousOdometerDraft,
        });
    }

    const mileageRate = isCustomUnitRateIDForP2P(transaction) ? undefined : customUnitRateID;

    let write: TrackExpenseWrite;
    let workspaceCreatedEvent: TrackExpensePlan['workspaceCreatedEvent'];

    switch (action) {
        case CONST.IOU.ACTION.CATEGORIZE: {
            if (!linkedTrackedExpenseReportAction || !linkedTrackedExpenseReportID) {
                return undefined;
            }
            const transactionParams: TrackedExpenseTransactionParams = {
                transactionID: transaction?.transactionID,
                amount,
                currency,
                comment,
                distance,
                merchant,
                created,
                taxCode,
                taxAmount,
                category,
                tag,
                billable,
                reimbursable,
                receipt: isFileUploadable(trackedReceipt) && !hasUploadedReceipt(sourceTransaction) ? trackedReceipt : undefined,
                waypoints: sanitizedWaypoints,
                customUnitRateID: mileageRate,
                attendees,
                selectedRouteDistance,
            };
            const policyParams: TrackedExpensePolicyParams = {
                policyID: chatReport?.policyID,
                policy,
                isDraftPolicy,
            };
            const reportInformation: TrackedExpenseReportInformation = {
                moneyRequestPreviewReportActionID: iouAction?.reportActionID,
                moneyRequestReportID: iouReport?.reportID,
                moneyRequestCreatedReportActionID: createdIOUReportActionID,
                actionableWhisperReportActionID,
                linkedTrackedExpenseReportAction,
                linkedTrackedExpenseReportID,
                transactionThreadReportID,
                reportPreviewReportActionID: reportPreviewAction?.reportActionID,
                chatReportID: chatReport?.reportID,
                isLinkedTrackedExpenseReportArchived: transactionData.isLinkedTrackedExpenseReportArchived,
            };
            const trackedExpenseParams: TrackedExpenseParams = {
                onyxData,
                reportInformation,
                transactionParams,
                policyParams,
                createdWorkspaceParams,
                currentUser: {accountID: currentUserAccountIDParam, email: currentUserEmailParam},
                reportActionsList: reportActionsList ?? {},
                // Only used by buildShareTrackedExpenseWrite to look up the workspace members' accountIDs
                personalDetailsByLogins: undefined,
                shouldDeferAutoSubmit,
            };

            write = buildCategorizeTrackedExpenseWrite(trackedExpenseParams);
            // If a draft policy was used, the command will create a real one, so track that conversion.
            workspaceCreatedEvent = isDraftPolicy
                ? {
                      event: getWorkspaceCreatedAnalyticsEvent(createdWorkspaceParams?.engagementChoice, createdWorkspaceParams?.companySize, currentUserEmailParam),
                      accountID: currentUserAccountIDParam,
                      email: currentUserEmailParam,
                  }
                : undefined;
            break;
        }
        case CONST.IOU.ACTION.SHARE: {
            if (!linkedTrackedExpenseReportAction || !linkedTrackedExpenseReportID) {
                return undefined;
            }
            const transactionParams: TrackedExpenseTransactionParams = {
                transactionID: transaction?.transactionID,
                amount,
                currency,
                comment,
                distance,
                merchant,
                created,
                taxCode: taxCode ?? '',
                taxAmount: taxAmount ?? 0,
                category,
                tag,
                billable,
                reimbursable,
                receipt: isFileUploadable(trackedReceipt) && !hasUploadedReceipt(sourceTransaction) ? trackedReceipt : undefined,
                waypoints: sanitizedWaypoints,
                customUnitRateID: mileageRate,
                attendees,
                selectedRouteDistance,
            };
            const policyParams: TrackedExpensePolicyParams = {
                policyID: chatReport?.policyID,
                policy,
            };
            const reportInformation: TrackedExpenseReportInformation = {
                moneyRequestPreviewReportActionID: iouAction?.reportActionID,
                moneyRequestReportID: iouReport?.reportID,
                moneyRequestCreatedReportActionID: createdIOUReportActionID,
                actionableWhisperReportActionID,
                linkedTrackedExpenseReportAction,
                linkedTrackedExpenseReportID,
                transactionThreadReportID,
                reportPreviewReportActionID: reportPreviewAction?.reportActionID,
                chatReportID: chatReport?.reportID,
                isLinkedTrackedExpenseReportArchived: transactionData.isLinkedTrackedExpenseReportArchived,
            };
            const trackedExpenseParams: TrackedExpenseParams = {
                onyxData,
                reportInformation,
                transactionParams,
                policyParams,
                createdWorkspaceParams,
                accountantParams,
                currentUser: {accountID: currentUserAccountIDParam, email: currentUserEmailParam},
                reportActionsList,
                personalDetailsByLogins,
                shouldDeferAutoSubmit,
            };
            const shareWrite = buildShareTrackedExpenseWrite(trackedExpenseParams);
            if (!shareWrite) {
                return undefined;
            }
            write = shareWrite;
            break;
        }
        default: {
            if (isGPSDistanceRequest) {
                onyxData?.optimisticData?.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: ONYXKEYS.GPS_DRAFT_DETAILS,
                    value: null,
                });
            }

            const parameters: TrackExpenseParams = {
                amount,
                attendees: attendees ? JSON.stringify(attendees) : undefined,
                currency,
                comment,
                distance: distance !== undefined ? roundToTwoDecimalPlaces(distance) : undefined,
                modifiedDistance: modifiedDistance !== undefined ? roundToTwoDecimalPlaces(modifiedDistance) : undefined,
                created,
                merchant,
                iouReportID: iouReport?.reportID,
                // If we are passing an optimisticReportID then we are creating a new chat (selfDM) and we don't have an *existing* chatReportID
                chatReportID: optimisticReportID ? undefined : chatReport?.reportID,
                transactionID: transaction?.transactionID,
                reportActionID: iouAction?.reportActionID,
                createdChatReportActionID,
                createdIOUReportActionID,
                reportPreviewReportActionID: reportPreviewAction?.reportActionID,
                optimisticReportID,
                optimisticReportActionID,
                // Tracked expenses in the CREATE flow are unreported and not tied to a policy
                policyID: undefined,
                receipt: isFileUploadable(trackedReceipt) ? trackedReceipt : undefined,
                receiptState: trackedReceiptState ?? trackedReceipt?.state,
                reimbursable,
                category,
                tag,
                taxCode,
                taxAmount,
                taxPolicyID: policy?.id,
                billable,
                // This needs to be a string of JSON because of limitations with the fetch() API and nested objects
                receiptGpsPoints: gpsPoint ? JSON.stringify(gpsPoint) : undefined,
                transactionThreadReportID,
                createdReportActionIDForThread,
                waypoints: sanitizedWaypoints,
                customUnitRateID,
                ...(policy && customUnitRateID && customUnitRateID !== CONST.CUSTOM_UNITS.FAKE_P2P_ID && {policyID: policy?.id}),
                description: parsedComment,
                gpsCoordinates,
                distanceRequestType,
                selectedRouteDistance,
                isDistance:
                    isGPSDistanceRequest ||
                    isMapDistanceRequest(transaction) ||
                    isManualDistanceRequestTransactionUtils(transaction) ||
                    isOdometerDistanceRequestTransactionUtils(transaction),
                odometerStart,
                odometerEnd,
                odometerUnit,
                shouldDeferAutoSubmit,
            };
            if (actionableWhisperReportActionIDParam) {
                parameters.actionableWhisperReportActionID = actionableWhisperReportActionIDParam;
            }

            const isMapDistance =
                (distanceRequestType ? distanceRequestType === CONST.IOU.REQUEST_TYPE.DISTANCE_MAP : isMapDistanceRequest(existingTransaction)) ||
                (!distanceRequestType && !gpsCoordinates && odometerStart === undefined && odometerEnd === undefined);

            if (isMapDistance && validWaypoints && transaction?.transactionID && reusableDistanceRoutes !== undefined) {
                const distanceUnit = DistanceRequestUtils.getUpdatedDistanceUnit({transaction: existingTransaction, policy});
                const effectiveDistance =
                    modifiedDistance ??
                    distance ??
                    existingTransaction?.comment?.customUnit?.quantity ??
                    (selectedRouteDistance ? Number(DistanceRequestUtils.convertDistanceUnit(selectedRouteDistance, distanceUnit).toFixed(CONST.DISTANCE_DECIMAL_PLACES)) : 0);

                const reusableRouteOnyxData = getLocallyCreatedRouteOnyxData(
                    {
                        transactionID: transaction.transactionID,
                        waypoints: validWaypoints,
                        distance: effectiveDistance,
                        routeDistanceMeters: selectedRouteDistance,
                        inserted: created ?? DateUtils.getDBTime(),
                    },
                    reusableDistanceRoutes ?? [],
                );
                onyxData?.optimisticData?.push(...reusableRouteOnyxData.optimisticData);
                onyxData?.failureData?.push(...reusableRouteOnyxData.failureData);
            }

            write = {command: WRITE_COMMANDS.TRACK_EXPENSE, parameters, onyxData};
        }
    }

    return {
        iouReport,
        reportPreviewAction,
        transactionID: transaction.transactionID,
        write,
        newActionNotification: {reportID: activeReportID, isFromCurrentUser: payeeAccountID === currentUserAccountIDParam},
        workspaceCreatedEvent,
        isRetry: !!params.isRetry,
        shouldPlaySound,
        shouldSignalExpenseAdded: !params.isRetry && isFromGlobalCreate,
    };
}

/**
 * Sends a move out of the self DM right away, since it never waits on a write barrier.
 * It is kept out of commitTrackExpense because no-multiple-api-calls counts every API call in a function, even on branches that never both run.
 */
function writeTrackedExpenseMove(write: TrackedExpenseMoveWrite) {
    API.write(write.command, write.parameters, write.onyxData);
}

/**
 * Runs what planTrackExpense leaves out, in this order: the sound, the request, the workspace creation record, the Expense added message,
 * and for CategorizeTrackedExpense and ShareTrackedExpense the report list notification, which TrackExpense sends once its write starts.
 *
 * @param writeBarrier - Readiness barrier a TrackExpense write waits on, handed down by whoever triggered the navigation.
 * Without one, it is sent right away unless Search has a write pending, in which case it waits for Search. A retry never waits for Search.
 * CategorizeTrackedExpense and ShareTrackedExpense are always sent right away.
 */
function commitTrackExpense(plan: TrackExpensePlan, writeBarrier?: WriteReadyBarrier) {
    if (plan.shouldPlaySound) {
        playSound(SOUNDS.DONE);
    }

    const {write, newActionNotification, workspaceCreatedEvent} = plan;
    const notifyTrackedAction = () => notifyNewAction(newActionNotification.reportID, undefined, newActionNotification.isFromCurrentUser);
    const isTrackExpenseWrite = write.command === WRITE_COMMANDS.TRACK_EXPENSE;
    if (isTrackExpenseWrite) {
        API.writeWhenReady(
            write.command,
            write.parameters,
            write.onyxData,
            resolveWriteBarrier({writeBarrier, isRetry: plan.isRetry, optimisticWatchKey: `${ONYXKEYS.COLLECTION.TRANSACTION}${plan.transactionID}`}),
            {onWriteStarted: notifyTrackedAction},
        );
    } else {
        writeTrackedExpenseMove(write);
    }

    if (workspaceCreatedEvent) {
        GoogleTagManager.publishEvent(workspaceCreatedEvent.event, workspaceCreatedEvent.accountID, workspaceCreatedEvent.email);
    }

    if (plan.shouldSignalExpenseAdded) {
        signalExpenseAddedGrowl(plan.transactionID, CONST.SEARCH.DATA_TYPES.EXPENSE);
    }

    if (!isTrackExpenseWrite) {
        notifyTrackedAction();
    }
}

/**
 * Track an expense
 */
function trackExpense(params: CreateTrackExpenseParams) {
    const plan = planTrackExpense(params);
    if (!plan) {
        return;
    }
    commitTrackExpense(plan);
}

type GetNavigationUrlAfterTrackExpenseDeleteParams = {
    chatReportID: string | undefined;
    chatReport: OnyxEntry<OnyxTypes.Report> | undefined;
    transactionID: string | undefined;
    reportAction: OnyxTypes.ReportAction;
    transactionThreadReport: OnyxEntry<OnyxTypes.Report>;
    iouReport: OnyxEntry<OnyxTypes.Report>;
    iouReportTransactions: OnyxTypes.Transaction[];
    chatIOUReport: OnyxEntry<OnyxTypes.Report>;
    isChatReportArchived: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    isSingleTransactionView: boolean | undefined;
    currentUserAccountID: number;
};

/**
 * Calculate the URL to navigate to after a track expense deletion
 * @returns The URL to navigate to
 */
function getNavigationUrlAfterTrackExpenseDelete({
    chatReportID,
    chatReport,
    transactionID,
    reportAction,
    transactionThreadReport,
    iouReport,
    iouReportTransactions,
    chatIOUReport,
    isChatReportArchived,
    getCurrencyDecimals,
    isSingleTransactionView,
    currentUserAccountID,
}: GetNavigationUrlAfterTrackExpenseDeleteParams): Route | undefined {
    if (!chatReportID || !transactionID) {
        return undefined;
    }

    // If not a self DM, handle it as a regular money request
    if (!isSelfDM(chatReport)) {
        return getNavigationUrlOnMoneyRequestDelete({
            transactionID,
            reportAction,
            transactionThreadReport,
            iouReport,
            iouReportTransactions,
            chatReport: chatIOUReport,
            isChatReportArchived,
            getCurrencyDecimals,
            currentUserAccountID,
            isSingleTransactionView,
        });
    }

    // Only navigate if in single transaction view and the thread will be deleted
    if (isSingleTransactionView && chatReport?.reportID) {
        // Pop the deleted report screen before navigating. This prevents navigating to the Concierge chat due to the missing report.
        return ROUTES.REPORT_WITH_ID.getRoute(chatReport.reportID);
    }

    return undefined;
}

function deleteTrackExpense({
    chatReportID,
    chatReport,
    chatReportActions,
    transactionThreadReport,
    transactionThreadReportActions,
    transactionID,
    reportAction,
    iouReport,
    iouReportTransactions,
    chatIOUReport,
    transactions,
    violations,
    isSingleTransactionView = false,
    isChatReportArchived,
    isChatIOUReportArchived,
    isArchivedIOUReport,
    allTransactionViolationsParam,
    currentUserAccountID,
    currentUserEmail,
    policy,
    getCurrencyDecimals,
    writeBarrier,
}: DeleteTrackExpenseParams) {
    if (!chatReportID || !transactionID) {
        return;
    }

    const urlToNavigateBack = getNavigationUrlAfterTrackExpenseDelete({
        chatReportID,
        chatReport,
        transactionID,
        reportAction,
        transactionThreadReport,
        iouReport,
        iouReportTransactions,
        chatIOUReport,
        isChatReportArchived: isChatIOUReportArchived,
        getCurrencyDecimals,
        isSingleTransactionView,
        currentUserAccountID,
    });

    // STEP 1: Get all collections we're updating
    if (!isSelfDM(chatReport)) {
        deleteMoneyRequest({
            transactionID,
            reportAction,
            transactions,
            transactionThreadReport,
            transactionThreadReportActions,
            violations,
            iouReport,
            iouReportTransactions,
            chatReport: chatIOUReport,
            isChatIOUReportArchived,
            isArchivedIOUReport,
            isSingleTransactionView,
            allTransactionViolationsParam,
            currentUserAccountID,
            currentUserEmail,
            policy,
            getCurrencyDecimals,
            writeBarrier,
        });
        return urlToNavigateBack;
    }

    const whisperAction = getTrackExpenseActionableWhisper(transactionID, chatReportID, chatReportActions);
    const actionableWhisperReportActionID = whisperAction?.reportActionID;
    const {parameters, optimisticData, successData, failureData} = getDeleteTrackExpenseInformation({
        chatReport,
        transactionID,
        reportAction,
        isChatReportArchived,
        currentUserAccountID,
        transactionThreadReportActions,
        transactionThread: transactionThreadReport,
        actionableWhisperReportActionID,
        resolution: CONST.REPORT.ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION.NOTHING,
        shouldRemoveIOUTransaction: false,
    });

    // STEP 6: Make the API request
    API.writeWhenReady(WRITE_COMMANDS.DELETE_MONEY_REQUEST, parameters, {optimisticData, successData, failureData}, writeBarrier ?? IMMEDIATE);
    clearPdfByOnyxKey(transactionID);

    // STEP 7: Navigate the user depending on which page they are on and which resources were deleted
    return urlToNavigateBack;
}

export {
    convertBulkTrackedExpensesToIOU,
    deleteTrackExpense,
    getDeleteTrackExpenseInformation,
    getNavigationUrlAfterTrackExpenseDelete,
    getTrackExpenseInformation,
    hasManualDistanceOverride,
    trackExpense,
    planTrackExpense,
    commitTrackExpense,
    requestMoney,
    planRequestMoney,
    commitRequestMoney,
};

export type {CreateTrackExpenseParams};
