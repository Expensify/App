import FallbackAvatar from '@assets/images/avatars/fallback-avatar.svg';

import defaultGroupAvatars from '@components/Icon/GroupDefaultAvatars';
import defaultWorkspaceAvatars from '@components/Icon/WorkspaceDefaultAvatars';
import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {MoneyRequestAmountInputProps} from '@components/MoneyRequestAmountInput';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';
import type {SearchColumnType} from '@components/Search/types';
import type {TransactionWithOptionalSearchFields} from '@components/TransactionItemRow/types';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import type PolicyData from '@hooks/usePolicyData/types';

import type {PolicyTagList} from '@pages/workspace/tags/types';

import type {ThemeColors} from '@styles/theme/types';

import type {IOUAction, IOUType, OnboardingAccounting} from '@src/CONST';
import CONST from '@src/CONST';
import type {ParentNavigationSummaryParams} from '@src/languages/params';
import type {TranslationPaths} from '@src/languages/types';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {
    BankAccountList,
    Card,
    CardList,
    IntroSelected,
    OnyxInputOrEntry,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyCategory,
    PolicyReportField,
    PolicyTagLists,
    PolicyTags,
    PolicyVendor,
    PolicyVendors,
    Report,
    ReportAction,
    ReportAttributesDerivedValue,
    ReportMetadata,
    ReportNameValuePairs,
    ReportViolationName,
    Rule,
    SearchResults,
    Task,
    Transaction,
    TransactionViolation,
    TransactionViolations,
    ViolationName,
    VisibleReportActions,
    ReportTransactionsAndViolations,
} from '@src/types/onyx';
import type {Attendee, Participant} from '@src/types/onyx/IOU';
import type {OriginalMessageExportedToIntegration} from '@src/types/onyx/OldDotAction';
import type Onboarding from '@src/types/onyx/Onboarding';
import type {ErrorFields, Errors, Icon, PendingAction} from '@src/types/onyx/OnyxCommon';
import type {OriginalMessageMergedReports, OriginalMessageModifiedExpense, PaymentMethodType} from '@src/types/onyx/OriginalMessage';
import type {CurrentUserPersonalDetails, Status, Timezone} from '@src/types/onyx/PersonalDetails';
import type {AllConnectionName, ConnectionName} from '@src/types/onyx/Policy';
import type {NotificationPreference, OutstandingReportsByPolicyID, Participants, Participant as ReportParticipant} from '@src/types/onyx/Report';
import type {Message, OldDotReportAction, ReportActions} from '@src/types/onyx/ReportAction';
import type {PendingChatMember} from '@src/types/onyx/ReportMetadata';
import type {OnyxData} from '@src/types/onyx/Request';
import type {Comment, TransactionChanges, WaypointCollection} from '@src/types/onyx/Transaction';
import type {FileObject} from '@src/types/utils/Attachment';
import type {EmptyObject} from '@src/types/utils/EmptyObject';
import {isEmptyObject, isEmptyValueObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ColorValue} from 'react-native';
import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxInputValue, OnyxUpdate} from 'react-native-onyx';
import type {SvgProps} from 'react-native-svg';
import type {SetRequired, TupleToUnion, ValueOf} from 'type-fest';

/* eslint-disable max-lines */
import {findFocusedRoute} from '@react-navigation/native';
import {Str} from 'expensify-common';
import {deepEqual} from 'fast-equals';
import lodashEscape from 'lodash/escape';
import lodashIntersection from 'lodash/intersection';
import isEmpty from 'lodash/isEmpty';
import isNumber from 'lodash/isNumber';
import mapValues from 'lodash/mapValues';
import lodashMaxBy from 'lodash/maxBy';
import Onyx from 'react-native-onyx';

import type {GuidedSetupData, TaskForParameters} from './actions/Report';
import type {AddCommentOrAttachmentParams} from './API/parameters';
import type {OnboardingCompanySize, OnboardingMessage, OnboardingPurpose, OnboardingTaskLinks} from './buildOnboardingMessages';
import type {FormulaContext, compute as computeFormula, computeWithMetadata as computeFormulaWithMetadata} from './Formula';
import type {PersonalDetailsOnyxUpdate} from './PersonalDetailsUtils';
import type {PolicyPaymentAttribution} from './PolicyPaymentUtils';
import type {LastVisibleMessage} from './ReportActionsUtils';
import type {ReportIDToNameMap} from './ReportIDToNameMapUtils';
import type {AvatarSource} from './UserAvatarUtils';

import {isIntuitEnterpriseSuiteConnection} from './AccountingUtils';
import hasCreditBankAccount from './actions/ReimbursementAccount/hasCreditBankAccount';
import {getAnchorHref, isAttachmentAnchorTag, isOwnAttachmentURL} from './AttachmentAnchorUtils';
import {convertAttendeesToArray, normalizeAttendees} from './AttendeeUtils';
import {getBillPayHistoryActorAccountID, isBillPayHistoryAction} from './BillPayReportActionUtils';
import {isBillReport, shouldHideBillReport} from './BillUtils';
import {buildOnboardingMessagesWithoutManageTeam} from './buildOnboardingMessages';
import {isCardWithPotentialFraud} from './CardUtils';
import {getCategoryGLCode} from './CategoryUtils';
import {convertToDisplayStringEnLocale} from './CurrencyUtils';
import DateUtils from './DateUtils';
import {getEnvironmentURL} from './Environment/Environment';
import {getMicroSecondOnyxErrorWithTranslationKey, isReceiptError} from './ErrorUtils';
import {isSharedProductHost} from './ExperienceCookie';
import getAttachmentDetails from './fileDownload/getAttachmentDetails';
import getBankAccountLastFourDigits from './getBankAccountLastFourDigits';
import getBase62ReportID from './getBase62ReportID';
import isTeachersUnitePolicyID from './isTeachersUnitePolicyID';
import {formatPhoneNumber as formatPhoneNumberPhoneUtils} from './LocalePhoneNumber';
import {translateLocal} from './Localize';
import Log from './Log';
import {isEmailPublicDomain} from './LoginUtils';
import createDynamicRoute from './Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getReportURLForCurrentContext from './Navigation/helpers/getReportURLForCurrentContext';
import getStateFromPath from './Navigation/helpers/getStateFromPath';
import {isFullScreenName} from './Navigation/helpers/isNavigatorName';
import isSearchTopmostFullScreenRoute from './Navigation/helpers/isSearchTopmostFullScreenRoute';
import linkingPrefixes from './Navigation/linkingConfig/prefixes';
import Navigation, {navigationRef} from './Navigation/Navigation';
import {getDBTimeWithSkew, getIsOffline, getServerAnchoredDBTime} from './NetworkState';
import {rand64} from './NumberUtils';
import {getObjectKeys, hasKey, hasOwnKey, isRecord} from './ObjectUtils';
import {isTrackOnboardingChoice} from './OnboardingUtils';
import Parser from './Parser';
import {getParsedMessageWithShortMentions} from './ParsingUtils';
import {getAllPersonalDetailLogins, getAllPersonalDetails, getPersonalDetail} from './PersonalDetailsStore';
import {buildPersonalDetailsUpdate, getAccountIDsByLogins, getLoginByAccountID, getPersonalDetailByEmail, temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {getPolicyReimburserAccountID, getPolicyReimburserEmail} from './PolicyPaymentUtils';
import {
    arePaymentsEnabled,
    canMemberRead as canMemberReadPolicyUtils,
    canMemberWrite as canMemberWritePolicyUtils,
    canCreateExpensesOnPolicy,
    canCreateReportOnPolicy,
    canSendInvoiceFromWorkspace,
    canSubmitOwnReportOnPolicy,
    canSubmitPerDiemExpenseFromWorkspace,
    getActivePolicies,
    getConnectedIntegration,
    getForwardsToAccount,
    getGroupPoliciesWhereReportCanBeCreated,
    getManagerAccountEmail,
    getManagerAccountID,
    getPerDiemCustomUnit,
    getPolicyByCustomUnitID,
    getPolicyRole,
    canAdminPayReport,
    getReimburserEmail,
    getReimbursementChoice,
    getRuleApprovers,
    getSubmitToAccountID,
    getSubmitToEmail,
    getTagGLCode,
    getVendorDisplayName,
    hasDependentTags as hasDependentTagsPolicyUtils,
    hasReadOnlyAllReportsAccess,
    hasDynamicExternalWorkflow,
    isArchivedOrPendingDeletePolicy,
    isArchivedPolicy,
    isExpensifyTeam,
    isGroupPolicy as isGroupPolicyPolicyUtils,
    isGroupPolicyByType,
    isInstantSubmitEnabled,
    isPaidGroupPolicyByType,
    isPerDiemEnabled,
    isPolicyAdmin as isPolicyAdminPolicyUtils,
    isPolicyAuditor,
    isPolicyGuest,
    isPolicyOwner,
    isSubmitAndClose,
    isSubmitPolicy,
    isSubmitterApproveBlockedOnSubmitWorkspace,
    isSubmittingToSelf,
    isWorkflowApprover,
    resolveCurrentTaxCode,
    shouldShowPolicy,
} from './PolicyUtils';
import {
    didMessageMentionCurrentUser,
    formatLastMessageText,
    getActionableJoinRequestPendingReportAction,
    getAllReportActions,
    getCrossBorderReimbursedMessage,
    getElsewherePaymentReportActionMessage,
    getIOUActionForTransactionID,
    getIOUActionsByTransactionID,
    getIOUReportIDFromReportActionPreview,
    getLastVisibleAction,
    getLastVisibleAction as getLastVisibleActionReportActionsUtils,
    getLastVisibleMessage as getLastVisibleMessageActionUtils,
    getLastVisibleMessage as getLastVisibleMessageReportActionsUtils,
    getMergedReportNames,
    getMessageOfOldDotReportAction,
    getMostRecentActiveDEWApproveFailedAction,
    getMostRecentActiveDEWSubmitFailedAction,
    getNumberOfMoneyRequests,
    getOneTransactionThreadReportAction,
    getOneTransactionThreadReportID,
    getOriginalMessage,
    getReportAction,
    getReportActionActorAccountID,
    getReportActionHtml,
    getReportActionMessage as getReportActionMessageReportUtils,
    getReportActionText,
    getSortedReportActions,
    hasPendingDEWApprove,
    isActionableCardFraudAlert,
    isActionableJoinRequestPending,
    isActionableTrackExpense,
    isActionOfType,
    isActionVisibleForUnreadMark,
    isCreatedSupportTicketReportAction,
    isCreatedTaskReportAction,
    isCurrentActionUnread,
    isDeletedAction,
    getVisibleReportActionErrors,
    isDeletedParentAction,
    isDeletedReportPreviewWithError,
    isDynamicExternalWorkflowApproveFailedAction,
    isDynamicExternalWorkflowSubmitFailedAction,
    isExportIntegrationAction,
    isForwardedAction,
    isIntegrationMessageAction,
    isMoneyRequestAction,
    isMovedAction,
    isOlderReportAction,
    isPayAction,
    isPendingRemove,
    isPolicyCopyReportAction,
    isReopenedAction,
    isReportActionUnread,
    isReportActionVisible,
    isReportPreviewAction,
    isRetractedAction,
    isReversedTransaction,
    isSentMoneyReportAction,
    isSplitBillAction as isSplitBillReportAction,
    isSubmittedAction,
    isThreadParentMessage,
    isTrackExpenseAction,
    isTransactionThread,
    isTripPreview,
    isWhisperAction,
    wasActionTakenByCurrentUser,
} from './ReportActionsUtils';
import {getMentionedReportIDs, hasMentionedReportIDs} from './ReportIDToNameMapUtils';
// This cycle import is safe because ReportNameUtils was extracted from ReportUtils to separate report name computation logic.
// The functions imported here are pure utility functions that don't create initialization-time dependencies.
// ReportNameUtils imports helper functions from ReportUtils, and ReportUtils imports name generation functions from ReportNameUtils.
// eslint-disable-next-line import/no-cycle
import {getGroupChatName, getInvoicePayerName, getInvoiceReportName, getReportName} from './ReportNameUtils';
import {isCurrentUserSubmitter as isCurrentUserSubmitterState, isReportManager as isReportManagerState} from './ReportRoles';
import {getReportTransactions} from './ReportTransactions';
import {
    isDoneReportStatus,
    isInvoiceReport as isInvoiceReportState,
    isIOUReport as isIOUReportState,
    isOpenExpenseReport as isOpenExpenseReportState,
    isProcessingReport as isProcessingReportState,
    isSettled as isSettledState,
} from './ReportTypeAndStatus';
import {isTaskCompleted} from './TaskUtils';
import {
    allHavePendingRTERViolation,
    getAmountWithDisplaySign,
    getAttendees,
    getBillable,
    getCardID,
    getCardName,
    getCategory,
    getConvertedAmount,
    getCurrency,
    getDescription,
    getDisplayTransactionWithoutInvalidCommuterExclusion,
    getDistanceInMeters,
    getExchangeRate,
    getFormattedCreated,
    getFormattedPostedDate,
    getMCCForDisplay,
    getMCCGroup,
    getMerchant,
    getMerchantOrDescription,
    getOriginalAmount,
    getOriginalAmountForDisplay,
    getOriginalCurrency,
    getPostedDate,
    getRateID,
    getRecentTransactions,
    getReimbursable,
    getTag,
    getTaxAmount,
    getTaxCode,
    getTaxName,
    getAmount as getTransactionAmount,
    getCreated as getTransactionCreated,
    getTransactionID,
    getTransactionsByID,
    getWaypoints,
    hasAnyTransactionWithoutRTERViolation,
    hasMissingSmartscanFields as hasMissingSmartscanFieldsTransactionUtils,
    hasMissingSmartscanFieldsForRBR,
    hasNonReimbursableTransactions,
    hasNoticeTypeViolation,
    hasOnlyUnsettledExpenses,
    hasReceipt as hasReceiptTransactionUtils,
    hasViolation,
    hasWarningTypeViolation,
    isCorporateCardTransaction,
    isDeletedTransaction,
    isDemoTransaction,
    isDistanceRequest,
    isExpenseValueUnsettled,
    isExpensifyCardTransaction,
    isFailedScanAmountPlaceholder,
    isFetchingWaypointsFromServer,
    isManagedCardTransaction,
    isManualDistanceRequest as isManualDistanceRequestTransactionUtils,
    isMapDistanceRequest,
    isOdometerDistanceRequest,
    isOnHold as isOnHoldTransactionUtils,
    isPayAtEndExpense,
    isPending,
    isPerDiemRequest,
    isReceiptBeingScanned,
    isReceiptScanBlockingEdit,
    isScanning,
    isScanningTransaction,
    isScanRequest as isScanRequestTransactionUtils,
    isTransactionPendingDelete,
    isTransactionOwner,
    isTransactionSubmittable,
    isUnreportedTransactionOwnedByCurrentUser,
} from './TransactionUtils';
import hasCreateFailed from './TransactionUtils/hasCreateFailed';
import translatePronounsKey from './translatePronounsKey';
import {canApproveAnyBooking} from './TravelApprovalUtils';
import {getPathFromURL, isURLOnOrigin} from './Url';
import addTrailingForwardSlash from './UrlUtils';
import {getDefaultAvatarURL} from './UserAvatarUtils';
import {generateAccountID} from './UserUtils';
import ViolationsUtils from './Violations/ViolationsUtils';

type SpendBreakdown = {
    nonReimbursableSpend: number;
    reimbursableSpend: number;
    totalDisplaySpend: number;
};

type OptimisticAddCommentReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT>,
    | 'reportActionID'
    | 'reportID'
    | 'actionName'
    | 'actorAccountID'
    | 'person'
    | 'automatic'
    | 'avatar'
    | 'created'
    | 'message'
    | 'isFirstItem'
    | 'isAttachmentOnly'
    | 'isAttachmentWithText'
    | 'pendingAction'
    | 'shouldShow'
    | 'originalMessage'
    | 'childReportID'
    | 'parentReportID'
    | 'childType'
    | 'childReportName'
    | 'childManagerAccountID'
    | 'childStatusNum'
    | 'childStateNum'
    | 'errors'
    | 'childVisibleActionCount'
    | 'childCommenterCount'
    | 'childLastVisibleActionCreated'
    | 'childOldestFourAccountIDs'
    | 'delegateAccountID'
> & {isOptimisticAction: boolean};

type BuildOptimisticAddCommentReportActionParams = {
    currentUserEmail?: string;
    // TODO: This will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66412
    currentUserAccountID?: number;
    text?: string;
    file?: FileObject;
    actorAccountID?: number;
    createdOffset?: number;
    reportID?: string;
    reportActionID?: string;
    attachmentID?: string;
    additionalAttachments?: Array<{file: FileObject; attachmentID: string}>;
    isHTML?: boolean;
    delegateAccountIDParam: number | undefined;
    /** Anchor `created` to the server clock so it is comparable to Concierge's server-stamped replies. */
    anchorCreatedToServer?: boolean;
    /** Last action's `created` in the report; keeps the anchored `created` monotonic across successive sends. */
    lastActionCreated?: string;
};

type OptimisticReportAction = {
    commentText: string;
    reportAction: OptimisticAddCommentReportAction;
};

type UpdateOptimisticParentReportAction = {
    childVisibleActionCount: number;
    childCommenterCount: number;
    childLastVisibleActionCreated: string;
    childOldestFourAccountIDs: string | undefined;
    childReportNotificationPreference?: NotificationPreference;
};

type OptimisticExpenseReport = Pick<
    Report,
    | 'reportID'
    | 'chatReportID'
    | 'policyID'
    | 'type'
    | 'ownerAccountID'
    | 'managerID'
    | 'currency'
    | 'reportName'
    | 'stateNum'
    | 'statusNum'
    | 'total'
    | 'unheldTotal'
    | 'nonReimbursableTotal'
    | 'unheldNonReimbursableTotal'
    | 'reimbursableTotal'
    | 'unheldReimbursableTotal'
    | 'parentReportID'
    | 'created'
    | 'lastVisibleActionCreated'
    | 'parentReportActionID'
    | 'participants'
    | 'fieldList'
    | 'transactionCount'
>;

type OptimisticNewReport = Pick<
    Report,
    | 'reportID'
    | 'policyID'
    | 'type'
    | 'ownerAccountID'
    | 'reportName'
    | 'stateNum'
    | 'statusNum'
    | 'currency'
    | 'total'
    | 'nonReimbursableTotal'
    | 'reimbursableTotal'
    | 'unheldReimbursableTotal'
    | 'parentReportID'
    | 'created'
    | 'lastVisibleActionCreated'
    | 'parentReportActionID'
    | 'participants'
    | 'managerID'
    | 'pendingFields'
    | 'chatReportID'
    | 'nextStep'
> & {reportName: string};

type BuildOptimisticIOUReportActionParams = {
    type: ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>;
    amount: number;
    currency: string;
    comment: string;
    participants: Participant[];
    transactionID: string;
    paymentType?: PaymentMethodType;
    iouReportID?: string;
    isSettlingUp?: boolean;
    isSendMoneyFlow?: boolean;
    isOwnPolicyExpenseChat?: boolean;
    created?: string;
    linkedExpenseReportAction?: OnyxEntry<ReportAction>;
    payAsBusiness?: boolean;
    bankAccountID?: number | undefined;
    /**
     * Masked number of the bank account the report was actually paid with. Stored on the action so every viewer sees
     * the same account, since the payer's account is not present in every viewer's `bankAccountList` and the policy's
     * ACH account can belong to a different bank account than the one used to pay.
     */
    accountNumber?: string;
    isPersonalTrackingExpense?: boolean;
    reportActionID?: string;
    // TODO: delegateAccountIDParam will be made required when all callers pass the value (https://github.com/Expensify/App/issues/66425)
    delegateAccountIDParam?: number;
    isSubmitterMarkedPaymentReceived?: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

type OptimisticIOUReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'receipt'
    | 'childReportID'
    | 'childVisibleActionCount'
    | 'childCommenterCount'
    | 'delegateAccountID'
>;

type PartialReportAction =
    | OnyxInputOrEntry<ReportAction>
    | Partial<ReportAction>
    | OptimisticIOUReportAction
    | OptimisticApprovedReportAction
    | OptimisticSubmittedReportAction
    | OptimisticConciergeCategoryOptionsAction
    | undefined;

type EditRequestField = ValueOf<typeof CONST.EDIT_REQUEST_FIELD>;

/** The expense types a report offers. REQUEST and SEND are old names of SUBMIT and PAY, and CREATE and SPLIT_EXPENSE are never offered here */
type MoneyRequestOption = Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND | typeof CONST.IOU.TYPE.CREATE | typeof CONST.IOU.TYPE.SPLIT_EXPENSE>;

type ReportRouteParams = {
    reportID: string;
    isSubReportPageRoute: boolean;
};

type ReportOfflinePendingActionAndErrors = {
    reportPendingAction: PendingAction | undefined;
    reportErrors: Errors | null | undefined;
};

type OptimisticApprovedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED>,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticUnapprovedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.UNAPPROVED>,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticSubmittedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED>,
    | 'actionName'
    | 'actorAccountID'
    | 'adminAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticHoldReportAction = Pick<
    ReportAction,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticRejectReportAction = Pick<
    ReportAction,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticReopenedReportAction = Pick<
    ReportAction,
    'actionName' | 'actorAccountID' | 'automatic' | 'avatar' | 'isAttachmentOnly' | 'originalMessage' | 'message' | 'person' | 'reportActionID' | 'shouldShow' | 'created' | 'pendingAction'
>;

type OptimisticRetractedReportAction = Pick<
    ReportAction,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'isAttachmentOnly'
    | 'originalMessage'
    | 'message'
    | 'person'
    | 'reportActionID'
    | 'shouldShow'
    | 'created'
    | 'pendingAction'
    | 'delegateAccountID'
>;

type OptimisticCancelPaymentReportAction = Pick<
    ReportAction,
    'actionName' | 'actorAccountID' | 'message' | 'originalMessage' | 'person' | 'reportActionID' | 'shouldShow' | 'created' | 'pendingAction'
>;

type OptimisticChangeFieldAction = Pick<
    OldDotReportAction & ReportAction,
    'actionName' | 'actorAccountID' | 'originalMessage' | 'person' | 'reportActionID' | 'created' | 'pendingAction' | 'message'
>;

type OptimisticEditedTaskReportAction = Pick<
    ReportAction,
    'reportActionID' | 'actionName' | 'pendingAction' | 'actorAccountID' | 'automatic' | 'avatar' | 'created' | 'shouldShow' | 'message' | 'person' | 'delegateAccountID'
>;

type OptimisticClosedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CLOSED>,
    'actionName' | 'actorAccountID' | 'automatic' | 'avatar' | 'created' | 'message' | 'originalMessage' | 'pendingAction' | 'person' | 'reportActionID' | 'shouldShow'
>;

type OptimisticCardAssignedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED>,
    'actionName' | 'actorAccountID' | 'automatic' | 'avatar' | 'created' | 'message' | 'originalMessage' | 'pendingAction' | 'person' | 'reportActionID' | 'shouldShow'
>;

type OptimisticDismissedViolationReportAction = Pick<
    ReportAction,
    'actionName' | 'actorAccountID' | 'avatar' | 'created' | 'message' | 'originalMessage' | 'person' | 'reportActionID' | 'shouldShow' | 'pendingAction'
>;

type OptimisticCreatedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CREATED>,
    'actorAccountID' | 'automatic' | 'avatar' | 'created' | 'message' | 'person' | 'reportActionID' | 'shouldShow' | 'pendingAction' | 'actionName' | 'delegateAccountID'
>;

type OptimisticConciergeCategoryOptionsAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS>,
    'reportActionID' | 'actionName' | 'actorAccountID' | 'person' | 'automatic' | 'avatar' | 'created' | 'message' | 'pendingAction' | 'shouldShow' | 'originalMessage' | 'errors'
> & {isOptimisticAction: boolean};

type OptimisticRenamedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.RENAMED>,
    'actorAccountID' | 'automatic' | 'avatar' | 'created' | 'message' | 'person' | 'reportActionID' | 'shouldShow' | 'pendingAction' | 'actionName' | 'originalMessage'
>;

type OptimisticRoomDescriptionUpdatedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION>,
    'actorAccountID' | 'created' | 'message' | 'person' | 'reportActionID' | 'pendingAction' | 'actionName' | 'originalMessage'
>;

type OptimisticRoomAvatarUpdatedReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR>,
    'actorAccountID' | 'created' | 'message' | 'person' | 'reportActionID' | 'pendingAction' | 'actionName' | 'originalMessage'
>;

type OptimisticChatReport = Pick<
    Report,
    | 'type'
    | 'chatType'
    | 'chatReportID'
    | 'iouReportID'
    | 'isOwnPolicyExpenseChat'
    | 'isPinned'
    | 'lastActorAccountID'
    | 'lastMessageHtml'
    | 'lastMessageText'
    | 'lastReadTime'
    | 'lastVisibleActionCreated'
    | 'oldPolicyName'
    | 'ownerAccountID'
    | 'pendingFields'
    | 'parentReportActionID'
    | 'parentReportID'
    | 'participants'
    | 'policyID'
    | 'reportID'
    | 'reportName'
    | 'stateNum'
    | 'statusNum'
    | 'visibility'
    | 'description'
    | 'writeCapability'
    | 'avatarUrl'
    | 'invoiceReceiver'
>;

type OptimisticExportIntegrationAction = OriginalMessageExportedToIntegration &
    Pick<
        ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION>,
        'reportActionID' | 'actorAccountID' | 'avatar' | 'created' | 'lastModified' | 'message' | 'person' | 'shouldShow' | 'pendingAction' | 'errors' | 'automatic'
    >;

type OptimisticTaskReportAction = Pick<
    ReportAction,
    | 'reportActionID'
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'created'
    | 'isAttachmentOnly'
    | 'message'
    | 'originalMessage'
    | 'person'
    | 'pendingAction'
    | 'shouldShow'
    | 'isFirstItem'
    | 'previousMessage'
    | 'errors'
    | 'linkMetadata'
    | 'delegateAccountID'
>;

type AnnounceRoomOnyxData = {
    onyxOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_DRAFT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    onyxSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    onyxFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
};

type OptimisticAnnounceChat = {
    announceChatReportID: string;
    announceChatReportActionID: string;
    announceChatData: AnnounceRoomOnyxData;
};

type OptimisticWorkspaceChats = {
    adminsChatReportID: string;
    adminsChatData: OptimisticChatReport;
    adminsReportActionData: Record<string, OptimisticCreatedReportAction>;
    adminsCreatedReportActionID: string;
    expenseChatReportID: string;
    expenseChatData: OptimisticChatReport;
    expenseReportActionData: Record<string, OptimisticCreatedReportAction>;
    expenseCreatedReportActionID: string;
    pendingChatMembers: PendingChatMember[];
};

type OptimisticModifiedExpenseReportAction = Pick<
    ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE>,
    | 'actionName'
    | 'actorAccountID'
    | 'automatic'
    | 'avatar'
    | 'created'
    | 'isAttachmentOnly'
    | 'message'
    | 'originalMessage'
    | 'person'
    | 'pendingAction'
    | 'reportActionID'
    | 'shouldShow'
    | 'delegateAccountID'
> & {reportID?: string};

type BaseOptimisticMoneyRequestEntities = {
    iouReport: Report;
    type: ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>;
    amount: number;
    currency: string;
    comment: string;
    payeeEmail: string;
    participants: Participant[];
    transactionID: string;
    paymentType?: PaymentMethodType;
    isSettlingUp?: boolean;
    isSendMoneyFlow?: boolean;
    isOwnPolicyExpenseChat?: boolean;
    isPersonalTrackingExpense?: boolean;
    existingTransactionThreadReportID?: string;
    linkedTrackedExpenseReportAction?: ReportAction;
    optimisticCreatedReportActionID?: string;
    optimisticIOUCreatedReportActionID?: string;
    reportActionID?: string;
    currentUserAccountID: number;
    // TODO: delegateAccountIDParam will be made required when all callers pass the value (https://github.com/Expensify/App/issues/66425)
    delegateAccountIDParam?: number;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

type OptimisticMoneyRequestEntities = BaseOptimisticMoneyRequestEntities & {shouldGenerateTransactionThreadReport?: boolean};
type OptimisticMoneyRequestEntitiesWithTransactionThreadFlag = BaseOptimisticMoneyRequestEntities & {shouldGenerateTransactionThreadReport: boolean};
type OptimisticMoneyRequestEntitiesWithoutTransactionThreadFlag = BaseOptimisticMoneyRequestEntities;

type OptimisticTaskReport = SetRequired<
    Pick<
        Report,
        | 'reportID'
        | 'created'
        | 'reportName'
        | 'description'
        | 'ownerAccountID'
        | 'participants'
        | 'managerID'
        | 'type'
        | 'chatType'
        | 'parentReportID'
        | 'policyID'
        | 'stateNum'
        | 'statusNum'
        | 'parentReportActionID'
        | 'lastVisibleActionCreated'
        | 'hasParentAccess'
    >,
    'parentReportID'
>;

type TransactionDetails = {
    created: string;
    amount: number;
    attendees: Attendee[] | string;
    taxAmount?: number;
    taxCode?: string;
    taxValue?: string;
    currency: string;
    merchant: string;
    waypoints?: WaypointCollection | string;
    customUnitRateID?: string;
    comment: string;
    category: string;
    reimbursable: boolean;
    billable: boolean;
    tag: string;
    mccGroup?: ValueOf<typeof CONST.MCC_GROUPS>;
    description?: string;
    cardID: number;
    cardName?: string;
    originalAmount: number;
    originalCurrency: string;
    postedDate: string;
    transactionID: string;
    distance?: number;
    odometerStart?: number;
    odometerEnd?: number;
    convertedAmount: number;
    gpsCoordinates?: string;
};

type OptimisticIOUReport = Pick<
    Report,
    | 'type'
    | 'chatReportID'
    | 'currency'
    | 'managerID'
    | 'policyID'
    | 'ownerAccountID'
    | 'participants'
    | 'reportID'
    | 'stateNum'
    | 'statusNum'
    | 'total'
    | 'unheldTotal'
    | 'nonReimbursableTotal'
    | 'unheldNonReimbursableTotal'
    | 'reimbursableTotal'
    | 'unheldReimbursableTotal'
    | 'reportName'
    | 'parentReportID'
    | 'created'
    | 'lastVisibleActionCreated'
    | 'fieldList'
    | 'parentReportActionID'
>;

type OptimisticChangedApproverReportAction = Pick<
    ReportAction,
    'actionName' | 'actorAccountID' | 'avatar' | 'created' | 'message' | 'originalMessage' | 'person' | 'reportActionID' | 'shouldShow' | 'pendingAction' | 'isOptimisticAction'
>;

type DisplayNameWithTooltips = Array<Pick<PersonalDetails, 'accountID' | 'pronouns' | 'displayName' | 'login' | 'avatar'>>;

type CustomIcon = {
    src: IconAsset;
    color?: string;
};

type OptionData = Report &
    Omit<ReportNameValuePairs, 'private_isArchived'> & {
        private_isArchived?: boolean;
    } & {
        text?: string;
        alternateText?: string;
        allReportErrors?: Errors;
        brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS> | '' | null;
        actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;
        actionTargetReportActionID?: string;
        tooltipText?: string | null;
        alternateTextMaxLines?: number;
        boldStyle?: boolean;
        customIcon?: CustomIcon;
        subtitle?: string;
        login?: string;
        accountID?: number;
        pronouns?: string;
        status?: Status | null;
        phoneNumber?: string;
        isUnread?: boolean | null;
        isUnreadWithMention?: boolean | null;
        hasDraftComment?: boolean | null;
        keyForList: string;
        searchText?: string;
        isIOUReportOwner?: boolean | null;
        shouldShowSubscript?: boolean | null;
        isPolicyExpenseChat?: boolean;
        isMoneyRequestReport?: boolean | null;
        isInvoiceReport?: boolean;
        isExpenseRequest?: boolean | null;
        isAllowedToComment?: boolean | null;
        isThread?: boolean | null;
        isTaskReport?: boolean | null;
        parentReportAction?: OnyxEntry<ReportAction>;
        displayNamesWithTooltips?: DisplayNameWithTooltips | null;
        isDefaultRoom?: boolean;
        isInvoiceRoom?: boolean;
        isExpenseReport?: boolean;
        isDM?: boolean;
        isOptimisticPersonalDetail?: boolean;
        selected?: boolean;
        isOptimisticAccount?: boolean;
        isSelected?: boolean;
        descriptiveText?: string;
        notificationPreference?: NotificationPreference | null;
        isDisabled?: boolean | null;
        name?: string | null;
        isSelfDM?: boolean;
        isOneOnOneChat?: boolean;
        reportID?: string;
        enabled?: boolean;
        code?: string;
        transactionThreadReportID?: string | null;
        shouldShowAmountInput?: boolean;
        amountInputProps?: MoneyRequestAmountInputProps;
        tabIndex?: 0 | -1;
        isConciergeChat?: boolean;
        isConciergeThread?: boolean;
        isBold?: boolean;
        lastIOUCreationDate?: string;
        isChatRoom?: boolean;
        participantsList?: PersonalDetails[];
        icons?: Icon[];
        iouReportAmount?: number;
        displayName?: string;
        firstName?: string;
        lastName?: string;
        avatar?: AvatarSource;
        timezone?: Timezone;
    };

type OnyxDataTaskAssigneeChat = {
    optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>>;
    successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> | PersonalDetailsOnyxUpdate>;
    failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> | PersonalDetailsOnyxUpdate>;
    optimisticAssigneeAddComment?: OptimisticReportAction;
    optimisticChatCreatedReportAction?: OptimisticCreatedReportAction;
};

type GetTaskAssigneeChatOnyxDataParams = {
    accountID: number;
    assigneeAccountID: number;
    taskReportID: string;
    assigneeChatReportID: string;
    parentReportID: string | undefined;
    title: string;
    assigneeChatReport: OnyxEntry<Report>;
    currentUserEmail: string;
    currentUserAccountID: number;
    delegateAccountID: number | undefined;
    isOptimisticAssigneeChatReport?: boolean;
};

type Ancestor = {
    report: Report;
    reportAction: ReportAction;
    shouldDisplayNewMarker: boolean;
};

type MissingPaymentMethod = ValueOf<typeof CONST.MISSING_PAYMENT_METHODS>;

type OutstandingChildRequest = {
    hasOutstandingChildRequest?: boolean;
};

type ParsingDetails = {
    reportID?: string;
    policyID?: string;
};

type NonHeldAndFullAmount = {
    nonHeldAmount: string;
    fullAmount: string;
    /**
     * nonHeldAmount is valid if not negative;
     * It can be negative if the unheld transaction comes from the current user
     */
    hasValidNonHeldAmount: boolean;
};

type Thread = {
    parentReportID: string;
    parentReportActionID: string;
} & Report;

type SelfDMParameters = {
    reportID?: string;
    createdReportActionID?: string;
};

type GetPolicyNameBaseParams = {
    report: OnyxInputOrEntry<Report>;
    policy?: OnyxInputOrEntry<Policy>;
    policies?: Policy[];
    reports?: Report[];
};

type GetPolicyNameParams = GetPolicyNameBaseParams & ({returnEmptyIfNotFound: true} | {returnEmptyIfNotFound?: false; unavailableTranslation: string});

type ReportStatus = ValueOf<typeof CONST.SEARCH.STATUS.EXPENSE>;

type GetReportStatusParams = {
    stateNum?: number;
    statusNum?: number;
    isDeleted?: boolean;
    translate: LocaleContextProps['translate'];
};

type BuildOptimisticExpenseReportParams = {
    chatReportID: string | undefined;
    policyID: string | undefined;
    payeeAccountID: number;
    total: number;
    currency: string;
    isASAPSubmitBetaEnabled: boolean;
    nonReimbursableTotal?: number;
    parentReportActionID?: string;
    optimisticIOUReportID?: string;
    reportTransactions?: Record<string, Transaction>;
    createdTimestamp?: string;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins?: PersonalDetailsByLogin;
    /** Keeps the optimistic report open when auto-submit is deferred for an earlier item in a batch. */
    shouldDeferAutoSubmit?: boolean;
    /** Draft of the workspace, used for the report state when the workspace itself isn't saved yet. Remove optional when all callers pass it. Tracked in https://github.com/Expensify/App/issues/108337 */
    policyDraft?: OnyxEntry<Policy>;
};

type ReportByPolicyMap = Record<string, OnyxCollection<Report>>;

let deprecatedCurrentUserEmail: string | undefined;
let deprecatedCurrentUserPrivateDomain: string | undefined;
let deprecatedCurrentUserAccountID: number | undefined;
let deprecatedIsAnonymousUser = false;

let environmentURL: string;
getEnvironmentURL().then((url: string) => (environmentURL = url));

/**
 * Fallback title field used when a policy has an empty fieldList (matches OldDot behavior).
 */
const FALLBACK_TITLE_FIELD: PolicyReportField = {
    fieldID: CONST.REPORT_FIELD_TITLE_FIELD_ID,
    name: CONST.POLICY.DEFAULT_FIELD_LIST_NAME,
    type: CONST.REPORT_FIELD_TYPES.TEXT,
    defaultValue: CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME,
    deletable: true,
    target: CONST.POLICY.DEFAULT_FIELD_LIST_TARGET,
    values: [],
    keys: [],
    externalIDs: [],
    disabledOptions: [],
    orderWeight: 0,
    isTax: false,
};

const defaultAvatarBuildingIconTestID = 'SvgDefaultAvatarBuilding Icon';
Onyx.connect({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        // When signed out, val is undefined
        if (!value) {
            return;
        }

        deprecatedCurrentUserEmail = value.email;
        deprecatedCurrentUserAccountID = value.accountID;
        deprecatedIsAnonymousUser = value.authTokenType === CONST.AUTH_TOKEN_TYPES.ANONYMOUS;
        deprecatedCurrentUserPrivateDomain = isEmailPublicDomain(deprecatedCurrentUserEmail ?? '') ? '' : Str.extractEmailDomain(deprecatedCurrentUserEmail ?? '');
    },
});

let deprecatedAllReportsDraft: OnyxCollection<Report>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT_DRAFT,
    callback: (value) => (deprecatedAllReportsDraft = value),
});

let allPolicies: OnyxCollection<Policy>;
let policiesArray: Policy[] = [];
Onyx.connect({
    key: ONYXKEYS.COLLECTION.POLICY,
    callback: (value) => {
        allPolicies = value;
        policiesArray = Object.values(value ?? {}).filter((policy): policy is Policy => !!policy);
    },
});

let deprecatedAllPolicyDrafts: OnyxCollection<Policy>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.POLICY_DRAFTS,
    callback: (value) => (deprecatedAllPolicyDrafts = value),
});

let deprecatedAllReports: OnyxCollection<Report>;
let deprecatedReportsByPolicyID: ReportByPolicyMap;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        deprecatedAllReports = value;

        if (!value) {
            return;
        }

        deprecatedReportsByPolicyID = {};
        for (const reportID of Object.keys(value)) {
            const report = value[reportID];
            if (!report) {
                continue;
            }

            // Get all reports, which are the ones that are:
            // - Owned by the same user
            // - Are either open or submitted
            // - Belong to the same workspace
            if (report.policyID && report.ownerAccountID === deprecatedCurrentUserAccountID && (report.stateNum ?? 0) <= 1) {
                const reportsForPolicy = deprecatedReportsByPolicyID[report.policyID] ?? {};
                reportsForPolicy[reportID] = report;
                deprecatedReportsByPolicyID[report.policyID] = reportsForPolicy;
            }
        }
    },
});

let allReportActions: OnyxCollection<ReportActions>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    callback: (actions) => {
        if (!actions) {
            return;
        }
        allReportActions = actions;
    },
});

let allReportMetadata: OnyxCollection<ReportMetadata>;
const allReportMetadataKeyValue: Record<string, ReportMetadata> = {};
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT_METADATA,
    callback: (value) => {
        if (!value) {
            return;
        }
        allReportMetadata = value;

        for (const [reportID, reportMetadata] of Object.entries(value)) {
            if (!reportMetadata) {
                continue;
            }

            const [, id] = reportID.split('_');
            allReportMetadataKeyValue[id] = reportMetadata;
        }
    },
});

// See findLastAccessedReport — non-UI, module-scoped intentionally.
let allReportLastVisitTimes: Record<string, string> = {};
Onyx.connectWithoutView({
    key: ONYXKEYS.REPORT_LAST_VISIT_TIMES,
    callback: (value) => {
        allReportLastVisitTimes = value ?? {};
    },
});

let onboarding: OnyxEntry<Onboarding>;
Onyx.connect({
    key: ONYXKEYS.NVP_ONBOARDING,
    callback: (value) => (onboarding = value),
});

let delegateEmail = '';
Onyx.connect({
    key: ONYXKEYS.ACCOUNT,
    callback: (value) => {
        delegateEmail = value?.delegatedAccess?.delegate ?? '';
    },
});

let cachedSelfDMReportID: OnyxEntry<string>;
Onyx.connect({
    key: ONYXKEYS.SELF_DM_REPORT_ID,
    callback: (value) => (cachedSelfDMReportID = value),
});

let hiddenTranslation = '';

Onyx.connect({
    key: ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING,
    callback: (value) => {
        if (value ?? true) {
            return;
        }
        hiddenTranslation = translateLocal('common.hidden');
    },
});

function getCurrentUserAvatar(): AvatarSource | undefined {
    return getPersonalDetail(deprecatedCurrentUserAccountID)?.avatar;
}

function getCurrentUserDisplayNameOrEmail(): string | undefined {
    return getPersonalDetail(deprecatedCurrentUserAccountID)?.displayName ?? deprecatedCurrentUserEmail;
}

function getChatType(report: OnyxInputOrEntry<Report> | Participant): ValueOf<typeof CONST.REPORT.CHAT_TYPE> | undefined {
    return report?.chatType;
}

type GetReportOrDraftReportParams = {
    /** The report to resolve */
    reportID: string | undefined;

    /** Reports from a search snapshot, checked ahead of Onyx */
    searchReports?: Array<OnyxEntry<Report>>;

    /** Returned when nothing else resolves */
    fallbackReport?: Report;

    /**
     * The report's REPORT_DRAFT entry. Pass an empty object to mean "checked, this report has no draft".
     * Only the chats of a workspace that is still being created and the optimistic chats of the share flow are ever
     * written to REPORT_DRAFT, so an expense report, an IOU report or a transaction thread always passes an empty object.
     */
    // TODO: Remove optional (?) once all callers are updated in follow-up PRs of https://github.com/Expensify/App/issues/66414
    reportDraft?: OnyxEntry<Report> | EmptyObject;

    /** The report itself, when the caller already has it */
    report?: OnyxEntry<Report>;
};

/**
 * Get the report or draft report given a reportID
 */
function getReportOrDraftReport({reportID, searchReports, fallbackReport, reportDraft, report}: GetReportOrDraftReportParams): OnyxEntry<Report> {
    const searchReport = searchReports?.find((searchItem) => searchItem?.reportID === reportID);
    const onyxReport = report ?? deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    // TODO: Remove shouldSkipDraft and deprecatedAllReportsDraft fallback once all callers are migrated (https://github.com/Expensify/App/issues/66414).
    const shouldSkipDraft = reportDraft !== undefined && isEmptyObject(reportDraft);
    const resolvedDraft = shouldSkipDraft ? undefined : ((reportDraft as OnyxEntry<Report>) ?? deprecatedAllReportsDraft?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`]);
    return searchReport ?? onyxReport ?? resolvedDraft ?? fallbackReport;
}

/**
 * True when an optimistic op set `pendingFields.total` (any pending action). Truthy so a future ADD/DELETE
 * marker isn't silently treated as "trustworthy" — matches the readers in Transaction.ts and SearchUIUtils.
 */
function isReportTotalPending(report: OnyxInputOrEntry<Report>): boolean {
    return !!report?.pendingFields?.total;
}

/**
 * @private
 */
function isSearchReportArray(object: Report[] | OnyxCollection<Report>): object is Report[] {
    if (!Array.isArray(object)) {
        return false;
    }
    const firstItem = object.at(0);
    return firstItem !== undefined && 'private_isArchived' in firstItem;
}

/**
 * @private
 * Returns the report
 */
function getReport(reportID: string, reports: Report[] | OnyxCollection<Report>): OnyxEntry<Report> | Report {
    if (isSearchReportArray(reports)) {
        reports?.find((report) => report.reportID === reportID);
    } else {
        return reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    }
}

/**
 * Returns the parentReport if the given report is a thread
 */
function getParentReport(report: OnyxEntry<Report>): OnyxEntry<Report> {
    if (!report?.parentReportID) {
        return undefined;
    }
    return getReport(report.parentReportID, deprecatedAllReports);
}

/**
 * Returns the appropriate report to use for display.
 * For invoice chat threads, returns the parent invoice report.
 * For other cases, returns the provided report.
 */
function getReportForHeader(report: OnyxEntry<Report>, parentReport: OnyxEntry<Report>): OnyxEntry<Report> {
    const isParentInvoiceAndIsChatThread = isChatThread(report) && isInvoiceReport(parentReport);
    return isParentInvoiceAndIsChatThread ? parentReport : report;
}

/**
 * Returns the root parentReport if the given report is nested.
 * Uses recursion to iterate any depth of nested reports.
 */

function getRootParentReport({
    report,
    reports,
    visitedReportIDs = new Set<string>(),
}: {
    report: OnyxEntry<Report>;

    reports?: Report[];
    visitedReportIDs?: Set<string>;
}): OnyxEntry<Report> {
    if (!report) {
        return undefined;
    }

    // Returns the current report as the root report, because it does not have a parentReportID
    if (!report?.parentReportID) {
        return report;
    }

    // Detect and prevent an infinite loop caused by a cycle in the ancestry. This should normally
    // never happen
    if (visitedReportIDs.has(report.reportID)) {
        Log.alert('Report ancestry cycle detected.', {reportID: report.reportID, ancestry: Array.from(visitedReportIDs)});
        return undefined;
    }
    visitedReportIDs.add(report.reportID);

    const parentReport = getReportOrDraftReport({reportID: report?.parentReportID, searchReports: reports});

    // Runs recursion to iterate a parent report
    return getRootParentReport({report: !isEmptyObject(parentReport) ? parentReport : undefined, visitedReportIDs, reports});
}

/**
 * Returns the policy of the report
 * @deprecated Get the data straight from Onyx - This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
 */
function getPolicy(policyID: string | undefined): OnyxEntry<Policy> {
    if (!allPolicies || !policyID) {
        return undefined;
    }
    return allPolicies[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
}

/**
 * Get the policy type from a given report
 * @param policies must have Onyxkey prefix (i.e 'policy_') for keys
 */
function getPolicyType(report: OnyxInputOrEntry<Report>, policies: OnyxCollection<Policy>): string {
    return policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]?.type ?? '';
}

/**
 * Get the policy name from a given report
 *
 * Callers pass their own `unavailableTranslation` (the "Unavailable workspace" copy) for the case where no policy resolves, unless they
 * pass `returnEmptyIfNotFound`. Builders that persist their output pass the English literal, everything else passes `translate('workspace.common.unavailable')`.
 */
function getPolicyName(params: GetPolicyNameParams): string {
    const {report, policy, policies, reports} = params;
    const noPolicyFound = params.returnEmptyIfNotFound ? '' : params.unavailableTranslation;
    const parentReport = report ? getRootParentReport({report, reports}) : undefined;

    // A caller that explicitly passes `policy` (e.g. a draft workspace's policy from getReportOption) can resolve a name
    // even for a user with no persisted policies, so don't bail in that case.
    if ((!report?.policyName && !parentReport?.policyName && isEmptyObject(policy) && isEmptyObject(policies) && isEmptyObject(allPolicies)) || isEmptyObject(report)) {
        return noPolicyFound;
    }
    const finalPolicy = (() => {
        if (isEmptyObject(policy)) {
            if (policies) {
                return policies.find((p) => p.id === report.policyID);
            }
            return allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];
        }
        return policy ?? policies?.find((p) => p.id === report.policyID);
    })();

    // Rooms send back the policy name with the reportSummary,
    // since they can also be accessed by people who aren't in the workspace
    const policyName = finalPolicy?.name || report?.policyName || report?.oldPolicyName || parentReport?.policyName || parentReport?.oldPolicyName || noPolicyFound;

    return policyName;
}

/**
 * Returns the concatenated title for the PrimaryLogins of a report
 */
function getReportParticipantsTitle(accountIDs: number[]): string {
    // Somehow it's possible for the logins coming from report.participantAccountIDs to contain undefined values so we use .filter(Boolean) to remove them.
    return accountIDs.filter(Boolean).join(', ');
}

/**
 * Checks if a report is a chat report.
 */
function isChatReport(report: OnyxEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.CHAT;
}

function isInvoiceReport(report: OnyxInputOrEntry<Report>): boolean {
    return isInvoiceReportState(report);
}

function isFinancialReportsForBusinesses(report: OnyxEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.EXPENSE || report?.type === CONST.REPORT.TYPE.BILL || report?.type === CONST.REPORT.TYPE.INVOICE;
}

/**
 * Checks if a report is an Expense report.
 */
function isExpenseReport(reportOrID: OnyxInputOrEntry<Report> | string): boolean {
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, deprecatedAllReports) ?? null) : reportOrID;
    return report?.type === CONST.REPORT.TYPE.EXPENSE;
}

/**
 * Checks if a report is an expense report or a bill. A bill stores its expenses like an expense report, and its
 * approver approves it like one.
 */
function isExpenseOrBillReport(report: OnyxInputOrEntry<Report>): boolean {
    return isExpenseReport(report) || isBillReport(report);
}

/**
 * Checks if a report is an IOU report using report or reportID
 */
function isIOUReport(reportOrID: OnyxInputOrEntry<Report> | string): boolean {
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, deprecatedAllReports) ?? null) : reportOrID;
    return isIOUReportState(report);
}

/**
 * Checks if a report is an IOU report using report
 */
function isIOUReportUsingReport(report: OnyxEntry<Report>): report is Report {
    return report?.type === CONST.REPORT.TYPE.IOU;
}

/**
 * Checks if a report is a task report.
 */
function isTaskReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.TASK;
}

function isSupportTicket(report: OnyxInputOrEntry<Report>): boolean {
    return report?.type === CONST.REPORT.TYPE.SUPPORT_TICKET;
}

function isResolvedSupportTicket(report: OnyxInputOrEntry<Report>, parentReportAction?: OnyxEntry<ReportAction>): boolean {
    if (!report) {
        return (
            parentReportAction?.childType === CONST.REPORT.TYPE.SUPPORT_TICKET &&
            parentReportAction.childStateNum === CONST.REPORT.STATE_NUM.APPROVED &&
            parentReportAction.childStatusNum === CONST.REPORT.STATUS_NUM.CLOSED
        );
    }

    return isSupportTicket(report) && report.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
}

/**
 * Checks if a task has been cancelled
 * When a task is deleted, the parentReportAction is updated to have a isDeletedParentAction deleted flag
 * This is because when you delete a task, we still allow you to chat on the report itself
 * There's another situation where you don't have access to the parentReportAction (because it was created in a chat you don't have access to)
 * In this case, we have added the key to the report itself
 */
function isCanceledTaskReport(report: OnyxInputOrEntry<Report>, parentReportAction: OnyxInputOrEntry<ReportAction> = null): boolean {
    if (!isEmptyObject(parentReportAction) && (getReportActionMessageReportUtils(parentReportAction)?.isDeletedParentAction ?? false)) {
        return true;
    }

    if (!isEmptyObject(report) && report?.isDeletedParentAction) {
        return true;
    }

    return false;
}

/**
 * Checks if a report is an open task report.
 *
 * @param parentReportAction - The parent report action of the report (Used to check if the task has been canceled)
 */
function isOpenTaskReport(report: OnyxInputOrEntry<Report>, parentReportAction: OnyxInputOrEntry<ReportAction> = null): boolean {
    return (
        isTaskReport(report) && !isCanceledTaskReport(report, parentReportAction) && report?.stateNum === CONST.REPORT.STATE_NUM.OPEN && report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN
    );
}

/**
 * Checks if a report is a completed task report.
 */
function isCompletedTaskReport(report: OnyxEntry<Report>): boolean {
    return isTaskReport(report) && report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report?.statusNum === CONST.REPORT.STATUS_NUM.APPROVED;
}

/**
 * Checks if the current user is the manager of the supplied report
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isReportManager(report: OnyxEntry<Report>, currentUserAccountID?: number): boolean {
    return isReportManagerState(report, currentUserAccountID ?? deprecatedCurrentUserAccountID);
}

/**
 * Checks if the supplied report has been approved
 */
function isReportApproved({report, parentReportAction = undefined}: {report: OnyxInputOrEntry<Report>; parentReportAction?: OnyxEntry<ReportAction> | undefined}): boolean {
    if (!report) {
        return parentReportAction?.childStateNum === CONST.REPORT.STATE_NUM.APPROVED && parentReportAction?.childStatusNum === CONST.REPORT.STATUS_NUM.APPROVED;
    }
    return report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report?.statusNum === CONST.REPORT.STATUS_NUM.APPROVED;
}

/**
 * Checks if the supplied report has been manually reimbursed
 */
function isReportManuallyReimbursed(report: OnyxEntry<Report>): boolean {
    return report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report?.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;
}

/**
 * Checks if the supplied report is an expense report in Open state and status.
 */
function isOpenExpenseReport(report: OnyxInputOrEntry<Report>): boolean {
    return isOpenExpenseReportState(report);
}

/**
 * A whole-report rejection doesn't add a violation to the report's transactions - it's a report-level
 * state (nextStep, set when the last action is REJECTED_TO_SUBMITTER) rather than a TransactionViolations entry.
 */
function hasReportBeenRejectedToSubmitter(report: OnyxEntry<Report>): boolean {
    return report?.stateNum === CONST.REPORT.STATE_NUM.OPEN && report?.nextStep?.messageKey === CONST.NEXT_STEP.MESSAGE_KEY.REJECTED_REPORT;
}

/**
 * Checks if the supplied report has a member with the array passed in params.
 */
function hasParticipantInArray(report: OnyxEntry<Report>, memberAccountIDs: number[]) {
    if (!report?.participants) {
        return false;
    }

    const memberAccountIDsSet = new Set(memberAccountIDs);

    for (const accountID in report.participants) {
        if (memberAccountIDsSet.has(Number(accountID))) {
            return true;
        }
    }

    return false;
}

/**
 * Whether the Money Request report is settled
 */
function isSettled(reportOrID: OnyxInputOrEntry<Report> | string | undefined, reports?: Report[] | OnyxCollection<Report>): boolean {
    if (!reportOrID) {
        return false;
    }
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, reports ?? deprecatedAllReports) ?? null) : reportOrID;
    return isSettledState(report);
}

/**
 * Whether the current user is the submitter of the report
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isCurrentUserSubmitter(report: OnyxEntry<Report>, currentUserAccountID?: number): boolean {
    return isCurrentUserSubmitterState(report, currentUserAccountID ?? deprecatedCurrentUserAccountID);
}

/**
 * Returns the effective submitter account ID for a report.
 * A bill uses the vendor who sent the linked invoice rather than the bill receiver.
 */
function getEffectiveSubmitter(report: OnyxInputOrEntry<Report>): number | undefined {
    if (isBillReport(report)) {
        return report?.billSenderAccountID && report.billSenderAccountID !== CONST.DEFAULT_NUMBER_ID ? report.billSenderAccountID : undefined;
    }
    return report?.ownerAccountID;
}

/**
 * Whether the current user is the effective submitter of the report.
 */
function isCurrentUserEffectiveSubmitter(report: OnyxInputOrEntry<Report>, currentUserAccountID?: number): boolean {
    const effectiveSubmitterAccountID = getEffectiveSubmitter(report);
    return effectiveSubmitterAccountID !== undefined && (currentUserAccountID ?? deprecatedCurrentUserAccountID) === effectiveSubmitterAccountID;
}

/**
 * Whether the provided report is an Admin room
 */
function isAdminRoom(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.POLICY_ADMINS;
}

/**
 * Whether the provided report is an Admin-only posting room
 */
function isAdminsOnlyPostingRoom(report: OnyxEntry<Report>): boolean {
    return report?.writeCapability === CONST.REPORT.WRITE_CAPABILITIES.ADMINS;
}

/**
 * Whether the provided report is a Announce room
 */
function isAnnounceRoom(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE;
}

/**
 * Whether the provided report is a default room
 */
function isDefaultRoom(report: OnyxEntry<Report>): boolean {
    return CONST.DEFAULT_POLICY_ROOM_CHAT_TYPES.some((type) => type === getChatType(report));
}

/**
 * Whether the provided report is a Domain room
 */
function isDomainRoom(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.DOMAIN_ALL;
}

/**
 * Whether the provided report is a user created policy room
 */
function isUserCreatedPolicyRoom(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.POLICY_ROOM;
}

/**
 * Whether the provided report is a Policy Expense chat.
 */
function isPolicyExpenseChat(option: OnyxInputOrEntry<Report> | OptionData | Participant): boolean {
    return getChatType(option) === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT || !!(option && typeof option === 'object' && 'isPolicyExpenseChat' in option && option.isPolicyExpenseChat);
}

function isInvoiceRoom(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.INVOICE;
}

function isInvoiceRoomWithID(reportID?: string): boolean {
    if (!reportID) {
        return false;
    }
    const report = getReport(reportID, deprecatedAllReports);
    return isInvoiceRoom(report);
}

/**
 * Checks if a report is a completed task report.
 */
function isTripRoom(report: OnyxEntry<Report>): boolean {
    return isChatReport(report) && getChatType(report) === CONST.REPORT.CHAT_TYPE.TRIP_ROOM;
}

function isIndividualInvoiceRoom(report: OnyxEntry<Report>): boolean {
    return isInvoiceRoom(report) && report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL;
}

function isBusinessInvoiceRoom(reportOrID: OnyxEntry<Report> | string): boolean {
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, deprecatedAllReports) ?? null) : reportOrID;
    return !isEmptyObject(report) && isInvoiceRoom(report) && report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS;
}

/**
 * Returns the policyID of the invoice receiver when the receiver is a business, otherwise undefined.
 */
function getInvoiceReceiverPolicyID(report: OnyxEntry<Report>): string | undefined {
    return report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS ? report.invoiceReceiver.policyID : undefined;
}

/**
 * Returns the personal details of the invoice receiver when the receiver is an individual, otherwise undefined.
 */
function getInvoiceReceiverPersonalDetail(report: OnyxEntry<Report>, personalDetailsList: OnyxEntry<PersonalDetailsList>): OnyxEntry<PersonalDetails> | null {
    const invoiceReceiver = report?.invoiceReceiver;
    return invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL ? personalDetailsList?.[invoiceReceiver.accountID] : undefined;
}

function isCurrentUserInvoiceReceiver(report: OnyxEntry<Report>, currentUserAccountID: number | undefined): boolean {
    if (report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
        return currentUserAccountID === report.invoiceReceiver.accountID;
    }

    if (report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS) {
        // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
        const policy = getPolicy(report.invoiceReceiver.policyID);
        return isPolicyAdminPolicyUtils(policy);
    }

    return false;
}

/**
 * Whether the report belongs to a paid policy (Collect/Control) only. Report-based counterpart of
 * `PolicyUtils.isPaidGroupPolicy`. For group-feature gating use `isReportInGroupPolicy` instead,
 * otherwise Submit workspaces are wrongly excluded.
 */
function isPaidGroupPolicy(report: OnyxEntry<Report>): boolean {
    const policyType = getPolicyType(report, allPolicies);
    return policyType === CONST.POLICY.TYPE.CORPORATE || policyType === CONST.POLICY.TYPE.TEAM;
}

/**
 * Whether the provided report belongs to a group policy (Collect, Control, or Submit) and is an expense report.
 * Use for report-field-style features that Submit workspaces also support, so the free Submit plan isn't
 * incorrectly excluded.
 */
function isGroupPolicyExpenseReport(report: OnyxEntry<Report>, policyType: string | undefined): boolean {
    return isExpenseReport(report) && isGroupPolicyByType(policyType);
}

/**
 * Checks if a report is an expense report or a bill on a group policy. Their report history pages show the same steps.
 */
function isGroupPolicyExpenseOrBillReport(report: OnyxEntry<Report>, policyType: string | undefined): boolean {
    return isExpenseOrBillReport(report) && isGroupPolicyByType(policyType);
}

/**
 * Checks if the supplied report is an invoice report in Open state and status.
 */
function isOpenInvoiceReport(report: OnyxEntry<Report>): boolean {
    return isInvoiceReport(report) && report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN;
}

/**
 * Whether the provided report is a chat room
 */
function isChatRoom(report: OnyxEntry<Report>): boolean {
    return isUserCreatedPolicyRoom(report) || isDefaultRoom(report) || isInvoiceRoom(report) || isTripRoom(report);
}

/**
 * Whether the provided report is a public room
 */
function isPublicRoom(report: OnyxEntry<Report>): boolean {
    return report?.visibility === CONST.REPORT.VISIBILITY.PUBLIC || report?.visibility === CONST.REPORT.VISIBILITY.PUBLIC_ANNOUNCE;
}

/**
 * Whether the provided report is a public announce room
 */
function isPublicAnnounceRoom(report: OnyxEntry<Report>): boolean {
    return report?.visibility === CONST.REPORT.VISIBILITY.PUBLIC_ANNOUNCE;
}

/**
 * If the report is a policy expense, the route should be for adding bank account for that policy
 * else since the report is a personal IOU, the route should be for personal bank account.
 */
function getBankAccountRoute(report: OnyxEntry<Report>, areInvoicesEnabled: boolean | undefined): Route {
    if (isPolicyExpenseChat(report)) {
        return ROUTES.BANK_ACCOUNT_WITH_STEP_TO_OPEN.getRoute({policyID: report?.policyID, backTo: Navigation.getActiveRoute()});
    }

    if (isInvoiceRoom(report) && report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.BUSINESS) {
        if (areInvoicesEnabled) {
            return ROUTES.WORKSPACE_INVOICES.getRoute(report?.invoiceReceiver?.policyID);
        }
    }

    return ROUTES.SETTINGS_ADD_BANK_ACCOUNT.getRoute();
}

/**
 * Check if personal detail of accountID is empty or optimistic data
 * TODO: Remove this function in Phase B, once callers pass personal details explicitly. See https://github.com/Expensify/App/issues/66413.
 */
function isOptimisticPersonalDetail(accountID: number): boolean {
    const personalDetail = getPersonalDetail(accountID);
    return isEmptyObject(personalDetail) || !!personalDetail?.isOptimisticPersonalDetail;
}

/**
 * Checks if a report is a task report from a policy expense chat.
 */
function isWorkspaceTaskReport(report: OnyxEntry<Report>): boolean {
    if (!isTaskReport(report)) {
        return false;
    }
    const parentReport = report?.parentReportID ? getReport(report?.parentReportID, deprecatedAllReports) : undefined;
    return isPolicyExpenseChat(parentReport);
}

/**
 * Returns true if report has a parent
 */
function isThread(report: OnyxInputOrEntry<Report>): report is Thread {
    return !!(report?.parentReportID && report?.parentReportActionID);
}

/**
 * Returns reportActions filtered to only policy expense chat reports (non-thread).
 */
function getAllPolicyExpenseChatReportActions(reports: OnyxCollection<Report>, reportActions: OnyxCollection<ReportActions>) {
    const filteredReportActions: Record<string, ReportActions> = {};
    for (const report of Object.values(reports ?? {})) {
        if (!report?.reportID || !isPolicyExpenseChat(report) || isThread(report)) {
            continue;
        }
        const key = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`;
        const actions = reportActions?.[key];
        if (actions) {
            filteredReportActions[key] = actions;
        }
    }

    return filteredReportActions;
}

/**
 * Returns true if report is of type chat and has a parent and is therefore a Thread.
 */
function isChatThread(report: OnyxInputOrEntry<Report>): report is Thread {
    return isThread(report) && report?.type === CONST.REPORT.TYPE.CHAT;
}

function isDM(report: OnyxEntry<Report>): boolean {
    return isChatReport(report) && !getChatType(report) && !isThread(report);
}

function isSelfDM(report: OnyxInputOrEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.SELF_DM;
}

function isGroupChat(report: OnyxEntry<Report> | Partial<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.GROUP;
}

/**
 * Whether the current user can invite new members to the report from its members page.
 *
 * Any member of a group chat can invite. On an expense report an invited member gains visibility of every expense on it,
 * so inviting is limited to the submitter and policy admins, and only while the report is still open.
 * On an open support ticket, only the customer and assigned support rep can invite.
 */
function canInviteMembersToReport(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, isReportArchived: boolean, currentUserAccountID?: number): boolean {
    if (isReportArchived) {
        return false;
    }
    if (isSupportTicket(report)) {
        return isOpenReport(report) && !!currentUserAccountID && (report?.ownerAccountID === currentUserAccountID || report?.managerID === currentUserAccountID);
    }
    if (isGroupChat(report)) {
        return true;
    }
    if (!isOpenExpenseReport(report)) {
        return false;
    }
    return isCurrentUserSubmitter(report, currentUserAccountID) || isPolicyAdminPolicyUtils(policy);
}

/** Whether the assigned support rep can remove a participant from an open ticket. */
function canRemoveSupportTicketParticipant(report: OnyxEntry<Report>, isReportArchived: boolean, currentUserAccountID: number | undefined, targetAccountID: number): boolean {
    return (
        isSupportTicket(report) &&
        !isReportArchived &&
        isOpenReport(report) &&
        !!currentUserAccountID &&
        report?.managerID === currentUserAccountID &&
        targetAccountID !== report.ownerAccountID &&
        targetAccountID !== report.managerID
    );
}

/**
 * Only returns true if this is the Expensify DM report.
 *
 * Note that this chat is no longer used for new users. We still need this function for users who have this chat.
 */
function isSystemChat(report: OnyxEntry<Report>): boolean {
    return getChatType(report) === CONST.REPORT.CHAT_TYPE.SYSTEM;
}

function getDefaultNotificationPreferenceForReport(report: OnyxEntry<Report>): ValueOf<typeof CONST.REPORT.NOTIFICATION_PREFERENCE> {
    if (isAnnounceRoom(report)) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;
    }
    if (isPublicRoom(report)) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY;
    }
    if (!getChatType(report) || isGroupChat(report)) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;
    }
    if (isAdminRoom(report) || isPolicyExpenseChat(report) || isInvoiceRoom(report)) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS;
    }
    if (isSelfDM(report)) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE;
    }
    return CONST.REPORT.NOTIFICATION_PREFERENCE.DAILY;
}

/**
 * Get the notification preference given a report. This should ALWAYS default to 'hidden'. Do not change this!
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getReportNotificationPreference(report: OnyxEntry<Report>, currentUserAccountID?: number): ValueOf<typeof CONST.REPORT.NOTIFICATION_PREFERENCE> {
    const accountID = currentUserAccountID ?? deprecatedCurrentUserAccountID;
    const participant = accountID ? report?.participants?.[accountID] : undefined;

    // Empty notification preference should return `hidden`
    return participant?.notificationPreference || CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
}

/**
 * Returns the effective notification preference for the settings UI.
 * Legacy admin rooms can have known participants with an empty preference, so use the report default for those participants.
 */
function getReportNotificationPreferenceForSettings(report: OnyxEntry<Report>, currentUserAccountID?: number): ValueOf<typeof CONST.REPORT.NOTIFICATION_PREFERENCE> {
    if (!isAdminRoom(report)) {
        return getReportNotificationPreference(report, currentUserAccountID);
    }

    const accountID = currentUserAccountID ?? deprecatedCurrentUserAccountID;
    const participant = accountID ? report?.participants?.[accountID] : undefined;

    if (!participant) {
        return CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
    }

    return participant.notificationPreference || getDefaultNotificationPreferenceForReport(report);
}

/**
 * Only returns true if this is our main 1:1 DM report with Concierge.
 */
function isConciergeChatReport(report: OnyxInputOrEntry<Report>, conciergeReportID: string | undefined): boolean {
    return !!report && !!conciergeReportID && report.reportID === conciergeReportID;
}

function findSelfDMReportID(reports?: OnyxCollection<Report>): string | undefined {
    if (cachedSelfDMReportID) {
        return cachedSelfDMReportID;
    }

    const selfDMReport = Object.values(reports ?? deprecatedAllReports ?? {}).find((report) => isSelfDM(report) && !isThread(report));
    return selfDMReport?.reportID;
}

/**
 * Checks if the supplied report is from a policy or is an invoice report from a policy
 */
function isPolicyRelatedReport(report: OnyxEntry<Report>, policyID?: string) {
    if (!policyID || policyID === CONST.POLICY.ID_FAKE) {
        return false;
    }
    return report?.policyID === policyID || !!(report?.invoiceReceiver && 'policyID' in report.invoiceReceiver && report.invoiceReceiver.policyID === policyID);
}

/**
 * Checks if the supplied report is from the given workspace or is the concierge chat.
 */
function doesReportBelongToWorkspace(report: OnyxEntry<Report>, policyID: string | undefined, conciergeReportID: string | undefined) {
    return isConciergeChatReport(report, conciergeReportID) || isPolicyRelatedReport(report, policyID);
}

/**
 * Checks if a report is a self-DM or belongs to a self-DM context
 * (including moved reports and threads within self-DMs)
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isSelfDMOrSelfDMThread(report: OnyxEntry<Report>, currentUserAccountID?: number): boolean {
    const accountID = currentUserAccountID ?? deprecatedCurrentUserAccountID;
    if (!report || !accountID) {
        return false;
    }

    // Standard self-DM check
    if (isSelfDM(report)) {
        return true;
    }

    // Check if it's a chat with only the current user as participant
    // BUT only if it's not a thread report (threads should be checked against parent)
    if (report.type === CONST.REPORT.TYPE.CHAT && report.participants && !report.parentReportID) {
        const participantIds = Object.keys(report.participants).map(Number);
        const otherParticipants = participantIds.filter((id) => id !== accountID);

        // If only current user is participant, it's a self-DM
        if (otherParticipants.length === 0 && participantIds.includes(accountID)) {
            return true;
        }
    }

    // For thread reports, check the parent
    if (report.parentReportID) {
        const parentReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`];
        return isSelfDMOrSelfDMThread(parentReport, accountID);
    }

    return false;
}

/**
 * Returns true if negative amounts are supported: the report is an expense report, the policy is a group policy, the report is a self-DM,
 * the iouType is create with no P2P recipient selected, or it is the first time creating a report (submit with no report, policy or P2P
 * recipient). Split and invoice never support negative amounts.
 */
function shouldEnableNegative(report: OnyxEntry<Report>, policy?: OnyxEntry<Policy>, iouType?: string, participants?: Participant[]) {
    const isSelfDMReport = isSelfDMOrSelfDMThread(report);

    const isUserInRecipients = participants?.some((participant) => !participant.isSender && !participant.isPolicyExpenseChat && participant.accountID);
    const isFirstTimeCreatingReport = !report && !policy && iouType === CONST.IOU.TYPE.SUBMIT && !isUserInRecipients;

    const isExpenseReportType = isExpenseReport(report);
    const isGroupPolicyType = isGroupPolicyPolicyUtils(policy);
    const isCreatingNewIOU = iouType === CONST.IOU.TYPE.CREATE && !isUserInRecipients;
    const supportsNegativeAmounts = isExpenseReportType || isGroupPolicyType || isSelfDMReport || isCreatingNewIOU || isFirstTimeCreatingReport;

    const isExcludedType = iouType === CONST.IOU.TYPE.SPLIT || iouType === CONST.IOU.TYPE.INVOICE;

    return supportsNegativeAmounts && !isExcludedType;
}

/**
 * Returns true if report is still being processed
 */
function isProcessingReport(report: OnyxEntry<Report>): boolean {
    return isProcessingReportState(report);
}

function isOpenReport(report: OnyxEntry<Report>): boolean {
    return report?.stateNum === CONST.REPORT.STATE_NUM.OPEN && report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN;
}

function isOpenOrProcessingReport(report: OnyxEntry<Report>): boolean {
    return isOpenReport(report) || isProcessingReport(report);
}

// Instant submit shows Fix until the first approval. A forward leaves the report submitted, so that still counts as approved.
// Every other workspace only shows Fix on a draft.
function isReportEligibleForViolationFix(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, hasBeenForwardedSinceLastSubmit?: boolean): boolean {
    if (isInstantSubmitEnabled(policy)) {
        return isOpenOrProcessingReport(report) && !(hasBeenForwardedSinceLastSubmit ?? hasReportBeenForwardedSinceLastSubmit(report));
    }
    return isOpenReport(report);
}

// Violations the submitter can no longer fix once a report is submitted. Inbox and Home both use this list.
function getSubmitterUnfixableViolationNames(report: OnyxEntry<Report>): {excludedViolations: ViolationName[]; excludedNotices: ViolationName[]} {
    if (!isProcessingReport(report)) {
        return {excludedViolations: [], excludedNotices: []};
    }
    return {
        excludedViolations: [CONST.VIOLATIONS.COMPANY_CARD_REQUIRED],
        excludedNotices: [CONST.VIOLATIONS.MODIFIED_AMOUNT],
    };
}

/**
 * Checks if a report is in an open/unsubmitted state where its transactions can be deleted.
 * Returns true for:
 * - Undefined or empty reportID
 * - UNREPORTED_REPORT_ID (transactions not yet on a report)
 * - Reports that don't exist in the collection
 * - Reports with stateNum === OPEN
 * This matches the backend logic in Card::remove which deletes transactions on open reports.
 */
function isReportOpenOrUnsubmitted(reportID: string | undefined, reports: OnyxCollection<Report>): boolean {
    if (!reportID || reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        return true;
    }
    const report = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!report) {
        return true;
    }
    // Backend deletes transactions on reports with state = STATE_OPEN (0)
    return report.stateNum === CONST.REPORT.STATE_NUM.OPEN;
}

function hasReportBeenForwardedSinceLastSubmit(report: OnyxEntry<Report>, reportActions?: OnyxEntry<ReportActions> | ReportAction[]): boolean {
    if (!report?.reportID) {
        return false;
    }

    // TODO: Callers are still being threaded, so undefined falls back to the allReportActions store. Remove this fallback once every caller passes reportActions. See https://github.com/Expensify/App/issues/66419.
    const reportActionsArray = Object.values(reportActions ?? allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.reportID}`] ?? {});
    const lastSubmittedAt = reportActionsArray.filter(isSubmittedAction).reduce<string>((latest, action) => (action.created > latest ? action.created : latest), '');

    return reportActionsArray.some((action) => isForwardedAction(action) && action.created > lastSubmittedAt);
}

function isAwaitingFirstLevelApproval(
    report: OnyxEntry<Report>,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin?: string,
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    // Only a processing report can wait on approval. Most reports a user looks back at are approved or paid,
    // so return before the approval rule scan below.
    if (!report || !isProcessingReport(report)) {
        return false;
    }

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(report.policyID);

    if (isExpenseReport(report) && hasDynamicExternalWorkflow(policy)) {
        return false;
    }

    // An optimistic personal detail carries an empty login, which would otherwise reach the approval lookup and match no employee.
    const providedOwnerLogin = reportOwnerLogin === '' ? undefined : reportOwnerLogin;
    // TODO: Callers are threaded in Parts 5 through 13. Remove this fallback in Part 13 once none of them pass undefined. See https://github.com/Expensify/App/issues/66413.
    const resolvedOwnerLogin = providedOwnerLogin ?? getLoginByAccountID(report.ownerAccountID, getAllPersonalDetails());
    const providedManagerLogin = reportManagerLogin === '' ? undefined : reportManagerLogin;
    // Callers that don't pass the manager login falls back to the personal details store for now.
    const resolvedManagerLogin = providedManagerLogin ?? getLoginByAccountID(report.managerID, getAllPersonalDetails());
    const submitToLogin = getSubmitToEmail(policy, report, resolvedOwnerLogin, rules);

    // Comparing logins means the login the report submits to never has to be turned into an account ID.
    return !!submitToLogin && submitToLogin === resolvedManagerLogin && !hasReportBeenForwardedSinceLastSubmit(report, reportActions);
}

type PolicyOptimisticOnyxData = OnyxData<
    | typeof ONYXKEYS.COLLECTION.POLICY_CATEGORIES
    | typeof ONYXKEYS.COLLECTION.POLICY
    | typeof ONYXKEYS.COLLECTION.POLICY_TAGS
    | typeof ONYXKEYS.COLLECTION.POLICY_VENDORS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
>;

/**
 * Returns the list of policy reports (excluding invoice reports) that have transactions to evaluate.
 */
function getNonInvoiceReportItemsForPolicy(policyData: PolicyData): Array<{report: Report; transactionsAndViolations: ReportTransactionsAndViolations}> {
    return policyData.reports.reduce<Array<{report: Report; transactionsAndViolations: ReportTransactionsAndViolations}>>((acc, report) => {
        if (isInvoiceReport(report)) {
            return acc;
        }
        const reportTransactionsAndViolations = policyData.transactionsAndViolations[report.reportID];
        if (!isEmptyObject(reportTransactionsAndViolations) && !isEmptyObject(reportTransactionsAndViolations.transactions)) {
            acc.push({report, transactionsAndViolations: reportTransactionsAndViolations});
        }
        return acc;
    }, []);
}

/**
 * Merges the existing policy data with the optimistic update payloads to produce the post-update view
 * used by both auto-selection and violation calculation.
 */
function getOptimisticPolicyState(
    policyData: PolicyData,
    policyUpdate: Partial<Policy>,
    categoriesUpdate: Record<string, Partial<PolicyCategory>>,
    tagListsUpdate: Record<string, Partial<PolicyTagList>>,
    vendorsUpdate: Record<string, Partial<PolicyVendor>> = {},
) {
    const isPolicyUpdateEmpty = isEmptyObject(policyUpdate);
    const isCategoriesUpdateEmpty = isEmptyObject(categoriesUpdate);
    const isTagListsUpdateEmpty = isEmptyObject(tagListsUpdate);
    const isVendorsUpdateEmpty = isEmptyObject(vendorsUpdate);

    const optimisticPolicy = isPolicyUpdateEmpty ? policyData.policy : {...policyData.policy, ...policyUpdate};

    const optimisticCategories = isCategoriesUpdateEmpty
        ? policyData.categories
        : {
              ...Object.fromEntries(Object.entries(policyData.categories).filter(([categoryName]) => !(categoryName in categoriesUpdate) || !!categoriesUpdate[categoryName])),
              ...Object.entries(categoriesUpdate).reduce<PolicyCategories>((acc, [categoryName, categoryUpdate]) => {
                  if (!categoryUpdate) {
                      return acc;
                  }
                  acc[categoryName] = {
                      ...(policyData.categories?.[categoryName] ?? {}),
                      ...categoryUpdate,
                  };
                  return acc;
              }, {}),
          };

    const optimisticTagLists = isTagListsUpdateEmpty
        ? policyData.tags
        : {
              ...Object.fromEntries(Object.entries(policyData.tags ?? {}).filter(([tagListName]) => !(tagListName in tagListsUpdate) || !!tagListsUpdate[tagListName])),
              ...Object.entries(tagListsUpdate).reduce<PolicyTagLists>((acc, [tagListName, tagListUpdate]) => {
                  if (!tagListUpdate) {
                      return acc;
                  }

                  const tagList = policyData.tags?.[tagListName];
                  const tags = tagList?.tags ?? {};
                  const tagsUpdate = tagListUpdate?.tags ?? {};

                  acc[tagListName] = {
                      ...tagList,
                      ...tagListUpdate,
                      tags: {
                          ...((): PolicyTags => {
                              // Shallow-copy the existing tags instead of rebuilding the map through
                              // Object.fromEntries(Object.entries(...).filter(...)). For very large tag lists
                              // (tens of thousands of entries) that entries/filter/fromEntries round-trip is a
                              // heavy synchronous cost that runs on every single-tag toggle; a spread skips the
                              // intermediate arrays. Deletions (a falsy update) are still dropped to preserve the
                              // previous filter's semantics.
                              const optimisticTags: PolicyTags = {...tags};
                              for (const [tagName, tagUpdate] of Object.entries(tagsUpdate)) {
                                  if (!tagUpdate) {
                                      delete optimisticTags[tagName];
                                      continue;
                                  }
                                  optimisticTags[tagName] = {
                                      ...(tags[tagName] ?? {}),
                                      ...tagUpdate,
                                  };
                              }
                              return optimisticTags;
                          })(),
                      },
                  };
                  return acc;
              }, {}),
          };

    const optimisticVendors: PolicyVendors | undefined = isVendorsUpdateEmpty
        ? policyData.vendors
        : {
              ...(policyData.vendors ?? {}),
              ...Object.entries(vendorsUpdate).reduce<PolicyVendors>((acc, [vendorID, vendorUpdate]) => {
                  const existingVendor = policyData.vendors?.[vendorID];
                  if (!vendorUpdate || !existingVendor) {
                      return acc;
                  }
                  acc[vendorID] = {
                      ...existingVendor,
                      ...vendorUpdate,
                  };
                  return acc;
              }, {}),
          };

    const hasDependentTagsValue = hasDependentTagsPolicyUtils(optimisticPolicy, optimisticTagLists);

    return {
        optimisticPolicy,
        optimisticCategories,
        optimisticTagLists,
        optimisticVendors,
        hasDependentTagsValue,
        isPolicyUpdateEmpty,
        isCategoriesUpdateEmpty,
        isTagListsUpdateEmpty,
        isVendorsUpdateEmpty,
    };
}

/**
 * Auto-selects the sole remaining enabled category/tag for transactions on open or processing reports
 * when a category/tag is being deleted or disabled. Pushes optimistic transaction merges and matching
 * failure rollbacks to the provided OnyxData object, and returns the per-transaction updates so callers
 * can hand them to `pushTransactionViolationsOnyxData` for violation recomputation.
 *
 * Call this BEFORE `pushTransactionViolationsOnyxData` so that violations are recomputed against
 * the auto-selected values (suppressing the violation that would otherwise be created).
 */
function pushTransactionAutoSelectionsOnyxData(
    onyxData: PolicyOptimisticOnyxData,
    policyData: PolicyData,
    policyUpdate: Partial<Policy> = {},
    categoriesUpdate: Record<string, Partial<PolicyCategory>> = {},
    tagListsUpdate: Record<string, Partial<PolicyTagList>> = {},
): Map<string, Partial<Transaction>> {
    const autoSelections = new Map<string, Partial<Transaction>>();

    // Auto-selection is only meaningful when categories or tag lists are being updated
    if (isEmptyObject(categoriesUpdate) && isEmptyObject(tagListsUpdate)) {
        return autoSelections;
    }

    const nonInvoiceReportItems = getNonInvoiceReportItemsForPolicy(policyData);
    if (nonInvoiceReportItems.length === 0) {
        return autoSelections;
    }

    const {optimisticCategories, optimisticTagLists} = getOptimisticPolicyState(policyData, policyUpdate, categoriesUpdate, tagListsUpdate);

    const enabledCategoryKeys = Object.entries(optimisticCategories)
        .filter(([, cat]) => cat.enabled && cat.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map(([key]) => key);
    const singleRemainingCategory = enabledCategoryKeys.length === 1 ? enabledCategoryKeys.at(0) : undefined;

    // A category counts as "removed" by this update only when it's deleted or flipped disabled. The backend
    // auto-replaces transactions solely on a delete/disable, so an enable-only update (or toggling an unrelated
    // category) must not rewrite any transaction client-side.
    const removedCategoryKeys = new Set(
        Object.entries(categoriesUpdate)
            .filter(([, categoryUpdate]) => !categoryUpdate || categoryUpdate.enabled === false || categoryUpdate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .map(([key]) => key),
    );

    const tagListKeys = Object.keys(optimisticTagLists);

    // Auto-replace is scoped to single-level tags only. Web-E's removeTags() throws "NTagging not supported yet" for
    // multi-level tag lists, and the auto-replace metadata we send to Auth doesn't carry tagListIndex/tagListName,
    // so the backend can't know which level of the multi-level tag string should be replaced. Multi-level support
    // is tracked as a separate NTag follow-up.
    let singleRemainingTag: string | undefined;
    let removedTagKeys = new Set<string>();
    if (tagListKeys.length === 1) {
        const tagListName = tagListKeys.at(0) ?? '';
        const enabledTagKeys = Object.entries(optimisticTagLists[tagListName]?.tags ?? {})
            .filter(([, tag]) => tag.enabled && tag.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .map(([key]) => key);
        singleRemainingTag = enabledTagKeys.length === 1 ? enabledTagKeys.at(0) : undefined;
        removedTagKeys = new Set(
            Object.entries(tagListsUpdate[tagListName]?.tags ?? {})
                .filter(([, tagUpdate]) => !tagUpdate || tagUpdate.enabled === false || tagUpdate.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
                .map(([key]) => key),
        );
    }

    for (const {
        report,
        transactionsAndViolations: {transactions},
    } of nonInvoiceReportItems) {
        if (!isOpenOrProcessingReport(report)) {
            continue;
        }

        for (const transaction of Object.values(transactions)) {
            const transactionUpdates: Partial<Transaction> = {};
            const transactionRollback: Partial<Transaction> = {};

            // Category auto-select: only when this update deletes/disables the transaction's own category and a
            // single enabled category remains to move it to. Matches the backend, which auto-replaces on a
            // delete/disable — never on an enable-only update.
            if (singleRemainingCategory && transaction.category && removedCategoryKeys.has(transaction.category)) {
                transactionUpdates.category = singleRemainingCategory;
                transactionRollback.category = transaction.category;
            }

            // Single-level tag auto-select: same rule — only when this update deletes/disables the transaction's
            // own tag and a single enabled tag remains.
            if (singleRemainingTag && tagListKeys.length === 1 && transaction.tag && removedTagKeys.has(transaction.tag)) {
                transactionUpdates.tag = singleRemainingTag;
                transactionRollback.tag = transaction.tag;
            }

            if (Object.keys(transactionUpdates).length === 0) {
                continue;
            }

            autoSelections.set(transaction.transactionID, transactionUpdates);

            onyxData.optimisticData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: transactionUpdates,
            });
            onyxData.failureData?.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: transactionRollback,
            });
        }
    }

    return autoSelections;
}

/**
 * Updates optimistic transaction violations to OnyxData for the given policy and categories onyx update.
 *
 * Pass the map returned by `pushTransactionAutoSelectionsOnyxData` as `transactionAutoSelections` so
 * a transaction whose category/tag was just auto-replaced is evaluated against the new value (and does
 * not get a stale `*OutOfPolicy` violation).
 *
 * @param onyxData - The OnyxData object to push updates to
 * @param policyData - The current policy Data
 * @param policyUpdate - Changed policy properties, if none pass empty object
 * @param categoriesUpdate - Changed categories properties, if none pass empty object
 * @param tagListsUpdate - Changed tag properties, if none pass empty object
 * @param transactionAutoSelections - Auto-selected category/tag updates per transactionID (from `pushTransactionAutoSelectionsOnyxData`)
 * @param vendorsUpdate - Changed vendor properties, if none pass empty object
 */
function pushTransactionViolationsOnyxData(
    onyxData: PolicyOptimisticOnyxData,
    policyData: PolicyData,
    isVendorMatchingBetaEnabled: boolean | undefined,
    policyUpdate: Partial<Policy> = {},
    categoriesUpdate: Record<string, Partial<PolicyCategory>> = {},
    tagListsUpdate: Record<string, Partial<PolicyTagList>> = {},
    transactionAutoSelections: Map<string, Partial<Transaction>> = new Map<string, Partial<Transaction>>(),
    vendorsUpdate: Record<string, Partial<PolicyVendor>> = {},
) {
    const nonInvoiceReportItems = getNonInvoiceReportItemsForPolicy(policyData);
    if (nonInvoiceReportItems.length === 0) {
        return;
    }

    const {
        optimisticPolicy,
        optimisticCategories,
        optimisticTagLists,
        optimisticVendors,
        hasDependentTagsValue,
        isPolicyUpdateEmpty,
        isCategoriesUpdateEmpty,
        isTagListsUpdateEmpty,
        isVendorsUpdateEmpty,
    } = getOptimisticPolicyState(policyData, policyUpdate, categoriesUpdate, tagListsUpdate, vendorsUpdate);

    if (isPolicyUpdateEmpty && isCategoriesUpdateEmpty && isTagListsUpdateEmpty && isVendorsUpdateEmpty) {
        return;
    }

    // taxOutOfPolicy depends only on tax tracking, tax rates and the transaction's own tax data — none of
    // which a category/tag/rules toggle changes. Only let the recompute touch it when the update concerns
    // tax tracking, otherwise an unrelated toggle would flash a spurious "tax no longer valid" violation.
    const isTaxTrackingUpdate = policyUpdate.tax !== undefined;

    // Fast path for a pure single-level tag enable/disable. Toggling one tag can only change the tag
    // violations of transactions that currently hold that tag (plus any transaction whose tag was just
    // auto-selected); every other transaction keeps its existing violations. Restricting the recompute to
    // those transactions turns an O(reports × transactions × tags) pass — which froze the JS thread for a
    // minute on very large tag lists — into O(affected transactions). If any guard below fails we leave
    // `affectedTagNames` undefined and fall back to the full recompute to stay correct:
    // - only a tag-list update (no policy/category change),
    // - a single-level list (multi-level `transaction.tag` is colon-joined and can't be matched by name),
    // - not dependent tags (a toggle there can affect tag *combinations*), and
    // - the list keeps the same "has any enabled tag" state before/after — otherwise the list-wide
    //   `missingTag` calculation for *tagless* transactions changes and they'd be skipped incorrectly.
    let affectedTagNames: Set<string> | undefined;
    const tagListNames = Object.keys(optimisticTagLists ?? {});
    if (isPolicyUpdateEmpty && isCategoriesUpdateEmpty && !isTagListsUpdateEmpty && isVendorsUpdateEmpty && !hasDependentTagsValue && tagListNames.length === 1) {
        const tagListName = tagListNames.at(0) ?? '';
        const originalTags = policyData.tags?.[tagListName]?.tags ?? {};
        const updatedTags = optimisticTagLists?.[tagListName]?.tags ?? {};
        const hadEnabledTagsBefore = Object.values(originalTags).some((tag) => !!tag.enabled);
        const hasEnabledTagsAfter = Object.values(updatedTags).some((tag) => !!tag.enabled);
        if (hadEnabledTagsBefore === hasEnabledTagsAfter) {
            affectedTagNames = new Set(Object.keys(tagListsUpdate[tagListName]?.tags ?? {}));
        }
    }

    // Fast path: a vendor-only toggle only affects transactions holding the toggled vendor(s).
    const isVendorOnlyUpdate = isPolicyUpdateEmpty && isCategoriesUpdateEmpty && isTagListsUpdateEmpty && !isVendorsUpdateEmpty;
    const affectedVendorIDs = isVendorOnlyUpdate ? new Set(Object.keys(vendorsUpdate)) : undefined;

    for (const {
        transactionsAndViolations: {transactions, violations},
    } of nonInvoiceReportItems) {
        for (const transaction of Object.values(transactions)) {
            // Fast path: a single-tag toggle only affects transactions holding the toggled tag(s) or one
            // whose tag was just auto-selected. Skip the recompute for every other transaction.
            if (affectedTagNames && !transactionAutoSelections.has(transaction.transactionID) && !(transaction.tag && affectedTagNames.has(transaction.tag))) {
                continue;
            }

            // Fast path: a vendor-only toggle only affects transactions holding the toggled vendor(s).
            if (affectedVendorIDs && !transactionAutoSelections.has(transaction.transactionID)) {
                const transactionVendorID = transaction.comment?.vendor?.externalID;
                if (!transactionVendorID || !affectedVendorIDs.has(transactionVendorID)) {
                    continue;
                }
            }

            const pendingUpdate = transactionAutoSelections.get(transaction.transactionID);
            const modifiedTransaction = pendingUpdate ? {...transaction, ...pendingUpdate} : transaction;

            const existingViolations = violations[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`];
            const optimisticViolations = ViolationsUtils.getViolationsOnyxData({
                updatedTransaction: modifiedTransaction,
                transactionViolations: existingViolations ?? [],
                policy: optimisticPolicy,
                policyTagList: optimisticTagLists,
                policyCategories: optimisticCategories,
                hasDependentTags: hasDependentTagsValue,
                isInvoiceTransaction: false,
                ownerLogin: undefined,
                isVendorMatchingBetaEnabled,
                policyVendors: optimisticVendors,
            });

            // Keep the pre-toggle taxOutOfPolicy state when the update isn't about tax tracking.
            const recomputedViolations = optimisticViolations.value;
            if (!isTaxTrackingUpdate && Array.isArray(recomputedViolations)) {
                const preservedTaxViolations = (existingViolations ?? []).filter((violation) => violation.name === CONST.VIOLATIONS.TAX_OUT_OF_POLICY);
                optimisticViolations.value = [...recomputedViolations.filter((violation) => violation.name !== CONST.VIOLATIONS.TAX_OUT_OF_POLICY), ...preservedTaxViolations];
            }

            // Keep existing non-vendor violations when the update is only about vendors.
            if (isVendorOnlyUpdate && Array.isArray(optimisticViolations.value)) {
                const nonVendorViolations = (existingViolations ?? []).filter((violation) => violation.name !== CONST.VIOLATIONS.INACTIVE_VENDOR);
                const vendorViolations = optimisticViolations.value.filter((violation) => violation.name === CONST.VIOLATIONS.INACTIVE_VENDOR);
                optimisticViolations.value = [...nonVendorViolations, ...vendorViolations];
            }

            if (!isEmptyObject(optimisticViolations)) {
                onyxData.optimisticData?.push(optimisticViolations);
                onyxData.failureData?.push({
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                    value: existingViolations ?? null,
                });
            }
        }
    }
}

/**
 * Check if the report is a single chat report that isn't a thread
 * and personal detail of participant is optimistic data
 */
function shouldDisableDetailPage(report: OnyxEntry<Report>, isParticipantOptimistic: boolean): boolean {
    if (isChatRoom(report) || isPolicyExpenseChat(report) || isChatThread(report) || isTaskReport(report)) {
        return false;
    }
    if (isOneOnOneChat(report)) {
        return isParticipantOptimistic;
    }
    return false;
}

/**
 * Returns whether a given report can have tasks created in it.
 * We only prevent the task option if it's a DM/group-DM and the other users are all special Expensify accounts
 *
 */
function canCreateTaskInReport(report: OnyxEntry<Report>): boolean {
    if (isSupportTicket(report)) {
        return false;
    }

    const otherParticipants = Object.keys(report?.participants ?? {})
        .map(Number)
        .filter((accountID) => accountID !== deprecatedCurrentUserAccountID);
    const areExpensifyAccountsOnlyOtherParticipants = otherParticipants.length >= 1 && otherParticipants.every((accountID) => CONST.EXPENSIFY_ACCOUNT_IDS.includes(accountID));
    if (areExpensifyAccountsOnlyOtherParticipants && isDM(report)) {
        return false;
    }

    return true;
}

/**
 * For all intents and purposes a report that has no notificationPreference at all should be considered "hidden".
 * We will remove the 'hidden' field entirely once the backend changes for https://github.com/Expensify/Expensify/issues/450891 are done.
 */
function isHiddenForCurrentUser(notificationPreference: string | null | undefined): boolean;
function isHiddenForCurrentUser(report: OnyxEntry<Report>): boolean;
function isHiddenForCurrentUser(reportOrPreference: OnyxEntry<Report> | string | null | undefined): boolean {
    if (typeof reportOrPreference === 'object' && reportOrPreference !== null) {
        const notificationPreference = getReportNotificationPreference(reportOrPreference);
        return isHiddenForCurrentUser(notificationPreference);
    }
    if (reportOrPreference === undefined || reportOrPreference === null || reportOrPreference === '') {
        return true;
    }
    return reportOrPreference === CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
}

/**
 * Returns true if there are any guides accounts (team.expensify.com) in a list of accountIDs
 * by cross-referencing the accountIDs with personalDetails since guides that are participants
 * of the user's chats should have their personal details in Onyx.
 */
function hasExpensifyGuidesEmails(accountIDs: number[], guideAccountIDs: number[] | undefined): boolean {
    if (guideAccountIDs) {
        return accountIDs.some((accountID) => guideAccountIDs.includes(accountID));
    }

    // TODO: Remove this fallback in Phase B, once all callers pass guideAccountIDs. See https://github.com/Expensify/App/issues/66413.
    return accountIDs.some((accountID) => Str.extractEmailDomain(getPersonalDetail(accountID)?.login ?? '') === CONST.EMAIL.GUIDES_DOMAIN);
}

function getMostRecentlyVisitedReport(reports: Array<OnyxEntry<Report>>, lastVisitTimes: Record<string, string>, isAnonymousUser: boolean): OnyxEntry<Report> {
    const filteredReports = reports.filter((report) => {
        if (!report?.isPinned && isHiddenForCurrentUser(report) && !(isPublicRoom(report) && isAnonymousUser)) {
            return false;
        }
        return !!report?.reportID && !!(lastVisitTimes?.[report.reportID] ?? report?.lastReadTime);
    });
    return lodashMaxBy(filteredReports, (a) => [(a?.reportID && lastVisitTimes?.[a.reportID]) ?? '', a?.lastReadTime ?? '']);
}

/** Fields of a Report that `findLastAccessedReport` callers consume. */
type LastAccessedReport = Pick<Report, 'reportID' | 'policyID' | 'chatType'>;

function toLastAccessedReport(report: OnyxEntry<Report>): LastAccessedReport | undefined {
    if (!report?.reportID) {
        return undefined;
    }
    return {reportID: report.reportID, policyID: report.policyID, chatType: report.chatType};
}

/**
 * Finds the last accessed report for navigation fallbacks using the module-scoped
 * Onyx subscriptions (non-UI, no view-based re-renders). `reports` lets a caller pass
 * its own subscribed collection and fall back to the module-scoped copy when omitted.
 * Returns a minimal slice, not the full Report.
 */
function findLastAccessedReport(
    ignoreDomainRooms: boolean,
    guideAccountIDs: number[] | undefined,
    isAnonymousUser: boolean,
    openOnAdminRoom: boolean | undefined,
    excludeReportID: string | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    reports?: OnyxCollection<Report>,
): LastAccessedReport | undefined {
    const reportsCollection = reports ?? deprecatedAllReports ?? {};

    if (openOnAdminRoom) {
        const adminReport = Object.values(reportsCollection).find((report) => getChatType(report) === CONST.REPORT.CHAT_TYPE.POLICY_ADMINS);
        if (adminReport) {
            return toLastAccessedReport(adminReport);
        }
    }

    const isEligible = (report: OnyxEntry<Report>) => {
        if (excludeReportID && report?.reportID === excludeReportID) {
            return false;
        }

        // We allow public announce rooms, admins, and announce rooms through since we bypass the default rooms beta for them.
        // Domain rooms are now the only type of default room that are on the defaultRooms beta.
        // When guideAccountIDs is undefined, hasExpensifyGuidesEmails falls back to the personal details store (https://github.com/Expensify/App/issues/66413)
        if (ignoreDomainRooms && isDomainRoom(report) && !hasExpensifyGuidesEmails(Object.keys(report?.participants ?? {}).map(Number), guideAccountIDs)) {
            return false;
        }

        // Filter out the system chat (Expensify chat) because the composer is disabled in it,
        // and it prompts the user to use the Concierge chat instead.
        return !isSystemChat(report) && !isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`]);
    };
    const isVisible = (report: OnyxEntry<Report>) => !!report?.isPinned || !isHiddenForCurrentUser(report) || (isPublicRoom(report) && isAnonymousUser);

    // Any visited report outranks every unvisited one, so pick the newest eligible visit instead of scanning all reports.
    let newestVisitTime = '';
    let newestVisitedReport: OnyxEntry<Report>;
    for (const [reportID, visitTime] of Object.entries(allReportLastVisitTimes)) {
        if (!visitTime || visitTime <= newestVisitTime) {
            continue;
        }
        const report = reportsCollection[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
        if (report?.reportID && isEligible(report) && isVisible(report)) {
            newestVisitTime = visitTime;
            newestVisitedReport = report;
        }
    }
    if (newestVisitedReport) {
        return toLastAccessedReport(newestVisitedReport);
    }

    const reportsValues = Object.values(reportsCollection).filter(isEligible);

    // At least two reports remain: self DM and Concierge chat.
    // Return the most recently visited report. Get the last read report from the last-visit-times map.
    // If we have no visit data we'll return most recent report owned by user.
    if (isEmptyObject(allReportLastVisitTimes)) {
        const visibleReports = reportsValues.filter(isVisible);
        const ownedReports = visibleReports.filter((report) => report?.ownerAccountID === deprecatedCurrentUserAccountID);
        if (ownedReports.length > 0) {
            return toLastAccessedReport(lodashMaxBy(ownedReports, (a) => a?.lastReadTime ?? ''));
        }
        return toLastAccessedReport(lodashMaxBy(reportsValues, (a) => a?.lastReadTime ?? ''));
    }
    return toLastAccessedReport(getMostRecentlyVisitedReport(reportsValues, allReportLastVisitTimes, isAnonymousUser));
}

/**
 * Whether the provided report is a closed expense report with no expenses
 */
function isClosedExpenseReportWithNoExpenses(report: OnyxEntry<Report>, hasLinkedTransactions: boolean): boolean {
    if (!report?.statusNum || report.statusNum !== CONST.REPORT.STATUS_NUM.CLOSED || !isExpenseReport(report)) {
        return false;
    }

    // If the report has a total amount, it definitely has expenses
    if (report.total && report.total !== 0) {
        return false;
    }

    if (report.transactionCount) {
        return false;
    }

    // If the report has non-reimbursable total, it has expenses even if total is 0
    // (reimbursable and non-reimbursable totals can cancel each other out)
    if (report.nonReimbursableTotal && report.nonReimbursableTotal !== 0) {
        return false;
    }

    return !hasLinkedTransactions;
}

/**
 * Whether the provided report is an archived room
 */
function isArchivedNonExpenseReport(report: OnyxInputOrEntry<Report>, isReportArchived = false): boolean {
    return isReportArchived && !(isExpenseReport(report) || isExpenseRequest(report));
}

/**
 * Whether the provided report is an archived report
 */

function isArchivedReport(reportNameValuePairs?: OnyxInputOrEntry<ReportNameValuePairs>): boolean {
    return !!reportNameValuePairs?.private_isArchived;
}

/**
 * Whether the report was created during harvesting
 */
function isHarvestCreatedExpenseReport(origin?: string, originalID?: string): boolean {
    return !!originalID && origin === 'harvest';
}

/**
 * Returns the original reportID for a harvest-created report
 */
function getHarvestOriginalReportID(origin?: string, originalID?: string): string | undefined {
    if (!originalID || !isHarvestCreatedExpenseReport(origin, originalID)) {
        return undefined;
    }

    return originalID;
}

/**
 * Whether the provided report is a closed report
 */
function isClosedReport(report: OnyxInputOrEntry<Report>): boolean {
    return report?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED;
}

/**
 * Whether the provided report is the admin's room
 */
function isJoinRequestInAdminRoom(report: OnyxEntry<Report>, currentUserLogin: string | undefined, hasPendingJoinRequest?: boolean): boolean {
    if (!report) {
        return false;
    }
    // If this policy isn't owned by Expensify,
    // Account manager/guide should not have the workspace join request pinned to their LHN,
    // since they are not a part of the company, and should not action it on their behalf.
    if (report.policyID) {
        // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
        const policy = getPolicy(report.policyID);
        if (!isExpensifyTeam(policy?.owner) && isExpensifyTeam(currentUserLogin)) {
            return false;
        }
    }
    return hasPendingJoinRequest ?? isActionableJoinRequestPending(report.reportID);
}

/**
 * Checks if the user has auditor permission in the provided report
 */
function isAuditor(report: OnyxEntry<Report>): boolean {
    if (report?.policyID) {
        // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
        const policy = getPolicy(report.policyID);
        return isPolicyAuditor(policy);
    }

    if (Array.isArray(report?.permissions) && report?.permissions.length > 0) {
        return report?.permissions?.includes(CONST.REPORT.PERMISSIONS.AUDITOR);
    }

    return false;
}

/**
 * Checks if the user can write in the provided report
 */
function canWriteInReport(report: OnyxEntry<Report>): boolean {
    if (Array.isArray(report?.permissions) && report?.permissions.length > 0 && !report?.permissions?.includes(CONST.REPORT.PERMISSIONS.AUDITOR)) {
        return report?.permissions?.includes(CONST.REPORT.PERMISSIONS.WRITE) || report?.permissions?.includes(CONST.REPORT.PERMISSIONS.COMMENT);
    }

    return true;
}

/**
 * Checks if the current user is allowed to comment on the given report.
 */
function isAllowedToComment(report: OnyxEntry<Report>): boolean {
    if (!canWriteInReport(report)) {
        return false;
    }

    // Default to allowing all users to post
    const capability = report?.writeCapability ?? CONST.REPORT.WRITE_CAPABILITIES.ALL;

    if (capability === CONST.REPORT.WRITE_CAPABILITIES.ALL) {
        return true;
    }

    // If unauthenticated user opens public chat room using deeplink, they do not have policies available and they cannot comment
    if (!allPolicies) {
        return false;
    }

    // If we've made it here, commenting on this report is restricted.
    // If the user is an admin, allow them to post.
    const policy = allPolicies[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
    return policy?.role === CONST.POLICY.ROLE.ADMIN;
}

/**
 * Checks if the current user is the admin of the policy.
 */
function isPolicyAdmin(policy: OnyxEntry<Policy>): boolean {
    if (!policy?.id) {
        return false;
    }

    const policyRole = policy?.role;

    return policyRole === CONST.POLICY.ROLE.ADMIN;
}

/**
 * If the report is a thread and has a chat type set, it is a expense chat.
 */
function isWorkspaceThread(report: OnyxEntry<Report>): boolean {
    const chatType = getChatType(report);
    return isThread(report) && isChatReport(report) && CONST.WORKSPACE_ROOM_TYPES.some((type) => chatType === type);
}

/**
 * An Expense Request is a thread where the parent report is an Expense Report and
 * the parentReportAction is a transaction.
 */
function isExpenseRequest(report: OnyxInputOrEntry<Report>): report is Thread {
    if (isThread(report)) {
        const parentReportAction = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
        const parentReport = getReport(report?.parentReportID, deprecatedAllReports);
        return isExpenseOrBillReport(parentReport) && !isEmptyObject(parentReportAction) && isTransactionThread(parentReportAction);
    }
    return false;
}

/**
 * An IOU Request is a thread where the parent report is an IOU Report and
 * the parentReportAction is a transaction.
 */
function isIOURequest(report: OnyxInputOrEntry<Report>): boolean {
    if (isThread(report)) {
        const parentReportAction = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
        const parentReport = getReport(report?.parentReportID, deprecatedAllReports);
        return isIOUReport(parentReport) && !isEmptyObject(parentReportAction) && isTransactionThread(parentReportAction);
    }
    return false;
}

/**
 * @warning Use isTrackExpenseReportNew function instead
 *
 */
function isTrackExpenseReport(report: OnyxInputOrEntry<Report>): boolean {
    if (isThread(report)) {
        const selfDMReportID = findSelfDMReportID();
        const parentReportAction = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID];
        return !isEmptyObject(parentReportAction) && selfDMReportID === report.parentReportID && isTrackExpenseAction(parentReportAction);
    }
    return false;
}

/**
 * A Track Expense Report is a thread where the parent the parentReportAction is a transaction, and
 * parentReportAction has type of track.
 */
function isTrackExpenseReportNew(report: OnyxInputOrEntry<Report>, parentReport: OnyxInputOrEntry<Report>, parentReportAction: OnyxInputOrEntry<ReportAction>): boolean {
    if (isThread(report)) {
        return !isEmptyObject(parentReportAction) && isSelfDM(parentReport) && isTrackExpenseAction(parentReportAction);
    }
    return false;
}

/**
 * Checks if a report is an IOU or expense request.
 */
function isMoneyRequest(reportOrID: OnyxEntry<Report> | string): boolean {
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, deprecatedAllReports) ?? null) : reportOrID;
    return isIOURequest(report) || isExpenseRequest(report);
}

/**
 * Checks if a report is an IOU, expense, or bill report.
 */
function isMoneyRequestReport(reportOrID: OnyxInputOrEntry<Report> | string, reports?: Report[] | OnyxCollection<Report>): boolean {
    const report = typeof reportOrID === 'string' ? (getReport(reportOrID, reports ?? deprecatedAllReports) ?? null) : reportOrID;
    return isIOUReport(report) || isExpenseOrBillReport(report);
}

/**
 * Checks if a thread member is the sender or receiver of the thread's parent IOU report.
 * They keep access through the IOU report, so removing them from the thread doesn't stick.
 */
function isThreadMemberProtectedByParentReport(parentReport: OnyxInputOrEntry<Report>, accountID: number | undefined): boolean {
    if (!parentReport || accountID === undefined || !isIOUReport(parentReport)) {
        return false;
    }
    return accountID === parentReport.ownerAccountID || accountID === parentReport.managerID;
}

/**
 * Checks if a member of a trip room is its traveler. Trip rooms have no owner, so the traveler is the owner of the
 * workspace chat the trip room sits in. Removing them from the trip room doesn't stick.
 */
function isTripRoomTraveler(report: OnyxEntry<Report>, parentReport: OnyxInputOrEntry<Report>, accountID: number | undefined): boolean {
    if (!isTripRoom(report) || !isPolicyExpenseChat(parentReport) || accountID === undefined) {
        return false;
    }
    return accountID === parentReport?.ownerAccountID;
}

/**
 * Returns the passed transactions, falling back to the report's transactions from Onyx when none were passed
 */
function resolveReportTransactions(iouReportID: string | undefined, transactionsParam?: Transaction[]): Transaction[] {
    return transactionsParam ?? getReportTransactions(iouReportID);
}

/**
 * Checks if a report contains only Non-Reimbursable transactions
 */
function hasOnlyNonReimbursableTransactions(iouReportID: string | undefined, transactionsParam?: Transaction[]): boolean {
    const transactions = resolveReportTransactions(iouReportID, transactionsParam);
    if (!transactions || transactions.length === 0) {
        return false;
    }

    return transactions.every((transaction) => !getReimbursable(transaction));
}

/**
 * Whether a report is card-only (has non-reimbursable spend and nothing reimbursable). Prefers the per-transaction answer when
 * expenses are loaded, and falls back to the stored report totals otherwise, matching the backend's "no reimbursable transaction" check.
 */
function isCardOnlyReport(report: OnyxEntry<Report>, transactionsParam?: Transaction[]): boolean {
    if (transactionsParam && transactionsParam.length > 0) {
        return hasOnlyNonReimbursableTransactions(report?.reportID, transactionsParam);
    }

    return getReimbursableTotal(report) === 0 && (report?.nonReimbursableTotal ?? 0) !== 0;
}

/**
 * Checks if a report has only one transaction associated with it
 */
function isOneTransactionReport(report: OnyxEntry<Report>): boolean {
    return report?.transactionCount === 1;
}

/*
 * Whether the report contains only one expense and the expense should be paid later
 */
function isPayAtEndExpenseReport(report: OnyxEntry<Report>, transactions: Transaction[] | undefined): boolean {
    if ((!!transactions && transactions.length !== 1) || !isOneTransactionReport(report)) {
        return false;
    }

    return isPayAtEndExpense(transactions?.[0] ?? getReportTransactions(report?.reportID).at(0));
}

/**
 * Checks if a report is a transaction thread associated with a report that has only one transaction
 */
// TODO: isOffline will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66407
function isOneTransactionThread(
    report: OnyxEntry<Report>,
    parentReport: OnyxEntry<Report>,
    threadParentReportAction: OnyxEntry<ReportAction>,
    isOffline?: boolean,
    parentReportActions?: OnyxEntry<ReportActions> | ReportAction[],
) {
    if (!report || !parentReport) {
        return false;
    }

    const resolvedParentReportActions = parentReportActions ?? allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`];

    const chatReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.chatReportID}`];
    const transactionThreadReportID = getOneTransactionThreadReportID(parentReport, chatReport, resolvedParentReportActions, isOffline);
    return report?.reportID === transactionThreadReportID && !isSentMoneyReportAction(threadParentReportAction);
}

/**
 * Checks if given report is a transaction thread
 */
function isReportTransactionThread(report: OnyxEntry<Report>) {
    return isMoneyRequest(report) || isTrackExpenseReport(report);
}

/**
 * Same as isReportTransactionThread, but takes the parent report and action so callers can subscribe to them
 */
function isReportTransactionThreadNew(
    report: OnyxEntry<Pick<Report, 'parentReportID' | 'parentReportActionID'>>,
    parentReport: OnyxEntry<Pick<Report, 'type' | 'chatType'>>,
    parentReportAction: OnyxEntry<ReportAction>,
) {
    if (!report?.parentReportID || !report.parentReportActionID || isEmptyObject(parentReportAction)) {
        return false;
    }
    if (parentReport?.type === CONST.REPORT.TYPE.IOU || parentReport?.type === CONST.REPORT.TYPE.EXPENSE) {
        return isTransactionThread(parentReportAction);
    }
    return parentReport?.chatType === CONST.REPORT.CHAT_TYPE.SELF_DM && isTrackExpenseAction(parentReportAction);
}

/**
 * Get displayed report ID, it will be parentReportID if the report is one transaction thread
 */
function getDisplayedReportID(reportID: string, isOffline: boolean, parentReportActions?: OnyxEntry<ReportActions> | ReportAction[]): string {
    const report = getReport(reportID, deprecatedAllReports);
    const parentReportID = report?.parentReportID;
    const parentReportActionID = report?.parentReportActionID;
    const parentReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${parentReportID}`];
    let parentReportAction: OnyxEntry<ReportAction>;
    if (!parentReportActions) {
        parentReportAction = getReportAction(parentReportID, parentReportActionID);
    } else if (Array.isArray(parentReportActions)) {
        parentReportAction = parentReportActions.find((action) => action.reportActionID === parentReportActionID);
    } else if (parentReportActionID) {
        parentReportAction = parentReportActions[parentReportActionID];
    }
    return parentReportID && isOneTransactionThread(report, parentReport, parentReportAction, isOffline, parentReportActions) ? parentReportID : reportID;
}

/**
 * Should return true only for personal 1:1 report
 *
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isOneOnOneChat(report: OnyxEntry<Report>, currentUserAccountID?: number): boolean {
    const participants = report?.participants ?? {};
    const accountID = currentUserAccountID ?? deprecatedCurrentUserAccountID;
    const participant = accountID ? participants[accountID] : undefined;
    const isCurrentUserParticipant = participant ? 1 : 0;
    const participantAmount = Object.keys(participants).length - isCurrentUserParticipant;
    if (participantAmount !== 1) {
        return false;
    }
    return (
        (report?.policyID === CONST.POLICY.ID_FAKE || !report?.policyID) &&
        !isChatRoom(report) &&
        !isExpenseRequest(report) &&
        !isMoneyRequestReport(report) &&
        !isPolicyExpenseChat(report) &&
        !isTaskReport(report) &&
        isDM(report) &&
        !isIOUReport(report)
    );
}

/**
 * Returns the other participant of a cached 1:1 DM as OpenReport participant info, so the server can
 * resolve a stale/optimistic reportID to the real chat (returned as preexistingReportID) instead of
 * failing with "Report not found". Returns an empty list for any report that is not a 1:1 DM.
 *
 * Only the login is returned, never the accountID. The other participant may be an invited user whose
 * accountID was generated locally (see generateAccountID) and does not exist on the server yet, and sending
 * that ID in accountIDList makes OpenReport fail with "Email not found". This cannot be gated on
 * isOptimisticPersonalDetail because not every flow sets it (sendMoney writes the recipient's optimistic
 * detail without it). The login alone is enough for the server to resolve a 1:1 DM, the same way
 * navigateToAndOpenReport creates one, so a real accountID adds nothing here.
 */
function getOneOnOneChatParticipants(report: OnyxEntry<Report>, personalDetails: OnyxEntry<PersonalDetailsList>, currentUserAccountID: number | undefined): Array<{login: string}> {
    if (!currentUserAccountID || !isOneOnOneChat(report, currentUserAccountID)) {
        return [];
    }
    return Object.keys(report?.participants ?? {})
        .map(Number)
        .filter((accountID) => accountID !== currentUserAccountID)
        .map((accountID) => ({login: personalDetails?.[accountID]?.login ?? ''}))
        .filter((participant) => !!participant.login);
}

/**
 * Checks if the current user is a payer of the expense
 */

function isPayer(
    currentAccountID: number | undefined,
    currentUserEmailParam: string | undefined,
    iouReport: OnyxEntry<Report>,
    bankAccountList: OnyxEntry<BankAccountList>,
    reportPolicy?: OnyxInputOrEntry<Policy>,
    onlyShowPayElsewhere = false,
) {
    const policy = reportPolicy ?? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${iouReport?.policyID}`] ?? null;

    if (!policy && !isIOUReport(iouReport) && iouReport?.policyID && iouReport.policyID !== CONST.POLICY.ID_FAKE) {
        return false;
    }

    const policyType = policy?.type;
    const isAdmin = policyType !== CONST.POLICY.TYPE.PERSONAL && policy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = iouReport?.managerID === currentAccountID;
    const reimbursementChoice = getReimbursementChoice(policy);

    if (isPaidGroupPolicy(iouReport)) {
        // Pay-elsewhere / mark-paid flows for disabled reimbursement still allow any admin to act.
        if (onlyShowPayElsewhere && reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO) {
            return isAdmin;
        }

        const isAutoReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES;
        const isManualReimbursement = reimbursementChoice === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_MANUAL;

        // Reimbursement is disabled for this workspace.
        if (!isAutoReimbursement && !isManualReimbursement) {
            return false;
        }

        const reimburserEmail = getReimburserEmail(policy ?? undefined);

        // No designated reimburser means any workspace admin can pay.
        if (!reimburserEmail) {
            return isAdmin;
        }

        const canPayOnPolicy = isAdmin || (!!currentUserEmailParam && canMemberWritePolicyUtils(policy, currentUserEmailParam, CONST.POLICY.POLICY_FEATURE.WORKFLOWS_PAYMENTS));
        const isReimburser = currentUserEmailParam === reimburserEmail && canPayOnPolicy;

        // If using auto reimbursement, then the reimburser can pay, or an admin with access to the business bank account.
        if (isAutoReimbursement) {
            const bankAccountID = policy?.achAccount?.bankAccountID;
            const bankAccount = bankAccountID ? bankAccountList?.[bankAccountID] : null;
            const hasAccessToBankAccount = currentUserEmailParam && bankAccount?.accountData?.sharees ? bankAccount.accountData.sharees.includes(currentUserEmailParam) : false;

            return isReimburser || (isAdmin && hasAccessToBankAccount);
        }

        // If using manual reimbursement, only the designated reimburser can pay.
        return isReimburser;
    }

    // Personal workspaces and IOU reports fall back to admin or report manager.
    return isAdmin || (isMoneyRequestReport(iouReport) && isManager);
}

/**
 * Checks if the current user is the action's author
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isActionCreator(reportAction: OnyxInputOrEntry<ReportAction> | Partial<ReportAction>, currentUserAccountID?: number): boolean {
    return reportAction?.actorAccountID === (currentUserAccountID ?? deprecatedCurrentUserAccountID);
}

/**
 * Returns the notification preference of the action's child report if it exists.
 * Otherwise, calculates it based on the action's authorship.
 */
function getChildReportNotificationPreference(reportAction: OnyxInputOrEntry<ReportAction> | Partial<ReportAction>): NotificationPreference {
    const childReportNotificationPreference = reportAction?.childReportNotificationPreference ?? '';
    if (childReportNotificationPreference) {
        return childReportNotificationPreference;
    }

    const childReport = getReportOrDraftReport({reportID: reportAction?.childReportID});
    if (childReport) {
        return getReportNotificationPreference(childReport);
    }

    return isActionCreator(reportAction) ? CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS : CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
}

function canAddOrDeleteTransactions(moneyRequestReport: OnyxEntry<Report>, rules: OnyxCollection<Rule>, isReportArchived = false): boolean {
    if (!(isMoneyRequestReport(moneyRequestReport) || isInvoiceReport(moneyRequestReport)) || isReportArchived) {
        return false;
    }

    // A bill must keep exactly the expenses of the vendor's invoice.
    if (isBillReport(moneyRequestReport)) {
        return false;
    }

    // Adding or deleting transactions is not allowed on a closed report
    if (moneyRequestReport?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED && !isOpenReport(moneyRequestReport)) {
        return false;
    }

    if (isProcessingReport(moneyRequestReport) && isExpenseReport(moneyRequestReport)) {
        // TODO: Pass reportOwnerLogin in Part 13, once canAddOrDeleteTransactions takes it first.
        // isAwaitingFirstLevelApproval falls back to the personal details store until then. See https://github.com/Expensify/App/issues/66413.
        return isAwaitingFirstLevelApproval(moneyRequestReport, rules, undefined, undefined);
    }

    if (isReportApproved({report: moneyRequestReport}) || isClosedReport(moneyRequestReport) || isSettled(moneyRequestReport?.reportID)) {
        return false;
    }

    return true;
}

/**
 * Checks whether the supplied report supports adding more transactions to it.
 * Return true if:
 * - report is a non-settled IOU
 * - report is a draft
 * Returns false if:
 * - if current user is not the submitter of an expense report
 *
 * @param policyParam - the report's policy from the caller's own snapshot. It's ignored when it isn't the report's policy.
 * @param currentUserAccountID - falls back to the session's account ID when omitted
 */
function canAddTransaction(
    moneyRequestReport: OnyxEntry<Report>,
    rules: OnyxCollection<Rule>,
    isReportArchived = false,
    isMovingTransaction = false,
    policyParam?: OnyxEntry<Policy>,
    currentUserAccountID?: number,
): boolean {
    // A bill mirrors the vendor's invoice, so its expenses come only from that invoice.
    if (isBillReport(moneyRequestReport) || !isMoneyRequestReport(moneyRequestReport)) {
        return false;
    }

    // Callers like the reportAttributes derived value pass the policy they already hold, because the module-level policy cache
    // updates on its own schedule and can still be missing the policy.
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = policyParam?.id && policyParam.id === moneyRequestReport?.policyID ? policyParam : getPolicy(moneyRequestReport?.policyID);

    if (policy && !canCreateExpensesOnPolicy(policy)) {
        return false;
    }

    if (isExpenseReport(moneyRequestReport) && (!isCurrentUserSubmitter(moneyRequestReport, currentUserAccountID) || !isGroupPolicyPolicyUtils(policy))) {
        return false;
    }

    if (
        isInstantSubmitEnabled(policy) &&
        isSubmitAndClose(policy) &&
        (hasOnlyNonReimbursableTransactions(moneyRequestReport?.reportID) ||
            (!isMovingTransaction && !isOpenExpenseReport(moneyRequestReport) && getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO))
    ) {
        return false;
    }

    return canAddOrDeleteTransactions(moneyRequestReport, rules, isReportArchived);
}

/**
 * Whether to point the current user at adding the first expense to an empty expense report. The report preview's
 * "Add expense" button and the LHN "Add" badge both use this, so the two can't disagree.
 */
function shouldShowAddExpenseAction({
    report,
    reportTransactions,
    isChatReportArchived,
    rules,
    policy,
    currentUserAccountID,
}: {
    report: OnyxEntry<Report>;
    reportTransactions: Transaction[];
    isChatReportArchived: boolean;
    rules: OnyxCollection<Rule>;

    /** Used over the module-level policy cache when it's the report's own policy */
    policy?: OnyxEntry<Policy>;

    /** Falls back to the session's account ID when omitted */
    currentUserAccountID?: number;
}): boolean {
    if (isChatReportArchived) {
        return false;
    }

    return isExpenseReport(report) && reportTransactions.length === 0 && canAddTransaction(report, rules, false, false, policy, currentUserAccountID);
}

/**
 * Checks whether the supplied report supports deleting more transactions from it.
 * Return true if:
 * - report is a non-settled IOU
 * - report is a non-approved IOU
 */
function canDeleteTransaction(moneyRequestReport: OnyxEntry<Report>, rules: OnyxCollection<Rule>, isReportArchived = false): boolean {
    return canAddOrDeleteTransactions(moneyRequestReport, rules, isReportArchived);
}

/**
 * Determines whether a money request report is eligible for merging transactions based on the user's role and permissions.
 * Rules:
 * - **Admins**: reports that are in "Open" or "Processing" status, or "Approved" when allowReportApprovedForAdmin is true
 * - **Submitters**: IOUs, unreported expenses, and expenses on Open or Processing reports at the first level of approval
 * - **Managers**: Expenses on Open or Processing reports
 *
 * @param reportOrReportID - The ID of the money request report to check for merge eligibility
 * @param isAdmin - Whether the current user is an admin of the policy associated with the target report
 * @param allowReportApprovedForAdmin - Whether admins are allowed to merge reports that are in an approved state
 *
 * @returns True if the report is eligible for merging transactions, false otherwise
 */
function isMoneyRequestReportEligibleForMerge(
    reportOrReportID: Report | string,
    isAdmin: boolean,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    currentUserAccountID?: number,
    allowReportApprovedForAdmin?: boolean,
): boolean {
    const report = typeof reportOrReportID === 'string' ? getReportOrDraftReport({reportID: reportOrReportID}) : reportOrReportID;

    if (!isExpenseReport(report)) {
        return false;
    }

    const isManager = isReportManager(report, currentUserAccountID);
    const isSubmitter = isReportOwner(report, currentUserAccountID);

    if (isAdmin) {
        const isApprovedAndMergeable = !!allowReportApprovedForAdmin && isReportApproved({report}) && !report?.isWaitingOnBankAccount && !report?.isWaitingForCancelledReimbursement;
        return isOpenReport(report) || isProcessingReport(report) || isApprovedAndMergeable;
    }

    if (isSubmitter) {
        return isOpenReport(report) || isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin);
    }

    return isManager && isExpenseReport(report) && isProcessingReport(report);
}

function canSubmitAndIsAwaitingForCurrentUser(
    iouReport: OnyxEntry<Report>,
    chatReport: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    transactions: Transaction[],
    allTransactionViolations: OnyxCollection<TransactionViolations>,
    currentUserEmailParam: string,
    currentUserAccountIDParam: number,
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    const hasAutoRejectedTransactionsForManager =
        !!iouReport &&
        iouReport.managerID === currentUserAccountIDParam &&
        transactions.length > 0 &&
        transactions.every((transaction) => {
            const transactionID = transaction?.transactionID;
            if (!transactionID) {
                return false;
            }
            const transactionViolationList = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];
            return transactionViolationList.some((violation) => violation.name === CONST.VIOLATIONS.AUTO_REPORTED_REJECTED_EXPENSE);
        });
    const shouldWaitForSubmission = shouldCurrentUserSubmitReport(iouReport, chatReport, policy, reportActions);
    // Reports waiting on the current user to submit are their own, so their login is the owner login without a personal details lookup.
    const iouReportOwnerLogin = iouReport?.ownerAccountID === currentUserAccountIDParam ? currentUserEmailParam : undefined;
    // canSubmitReport checks every transaction and its violations, so skip it when the report is not waiting on the current user
    return !!(
        !hasAutoRejectedTransactionsForManager &&
        shouldWaitForSubmission &&
        canSubmitReport(iouReport, iouReportOwnerLogin, policy, transactions, undefined, false, currentUserEmailParam, currentUserAccountIDParam)
    );
}

function canApproveIOU(
    iouReport: OnyxInputOrEntry<Report>,
    policy: OnyxInputOrEntry<Policy>,
    reportMetadata: OnyxEntry<ReportMetadata>,
    currentUserAccountID: number,
    reportTransactions: Transaction[],
) {
    if (!isExpenseReport(iouReport)) {
        return false;
    }

    // State transitions are blocked only on archived or pending-delete policies. Reports archived for other reasons
    // (e.g. the submitter was unshared from the policy) can still move through the workflow.
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    // On a Submit workspace the submitter is also the report manager, so hide Approve for reports they submitted.
    // Mark as paid stays available via the pay flow. This is checked before the paid-group gate so it keeps hiding
    // Approve for the submitter even though Submit workspaces now show Approve (which routes to the upgrade modal) for other users.
    if (isSubmitterApproveBlockedOnSubmitWorkspace(policy, iouReport?.ownerAccountID, currentUserAccountID)) {
        return false;
    }

    // Submit workspaces allow Approve (approving routes through the upgrade flow in approveMoneyRequest).
    const isSubmitWorkspace = isSubmitPolicy(policy);
    if (!policy || !(isPaidGroupPolicyByType(policy.type) || isSubmitWorkspace)) {
        return false;
    }

    const isOnSubmitAndClosePolicy = isSubmitAndClose(policy);
    if (isOnSubmitAndClosePolicy && !isSubmitWorkspace) {
        return false;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    if (hasPendingDEWApprove(reportMetadata, isDEWPolicy)) {
        return false;
    }

    const managerID = iouReport?.managerID ?? CONST.DEFAULT_NUMBER_ID;
    const isCurrentUserManager = managerID === currentUserAccountID;
    const isReportOpen = isOpenExpenseReport(iouReport);
    const isApproved = isReportApproved({report: iouReport});
    const iouSettled = isSettled(iouReport);
    if (reportTransactions.length === 0 || !isCurrentUserManager || isReportOpen || isApproved || iouSettled) {
        return false;
    }
    if (hasOnlyUnsettledExpenses(reportTransactions, iouReport ?? undefined)) {
        return false;
    }
    const isReportPayAtEnd = isPayAtEndExpenseReport(iouReport ?? undefined, reportTransactions);
    const isReportClosed = isClosedReport(iouReport);
    return !isReportPayAtEnd && !isReportClosed;
}

/**
 * Whether the report header shows Approve to the current user. The bill green dot uses it too, so the dot never shows
 * without the button.
 */
function canApproveExpenseReport(
    report: OnyxEntry<Report>,
    reportTransactions: Transaction[],
    currentUserAccountID: number,
    reportMetadata: OnyxEntry<ReportMetadata>,
    policy: OnyxEntry<Policy>,
): boolean {
    // Cheap report-level checks first so the transaction scans below only run for reports the user can approve
    const managerID = report?.managerID ?? CONST.DEFAULT_NUMBER_ID;
    const isCurrentUserManager = managerID === currentUserAccountID;
    if (!report || !isCurrentUserManager || !isExpenseOrBillReport(report) || !isProcessingReport(report) || reportTransactions.length === 0) {
        return false;
    }

    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    if (isSubmitterApproveBlockedOnSubmitWorkspace(policy, getEffectiveSubmitter(report), currentUserAccountID)) {
        return false;
    }

    const isSubmitWorkspace = isSubmitPolicy(policy);
    const isApprovalEnabled = policy?.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL;
    if (!isApprovalEnabled && !isSubmitWorkspace) {
        return false;
    }

    const isDEWPolicy = hasDynamicExternalWorkflow(policy);
    if (hasPendingDEWApprove(reportMetadata, isDEWPolicy)) {
        return false;
    }

    const isAnyReceiptBeingScanned = reportTransactions.some((transaction) => isScanning(transaction));
    if (isAnyReceiptBeingScanned) {
        return false;
    }

    return !hasOnlyUnsettledExpenses(reportTransactions, report);
}

/** Whether the current user can approve the bill now. */
function canApproveBill(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    reportMetadata: OnyxEntry<ReportMetadata>,
    currentUserAccountID: number,
    reportTransactions: Transaction[],
): boolean {
    // canApproveExpenseReport leaves preventSelfApproval to ApprovePrimaryAction so the report header shows a disabled Approve button.
    // The Inbox green dot and Search row hide Approve when preventSelfApproval blocks the current user.
    return (
        isBillReport(report) &&
        !(policy?.preventSelfApproval && isCurrentUserEffectiveSubmitter(report, currentUserAccountID)) &&
        canApproveExpenseReport(report, reportTransactions, currentUserAccountID, reportMetadata, policy)
    );
}

/** As in Auth's PayMoneyRequest, the policy's reimburser and the policy's admins and payments admins pay the bill. */
function isBillPayer(policy: OnyxInputOrEntry<Policy>, currentUserLogin: string): boolean {
    const reimburser = getPolicyReimburserEmail(policy);
    return (!!reimburser && reimburser === currentUserLogin) || policy?.role === CONST.POLICY.ROLE.ADMIN || policy?.role === CONST.POLICY.ROLE.PAYMENTS_ADMIN;
}

/** Whether the current user can pay the bill. The header's Pay button, the green dot and the Pay badge all use it. */
function canPayBill(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>, currentUserLogin: string): boolean {
    // A bill stores the amount owed as a negative reimbursable total, so a total of zero or more leaves nothing to pay.
    if (!report || !isBillReport(report) || report.isWaitingOnBankAccount || getReimbursableTotal(report) >= 0 || isPayBlocked(report, policy, false) || !arePaymentsEnabled(policy)) {
        return false;
    }

    const isFinallyApproved =
        report.stateNum === CONST.REPORT.STATE_NUM.APPROVED && (report.statusNum === CONST.REPORT.STATUS_NUM.APPROVED || report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED);

    // When approvals are turned off on the policy, a submitted bill and a bill whose payment was canceled can be paid without approval.
    const isPayableWithoutApproval =
        policy?.approvalMode === CONST.POLICY.APPROVAL_MODE.OPTIONAL &&
        report.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED &&
        (report.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED || report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED);
    if (!isFinallyApproved && !isPayableWithoutApproval) {
        return false;
    }

    return isBillPayer(policy, currentUserLogin);
}

function canIOUBePaid(
    iouReport: OnyxInputOrEntry<Report>,
    chatReport: OnyxInputOrEntry<Report>,
    policy: OnyxInputOrEntry<Policy>,
    bankAccountList: OnyxEntry<BankAccountList>,
    currentUserLogin: string,
    currentUserAccountID: number,
    transactions: Transaction[] | undefined,
    onlyShowPayElsewhere: boolean,
    isChatReportArchived: boolean,
    invoiceReceiverPolicy?: Policy,
) {
    const iouSettled = isSettled(iouReport);

    // The receiver of an invoice with a linked bill pays the bill, as in Classic, so the invoice offers no Pay.
    if (isEmptyObject(iouReport) || iouReport.isWaitingForCancelledReimbursement || iouReport.isHiddenForBillReceiver) {
        return false;
    }

    if (isBillReport(iouReport)) {
        return canPayBill(iouReport, policy, currentUserLogin);
    }

    if (isInvoiceReport(iouReport)) {
        if (isChatReportArchived || iouSettled || isOpenInvoiceReport(iouReport)) {
            return false;
        }
        if (chatReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
            return chatReport?.invoiceReceiver?.accountID === currentUserAccountID;
        }
        return invoiceReceiverPolicy?.role === CONST.POLICY.ROLE.ADMIN;
    }

    // Invoice payment depends on the receiver policy above, so the sender's reimbursement choice only gates non-invoice reports.
    if (getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO) {
        if (!onlyShowPayElsewhere) {
            return false;
        }
        if (iouReport?.statusNum !== CONST.REPORT.STATUS_NUM.SUBMITTED) {
            return false;
        }
    }

    const isReportPayer = isPayer(currentUserAccountID, currentUserLogin, iouReport, bankAccountList, policy, onlyShowPayElsewhere);

    // The admin pay path is for workspace expense reports. Personal policies should only offer Pay to the actual payer.
    const canPay = isReportPayer || canAdminPayReport(policy, currentUserLogin);

    const spendBreakdown = getMoneyRequestSpendBreakdown(iouReport);
    const {reimbursableSpend, nonReimbursableSpend} = spendBreakdown;
    const isAutoReimbursable = getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES ? false : canBeAutoReimbursed(iouReport, policy);
    const isReportPayAtEnd = isPayAtEndExpenseReport(iouReport ?? undefined, transactions);
    const isProcessing = isProcessingReport(iouReport);
    const isApprovalEnabled = policy ? policy.approvalMode && policy.approvalMode !== CONST.POLICY.APPROVAL_MODE.OPTIONAL : false;
    const isSubmittedWithoutApprovalsEnabled = !isApprovalEnabled && isProcessing;
    const isApproved = isReportApproved({report: iouReport}) || isSubmittedWithoutApprovalsEnabled;
    const isClosed = isClosedReport(iouReport);
    const isReportFinished = (isApproved || isClosed) && !iouReport?.isWaitingOnBankAccount;
    const isIOU = isIOUReport(iouReport);
    const canShowMarkedAsPaidForNegativeAmount = onlyShowPayElsewhere && reimbursableSpend < 0;

    // Nothing is left to reimburse, e.g. the expenses cancel out or not reimbursable, so the report can only be marked as paid to close it out
    const canShowMarkedAsPaidForZeroReimbursableSpend =
        onlyShowPayElsewhere &&
        (nonReimbursableSpend !== 0 || hasSettledZeroReimbursableSpend(spendBreakdown, iouReport, transactions)) &&
        !(policy?.preventPayoutNonReimbursableReports && hasOnlyNonReimbursableTransactions(iouReport?.reportID, transactions));

    if (isIOU && canPay && !iouSettled && reimbursableSpend > 0) {
        return true;
    }

    // TODO: Submit workspaces should show the PAY button and redirect to an upgrade modal instead of hiding it.
    // This will be addressed as part of the Wave 3 "Upgrade on Pay" feature.
    if (isExpenseReport(iouReport) && !isPaidGroupPolicyByType(policy?.type)) {
        return false;
    }

    return (
        canPay &&
        isReportFinished &&
        !iouSettled &&
        (reimbursableSpend > 0 || canShowMarkedAsPaidForNegativeAmount || canShowMarkedAsPaidForZeroReimbursableSpend) &&
        !isPayBlockedByArchivedState(iouReport, policy, isChatReportArchived) &&
        !isAutoReimbursable &&
        !isReportPayAtEnd &&
        (!isExpenseReport(iouReport) || arePaymentsEnabled(policy))
    );
}

function canSubmitReport(
    report: OnyxEntry<Report>,
    reportOwnerLogin: string | undefined,
    policy: OnyxEntry<Policy>,
    transactions: Transaction[],
    allViolations: OnyxCollection<TransactionViolations> | undefined,
    isReportArchived: boolean,
    currentUserEmailParam: string,
    currentUserAccountID: number,
) {
    const isReportOpen = isOpenExpenseReport(report);
    const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;
    const isReportSubmitter = report?.ownerAccountID === currentUserAccountID;
    // A role that cannot create expenses cannot submit its own report.
    const canSubmitOwnReport = !isReportSubmitter || canSubmitOwnReportOnPolicy(policy, currentUserEmailParam);
    const hasAllPendingRTERViolations = allHavePendingRTERViolation(transactions, allViolations, currentUserEmailParam, currentUserAccountID, report, reportOwnerLogin, policy);
    const hasTransactionWithoutRTERViolation = hasAnyTransactionWithoutRTERViolation(
        transactions,
        allViolations,
        currentUserEmailParam,
        currentUserAccountID,
        report,
        reportOwnerLogin,
        policy,
    );
    const hasNoSubmittableTransaction =
        transactions.length > 0 &&
        !transactions.some((transaction) =>
            isTransactionSubmittable(transaction, report, allViolations, currentUserEmailParam, currentUserAccountID, reportOwnerLogin, policy, isScanningTransaction),
        );

    return (
        isReportOpen &&
        canSubmitOwnReport &&
        (report?.ownerAccountID === currentUserAccountID || report?.managerID === currentUserAccountID || isAdmin) &&
        !hasNoSubmittableTransaction &&
        !hasAllPendingRTERViolations &&
        hasTransactionWithoutRTERViolation &&
        !isReportArchived &&
        transactions.length > 0
    );
}

function getBadgeFromIOUReport({
    iouReport,
    chatReport,
    policy,
    reportMetadata,
    invoiceReceiverPolicy,
    currentUserLogin,
    currentUserAccountID,
    iouReportActions,
    isChatReportArchived,
    allViolations,
    reportsTransactions,
}: {
    iouReport: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    reportMetadata: OnyxEntry<ReportMetadata>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    currentUserLogin: string;
    currentUserAccountID: number;
    iouReportActions: OnyxEntry<ReportActions>;
    isChatReportArchived: boolean;
    allViolations: OnyxCollection<TransactionViolations> | undefined;

    /** Transactions grouped by reportID. Falls back to the module-level transactions cache when omitted. */
    reportsTransactions?: Record<string, Transaction[]>;
}): ValueOf<typeof CONST.REPORT.ACTION_BADGE> | undefined {
    // Prefer the transactions the reportAttributes derived value computes from, because the module-level cache updates on its
    // own schedule and can still show a report as empty after its first expense is added.
    // TODO: https://github.com/Expensify/App/issues/66512
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const reportTransactions = getReportTransactions(iouReport?.reportID, reportsTransactions);

    if (isReportExcludedForHeldExpenses(iouReport, reportTransactions, iouReportActions, currentUserAccountID)) {
        return undefined;
    }

    const isReportPayer = isPayer(currentUserAccountID, currentUserLogin, iouReport, undefined, policy, false);
    const canBePaidNow =
        (isInvoiceReport(iouReport) || isReportPayer) &&
        canIOUBePaid(iouReport, chatReport, policy, undefined, currentUserLogin, currentUserAccountID, undefined, false, isChatReportArchived, invoiceReceiverPolicy);
    if (canBePaidNow) {
        return CONST.REPORT.ACTION_BADGE.PAY;
    }
    // Pay-elsewhere path: covers negative reimbursable spend (mark-as-paid flow for credits).
    // Skip the PAY badge when nothing is owed (every expense is non-reimbursable, or the reimbursable spend is settled at $0) -
    // paying is optional and should not pin the report in the LHN.
    const canPayElsewhereActor = isPayer(currentUserAccountID, currentUserLogin, iouReport, undefined, policy, true);
    const canBePaidElsewhere =
        (isInvoiceReport(iouReport) || canPayElsewhereActor) &&
        canIOUBePaid(iouReport, chatReport, policy, undefined, currentUserLogin, currentUserAccountID, undefined, true, isChatReportArchived, invoiceReceiverPolicy);
    if (canBePaidElsewhere) {
        return isPayOptional(iouReport) ? undefined : CONST.REPORT.ACTION_BADGE.PAY;
    }
    if (canApproveIOU(iouReport, policy, reportMetadata, currentUserAccountID, reportTransactions)) {
        return CONST.REPORT.ACTION_BADGE.APPROVE;
    }
    const isWaitingSubmitFromCurrentUser = canSubmitAndIsAwaitingForCurrentUser(
        iouReport,
        chatReport,
        policy,
        reportTransactions,
        allViolations,
        currentUserLogin,
        currentUserAccountID,
        iouReportActions,
    );
    if (isWaitingSubmitFromCurrentUser) {
        return CONST.REPORT.ACTION_BADGE.SUBMIT;
    }
    // An empty open report can't be submitted yet, so point the user at adding an expense. This matches the report's "Add expense" button.
    // Only label a chat that is already flagged as needing attention, so this never adds a green dot on its own.
    // With harvesting on, an empty report never sets that flag (see getOutstandingChildRequest), so any dot was caused by another report.
    // Rules only matter for processing reports, and this only runs for open ones, so none are passed.
    if (
        chatReport?.hasOutstandingChildRequest === true &&
        !policy?.harvesting?.enabled &&
        isOpenExpenseReport(iouReport) &&
        shouldShowAddExpenseAction({report: iouReport, reportTransactions, isChatReportArchived, rules: undefined, policy, currentUserAccountID})
    ) {
        return CONST.REPORT.ACTION_BADGE.ADD;
    }
    return undefined;
}

/**
 * Determines if a p2p IOU can be paid by the current user using only the REPORTPREVIEW action's
 * child* fields, without requiring the full IOU report to be loaded in Onyx. This is used as a
 * fallback when the IOU report hasn't been fetched yet (e.g. right after login).
 */
function canPayIOUFromReportAction(action: ReportAction, chatReport: OnyxEntry<Report>, currentUserAccountID: number): boolean {
    return (
        action.childType === CONST.REPORT.TYPE.IOU &&
        action.childReportID === chatReport?.iouReportID &&
        action.childManagerAccountID === currentUserAccountID &&
        action.childStatusNum !== CONST.REPORT.STATUS_NUM.REIMBURSED
    );
}

function getIOUReportActionWithBadge({
    chatReport,
    policy,
    reportMetadata,
    invoiceReceiverPolicy,
    currentUserLogin,
    currentUserAccountID,
    chatReportActions,
    allViolations,
    isChatReportArchived,
    allReports,
    allReportActionsParam,
    reportsTransactions,
    allReportNameValuePairs,
    isTravelApprovalEnabled = false,
}: {
    chatReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    reportMetadata: OnyxEntry<ReportMetadata>;
    invoiceReceiverPolicy: OnyxEntry<Policy>;
    currentUserLogin: string;
    currentUserAccountID: number;
    chatReportActions: OnyxEntry<ReportActions>;
    allViolations: OnyxCollection<TransactionViolations> | undefined;
    isChatReportArchived: boolean;
    allReports?: OnyxCollection<Report>;
    allReportActionsParam?: OnyxCollection<ReportActions>;
    reportsTransactions?: Record<string, Transaction[]>;
    allReportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    isTravelApprovalEnabled?: boolean;
}): {
    reportAction: OnyxEntry<ReportAction>;
    actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;
    isBlockedOnlyByHeldReports: boolean;
} {
    let actionBadge: ValueOf<typeof CONST.REPORT.ACTION_BADGE> | undefined;
    let earliestAction: ReportAction | undefined;
    let earliestAddAction: ReportAction | undefined;
    let hasHeldReport = false;
    let hasUnresolvedOutstandingReport = false;

    // Opening a trip room loads its trip preview for people outside the chat too, and they get the badge on the trip room
    const canSeeTripPreviews = isTravelApprovalEnabled && !isHiddenForCurrentUser(getReportNotificationPreference(chatReport, currentUserAccountID));

    for (const action of Object.values(chatReportActions ?? {})) {
        // A trip preview asks the approver to Approve while a booking in its trip room waits on them
        if (canSeeTripPreviews && isTripPreview(action)) {
            const tripData = allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${getOriginalMessage(action)?.linkedReportID}`]?.tripData;
            if (canApproveAnyBooking(tripData, currentUserAccountID) && (!earliestAction || isOlderReportAction(action, earliestAction))) {
                earliestAction = action;
                actionBadge = CONST.REPORT.ACTION_BADGE.APPROVE;
            }
            continue;
        }
        if (action?.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW || isDeletedAction(action)) {
            continue;
        }
        // Prefer the report from the fresh `allReports` snapshot (when supplied by the reportAttributes derived value)
        // over the module-level Onyx cache, which can be stale mid-recompute and surface a deleted report's badge.
        const iouReport = getReportOrDraftReport({reportID: action.childReportID, report: allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${action.childReportID}`]});

        // A report deleted offline still lives in Onyx (pendingFields.preview === DELETE) until the queue flushes,
        // so skip it here — otherwise its preview keeps surfacing a stale "Mark as done"/action badge in the LHN.
        if (isReportPendingDelete(iouReport)) {
            continue;
        }

        if (!iouReport) {
            // Fallback for p2p IOUs when the IOU report isn't loaded in Onyx yet (e.g. right after login).
            // Use the REPORTPREVIEW action's child* fields to determine PAY badge without the full report.
            if (chatReport?.hasOutstandingChildRequest && canPayIOUFromReportAction(action, chatReport, currentUserAccountID)) {
                if (!earliestAction || isOlderReportAction(action, earliestAction)) {
                    earliestAction = action;
                    actionBadge = CONST.REPORT.ACTION_BADGE.PAY;
                }
            } else if (action.childStatusNum !== CONST.REPORT.STATUS_NUM.REIMBURSED && action.childStatusNum !== CONST.REPORT.STATUS_NUM.CLOSED) {
                // A preview whose report is not loaded yet may still need action. A missing status counts as unresolved.
                // Reimbursed and closed previews are settled, so they must not keep the chat in To-do.
                hasUnresolvedOutstandingReport = true;
            }
            continue;
        }

        const iouReportActions = allReportActionsParam?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`];
        // Hold checks read the caller snapshot when one was passed, and the transaction cache otherwise.
        // eslint-disable-next-line @typescript-eslint/no-deprecated
        const childTransactions = getReportTransactions(iouReport.reportID, reportsTransactions);

        // An all-held report yields no badge, so it can't win the "oldest action" race and hide a sibling report that
        // still needs action from the current user.
        const badge = getBadgeFromIOUReport({
            iouReport,
            chatReport,
            policy,
            reportMetadata,
            invoiceReceiverPolicy,
            currentUserLogin,
            currentUserAccountID,
            iouReportActions,
            isChatReportArchived,
            allViolations,
            reportsTransactions,
        });
        if (!badge) {
            // A missing badge is not enough: an empty open draft also has none. Only a held-excluded child counts.
            if (isReportExcludedForHeldExpenses(iouReport, childTransactions, iouReportActions, currentUserAccountID)) {
                hasHeldReport = true;
            } else if (
                childTransactions.length === 0 &&
                iouReport.statusNum !== CONST.REPORT.STATUS_NUM.OPEN &&
                iouReport.statusNum !== CONST.REPORT.STATUS_NUM.REIMBURSED &&
                iouReport.statusNum !== CONST.REPORT.STATUS_NUM.CLOSED
            ) {
                // A submitted or approved child with no transactions yet cannot be told apart from a held one.
                hasUnresolvedOutstandingReport = true;
            }
            continue;
        }

        // Add is a fallback, so an empty report never hides a sibling report that is ready to submit, approve or pay.
        if (badge === CONST.REPORT.ACTION_BADGE.ADD) {
            if (!earliestAddAction || isOlderReportAction(action, earliestAddAction)) {
                earliestAddAction = action;
            }
            continue;
        }

        if (!earliestAction || isOlderReportAction(action, earliestAction)) {
            earliestAction = action;
            actionBadge = badge;
        }
    }

    // A submitter who can add an expense to an empty report is not blocked only by held reports. An approver cannot
    // add expenses to someone else's report, so that chat stays out of To-do when every submitted child is held.
    const isBlockedOnlyByHeldReports = !earliestAction && !earliestAddAction && hasHeldReport && !hasUnresolvedOutstandingReport;
    if (!earliestAction && earliestAddAction) {
        return {reportAction: earliestAddAction, actionBadge: CONST.REPORT.ACTION_BADGE.ADD, isBlockedOnlyByHeldReports};
    }

    return {reportAction: earliestAction, actionBadge, isBlockedOnlyByHeldReports};
}

function hasOutstandingChildRequest(
    chatReport: Report,
    iouReportOrIDorArray: OnyxEntry<Report> | string | Array<OnyxEntry<Report>>,
    currentUserEmailParam: string,
    currentUserAccountIDParam: number,
    allTransactionViolations: OnyxCollection<TransactionViolations>,
    bankAccountList: OnyxEntry<BankAccountList>,
    isChatReportArchived: boolean,
) {
    const reportActions = getAllReportActions(chatReport.reportID);
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(chatReport.policyID);

    const excludedReportIDSet = new Set<string>();
    if (typeof iouReportOrIDorArray === 'string') {
        excludedReportIDSet.add(iouReportOrIDorArray);
    } else if (Array.isArray(iouReportOrIDorArray)) {
        for (const iouReport of iouReportOrIDorArray) {
            if (!iouReport?.reportID) {
                continue;
            }
            excludedReportIDSet.add(iouReport.reportID);
        }
    }

    return Object.values(reportActions).some((action) => {
        const iouReportID = getIOUReportIDFromReportActionPreview(action);
        if (!iouReportID || action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || isDeletedAction(action) || excludedReportIDSet.has(iouReportID)) {
            return false;
        }

        const iouReport =
            typeof iouReportOrIDorArray !== 'string' && !Array.isArray(iouReportOrIDorArray) && iouReportOrIDorArray?.reportID === iouReportID
                ? iouReportOrIDorArray
                : getReportOrDraftReport({reportID: iouReportID, reportDraft: {}});
        const transactions = getReportTransactions(iouReportID);
        const reportMetadata = allReportMetadata?.[`${ONYXKEYS.COLLECTION.REPORT_METADATA}${iouReportID}`];
        const invoiceReceiverPolicyID = chatReport?.invoiceReceiver && 'policyID' in chatReport.invoiceReceiver ? chatReport.invoiceReceiver.policyID : undefined;
        // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
        const invoiceReceiverPolicy = getPolicy(invoiceReceiverPolicyID);
        return (
            ((isInvoiceReport(iouReport) || isPayer(currentUserAccountIDParam, currentUserEmailParam, iouReport, bankAccountList, policy, false)) &&
                canIOUBePaid(
                    iouReport,
                    chatReport,
                    policy,
                    bankAccountList,
                    currentUserEmailParam,
                    currentUserAccountIDParam,
                    transactions,
                    false,
                    isChatReportArchived,
                    invoiceReceiverPolicy,
                )) ||
            canApproveIOU(iouReport, policy, reportMetadata, currentUserAccountIDParam, transactions) ||
            canSubmitAndIsAwaitingForCurrentUser(
                iouReport,
                chatReport,
                policy,
                transactions,
                allTransactionViolations,
                currentUserEmailParam,
                currentUserAccountIDParam,
                getAllReportActions(iouReportID),
            )
        );
    });
}

/**
 * Determines if the current user should submit the report
 */
function shouldCurrentUserSubmitReport(iouReport: OnyxEntry<Report>, chatReport: OnyxEntry<Report>, policy: OnyxEntry<Policy>, reportActions?: OnyxEntry<ReportActions> | ReportAction[]) {
    const hasBeenReopenedOrRetracted = hasReportBeenReopened(iouReport, reportActions) || hasReportBeenRetracted(iouReport, reportActions);
    const isOwnReportAndRetracted = isReportOwner(iouReport) && hasBeenReopenedOrRetracted;
    return isOwnReportAndRetracted || isWaitingForSubmissionFromCurrentUser(chatReport, policy);
}

function canDeleteCardTransaction(transaction: OnyxEntry<Transaction>, policy: OnyxEntry<Policy>, cardList: OnyxEntry<CardList>): boolean {
    if (isExpensifyCardTransaction(transaction)) {
        return false;
    }

    const isCardTransaction = isManagedCardTransaction(transaction);
    if (!isCardTransaction) {
        return true;
    }

    if (policy?.role === CONST.POLICY.ROLE.ADMIN) {
        return true;
    }

    if (!cardList) {
        return false;
    }

    return isTransactionOwner(transaction, cardList) && transaction?.comment?.liabilityType === CONST.TRANSACTION.LIABILITY_TYPE.ALLOW;
}

type CanDeleteMoneyRequestReportParams = {
    report: OnyxEntry<Report>;
    reportTransactions: Transaction[];
    reportActions: ReportAction[];
    currentUserAccountID: number;
    rules: OnyxCollection<Rule>;
    reportOwnerLogin: string | undefined;
    reportManagerLogin: string | undefined;
    policy: OnyxEntry<Policy>;
    cardList: OnyxEntry<CardList>;
    isReportLevelDelete?: boolean;
    isReportArchived?: boolean;
};

/**
 * Both the report-level and the transaction-level delete flows pass the money request report here, so they are
 * indistinguishable from the arguments alone. `isReportLevelDelete` tells them apart, and defaults to the
 * restrictive case so a caller that omits it never widens who can delete.
 */
function canDeleteMoneyRequestReport({
    report,
    reportTransactions,
    reportActions,
    currentUserAccountID,
    rules,
    reportOwnerLogin,
    reportManagerLogin,
    policy,
    cardList,
    isReportLevelDelete = false,
    isReportArchived = false,
}: CanDeleteMoneyRequestReportParams): boolean {
    if (isReportArchived) {
        return false;
    }

    // Auth can't delete a bill, and the bill must keep the expenses of the vendor's invoice.
    if (isBillReport(report)) {
        return false;
    }

    const isReportPolicyAdmin = isPolicyAdmin(policy);
    const transaction = reportTransactions.at(0);
    const transactionID = transaction?.transactionID;
    const iouAction = transactionID ? getIOUActionForTransactionID(reportActions, transactionID) : undefined;
    const isOwner = iouAction?.actorAccountID === currentUserAccountID;
    const isReportOpenOrProcessing = isOpenReport(report) || isProcessingReport(report);
    const isSingleTransaction = reportTransactions.length === 1;

    if (reportTransactions.length > 0 && reportTransactions.every((t) => isDemoTransaction(t))) {
        return true;
    }

    const hasExpensifyCardTransaction = reportTransactions.some(isExpensifyCardTransaction);
    const hasRestrictedCorporateCardTransaction = reportTransactions.some(isCorporateCardTransaction);
    // Expensify Card transactions cannot be deleted or unreported, including by workspace admins.
    if (isReportLevelDelete && hasExpensifyCardTransaction) {
        return false;
    }

    // Admins can delete reports containing third-party card expenses because those expenses become unreported.
    if (isReportLevelDelete && !isReportPolicyAdmin && hasRestrictedCorporateCardTransaction) {
        return false;
    }

    const isUnreported = isSelfDM(report) || transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const canCardTransactionBeDeleted = canDeleteCardTransaction(transaction, policy, cardList);

    if (isUnreported) {
        // A legacy unreported expense can have no IOU action, so its owner is decided from the transaction and the user's own cards
        const isUnreportedOwner = iouAction ? isOwner : !!transaction && isUnreportedTransactionOwnedByCurrentUser(transaction, isTransactionOwner(transaction, cardList));
        return isUnreportedOwner && canCardTransactionBeDeleted;
    }

    // Admins can delete a draft report even when they are not its submitter, but not its individual expenses.
    const isDraft = report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN && report?.stateNum === CONST.REPORT.STATE_NUM.OPEN;
    if (isDraft && isReportPolicyAdmin && isReportLevelDelete) {
        return true;
    }

    if (isInvoiceReport(report)) {
        return report?.ownerAccountID === currentUserAccountID && isReportOpenOrProcessing;
    }

    // Users cannot delete a report in the unreported or IOU cases, but they can delete individual transactions.
    // So we check if the reportTransactions length is 1 which means they're viewing a single transaction and thus can delete it.
    if (isIOUReport(report)) {
        return isSingleTransaction && isOwner && isReportOpenOrProcessing;
    }

    if (isExpenseReport(report)) {
        if (!isOpenReport(report) && !(isProcessingReport(report) && isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin, reportActions))) {
            return false;
        }

        const isSubmitterOrAdmin = isCurrentUserSubmitter(report, currentUserAccountID) || isPolicyAdmin(policy);
        if (isSubmitterOrAdmin && isSingleTransaction && isManagedCardTransaction(transaction)) {
            return canCardTransactionBeDeleted;
        }

        return isCurrentUserSubmitter(report, currentUserAccountID);
    }

    return false;
}

/**
 * Can only delete if the author is this user and the action is an ADD_COMMENT action or an IOU action in an unsettled report, or if the user is a
 * policy admin
 */
function canDeleteReportAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
    reportID: string | undefined,
    transaction: OnyxEntry<Transaction> | undefined,
    transactions: OnyxCollection<Transaction>,
    childReportActions: OnyxCollection<ReportAction>,
    currentUserAccountID: number,
    rules: OnyxCollection<Rule>,
    // The full list is needed because the report being checked is resolved below, from the narrowed reportID.
    personalDetails: OnyxEntry<PersonalDetailsList>,
    cardList: OnyxEntry<CardList>,
    isReportArchived = false,
): boolean {
    const report = getReportOrDraftReport({reportID});
    const isActionOwner = reportAction?.actorAccountID === currentUserAccountID;
    const policy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`] ?? undefined;

    if (isDemoTransaction(transaction)) {
        return true;
    }

    if (isMoneyRequestAction(reportAction)) {
        const canCardTransactionBeDeleted = canDeleteCardTransaction(transaction, policy, cardList);
        // For now, users cannot delete split actions
        const isSplitAction = getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT;

        if (isSplitAction) {
            return false;
        }

        if (isActionOwner) {
            if (!isEmptyObject(report) && (isMoneyRequestReport(report) || isInvoiceReport(report))) {
                // TODO: Pass reportOwnerLogin in Part 12, once canDeleteTransaction takes it first.
                // isAwaitingFirstLevelApproval falls back to the personal details store until then. See https://github.com/Expensify/App/issues/66413.
                return canDeleteTransaction(report, rules, isReportArchived) && canCardTransactionBeDeleted;
            }
            if (isTrackExpenseAction(reportAction)) {
                return canCardTransactionBeDeleted;
            }
            return true;
        }
    }

    if (report && isReportPreviewAction(reportAction)) {
        return canDeleteMoneyRequestReport({
            report,
            reportTransactions: Object.values(transactions ?? {}).filter((t): t is Transaction => !!t),
            reportActions: Object.values(childReportActions ?? {}).filter((action): action is ReportAction => !!action),
            currentUserAccountID,
            rules,
            reportOwnerLogin: getLoginByAccountID(report.ownerAccountID, personalDetails),
            reportManagerLogin: getLoginByAccountID(report.managerID, personalDetails),
            policy,
            cardList,
            isReportLevelDelete: true,
            isReportArchived,
        });
    }

    if (
        reportAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT ||
        reportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ||
        isCreatedTaskReportAction(reportAction) ||
        isCreatedSupportTicketReportAction(reportAction) ||
        reportAction?.actorAccountID === CONST.ACCOUNT_ID.CONCIERGE
    ) {
        return false;
    }

    const isAdmin = policy?.type !== CONST.POLICY.TYPE.PERSONAL && policy?.role === CONST.POLICY.ROLE.ADMIN && !isEmptyObject(report);

    return isActionOwner || isAdmin;
}

/**
 * Returns true if Concierge is one of the chat participants (1:1 as well as group chats)
 */
function chatIncludesConcierge(report: Partial<OnyxEntry<Report>>): boolean {
    const participantAccountIDs = Object.keys(report?.participants ?? {}).map(Number);
    return participantAccountIDs.includes(CONST.ACCOUNT_ID.CONCIERGE);
}

/**
 * Returns true if there is any automated expensify account `in accountIDs
 */
function hasAutomatedExpensifyAccountIDs(accountIDs: number[]): boolean {
    return accountIDs.some((accountID) => CONST.EXPENSIFY_ACCOUNT_IDS.includes(accountID));
}

function getReportRecipientAccountIDs(report: OnyxEntry<Report>, currentLoginAccountID: number): number[] {
    let finalReport: OnyxEntry<Report> = report;
    // In 1:1 chat threads, the participants will be the same as parent report. If a report is specifically a 1:1 chat thread then we will
    // get parent report and use its participants array.
    if (isThread(report) && !(isTaskReport(report) || isSupportTicket(report) || isMoneyRequestReport(report))) {
        const parentReport = getReport(report?.parentReportID, deprecatedAllReports);
        if (isOneOnOneChat(parentReport)) {
            finalReport = parentReport;
        }
    }

    let finalParticipantAccountIDs: number[] = [];
    if (isTaskReport(report)) {
        // Task reports `managerID` will change when assignee is changed, in that case the old `managerID` is still present in `participants`
        // along with the new one. We only need the `managerID` as a participant here.
        finalParticipantAccountIDs = report?.managerID ? [report?.managerID] : [];
    } else {
        finalParticipantAccountIDs = Object.keys(finalReport?.participants ?? {}).map(Number);
    }

    const otherParticipantsWithoutExpensifyAccountIDs = finalParticipantAccountIDs.filter((accountID) => {
        if (accountID === currentLoginAccountID) {
            return false;
        }
        if (CONST.EXPENSIFY_ACCOUNT_IDS.includes(accountID)) {
            return false;
        }
        return true;
    });

    return otherParticipantsWithoutExpensifyAccountIDs;
}

/**
 * Whether the time row should be shown for a report.
 */
function canShowReportRecipientLocalTime(personalDetails: OnyxEntry<PersonalDetailsList>, report: OnyxEntry<Report>, accountID: number): boolean {
    const reportRecipientAccountIDs = getReportRecipientAccountIDs(report, accountID);
    const hasMultipleParticipants = reportRecipientAccountIDs.length > 1;
    const reportRecipient = personalDetails?.[reportRecipientAccountIDs[0]];
    const reportRecipientTimezone = reportRecipient?.timezone ?? CONST.DEFAULT_TIME_ZONE;
    const isReportParticipantValidated = reportRecipient?.validated ?? false;
    return !!(
        !hasMultipleParticipants &&
        !isChatRoom(report) &&
        !isPolicyExpenseChat(getRootParentReport({report})) &&
        reportRecipient &&
        reportRecipientTimezone?.selected &&
        isReportParticipantValidated
    );
}

/**
 * Shorten last message text to fixed length and trim spaces.
 */
function formatReportLastMessageText(lastMessageText: string | undefined, isModifiedExpenseMessage = false): string {
    if (isModifiedExpenseMessage) {
        return String(lastMessageText).trim().replaceAll(CONST.REGEX.LINE_BREAK, '').trim();
    }

    return formatLastMessageText(lastMessageText);
}

/**
 * Helper method to return the default avatar associated with the given login
 */
function getDefaultWorkspaceAvatar(workspaceName?: string): React.FC<SvgProps> {
    if (!workspaceName) {
        return defaultWorkspaceAvatars.WorkspaceBuilding;
    }

    // Remove all chars not A-Z or 0-9 including underscore
    const alphaNumeric = workspaceName
        .normalize('NFD')
        .replaceAll(/[^0-9a-z]/gi, '')
        .toUpperCase();

    const workspace = `Workspace${alphaNumeric[0]}`;

    return hasKey(defaultWorkspaceAvatars, workspace) ? defaultWorkspaceAvatars[workspace] : defaultWorkspaceAvatars.WorkspaceBuilding;
}

/**
 * Helper method to return the default avatar testID associated with the given login
 */
function getDefaultWorkspaceAvatarTestID(workspaceName: string): string {
    if (!workspaceName) {
        return defaultAvatarBuildingIconTestID;
    }

    // Remove all chars not A-Z or 0-9 including underscore
    const alphaNumeric = workspaceName
        .normalize('NFD')
        .replaceAll(/[^0-9a-z]/gi, '')
        .toLowerCase();

    return !alphaNumeric ? defaultAvatarBuildingIconTestID : `SvgDefaultAvatar_${alphaNumeric[0]} Icon`;
}

/**
 * Helper method to return the default avatar associated with the given reportID
 */
function getDefaultGroupAvatar(reportID?: string): IconAsset {
    if (!reportID) {
        return defaultGroupAvatars.Avatar1;
    }
    const avatarName = `Avatar${(Number(reportID) % CONST.DEFAULT_GROUP_AVATAR_COUNT) + 1}`;

    // A reportID without a numbered avatar (not a whole positive number) gets the avatar of a missing reportID
    return hasKey(defaultGroupAvatars, avatarName) ? defaultGroupAvatars[avatarName] : defaultGroupAvatars.Avatar1;
}

/**
 * Returns the appropriate icons for the given chat report using the stored personalDetails.
 * The Avatar sources can be URLs or Icon components according to the chat type.
 */
function getIconsForParticipants(participants: number[], personalDetails: OnyxInputOrEntry<PersonalDetailsList>): Icon[] {
    const participantsList = participants || [];
    const avatars: Icon[] = [];

    for (const accountID of participantsList) {
        const avatarSource = personalDetails?.[accountID]?.avatar ?? getDefaultAvatarURL({accountID});
        const displayNameLogin = personalDetails?.[accountID]?.displayName ? personalDetails?.[accountID]?.displayName : personalDetails?.[accountID]?.login;
        const userIcon = {
            id: accountID,
            source: avatarSource,
            type: CONST.ICON_TYPE_AVATAR,
            name: displayNameLogin ?? '',
            fallbackIcon: personalDetails?.[accountID]?.fallbackIcon ?? '',
        };
        avatars.push(userIcon);
    }

    return avatars;
}

/**
 * Cache the workspace icons
 */
const workSpaceIconsCache = new Map<string, {name: string; icon: Icon}>();

/**
 * Given a report, return the associated workspace icon.
 */
function getWorkspaceIcon(report: OnyxInputOrEntry<Report>, translate: LocalizedTranslate, policy?: OnyxInputOrEntry<Policy>): Icon {
    const workspaceName = getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
    const cacheKey = report?.policyID ?? workspaceName;
    const iconFromCache = workSpaceIconsCache.get(cacheKey);
    const reportPolicy = policy ?? allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
    const policyAvatarURL = reportPolicy ? reportPolicy?.avatarURL : report?.policyAvatar;
    const policyExpenseChatAvatarSource = policyAvatarURL || getDefaultWorkspaceAvatar(workspaceName);

    const isSameAvatarURL = iconFromCache?.icon?.source === policyExpenseChatAvatarSource;
    const hasWorkSpaceNameChanged = iconFromCache?.name !== workspaceName;

    if (iconFromCache && (isSameAvatarURL || policyAvatarURL === undefined) && !hasWorkSpaceNameChanged) {
        return iconFromCache.icon;
    }

    const workspaceIcon: Icon = {
        source: policyExpenseChatAvatarSource || defaultWorkspaceAvatars.WorkspaceBuilding,
        type: CONST.ICON_TYPE_WORKSPACE,
        name: workspaceName,
        id: report?.policyID,
    };
    workSpaceIconsCache.set(cacheKey, {name: workspaceName, icon: workspaceIcon});
    return workspaceIcon;
}

/**
 * Gets the personal details for a login by looking in the personal details store. If it doesn't exist in Onyx,
 * then a default object is constructed.
 */
function getPersonalDetailsForAccountID(accountID: number | undefined, personalDetailsData?: Partial<PersonalDetailsList>): Partial<PersonalDetails> {
    if (!accountID) {
        return {};
    }

    const defaultDetails = {
        isOptimisticPersonalDetail: true,
    };

    if (!personalDetailsData) {
        return getPersonalDetail(accountID) ?? defaultDetails;
    }

    return personalDetailsData?.[accountID] ?? defaultDetails;
}

/**
 * Returns the personal details or a default object if the personal details are not available.
 */
function getPersonalDetailsOrDefault(personalDetails: Partial<PersonalDetails> | undefined | null): Partial<PersonalDetails> {
    return personalDetails ?? {isOptimisticPersonalDetail: true};
}

const phoneNumberCache: Record<string, string> = {};

/**
 * Get the displayName for a single report participant.
 */
function getDisplayNameForParticipant({
    accountID,
    shouldUseShortForm = false,
    shouldFallbackToHidden = true,
    shouldAddCurrentUserPostfix = false,
    personalDetailsData = getAllPersonalDetails(),
    shouldRemoveDomain = false,
    formatPhoneNumber,
    hiddenTranslation: hiddenTranslationOverride,
    youTranslation,
}: {
    accountID?: number;
    shouldUseShortForm?: boolean;
    shouldFallbackToHidden?: boolean;
    shouldAddCurrentUserPostfix?: boolean;
    personalDetailsData?: Partial<PersonalDetailsList>;
    shouldRemoveDomain?: boolean;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    /**
     * Pre-resolved "Hidden" string, passed instead of a `translate` function. Callers resolve it once (e.g. `translate('common.hidden')`,
     * hoisted out of loops) and pass the value. English-only persisted messages pass the English literal. Defaults to the cached
     * module value when omitted. Mirrors `getPolicyName`'s `unavailableTranslation`.
     */
    hiddenTranslation?: string;
    /** Pre-resolved lowercase "you" string for the `shouldAddCurrentUserPostfix` "(you)" suffix. */
    youTranslation?: string;
}): string {
    if (!accountID) {
        return '';
    }

    const personalDetails = getPersonalDetailsOrDefault(personalDetailsData?.[accountID]);
    if (!personalDetails) {
        return '';
    }

    const login = personalDetails.login ?? '';

    // Check if the phone number is already cached
    let formattedLogin = phoneNumberCache[login];
    if (!formattedLogin) {
        formattedLogin = formatPhoneNumber(login);
        // Store the formatted phone number in the cache
        phoneNumberCache[login] = formattedLogin;
    }

    // This is to check if account is an invite/optimistically created one
    // and prevent from falling back to 'Hidden', so a correct value is shown
    // when searching for a new user. Optimistic personal details that already have a known displayName
    // (e.g. an agent pending creation, or an imported device contact) fall through to the normal name
    // resolution below instead, so that name is shown rather than an empty/placeholder login.
    if (personalDetails.isOptimisticPersonalDetail === true && !personalDetails.displayName) {
        return formattedLogin;
    }

    // For selfDM, we display the user's displayName followed by '(you)' as a postfix
    const shouldAddPostfix = shouldAddCurrentUserPostfix && accountID === deprecatedCurrentUserAccountID;

    // Resolve the "Hidden" fallback once from the passed string (or the cached module value), never via a per-call `translate`.
    const resolvedHiddenTranslation = hiddenTranslationOverride ?? hiddenTranslation;
    let longName = temporaryGetDisplayNameOrDefault({
        passedPersonalDetails: personalDetails,
        defaultValue: formattedLogin,
        shouldFallbackToHidden,
        shouldAddCurrentUserPostfix: shouldAddPostfix,
        youAfterTranslation: youTranslation,
        hiddenAfterTranslation: resolvedHiddenTranslation,
        formatPhoneNumber,
    });

    if (shouldRemoveDomain && longName === formattedLogin) {
        longName = longName.split('@').at(0) ?? '';
    }

    // If the user's personal details (first name) should be hidden, make sure we return "hidden" instead of the short name
    if (shouldFallbackToHidden && longName === resolvedHiddenTranslation) {
        return longName;
    }

    const shortName = personalDetails.firstName ? personalDetails.firstName : longName;
    return shouldUseShortForm ? shortName : longName;
}

function excludeParticipantsForDisplay(
    participantsIDs: number[],
    allReportParticipants: Participants,
    reportMetadata?: OnyxEntry<ReportMetadata>,
    excludeOptions?: {
        shouldExcludeHidden?: boolean;
        shouldExcludeDeleted?: boolean;
        shouldExcludeCurrentUser?: boolean;
    },
): number[] {
    if (!excludeOptions) {
        return participantsIDs;
    }

    const {shouldExcludeHidden = false, shouldExcludeDeleted = false, shouldExcludeCurrentUser = false} = excludeOptions;

    return participantsIDs.filter((accountID) => {
        if (shouldExcludeCurrentUser && accountID === deprecatedCurrentUserAccountID) {
            return false;
        }

        const reportParticipant = allReportParticipants[accountID];
        // An empty preference is used by legacy rooms for members who have access but have not set a preference yet.
        // Only an explicit hidden preference should remove a known member from the members list.
        if (shouldExcludeHidden && (!reportParticipant || reportParticipant.notificationPreference === CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN)) {
            return false;
        }

        if (
            shouldExcludeDeleted &&
            reportMetadata?.pendingChatMembers?.findLast((member) => Number(member.accountID) === accountID)?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE
        ) {
            return false;
        }

        return true;
    });
}

function getParticipantsAccountIDsForDisplay(
    report: OnyxEntry<Report>,
    reportMetadata: OnyxEntry<ReportMetadata>,
    shouldExcludeHidden = false,
    shouldExcludeDeleted = false,
    shouldForceExcludeCurrentUser = false,
    personalDetails: OnyxEntry<PersonalDetailsList> = getAllPersonalDetails(),
): number[] {
    const reportParticipants = report?.participants ?? {};
    let participantsEntries = Object.entries(reportParticipants);

    // We should not show participants that have an optimistic entry with the same login in the personal details
    const nonOptimisticLoginMap: Record<string, boolean | undefined> = {};

    for (const entry of participantsEntries) {
        const [accountID] = entry;
        const personalDetail = personalDetails?.[accountID];
        if (personalDetail?.login && !personalDetail.isOptimisticPersonalDetail) {
            nonOptimisticLoginMap[personalDetail.login] = true;
        }
    }

    participantsEntries = participantsEntries.filter(([accountID]) => {
        const personalDetail = personalDetails?.[accountID];
        if (personalDetail?.login && personalDetail.isOptimisticPersonalDetail) {
            return !nonOptimisticLoginMap[personalDetail.login];
        }
        return true;
    });

    let participantsIds = participantsEntries.map(([accountID]) => Number(accountID));

    // For 1:1 chat, we don't want to include the current user as a participant in order to not mark 1:1 chats as having multiple participants
    // For system chat, we want to display Expensify as the only participant
    const shouldExcludeCurrentUser = isOneOnOneChat(report) || isSystemChat(report) || shouldForceExcludeCurrentUser;

    if (shouldExcludeCurrentUser || shouldExcludeHidden || shouldExcludeDeleted) {
        participantsIds = excludeParticipantsForDisplay(participantsIds, reportParticipants, reportMetadata, {shouldExcludeHidden, shouldExcludeDeleted, shouldExcludeCurrentUser});
    }

    return participantsIds.filter((accountID) => isNumber(accountID));
}

function getParticipantsList(report: Report, personalDetails: OnyxEntry<PersonalDetailsList>, isRoomMembersList = false, reportMetadata: OnyxEntry<ReportMetadata> = undefined): number[] {
    const shouldExcludeHiddenParticipants = !isGroupChat(report) && !isInvoiceReport(report) && !isMoneyRequestReport(report) && !isMoneyRequest(report) && !isPolicyExpenseChat(report);
    const chatParticipants = getParticipantsAccountIDsForDisplay(report, reportMetadata, isRoomMembersList || shouldExcludeHiddenParticipants, false, false, personalDetails);

    return chatParticipants.filter((accountID) => {
        const details = personalDetails?.[accountID];

        if (!isRoomMembersList) {
            if (!details) {
                Log.hmmm(`[ReportParticipantsPage] no personal details found for Group chat member with accountID: ${accountID}`);
                return false;
            }
        } else {
            // When adding a new member to a room (whose personal detail does not exist in Onyx), an optimistic personal detail
            // is created. However, when the real personal detail is returned from the backend, a duplicate member may appear
            // briefly before the optimistic personal detail is deleted. To address this, we filter out the optimistically created
            // member here.
            const isDuplicateOptimisticDetail =
                details?.isOptimisticPersonalDetail && chatParticipants.some((accID) => accID !== accountID && details.login === personalDetails?.[accID]?.login);

            if (!details || isDuplicateOptimisticDetail) {
                Log.hmmm(`[RoomMembersPage] no personal details found for room member with accountID: ${accountID}`);
                return false;
            }
        }
        return true;
    });
}

function buildParticipantsFromAccountIDs(accountIDs: number[]): Participants {
    const finalParticipants: Participants = {};
    return accountIDs.reduce((participants, accountID) => {
        // eslint-disable-next-line no-param-reassign
        participants[accountID] = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS};
        return participants;
    }, finalParticipants);
}

function getParticipantIcon(
    accountID: number | undefined,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    shouldUseShortForm = false,
): Icon {
    if (!accountID) {
        return {
            id: CONST.DEFAULT_NUMBER_ID,
            source: FallbackAvatar,
            type: CONST.ICON_TYPE_AVATAR,
            name: '',
        };
    }
    const details = personalDetails?.[accountID];
    const displayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: details, defaultValue: '', shouldFallbackToHidden: shouldUseShortForm, translate, formatPhoneNumber});

    return {
        id: accountID,
        source: details?.avatar ?? getDefaultAvatarURL({accountID}),
        type: CONST.ICON_TYPE_AVATAR,
        name: displayName,
        fallbackIcon: details?.fallbackIcon,
    };
}

/**
 * Helper function to get the icons for the invoice receiver. Only to be used in getIcons().
 */
function getInvoiceReceiverIcons(report: OnyxInputOrEntry<Report>, personalDetails: OnyxInputOrEntry<PersonalDetailsList>, invoiceReceiverPolicy: OnyxInputOrEntry<Policy>): Icon[] {
    if (report?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
        return getIconsForParticipants([report?.invoiceReceiver.accountID], personalDetails);
    }

    const receiverPolicyID = report?.invoiceReceiver?.policyID;

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const receiverPolicy = invoiceReceiverPolicy ?? getPolicy(receiverPolicyID);
    if (!isEmptyObject(receiverPolicy)) {
        return [
            {
                source: receiverPolicy?.avatarURL ?? getDefaultWorkspaceAvatar(receiverPolicy.name),
                type: CONST.ICON_TYPE_WORKSPACE,
                name: receiverPolicy.name,
                id: receiverPolicyID,
            },
        ];
    }

    // When the receiver policy data is not yet loaded in Onyx (e.g. cross-user B2B invoice),
    // return a placeholder workspace icon so the subscript pair is always shown.
    if (receiverPolicyID) {
        return [
            {
                source: getDefaultWorkspaceAvatar(''),
                type: CONST.ICON_TYPE_WORKSPACE,
                name: '',
                id: receiverPolicyID,
            },
        ];
    }

    return [];
}

/**
 * Helper function to get the icons for an expense request. Only to be used in getIcons().
 */
function getIconsForExpenseRequest(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    translate: LocalizedTranslate,
    parentReportAction: OnyxEntry<ReportAction>,
): Icon[] {
    if (!report?.parentReportID || !report?.parentReportActionID) {
        return [];
    }
    const workspaceIcon = getWorkspaceIcon(report, translate, policy);
    const actorDetails = parentReportAction?.actorAccountID ? personalDetails?.[parentReportAction.actorAccountID] : undefined;
    const memberIcon = {
        source: actorDetails?.avatar ?? (parentReportAction?.actorAccountID ? getDefaultAvatarURL({accountID: parentReportAction.actorAccountID}) : FallbackAvatar),
        id: parentReportAction?.actorAccountID,
        type: CONST.ICON_TYPE_AVATAR,
        name: actorDetails?.displayName ?? '',
        fallbackIcon: actorDetails?.fallbackIcon,
    };
    return [memberIcon, workspaceIcon];
}

/**
 * Helper function to get the icons for a chat thread. Only to be used in getIcons().
 */
function getIconsForChatThread(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    conciergeReportID: string | undefined,
    parentReportAction: OnyxEntry<ReportAction>,
    isParentInvoiceLinkedToBill = false,
): Icon[] {
    if (!report?.parentReportID || !report?.parentReportActionID) {
        return [];
    }

    // A Concierge thread is a conversation with Concierge, so it shows Concierge rather than whoever asked.
    if (conciergeReportID && report.parentReportID === conciergeReportID) {
        return getIconsForParticipants([CONST.ACCOUNT_ID.CONCIERGE], personalDetails);
    }

    // A thread on a bill's creation or submission shows the processor or Concierge, like the bill's own row.
    const parentReport = getReportOrDraftReport({reportID: report.parentReportID});
    const isBillPayHistory = isBillPayHistoryAction(parentReportAction, parentReport, isParentInvoiceLinkedToBill);
    // Until the parent's creation action loads, the processor is unknown, so the thread keeps the action's own actor.
    const actorAccountID =
        (isBillPayHistory ? getBillPayHistoryActorAccountID(allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]) : undefined) ??
        getReportActionActorAccountID(parentReportAction, report as OnyxEntry<Report>, report as OnyxEntry<Report>);
    const actorDetails = actorAccountID ? personalDetails?.[actorAccountID] : undefined;
    const actorDisplayName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: actorDetails, defaultValue: '', shouldFallbackToHidden: false, translate, formatPhoneNumber});
    const actorIcon = {
        id: actorAccountID,
        source: actorDetails?.avatar ?? (actorAccountID ? getDefaultAvatarURL({accountID: actorAccountID}) : FallbackAvatar),
        name: actorDisplayName,
        type: CONST.ICON_TYPE_AVATAR,
        fallbackIcon: actorDetails?.fallbackIcon,
    };

    if (isWorkspaceThread(report) || isTripRoom(report)) {
        const workspaceIcon = getWorkspaceIcon(report, translate, policy);
        return [actorIcon, workspaceIcon];
    }
    return [actorIcon];
}

/**
 * Helper function to get the icons for a task report. Only to be used in getIcons().
 */
function getIconsForTaskReport(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
): Icon[] {
    const ownerIcon = getParticipantIcon(report?.ownerAccountID, personalDetails, formatPhoneNumber, translate, true);
    if (report && isWorkspaceTaskReport(report)) {
        const workspaceIcon = getWorkspaceIcon(report, translate, policy);
        return [ownerIcon, workspaceIcon];
    }
    return [ownerIcon];
}

/**
 * Helper function to get the icon for a support ticket. Only to be used in getIcons().
 */
function getIconsForSupportTicketReport(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
): Icon[] {
    return [getParticipantIcon(report?.managerID, personalDetails, formatPhoneNumber, translate, true)];
}

/**
 * Helper function to get the icons for a domain room. Only to be used in getIcons().
 */
function getIconsForDomainRoom(report: OnyxInputOrEntry<Report>): Icon[] {
    const domainName = report?.reportName?.substring(1);
    const policyExpenseChatAvatarSource = getDefaultWorkspaceAvatar(domainName);
    const domainIcon: Icon = {
        source: policyExpenseChatAvatarSource,
        type: CONST.ICON_TYPE_WORKSPACE,
        name: domainName ?? '',
        id: report?.policyID,
    };
    return [domainIcon];
}

/**
 * Helper function to get the icons for a policy room. Only to be used in getIcons().
 */
function getIconsForPolicyRoom(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    invoiceReceiverPolicy: OnyxInputOrEntry<Policy>,
    translate: LocalizedTranslate,
): Icon[] {
    if (!report) {
        return [];
    }
    const icons = [getWorkspaceIcon(report, translate, policy)];
    if (report && isInvoiceRoom(report)) {
        icons.push(...getInvoiceReceiverIcons(report, personalDetails, invoiceReceiverPolicy));
    }
    return icons;
}

/**
 * Helper function to get the icons for a policy expense chat. Only to be used in getIcons().
 */
function getIconsForPolicyExpenseChat(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
): Icon[] {
    if (!report) {
        return [];
    }
    const workspaceIcon = getWorkspaceIcon(report, translate, policy);
    const memberIcon = getParticipantIcon(report?.ownerAccountID, personalDetails, formatPhoneNumber, translate, true);
    return [workspaceIcon, memberIcon];
}

/**
 * Helper function to get the icons for an expense report. Only to be used in getIcons().
 */
function getIconsForExpenseReport(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
): Icon[] {
    if (!report) {
        return [];
    }
    const workspaceIcon = getWorkspaceIcon(report, translate, policy);
    const memberIcon = getParticipantIcon(report?.ownerAccountID, personalDetails, formatPhoneNumber, translate, true);
    return [memberIcon, workspaceIcon];
}

/**
 * Helper function to get the icons for an iou report. Only to be used in getIcons().
 */
function getIconsForIOUReport(report: OnyxInputOrEntry<Report>, personalDetails: OnyxInputOrEntry<PersonalDetailsList>): Icon[] {
    if (!report) {
        return [];
    }

    const managerDetails = report?.managerID ? personalDetails?.[report.managerID] : undefined;
    const ownerDetails = report?.ownerAccountID ? personalDetails?.[report.ownerAccountID] : undefined;
    const managerIcon = {
        source: managerDetails?.avatar ?? (report?.managerID ? getDefaultAvatarURL({accountID: report.managerID}) : FallbackAvatar),
        id: report?.managerID,
        type: CONST.ICON_TYPE_AVATAR,
        name: managerDetails?.displayName ?? '',
        fallbackIcon: managerDetails?.fallbackIcon,
    };
    const ownerIcon = {
        id: report?.ownerAccountID,
        source: ownerDetails?.avatar ?? (report?.ownerAccountID ? getDefaultAvatarURL({accountID: report.ownerAccountID}) : FallbackAvatar),
        type: CONST.ICON_TYPE_AVATAR,
        name: ownerDetails?.displayName ?? '',
        fallbackIcon: ownerDetails?.fallbackIcon,
    };
    return [managerIcon, ownerIcon];
}

/**
 * Helper function to get the icons for a group chat. Only to be used in getIcons().
 */
function getIconsForGroupChat(
    report: OnyxInputOrEntry<Report>,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocalizedTranslate,
    pendingDeleteMemberAccountIDs?: string[],
): Icon[] {
    if (!report) {
        return [];
    }
    const groupChatIcon = {
        source: report.avatarUrl || getDefaultGroupAvatar(report.reportID),
        id: -1,
        type: CONST.ICON_TYPE_AVATAR,
        name: getGroupChatName(formatPhoneNumber, translate, undefined, true, report, pendingDeleteMemberAccountIDs),
    };
    return [groupChatIcon];
}

/**
 * Helper function to get the icons for an invoice report. Only to be used in getIcons().
 */
function getIconsForInvoiceReport(
    report: OnyxInputOrEntry<Report>,
    personalDetails: OnyxInputOrEntry<PersonalDetailsList>,
    policy: OnyxInputOrEntry<Policy>,
    invoiceReceiverPolicy: OnyxInputOrEntry<Policy>,
    translate: LocalizedTranslate,
): Icon[] {
    if (!report) {
        return [];
    }
    const invoiceRoomReport = getReportOrDraftReport({reportID: report.chatReportID});
    const icons = [invoiceRoomReport ? getWorkspaceIcon(invoiceRoomReport, translate, policy) : getWorkspaceIcon(report, translate, policy)];

    if (invoiceRoomReport?.invoiceReceiver?.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
        icons.push(...getIconsForParticipants([invoiceRoomReport?.invoiceReceiver.accountID], personalDetails));
        return icons;
    }

    const receiverPolicyID = invoiceRoomReport?.invoiceReceiver?.policyID;
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const receiverPolicy = invoiceReceiverPolicy ?? getPolicy(receiverPolicyID);

    if (!isEmptyObject(receiverPolicy)) {
        icons.push({
            source: receiverPolicy?.avatarURL ?? getDefaultWorkspaceAvatar(receiverPolicy.name),
            type: CONST.ICON_TYPE_WORKSPACE,
            name: receiverPolicy.name,
            id: receiverPolicyID,
        });
    }

    return icons;
}

/**
 * Helper function to get the icons for a user-created policy room. Only to be used in getIcons().
 */
function getIconsForUserCreatedPolicyRoom(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>, translate: LocalizedTranslate): Icon[] {
    if (!report) {
        return [];
    }
    if (report?.avatarUrl) {
        return [
            {
                source: report.avatarUrl,
                type: CONST.ICON_TYPE_WORKSPACE,
                name: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')}),
                id: report?.policyID,
            },
        ];
    }
    return [getWorkspaceIcon(report, translate, policy)];
}

type GetIconsParams = {
    report: OnyxInputOrEntry<Report>;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    translate: LocalizedTranslate;
    personalDetails?: OnyxInputOrEntry<PersonalDetailsList>;
    defaultIcon?: AvatarSource | null;
    defaultName?: string;
    defaultAccountID?: number;
    policy?: OnyxInputOrEntry<Policy>;
    invoiceReceiverPolicy?: OnyxInputOrEntry<Policy>;
    isReportArchived?: boolean;
    // TODO: Make `pendingDeleteMemberAccountIDs` a required param once https://github.com/Expensify/App/issues/66421 is done
    pendingDeleteMemberAccountIDs?: string[];
    conciergeReportID?: string;
    /** The thread's parent action, which shapes the expense request and chat thread icons */
    parentReportAction?: OnyxEntry<ReportAction>;
    /** Whether the thread's parent is an invoice linked to a bill, whose history threads show the bill's processor */
    isParentInvoiceLinkedToBill?: boolean;
};

/**
 * Returns the appropriate icons for the given chat report using the stored personalDetails.
 * The Avatar sources can be URLs or Icon components according to the chat type.
 */
function getIcons({
    report,
    formatPhoneNumber,
    translate,
    personalDetails = getAllPersonalDetails(),
    defaultIcon = null,
    defaultName = '',
    defaultAccountID = -1,
    policy,
    invoiceReceiverPolicy,
    isReportArchived = false,
    pendingDeleteMemberAccountIDs,
    conciergeReportID,
    parentReportAction,
    isParentInvoiceLinkedToBill = false,
}: GetIconsParams): Icon[] {
    if (isEmptyObject(report)) {
        return [
            {
                source: defaultIcon ?? FallbackAvatar,
                type: CONST.ICON_TYPE_AVATAR,
                name: defaultName,
                id: defaultAccountID,
            },
        ];
    }
    // parentReportAction is temporarily optional while callers are migrated in smaller PRs. Once every caller passes it, this module-level fallback is removed as part of https://github.com/Expensify/App/issues/66419.
    const resolvedParentReportAction =
        parentReportAction ??
        (report.parentReportID && report.parentReportActionID
            ? allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`]?.[report.parentReportActionID]
            : undefined);
    if (isExpenseRequest(report)) {
        return getIconsForExpenseRequest(report, personalDetails, policy, translate, resolvedParentReportAction);
    }
    if (isExpenseOrBillReport(report)) {
        return getIconsForExpenseReport(report, personalDetails, policy, formatPhoneNumber, translate);
    }
    if (isIOUReport(report)) {
        return getIconsForIOUReport(report, personalDetails);
    }
    if (isInvoiceReport(report)) {
        return getIconsForInvoiceReport(report, personalDetails, policy, invoiceReceiverPolicy, translate);
    }
    if (isChatThread(report)) {
        return getIconsForChatThread(report, personalDetails, policy, formatPhoneNumber, translate, conciergeReportID, resolvedParentReportAction, isParentInvoiceLinkedToBill);
    }
    if (isTaskReport(report)) {
        return getIconsForTaskReport(report, personalDetails, policy, formatPhoneNumber, translate);
    }
    if (isSupportTicket(report)) {
        return getIconsForSupportTicketReport(report, personalDetails, formatPhoneNumber, translate);
    }
    if (isDomainRoom(report)) {
        return getIconsForDomainRoom(report);
    }
    if (isPolicyExpenseChat(report)) {
        return getIconsForPolicyExpenseChat(report, personalDetails, policy, formatPhoneNumber, translate);
    }
    if (isUserCreatedPolicyRoom(report)) {
        return getIconsForUserCreatedPolicyRoom(report, policy, translate);
    }
    if (isAdminRoom(report) || isAnnounceRoom(report) || isChatRoom(report) || (isArchivedNonExpenseReport(report, isReportArchived) && !chatIncludesConcierge(report))) {
        return getIconsForPolicyRoom(report, personalDetails, policy, invoiceReceiverPolicy, translate);
    }
    if (isSelfDM(report)) {
        return getIconsForParticipants(deprecatedCurrentUserAccountID ? [deprecatedCurrentUserAccountID] : [], personalDetails);
    }
    if (isSystemChat(report)) {
        return getIconsForParticipants([CONST.ACCOUNT_ID.NOTIFICATIONS ?? 0], personalDetails);
    }
    if (isGroupChat(report)) {
        return getIconsForGroupChat(report, formatPhoneNumber, translate, pendingDeleteMemberAccountIDs);
    }
    if (isOneOnOneChat(report)) {
        const otherParticipantsAccountIDs = Object.keys(report.participants ?? {})
            .map(Number)
            .filter((accountID) => accountID !== deprecatedCurrentUserAccountID);
        return getIconsForParticipants(otherParticipantsAccountIDs, personalDetails);
    }
    const participantAccountIDs = Object.keys(report.participants ?? {}).map(Number);
    return getIconsForParticipants(participantAccountIDs, personalDetails);
}

const getIconDisplayName = (icon: Icon, personalDetails: OnyxInputOrEntry<PersonalDetailsList>) =>
    icon.displayName ?? (icon.id ? (personalDetails?.[icon.id]?.displayName ?? personalDetails?.[icon.id]?.login ?? '') : '');

function sortIconsByName(icons: Icon[], personalDetails: OnyxInputOrEntry<PersonalDetailsList>, localeCompare: LocaleContextProps['localeCompare']) {
    return icons.sort((first, second) => {
        // First sort by displayName/login
        const displayNameLoginOrder = localeCompare(getIconDisplayName(first, personalDetails), getIconDisplayName(second, personalDetails));
        if (displayNameLoginOrder !== 0) {
            return displayNameLoginOrder;
        }

        // Then fallback on accountID as the final sorting criteria.
        // This will ensure that the order of avatars with same login/displayName
        // stay consistent across all users and devices
        return Number(first?.id) - Number(second?.id);
    });
}

function getDisplayNamesWithTooltips(
    personalDetailsList: Array<Pick<Partial<OptionData>, 'accountID' | 'login' | 'avatar' | 'pronouns'>> | PersonalDetailsList,
    shouldUseShortForm: boolean,
    localeCompare: LocaleContextProps['localeCompare'],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    translate: LocaleContextProps['translate'],
    shouldFallbackToHidden = true,
    shouldAddCurrentUserPostfix = false,
): DisplayNameWithTooltips {
    const personalDetailsListArray = Array.isArray(personalDetailsList) ? personalDetailsList : Object.values(personalDetailsList);

    // Resolve translations once, not per participant, then pass the strings down.
    const hiddenText = translate('common.hidden');
    const youText = translate('common.you').toLowerCase();

    return personalDetailsListArray
        .map((user) => {
            const accountID = Number(user?.accountID);

            const displayName =
                getDisplayNameForParticipant({
                    accountID,
                    shouldUseShortForm,
                    shouldFallbackToHidden,
                    shouldAddCurrentUserPostfix,
                    formatPhoneNumber,
                    hiddenTranslation: hiddenText,
                    youTranslation: youText,
                }) ||
                user?.login ||
                '';
            const avatar = user && 'avatar' in user ? user.avatar : undefined;

            let pronouns = user?.pronouns ?? undefined;
            if (pronouns?.startsWith(CONST.PRONOUNS.PREFIX)) {
                pronouns = translatePronounsKey(translate, pronouns.replace(CONST.PRONOUNS.PREFIX, ''));
            }

            return {
                displayName,
                avatar,
                login: user?.login ?? '',
                accountID,
                pronouns,
            };
        })
        .sort((first, second) => {
            // First sort by displayName/login
            const displayNameLoginOrder = localeCompare(first.displayName, second.displayName);
            if (displayNameLoginOrder !== 0) {
                return displayNameLoginOrder;
            }

            // Then fallback on accountID as the final sorting criteria.
            return first.accountID - second.accountID;
        });
}

/**
 * Returns the the display names of the given user accountIDs
 */
function getUserDetailTooltipText(accountID: number, formatPhoneNumber: LocaleContextProps['formatPhoneNumber'], translate: LocalizedTranslate, fallbackUserDisplayName = ''): string {
    const displayNameForParticipant = getDisplayNameForParticipant({accountID, formatPhoneNumber, hiddenTranslation: translate('common.hidden')});
    return displayNameForParticipant || fallbackUserDisplayName;
}

/**
 * For a deleted parent report action within a chat report,
 * let us return the appropriate display message
 *
 * @param reportAction - The deleted report action of a chat report for which we need to return message.
 */
function getDeletedParentActionMessageForChatReport(reportAction: OnyxEntry<ReportAction>): string {
    // By default, let us display [Deleted message]
    let deletedMessageText = translateLocal('parentReportAction.deletedMessage');
    if (isCreatedTaskReportAction(reportAction)) {
        // For canceled task report, let us display [Deleted task]
        deletedMessageText = translateLocal('parentReportAction.deletedTask');
    }
    return deletedMessageText;
}

/**
 * Returns the account that must add a bank account before a queued payment can finish. A bill pays the vendor who sent
 * its invoice, so the vendor adds the bank account. The bill's owner is the payer, so a bill without a known vendor
 * returns undefined.
 */
function getQueuedPaymentPayeeAccountID(report: OnyxEntry<Report>): number | undefined {
    if (isBillReport(report)) {
        return report?.billSenderAccountID;
    }
    return report?.ownerAccountID;
}

/**
 * Returns the message for a queued payment. A vendor needs a business deposit account, so the message on a bill or an
 * invoice doesn't ask for a personal bank account.
 */
function getReimbursementQueuedMessageKey(
    report: OnyxEntry<Report>,
    paymentType: string | undefined,
): 'iou.waitingOnEnabledWallet' | 'iou.waitingOnVendorBankAccount' | 'iou.waitingOnBankAccount' {
    if (isBillReport(report)) {
        return 'iou.waitingOnVendorBankAccount';
    }
    if (paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
        return 'iou.waitingOnEnabledWallet';
    }
    return isInvoiceReport(report) ? 'iou.waitingOnVendorBankAccount' : 'iou.waitingOnBankAccount';
}

/** Returns the message for a queued payment, naming the payee who must add a bank account when the payee is known. */
function getReimbursementQueuedMessage(translate: LocalizedTranslate, report: OnyxEntry<Report>, paymentType: string | undefined, payeeDisplayName: string): string {
    const hasUnknownVendor = isBillReport(report) && !getQueuedPaymentPayeeAccountID(report);
    return translate(getReimbursementQueuedMessageKey(report, paymentType), hasUnknownVendor ? '' : payeeDisplayName);
}

/**
 * Returns the preview message for `REIMBURSEMENT_QUEUED` action
 */
function getReimbursementQueuedActionMessage({
    reportAction,
    report,
    translate,
    formatPhoneNumber,
    shouldUseShortDisplayName = true,
    personalDetails,
}: {
    reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED>>;
    report: OnyxEntry<Report>;
    translate: LocalizedTranslate;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
    shouldUseShortDisplayName?: boolean;
    personalDetails?: Partial<PersonalDetailsList>;
}): string {
    const payeeDisplayName =
        getDisplayNameForParticipant({
            accountID: getQueuedPaymentPayeeAccountID(report),
            shouldUseShortForm: shouldUseShortDisplayName,
            personalDetailsData: personalDetails,
            formatPhoneNumber,
            hiddenTranslation: translate('common.hidden'),
        }) ?? '';
    return getReimbursementQueuedMessage(translate, report, getOriginalMessage(reportAction)?.paymentType, payeeDisplayName);
}

/**
 * Returns the preview message for `REIMBURSEMENT_DEQUEUED` or `REIMBURSEMENT_ACH_CANCELED` action
 */
function getReimbursementDeQueuedOrCanceledActionMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED | typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED>>,
    reportOwnerAccountID: number | undefined,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
): string {
    const originalMessage = getOriginalMessage(reportAction);
    const amount = originalMessage?.amount;
    const currency = originalMessage?.currency;
    const formattedAmount = convertToDisplayString(amount, currency);
    // When the payment provider refuses the payment, the backend returns the report to Approved. The submitter did nothing wrong, so the Expensify Wallet text below does not apply
    if (
        originalMessage?.cancellationReason === CONST.REPORT.CANCEL_PAYMENT_REASONS.ADMIN ||
        originalMessage?.cancellationReason === CONST.REPORT.CANCEL_PAYMENT_REASONS.USER ||
        originalMessage?.cancellationReason === CONST.REPORT.CANCEL_PAYMENT_REASONS.PAYMENT_FAILED
    ) {
        return translate('iou.adminCanceledRequest');
    }
    const submitterDisplayName =
        getDisplayNameForParticipant({
            accountID: reportOwnerAccountID,
            shouldUseShortForm: true,
            formatPhoneNumber,
            hiddenTranslation: translate('common.hidden'),
        }) ?? '';
    return translate('iou.canceledRequest', formattedAmount, submitterDisplayName);
}

/**
 * Builds an optimistic REIMBURSEMENT_DEQUEUED report action with a randomly generated reportActionID.
 *
 */
function buildOptimisticChangeFieldAction(reportField: PolicyReportField, previousReportField: PolicyReportField, currentUserAccountID: number): OptimisticChangeFieldAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
        actorAccountID: currentUserAccountID,
        message: [
            {
                type: 'TEXT',
                style: 'strong',
                text: 'You',
            },
            {
                type: 'TEXT',
                style: 'normal',
                text: ` modified field '${reportField.name}'.`,
            },
            {
                type: 'TEXT',
                style: 'normal',
                text: ` New value is '${reportField.value}'`,
            },
            {
                type: 'TEXT',
                style: 'normal',
                text: ` (previously '${previousReportField.value}').`,
            },
        ],
        originalMessage: {
            fieldName: reportField.name,
            newType: reportField.type,
            newValue: reportField.value,
            oldType: previousReportField.type,
            oldValue: previousReportField.value,
        },
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Builds an optimistic REIMBURSEMENT_DEQUEUED report action with a randomly generated reportActionID.
 *
 */
function buildOptimisticCancelPaymentReportAction(expenseReportID: string, amount: number, currency: string, currentUserAccountID: number): OptimisticCancelPaymentReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
        actorAccountID: currentUserAccountID,
        message: [
            {
                cancellationReason: CONST.REPORT.CANCEL_PAYMENT_REASONS.ADMIN,
                expenseReportID,
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: '',
                amount,
                currency,
            },
        ],
        originalMessage: {
            cancellationReason: CONST.REPORT.CANCEL_PAYMENT_REASONS.ADMIN,
            expenseReportID,
            amount,
            currency,
        },
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Returns the last visible message for a given report after considering the given optimistic actions
 *
 * @param reportID - the report for which last visible message has to be fetched
 * @param isReportArchived - whether the report is archived, which decides if the user can still write in it
 * @param [actionsToMerge] - the optimistic merge actions that needs to be considered while fetching last visible message
 * @param [currentUserAccountID] - the account whose whisper visibility decides which action is the last visible one
 * @param [reportIDToName] - names for the rooms the message mentions by reportID, so they aren't shown as #Hidden
 */
function getLastVisibleMessage(
    reportID: string | undefined,
    isReportArchived: boolean | undefined,
    actionsToMerge: Record<string, NullishDeep<ReportAction> | null> = {},
    // Optional while some callers (e.g. generateIsEmptyReport) still omit currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
    reportIDToName?: Record<string, string>,
): LastVisibleMessage {
    const report = getReportOrDraftReport({reportID});
    const lastVisibleAction = getLastVisibleActionReportActionsUtils(
        reportID,
        canUserPerformWriteAction(report, isReportArchived),
        actionsToMerge,
        undefined,
        undefined,
        currentUserAccountID,
    );

    // For Chat Report with deleted parent actions, let us fetch the correct message
    if (isDeletedParentAction(lastVisibleAction) && !isEmptyObject(report) && isChatReport(report)) {
        const lastMessageText = getDeletedParentActionMessageForChatReport(lastVisibleAction);
        return {
            lastMessageText,
        };
    }

    // Fetch the last visible message for report represented by reportID and based on actions to merge.
    return getLastVisibleMessageReportActionsUtils(reportID, canUserPerformWriteAction(report, isReportArchived), actionsToMerge, undefined, undefined, currentUserAccountID, reportIDToName);
}

/**
 * Returns the action type for the assignee to complete, or undefined if there is no pending action.
 * Example: the assignee of an open task report or the manager of a processing expense report.
 *
 * @param [parentReportAction] - The parent report action of the report (Used to check if the task has been canceled)
 */
function getActionTypeForAssigneeToComplete(
    report: OnyxEntry<Report>,
    parentReportAction: OnyxEntry<ReportAction>,
): ValueOf<typeof CONST.REPORT.ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE> | undefined {
    if (report?.hasOutstandingChildTask) {
        return CONST.REPORT.ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE.TASK;
    }

    if (report?.hasParentAccess === false && isReportManager(report)) {
        if (isOpenTaskReport(report, parentReportAction)) {
            return CONST.REPORT.ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE.TASK;
        }

        if (isProcessingReport(report) && isExpenseOrBillReport(report)) {
            return CONST.REPORT.ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE.EXPENSE;
        }
    }

    return undefined;
}

function isUnreadWithMention(reportOrOption: OnyxEntry<Report> | OptionData): boolean {
    if (!reportOrOption) {
        return false;
    }
    // lastMentionedTime and lastReadTime are both datetime strings and can be compared directly
    const lastMentionedTime = reportOrOption.lastMentionedTime ?? '';
    const lastReadTime = reportOrOption.lastReadTime ?? '';
    return !!('isUnreadWithMention' in reportOrOption && reportOrOption.isUnreadWithMention) || lastReadTime < lastMentionedTime;
}

type ReasonAndReportActionThatRequiresAttention = {
    reason: ValueOf<typeof CONST.REQUIRES_ATTENTION_REASONS>;
    reportAction?: OnyxEntry<ReportAction>;
    actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;
};

/**
 * Returns the card's unresolved fraud alert action in the given report, if the card still has live potential fraud tied to that report.
 */
function getUnresolvedCardFraudAlertAction(card: OnyxEntry<Card>, reportID: string | undefined, reportActions?: OnyxEntry<ReportActions>): OnyxEntry<ReportAction> {
    const fraudAlertReportID = card?.nameValuePairs?.possibleFraud?.fraudAlertReportID;
    if (!card || !reportID || !fraudAlertReportID || String(fraudAlertReportID) !== reportID || !isCardWithPotentialFraud(card)) {
        return undefined;
    }
    const actions = reportActions ?? getAllReportActions(reportID);
    return Object.values(actions).find(
        (action): action is ReportAction =>
            isActionableCardFraudAlert(action) && !getOriginalMessage(action)?.resolution && String(getOriginalMessage(action)?.cardID) === String(card.cardID),
    );
}

/**
 * Returns the oldest unread report action that mentions the current user, so the LHN can link to it.
 */
function getOldestUnreadMentionReportAction(
    reportOrOption: OnyxEntry<Report> | OptionData,
    reportActions: ReportActions,
    currentUserLogin: string,
    currentUserAccountID: number,
): ReportAction | undefined {
    let oldestUnreadMentionAction: ReportAction | undefined;
    for (const action of Object.values(reportActions)) {
        // Cheap checks run first, so most read actions are skipped before the mention regex and the visibility check
        if (
            !isReportActionUnread(action, reportOrOption?.lastReadTime) ||
            wasActionTakenByCurrentUser(action, currentUserAccountID) ||
            action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE ||
            isDeletedAction(action) ||
            !didMessageMentionCurrentUser(action, currentUserLogin, currentUserAccountID) ||
            // A hidden action, like a whisper to someone else, can't be linked to, so the LHN link would be dropped
            !isReportActionVisible(action, reportOrOption?.reportID, undefined, undefined, currentUserAccountID)
        ) {
            continue;
        }
        if (!oldestUnreadMentionAction || isOlderReportAction(action, oldestUnreadMentionAction)) {
            oldestUnreadMentionAction = action;
        }
    }
    return oldestUnreadMentionAction;
}

type GetReasonAndReportActionThatRequiresAttentionParams = {
    optionOrReport: OnyxEntry<Report> | OptionData;
    currentUserLogin: string;
    currentUserAccountID: number;
    transactionViolations: OnyxCollection<TransactionViolations> | undefined;
    parentReportAction?: OnyxEntry<ReportAction>;
    isReportArchived?: boolean;
    allReportActions?: OnyxCollection<ReportActions>;
    reports?: OnyxCollection<Report>;
    policies?: OnyxCollection<Policy>;
    reportMetadata: OnyxEntry<ReportMetadata>;
    cardList?: OnyxEntry<CardList>;

    /** Transactions grouped by reportID. Falls back to the module-level transactions cache when omitted. */
    reportsTransactions?: Record<string, Transaction[]>;

    /** Read for the trip rooms' tripData, so trips waiting on the user get an Approve badge */
    allReportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;

    isTravelApprovalEnabled?: boolean;
};

function getReasonAndReportActionThatRequiresAttention({
    optionOrReport,
    currentUserLogin,
    currentUserAccountID,
    transactionViolations,
    parentReportAction,
    isReportArchived = false,
    allReportActions: allReportActionsParam,
    reports,
    policies: policiesParam,
    reportMetadata,
    cardList,
    reportsTransactions,
    allReportNameValuePairs,
    isTravelApprovalEnabled = false,
}: GetReasonAndReportActionThatRequiresAttentionParams): ReasonAndReportActionThatRequiresAttention | null {
    if (!optionOrReport) {
        return null;
    }

    const reportActions = allReportActionsParam?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optionOrReport.reportID}`] ?? getAllReportActions(optionOrReport.reportID);

    // Only the approver can retry a failed DEW approval, so nobody else should get a green dot for it. The archive
    // check is inline rather than relying on the `isReportArchived` early return below, to keep this branch ahead of
    // the card fraud alert check. `useNextStep` keys the "fix the issues" next step off this exact reason,
    // so demoting the branch would silently drop that next step for the approver.
    if (optionOrReport.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED && !isReportArchived && isReportManager(optionOrReport, currentUserAccountID)) {
        const reportActionsArray = Object.values(reportActions ?? {});
        const mostRecentActiveDEWApproveAction = getMostRecentActiveDEWApproveFailedAction(reportActionsArray);
        if (mostRecentActiveDEWApproveAction) {
            return {
                reason: CONST.REQUIRES_ATTENTION_REASONS.HAS_DEW_APPROVE_FAILED,
                reportAction: mostRecentActiveDEWApproveAction,
            };
        }
    }

    if (isReportArchived) {
        return null;
    }

    // An approver outside the traveler's workspace chat only has the trip room, so the room gets the Approve badge itself
    if (isTravelApprovalEnabled && isTripRoom(optionOrReport)) {
        const workspaceChat = reports
            ? reports[`${ONYXKEYS.COLLECTION.REPORT}${optionOrReport.parentReportID}`]
            : getReportOrDraftReport({reportID: optionOrReport.parentReportID, reportDraft: {}});
        const tripData = allReportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${optionOrReport.reportID}`]?.tripData;
        // Opening the trip room loads its workspace chat too, so only a participant counts as being in it
        const isInWorkspaceChat = !isHiddenForCurrentUser(getReportNotificationPreference(workspaceChat, currentUserAccountID));
        if (!isInWorkspaceChat && canApproveAnyBooking(tripData, currentUserAccountID)) {
            return {
                reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
                actionBadge: CONST.REPORT.ACTION_BADGE.APPROVE,
            };
        }
    }

    // CARD_LIST only holds the current user's cards, so a card match also limits the green dot to the cardholder.
    for (const card of Object.values(cardList ?? {})) {
        const fraudAlertAction = getUnresolvedCardFraudAlertAction(card, optionOrReport.reportID, reportActions);
        if (fraudAlertAction) {
            return {
                reason: CONST.REQUIRES_ATTENTION_REASONS.HAS_UNRESOLVED_CARD_FRAUD_ALERT,
                reportAction: fraudAlertAction,
            };
        }
    }

    // An invoice can have no parent chat to show a green dot, so the invoice shows its own. Auth sets
    // isAwaitingActionFromCurrentUser on an invoice when its sender must act, like adding a bank account so a payment can finish.
    if (isInvoiceReport(optionOrReport) && optionOrReport.isAwaitingActionFromCurrentUser) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
        };
    }

    if (isJoinRequestInAdminRoom(optionOrReport, currentUserLogin)) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.HAS_JOIN_REQUEST,
            reportAction: getActionableJoinRequestPendingReportAction(optionOrReport.reportID),
        };
    }

    // Prefer the policies collection callers already have on hand (e.g. reportAttributes.ts's own OnyxDerived
    // dependency) over the deprecated allPolicies module cache, which is populated by its own independently-timed
    // Onyx.connect and can still be stale/missing a policy that's already present in the caller's own snapshot.
    const resolvePolicy = (policyID: string | undefined) => (policiesParam ? policiesParam[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`] : getPolicy(policyID));
    const policy = resolvePolicy(optionOrReport.policyID);

    // Bills have no parent chat to show a report preview badge, so the payer's green dot goes on the bill itself.
    if (canPayBill(optionOrReport, policy, currentUserLogin)) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
            actionBadge: CONST.REPORT.ACTION_BADGE.PAY,
        };
    }

    const invoiceReceiverPolicyID = optionOrReport?.invoiceReceiver && 'policyID' in optionOrReport.invoiceReceiver ? optionOrReport.invoiceReceiver.policyID : undefined;
    const invoiceReceiverPolicy = invoiceReceiverPolicyID ? resolvePolicy(invoiceReceiverPolicyID) : undefined;
    const actionTypeForAssigneeToComplete = getActionTypeForAssigneeToComplete(optionOrReport, parentReportAction);

    // Compute IOU candidate upfront so we can compare timestamps with task candidate
    const {
        reportAction: iouReportActionToApproveOrPay,
        actionBadge,
        isBlockedOnlyByHeldReports,
    } = getIOUReportActionWithBadge({
        chatReport: optionOrReport,
        policy,
        reportMetadata,
        invoiceReceiverPolicy,
        currentUserLogin,
        currentUserAccountID,
        chatReportActions: reportActions,
        allViolations: transactionViolations,
        // Always false here because of the early return above, but we still pass it so getIOUReportActionWithBadge doesn't read the archived state from the Onyx cache
        isChatReportArchived: isReportArchived,
        allReports: reports,
        allReportActionsParam: allReportActionsParam ?? allReportActions,
        reportsTransactions,
        allReportNameValuePairs,
        isTravelApprovalEnabled,
    });
    // Add only labels a green dot the chat would show anyway, so it must not change whether the dot shows. Run the checks
    // below as if no candidate was found, exactly like before Add existed.
    const dotCandidateAction = actionBadge === CONST.REPORT.ACTION_BADGE.ADD ? undefined : iouReportActionToApproveOrPay;

    // A bill's own expenses decide whether its approver must act on it.
    // Fall back to the chat's outstanding child so the pending-only check still runs when no badge action was found.
    const iouReportID = isBillReport(optionOrReport)
        ? optionOrReport.reportID
        : (getIOUReportIDFromReportActionPreview(dotCandidateAction) ??
          (isTripPreview(dotCandidateAction) ? getOriginalMessage(dotCandidateAction)?.linkedReportID : optionOrReport.iouReportID));
    const transactions = getReportTransactions(iouReportID, reportsTransactions);

    // The bill's approver gets the green dot on the bill itself.
    if (canApproveBill(optionOrReport, policy, reportMetadata, currentUserAccountID, transactions)) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
            actionBadge: CONST.REPORT.ACTION_BADGE.APPROVE,
        };
    }

    const hasOnlyPendingTransactions = transactions.length > 0 && transactions.every((t) => isPending(t));

    const iouReport = reports ? reports[`${ONYXKEYS.COLLECTION.REPORT}${iouReportID}`] : getReportOrDraftReport({reportID: iouReportID, reportDraft: {}});
    const iouReportActions = allReportActionsParam?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReportID}`] ?? getAllReportActions(iouReportID);
    // This only has to run on the fallback path: when a candidate was found, getBadgeFromIOUReport has already applied
    // the same exclusion while picking it, so the chat is known to have an actionable child even when a sibling of that
    // child is fully held. The walk flag covers the case where that fallback id is a different report than the held child
    // (the chat's open draft), so checking only that id would never see the held transactions. Add is not the
    // selected candidate, so this fallback check still runs for an empty report.
    const isFallbackReportExcludedForHeldExpenses =
        !dotCandidateAction && (isBlockedOnlyByHeldReports || isReportExcludedForHeldExpenses(iouReport, transactions, iouReportActions, currentUserAccountID));

    // Has a child report that is awaiting action (e.g. approve, pay, add bank account) from current user.
    // A report whose only expenses are pending Expensify Card transactions can't be actioned until they post, so it
    // shouldn't demand attention even when the chat still carries an outstanding-child flag.
    const hasStaleChildRequest = isTripRoom(optionOrReport) && (optionOrReport.transactionCount ?? 0) === 0;
    // The bare outstanding-child flag on an open report owned by the current user only asks them to add expenses or submit it, so it is ignored when they cannot create or submit expenses on that workspace.
    const isBareOutstandingChildIgnorable =
        !iouReportActionToApproveOrPay?.reportActionID &&
        isOpenExpenseReport(iouReport) &&
        iouReport?.ownerAccountID === currentUserAccountID &&
        !canCreateExpensesOnPolicy(resolvePolicy(iouReport?.policyID), currentUserLogin);
    const hasValidIOUAction =
        ((optionOrReport.hasOutstandingChildRequest === true && !hasStaleChildRequest && !isBareOutstandingChildIgnorable) || dotCandidateAction?.reportActionID) &&
        !hasOnlyPendingTransactions &&
        !isFallbackReportExcludedForHeldExpenses;

    // Task and IOU actions beat an unread mention, even when no action badge could be computed for them.
    if (actionTypeForAssigneeToComplete) {
        const isAssigneeExpenseAction = actionTypeForAssigneeToComplete === CONST.REPORT.ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE.EXPENSE;
        if (isAssigneeExpenseAction) {
            const assigneeBadge = getBadgeFromIOUReport({
                iouReport: optionOrReport,
                chatReport: undefined,
                policy,
                reportMetadata,
                invoiceReceiverPolicy,
                currentUserLogin,
                currentUserAccountID,
                iouReportActions: reportActions,
                isChatReportArchived: false,
                allViolations: transactionViolations,
                reportsTransactions,
            });
            return {
                reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
                ...(assigneeBadge ? {actionBadge: assigneeBadge} : {}),
            };
        }

        // Task badge candidate - compare with IOU candidate and pick the oldest report action
        const oldestTaskAction = Object.values(reportActions)
            .filter((action) => action.childType === CONST.REPORT.TYPE.TASK && !isTaskCompleted(action) && action.childManagerAccountID === deprecatedCurrentUserAccountID)
            // eslint-disable-next-line rulesdir/prefer-locale-compare-from-context
            .sort((a, b) => (!a.created || !b.created ? 0 : a.created.localeCompare(b.created)))
            .at(0);

        // If there's a valid IOU action that is older than the task, use the IOU badge instead.
        // Add is only a fallback for an empty report, so it never hides a task assigned to the user.
        if (
            hasValidIOUAction &&
            actionBadge !== CONST.REPORT.ACTION_BADGE.ADD &&
            iouReportActionToApproveOrPay?.created &&
            (!oldestTaskAction || iouReportActionToApproveOrPay.created < oldestTaskAction.created)
        ) {
            return {
                reason: CONST.REQUIRES_ATTENTION_REASONS.HAS_CHILD_REPORT_AWAITING_ACTION,
                reportAction: iouReportActionToApproveOrPay,
                actionBadge,
            };
        }

        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION,
            reportAction: oldestTaskAction,
            actionBadge: CONST.REPORT.ACTION_BADGE.TASK,
        };
    }

    if (hasValidIOUAction) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.HAS_CHILD_REPORT_AWAITING_ACTION,
            reportAction: iouReportActionToApproveOrPay,
            actionBadge,
        };
    }

    // An unread mention falls back to a green dot linked to the oldest unread mention.
    if (isUnreadWithMention(optionOrReport)) {
        return {
            reason: CONST.REQUIRES_ATTENTION_REASONS.IS_UNREAD_WITH_MENTION,
            reportAction: getOldestUnreadMentionReportAction(optionOrReport, reportActions, currentUserLogin, currentUserAccountID),
        };
    }

    return null;
}

/**
 * Determines if the option requires action from the current user. This can happen when it:
 *  - is unread and the user was mentioned in one of the unread comments
 *  - is for an outstanding task waiting on the user
 *  - has an outstanding child expense that is waiting for an action from the current user (e.g. pay, approve, add bank account)
 *  - is either the system or concierge chat, the user free trial has ended and it didn't add a payment card yet
 *
 * @param option (report or optionItem)
 * @param parentReportAction (the report action the current report is a thread of)
 */
function requiresAttentionFromCurrentUser(
    optionOrReport: OnyxEntry<Report> | OptionData,
    currentUserLogin: string,
    currentUserAccountID: number,
    transactionViolations: OnyxCollection<TransactionViolations> | undefined,
    pendingExpenseActionMetadata: OnyxEntry<ReportMetadata>,
    parentReportAction?: OnyxEntry<ReportAction>,
    isReportArchived = false,
) {
    return !!getReasonAndReportActionThatRequiresAttention({
        optionOrReport,
        currentUserLogin,
        currentUserAccountID,
        transactionViolations,
        reportMetadata: pendingExpenseActionMetadata,
        parentReportAction,
        isReportArchived,
    });
}

/**
 * Returns the freshly computed reimbursableTotal from the backend, falling back to the legacy
 * derivation (`total - nonReimbursableTotal`) when the local copy of the report does not yet have
 * the fresh field set.
 */
function getReimbursableTotal(report: OnyxInputOrEntry<Report> | Pick<Report, 'total' | 'nonReimbursableTotal' | 'reimbursableTotal'> | undefined): number {
    if (!report) {
        return 0;
    }
    return report.reimbursableTotal ?? (report.total ?? 0) - (report.nonReimbursableTotal ?? 0);
}

/**
 * Returns the freshly computed unheldReimbursableTotal from the backend, falling back to the legacy
 * derivation (`unheldTotal - unheldNonReimbursableTotal`) when the local copy of the report does
 * not yet have the fresh field set.
 */
function getUnheldReimbursableTotal(report: OnyxInputOrEntry<Report> | Pick<Report, 'unheldTotal' | 'unheldNonReimbursableTotal' | 'unheldReimbursableTotal'> | undefined): number {
    if (!report) {
        return 0;
    }
    return report.unheldReimbursableTotal ?? (report.unheldTotal ?? 0) - (report.unheldNonReimbursableTotal ?? 0);
}

function getMoneyRequestSpendBreakdown(report: OnyxInputOrEntry<Report>, searchReports?: Report[]): SpendBreakdown {
    const reports = searchReports ?? deprecatedAllReports;
    let moneyRequestReport: OnyxEntry<Report>;
    if (report && (isMoneyRequestReport(report, searchReports) || isInvoiceReport(report))) {
        moneyRequestReport = report;
    }
    if (reports && report?.iouReportID) {
        moneyRequestReport = getReport(report.iouReportID, deprecatedAllReports);
    }
    if (moneyRequestReport) {
        let nonReimbursableSpend = moneyRequestReport.nonReimbursableTotal ?? 0;
        // Prefer the freshly computed reimbursableTotal from the backend over deriving from the stored
        // total column (which can be stale). Fall back to total - nonReimbursableTotal when the fresh
        // field is not yet present on the local copy of the report.
        const reimbursableSpendStored = getReimbursableTotal(moneyRequestReport);
        let totalSpend = reimbursableSpendStored + nonReimbursableSpend;

        if (totalSpend !== 0) {
            // There is a possibility that if the Expense report has a negative total.
            // This is because there are instances where you can get a credit back on your card,
            // or you enter a negative expense to "offset" future expenses
            nonReimbursableSpend = isExpenseOrBillReport(moneyRequestReport) ? nonReimbursableSpend * -1 : Math.abs(nonReimbursableSpend);
            totalSpend = isExpenseOrBillReport(moneyRequestReport) ? totalSpend * -1 : Math.abs(totalSpend);

            const totalDisplaySpend = totalSpend;
            const reimbursableSpend = totalDisplaySpend - nonReimbursableSpend;

            return {
                nonReimbursableSpend,
                reimbursableSpend,
                totalDisplaySpend,
            };
        }
    }
    return {
        nonReimbursableSpend: 0,
        reimbursableSpend: 0,
        totalDisplaySpend: 0,
    };
}

/**
 * Whether the report's total is loaded and has no pending optimistic update, so its spend breakdown can be trusted.
 */
function isReportTotalLoadedAndSettled(report: OnyxInputOrEntry<Report>): boolean {
    const isTotalLoaded = report?.total !== undefined || report?.reimbursableTotal !== undefined;
    return isTotalLoaded && !isReportTotalPending(report);
}

/**
 * The report's expenses, leaving out the ones being deleted.
 */
function getRemainingReportExpenses(report: OnyxInputOrEntry<Report>, transactionsParam?: Transaction[]): Transaction[] {
    return resolveReportTransactions(report?.reportID, transactionsParam).filter((transaction) => !isTransactionPendingDelete(transaction));
}

/**
 * Whether any expense on the report is still scanning, failed to scan or is a pending card charge, so the report's real reimbursable spend is not known yet.
 */
function hasUnsettledExpenseValue(expenses: Transaction[], report: OnyxInputOrEntry<Report>): boolean {
    return expenses.some((transaction) => isExpenseValueUnsettled(transaction, report ?? undefined, isScanningTransaction));
}

/**
 * Whether an expense report has nothing to reimburse and every expense on it has a settled value, e.g. its reimbursable expenses cancel out.
 * Such a report can only be marked as paid. Fails closed while the report total is not loaded or is pending, or while any expense value is unsettled.
 */
function hasSettledZeroReimbursableSpend(spendBreakdown: SpendBreakdown, report: OnyxInputOrEntry<Report>, transactionsParam?: Transaction[]): boolean {
    if (!isExpenseReport(report) || spendBreakdown.reimbursableSpend !== 0 || !isReportTotalLoadedAndSettled(report)) {
        return false;
    }
    const expenses = getRemainingReportExpenses(report, transactionsParam);
    return expenses.length > 0 && !hasUnsettledExpenseValue(expenses, report);
}

/**
 * Whether an expense report's loaded, non-pending totals show non-reimbursable spend and no reimbursable spend.
 * Used when the report's expenses haven't been fetched yet, so the totals are the only signal available.
 */
function hasOnlyNonReimbursableTotal(report: OnyxInputOrEntry<Report>): boolean {
    if (!isExpenseReport(report) || !isReportTotalLoadedAndSettled(report)) {
        return false;
    }
    const {reimbursableSpend, nonReimbursableSpend} = getMoneyRequestSpendBreakdown(report);
    return reimbursableSpend === 0 && nonReimbursableSpend !== 0;
}

/**
 * Whether paying the report is optional because nothing is owed on it: every expense is non-reimbursable, or its reimbursable spend is settled at $0.
 * These reports can still be marked as paid from the report, but aren't surfaced as something to pay (LHN badge, Search row action, Pay to-do).
 */
function isPayOptional(report: OnyxInputOrEntry<Report>, transactionsParam?: Transaction[]): boolean {
    const transactions = getRemainingReportExpenses(report, transactionsParam);
    if (transactions.length === 0) {
        return hasOnlyNonReimbursableTotal(report);
    }
    return hasOnlyNonReimbursableTransactions(report?.reportID, transactionsParam) || hasSettledZeroReimbursableSpend(getMoneyRequestSpendBreakdown(report), report, transactionsParam);
}

/**
 * Whether a bank account can't pay an expense report because nothing on it is owed: it's non-reimbursable or totals $0 or less,
 * on a workspace that otherwise pays through a bank account. Such a report keeps the bank account option, and picking it explains why it can't be used.
 * Fails closed while the report total isn't known or any loaded expense is still unsettled, so a report that may be owed is never left out of a bank payment.
 */
function isBankPayBlockedBySpend(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>, transactionsParam?: Transaction[]): boolean {
    return (
        isExpenseReport(report) &&
        isReportTotalLoadedAndSettled(report) &&
        getReimbursementChoice(policy) !== CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO &&
        getMoneyRequestSpendBreakdown(report).reimbursableSpend <= 0 &&
        !hasUnsettledExpenseValue(getRemainingReportExpenses(report, transactionsParam), report)
    );
}

/**
 * Builds the total columns used when an IOU report is converted to an expense report.
 *
 * IOU reports store their totals positive while expense reports store them negative, so every total column has to
 * flip together with `total`. `getMoneyRequestSpendBreakdown` reads `reimbursableTotal` in preference to `total`,
 * so negating `total` alone leaves the stale positive siblings behind and renders the Total as negative.
 * Absent columns are not added so they keep being derived from `total`.
 */
function getNegatedReportTotals(
    report: OnyxEntry<Report>,
): Pick<Report, 'total' | 'reimbursableTotal' | 'nonReimbursableTotal' | 'unheldTotal' | 'unheldReimbursableTotal' | 'unheldNonReimbursableTotal'> {
    return {
        total: -(report?.total ?? 0),
        ...(report?.reimbursableTotal != null && {reimbursableTotal: -report.reimbursableTotal}),
        ...(report?.nonReimbursableTotal != null && {nonReimbursableTotal: -report.nonReimbursableTotal}),
        ...(report?.unheldTotal != null && {unheldTotal: -report.unheldTotal}),
        ...(report?.unheldReimbursableTotal != null && {unheldReimbursableTotal: -report.unheldReimbursableTotal}),
        ...(report?.unheldNonReimbursableTotal != null && {unheldNonReimbursableTotal: -report.unheldNonReimbursableTotal}),
    };
}

function getBillableAndTaxTotal(report: OnyxEntry<Report>, transactions: Array<OnyxEntry<Transaction>>) {
    if (!isExpenseOrBillReport(report)) {
        return {
            billableTotal: 0,
            taxTotal: 0,
        };
    }
    let billableTotal = 0;
    let taxTotal = 0;
    const reportCurrency = report?.currency;
    // We only need `amount`, `taxAmount`, `currency`, and `billable` here. Calling `getTransactionDetails`
    // would materialize the full TransactionDetails object per transaction — including formatted dates
    // (toDate + timezone-aware format), attendees, waypoints, etc. — all of which are discarded.
    for (const transaction of transactions) {
        if (!transaction || transaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }
        const billable = getBillable(transaction);
        // `isFromExpenseReport` is provably true: the early return above guarantees the report is an expense report.
        const isFromExpenseReport = true;
        const taxAmount = getTaxAmount(transaction, isFromExpenseReport);
        if (!billable && !taxAmount) {
            continue;
        }
        const sameCurrency = getCurrency(transaction) === reportCurrency;
        if (billable) {
            if (sameCurrency) {
                const isUnreported = transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
                billableTotal += getTransactionAmount(transaction, isFromExpenseReport, isUnreported);
            } else {
                billableTotal -= transaction.convertedAmount ?? 0;
            }
        }
        if (taxAmount) {
            if (sameCurrency) {
                taxTotal += taxAmount;
            } else {
                taxTotal -= transaction.convertedTaxAmount ?? 0;
            }
        }
    }
    return {
        billableTotal,
        taxTotal,
    };
}

/**
 * Given a report field, check if the field is for the report title.
 */
function isReportFieldOfTypeTitle(reportField: OnyxEntry<PolicyReportField>): boolean {
    return reportField?.fieldID === CONST.REPORT_FIELD_TITLE_FIELD_ID;
}

function isReportFieldTargetMatchingReport(report: OnyxEntry<Report>, reportField: PolicyReportField): boolean {
    // The policy title field targets expense reports, but a bill can be renamed like one. Other policy report fields
    // stay off bills.
    if (isBillReport(report) && isReportFieldOfTypeTitle(reportField)) {
        return true;
    }

    return reportField.target === report?.type || (report?.type === CONST.REPORT.TYPE.EXPENSE && !reportField.target);
}

/**
 * Invoice receivers only get a reduced copy of the sender's policy, which does not include the invoice fields feature flag.
 * Invoice field visibility therefore depends on fields attached to the report, while expense fields still depend on the workspace setting.
 */
function shouldDisplayReportFields(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>): boolean {
    return (isInvoiceReport(report) && policy?.areInvoiceFieldsEnabled !== false) || (isGroupPolicyExpenseReport(report, policy?.type) && !!policy?.areReportFieldsEnabled);
}

/**
 * Check if Report has any held expenses
 */
function isHoldCreator(transaction: OnyxEntry<Transaction>, reportID: string | undefined, currentUserAccountID?: number): boolean {
    const holdReportAction = getReportAction(reportID, `${transaction?.comment?.hold ?? ''}`);
    return isActionCreator(holdReportAction, currentUserAccountID);
}

/**
 * Whether the current user placed the hold on at least one of the report's held expenses. Used to keep an
 * all-held report in that user's to-do queue, since only the person who placed a hold can remove it.
 */
function didCurrentUserPlaceHoldOnReportExpense(reportActions: OnyxEntry<ReportActions>, reportTransactions: Transaction[], currentUserAccountID?: number): boolean {
    const reportTransactionsByID = getTransactionsByID(reportTransactions);
    return Object.values(reportActions ?? {}).some((action) => {
        if (!isMoneyRequestAction(action)) {
            return false;
        }
        const transactionID = getOriginalMessage(action)?.IOUTransactionID;
        const transaction = transactionID ? reportTransactionsByID.get(transactionID) : undefined;
        return !!transaction && isOnHoldTransactionUtils(transaction) && isHoldCreator(transaction, action.childReportID, currentUserAccountID);
    });
}

/**
 * An all-held report can't move to its next state, so it isn't a to-do and doesn't get an action badge. Keep it only
 * for a report awaiting approval or payment where the current user placed a hold, since they can remove it. An open
 * report stays excluded because only its owner can place a hold there, and that owner is the one who submits.
 */
function isReportExcludedForHeldExpenses(iouReport: OnyxEntry<Report>, transactions: Transaction[], reportActions: OnyxEntry<ReportActions>, currentUserAccountID?: number): boolean {
    if (!hasOnlyHeldExpenses(transactions)) {
        return false;
    }
    return isOpenExpenseReport(iouReport) || !didCurrentUserPlaceHoldOnReportExpense(reportActions, transactions, currentUserAccountID);
}

/**
 * Given a report field, check if the field can be edited or not.
 * For title fields, its considered disabled if `deletable` prop is `true` (https://github.com/Expensify/App/issues/35043#issuecomment-1911275433)
 * For non title fields, its considered disabled if:
 * 1. The user is not admin of the report
 * 2. Report is settled, closed, approved, or submitted and already forwarded for review
 *
 * @param reportActions - The report's own actions. Only its submit and forward actions are read, so a list narrowed to those two types is enough.
 */
function isReportFieldDisabled(
    report: OnyxEntry<Report>,
    reportField: OnyxEntry<PolicyReportField>,
    policy: OnyxEntry<Policy>,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    const isReportSettled = isSettled(report?.reportID);
    const isReportClosed = isClosedReport(report);
    const isTitleField = isReportFieldOfTypeTitle(reportField);
    const isAdmin = isPolicyAdmin(policy);
    const isApproved = isReportApproved({report});
    const isForwardedForSubmitter =
        isReportOwner(report) && isExpenseReport(report) && isProcessingReport(report) && !isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin, reportActions);
    if (!isAdmin && (isReportSettled || isReportClosed || isApproved || isForwardedForSubmitter)) {
        return true;
    }

    if (isTitleField) {
        return !reportField?.deletable;
    }

    return reportField?.type === CONST.REPORT_FIELD_TYPES.FORMULA;
}

/**
 * Determines if a report field should be disabled for the current user.
 * A field is considered disabled if it is disabled by the report configuration itself
 * or if the user is not an admin, owner, approver, or the report owner.
 */
function isReportFieldDisabledForUser(
    report: OnyxEntry<Report>,
    reportField: OnyxEntry<PolicyReportField>,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    return (
        isReportFieldDisabled(report, reportField, policy, rules, reportOwnerLogin, reportManagerLogin, reportActions) ||
        !isAdminOwnerApproverOrReportOwner(report, policy, currentUserAccountID)
    );
}

/**
 * Determines whether the current user can edit the report title.
 *
 * A title is editable only when all of the following are true:
 * - the report has an available title field,
 * - the title field is not disabled,
 * - the current user is allowed to edit report fields (admin/owner/approver/report owner),
 * - the report is an expense report,
 * - the report belongs to a paid group policy.
 */
function canEditReportTitle(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    const titleField =
        getAvailableReportFields(report, Object.values(policy?.fieldList ?? {})).find((reportField) => isReportFieldOfTypeTitle(reportField)) ?? getTitleFieldWithFallback(policy);
    const isFieldDisabled = isReportFieldDisabled(report, titleField, policy, rules, reportOwnerLogin, reportManagerLogin, reportActions);

    return !isFieldDisabled && isAdminOwnerApproverOrReportOwner(report, policy, currentUserAccountID) && isExpenseOrBillReport(report) && isGroupPolicyPolicyUtils(policy);
}

/**
 * Given a set of report fields, return the field that refers to title
 */
function getTitleReportField(reportFields: Record<string, PolicyReportField>) {
    return Object.values(reportFields).find((field) => isReportFieldOfTypeTitle(field));
}

/**
 * Gets the title field from a policy, with a fallback when the policy fieldList is empty (matches OldDot behavior).
 */
function getTitleFieldWithFallback(policy: OnyxEntry<Policy>): PolicyReportField {
    const policyTitleField = policy?.fieldList?.[CONST.POLICY.FIELDS.FIELD_LIST_TITLE];
    if (policyTitleField) {
        return policyTitleField;
    }

    return FALLBACK_TITLE_FIELD;
}

/**
 * Get the key for a report field
 */
function getReportFieldKey(reportFieldId: string | undefined) {
    if (!reportFieldId) {
        return '';
    }

    // We don't need to add `expensify_` prefix to the title field key, because backend stored title under a unique key `text_title`,
    // and all the other report field keys are stored under `expensify_FIELD_ID`.
    if (reportFieldId === CONST.REPORT_FIELD_TITLE_FIELD_ID) {
        return reportFieldId;
    }

    return `expensify_${reportFieldId}`;
}

/**
 * Get the report fields attached to the policy given policyID
 */
function getReportFieldsByPolicyID(policy: OnyxEntry<Policy>): NonNullable<Policy['fieldList']> {
    if (!policy?.id) {
        return {};
    }

    return policy.fieldList ?? {};
}

/**
 * Returns the external ID of the option named `value` in a list report field, or an empty string when no option has that name.
 * An enabled option wins over a disabled option with the same name, because the dropdown only offers enabled options.
 */
function getReportFieldOptionExternalID(reportField: PolicyReportField, value: string): string {
    let optionIndex = reportField.values.findIndex((option, index) => option === value && !reportField.disabledOptions?.at(index));
    if (optionIndex === -1) {
        optionIndex = reportField.values.indexOf(value);
    }

    if (optionIndex === -1) {
        return '';
    }

    return reportField.externalIDs?.at(optionIndex) ?? '';
}

/**
 * Get the report fields that we should display a MoneyReportView gets opened
 */

function getAvailableReportFields(report: OnyxEntry<Report>, policyReportFields: PolicyReportField[]): PolicyReportField[] {
    // Get the report fields that are attached to a report. These will persist even if a field is deleted from the policy.
    const reportFields = Object.values(report?.fieldList ?? {});
    const reportIsSettled = isSettled(report?.reportID);

    // If the report is settled, we don't want to show any new field that gets added to the policy.
    if (reportIsSettled) {
        return reportFields;
    }

    // If the report is unsettled, we want to merge the new fields that get added to the policy with the fields that
    // are attached to the report.
    const mergedFieldIds = Array.from(new Set([...policyReportFields.map(({fieldID}) => fieldID), ...reportFields.map(({fieldID}) => fieldID)]));

    const fields = mergedFieldIds.map((id) => {
        const field = report?.fieldList?.[getReportFieldKey(id)] ?? report?.fieldList?.[id];
        const policyReportField = policyReportFields.find(({fieldID}) => fieldID === id);

        if (field) {
            return {
                ...field,
                ...(policyReportField
                    ? {
                          disabledOptions: policyReportField.disabledOptions,
                          values: policyReportField.values,
                      }
                    : {}),
            };
        }

        if (policyReportField) {
            return policyReportField;
        }

        return null;
    });

    return fields.filter((field) => field !== null);
}

function isTransactionFromExpenseReport(
    report: OnyxInputOrEntry<Report>,
    policy: OnyxInputOrEntry<Policy>,
    transaction: OnyxInputOrEntry<Transaction> | TransactionWithOptionalSearchFields,
): boolean {
    // A deleted transaction is moved to the trash report, so neither its report nor its policy can be resolved anymore.
    // It keeps the sign convention it was stored with, which is the expense report one.
    if (!!transaction && isDeletedTransaction(transaction)) {
        return true;
    }
    return isEmptyObject(report) ? isGroupPolicyPolicyUtils(policy) : isExpenseOrBillReport(report);
}

/**
 * Returns a transaction's amount with the sign it is displayed with. A transaction on an expense report, on a group
 * policy with no report of its own, unreported, or deleted is stored with the opposite sign, so its stored amount is
 * negated. Any other transaction returns its magnitude.
 */
function getTransactionDisplayAmount(transaction: OnyxInputOrEntry<Transaction>, report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): number {
    const {isFromExpenseReport, isFromTrackedExpense, allowNegative} = getTransactionDisplaySignFlags(transaction, report, policy);
    return getTransactionAmount(transaction, isFromExpenseReport, isFromTrackedExpense, allowNegative);
}

/**
 * Returns the transaction amount in its workspace's output currency, signed the same way as getTransactionDisplayAmount.
 * Expenses created offline have no workspace amount from the server yet, so they return their own amount until the next search.
 */
function getTransactionPolicyConvertedDisplayAmount(transaction: OnyxInputOrEntry<Transaction>, report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): number {
    if (transaction?.policyConvertedAmount == null) {
        return getTransactionDisplayAmount(transaction, report, policy);
    }
    const {isFromExpenseReport, isFromTrackedExpense, allowNegative} = getTransactionDisplaySignFlags(transaction, report, policy);
    return getAmountWithDisplaySign(transaction.policyConvertedAmount, isFromExpenseReport, isFromTrackedExpense, allowNegative);
}

/**
 * Returns the flags that decide how a transaction's stored amounts are signed for display, so every displayed amount of one transaction shares the same sign.
 */
function getTransactionDisplaySignFlags(
    transaction: OnyxInputOrEntry<Transaction>,
    report: OnyxInputOrEntry<Report>,
    policy: OnyxInputOrEntry<Policy>,
): {isFromExpenseReport: boolean; isFromTrackedExpense: boolean; allowNegative: boolean} {
    return {
        isFromExpenseReport: isTransactionFromExpenseReport(report, policy, transaction),
        isFromTrackedExpense: transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID,
        allowNegative: !!transaction && isDeletedTransaction(transaction),
    };
}

/**
 * Gets transaction created, amount, currency, comment, and waypoints (for distance expense)
 * into a flat object. Used for displaying transactions and sending them in API commands
 */

function getTransactionDetails(
    transaction: OnyxInputOrEntry<Transaction> | TransactionWithOptionalSearchFields,
    policy: OnyxEntry<Policy> = undefined,
    allowNegativeAmount = false,
    disableOppositeConversion = false,
    reportOwnerAsAttendee?: Attendee,
): TransactionDetails | undefined {
    if (!transaction) {
        return;
    }

    const report = getReportOrDraftReport({reportID: transaction?.reportID, fallbackReport: 'report' in transaction ? transaction.report : undefined, reportDraft: {}});
    const isFromExpenseReport = isTransactionFromExpenseReport(report, policy, transaction);

    return {
        created: getFormattedCreated(transaction),
        amount: getTransactionAmount(transaction, isFromExpenseReport, transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID, allowNegativeAmount, disableOppositeConversion),
        attendees: getAttendees(transaction, reportOwnerAsAttendee),
        taxAmount: getTaxAmount(transaction, isFromExpenseReport),
        taxCode: getTaxCode(transaction),
        taxValue: transaction.taxValue,
        currency: getCurrency(transaction),
        comment: getDescription(transaction),
        merchant: getMerchant(transaction),
        waypoints: getWaypoints(transaction),
        customUnitRateID: getRateID(transaction),
        category: getCategory(transaction),
        reimbursable: getReimbursable(transaction),
        billable: getBillable(transaction),
        tag: getTag(transaction),
        mccGroup: getMCCGroup(transaction),
        cardID: getCardID(transaction),
        cardName: getCardName(transaction),
        originalAmount: getOriginalAmount(transaction),
        originalCurrency: getOriginalCurrency(transaction),
        convertedAmount: getConvertedAmount(transaction, isFromExpenseReport, transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID, allowNegativeAmount, disableOppositeConversion),
        postedDate: getFormattedPostedDate(transaction),
        transactionID: transaction.transactionID,
        ...(isDistanceRequest(transaction) && {distance: transaction.comment?.customUnit?.quantity ?? undefined}),
    };
}

function getTransactionCommentObject(transaction: OnyxEntry<Transaction>): Comment {
    return {
        ...transaction?.comment,
        comment: Parser.htmlToMarkdown(getDescription(transaction)),
        waypoints: getWaypoints(transaction),
    };
}

/**
 * Can only edit if:
 *
 * - in case of IOU report
 *    - the current user is the requestor and is not settled yet
 * - in case of expense report
 *    - the current user is the requestor and is not settled yet
 *    - the current user is the manager of the report
 *    - or the current user is an admin on the policy the expense report is tied to
 *
 *    This is used in conjunction with canEditMoneyRequest to control editing of specific fields like amount, currency, created, receipt, and distance.
 *    On its own, it only controls allowing/disallowing navigating to the editing pages or showing/hiding the 'Edit' icon on report actions
 */
function canEditMoneyRequest(
    reportAction: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>,
    linkedTransaction: OnyxEntry<Transaction>,
    rules: OnyxCollection<Rule>,
    isChatReportArchived = false,
    report?: OnyxInputOrEntry<Report>,
    policy?: OnyxEntry<Policy>,
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
    isActionlessReportedExpense = false,
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>,
): boolean {
    return applyRules(
        resolveCanEditMoneyRequest(reportAction, linkedTransaction, isChatReportArchived, report, policy, reportActions, isActionlessReportedExpense, reportNameValuePairs),
        rules,
    );
}

/**
 * A result that is either settled without the approval workflow rules, or a function that settles it with them. Lets
 * callers skip reading the rules collection, which can hold hundreds of thousands of rules for an admin of many workspaces.
 */
type RuleDependent<T> = T | ((rules: OnyxCollection<Rule>) => T);

function doesNeedRules<T>(result: RuleDependent<T>): result is (rules: OnyxCollection<Rule>) => T {
    return result instanceof Function;
}

function applyRules<T>(result: RuleDependent<T>, rules: OnyxCollection<Rule>): T {
    return doesNeedRules(result) ? result(rules) : result;
}

/** ANDs two permissions, staying settled whenever the rules can't change the combined answer. */
function combineRuleDependents(first: RuleDependent<boolean>, second: RuleDependent<boolean>): RuleDependent<boolean> {
    if (first === false || second === false) {
        return false;
    }
    if (first === true) {
        return second;
    }
    if (second === true) {
        return first;
    }
    return (rules) => first(rules) && second(rules);
}

/**
 * canEditMoneyRequest without the rules, see RuleDependent. canEditMoneyRequest applies the rules to its result, so the
 * conditions live only here.
 */
function resolveCanEditMoneyRequest(
    reportAction: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>,
    linkedTransaction: OnyxEntry<Transaction>,
    isChatReportArchived = false,
    report?: OnyxInputOrEntry<Report>,
    policy?: OnyxEntry<Policy>,
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
    isActionlessReportedExpense = false,
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>,
): RuleDependent<boolean> {
    // isDeletedAction treats a missing action as deleted, so it only applies when there is an action to check
    const isDeleted = !isActionlessReportedExpense && isDeletedAction(reportAction);

    if (isDeleted) {
        return false;
    }

    const allowedReportActionType: Array<ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>> = [CONST.IOU.REPORT_ACTION_TYPE.TRACK, CONST.IOU.REPORT_ACTION_TYPE.CREATE];
    const originalMessage = getOriginalMessage(reportAction);
    const actionType = originalMessage?.type;

    if (
        !isActionlessReportedExpense &&
        (!actionType || !(allowedReportActionType.includes(actionType) || (actionType === CONST.IOU.REPORT_ACTION_TYPE.PAY && !!originalMessage.IOUDetails)))
    ) {
        return false;
    }

    if (!linkedTransaction) {
        return false;
    }

    // In case the transaction is failed to be created, we should disable editing the money request
    if (!linkedTransaction.transactionID || (linkedTransaction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && !isEmptyObject(linkedTransaction.errors))) {
        return false;
    }

    // Domain admins can report unreported managed card transactions
    if (linkedTransaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID && isManagedCardTransaction(linkedTransaction)) {
        return true;
    }

    const moneyRequestReportID = reportAction?.reportID ?? report?.reportID ?? (isActionlessReportedExpense ? linkedTransaction.reportID : undefined);
    const isActionRequestor = deprecatedCurrentUserAccountID === reportAction?.actorAccountID;

    if (!moneyRequestReportID) {
        return actionType === CONST.IOU.REPORT_ACTION_TYPE.TRACK && isActionRequestor;
    }

    const moneyRequestReport = report ?? getReportOrDraftReport({reportID: String(moneyRequestReportID), reportDraft: {}});
    const moneyRequestReportNVPKey = `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${moneyRequestReport?.reportID}` as const;
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const reportPolicy = policy ?? getPolicy(moneyRequestReport?.policyID);
    if (isArchivedReport(reportNameValuePairs?.[moneyRequestReportNVPKey]) && isArchivedPolicy(reportPolicy)) {
        return false;
    }
    // Without an IOU action, the submitter of an expense report stands in for the requester, because only they can add expenses to it.
    // This function has no current-user parameter, so it passes the same module-level account ID that isActionRequestor uses.
    const isRequestor = isActionlessReportedExpense
        ? isExpenseOrBillReport(moneyRequestReport) && isCurrentUserSubmitter(moneyRequestReport, deprecatedCurrentUserAccountID)
        : isActionRequestor;

    const isSubmitted = isProcessingReport(moneyRequestReport);
    if (isIOUReport(moneyRequestReport)) {
        return isSubmitted && isRequestor;
    }
    const isManagerOfReport = deprecatedCurrentUserAccountID === moneyRequestReport?.managerID;

    if (isInvoiceReport(moneyRequestReport) && (isManagerOfReport || isChatReportArchived)) {
        return false;
    }

    // Admin/manager rights only apply when the expense actually sits on a workspace report. Without this guard an
    // unreported expense (self-DM track expense) is weighed against the caller's policy, which is the viewer's own
    // default workspace rather than the expense's, so anyone who admins any workspace could edit someone else's
    // expense. A self-DM also has no managerID, so an unresolved account ID would otherwise match it. Invoice reports
    // stay included so a policy admin keeps the rights they had before this guard existed.
    const isReportOnAWorkspace = isFinancialReportsForBusinesses(moneyRequestReport);
    const isAdmin = isReportOnAWorkspace && reportPolicy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = isReportOnAWorkspace && isManagerOfReport;

    // Admin & managers can always edit coding fields such as tag, category, billable, etc.
    if (isAdmin || isManager) {
        return true;
    }

    return (rules) => {
        const ownerLogin = getLoginByAccountID(moneyRequestReport?.ownerAccountID, getAllPersonalDetails());
        const isWorkflowApproverEditing =
            isExpenseReport(moneyRequestReport) &&
            isOpenReport(moneyRequestReport) &&
            isWorkflowApprover(reportPolicy, ownerLogin, rules, moneyRequestReport?.total ?? 0, deprecatedCurrentUserEmail);
        if (isWorkflowApproverEditing) {
            return true;
        }

        // On policies with Dynamic External Workflow, non-admin/managers should only be able to submit their expenses on open reports
        if (!isOpenReport(moneyRequestReport) && hasDynamicExternalWorkflow(reportPolicy)) {
            return false;
        }

        if (reportPolicy?.type === CONST.POLICY.TYPE.CORPORATE && moneyRequestReport && isSubmitted && isCurrentUserSubmitter(moneyRequestReport)) {
            const isForwarded =
                getSubmitToAccountID(reportPolicy, moneyRequestReport, getLoginByAccountID(moneyRequestReport.ownerAccountID, getAllPersonalDetails()), rules) !==
                    moneyRequestReport.managerID || hasReportBeenForwardedSinceLastSubmit(moneyRequestReport, reportActions);
            return !isForwarded;
        }

        return !isReportApproved({report: moneyRequestReport}) && !isSettled(moneyRequestReport) && !isClosedReport(moneyRequestReport) && isRequestor;
    };
}

/**
 * Returns the accountID of the first approver in the chain, other than the current user, who isn't in approvedAccountIDs,
 * the way Auth picks the next receiver of a submitted report. Returns undefined when the current user is the final approver.
 */
function getFirstPendingApproverAccountID(
    approvalChain: string[],
    approvedAccountIDs: number[],
    currentUserLogin: string,
    personalDetailsByLogins: PersonalDetailsByLogin | undefined,
): number | undefined {
    const allPersonalDetails = getAllPersonalDetails();
    const approvedLogins = new Set(approvedAccountIDs.map((accountID) => getLoginByAccountID(accountID, allPersonalDetails)?.toLowerCase()));
    const normalizedCurrentUserLogin = currentUserLogin.toLowerCase();
    const nextApproverLogin = approvalChain.find((login) => {
        const normalizedLogin = login.toLowerCase();
        return normalizedLogin !== normalizedCurrentUserLogin && !approvedLogins.has(normalizedLogin);
    });
    if (!nextApproverLogin) {
        return undefined;
    }
    return getAccountIDsByLogins([nextApproverLogin], personalDetailsByLogins).at(0);
}

// TODO: currentUserEmail will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getNextApproverAccountID(
    report: OnyxEntry<Report>,
    rules: OnyxCollection<Rule>,
    personalDetailsByLogins: PersonalDetailsByLogin | undefined,
    isUnapproved = false,
    currentUserEmail?: string,
) {
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(report?.policyID);
    const currentUserLogin = currentUserEmail ?? deprecatedCurrentUserEmail ?? '';

    // If the current user took control, then they are the final approver and we don't have a next approver
    // If someone else took control or rerouted, they are the next approver
    const bypassApproverAccountID = getBypassApproverAccountIDIfTakenControl(report);
    if (bypassApproverAccountID) {
        return bypassApproverAccountID === deprecatedCurrentUserAccountID && !isUnapproved ? undefined : bypassApproverAccountID;
    }

    const allPersonalDetails = getAllPersonalDetails();
    const ownerLogin = getLoginByAccountID(report?.ownerAccountID, allPersonalDetails);
    const approvalChain = getApprovalChain(policy, report, ownerLogin, rules, allPersonalDetails);
    const submitToAccountID = getSubmitToAccountID(policy, report, ownerLogin, rules, personalDetailsByLogins);

    if (isUnapproved) {
        if (approvalChain.includes(currentUserLogin)) {
            return deprecatedCurrentUserAccountID;
        }

        return report?.managerID ?? submitToAccountID;
    }

    if (approvalChain.length === 0) {
        return submitToAccountID;
    }

    // The chain can put an approver who hasn't approved yet ahead of the current user, such as a category rule
    // approver added after the report was submitted. Auth's list of who is done with the report covers that, even
    // when the report actions showing those approvals aren't loaded.
    if (isProcessingReport(report) && Array.isArray(report?.approvedAccountIDs)) {
        return getFirstPendingApproverAccountID(approvalChain, report.approvedAccountIDs, currentUserLogin, personalDetailsByLogins);
    }

    // Without Auth's list, approvers ahead of the current user in the chain are assumed to have approved already
    const currentUserIndex = approvalChain.indexOf(currentUserLogin);
    const nextApproverEmail = currentUserIndex === -1 ? approvalChain.at(0) : approvalChain.at(currentUserIndex + 1);

    if (!nextApproverEmail) {
        // If there's no next approver in the chain, return undefined to indicate the current user is the final approver
        return undefined;
    }

    return getAccountIDsByLogins([nextApproverEmail], personalDetailsByLogins).at(0);
}

function canEditReportPolicy(report: OnyxEntry<Report>, reportPolicy: OnyxEntry<Policy>): boolean {
    // A bill stays on the policy that received the vendor's invoice.
    if (isBillReport(report)) {
        return false;
    }

    const isAdmin = isPolicyAdminPolicyUtils(reportPolicy);
    const isManager = isReportManager(report);
    const isSubmitter = isReportOwner(report);
    const isIOUType = isIOUReport(report);
    const isInvoiceType = isInvoiceReport(report);
    const isExpenseType = isExpenseReport(report);
    const isOpen = isOpenReport(report);
    const isSubmitted = isProcessingReport(report);
    const isReimbursed = isReportManuallyReimbursed(report);

    if (isIOUType) {
        return isOpen || isSubmitted || isReimbursed;
    }

    if (isInvoiceType) {
        return isOpen && !hasReadOnlyAllReportsAccess(reportPolicy);
    }

    if (isExpenseType) {
        if (isOpen) {
            return isSubmitter || isAdmin;
        }

        return isManager || isAdmin;
    }

    return false;
}

/**
 * Checks if the user can edit multiple transactions
 */
function canEditMultipleTransactions(
    selectedTransactions: Transaction[],
    reportActions: OnyxCollection<ReportActions>,
    reports: OnyxCollection<Report>,
    policies: OnyxCollection<Policy>,
    rules: OnyxCollection<Rule>,
    areReportsSelected = false,
    searchSnapshotData?: SearchResults['data'],
): boolean {
    if (areReportsSelected) {
        return false;
    }

    if (selectedTransactions.length < 2) {
        return false;
    }

    // Selected expenses often share a report, so merge and index each report's actions once instead of scanning them per expense.
    const actionsByReportID = new Map<string | undefined, {actionsForReport: ReportActions; iouActionsByTransactionID: Map<string, ReportAction>}>();
    for (const transaction of selectedTransactions) {
        const isUnreportedExpense = !transaction.reportID || transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        if (isUnreportedExpense) {
            continue;
        }

        let cachedActions = actionsByReportID.get(transaction.reportID);
        if (!cachedActions) {
            const reportActionsKey = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transaction.reportID}` as const;
            const mergedActions: ReportActions = {...(searchSnapshotData?.[reportActionsKey] ?? {}), ...(reportActions?.[reportActionsKey] ?? {})};
            cachedActions = {actionsForReport: mergedActions, iouActionsByTransactionID: getIOUActionsByTransactionID(Object.values(mergedActions))};
            actionsByReportID.set(transaction.reportID, cachedActions);
        }
        const {actionsForReport, iouActionsByTransactionID} = cachedActions;
        const reportAction = iouActionsByTransactionID.get(transaction.transactionID);
        const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${transaction.reportID}` as const;
        const report = reports?.[reportKey] ?? (searchSnapshotData?.[reportKey] as OnyxEntry<Report>);
        const policy = policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`];
        const snapshotNVP = searchSnapshotData?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${transaction.reportID}`] as OnyxEntry<ReportNameValuePairs>;
        const reportNameValuePairs = getReportNameValuePairsCollection(transaction.reportID, snapshotNVP);

        // Expenses on approved and paid reports are intentionally allowed here. Per-field permission is what decides
        // what can actually change: canEditFieldOfMoneyRequest blocks the restricted fields (amount, merchant, date,
        // reimbursable, ...) on a finalized report and keeps the coding fields (category, tag, description, billable,
        // tax, attendees) editable, and canEditMoneyRequest only grants those to policy admins and the report manager.
        // That mirrors the single-expense edit flow, which admins can already use on an approved or paid expense.
        const fieldsToCheck = [
            CONST.EDIT_REQUEST_FIELD.AMOUNT,
            CONST.EDIT_REQUEST_FIELD.MERCHANT,
            CONST.EDIT_REQUEST_FIELD.CATEGORY,
            CONST.EDIT_REQUEST_FIELD.TAG,
            CONST.EDIT_REQUEST_FIELD.DESCRIPTION,
            CONST.EDIT_REQUEST_FIELD.DATE,
            CONST.EDIT_REQUEST_FIELD.BILLABLE,
            CONST.EDIT_REQUEST_FIELD.REIMBURSABLE,
            CONST.EDIT_REQUEST_FIELD.ATTENDEES,
            CONST.EDIT_REQUEST_FIELD.TAX_RATE,
        ];

        const isTransactionEditable = fieldsToCheck.some((field) =>
            canEditFieldOfMoneyRequest({
                reportAction,
                fieldToEdit: field,
                transaction,
                report,
                policy,
                reportActions: actionsForReport,
                rules,
                reportNameValuePairs,
            }),
        );

        if (!isTransactionEditable) {
            return false;
        }
    }

    return true;
}

function canUnreportedBeMoved(transaction: OnyxEntry<Transaction>, policies: OnyxCollection<Policy>): boolean {
    if (!isPerDiemRequest(transaction)) {
        return true;
    }
    const perDiemPolicy = getPolicyByCustomUnitID(transaction, policies);
    const perDiemCustomUnit = getPerDiemCustomUnit(perDiemPolicy);
    if (!isPerDiemEnabled(perDiemPolicy) || isEmptyObject(perDiemCustomUnit?.rates)) {
        return false;
    }
    return true;
}

/**
 * Checks whether the current user is allowed to change an expense at all: they raised it, or they manage, admin or
 * approve the report it belongs to. This is only about who the person is - callers add their own rules for what may
 * be changed and when, so it stays usable wherever an expense-level permission is needed.
 */
function canCurrentUserEditExpense(
    reportAction: OnyxInputOrEntry<ReportAction>,
    moneyRequestReport: OnyxEntry<Report>,
    reportPolicy: OnyxEntry<Policy>,
    rules: OnyxCollection<Rule>,
): boolean {
    return applyRules(resolveCanCurrentUserEditExpense(reportAction, moneyRequestReport, reportPolicy), rules);
}

/** canCurrentUserEditExpense without the rules, see RuleDependent. */
function resolveCanCurrentUserEditExpense(reportAction: OnyxInputOrEntry<ReportAction>, moneyRequestReport: OnyxEntry<Report>, reportPolicy: OnyxEntry<Policy>): RuleDependent<boolean> {
    const isAdmin = isExpenseOrBillReport(moneyRequestReport) && reportPolicy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = isExpenseOrBillReport(moneyRequestReport) && deprecatedCurrentUserAccountID === moneyRequestReport?.managerID;
    const isRequestor = deprecatedCurrentUserAccountID === reportAction?.actorAccountID;
    if (isAdmin || isManager || isRequestor) {
        return true;
    }
    if (!isExpenseOrBillReport(moneyRequestReport) || !isOpenReport(moneyRequestReport)) {
        return false;
    }

    // Otherwise the user can edit only as an approver in the report's workflow, which depends on the rules.
    const ownerLogin = getLoginByAccountID(moneyRequestReport?.ownerAccountID, getAllPersonalDetails());
    return (rules) => isWorkflowApprover(reportPolicy, ownerLogin, rules, moneyRequestReport?.total ?? 0, deprecatedCurrentUserEmail);
}

type CanEditFieldOfMoneyRequestParams = {
    reportAction: OnyxInputOrEntry<ReportAction>;
    fieldToEdit: EditRequestField;
    isDeleteAction?: boolean;
    isChatReportArchived?: boolean;
    outstandingReportsByPolicyID?: OutstandingReportsByPolicyID;
    transaction: OnyxEntry<Transaction>;
    report?: OnyxInputOrEntry<Report>;
    policy?: OnyxEntry<Policy>;
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>;
    // Temporarily optional while callers are migrated in smaller PRs. Once every caller passes it, the module-level fallback in hasReportBeenForwardedSinceLastSubmit is removed as part of https://github.com/Expensify/App/issues/66419.
    reportActions?: OnyxEntry<ReportActions> | ReportAction[];
    rules: OnyxCollection<Rule>;
};

/**
 * Checks if the current user can edit the provided property of an expense
 */
function canEditFieldOfMoneyRequest({rules, ...params}: CanEditFieldOfMoneyRequestParams): boolean {
    return applyRules(resolveCanEditFieldOfMoneyRequest(params), rules);
}

/** canEditFieldOfMoneyRequest without the rules, see RuleDependent. */
function resolveCanEditFieldOfMoneyRequest({
    reportAction,
    fieldToEdit,
    isDeleteAction = false,
    isChatReportArchived = false,
    outstandingReportsByPolicyID,
    transaction,
    report,
    policy,
    reportNameValuePairs,
    reportActions,
}: Omit<CanEditFieldOfMoneyRequestParams, 'rules'>): RuleDependent<boolean> {
    // A list of fields that cannot be edited by anyone, once an expense has been settled
    const restrictedFields: string[] = [
        CONST.EDIT_REQUEST_FIELD.AMOUNT,
        CONST.EDIT_REQUEST_FIELD.CURRENCY,
        CONST.EDIT_REQUEST_FIELD.MERCHANT,
        CONST.EDIT_REQUEST_FIELD.DATE,
        CONST.EDIT_REQUEST_FIELD.RECEIPT,
        CONST.EDIT_REQUEST_FIELD.DISTANCE,
        CONST.EDIT_REQUEST_FIELD.DISTANCE_RATE,
        CONST.EDIT_REQUEST_FIELD.REIMBURSABLE,
        CONST.EDIT_REQUEST_FIELD.REPORT,
    ];

    // Until its create goes through, the server has no such expense, so a move would only fail
    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.REPORT && hasCreateFailed(transaction)) {
        return false;
    }

    // Legacy/imported unreported transactions may not have an IOU report action, so bypass the action guard and allow moving them to a report.
    const isUnreportedLegacyTransaction = !reportAction && (!transaction?.reportID || transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID);
    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.REPORT && isUnreportedLegacyTransaction) {
        return canUnreportedBeMoved(transaction, allPolicies);
    }

    // Some reported expenses have no IOU action. The API still accepts them by transactionID, so their permissions come from the transaction's report instead.
    const isActionlessReportedExpense = !reportAction && !!transaction && !isUnreportedLegacyTransaction && transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    const moneyRequestAction = isMoneyRequestAction(reportAction) ? reportAction : undefined;

    if (!moneyRequestAction && !isActionlessReportedExpense) {
        return false;
    }
    const canEditRequest = resolveCanEditMoneyRequest(
        moneyRequestAction,
        transaction,
        isChatReportArchived,
        report,
        policy,
        reportActions,
        isActionlessReportedExpense,
        reportNameValuePairs,
    );
    // A function still depends on the rules, so only a settled false returns early.
    if (canEditRequest === false) {
        return false;
    }

    // If we're editing fields such as category, tag, description, billable, etc. the check above should be enough for handling the permission
    if (!restrictedFields.includes(fieldToEdit)) {
        return canEditRequest;
    }

    return combineRuleDependents(
        canEditRequest,
        resolveCanEditRestrictedFieldOfMoneyRequest({
            reportAction,
            moneyRequestAction,
            isActionlessReportedExpense,
            fieldToEdit,
            isDeleteAction,
            outstandingReportsByPolicyID,
            transaction,
            report,
            policy,
            reportNameValuePairs,
        }),
    );
}

/** The restricted-field part of resolveCanEditFieldOfMoneyRequest, for an expense that can be edited at all. */
function resolveCanEditRestrictedFieldOfMoneyRequest({
    reportAction,
    moneyRequestAction,
    isActionlessReportedExpense,
    fieldToEdit,
    isDeleteAction,
    outstandingReportsByPolicyID,
    transaction,
    report,
    policy,
    reportNameValuePairs,
}: Pick<CanEditFieldOfMoneyRequestParams, 'reportAction' | 'fieldToEdit' | 'outstandingReportsByPolicyID' | 'transaction' | 'report' | 'policy' | 'reportNameValuePairs'> & {
    moneyRequestAction: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>;
    isActionlessReportedExpense: boolean;
    isDeleteAction: boolean;
}): RuleDependent<boolean> {
    const iouReportID = moneyRequestAction?.reportID ?? (isActionlessReportedExpense ? transaction?.reportID : undefined);
    const moneyRequestReport = report ?? (iouReportID ? getReport(iouReportID, deprecatedAllReports) : undefined);

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const reportPolicy = policy ?? getPolicy(moneyRequestReport?.policyID);
    // Moving an expense to another report weighs these two on their own rather than as part of the combined check.
    const isAdmin = isExpenseOrBillReport(moneyRequestReport) && reportPolicy?.role === CONST.POLICY.ROLE.ADMIN;
    const isManager = isExpenseOrBillReport(moneyRequestReport) && deprecatedCurrentUserAccountID === moneyRequestReport?.managerID;

    // Admins can add or replace a receipt on an approved expense so a missing receipt can still be provided after approval.
    const isAdminChangingReceiptOnApprovedReport = isAdmin && fieldToEdit === CONST.EDIT_REQUEST_FIELD.RECEIPT && !isDeleteAction && !isSettled(moneyRequestReport);

    if (!isAdminChangingReceiptOnApprovedReport && (isSettled(moneyRequestReport) || isReportApproved({report: moneyRequestReport}))) {
        return false;
    }

    if ((fieldToEdit === CONST.EDIT_REQUEST_FIELD.AMOUNT || fieldToEdit === CONST.EDIT_REQUEST_FIELD.CURRENCY) && isManagedCardTransaction(transaction)) {
        return false;
    }

    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.REIMBURSABLE && isClosedReport(moneyRequestReport)) {
        return false;
    }

    const canEditExpense = resolveCanCurrentUserEditExpense(reportAction, moneyRequestReport, reportPolicy);
    const isRequestor = deprecatedCurrentUserAccountID === reportAction?.actorAccountID;

    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.REIMBURSABLE) {
        return canEditExpense;
    }

    if ((fieldToEdit === CONST.EDIT_REQUEST_FIELD.AMOUNT || fieldToEdit === CONST.EDIT_REQUEST_FIELD.CURRENCY) && isDistanceRequest(transaction)) {
        return canEditExpense;
    }

    if (
        (fieldToEdit === CONST.EDIT_REQUEST_FIELD.AMOUNT || fieldToEdit === CONST.EDIT_REQUEST_FIELD.CURRENCY || fieldToEdit === CONST.EDIT_REQUEST_FIELD.MERCHANT) &&
        isPerDiemRequest(transaction)
    ) {
        return false;
    }

    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.RECEIPT) {
        const canChangeReceipt =
            !isClosedReport(moneyRequestReport) &&
            !isInvoiceReport(moneyRequestReport) &&
            !isReceiptScanBlockingEdit(transaction) &&
            !isPerDiemRequest(transaction) &&
            (!isDistanceRequest(transaction) || isManualDistanceRequestTransactionUtils(transaction) || isOdometerDistanceRequest(transaction)) &&
            (isDeleteAction ? isRequestor : true);
        return combineRuleDependents(canChangeReceipt, canEditExpense);
    }

    // Unreported transaction from OldDot can have the reportID as an empty string
    const isUnreportedExpense = !transaction?.reportID || transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;

    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.DISTANCE_RATE) {
        // The distance rate can be modified only on the distance expense reports
        return (isExpenseOrBillReport(moneyRequestReport) || isUnreportedExpense) && isDistanceRequest(transaction);
    }

    if (fieldToEdit === CONST.EDIT_REQUEST_FIELD.REPORT) {
        if (isUnreportedExpense) {
            return canUnreportedBeMoved(transaction, allPolicies);
        }

        // A bill must keep the expenses of the vendor's invoice.
        if (isBillReport(moneyRequestReport)) {
            return false;
        }

        return (rules) => {
            // A missing report is never outstanding, so isReportOutstanding below would return false for it too
            if (!moneyRequestReport) {
                return false;
            }
            const moneyRequestReportNameValuePair = reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${moneyRequestReport.reportID}`];
            // The owner and manager logins aren't available here yet, so isAwaitingFirstLevelApproval falls back to the personal details store.
            // Part 13 of https://github.com/Expensify/App/issues/66413 passes them in.
            if (!isReportOutstanding(moneyRequestReport, moneyRequestReport.policyID, rules, undefined, undefined, moneyRequestReportNameValuePair)) {
                return false;
            }

            const isRequestIOU = isIOUReport(moneyRequestReport);
            if (isRequestIOU) {
                return false;
            }
            const isOwner = moneyRequestReport?.ownerAccountID === deprecatedCurrentUserAccountID;

            if (isInvoiceReport(moneyRequestReport)) {
                return (
                    getOutstandingReportsForUser(
                        moneyRequestReport?.policyID,
                        moneyRequestReport?.ownerAccountID,
                        // The owner login and personal details aren't available here yet, so isAwaitingFirstLevelApproval falls back to the
                        // personal details store. Part 13 of https://github.com/Expensify/App/issues/66413 passes them in.
                        undefined,
                        rules,
                        undefined,
                        reportNameValuePairs,
                        outstandingReportsByPolicyID?.[moneyRequestReport?.policyID ?? CONST.DEFAULT_NUMBER_ID] ?? {},
                    ).length > 0
                );
            }
            const isSubmitter = isCurrentUserSubmitter(moneyRequestReport);

            // If the report is Open, then only submitters, admins can move expenses
            const isOpen = isOpenExpenseReport(moneyRequestReport);
            if (!isUnreportedExpense && isOpen && !isSubmitter && !isAdmin) {
                return false;
            }

            // A member who cannot create expenses on the report's policy can only move their own expense to another workspace where they can create a report.
            if (!isAdmin && !!reportPolicy && !canCreateExpensesOnPolicy(reportPolicy, deprecatedCurrentUserEmail)) {
                if (!isOwner) {
                    return false;
                }
                const isPerDiem = isPerDiemRequest(transaction);
                return getGroupPoliciesWhereReportCanBeCreated(allPolicies, deprecatedCurrentUserEmail).some(
                    (destinationPolicy) => destinationPolicy.id !== moneyRequestReport.policyID && (!isPerDiem || canSubmitPerDiemExpenseFromWorkspace(destinationPolicy)),
                );
            }

            // The report is outstanding at this point, because the isReportOutstanding check at the top of this callback returns false otherwise
            if (isOwner || isAdmin || isManager) {
                return true;
            }

            // Check if there are multiple outstanding reports across policies
            let outstandingReportsCount = 0;
            for (const currentPolicy of policiesArray) {
                const reports = getOutstandingReportsForUser(
                    currentPolicy.id,
                    moneyRequestReport?.ownerAccountID,
                    // The owner login and personal details aren't available here yet, so isAwaitingFirstLevelApproval falls back to the
                    // personal details store. Part 13 of https://github.com/Expensify/App/issues/66413 passes them in.
                    undefined,
                    rules,
                    undefined,
                    reportNameValuePairs,
                    outstandingReportsByPolicyID?.[currentPolicy?.id] ?? {},
                );
                outstandingReportsCount += reports.length;

                // Short-circuit once we find more than 1
                if (outstandingReportsCount > 1) {
                    return true;
                }
            }

            return false;
        };
    }

    if (isUnreportedExpense && !isRequestor) {
        return false;
    }

    return true;
}

/**
 * Builds the one-member name-value pair collection that canEditMoneyRequest reads the archived state from.
 * The key must use the reportID of the money request report, because resolveCanEditMoneyRequest looks the entry up by that ID.
 */
function getReportNameValuePairsCollection(reportID: string | undefined, reportNameValuePairs: OnyxEntry<ReportNameValuePairs>): OnyxCollection<ReportNameValuePairs> {
    if (!reportID || !reportNameValuePairs) {
        return undefined;
    }
    return {[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`]: reportNameValuePairs};
}

/**
 * Can only edit if:
 *
 * - It was written by the current user
 * - It's an ADD_COMMENT or IOU action
 * - It's not an optimistic attachment-only comment (still uploading, with no text to edit)
 * - It's an expense where conditions for modifications are defined in canEditMoneyRequest method
 * - It's not pending deletion
 */
function canEditReportAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
    linkedTransaction: OnyxEntry<Transaction>,
    rules: OnyxCollection<Rule>,
    reportActions: OnyxEntry<ReportActions>,
    reportNameValuePairs?: OnyxCollection<ReportNameValuePairs>,
): boolean {
    const isCommentOrIOU = reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT || reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU;

    // Only an attachment-only comment has nothing to edit while it uploads; text keeps it editable throughout.
    const isOptimisticAttachment = !!reportAction?.isOptimisticAction && !!reportAction?.isAttachmentOnly;

    // For money request actions on settled/approved/closed expense reports, the action cannot be edited.
    // canEditMoneyRequest has an admin/manager bypass for field-level edits (via canEditFieldOfMoneyRequest),
    // but that bypass should not allow the "Edit expense" action on finalized reports.
    if (isMoneyRequestAction(reportAction)) {
        const moneyRequestReportID = reportAction?.reportID;
        if (moneyRequestReportID) {
            const moneyRequestReport = getReportOrDraftReport({reportID: String(moneyRequestReportID), reportDraft: {}});
            if (isSettled(moneyRequestReport?.reportID) || isReportApproved({report: moneyRequestReport}) || isClosedReport(moneyRequestReport)) {
                return false;
            }
        }
    }

    return !!(
        reportAction?.actorAccountID === deprecatedCurrentUserAccountID &&
        isCommentOrIOU &&
        (!isMoneyRequestAction(reportAction) || canEditMoneyRequest(reportAction, linkedTransaction, rules, false, undefined, undefined, reportActions, false, reportNameValuePairs)) &&
        !isOptimisticAttachment &&
        !isDeletedAction(reportAction) &&
        !isCreatedTaskReportAction(reportAction) &&
        !isCreatedSupportTicketReportAction(reportAction) &&
        reportAction?.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE
    );
}

function canModifyHoldStatus(
    report: Report,
    reportAction: OnyxEntry<ReportAction>,
    currentUserAccountID: number | undefined,
    isAdmin: boolean,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    /** Optional for the same reason as in canHoldUnholdReportAction, which is its only caller */
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    if (!isMoneyRequestReport(report) || isTrackExpenseReport(report)) {
        return false;
    }
    // Without an IOU action, the submitter of an expense report stands in for the requester, because only they can add expenses to it
    const isActionOwner = reportAction ? isActionCreator(reportAction) : isExpenseReport(report) && isCurrentUserSubmitter(report, currentUserAccountID);
    const isManager = isMoneyRequestReport(report) && report?.managerID !== null && currentUserAccountID === report?.managerID;

    if (isIOUReport(report)) {
        return isActionOwner || isManager;
    }

    if (isOpenExpenseReport(report)) {
        return isActionOwner;
    }

    if (isActionOwner && !isAdmin) {
        return isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin, reportActions);
    }

    return (isAdmin || isManager) && isProcessingReport(report);
}

function canHoldUnholdReportAction(
    report: OnyxEntry<Report>,
    reportAction: OnyxEntry<ReportAction>,
    holdReportAction: OnyxEntry<ReportAction>,
    transaction: OnyxEntry<Transaction>,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    /**
     * Actions of `report`, read to tell whether it was forwarded since its last submit. Optional while Search rows
     * (mapTransactionItemToSelectedEntry) leave it out and fall back to the module cache, see https://github.com/Expensify/App/issues/66419.
     */
    reportActions?: OnyxEntry<ReportActions> | ReportAction[],
): {canHoldRequest: boolean; canUnholdRequest: boolean} {
    // Some reported expenses have no IOU action. HoldRequest creates the missing action and transaction thread, so they can still be held.
    // Unlike canEditFieldOfMoneyRequest, this check never looks up the expense's report and judges everything on the report passed in.
    // With no action to tie the expense to that report, it only applies when the expense belongs to it, so Search rows for other reports fail closed.
    const isActionlessReportedExpense =
        !reportAction && !!transaction?.transactionID && transaction.reportID === report?.reportID && transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
    if (!report || (!isActionlessReportedExpense && !isMoneyRequestAction(reportAction)) || isInvoiceReport(report)) {
        return {canHoldRequest: false, canUnholdRequest: false};
    }

    const isRequestSettled = isSettled(report);
    const isApproved = isReportApproved({report});
    const isRequestIOU = isIOUReport(report);
    const isHoldActionCreator = isActionCreator(holdReportAction);

    const isTrackExpenseMoneyReport = isTrackExpenseReport(report);
    const isActionOwner = isActionCreator(reportAction);
    const isApprover = isMoneyRequestReport(report) && report.managerID !== null && currentUserAccountID === report?.managerID;
    const isAdmin = isPolicyAdminPolicyUtils(policy);
    const isOnHold = isOnHoldTransactionUtils(transaction);
    const isClosed = isClosedReport(report);

    const canModifyStatus = canModifyHoldStatus(report, reportAction, currentUserAccountID, isAdmin, rules, reportOwnerLogin, reportManagerLogin, reportActions);
    const canModifyUnholdStatus = !isTrackExpenseMoneyReport && (isAdmin || (isActionOwner && isHoldActionCreator) || isApprover);

    const canHoldOrUnholdRequest = !isRequestSettled && !isApproved && !isClosed && !isDeletedParentAction(reportAction);
    // Approving part of a report moves its held expenses to a new expense report, which a bill can't do.
    const canHoldRequest = canHoldOrUnholdRequest && !isOnHold && canModifyStatus && !isScanning(transaction) && !isReceiptBeingScanned(transaction) && !isBillReport(report);

    // Holding an actionless expense marks it on hold optimistically before the server returns the new action, and removing the hold needs that action's thread
    const canUnholdRequest = !isActionlessReportedExpense && !!(canHoldOrUnholdRequest && isOnHold && (isRequestIOU ? isHoldActionCreator : canModifyUnholdStatus));

    return {canHoldRequest, canUnholdRequest};
}

const rejectMoneyRequestReason = (reportAction: OnyxEntry<ReportAction>): void => {
    if (!isMoneyRequestAction(reportAction)) {
        return;
    }

    const originalMessage = getOriginalMessage(reportAction);
    const moneyRequestReportID = reportAction?.reportID;
    const transactionID = originalMessage?.IOUTransactionID;

    if (!transactionID || !moneyRequestReportID) {
        Log.warn('Missing transactionID and moneyRequestReportID during the change of the money request hold status');
        return;
    }

    const report = getReport(moneyRequestReportID, deprecatedAllReports);
    if (isInvoiceReport(report) || isIOUReport(report)) {
        return; // Disable invoice
    }

    const activeRoute = encodeURIComponent(Navigation.getActiveRoute());
    Navigation.navigate(ROUTES.REJECT_MONEY_REQUEST_REASON.getRoute(transactionID, moneyRequestReportID, activeRoute));
};

/**
 * Gets all transactions on an IOU report with a receipt
 */
function getTransactionsWithReceipts(reportTransactions: Transaction[]): Transaction[] {
    return reportTransactions.filter((transaction) => hasReceiptTransactionUtils(transaction));
}

/**
 * For report previews, we display a "Receipt scan in progress" indicator
 * instead of the report total only when we have no report total ready to show. This is the case when
 * all requests are receipts that are being SmartScanned. As soon as we have a non-receipt request,
 * or as soon as one receipt request is done scanning, we have at least one
 * "ready" expense, and we remove this indicator to show the partial report total.
 */
function areAllRequestsBeingSmartScanned(reportPreviewAction: OnyxEntry<ReportAction>, reportTransactions: Transaction[]): boolean {
    const transactionsWithReceipts = getTransactionsWithReceipts(reportTransactions);
    // If we have more requests than requests with receipts, we have some manual requests
    if (getNumberOfMoneyRequests(reportPreviewAction) > transactionsWithReceipts.length) {
        return false;
    }
    return transactionsWithReceipts.every((transaction) => isScanning(transaction));
}

/**
 * Get report action which is missing smartscan fields
 */
function getReportActionWithMissingSmartscanFields(
    iouReport: OnyxEntry<Report>,
    iouReportID: string | undefined,
    iouReportTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
): ReportAction | undefined {
    const reportActions = Object.values(getAllReportActions(iouReportID));
    return reportActions.find((action) => {
        if (!isMoneyRequestAction(action)) {
            return false;
        }
        const transactionID = getOriginalMessage(action)?.IOUTransactionID;
        const transaction = iouReportTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (isEmptyObject(transaction)) {
            return false;
        }
        if (!wasActionTakenByCurrentUser(action, currentUserAccountID)) {
            return false;
        }
        // hasMissingSmartscanFieldsForRBR skips DELETE-pending transactions (see its doc).
        return hasMissingSmartscanFieldsForRBR(transaction, iouReport);
    });
}

/**
 * Check if iouReportID has required missing fields
 */
function shouldShowRBRForMissingSmartscanFields(
    iouReport: OnyxEntry<Report>,
    iouReportID: string | undefined,
    iouReportTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
): boolean {
    return !!getReportActionWithMissingSmartscanFields(iouReport, iouReportID, iouReportTransactions, currentUserAccountID);
}

/**
 * Given a parent IOU report action get report name for the LHN.
 */
function getTransactionReportName({
    translate,
    convertToDisplayString,
    getCurrencySymbol,
    reportAction,
    linkedTransaction,
    report,
}: {
    translate: LocalizedTranslate;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>;
    linkedTransaction: OnyxEntry<Transaction>;
    report: OnyxEntry<Report>;
}): string {
    if (reportAction && isReversedTransaction(reportAction)) {
        return translate('parentReportAction.reversedTransaction');
    }

    if (reportAction && isDeletedAction(reportAction)) {
        return translate('parentReportAction.deletedExpense');
    }

    if (isEmptyObject(linkedTransaction)) {
        // Transaction data might be empty on app's first load, if so we fallback to Expense/Track Expense
        return isTrackExpenseAction(reportAction) ? translate('iou.createExpense') : translate('iou.expense');
    }

    if (isScanning(linkedTransaction)) {
        return translate('iou.receiptScanning', {count: 1});
    }

    if (hasMissingSmartscanFieldsTransactionUtils(linkedTransaction, report)) {
        return translate('iou.receiptMissingDetails');
    }
    if (isFetchingWaypointsFromServer(linkedTransaction) && getMerchant(linkedTransaction) === translate('iou.fieldPending')) {
        return translate('iou.fieldPending');
    }

    // The unit does not matter as we are only interested in whether the distance is zero or not
    if (isMapDistanceRequest(linkedTransaction) && !getDistanceInMeters(linkedTransaction, CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS) && !hasReceiptTransactionUtils(linkedTransaction)) {
        return translate('violations.noRoute');
    }

    const isFromExpenseReport = !isEmptyObject(report) && isExpenseOrBillReport(report);

    if (isSentMoneyReportAction(reportAction)) {
        return getIOUReportActionDisplayMessage(translate, reportAction, convertToDisplayString, undefined, linkedTransaction);
    }

    const displayTransaction = getDisplayTransactionWithoutInvalidCommuterExclusion({
        transaction: linkedTransaction,
        isPolicyExpenseChat: isFromExpenseReport,
        policies: allPolicies,
        translate,
        getCurrencySymbol,
    });

    const amount = getTransactionAmount(displayTransaction, isFromExpenseReport, displayTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) ?? 0;
    const formattedAmount = convertToDisplayString(amount, getCurrency(displayTransaction)) ?? '';
    const comment = getMerchantOrDescription(displayTransaction);
    return translate('iou.threadExpenseReportName', formattedAmount, Parser.htmlToText(comment));
}

type GetReportPreviewMessageBaseParams = {
    reportOrID: OnyxInputOrEntry<Report> | string;
    /** This is always an IOU action. When necessary, report preview actions will be unwrapped and the child iou report action is passed here (the original report preview action will be passed as `originalReportAction` in this case). */
    iouReportAction?: OnyxInputOrEntry<ReportAction>;
    shouldConsiderScanningReceiptOrPendingRoute?: boolean;
    isPreviewMessageForParentChatReport?: boolean;
    policy: OnyxInputOrEntry<Policy>;
    isForListPreview?: boolean;
    /** This can be either a report preview action or the IOU action. This will be the original report preview action in cases where `iouReportAction` was unwrapped from a report preview action. Otherwise, it will be the same as `iouReportAction`. */
    originalReportAction?: OnyxInputOrEntry<ReportAction>;
    /** The current user's bank accounts, used to name the account a report was paid with. */
    bankAccountList: OnyxEntry<BankAccountList>;
    personalDetails?: OnyxEntry<PersonalDetailsList>;
    /** The transaction of `iouReportAction`. Pass it from a subscription so a memoized caller doesn't read an outdated module-level copy. Split and track actions rely on it, since their transaction isn't part of `reportOrID`. */
    linkedTransaction?: OnyxEntry<Transaction>;
};

/**
 * Get the report preview message to copy to the clipboard.
 *
 * This returns the report name (or the report action's child report name as a fallback), which is
 * derived from report action content. Report action text is in English only, so this never needs
 * `translateLocal`.
 */
function getReportPreviewMessageForCopy(
    params: Pick<GetReportPreviewMessageBaseParams, 'reportOrID' | 'iouReportAction' | 'originalReportAction'> & {derivedReportName: string | undefined},
): string {
    const {reportOrID, iouReportAction = null, derivedReportName} = params;
    const originalReportAction = params.originalReportAction ?? iouReportAction;
    const report = typeof reportOrID === 'string' ? getReport(reportOrID, deprecatedAllReports) : reportOrID;
    if (report) {
        return getReportName(report, derivedReportName) || (originalReportAction?.childReportName ?? '');
    }
    return originalReportAction?.childReportName ?? '';
}

/**
 * Get the expense message for an IOU report.
 *
 * Like the other report-action message getters (e.g. `getMovedTransactionMessage`), this takes
 * `translate` as a parameter rather than reaching for `translateLocal`. To build the English-only
 * text that gets stored on a report action, use {@link getReportPreviewReportActionMessage}. To copy the
 * (English-only) report action content, use {@link getReportPreviewMessageForCopy}.
 */
function getReportPreviewMessage(
    translate: LocalizedTranslate,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    params: GetReportPreviewMessageBaseParams,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string {
    const {
        reportOrID,
        iouReportAction = null,
        shouldConsiderScanningReceiptOrPendingRoute = false,
        isPreviewMessageForParentChatReport = false,
        policy,
        isForListPreview = false,
        linkedTransaction: linkedTransactionParam,
        bankAccountList,
        personalDetails,
    } = params;
    const originalReportAction = params.originalReportAction ?? iouReportAction;
    const report = typeof reportOrID === 'string' ? getReport(reportOrID, deprecatedAllReports) : reportOrID;
    const reportActionMessage = getReportActionHtml(iouReportAction);

    if (isEmptyObject(report) || !report?.reportID) {
        // This iouReport may be unavailable for one of the following reasons:
        // 1. After SignIn, the OpenApp API won't return iouReports if they're settled.
        // 2. The iouReport exists in local storage but hasn't been loaded into the deprecatedAllReports. It will be loaded automatically when the user opens the iouReport.
        // Until we know how to solve this the best, we just display the report action message.
        // If the report is empty, we display the report name to avoid showing "payer owes 0"
        return !!originalReportAction?.childReportName && originalReportAction?.childMoneyRequestCount === 0 ? originalReportAction?.childReportName : reportActionMessage;
    }

    const allReportTransactions = getReportTransactions(report.reportID);
    const transactionsWithReceipts = allReportTransactions.filter(hasReceiptTransactionUtils);
    const numberOfScanningReceipts = transactionsWithReceipts.filter(isScanning).length;

    if (!isEmptyObject(iouReportAction) && !isIOUReport(report) && iouReportAction && isSplitBillReportAction(iouReportAction)) {
        // This covers group chats where the last action is a split expense action
        // The split transaction belongs to SPLIT_REPORT_ID, not to `report`, so it isn't in `allReportTransactions` and the caller has to pass it.
        const linkedTransaction = getLinkedIOUTransaction(iouReportAction, linkedTransactionParam ? [linkedTransactionParam] : []);
        if (isEmptyObject(linkedTransaction)) {
            return reportActionMessage;
        }

        if (!isEmptyObject(linkedTransaction)) {
            if (isScanning(linkedTransaction)) {
                return translate('iou.receiptScanning', {count: 1});
            }

            if (hasMissingSmartscanFieldsTransactionUtils(linkedTransaction, report)) {
                return translate('iou.receiptMissingDetails');
            }

            const amount = getTransactionAmount(linkedTransaction, !isEmptyObject(report) && isExpenseReport(report), linkedTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) ?? 0;
            const formattedAmount = convertToDisplayString(amount, getCurrency(linkedTransaction)) ?? '';
            return translate('iou.didSplitAmount', formattedAmount, getMerchantOrDescription(linkedTransaction));
        }
    }

    if (!isEmptyObject(iouReportAction) && !isIOUReport(report) && !isExpenseReport(report) && iouReportAction && isTrackExpenseAction(iouReportAction)) {
        // This covers group chats where the last action is a track expense action
        // The tracked transaction is unreported, not part of `report`, so it isn't in `allReportTransactions` and the caller has to pass it.
        const linkedTransaction = getLinkedIOUTransaction(iouReportAction, linkedTransactionParam ? [linkedTransactionParam] : []);
        if (isEmptyObject(linkedTransaction)) {
            const originalMessage = getOriginalMessage(iouReportAction);
            const amount = originalMessage?.amount;
            const currency = originalMessage?.currency;
            const comment = originalMessage?.comment;

            if (amount && currency) {
                const formattedAmount = convertToDisplayString(amount, currency);
                return translate('iou.trackedAmount', formattedAmount, comment);
            }

            return reportActionMessage;
        }

        if (!isEmptyObject(linkedTransaction)) {
            if (isScanning(linkedTransaction)) {
                return translate('iou.receiptScanning', {count: 1});
            }

            if (hasMissingSmartscanFieldsTransactionUtils(linkedTransaction, report)) {
                return translate('iou.receiptMissingDetails');
            }

            const amount = getTransactionAmount(linkedTransaction, !isEmptyObject(report) && isExpenseReport(report), linkedTransaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) ?? 0;
            const formattedAmount = convertToDisplayString(amount, getCurrency(linkedTransaction)) ?? '';

            const merchantOrComment = getMerchantOrDescription(linkedTransaction);

            return translate('iou.trackedAmount', formattedAmount, merchantOrComment);
        }
    }

    const containsNonReimbursable = hasNonReimbursableTransactions(allReportTransactions);
    const {totalDisplaySpend: totalAmount} = getMoneyRequestSpendBreakdown(report);

    const parentReport = getParentReport(report);
    const policyName = getPolicyName({report: parentReport ?? report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
    const payerName = isExpenseOrBillReport(report)
        ? policyName
        : getDisplayNameForParticipant({
              accountID: report.managerID,
              shouldUseShortForm: !isPreviewMessageForParentChatReport,
              formatPhoneNumber,
              hiddenTranslation: translate('common.hidden'),
          });

    const formattedAmount = convertToDisplayString(totalAmount, report.currency);

    if (isReportApproved({report}) && isGroupPolicyByType(policy?.type)) {
        return translate('iou.managerApprovedAmount', payerName ?? '', formattedAmount);
    }

    let linkedTransaction;
    if (!isEmptyObject(iouReportAction) && shouldConsiderScanningReceiptOrPendingRoute && iouReportAction && isMoneyRequestAction(iouReportAction)) {
        linkedTransaction =
            linkedTransactionParam && linkedTransactionParam.transactionID === getOriginalMessage(iouReportAction)?.IOUTransactionID
                ? linkedTransactionParam
                : getLinkedIOUTransaction(iouReportAction, allReportTransactions);
    }

    if (!isEmptyObject(linkedTransaction) && isScanning(linkedTransaction)) {
        return translate('iou.receiptScanning', {count: numberOfScanningReceipts});
    }

    if (!isEmptyObject(linkedTransaction) && isFetchingWaypointsFromServer(linkedTransaction) && !getTransactionAmount(linkedTransaction)) {
        return translate('iou.fieldPending');
    }

    const originalMessage = !isEmptyObject(iouReportAction) && isMoneyRequestAction(iouReportAction) ? getOriginalMessage(iouReportAction) : undefined;

    // Show Paid preview message if it's settled or if the amount is paid & stuck at receivers end for only chat reports.
    if (isSettled(report.reportID) || (report.isWaitingOnBankAccount && isPreviewMessageForParentChatReport)) {
        // A settled report preview message can come in three formats "paid ... elsewhere" or "paid ... with Expensify"
        let translatePhraseKey: TranslationPaths = 'iou.paidElsewhere';
        if (isPreviewMessageForParentChatReport) {
            translatePhraseKey = 'iou.payerPaidAmount';
        } else if (
            [CONST.IOU.PAYMENT_TYPE.VBBA, CONST.IOU.PAYMENT_TYPE.EXPENSIFY].some((paymentType) => paymentType === originalMessage?.paymentType) ||
            !!reportActionMessage.match(/ (with Expensify|using Expensify)$/) ||
            report.isWaitingOnBankAccount
        ) {
            translatePhraseKey = 'iou.paidWithExpensify';

            // A paying admin can record `bankAccountID` on a workspace payment too, so the report type is what says
            // whether this was an invoice, matching `getIOUReportActionDisplayMessage`.
            const isFromInvoice = isInvoiceReport(report) && !!originalMessage?.bankAccountID;
            if (originalMessage?.automaticAction) {
                translatePhraseKey = 'iou.automaticallyPaidWithExpensify';
            }

            if (originalMessage?.paymentType === CONST.IOU.PAYMENT_TYPE.VBBA) {
                translatePhraseKey = 'iou.businessBankAccount';
            }

            if (isFromInvoice) {
                translatePhraseKey = originalMessage?.payAsBusiness ? 'iou.settleInvoiceBusiness' : 'iou.settleInvoicePersonal';
                const currentBankAccount = originalMessage?.bankAccountID ? bankAccountList?.[originalMessage.bankAccountID] : undefined;
                return translate(translatePhraseKey, formattedAmount, currentBankAccount?.accountData?.accountNumber?.slice(-4) ?? '');
            }
        }

        const payerAccountID = iouReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.IOU ? iouReportAction?.actorAccountID : report.managerID;
        let actualPayerName =
            report.managerID === deprecatedCurrentUserAccountID && !isForListPreview
                ? ''
                : getDisplayNameForParticipant({
                      accountID: payerAccountID,
                      shouldUseShortForm: true,
                      formatPhoneNumber,
                      hiddenTranslation: translate('common.hidden'),
                  });

        actualPayerName = actualPayerName && isForListPreview && !isPreviewMessageForParentChatReport ? `${actualPayerName}:` : actualPayerName;
        const payerDisplayName = isPreviewMessageForParentChatReport ? payerName : actualPayerName;
        if (translatePhraseKey === 'iou.businessBankAccount') {
            const last4Digits = getBankAccountLastFourDigits({
                bankAccountID: originalMessage?.bankAccountID,
                bankAccountList,
                policy: policy ?? undefined,
                accountNumber: originalMessage?.accountNumber,
                payerAccountID,
                reimburserAccountID: getPolicyReimburserAccountID(policy ?? undefined, personalDetails),
            });
            const crossBorderMessage = originalMessage ? getCrossBorderReimbursedMessage(translate, originalMessage, convertToDisplayString, last4Digits) : undefined;
            if (crossBorderMessage) {
                return crossBorderMessage;
            }
            return translate(translatePhraseKey, '', last4Digits);
        }
        if (translatePhraseKey === 'iou.automaticallyPaidWithExpensify' || translatePhraseKey === 'iou.paidWithExpensify') {
            return translate(translatePhraseKey, payerDisplayName ?? '');
        }
        if (translatePhraseKey === 'iou.paidElsewhere') {
            return getElsewherePaymentReportActionMessage(translate, originalMessage, payerDisplayName ?? undefined);
        }
        if (translatePhraseKey === 'iou.payerPaidAmount') {
            return translate(translatePhraseKey, formattedAmount, payerDisplayName ?? '');
        }
    }

    if (report.isWaitingOnBankAccount) {
        const submitterDisplayName =
            getDisplayNameForParticipant({
                accountID: report.ownerAccountID,
                shouldUseShortForm: true,
                formatPhoneNumber,
                hiddenTranslation: translate('common.hidden'),
            }) ?? '';
        return translate('iou.waitingOnBankAccount', submitterDisplayName);
    }

    const lastActorID = iouReportAction?.actorAccountID;
    let amount = originalMessage?.amount;
    let currency = originalMessage?.currency ? originalMessage?.currency : report.currency;

    if (!isEmptyObject(linkedTransaction)) {
        amount = getTransactionAmount(linkedTransaction, isExpenseReport(report));
        currency = getCurrency(linkedTransaction);
    }

    if (isEmptyObject(linkedTransaction) && !isEmptyObject(iouReportAction)) {
        linkedTransaction = getLinkedIOUTransaction(iouReportAction, allReportTransactions);
    }

    let comment = !isEmptyObject(linkedTransaction) ? getMerchantOrDescription(linkedTransaction) : undefined;
    if (!isEmptyObject(originalReportAction) && isReportPreviewAction(originalReportAction) && getNumberOfMoneyRequests(originalReportAction) !== 1) {
        comment = undefined;
    }

    // if we have the amount in the originalMessage and lastActorID, we can use that to display the preview message for the latest expense
    if (amount !== undefined && lastActorID && !isPreviewMessageForParentChatReport) {
        const amountToDisplay = convertToDisplayString(Math.abs(amount), currency);

        // We only want to show the actor name in the preview if it's not the current user who took the action
        const requestorName =
            lastActorID && lastActorID !== deprecatedCurrentUserAccountID
                ? getDisplayNameForParticipant({
                      accountID: lastActorID,
                      shouldUseShortForm: !isPreviewMessageForParentChatReport,
                      formatPhoneNumber,
                      hiddenTranslation: translate('common.hidden'),
                  })
                : '';
        return `${requestorName ? `${requestorName}: ` : ''}${translate('iou.expenseAmount', amountToDisplay, comment)}`;
    }

    if (containsNonReimbursable) {
        return translate(
            'iou.payerSpentAmount',
            formattedAmount,
            getDisplayNameForParticipant({accountID: report.ownerAccountID, formatPhoneNumber, hiddenTranslation: translate('common.hidden')}) ?? '',
        );
    }
    return translate('iou.payerOwesAmount', formattedAmount, payerName ?? '', comment);
}

/**
 * Build the English-only report preview message that gets stored on a report action.
 *
 * Report action text is English only. This mirrors {@link getReportPreviewMessage} but hardcodes the
 * English strings (the same approach as {@link buildOptimisticTransactionAction}) instead of routing through
 * `translate`/`translateLocal`. That keeps the stored text in English regardless of the viewer's locale and
 * avoids depending on the async-loaded locale bundles. For a localized preview shown in the UI, call
 * {@link getReportPreviewMessage} with the caller's `translate`.
 *
 * This only covers report preview actions. The wording for IOU actions (split, track, scanning, and bank account
 * payments) lives only in {@link getReportPreviewMessage}.
 *
 * IMPORTANT: keep the English strings here in sync with the `iou.*` entries in `en.ts` and with the branching
 * in {@link getReportPreviewMessage} that applies to report preview actions.
 */
function getReportPreviewReportActionMessage(
    // TODO: Remove the `Omit` and make `policy` required once all callers pass it, issue https://github.com/Expensify/App/issues/66415
    params: Omit<
        GetReportPreviewMessageBaseParams,
        | 'policy'
        | 'iouReportAction'
        | 'originalReportAction'
        | 'shouldConsiderScanningReceiptOrPendingRoute'
        | 'isPreviewMessageForParentChatReport'
        | 'isForListPreview'
        | 'linkedTransaction'
        | 'bankAccountList'
    > & {
        policy?: OnyxInputOrEntry<Policy>;
        iouReportAction?: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
        originalReportAction?: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    },
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): string {
    const {reportOrID, iouReportAction = null, policy} = params;
    const originalReportAction = params.originalReportAction ?? iouReportAction;
    const report = typeof reportOrID === 'string' ? getReport(reportOrID, deprecatedAllReports) : reportOrID;
    const reportActionMessage = getReportActionHtml(iouReportAction);

    if (isEmptyObject(report) || !report?.reportID) {
        // If the report is empty, we display the report name to avoid showing "payer owes 0"
        return !!originalReportAction?.childReportName && originalReportAction?.childMoneyRequestCount === 0 ? originalReportAction?.childReportName : reportActionMessage;
    }

    const allReportTransactions = getReportTransactions(report.reportID);

    const containsNonReimbursable = hasNonReimbursableTransactions(allReportTransactions);
    const {totalDisplaySpend: totalAmount} = getMoneyRequestSpendBreakdown(report);

    const parentReport = getParentReport(report);
    // Like the rest of this function, the workspace and participant fallbacks below are the raw English copy: this message is stored on a
    // report action and read back by every viewer, so it must not follow the locale of whoever happened to build it. These mirror
    // `workspace.common.unavailable` and `common.hidden` in `src/languages/en.ts`, and ReportUtilsTest asserts they do not drift from them.
    const policyName = getPolicyName({report: parentReport ?? report, policy, unavailableTranslation: 'Unavailable workspace'});
    const payerName = isExpenseOrBillReport(report)
        ? policyName
        : getDisplayNameForParticipant({
              accountID: report.managerID,
              shouldUseShortForm: true,
              formatPhoneNumber: formatPhoneNumberPhoneUtils,
              hiddenTranslation: 'Hidden',
          });

    const formattedAmount = convertToDisplayStringEnLocale(totalAmount, report.currency, getCurrencyDecimals);

    const reportPolicy = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${report.policyID}`];

    if (isReportApproved({report}) && isGroupPolicyByType(policy?.type ?? reportPolicy?.type)) {
        return `${payerName ?? ''} approved ${formattedAmount}`;
    }

    // Show Paid preview message if it's settled
    if (isSettled(report.reportID)) {
        const payerDisplayName =
            report.managerID === deprecatedCurrentUserAccountID
                ? ''
                : getDisplayNameForParticipant({
                      accountID: report.managerID,
                      shouldUseShortForm: true,
                      formatPhoneNumber: formatPhoneNumberPhoneUtils,
                      hiddenTranslation: 'Hidden',
                  });
        const payerPrefix = payerDisplayName ? `${payerDisplayName} ` : '';

        // A settled report preview message can come in two formats "marked as paid" or "paid with wallet"
        if (!!reportActionMessage.match(/ (with Expensify|using Expensify)$/) || report.isWaitingOnBankAccount) {
            return `${payerPrefix}paid with wallet`;
        }
        return `${payerPrefix}marked as paid`;
    }

    if (report.isWaitingOnBankAccount) {
        const submitterDisplayName =
            getDisplayNameForParticipant({
                accountID: report.ownerAccountID,
                shouldUseShortForm: true,
                formatPhoneNumber: formatPhoneNumberPhoneUtils,
                hiddenTranslation: 'Hidden',
            }) ?? '';
        return `started payment, but is waiting for ${submitterDisplayName} to add a personal bank account.`;
    }

    if (containsNonReimbursable) {
        const ownerName = getDisplayNameForParticipant({accountID: report.ownerAccountID, formatPhoneNumber: formatPhoneNumberPhoneUtils, hiddenTranslation: 'Hidden'}) ?? '';
        return `${ownerName} spent ${formattedAmount}`;
    }
    return `${payerName ?? ''} owes ${formattedAmount}`;
}

/**
 * Given the updates user made to the expense, compose the originalMessage
 * object of the modified expense action.
 *
 * At the moment, we only allow changing one transaction field at a time.
 */
function getModifiedExpenseOriginalMessage(
    oldTransaction: OnyxInputOrEntry<Transaction>,
    transactionChanges: TransactionChanges,
    isFromExpenseReport: boolean,
    policy: OnyxInputOrEntry<Policy>,
    updatedTransaction?: OnyxInputOrEntry<Transaction>,
    allowNegative = false,
): OriginalMessageModifiedExpense {
    const originalMessage: OriginalMessageModifiedExpense = {};
    // Remark: Comment field is the only one which has new/old prefixes for the keys (newComment/ oldComment),
    // all others have old/- pattern such as oldCreated/created
    if ('comment' in transactionChanges) {
        originalMessage.oldComment = getDescription(oldTransaction);
        originalMessage.newComment = transactionChanges?.comment;
    }
    if ('created' in transactionChanges) {
        originalMessage.oldCreated = getFormattedCreated(oldTransaction);
        originalMessage.created = transactionChanges?.created;
    }
    if ('merchant' in transactionChanges) {
        originalMessage.oldMerchant = getMerchant(oldTransaction);
        originalMessage.merchant = transactionChanges?.merchant;
    }
    if ('attendees' in transactionChanges) {
        // Only `modifiedAttendees` counts as a previous edit, so we deliberately ignore `comment.attendees` (the default
        // attendee the app adds when the expense is created). Otherwise the optimistic message would read
        // "changed the attendees from <self> to X" while the server returns "set the attendees to X", causing a flicker.
        // Note: this must stay an empty array rather than being omitted, because ModifiedExpenseMessage checks
        // `'oldAttendees' in originalMessage` to decide whether to build the attendees fragment at all.
        originalMessage.oldAttendees = normalizeAttendees(convertAttendeesToArray(oldTransaction?.modifiedAttendees));
        originalMessage.newAttendees = transactionChanges?.attendees;
    }

    // The amount is always a combination of the currency and the number value so when one changes we need to store both
    // to match how we handle the modified expense action in oldDot
    const didAmountOrCurrencyChange = 'amount' in transactionChanges || 'currency' in transactionChanges;
    if (didAmountOrCurrencyChange) {
        // A failed scan's zero amount is only a placeholder, not a real previous value. When the user enters the
        // first amount, omit oldAmount/oldCurrency to match the backend and render "set the amount to X" for both
        // zero and nonzero values. Once an amount has been confirmed, isFailedScanAmountPlaceholder() returns false,
        // so later edits continue to render "changed the amount to X (previously Y)".
        const isSettingFailedScanAmount = isFailedScanAmountPlaceholder(oldTransaction ?? undefined) && 'amount' in transactionChanges;

        // When the receipt is still being scanned and has no amount yet, omit oldAmount so that
        // buildMessageFragmentForValue() treats this as a first-time "set" (generating "set the amount to X")
        // rather than an "update" (generating "changed the amount from $0 to X").
        if (!(isReceiptBeingScanned(oldTransaction) && !getTransactionDetails(oldTransaction)?.amount) && !isSettingFailedScanAmount) {
            originalMessage.oldAmount = getTransactionAmount(oldTransaction, isFromExpenseReport, false, allowNegative);
        }
        originalMessage.amount = transactionChanges?.amount ?? transactionChanges.oldAmount;
        if (!isSettingFailedScanAmount) {
            originalMessage.oldCurrency = getCurrency(oldTransaction);
        }
        originalMessage.currency = transactionChanges?.currency ?? transactionChanges.oldCurrency;
    }

    if ('category' in transactionChanges) {
        originalMessage.oldCategory = getCategory(oldTransaction);
        originalMessage.category = transactionChanges?.category;
    }

    if ('tag' in transactionChanges) {
        originalMessage.oldTag = getTag(oldTransaction);
        originalMessage.tag = transactionChanges?.tag;
    }

    // We only want to display a tax rate update system message when tax rate is updated by user.
    // Tax rate can change as a result of currency update. In such cases, we want to skip displaying a system message, as discussed.
    const didTaxCodeChange = 'taxCode' in transactionChanges;
    if (didTaxCodeChange && !didAmountOrCurrencyChange) {
        // A moved expense can retain a rate that is missing or different in the destination policy.
        const oldTaxRate = oldTransaction?.taxValue ?? policy?.taxRates?.taxes[resolveCurrentTaxCode(policy, getTaxCode(oldTransaction))]?.value ?? '';
        const taxRate = transactionChanges.taxCode ? (transactionChanges.taxValue ?? policy?.taxRates?.taxes[resolveCurrentTaxCode(policy, transactionChanges.taxCode)]?.value ?? '') : '';
        // Empty strings must survive the Onyx merge to recognize setting or removing a rate, but two unknown rates cannot form a meaningful message.
        if (oldTaxRate || taxRate) {
            originalMessage.oldTaxRate = oldTaxRate;
            originalMessage.taxRate = taxRate;
        }
    }

    // We only want to display a tax amount update system message when tax amount is updated by user.
    // Tax amount can change as a result of amount, currency or tax rate update. In such cases, we want to skip displaying a system message, as discussed.
    if ('taxAmount' in transactionChanges && !(didAmountOrCurrencyChange || didTaxCodeChange)) {
        originalMessage.oldTaxAmount = getTaxAmount(oldTransaction, isFromExpenseReport);
        originalMessage.taxAmount = transactionChanges?.taxAmount;
        originalMessage.currency = getCurrency(oldTransaction);
    }

    if ('reimbursable' in transactionChanges) {
        const oldReimbursable = getReimbursable(oldTransaction);
        originalMessage.oldReimbursable = oldReimbursable ? 'reimbursable' : 'non-reimbursable';
        originalMessage.reimbursable = transactionChanges?.reimbursable ? 'reimbursable' : 'non-reimbursable';
    }

    if ('vendor' in transactionChanges) {
        originalMessage.oldVendor = oldTransaction?.comment?.vendor ?? null;
        originalMessage.vendor = transactionChanges?.vendor ?? null;
    }

    if ('billable' in transactionChanges) {
        const oldBillable = getBillable(oldTransaction);
        originalMessage.oldBillable = oldBillable ? 'billable' : 'non-billable';
        originalMessage.billable = transactionChanges?.billable ? 'billable' : 'non-billable';
    }

    if (
        ('customUnitRateID' in transactionChanges && updatedTransaction?.comment?.customUnit?.customUnitRateID) ||
        (('distance' in transactionChanges || 'selectedRouteKey' in transactionChanges) && updatedTransaction?.comment?.customUnit?.quantity)
    ) {
        originalMessage.oldAmount = getTransactionAmount(oldTransaction, isFromExpenseReport, false, true);
        originalMessage.oldCurrency = getCurrency(oldTransaction);
        originalMessage.oldMerchant = getMerchant(oldTransaction);

        // For the originalMessage, we should use the non-negative amount, similar to what getAmount does for oldAmount
        originalMessage.amount = Math.abs(Number(updatedTransaction?.modifiedAmount ?? 0));
        // `modifiedCurrency` is only written when the currency actually changes (e.g. a route switch on a non-USD
        // expense leaves it unset), so read through to the transaction currency instead of defaulting to USD.
        originalMessage.currency = getCurrency(updatedTransaction);
        originalMessage.merchant = updatedTransaction?.modifiedMerchant;
    }

    return originalMessage;
}

/**
 * Get the payee name given a report.
 */
function getPayeeName(
    report: OnyxEntry<Report>,
    translate: LocalizedTranslate,
    currentUserAccountID: number | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): string | undefined {
    if (isEmptyObject(report)) {
        return undefined;
    }

    const participantsWithoutCurrentUser = Object.keys(report?.participants ?? {})
        .map(Number)
        .filter((accountID) => accountID !== currentUserAccountID);

    if (participantsWithoutCurrentUser.length === 0) {
        return undefined;
    }
    return getDisplayNameForParticipant({
        accountID: participantsWithoutCurrentUser.at(0),
        shouldUseShortForm: true,
        formatPhoneNumber,
        hiddenTranslation: translate('common.hidden'),
    });
}

// TODO: currentUserEmail will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getReportSubtitlePrefix(report: OnyxEntry<Report>, currentUserEmail?: string): string {
    if ((!isChatRoom(report) && !isPolicyExpenseChat(report)) || isThread(report)) {
        return '';
    }

    const currentUserLogin = currentUserEmail ?? deprecatedCurrentUserEmail;
    let policyCount = 0;
    for (const policy of policiesArray) {
        // Archived policies count here because their rooms remain visible in the LHN and still need the workspace-name prefix to disambiguate them.
        if (!shouldShowPolicy(policy, false, currentUserLogin, true)) {
            continue;
        }

        policyCount++;
        if (policyCount >= 2) {
            break;
        }
    }
    if (policyCount < 2) {
        return '';
    }

    const policyName = getPolicyName({report, returnEmptyIfNotFound: true});
    if (!policyName) {
        return '';
    }
    return `${policyName} ${CONST.DOT_SEPARATOR} `;
}

type ChatRoomSubtitleApproverLookup = {
    personalDetailsByLogin: PersonalDetailsByLogin;
    rules: OnyxCollection<Rule>;
};

/**
 * Get either the policyName or domainName the chat is tied to
 */
function getChatRoomSubtitle(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    conciergeReportID: string | undefined,
    translate: LocalizedTranslate,
    approverLookup: ChatRoomSubtitleApproverLookup | undefined,
    isReportArchived = false,
): string | undefined {
    if (isChatThread(report)) {
        return '';
    }
    if (isSelfDM(report)) {
        return translate('reportActionsView.yourSpace');
    }
    if (isInvoiceRoom(report)) {
        return translate('workspace.common.invoices');
    }
    if (isConciergeChatReport(report, conciergeReportID)) {
        return translate('reportActionsView.conciergeSupport');
    }
    if (!isDefaultRoom(report) && !isUserCreatedPolicyRoom(report) && !isPolicyExpenseChat(report)) {
        return '';
    }
    if (getChatType(report) === CONST.REPORT.CHAT_TYPE.DOMAIN_ALL) {
        // The domainAll rooms are just #domainName, so we ignore the prefix '#' to get the domainName
        return report?.reportName?.substring(1) ?? '';
    }
    if ((isPolicyExpenseChat(report) && !!report?.isOwnPolicyExpenseChat) || isExpenseReport(report)) {
        const submitToLogin = approverLookup ? getSubmitToEmail(policy, report, getLoginByAccountID(report?.ownerAccountID, getAllPersonalDetails()), approverLookup.rules) : undefined;
        const submitToDetails = submitToLogin ? approverLookup?.personalDetailsByLogin[submitToLogin] : undefined;
        const submitToName = submitToDetails?.displayName ?? submitToDetails?.login;
        if (!submitToName) {
            return getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
        }
        return `${getReportSubtitlePrefix(report)}${translate('iou.submitsTo', submitToName)}`;
    }

    if (isReportArchived) {
        return report?.oldPolicyName ?? '';
    }
    return getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')});
}

/**
 * Get pending members for reports
 */
function getPendingChatMembers(accountIDs: number[], previousPendingChatMembers: PendingChatMember[], pendingAction: PendingAction): PendingChatMember[] {
    const pendingChatMembers = accountIDs.filter((accountID) => accountID != null).map((accountID) => ({accountID: accountID.toString(), pendingAction}));
    return [...previousPendingChatMembers, ...pendingChatMembers];
}

/**
 * Returns the account IDs that have a pending DELETE action.
 * Preserves the original inline behavior (an account is included if any entry marks it DELETE).
 * The result is not deduplicated, callers that need unique IDs should handle it (getGroupChatName already builds a Set).
 */
function getPendingDeleteMemberAccountIDs(pendingChatMembers: PendingChatMember[] | undefined): string[] {
    if (!pendingChatMembers?.length) {
        return [];
    }

    return pendingChatMembers.filter((member) => member.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE).map((member) => member.accountID);
}

type GetParentNavigationSubtitleParams = {
    report: OnyxEntry<Report>;

    /** The policy the subtitle names as the workspace. On an invoice this is the sender's workspace, as opposed to `invoiceReceiverPolicy`. */
    policy: OnyxEntry<Policy>;

    /**
     * The policy of the business receiving the invoice, i.e. the policy whose ID `getInvoiceReceiverPolicyID` reads
     * off the parent report. Only used for invoice reports and invoice rooms.
     */
    invoiceReceiverPolicy: OnyxEntry<Policy>;

    translate: LocalizedTranslate;

    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];

    /** The parent report's resolved name, which takes precedence over the `reportName` stored on the parent report. */
    parentReportName: string | undefined;

    isParentReportArchived?: boolean;

    currentUserAccountID: number | undefined;
};

/**
 * Gets the parent navigation subtitle for the report
 */
function getParentNavigationSubtitle({
    report,
    policy,
    invoiceReceiverPolicy,
    translate,
    formatPhoneNumber,
    parentReportName,
    isParentReportArchived = false,
    currentUserAccountID,
}: GetParentNavigationSubtitleParams): ParentNavigationSummaryParams {
    // Bills have no parent chat, so their subtitle contains only the policy name.
    if (isBillReport(report)) {
        return {workspaceName: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')})};
    }

    const parentReport = getParentReport(report);

    if (isEmptyObject(parentReport)) {
        const ownerAccountID = report?.ownerAccountID;
        const personalDetails = getPersonalDetail(ownerAccountID);
        const login = personalDetails ? personalDetails.login : null;

        const reportOwnerDisplayName =
            getDisplayNameForParticipant({
                accountID: ownerAccountID,
                shouldRemoveDomain: true,
                formatPhoneNumber,
                hiddenTranslation: translate('common.hidden'),
            }) || login;

        if (isExpenseReport(report)) {
            return {
                reportName: translate('workspace.common.policyExpenseChatName', reportOwnerDisplayName ?? ''),
                workspaceName: getPolicyName({report, policy, unavailableTranslation: translate('workspace.common.unavailable')}),
            };
        }
        if (isIOUReport(report)) {
            return {reportName: reportOwnerDisplayName ?? ''};
        }
        return {};
    }

    const parentReportAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
    if (parentReportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD) {
        return {
            reportName: getMessageOfOldDotReportAction(translate, parentReportAction, false),
        };
    }

    if (isInvoiceReport(report) || isInvoiceRoom(parentReport)) {
        const senderWorkspaceName = getPolicyName({report: parentReport, policy, unavailableTranslation: translate('workspace.common.unavailable')});
        const isCurrentUserReceiver = isCurrentUserInvoiceReceiver(parentReport, currentUserAccountID);
        const invoiceReceiverPersonalDetail = getInvoiceReceiverPersonalDetail(parentReport, getAllPersonalDetails());
        const invoicePayerName = getInvoicePayerName(parentReport, translate, formatPhoneNumber, invoiceReceiverPersonalDetail, invoiceReceiverPolicy);

        let reportName = senderWorkspaceName;
        if (!isCurrentUserReceiver && invoicePayerName) {
            reportName = `${senderWorkspaceName} & ${invoicePayerName}`;
        }

        if (isArchivedNonExpenseReport(parentReport, isParentReportArchived)) {
            reportName += ` (${translate('common.archived')})`;
        }

        return {
            reportName,
        };
    }

    return {
        reportName: parentReportName ?? parentReport.reportName ?? '',
        workspaceName: getPolicyName({report: parentReport, policy, returnEmptyIfNotFound: true}),
    };
}

/**
 * The base path to build a dynamic route on for a report. The Side Panel's route is not in the navigation state, so it has to be anchored to the report.
 */
function getSidePanelBasePath(reportID: string | undefined, isInSidePanel: boolean) {
    return isInSidePanel && reportID ? ROUTES.REPORT_WITH_ID.getRoute(reportID) : undefined;
}

/**
 * Navigate to the details page of a given report
 *
 * Side Panel reports use a synthetic route that is not part of the navigation state, so navigation must be anchored to the report.
 * Otherwise, the active route is preserved to keep the details page within its originating context.
 *
 * @param isInSidePanel - Whether the report is rendered inside the Side Panel
 */
function navigateToDetailsPage(report: OnyxEntry<Report>, isInSidePanel = false) {
    const isSelfDMReport = isSelfDM(report);
    const isOneOnOneChatReport = isOneOnOneChat(report);
    const participantAccountID = getParticipantsAccountIDsForDisplay(report, undefined);

    const basePath = getSidePanelBasePath(report?.reportID, isInSidePanel);

    if (isSelfDMReport || isOneOnOneChatReport) {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(participantAccountID.at(0)), basePath));
        return;
    }

    if (report?.reportID) {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, basePath));
    }
}

/**
 * Go back to the details page of a given report
 */
function goBackToDetailsPage(report: OnyxEntry<Report>, backTo?: Route, shouldGoBackToDetailsPage = false) {
    const isOneOnOneChatReport = isOneOnOneChat(report);
    const participantAccountID = getParticipantsAccountIDsForDisplay(report, undefined);

    if (isOneOnOneChatReport) {
        Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(participantAccountID.at(0))));
        return;
    }

    if (report?.reportID) {
        if (shouldGoBackToDetailsPage) {
            Navigation.goBack(backTo ?? createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, ROUTES.REPORT_WITH_ID.getRoute(report.reportID)));
        } else {
            const reportDetailsPath = createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, ROUTES.REPORT_WITH_ID.getRoute(report.reportID));
            Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.REPORT_SETTINGS.path, reportDetailsPath));
        }
    } else {
        Log.warn('Missing reportID during navigation back to the details page');
    }
}

function navigateBackOnDeleteTransaction(backRoute: Route | undefined) {
    if (!backRoute) {
        return;
    }

    const rootState = navigationRef.current?.getRootState();
    const lastFullScreenRoute = rootState?.routes.findLast((route) => isFullScreenName(route.name));
    if (lastFullScreenRoute?.name === NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR) {
        Navigation.dismissToSuperWideRHP();
        return;
    }
    Navigation.dismissToSuperWideRHP();
    Navigation.isNavigationReady().then(() => {
        Navigation.goBack(backRoute);
    });
}

/**
 * Go back to the previous page from the edit private page of a given report
 */
function goBackFromPrivateNotes(report: OnyxEntry<Report>, accountID?: number) {
    if (isEmpty(report) || !accountID) {
        return;
    }
    const currentUserPrivateNote = report.privateNotes?.[accountID]?.note ?? '';
    if (isEmpty(currentUserPrivateNote)) {
        const participantAccountIDs = getParticipantsAccountIDsForDisplay(report, undefined);

        if (isOneOnOneChat(report)) {
            Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(participantAccountIDs.at(0))));
            return;
        }

        if (report?.reportID) {
            Navigation.goBack(createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path, ROUTES.REPORT_WITH_ID.getRoute(report.reportID)));
            return;
        }
    }
    Navigation.goBack();
}

function navigateOnDeleteExpense(backToRoute: Route, afterTransition?: () => void) {
    if (isSearchTopmostFullScreenRoute()) {
        Navigation.dismissModal({afterTransition});
        return;
    }

    const rootState = navigationRef.getRootState();
    const focusedRoute = findFocusedRoute(rootState);
    if (focusedRoute?.params && 'backTo' in focusedRoute.params) {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- backTo is a route path stored on the focused route; nothing checks a string against Route at runtime
        Navigation.goBack(focusedRoute.params.backTo as Route, {afterTransition});
        return;
    }

    Navigation.goBack(backToRoute, {afterTransition});
}

/**
 * Generate a random reportID up to 53 bits aka 9,007,199,254,740,991 (Number.MAX_SAFE_INTEGER).
 * There were approximately 98,000,000 reports with sequential IDs generated before we started using this approach, those make up roughly one billionth of the space for these numbers,
 * so we live with the 1 in a billion chance of a collision with an older ID until we can switch to 64-bit IDs.
 *
 * In a test of 500M reports (28 years of reports at our current max rate) we got 20-40 collisions meaning that
 * this is more than random enough for our needs.
 */
function generateReportID(): string {
    return (Math.floor(Math.random() * 2 ** 21) * 2 ** 32 + Math.floor(Math.random() * 2 ** 32)).toString();
}

function hasReportNameError(report: OnyxEntry<Report>): boolean {
    return !isEmptyObject(report?.errorFields?.reportName);
}

/**
 * For comments shorter than or equal to 10k chars, convert the comment from MD into HTML because that's how it is stored in the database
 * For longer comments, skip parsing, but still escape the text, and display plaintext for performance reasons. It takes over 40s to parse a 100k long string!!
 */
// TODO: currentUserEmailParam will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getParsedComment(
    text: string,
    parsingDetails?: ParsingDetails,
    mediaAttributes?: Record<string, string>,
    disabledRules?: string[],
    isGroupPolicyReportParam?: boolean,
    currentUserEmailParam?: string,
): string {
    let isGroupPolicyReport = false;
    const currentReport = getReportOrDraftReport({reportID: parsingDetails?.reportID});
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(parsingDetails?.policyID ?? currentReport?.policyID);
    if (parsingDetails?.reportID) {
        if (isGroupPolicyReportParam !== undefined) {
            isGroupPolicyReport = isGroupPolicyReportParam;
        } else {
            isGroupPolicyReport = isGroupPolicyByType(policy?.type);
        }
    }

    if (parsingDetails?.policyID) {
        if (policy?.type) {
            isGroupPolicyReport = isGroupPolicyPolicyUtils(policy);
        }
    }

    const rules = disabledRules ?? [];

    if (text.length > CONST.MAX_MARKUP_LENGTH) {
        return lodashEscape(text);
    }

    let userEmailDomain = deprecatedCurrentUserPrivateDomain;
    if (currentUserEmailParam !== undefined) {
        userEmailDomain = isEmailPublicDomain(currentUserEmailParam) ? '' : Str.extractEmailDomain(currentUserEmailParam);
    }

    return getParsedMessageWithShortMentions({
        text,
        availableMentionLogins: getAllPersonalDetailLogins(),
        userEmailDomain,
        parserOptions: {
            disabledRules: isGroupPolicyReport ? [...rules] : ['reportMentions', ...rules],
            extras: {mediaAttributeCache: mediaAttributes},
        },
    });
}

function getUploadingAttachmentHtml(file?: FileObject, attachmentID?: string): string {
    if (!file || typeof file.uri !== 'string') {
        return '';
    }

    const dataAttributes = [
        `${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="${file.uri}"`,
        `${CONST.ATTACHMENT_SOURCE_ATTRIBUTE}="${file.uri}"`,
        `${CONST.ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE}="${file.name}"`,
        attachmentID && `${CONST.ATTACHMENT_ID_ATTRIBUTE}="${attachmentID}"`,
        'width' in file && `${CONST.ATTACHMENT_THUMBNAIL_WIDTH_ATTRIBUTE}="${file.width}"`,
        'height' in file && `${CONST.ATTACHMENT_THUMBNAIL_HEIGHT_ATTRIBUTE}="${file.height}"`,
    ]
        .filter((x) => !!x)
        .join(' ');

    // file.type is a known mime type like image/png, image/jpeg, video/mp4 etc.
    if (file.type?.startsWith('image')) {
        return `<img src="${file.uri}" alt="${file.name}" ${dataAttributes} />`;
    }
    if (file.type?.startsWith('video')) {
        return `<video src="${file.uri}" ${dataAttributes}>${file.name}</video>`;
    }

    // For all other types, we present a generic download link
    return `<a href="${file.uri}" ${dataAttributes}>${file.name}</a>`;
}

// ExpensiMark allows one level of brackets inside a link label, so a file named `report [Q1].csv` is one of these.
const MARKDOWN_LABEL_PATTERN = '[^\\[\\]\\r\\n]*(?:\\[[^\\[\\]\\r\\n]*\\][^\\[\\]\\r\\n]*)*';

/** Swaps each local attachment URI in a draft for its synced attachment, or drops them while the upload is pending. */
function replaceLocalAttachmentReferences(
    draftMarkdown: string,
    currentCommentHtml: string | undefined,
    reportActionID: string,
    attachmentIDByLocalSource: Partial<Record<string, string>> = {},
): string {
    const localAttachmentReferenceRegex = new RegExp(`\\n*(?:!?\\[${MARKDOWN_LABEL_PATTERN}\\]\\((?:blob:|file:|content:)[^)]*\\)|!\\((?:blob:|file:|content:)[^)]*\\))`, 'g');
    const draftLabelRegex = new RegExp(`^\\n*!?\\[(${MARKDOWN_LABEL_PATTERN})\\]`);
    const localReferences = draftMarkdown.match(localAttachmentReferenceRegex) ?? [];
    if (localReferences.length === 0) {
        return draftMarkdown;
    }

    const isStillUploading = !currentCommentHtml || currentCommentHtml.includes(CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE);
    if (isStillUploading) {
        return draftMarkdown.replaceAll(localAttachmentReferenceRegex, '').trim();
    }

    const attachmentTags = currentCommentHtml.match(/<img\b[^>]*>|<video\b[^>]*>[\s\S]*?<\/video>|<a\b[^>]*data-expensify-source="[^"]*"[^>]*>[\s\S]*?<\/a>/gi) ?? [];
    const syncedAttachmentTags = attachmentTags.filter((tag) => {
        const source = tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE)?.at(2) ?? '';
        return source.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE_ID)?.at(1) === reportActionID;
    });
    if (syncedAttachmentTags.length === 0) {
        return draftMarkdown;
    }

    const fileNameAttributeRegex = new RegExp(`${CONST.ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE}="([^"]*)"`);
    const getSyncedFileName = (tag: string) => tag.match(fileNameAttributeRegex)?.at(1) ?? tag.match(/\balt="([^"]*)"/)?.at(1) ?? tag.match(/>([^<]*)<\/(?:a|video)>$/)?.at(1);

    // Matching by position is only safe when the draft kept every attachment.
    const canMatchByPosition = localReferences.length === syncedAttachmentTags.length;
    let localReferenceIndex = 0;
    const matchedTags = new Set<string>();
    const findUnmatchedTag = (isMatch: (tag: string) => boolean) => syncedAttachmentTags.find((tag) => !matchedTags.has(tag) && isMatch(tag));
    return draftMarkdown.replaceAll(localAttachmentReferenceRegex, (match) => {
        const localSource = match.match(/\(([^)]*)\)$/)?.at(1) ?? '';
        const attachmentID = attachmentIDByLocalSource[localSource];
        const draftLabel = match.match(draftLabelRegex)?.at(1);
        const localFileName = draftLabel ?? localSource.split('/').pop();
        const positionTag = canMatchByPosition ? syncedAttachmentTags.at(localReferenceIndex) : undefined;
        const syncedAttachmentTag =
            (attachmentID ? findUnmatchedTag((tag) => tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.at(2) === attachmentID) : undefined) ??
            (positionTag && !matchedTags.has(positionTag) ? positionTag : undefined) ??
            (localFileName ? findUnmatchedTag((tag) => getSyncedFileName(tag) === localFileName) : undefined);
        localReferenceIndex++;
        if (!syncedAttachmentTag) {
            return '';
        }
        matchedTags.add(syncedAttachmentTag);

        // The synced tag carries the name the file was uploaded under, so a rename made during the upload loses to it.
        const syncedAttachmentMarkdown = Parser.htmlToMarkdown(syncedAttachmentTag);
        const labelledAttachmentMarkdown = draftLabel
            ? syncedAttachmentMarkdown.replace(/^(!?)\[[^\]]*\]/, (_reference, imagePrefix: string) => `${imagePrefix}[${draftLabel}]`)
            : syncedAttachmentMarkdown;
        return `${match.match(/^\n*/)?.at(0) ?? ''}${labelledAttachmentMarkdown}`;
    });
}

/** Empty parts are dropped so deleting all the text does not leave a separator above the attachment. */
function buildEditedCommentWithAttachment(commentHtml: string, uploadingAttachmentHtml: string | undefined): string {
    if (!uploadingAttachmentHtml) {
        return commentHtml;
    }
    return [commentHtml, uploadingAttachmentHtml].filter(Boolean).join('<br /><br />');
}

function getUploadingAttachmentTags(currentCommentHtml: string | undefined): string[] {
    if (!currentCommentHtml?.includes(CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE)) {
        return [];
    }
    const attachmentTagRegex = new RegExp(
        `<img\\b[^>]*${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="[^"]*"[^>]*>` +
            `|<video\\b[^>]*${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="[^"]*"[^>]*>[\\s\\S]*?</video>` +
            `|<a\\b[^>]*${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="[^"]*"[^>]*>[\\s\\S]*?</a>`,
        'gi',
    );
    return currentCommentHtml.match(attachmentTagRegex) ?? [];
}

/** The still-uploading attachment tags, re-appended to an edit's optimistic message so they stay on screen. */
function getUploadingAttachmentHtmlFromComment(
    currentCommentHtml: string | undefined,
    removedAttachmentIDs: string[] = [],
    labelByAttachmentID: Partial<Record<string, string>> = {},
): string | undefined {
    const keptTags = getUploadingAttachmentTags(currentCommentHtml)
        .map((tag) => ({tag, attachmentID: tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.at(2) ?? ''}))
        .filter(({attachmentID}) => !removedAttachmentIDs.includes(attachmentID))
        .map(({tag, attachmentID}) => applyLabelToUploadingAttachmentHtml(tag, labelByAttachmentID[attachmentID]));
    return keptTags.length > 0 ? keptTags.join('<br />') : undefined;
}

/**
 * The attachment IDs of still-uploading attachments a draft dropped. Compared against the local URI, not the parsed HTML,
 * because a kept reference stays plain markdown and never parses back into an attachment tag.
 */
function getUploadingAttachmentIDsRemovedFromDraft(draftMarkdown: string, currentCommentHtml: string | undefined): string[] {
    const optimisticSourceRegex = new RegExp(`${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="([^"]+)"`);
    return getUploadingAttachmentTags(currentCommentHtml)
        .filter((tag) => !draftMarkdown.includes(tag.match(optimisticSourceRegex)?.at(1) ?? ''))
        .map((tag) => tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.at(2) ?? '')
        .filter((attachmentID) => !!attachmentID);
}

/**
 * The label a draft gives the still-uploading attachment, taken from the markdown reference the editor shows
 * (`[label](blob:…)`). An image written without a label parses as `!(blob:…)`, which yields nothing to carry over.
 */
function getUploadingAttachmentLabelFromDraft(draftMarkdown: string, localSource: string): string | undefined {
    const labelledReferenceRegex = new RegExp(`!?\\[(${MARKDOWN_LABEL_PATTERN})\\]\\(${Str.escapeForRegExp(localSource)}\\)`);
    return draftMarkdown.match(labelledReferenceRegex)?.at(1) ?? undefined;
}

/**
 * Applies the draft's label to the still-uploading attachment tag. `AnchorRenderer` shows the anchor's own text,
 * so renaming the file in the editor is only kept if that text is carried over rather than the original filename.
 */
function applyLabelToUploadingAttachmentHtml(uploadingAttachmentHtml: string, label: string | undefined): string {
    if (!label) {
        return uploadingAttachmentHtml;
    }

    // The label is whatever the user typed in the editor, so it is encoded before it goes anywhere near the markup,
    // and applied through a callback because a string replacement would expand `$&` and friends into the match.
    const encodedLabel = Str.htmlEncode(label);

    // `data-name` moves with the label so that the next edit compares against the name the comment currently shows,
    // otherwise renaming back to the original name reads as "unchanged" and the queued file keeps the interim one.
    const renamedHtml = uploadingAttachmentHtml.replace(
        new RegExp(`${CONST.ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE}="[^"]*"`, 'i'),
        () => `${CONST.ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE}="${encodedLabel}"`,
    );
    if (renamedHtml.startsWith('<img')) {
        return renamedHtml.replace(/alt="[^"]*"/i, () => `alt="${encodedLabel}"`);
    }
    return renamedHtml.replace(/>[\s\S]*?<\/(a|video)>$/i, (_match, tagName: string) => `>${encodedLabel}</${tagName}>`);
}

const uploadingAttachmentSourceRegex = new RegExp(`${CONST.ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE}="([^"]+)"`);

function getUploadingAttachmentSource(currentCommentHtml: string | undefined): string | undefined {
    return currentCommentHtml?.match(uploadingAttachmentSourceRegex)?.at(1);
}

/**
 * The new labels a draft gives still-uploading attachments, keyed by attachment ID. The server names the stored attachment
 * after the uploaded file, so a rename has to travel with the queued file as well as the optimistic markup.
 */
function getUploadingAttachmentLabelsRenamedInDraft(draftMarkdown: string, currentCommentHtml: string | undefined): Record<string, string> {
    const currentLabelRegex = new RegExp(`${CONST.ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE}="([^"]*)"`, 'i');
    const labelByAttachmentID: Record<string, string> = {};
    for (const tag of getUploadingAttachmentTags(currentCommentHtml)) {
        const attachmentID = tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.at(2);
        const localSource = getUploadingAttachmentSource(tag);
        const draftLabel = localSource ? getUploadingAttachmentLabelFromDraft(draftMarkdown, localSource) : undefined;

        // `data-name` carries the encoded label the comment shows now, while the draft carries what the user typed.
        if (attachmentID && draftLabel && draftLabel !== Str.htmlDecode(tag.match(currentLabelRegex)?.at(1) ?? '')) {
            labelByAttachmentID[attachmentID] = draftLabel;
        }
    }
    return labelByAttachmentID;
}

function hasAttachmentAnchorAttributes(html: string): boolean {
    return html.includes(CONST.ATTACHMENT_SOURCE_ATTRIBUTE) || html.includes(CONST.ATTACHMENT_ID_ATTRIBUTE);
}

/**
 * The parser caches these attributes for images and videos but not for anchors, so an edited file attachment comes
 * back as an ordinary link. The server keeps only the attachment ID, which is all a second edit has left to match on.
 */
function restoreAttachmentAnchorAttributes(newCommentHtml: string, originalCommentHtml: string | undefined): string {
    if (!originalCommentHtml || !hasAttachmentAnchorAttributes(originalCommentHtml) || !newCommentHtml.includes('<a ')) {
        return newCommentHtml;
    }

    const anchorTagRegex = /<a\s([^>]*)>/gi;
    const attachmentAttributesByHref = new Map<string, string>();
    for (const [, attributes] of originalCommentHtml.matchAll(anchorTagRegex)) {
        if (!isAttachmentAnchorTag(attributes)) {
            continue;
        }
        const href = getAnchorHref(attributes);
        const attachmentAttributes = attributes.match(/data-[\w-]+="[^"]*"/gi)?.join(' ');
        if (href && attachmentAttributes) {
            attachmentAttributesByHref.set(href, attachmentAttributes);
        }
    }
    if (attachmentAttributesByHref.size === 0) {
        return newCommentHtml;
    }

    return newCommentHtml.replaceAll(anchorTagRegex, (match: string, attributes: string) => {
        if (hasAttachmentAnchorAttributes(attributes)) {
            return match;
        }
        const href = getAnchorHref(attributes);
        const attachmentAttributes = href ? attachmentAttributesByHref.get(href) : undefined;
        return attachmentAttributes ? `<a ${attributes} ${attachmentAttributes}>` : match;
    });
}

const MARKDOWN_LINK_REGEX = new RegExp(`(!?)\\[(${MARKDOWN_LABEL_PATTERN})\\]\\(([^)]*)\\)`, 'g');

/**
 * A file name such as `my_report_v2.csv` reads as markdown emphasis when the edit is parsed, which leaves the anchor
 * with `<em>` children and no plain label to show. The draft still holds the literal label, so it is put back.
 */
function restoreAttachmentAnchorLabels(newCommentHtml: string, draftMarkdown: string, reportActionID: string | undefined): string {
    if (!newCommentHtml.includes('<a ')) {
        return newCommentHtml;
    }
    const labelsBySourceID = new Map<string, string[]>();
    for (const [, imagePrefix, label, url] of draftMarkdown.matchAll(MARKDOWN_LINK_REGEX)) {
        const sourceID = url.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE_ID)?.at(1);
        if (imagePrefix || !sourceID || !label) {
            continue;
        }
        labelsBySourceID.set(sourceID, [...(labelsBySourceID.get(sourceID) ?? []), label]);
    }
    if (labelsBySourceID.size === 0) {
        return newCommentHtml;
    }
    return newCommentHtml.replaceAll(/(<a\s[^>]*>)([\s\S]*?)(<\/a>)/gi, (match: string, openTag: string, inner: string, closeTag: string) => {
        const href = getAnchorHref(openTag);
        const sourceID = href?.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE_ID)?.at(1);
        const label = sourceID ? labelsBySourceID.get(sourceID)?.shift() : undefined;

        // Only a file card draws its name from the anchor's own text, so only there does markdown in the label have
        // to be read literally. A link to another message's attachment stays a link, and `[*Download*](url)` means bold.
        const rendersAsFileCard = isAttachmentAnchorTag(openTag) || isOwnAttachmentURL(href ?? '', reportActionID);
        const hasOnlyEmphasisMarkup = /<[a-z]/i.test(inner) && /^(?:[^<]|<\/?(?:em|strong)>)*$/i.test(inner);
        return label && rendersAsFileCard && hasOnlyEmphasisMarkup ? `${openTag}${Str.htmlEncode(label)}${closeTag}` : match;
    });
}

function getReportDescription(report: OnyxEntry<Report>): string {
    if (!report?.description) {
        return '';
    }
    try {
        const reportDescription = report?.description;
        const objectDescription: unknown = JSON.parse(reportDescription);
        return isRecord(objectDescription) && typeof objectDescription.html === 'string' ? objectDescription.html : reportDescription;
    } catch (error) {
        return report?.description ?? '';
    }
}

/**
 * Returns the unique reportIDs that the description shown for the report mentions by reportID.
 * The welcome message and the header show the room description in chat rooms and the workspace description in workspace chats.
 */
function getMentionedReportIDsInDescriptions(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>): string[] {
    if (isChatRoom(report)) {
        // LHN rows call this on every render, and getReportDescription throws and catches for every description that isn't JSON, so only parse descriptions that mention a room
        return hasMentionedReportIDs(report?.description) ? getMentionedReportIDs(getReportDescription(report)) : [];
    }
    if (isPolicyExpenseChat(report)) {
        return getMentionedReportIDs(policy?.description);
    }
    return [];
}

/**
 * @param reportIDToName - names for the rooms the description mentions by reportID, so they aren't shown as #Hidden
 */
function getPolicyDescriptionText(policy: OnyxEntry<Policy>, reportIDToName?: ReportIDToNameMap): string {
    if (!policy?.description) {
        return '';
    }

    return Parser.htmlToText(policy.description, {reportIDToName});
}

function buildOptimisticAddCommentReportAction({
    text,
    file,
    actorAccountID,
    createdOffset = 0,
    reportID,
    reportActionID = rand64(),
    attachmentID,
    additionalAttachments = [],
    currentUserEmail,
    currentUserAccountID,
    isHTML = false,
    delegateAccountIDParam,
    anchorCreatedToServer = false,
    lastActionCreated,
}: BuildOptimisticAddCommentReportActionParams): OptimisticReportAction {
    const commentText = isHTML ? (text ?? '') : getParsedComment(text ?? '', {reportID});
    const attachmentHtml = [
        getUploadingAttachmentHtml(file, attachmentID),
        ...additionalAttachments.map((attachment) => getUploadingAttachmentHtml(attachment.file, attachment.attachmentID)),
    ]
        .filter((html) => !!html)
        .join('<br />');

    const htmlForNewComment = `${commentText}${commentText && attachmentHtml ? '<br /><br />' : ''}${attachmentHtml}`;
    const textForNewComment = Parser.htmlToText(htmlForNewComment);

    const isAttachmentOnly = file && !text;
    const isAttachmentWithText = !!text && file !== undefined;
    const accountID = actorAccountID ?? currentUserAccountID ?? deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID;
    // Falls back to module-level delegateEmail (from Onyx.connect) for callers not yet migrated; will be removed in https://github.com/Expensify/App/issues/66425
    const effectiveDelegateAccountID = delegateAccountIDParam ?? (delegateEmail ? getPersonalDetailByEmail(delegateEmail)?.accountID : undefined);

    // Remove HTML from text when applying optimistic offline comment
    return {
        commentText,
        reportAction: {
            reportActionID,
            reportID,
            actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
            actorAccountID: accountID,
            person: [
                {
                    style: 'strong',
                    text: getPersonalDetail(accountID)?.displayName ?? currentUserEmail ?? deprecatedCurrentUserEmail,
                    type: 'TEXT',
                },
            ],
            automatic: false,
            avatar: getPersonalDetail(accountID)?.avatar,
            created: anchorCreatedToServer ? getServerAnchoredDBTime(Date.now() + createdOffset, lastActionCreated) : getDBTimeWithSkew(Date.now() + createdOffset),
            message: [
                {
                    translationKey: isAttachmentOnly ? CONST.TRANSLATION_KEYS.ATTACHMENT : '',
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    html: htmlForNewComment,
                    text: textForNewComment,
                },
            ],
            originalMessage: {
                html: htmlForNewComment,
                whisperedTo: [],
            },
            isFirstItem: false,
            isAttachmentOnly,
            isAttachmentWithText,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            shouldShow: true,
            isOptimisticAction: true,
            delegateAccountID: effectiveDelegateAccountID,
        },
    };
}

/**
 * update optimistic parent reportAction when a comment is added or remove in the child report
 * @param parentReportAction - Parent report action of the child report
 * @param lastVisibleActionCreated - Last visible action created of the child report
 * @param type - The type of action in the child report
 * @param commenterAccountID - Account the comment is attributed to in the UI. This is the copilot when acting on behalf of someone else, so the
 * thread summary avatars match the avatar rendered on the comment itself.
 */

function updateOptimisticParentReportAction(
    parentReportAction: OnyxEntry<ReportAction>,
    lastVisibleActionCreated: string,
    type: string,
    actionCount = 1,
    commenterAccountID = deprecatedCurrentUserAccountID,
): UpdateOptimisticParentReportAction {
    let childVisibleActionCount = parentReportAction?.childVisibleActionCount ?? 0;
    let childCommenterCount = parentReportAction?.childCommenterCount ?? 0;
    let childOldestFourAccountIDs = parentReportAction?.childOldestFourAccountIDs;

    if (type === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        childVisibleActionCount += actionCount;
        const oldestFourAccountIDs = childOldestFourAccountIDs ? childOldestFourAccountIDs.split(',') : [];
        if (oldestFourAccountIDs.length < 4) {
            const index = oldestFourAccountIDs.findIndex((accountID) => accountID === commenterAccountID?.toString());
            if (index === -1) {
                childCommenterCount += 1;
                oldestFourAccountIDs.push(commenterAccountID?.toString() ?? '');
            }
        }
        childOldestFourAccountIDs = oldestFourAccountIDs.join(',');
    } else if (type === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        if (childVisibleActionCount > 0) {
            childVisibleActionCount -= actionCount;
        }

        if (childVisibleActionCount === 0) {
            childCommenterCount = 0;
            childOldestFourAccountIDs = '';
        }
    }

    return {
        childVisibleActionCount,
        childCommenterCount,
        childLastVisibleActionCreated: lastVisibleActionCreated,
        childOldestFourAccountIDs,
        ...(type === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD && {childReportNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS}),
    };
}

/**
 * Builds an optimistic reportAction for the parent report when a task is created
 * @param taskReportID - Report ID of the task
 * @param taskTitle - Title of the task
 * @param taskAssigneeAccountID - AccountID of the person assigned to the task
 * @param text - Text of the comment
 * @param parentReportID - Report ID of the parent report
 * @param delegateAccountID - AccountID of the delegate acting on behalf of the current user
 * @param createdOffset - The offset for task's created time that created via a loop
 */
function buildOptimisticTaskCommentReportAction(
    taskReportID: string,
    taskTitle: string,
    taskAssigneeAccountID: number,
    text: string,
    parentReportID: string | undefined,
    delegateAccountID: number | undefined,
    actorAccountID?: number,
    createdOffset = 0,
    currentUserEmail?: string,
    currentUserAccountID?: number,
): OptimisticReportAction {
    const reportAction = buildOptimisticAddCommentReportAction({
        text,
        reportID: taskReportID,
        createdOffset,
        currentUserEmail,
        currentUserAccountID,
        delegateAccountIDParam: delegateAccountID,
    });
    if (Array.isArray(reportAction.reportAction.message)) {
        const message = reportAction.reportAction.message.at(0);
        if (message) {
            message.taskReportID = taskReportID;
        }
    } else if (!Array.isArray(reportAction.reportAction.message) && reportAction.reportAction.message) {
        reportAction.reportAction.message.taskReportID = taskReportID;
    }

    // These parameters are not saved on the reportAction, but are used to display the task in the UI
    // Added when we fetch the reportActions on a report
    // eslint-disable-next-line
    reportAction.reportAction.originalMessage = {
        html: getReportActionHtml(reportAction.reportAction),
        taskReportID: getReportActionMessageReportUtils(reportAction.reportAction)?.taskReportID,
        whisperedTo: [],
    };
    reportAction.reportAction.childReportID = taskReportID;
    reportAction.reportAction.parentReportID = parentReportID;
    reportAction.reportAction.childType = CONST.REPORT.TYPE.TASK;
    reportAction.reportAction.childReportName = taskTitle;
    reportAction.reportAction.childManagerAccountID = taskAssigneeAccountID;
    reportAction.reportAction.childStatusNum = CONST.REPORT.STATUS_NUM.OPEN;
    reportAction.reportAction.childStateNum = CONST.REPORT.STATE_NUM.OPEN;

    if (actorAccountID) {
        reportAction.reportAction.actorAccountID = actorAccountID;
    }

    return reportAction;
}

function buildOptimisticSelfDMReport(created: string, reportID?: string): Report {
    return {
        reportID: reportID || generateReportID(),
        participants: {
            [deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID]: {
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE,
            },
        },
        type: CONST.REPORT.TYPE.CHAT,
        chatType: CONST.REPORT.CHAT_TYPE.SELF_DM,
        isOwnPolicyExpenseChat: false,
        lastActorAccountID: 0,
        lastMessageHtml: '',
        lastMessageText: undefined,
        lastReadTime: created,
        lastVisibleActionCreated: created,
        ownerAccountID: deprecatedCurrentUserAccountID,
        reportName: '',
        stateNum: 0,
        statusNum: 0,
        writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ALL,
    };
}

/**
 * Builds an optimistic IOU report with a randomly generated reportID
 *
 * @param payeeAccountID - AccountID of the person generating the IOU.
 * @param payerAccountID - AccountID of the other person participating in the IOU.
 * @param total - IOU amount in the smallest unit of the currency.
 * @param chatReportID - Report ID of the chat where the IOU is.
 * @param currency - IOU currency.
 * @param isSendingMoney - If we pay someone the IOU should be created as settled
 * @param parentReportActionID - The parent report action ID of the IOU report
 * @param optimisticIOUReportID - Optimistic IOU report id
 */

function buildOptimisticIOUReport(
    payeeAccountID: number,
    payerAccountID: number,
    total: number,
    chatReportID: string | undefined,
    currency: string,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    isSendingMoney = false,
    parentReportActionID?: string,
    optimisticIOUReportID?: string,
    createdTimestamp?: string,
): OptimisticIOUReport {
    const formattedTotal = convertToDisplayStringEnLocale(total, currency, getCurrencyDecimals);
    const personalDetails = getPersonalDetailsForAccountID(payerAccountID);
    const payerEmail = 'login' in personalDetails ? personalDetails.login : '';
    const policyID = chatReportID ? getReport(chatReportID, deprecatedAllReports)?.policyID : undefined;
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(policyID);
    const created = createdTimestamp ?? DateUtils.getDBTime();

    const participants: Participants = {
        [payeeAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
        [payerAccountID]: {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN},
    };

    return {
        type: CONST.REPORT.TYPE.IOU,
        chatReportID,
        currency,
        managerID: payerAccountID,
        ownerAccountID: payeeAccountID,
        participants,
        reportID: optimisticIOUReportID ?? generateReportID(),
        stateNum: isSendingMoney ? CONST.REPORT.STATE_NUM.APPROVED : CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: isSendingMoney ? CONST.REPORT.STATUS_NUM.REIMBURSED : CONST.REPORT.STATE_NUM.SUBMITTED,
        total,
        unheldTotal: total,
        nonReimbursableTotal: 0,
        unheldNonReimbursableTotal: 0,
        reimbursableTotal: total,
        unheldReimbursableTotal: total,

        // We don't translate reportName because the server response is always in English
        reportName: `${payerEmail} owes ${formattedTotal}`,
        parentReportID: chatReportID,
        created,
        lastVisibleActionCreated: created,
        fieldList: policy?.fieldList,
        parentReportActionID,
    };
}

function getHumanReadableStatus(statusNum: number): string {
    const status = getObjectKeys(CONST.REPORT.STATUS_NUM).find((key) => CONST.REPORT.STATUS_NUM[key] === statusNum);
    return status ? `${status.charAt(0)}${status.slice(1).toLowerCase()}` : '';
}

/** Builds an optimistic invoice report with a randomly generated reportID */
function buildOptimisticInvoiceReport(chatReportID: string, policyID: string | undefined, receiverAccountID: number, total: number, currency: string): OptimisticExpenseReport {
    const created = DateUtils.getDBTime();
    const reportID = generateReportID();
    const invoiceReport = {
        reportID,
        chatReportID,
        policyID,
        type: CONST.REPORT.TYPE.INVOICE,
        ownerAccountID: deprecatedCurrentUserAccountID,
        managerID: receiverAccountID,
        currency,
        // Auth gives a new invoice the same name. When the sender's policy enforces a title formula, the server name replaces this one.
        reportName: `${CONST.REPORT.DEFAULT_INVOICE_REPORT_NAME_PREFIX}${getBase62ReportID(Number(reportID))}`,
        stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
        statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        total: total * -1,
        participants: {
            [receiverAccountID]: {
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
            },
        },
        parentReportID: chatReportID,
        created,
        lastVisibleActionCreated: created,
        transactionCount: 1,
    };

    if (deprecatedCurrentUserAccountID) {
        invoiceReport.participants[deprecatedCurrentUserAccountID] = {notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN};
    }

    return invoiceReport;
}

/**
 * Optimistic report name from the policy title formula. Returns null when the policy isn't a group policy
 * OR the engine couldn't resolve every token — callers keep their default label instead of surfacing raw `{...}`.
 */
function computeOptimisticReportName(
    report: Report,
    policy: OnyxEntry<Policy>,
    policyID: string | undefined,
    reportTransactions: Record<string, Transaction>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): string | null {
    const result = computeOptimisticReportNameWithMetadata(report, policy, policyID, reportTransactions, getCurrencyDecimals);
    if (!result || result.hasUnresolvedTokens) {
        return null;
    }
    return result.value;
}

/**
 * Same as `computeOptimisticReportName` plus a `hasUnresolvedTokens` flag for callers that need to
 * discard partial recomputes the BE will render better (e.g. cross-currency `{report:total}`).
 */
function computeOptimisticReportNameWithMetadata(
    report: Report,
    policy: OnyxEntry<Policy>,
    policyID: string | undefined,
    reportTransactions: Record<string, Transaction>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): {value: string; hasUnresolvedTokens: boolean} | null {
    if (!isGroupPolicyPolicyUtils(policy)) {
        return null;
    }

    const titleReportField = getTitleReportField(getReportFieldsByPolicyID(policy) ?? {});
    const submitterPersonalDetails = getPersonalDetail(report.ownerAccountID);
    const managerPersonalDetails = getPersonalDetail(report.managerID);
    const formulaContext: FormulaContext = {
        report,
        policy,
        getCurrencyDecimals,
        allTransactions: reportTransactions,
        submitterPersonalDetails,
        managerPersonalDetails,
    };

    // Runtime require breaks the value-level circular; the `typeof` casts keep drift a compile error.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- require() returns any, and a static import would bring back the import cycle with Formula
    const Formula = require('./Formula') as {compute: typeof computeFormula; computeWithMetadata: typeof computeFormulaWithMetadata};

    // If there is no title field, use "New Report" as default (matches OldDot behavior)
    const defaultValue = titleReportField?.defaultValue ?? CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME;
    return Formula.computeWithMetadata(defaultValue, formulaContext);
}

/**
 * Returns the stateNum and statusNum for an expense report based on the policy settings
 * @param policy
 */
function getExpenseReportStateAndStatus(policy: OnyxEntry<Policy>, isASAPSubmitBetaEnabled: boolean, isEmptyOptimisticReport = false, shouldDeferAutoSubmit = false) {
    if (isASAPSubmitBetaEnabled || shouldDeferAutoSubmit) {
        return {
            stateNum: CONST.REPORT.STATE_NUM.OPEN,
            statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        };
    }
    const isInstantSubmitEnabledLocal = isInstantSubmitEnabled(policy);
    const isSubmitAndCloseLocal = isSubmitAndClose(policy);
    const arePaymentsDisabled = getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;

    if (isInstantSubmitEnabledLocal && arePaymentsDisabled && isSubmitAndCloseLocal && !isEmptyOptimisticReport) {
        return {
            stateNum: CONST.REPORT.STATE_NUM.APPROVED,
            statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
        };
    }

    if (isInstantSubmitEnabledLocal && !(isSubmitAndCloseLocal && isEmptyOptimisticReport)) {
        return {
            stateNum: CONST.REPORT.STATE_NUM.SUBMITTED,
            statusNum: CONST.REPORT.STATUS_NUM.SUBMITTED,
        };
    }

    return {
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };
}

type ReportStateAndStatus = {
    stateNum: ValueOf<typeof CONST.REPORT.STATE_NUM>;
    statusNum: ValueOf<typeof CONST.REPORT.STATUS_NUM>;
};

/** Parameters used to finalize the optimistic report state on the last item of a deferred batch. */
type GetFinalizedDeferredBatchReportStateParams = {
    /** Optimistic report cloned for the current batch item. */
    iouReport: Report;
    /** True when this item reuses an in-memory report carried from an earlier batch item. */
    hasExistingIOUReport: boolean;
    /** Explicit false marks the final item of a deferred batch. Undefined means a non-batch request and true means still deferred. */
    shouldDeferAutoSubmit?: boolean;
    policy: OnyxEntry<Policy>;
    isASAPSubmitBetaEnabled: boolean;
};

/**
 * Resolves the final optimistic state for the last item of a deferred batch, along with the previous
 * state so failureData can roll it back if that final request fails.
 */
function getFinalizedDeferredBatchReportState({
    iouReport,
    hasExistingIOUReport,
    shouldDeferAutoSubmit,
    policy,
    isASAPSubmitBetaEnabled,
}: GetFinalizedDeferredBatchReportStateParams): {nextState: ReportStateAndStatus; previousState: ReportStateAndStatus} | undefined {
    // Finalize only on the last item of a deferred batch (false).
    // Undefined means a single non-batch request that already has its final state, and true means an earlier item is still deferred.
    if (!hasExistingIOUReport || shouldDeferAutoSubmit !== false || !isOpenExpenseReport(iouReport)) {
        return undefined;
    }

    const nextState = getExpenseReportStateAndStatus(policy, isASAPSubmitBetaEnabled);
    if (nextState.stateNum === iouReport.stateNum && nextState.statusNum === iouReport.statusNum) {
        return undefined;
    }

    return {
        nextState,
        previousState: {
            stateNum: iouReport.stateNum ?? CONST.REPORT.STATE_NUM.OPEN,
            statusNum: iouReport.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN,
        },
    };
}

/**
 * Builds an optimistic Expense report with a randomly generated reportID
 *
 * @param chatReportID - Report ID of the PolicyExpenseChat where the Expense Report is
 * @param policyID - The policy ID of the PolicyExpenseChat
 * @param payeeAccountID - AccountID of the employee (payee)
 * @param total - Amount in cents
 * @param currency
 * @param reimbursable – Whether the expense is reimbursable
 * @param parentReportActionID – The parent ReportActionID of the PolicyExpenseChat
 * @param optimisticIOUReportID – Optimistic IOU report id
 */
function buildOptimisticExpenseReport({
    chatReportID,
    policyID,
    payeeAccountID,
    total,
    currency,
    isASAPSubmitBetaEnabled,
    nonReimbursableTotal = 0,
    parentReportActionID,
    optimisticIOUReportID,
    reportTransactions,
    createdTimestamp,
    getCurrencyDecimals,
    rules,
    personalDetailsByLogins,
    shouldDeferAutoSubmit = false,
    // Other callers still get the draft from the deprecated Onyx.connect subscription until their flows are refactored, tracked in https://github.com/Expensify/App/issues/108337
    policyDraft = deprecatedAllPolicyDrafts?.[`${ONYXKEYS.COLLECTION.POLICY_DRAFTS}${policyID}`],
}: BuildOptimisticExpenseReportParams): OptimisticExpenseReport {
    // The amount for Expense reports are stored as negative value in the database
    const storedTotal = total * -1;
    const storedNonReimbursableTotal = nonReimbursableTotal * -1;
    const report = chatReportID ? getReportOrDraftReport({reportID: chatReportID}) : undefined;
    // The report name below is stored in English (see the `reportName` comment), so its workspace fallback is the raw English copy too.
    const policyName = getPolicyName({report, unavailableTranslation: 'Unavailable workspace'});
    const formattedTotal = convertToDisplayStringEnLocale(storedTotal, currency, getCurrencyDecimals);
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policyReal = getPolicy(policyID);
    const policy = policyReal ?? policyDraft;

    const {stateNum, statusNum} = getExpenseReportStateAndStatus(policy, isASAPSubmitBetaEnabled, false, shouldDeferAutoSubmit);

    const created = createdTimestamp ?? DateUtils.getDBTime();

    const expenseReport: OptimisticExpenseReport = {
        reportID: optimisticIOUReportID ?? generateReportID(),
        chatReportID,
        policyID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ownerAccountID: payeeAccountID,
        currency,
        // We don't translate reportName because the server response is always in English
        reportName: `${policyName} owes ${formattedTotal}`,
        stateNum,
        statusNum,
        total: storedTotal,
        unheldTotal: storedTotal,
        nonReimbursableTotal: storedNonReimbursableTotal,
        unheldNonReimbursableTotal: storedNonReimbursableTotal,
        reimbursableTotal: storedTotal - storedNonReimbursableTotal,
        unheldReimbursableTotal: storedTotal - storedNonReimbursableTotal,
        participants: {
            [payeeAccountID]: {
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
            },
        },
        parentReportID: chatReportID,
        created,
        lastVisibleActionCreated: created,
        parentReportActionID,
    };

    // Get the approver/manager for this report to properly display the optimistic data
    const submitToAccountID = getSubmitToAccountID(policy, expenseReport, getLoginByAccountID(expenseReport.ownerAccountID, getAllPersonalDetails()), rules, personalDetailsByLogins);
    if (submitToAccountID) {
        expenseReport.managerID = submitToAccountID;
    }

    // Compute optimistic report name if applicable
    const computedName = computeOptimisticReportName(expenseReport, policy, policyID, reportTransactions ?? {}, getCurrencyDecimals);
    if (computedName !== null) {
        expenseReport.reportName = computedName;
    }
    // Otherwise, keep the default format: `${policyName} owes ${formattedTotal}`

    expenseReport.fieldList = policy?.fieldList;

    return expenseReport;
}

type BuildOptimisticEmptyReportParams = {
    reportID: string;
    accountID: number;
    login: string | undefined;
    parentReport: OnyxEntry<Report>;
    parentReportActionID: string;
    policy: OnyxEntry<Policy>;
    timeOfCreation: string;
    isASAPSubmitBetaEnabled: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
};

function buildOptimisticEmptyReport({
    reportID,
    accountID,
    login,
    parentReport,
    parentReportActionID,
    policy,
    timeOfCreation,
    isASAPSubmitBetaEnabled,
    getCurrencyDecimals,
    rules,
    personalDetailsByLogins,
}: BuildOptimisticEmptyReportParams) {
    const {stateNum, statusNum} = getExpenseReportStateAndStatus(policy, isASAPSubmitBetaEnabled, true);
    const optimisticEmptyReport: OptimisticNewReport = {
        reportName: '',
        reportID,
        policyID: policy?.id,
        type: CONST.REPORT.TYPE.EXPENSE,
        currency: policy?.outputCurrency,
        ownerAccountID: accountID,
        stateNum,
        statusNum,
        total: 0,
        nonReimbursableTotal: 0,
        reimbursableTotal: 0,
        unheldReimbursableTotal: 0,
        participants: {},
        created: timeOfCreation,
        lastVisibleActionCreated: timeOfCreation,
        pendingFields: {createReport: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD},
        parentReportID: parentReport?.reportID,
        parentReportActionID,
        chatReportID: parentReport?.reportID,
        managerID: getManagerAccountID(policy, login, rules, personalDetailsByLogins),
    };

    // Compute optimistic report name if applicable
    const optimisticReportName = computeOptimisticReportName(optimisticEmptyReport as Report, policy, policy?.id, {}, getCurrencyDecimals);
    if (optimisticReportName !== null) {
        optimisticEmptyReport.reportName = optimisticReportName;
    }

    optimisticEmptyReport.participants = accountID
        ? {
              [accountID]: {
                  notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
              },
          }
        : {};
    optimisticEmptyReport.ownerAccountID = accountID;
    return optimisticEmptyReport;
}

function getWorkspaceNameUpdatedMessage(translate: LocalizedTranslate, action: ReportAction) {
    const {oldName, newName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME) ? getOriginalMessage(action) : undefined) ?? {};
    const message = oldName && newName ? translate('workspaceActions.renamedWorkspaceNameAction', oldName, newName) : getReportActionText(action);
    return Str.htmlEncode(message);
}

function getDeletedTransactionMessage(translate: LocalizedTranslate, action: ReportAction, convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString']) {
    const deletedTransactionOriginalMessage = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION) ? getOriginalMessage(action) : undefined) ?? {};
    const amount = -(deletedTransactionOriginalMessage.amount ?? 0);
    const currency = deletedTransactionOriginalMessage.currency ?? '';
    const formattedAmount = convertToDisplayString(amount, currency) ?? '';
    const message = translate('iou.deletedTransaction', formattedAmount, deletedTransactionOriginalMessage.merchant ?? '');
    return message;
}

function parseMovedTransactionReportIDs(action: ReportAction): {fromReportID: string | undefined; toReportID: string | undefined; displayReportID: string | undefined} {
    // Called for any action, so read the fields only where the message has them
    const originalMessage = getOriginalMessage(action);
    const toReportID = originalMessage && 'toReportID' in originalMessage ? originalMessage.toReportID : undefined;
    const fromReportID = originalMessage && 'fromReportID' in originalMessage ? originalMessage.fromReportID : undefined;
    return {toReportID, fromReportID, displayReportID: fromReportID ?? toReportID};
}

function getMovedTransactionMessage({
    translate,
    movedReport,
    toReportID,
    fromReportID,
    derivedReportName,
}: {
    translate: LocalizedTranslate;
    movedReport?: Report;
    toReportID?: string;
    fromReportID?: string;
    derivedReportName?: string;
}) {
    let report = movedReport;

    if (!report) {
        const toReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${toReportID}`];
        const fromReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${fromReportID}`];

        report = fromReport ?? toReport;
    }

    const reportName = Parser.htmlToText(getReportName(report, derivedReportName));
    const reportUrl = getReportURLForCurrentContext(report?.reportID);
    if (typeof fromReportID === 'undefined') {
        return reportName ? translate('iou.movedTransactionTo', reportUrl, reportName) : translate('iou.movedTransactionToAnotherReport');
    }
    return reportName ? translate('iou.movedTransactionFrom', reportUrl, reportName) : translate('iou.movedTransactionFromAnotherReport');
}

function getUnreportedTransactionMessage({
    translate,
    fromReport,
    fromReportID,
    derivedReportName,
}: {
    translate: LocalizedTranslate;
    fromReport?: Report;
    fromReportID?: string;
    derivedReportName?: string;
}) {
    let report = fromReport;
    let reportID = report?.reportID;

    if (!report) {
        report = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${fromReportID}`];
        reportID = fromReportID;
    }

    const reportName = Parser.htmlToText(getReportName(report, derivedReportName));

    let reportUrl = getReportURLForCurrentContext(reportID);

    if (reportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
        reportUrl = `${environmentURL}/r/${findSelfDMReportID()}`;
        return translate('iou.unreportedTransaction', reportUrl);
    }

    return reportName ? translate('iou.movedTransactionFrom', reportUrl, reportName) : translate('iou.movedTransactionFromAnotherReport');
}

function getMovedActionMessage(translate: LocalizedTranslate, action: ReportAction, report: OnyxEntry<Report>) {
    if (!isMovedAction(action)) {
        return '';
    }
    const movedActionOriginalMessage = getOriginalMessage(action);

    if (!movedActionOriginalMessage) {
        return '';
    }
    const {toPolicyID, newParentReportID, movedReportID} = movedActionOriginalMessage;
    const toPolicyName = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${toPolicyID}`]?.name ?? '';

    // The destination policy may not be available locally (e.g. the current user isn't a member of it and never opened it),
    // which would render the message with a blank workspace name. In that case, fall back to the server-rendered action
    // message, which already contains the name, until the policy is delivered locally.
    if (!toPolicyName) {
        const storedHtml = getReportActionHtml(action);
        if (storedHtml) {
            return storedHtml;
        }
    }
    return translate('iou.movedAction', !isDM(report), getReportURLForCurrentContext(movedReportID), getReportURLForCurrentContext(newParentReportID), toPolicyName);
}

function getPolicyChangeMessage(translate: LocalizedTranslate, action: ReportAction) {
    const PolicyChangeOriginalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY) ? getOriginalMessage(action) : undefined;
    const {fromPolicy: fromPolicyID, toPolicy: toPolicyID} = PolicyChangeOriginalMessage ?? {};
    const toPolicyName = allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${toPolicyID}`]?.name ?? '';
    const fromPolicyName = fromPolicyID ? (allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${fromPolicyID}`]?.name ?? '') : undefined;
    const message = translate('report.actions.type.changeReportPolicy', toPolicyName, fromPolicyName);
    return message;
}

function getUpdateEmployeeDisplayNameMessage(translate: LocalizedTranslate, action: ReportAction) {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_DISPLAY_NAME)) {
        return '';
    }
    const {oldValue, newValue} = getOriginalMessage(action) ?? {};

    // Both names are set by an admin and are interpolated into HTML, so markup in them must not be parsed as HTML.
    const oldName = Str.htmlEncode(typeof oldValue === 'string' ? oldValue : '');
    const newName = Str.htmlEncode(typeof newValue === 'string' ? newValue : '');
    return translate('workspaceActions.updatedMemberDisplayName', newName, oldName, `${environmentURL}/${ROUTES.SETTINGS_DISPLAY_NAME}`);
}

function getPolicyChangeLogCopyMessage(translate: LocalizedTranslate, action: ReportAction) {
    const PolicyChangeLogCopyOriginalMessage = (isPolicyCopyReportAction(action) ? getOriginalMessage(action) : undefined) ?? {};
    const {sourcePolicyID, quantity} = PolicyChangeLogCopyOriginalMessage;
    // The name is interpolated into an <a> tag and rendered as HTML, so it must be encoded to avoid markup in the name being parsed as HTML.
    const sourcePolicyName = Str.htmlEncode(allPolicies?.[`${ONYXKEYS.COLLECTION.POLICY}${sourcePolicyID}`]?.name ?? '');
    const sourcePolicyURL = sourcePolicyID ? `${environmentURL}/${ROUTES.WORKSPACE_OVERVIEW.getRoute(sourcePolicyID)}` : '';
    const count = quantity ?? 0;
    let message = '';
    switch (action.actionName) {
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_OVERVIEW:
            message = translate('workspaceActions.policyCopy.overview', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CURRENCY:
            message = translate('workspaceActions.policyCopy.currency', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_EMPLOYEES:
            message = translate('workspaceActions.policyCopy.employees', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_REPORT_FIELDS:
            message = translate('workspaceActions.policyCopy.reportFields', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_ACCOUNTING:
            message = translate('workspaceActions.policyCopy.accounting', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RECEIPT_PARTNERS:
            message = translate('workspaceActions.policyCopy.receiptPartners', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_HR:
            message = translate('workspaceActions.policyCopy.hr', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CATEGORIES:
            message = translate('workspaceActions.policyCopy.categories', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAGS:
            message = translate('workspaceActions.policyCopy.tags', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAXES:
            message = translate('workspaceActions.policyCopy.taxes', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TIME_TRACKING:
            message = translate('workspaceActions.policyCopy.timeTracking', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_WORKFLOWS:
            message = translate('workspaceActions.policyCopy.workflows', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RULES:
            message = translate('workspaceActions.policyCopy.rules', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CODING_RULES:
            message = translate('workspaceActions.policyCopy.codingRules', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_DISTANCE:
            message = translate('workspaceActions.policyCopy.distanceRates', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_PER_DIEM:
            message = translate('workspaceActions.policyCopy.perDiem', {count, sourcePolicyName, sourcePolicyURL});
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_INVOICES:
            message = translate('workspaceActions.policyCopy.invoices', sourcePolicyName, sourcePolicyURL);
            break;
        case CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TRAVEL:
            message = translate('workspaceActions.policyCopy.travel', sourcePolicyName, sourcePolicyURL);
            break;
        default:
            break;
    }
    return message;
}

/**
 * @param iouReportID - the report ID of the IOU report the action belongs to
 * @param type - IOUReportAction type. Can be oneOf(create, decline, cancel, pay, split)
 * @param total - IOU total in cents
 * @param comment - IOU comment
 * @param currency - IOU currency
 * @param paymentType - IOU paymentMethodType. Can be oneOf(Elsewhere, Expensify)
 * @param isSettlingUp - Whether we are settling up an IOU
 * @param bankAccountID - Bank account ID
 * @param payAsBusiness - Whether the payment is made as a business
 */
function getIOUReportActionMessage(
    iouReportID: string,
    type: string,
    total: number,
    comment: string,
    currency: string,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    paymentType = '',
    isSettlingUp = false,
    bankAccountID?: number | undefined,
    payAsBusiness = false,
): Message[] {
    const report = getReportOrDraftReport({reportID: iouReportID, reportDraft: {}});
    const isInvoice = isInvoiceReport(report);
    // Formatted with the `en` locale because this message is stored on the report action and must be
    // in English regardless of the viewer's locale.
    const amount =
        type === CONST.IOU.REPORT_ACTION_TYPE.PAY && !isEmptyObject(report)
            ? convertToDisplayStringEnLocale(getMoneyRequestSpendBreakdown(report).totalDisplaySpend, currency, getCurrencyDecimals)
            : convertToDisplayStringEnLocale(total, currency, getCurrencyDecimals);

    let paymentMethodMessage;
    switch (paymentType) {
        case CONST.IOU.PAYMENT_TYPE.VBBA:
        case CONST.IOU.PAYMENT_TYPE.EXPENSIFY:
            paymentMethodMessage = ' with Expensify';
            break;
        default:
            paymentMethodMessage = ` elsewhere`;
            break;
    }

    let iouMessage;
    switch (type) {
        case CONST.REPORT.ACTIONS.TYPE.APPROVED:
            iouMessage = `approved ${amount}`;
            break;
        case CONST.REPORT.ACTIONS.TYPE.FORWARDED:
            iouMessage = `approved ${amount}`;
            break;
        case CONST.REPORT.ACTIONS.TYPE.UNAPPROVED:
            iouMessage = `unapproved ${amount}`;
            break;
        case CONST.IOU.REPORT_ACTION_TYPE.CREATE:
            iouMessage = `submitted ${amount}${comment && ` for ${comment}`}`;
            break;
        case CONST.IOU.REPORT_ACTION_TYPE.TRACK:
            iouMessage = `tracking ${amount}${comment && ` for ${comment}`}`;
            break;
        case CONST.IOU.REPORT_ACTION_TYPE.SPLIT:
            iouMessage = `split ${amount}${comment && ` for ${comment}`}`;
            break;
        case CONST.IOU.REPORT_ACTION_TYPE.DELETE:
            iouMessage = `deleted the ${amount} expense${comment && ` for ${comment}`}`;
            break;
        case CONST.IOU.REPORT_ACTION_TYPE.PAY:
            if (isInvoice && isSettlingUp) {
                iouMessage =
                    paymentType === CONST.IOU.PAYMENT_TYPE.ELSEWHERE
                        ? `Mark ${amount} as paid`
                        : `paid ${amount} with ${payAsBusiness ? 'business' : 'personal'} account ${String(bankAccountID).slice(-4)}`;
            } else {
                iouMessage = isSettlingUp ? `paid ${amount}${paymentMethodMessage}` : `sent ${amount}${comment && ` for ${comment}`}${paymentMethodMessage}`;
            }
            break;
        case CONST.REPORT.ACTIONS.TYPE.SUBMITTED:
            iouMessage = amount;
            break;
        default:
            break;
    }

    return [
        {
            html: lodashEscape(iouMessage),
            text: iouMessage ?? '',
            isEdited: false,
            type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
        },
    ];
}

/**
 * Builds an optimistic IOU reportAction object
 *
 * @param type - IOUReportAction type. Can be oneOf(create, delete, pay, split).
 * @param amount - IOU amount in cents.
 * @param currency
 * @param comment - User comment for the IOU.
 * @param participants - An array with participants details.
 * @param [transactionID] - Not required if the IOUReportAction type is 'pay'
 * @param [paymentType] - Only required if the IOUReportAction type is 'pay'. Can be oneOf(elsewhere, Expensify).
 * @param [iouReportID] - Only required if the IOUReportActions type is oneOf(decline, cancel, pay). Generates a randomID as default.
 * @param [isSettlingUp] - Whether we are settling up an IOU.
 * @param [isSendMoneyFlow] - Whether this is pay someone flow
 * @param [receipt]
 * @param [isOwnPolicyExpenseChat] - Whether this is an expense report create from the current user's policy expense chat
 */
function buildOptimisticIOUReportAction(params: BuildOptimisticIOUReportActionParams): OptimisticIOUReportAction {
    const {
        type,
        amount,
        currency,
        comment,
        participants,
        transactionID,
        paymentType,
        iouReportID = '',
        isSettlingUp = false,
        isSendMoneyFlow = false,
        isOwnPolicyExpenseChat = false,
        created = DateUtils.getDBTime(),
        linkedExpenseReportAction,
        isPersonalTrackingExpense = false,
        payAsBusiness,
        bankAccountID,
        accountNumber,
        reportActionID,
        delegateAccountIDParam,
        isSubmitterMarkedPaymentReceived,
        getCurrencyDecimals,
    } = params;

    const actionReportID = iouReportID || generateReportID();

    const originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>['originalMessage'] = {
        amount,
        comment,
        currency,
        IOUTransactionID: transactionID,
        type,
        payAsBusiness,
        bankAccountID,
    };

    // Falls back to module-level delegateEmail (from Onyx.connect) for callers not yet migrated; will be removed in https://github.com/Expensify/App/issues/66425
    const effectiveDelegateAccountID = delegateAccountIDParam ?? (delegateEmail ? getPersonalDetailByEmail(delegateEmail)?.accountID : undefined);

    if (type === CONST.IOU.REPORT_ACTION_TYPE.PAY) {
        // In pay someone flow, we store amount, comment, currency in IOUDetails when type = pay
        if (isSendMoneyFlow) {
            const keys = ['amount', 'comment', 'currency'] as const;
            for (const key of keys) {
                delete originalMessage[key];
            }
            originalMessage.IOUDetails = {amount, comment, currency};
            originalMessage.paymentType = paymentType;
        } else {
            // In case of pay someone action, we dont store the comment
            // and there is no single transactionID to link the action to.
            delete originalMessage.IOUTransactionID;
            delete originalMessage.comment;
            originalMessage.paymentType = paymentType;
        }

        if (isSubmitterMarkedPaymentReceived) {
            originalMessage.isSubmitterMarkedPaymentReceived = true;
        }

        // Persist the masked account used to pay so every viewer resolves the same account (see `accountNumber` above).
        if (accountNumber) {
            originalMessage.accountNumber = accountNumber;
        }
    }

    if (type !== CONST.IOU.REPORT_ACTION_TYPE.PAY) {
        // Split expense made from a policy expense chat only have the payee's accountID as the participant because the payer could be any policy admin
        if ((isOwnPolicyExpenseChat && type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT) || isPersonalTrackingExpense) {
            originalMessage.participantAccountIDs = deprecatedCurrentUserAccountID ? [deprecatedCurrentUserAccountID] : [];
        } else {
            originalMessage.participantAccountIDs = deprecatedCurrentUserAccountID
                ? [
                      deprecatedCurrentUserAccountID,
                      ...participants
                          .filter((participant) => participant.accountID !== deprecatedCurrentUserAccountID)
                          .map((participant) => participant.accountID ?? CONST.DEFAULT_NUMBER_ID),
                  ]
                : participants.map((participant) => participant.accountID ?? CONST.DEFAULT_NUMBER_ID);
        }
    }

    const iouReportAction = {
        ...linkedExpenseReportAction,
        actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
        actorAccountID: deprecatedCurrentUserAccountID,
        automatic: false,
        isAttachmentOnly: false,
        originalMessage,
        reportID: actionReportID,
        reportActionID: reportActionID ?? rand64(),
        shouldShow: true,
        created,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        delegateAccountID: effectiveDelegateAccountID,
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        avatar: getCurrentUserAvatar(),
        message: getIOUReportActionMessage(iouReportID, type, amount, comment, currency, getCurrencyDecimals, paymentType, isSettlingUp, bankAccountID, payAsBusiness),
    };

    return iouReportAction;
}

/**
 * Builds an optimistic APPROVED report action with a randomly generated reportActionID.
 */
function buildOptimisticApprovedReportAction(
    amount: number,
    currency: string,
    expenseReportID: string,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): OptimisticApprovedReportAction {
    const originalMessage = {
        amount,
        currency,
        expenseReportID,
    };

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.APPROVED,
        actorAccountID: currentUserAccountID,
        automatic: false,
        avatar: getCurrentUserAvatar(),
        isAttachmentOnly: false,
        originalMessage,
        message: getIOUReportActionMessage(expenseReportID, CONST.REPORT.ACTIONS.TYPE.APPROVED, Math.abs(amount), '', currency, getCurrencyDecimals),
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        delegateAccountID,
    };
}

/**
 * Builds an optimistic APPROVED report action with a randomly generated reportActionID.
 */
function buildOptimisticUnapprovedReportAction(
    amount: number,
    currency: string,
    expenseReportID: string,
    delegateAccountID: number | undefined,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): OptimisticUnapprovedReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
        actorAccountID: deprecatedCurrentUserAccountID,
        automatic: false,
        avatar: getCurrentUserAvatar(),
        isAttachmentOnly: false,
        originalMessage: {
            amount,
            currency,
            expenseReportID,
        },
        message: getIOUReportActionMessage(expenseReportID, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED, Math.abs(amount), '', currency, getCurrencyDecimals),
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        delegateAccountID,
    };
}

/**
 * Builds an optimistic CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS system report action.
 * Used to inform users that a new report was created for held/unapproved transactions.
 */
function buildOptimisticCreatedReportForUnapprovedAction(
    reportID: string,
    originalReportID: string | undefined,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS> {
    const createdTime = DateUtils.getDBTime();
    const actor = CONST.ACCOUNT_ID.CONCIERGE;

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS,
        actorAccountID: actor,
        avatar: getDefaultAvatarURL({accountID: actor, accountEmail: CONST.EMAIL.CONCIERGE}),
        created: createdTime,
        lastModified: createdTime,
        message: [],
        originalMessage: {
            originalID: originalReportID,
        },
        reportActionID: rand64(),
        reportID,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        isOptimisticAction: true,
        shouldShow: true,
        person: [
            {
                text: CONST.DISPLAY_NAME.EXPENSIFY_CONCIERGE,
                type: 'TEXT',
            },
        ],
    };
}

/**
 * Builds an optimistic MOVED report action with a randomly generated reportActionID.
 * This action is used when we move reports across workspaces.
 */
function buildOptimisticMovedReportAction(
    fromPolicyID: string | undefined,
    toPolicyID: string,
    newParentReportID: string,
    movedReportID: string,
    policyName: string,
    shouldHideMovedReportUrl = false,
): ReportAction {
    const originalMessage = {
        fromPolicyID,
        toPolicyID,
        newParentReportID,
        movedReportID,
    };

    const movedActionMessage = [
        {
            html: shouldHideMovedReportUrl
                ? `moved this <a href='${getReportURLForCurrentContext(movedReportID)}' target='_blank' rel='noreferrer noopener'>report</a> to the <a href='${getReportURLForCurrentContext(newParentReportID)}' target='_blank' rel='noreferrer noopener'>${policyName}</a> workspace`
                : `moved this report to the <a href='${getReportURLForCurrentContext(newParentReportID)}' target='_blank' rel='noreferrer noopener'>${policyName}</a> workspace`,
            text: `moved this report to the ${policyName} workspace`,
            type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
        },
    ];

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.MOVED,
        actorAccountID: deprecatedCurrentUserAccountID,
        automatic: false,
        avatar: getCurrentUserAvatar(),
        isAttachmentOnly: false,
        originalMessage,
        message: movedActionMessage,
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Builds an optimistic CHANGE_POLICY report action with a randomly generated reportActionID.
 * This action is used when we change the workspace of a report.
 */
function buildOptimisticChangePolicyReportAction(
    fromPolicyID: string | undefined,
    toPolicyID: string,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    automaticAction = false,
): ReportAction {
    const originalMessage = {
        fromPolicy: fromPolicyID,
        toPolicy: toPolicyID,
        automaticAction,
    };

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const fromPolicy = getPolicy(fromPolicyID);
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const toPolicy = getPolicy(toPolicyID);

    const changePolicyReportActionMessage = [
        {
            type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            text: `changed the workspace to ${toPolicy?.name}`,
        },
        ...(fromPolicyID
            ? [
                  {
                      type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                      text: ` (previously ${fromPolicy?.name})`,
                  },
              ]
            : []),
    ];

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY,
        actorAccountID: currentUserAccountID,
        delegateAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        originalMessage,
        message: changePolicyReportActionMessage,
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/** Builds the report explanation when Auth selects fallback distance rates for a new workspace. */
function buildOptimisticConciergeAutoSelectDistanceRateReportAction(policyName: string, created: string): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE> {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE,
        actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
        avatar: getDefaultAvatarURL({accountID: CONST.ACCOUNT_ID.CONCIERGE, accountEmail: CONST.EMAIL.CONCIERGE}),
        created,
        // eslint-disable-next-line @typescript-eslint/no-deprecated -- Auth uses this legacy payload shape for the Concierge action.
        originalMessage: {policyName},
        message: [],
        person: [{style: 'strong', text: CONST.DISPLAY_NAME.EXPENSIFY_CONCIERGE, type: 'TEXT'}],
        reportActionID: rand64(),
        shouldShow: true,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

function buildOptimisticTransactionAction(
    type: typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION | typeof CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION | typeof CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION,
    transactionThreadReportID: string | undefined,
    originalReportID: string,
): ReportAction {
    const selfDMReportID = findSelfDMReportID();
    const isFromPersonalSpace = originalReportID === CONST.REPORT.UNREPORTED_REPORT_ID || originalReportID === selfDMReportID;
    const fromReportID = isFromPersonalSpace ? CONST.REPORT.UNREPORTED_REPORT_ID : originalReportID;
    const reportName = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${isFromPersonalSpace ? selfDMReportID : originalReportID}`]?.reportName ?? '';
    const url = isFromPersonalSpace ? getReportURLForCurrentContext(findSelfDMReportID()) : getReportURLForCurrentContext(originalReportID);
    const [actionText, messageHtml] =
        type === CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION
            ? ['undeleted this expense', 'undeleted this expense']
            : [`moved this expense from ${reportName}`, `moved this expense from <a href='${url}' target='_blank' rel='noreferrer noopener'>${reportName}</a>`];

    return {
        actionName: type,
        reportID: transactionThreadReportID,
        actorAccountID: deprecatedCurrentUserAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        originalMessage: {fromReportID},
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                html: messageHtml,
                text: actionText,
            },
        ],
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Builds an optimistic MOVED_TRANSACTION report action with a randomly generated reportActionID.
 * This action is used when we change the workspace of a report.
 */
function buildOptimisticMovedTransactionAction(transactionThreadReportID: string | undefined, fromReportID: string): ReportAction {
    return buildOptimisticTransactionAction(CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION, transactionThreadReportID, fromReportID);
}

/**
 * Builds an optimistic UNREPORTED_TRANSACTION report action with a randomly generated reportActionID.
 * This action is used when we un-report a transaction.
 */
function buildOptimisticUnreportedTransactionAction(transactionThreadReportID: string | undefined, fromReportID: string) {
    return buildOptimisticTransactionAction(CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION, transactionThreadReportID, fromReportID);
}

/**
 * Builds an optimistic UNDELETED_TRANSACTION report action with a randomly generated reportActionID.
 * Used when an admin or the owner restores a trashed expense. actorAccountID is the current
 * user, so an admin undeleting a member's expense correctly shows the admin as the actor.
 */
function buildOptimisticUndeletedTransactionAction(transactionThreadReportID: string | undefined) {
    return buildOptimisticTransactionAction(CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION, transactionThreadReportID, CONST.REPORT.TRASH_REPORT_ID);
}

/**
 * Builds an optimistic MERGED_REPORTS report action for the destination report of a merge, with a randomly generated reportActionID.
 */
function buildOptimisticMergedReportsAction(
    destinationReportID: string,
    sourceReports: OriginalMessageMergedReports['sourceReports'],
    movedTransactionCount: number,
    currentUserPersonalDetails: CurrentUserPersonalDetails,
    delegateAccountID: number | undefined,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS> {
    const reportNames = getMergedReportNames(sourceReports);

    // The App builds the text from originalMessage, so this text is only used by OldDot.
    const messageText = sourceReports.length === 1 ? `merged ${reportNames} into this report` : `merged ${sourceReports.length} reports into this report: ${reportNames}`;

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
        reportID: destinationReportID,
        actorAccountID: currentUserPersonalDetails.accountID,
        delegateAccountID,
        avatar: currentUserPersonalDetails.avatar,
        created: DateUtils.getDBTime(),
        originalMessage: {sourceReports, movedTransactionCount},
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                html: messageText,
                text: messageText,
            },
        ],
        person: [
            {
                style: 'strong',
                text: currentUserPersonalDetails.displayName ?? currentUserPersonalDetails.login ?? '',
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Builds an optimistic SUBMITTED report action with a randomly generated reportActionID.
 *
 */
function buildOptimisticSubmittedReportAction(
    amount: number,
    currency: string,
    expenseReportID: string,
    adminAccountID: number | undefined,
    workflow: ValueOf<typeof CONST.POLICY.APPROVAL_MODE> | undefined,
    delegateAccountID: number | undefined,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
): OptimisticSubmittedReportAction {
    const originalMessage = {
        amount,
        currency,
        expenseReportID,
        workflow,
    };

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
        actorAccountID: deprecatedCurrentUserAccountID,
        adminAccountID,
        automatic: false,
        avatar: getCurrentUserAvatar(),
        isAttachmentOnly: false,
        originalMessage,
        message: getIOUReportActionMessage(expenseReportID, CONST.REPORT.ACTIONS.TYPE.SUBMITTED, Math.abs(amount), '', currency, getCurrencyDecimals),
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: DateUtils.getDBTime(),
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        delegateAccountID,
    };
}

/**
 * Builds an optimistic report preview action with a randomly generated reportActionID.
 *
 * @param chatReport
 * @param iouReport
 * @param [comment] - User comment for the IOU.
 * @param [transaction] - optimistic first transaction of preview
 * @param reportActionID
 */
function buildOptimisticReportPreview(
    chatReport: OnyxInputOrEntry<Report>,
    iouReport: Report,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    delegateAccountIDParam: number | undefined,
    comment = '',
    transaction: OnyxInputOrEntry<Transaction> = null,
    childReportID?: string,
    reportActionID?: string,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> {
    const hasReceipt = hasReceiptTransactionUtils(transaction);
    const message = getReportPreviewReportActionMessage({reportOrID: iouReport}, getCurrencyDecimals);
    const created = DateUtils.getDBTime();
    const reportActorAccountID = (isInvoiceReport(iouReport) || isExpenseReport(iouReport) ? iouReport?.ownerAccountID : iouReport?.managerID) ?? -1;
    const isTestDriveTransaction = !!transaction?.receipt?.isTestDriveReceipt;
    const isScanRequest = transaction ? isScanRequestTransactionUtils(transaction) : false;
    return {
        reportActionID: reportActionID ?? rand64(),
        reportID: chatReport?.reportID,
        actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        originalMessage: {
            linkedReportID: iouReport?.reportID,
        },
        message: [
            {
                html: message,
                text: message,
                isEdited: false,
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
            },
        ],
        delegateAccountID: delegateAccountIDParam,
        created,
        accountID: iouReport?.managerID,
        // The preview is initially whispered if created with a receipt, so the actor is the current user as well
        actorAccountID: hasReceipt ? deprecatedCurrentUserAccountID : reportActorAccountID,
        childReportID: childReportID ?? iouReport?.reportID,
        childMoneyRequestCount: 1,
        isOptimisticAction: true,
        childLastActorAccountID: deprecatedCurrentUserAccountID,
        childLastMoneyRequestComment: comment,
        childRecentReceiptTransactionIDs: hasReceipt && !isEmptyObject(transaction) && transaction?.transactionID ? {[transaction.transactionID]: created} : undefined,
        childOwnerAccountID: iouReport?.ownerAccountID,
        childManagerAccountID: iouReport?.managerID,
        ...(isTestDriveTransaction && !isScanRequest && {childStateNum: 2, childStatusNum: 4}),
    };
}

/**
 * Builds an optimistic ACTIONABLE_TRACK_EXPENSE_WHISPER action with a randomly generated reportActionID.
 */
function buildOptimisticActionableTrackExpenseWhisper(iouAction: OptimisticIOUReportAction, transactionID: string, optimisticReportActionID?: string): ReportAction {
    const currentTime = DateUtils.getDBTime();
    const targetEmail = CONST.EMAIL.CONCIERGE;
    const actorAccountID = CONST.ACCOUNT_ID.CONCIERGE;
    const reportActionID = optimisticReportActionID ?? rand64();
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER,
        actorAccountID,
        avatar: getDefaultAvatarURL({accountID: actorAccountID, accountEmail: targetEmail}),
        created: DateUtils.addMillisecondsFromDateTime(currentTime, 1),
        lastModified: DateUtils.addMillisecondsFromDateTime(currentTime, 1),
        message: [
            {
                html: CONST.ACTIONABLE_TRACK_EXPENSE_WHISPER_MESSAGE,
                text: CONST.ACTIONABLE_TRACK_EXPENSE_WHISPER_MESSAGE,
                whisperedTo: [],
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
            },
        ],
        originalMessage: {
            lastModified: DateUtils.addMillisecondsFromDateTime(currentTime, 1),
            transactionID,
        },
        person: [
            {
                text: CONST.DISPLAY_NAME.EXPENSIFY_CONCIERGE,
                type: 'TEXT',
            },
        ],
        reportActionID,
        shouldShow: true,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };
}

/**
 * Builds an optimistic modified expense action with a randomly generated reportActionID.
 */
function buildOptimisticModifiedExpenseReportAction(
    transactionThread: OnyxInputOrEntry<Report>,
    oldTransaction: OnyxInputOrEntry<Transaction>,
    transactionChanges: TransactionChanges,
    isFromExpenseReport: boolean,
    policy: OnyxInputOrEntry<Policy>,
    delegateAccountIDParam: number | undefined,
    updatedTransaction?: OnyxInputOrEntry<Transaction>,
    allowNegative = false,
    actorAccountID = deprecatedCurrentUserAccountID,
): OptimisticModifiedExpenseReportAction {
    const isConcierge = actorAccountID === CONST.ACCOUNT_ID.CONCIERGE;
    const originalMessage = getModifiedExpenseOriginalMessage(oldTransaction, transactionChanges, isFromExpenseReport, policy, updatedTransaction, allowNegative);
    // Expense edits can arrive without updating the report's lastVisibleActionCreated, so also check the loaded actions.
    const latestActionCreated = transactionThread?.reportID ? getLastVisibleAction(transactionThread.reportID)?.created : undefined;
    const lastActionCreated = (latestActionCreated ?? '') > (transactionThread?.lastVisibleActionCreated ?? '') ? latestActionCreated : transactionThread?.lastVisibleActionCreated;

    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
        actorAccountID,
        automatic: false,
        avatar: isConcierge ? getDefaultAvatarURL({accountID: CONST.ACCOUNT_ID.CONCIERGE, accountEmail: CONST.EMAIL.CONCIERGE}) : getCurrentUserAvatar(),
        created: getServerAnchoredDBTime('', lastActionCreated),
        isAttachmentOnly: false,
        message: [
            {
                // Currently we are composing the message from the originalMessage and message is only used in OldDot and not in the App
                text: isConcierge ? CONST.DISPLAY_NAME.EXPENSIFY_CONCIERGE : 'You',
                style: 'strong',
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            },
        ],
        originalMessage,
        person: [
            {
                style: 'strong',
                text: isConcierge ? CONST.DISPLAY_NAME.EXPENSIFY_CONCIERGE : (getPersonalDetail(actorAccountID)?.displayName ?? String(actorAccountID)),
                type: 'TEXT',
            },
        ],
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        reportActionID: rand64(),
        reportID: transactionThread?.reportID,
        shouldShow: true,
        delegateAccountID: delegateAccountIDParam,
    };
}

/**
 * Builds an optimistic "added a receipt" action that shares its ID with the server action.
 *
 * @param created Shared clock sample so a replacement can order the removal first.
 * @param reportActionID Pre-generated so a retry updates this action instead of posting another.
 */
function buildOptimisticReceiptAddedAction(
    reportID: string | undefined,
    transactionID: string,
    currentUserAccountID: number,
    currentUserDisplayName: string | undefined,
    currentUserAvatar: AvatarSource | undefined,
    delegateAccountID: number | undefined,
    created?: string,
    reportActionID: string = rand64(),
): OptimisticModifiedExpenseReportAction {
    return buildOptimisticReceiptAuditAction(
        reportID,
        transactionID,
        currentUserAccountID,
        currentUserDisplayName,
        currentUserAvatar,
        delegateAccountID,
        'receiptAdded',
        created,
        reportActionID,
    );
}

/**
 * Builds an optimistic "removed a receipt" action that shares its ID with the server action.
 *
 * @param created Set slightly earlier so a replacement shows the removal first.
 * @param reportActionID Pre-generated so a retry updates this action instead of posting another.
 */
function buildOptimisticReceiptRemovedAction(
    reportID: string | undefined,
    transactionID: string,
    currentUserAccountID: number,
    currentUserDisplayName: string | undefined,
    currentUserAvatar: AvatarSource | undefined,
    delegateAccountID: number | undefined,
    created?: string,
    reportActionID: string = rand64(),
): OptimisticModifiedExpenseReportAction {
    return buildOptimisticReceiptAuditAction(
        reportID,
        transactionID,
        currentUserAccountID,
        currentUserDisplayName,
        currentUserAvatar,
        delegateAccountID,
        'receiptRemoved',
        created,
        reportActionID,
    );
}

function buildOptimisticReceiptAuditAction(
    reportID: string | undefined,
    transactionID: string,
    currentUserAccountID: number,
    currentUserDisplayName: string | undefined,
    currentUserAvatar: AvatarSource | undefined,
    delegateAccountID: number | undefined,
    changeKey: 'receiptAdded' | 'receiptRemoved',
    created: string = DateUtils.getDBTime(),
    reportActionID: string = rand64(),
): OptimisticModifiedExpenseReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
        actorAccountID: currentUserAccountID,
        automatic: false,
        avatar: currentUserAvatar,
        created,
        isAttachmentOnly: false,
        originalMessage: {
            transactionID,
            [changeKey]: true,
        },
        message: [
            {
                // The App builds the text from originalMessage, so this text is only used by OldDot.
                text: changeKey === 'receiptAdded' ? 'You added a receipt' : 'You removed a receipt',
                style: 'strong',
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            },
        ],
        person: [
            {
                style: 'strong',
                text: currentUserDisplayName ?? String(currentUserAccountID),
                type: 'TEXT',
            },
        ],
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        reportActionID,
        reportID,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Updates a report preview action that exists for an IOU report.
 *
 * @param [comment] - User comment for the IOU.
 * @param [transaction] - optimistic newest transaction of a report preview
 *
 */
function updateReportPreview(
    iouReport: OnyxEntry<Report>,
    reportPreviewAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>,
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'],
    isPayRequest = false,
    comment = '',
    transaction?: OnyxEntry<Transaction>,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> {
    const hasReceipt = hasReceiptTransactionUtils(transaction);
    const recentReceiptTransactions = reportPreviewAction?.childRecentReceiptTransactionIDs ?? {};
    const transactionsToKeep = getRecentTransactions(recentReceiptTransactions);
    const previousTransactionsArray = Object.entries(recentReceiptTransactions ?? {}).map(([key, value]) => (transactionsToKeep.includes(key) ? {[key]: value} : null));
    const previousTransactions: Record<string, string> = {};

    for (const obj of previousTransactionsArray) {
        for (const key in obj) {
            if (obj) {
                previousTransactions[key] = obj[key];
            }
        }
    }

    const message = getReportPreviewReportActionMessage({reportOrID: iouReport, iouReportAction: reportPreviewAction}, getCurrencyDecimals);
    const originalMessage = getOriginalMessage(reportPreviewAction);
    return {
        ...reportPreviewAction,
        message: [
            {
                html: message,
                text: message,
                isEdited: false,
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
            },
        ],
        childLastMoneyRequestComment: comment || reportPreviewAction?.childLastMoneyRequestComment,
        childLastActorAccountID: isPayRequest ? reportPreviewAction?.childLastActorAccountID : deprecatedCurrentUserAccountID,
        childMoneyRequestCount: (reportPreviewAction?.childMoneyRequestCount ?? 0) + (isPayRequest ? 0 : 1),
        childRecentReceiptTransactionIDs: hasReceipt
            ? {
                  ...(transaction && {[transaction.transactionID]: transaction?.created}),
                  ...previousTransactions,
              }
            : recentReceiptTransactions,
        // As soon as we add a transaction without a receipt to the report, it will have ready expenses,
        // so we remove the whisper
        originalMessage: originalMessage
            ? {
                  ...originalMessage,
                  whisperedTo: hasReceipt ? originalMessage.whisperedTo : [],
                  linkedReportID: originalMessage.linkedReportID,
              }
            : undefined,
    };
}

function buildOptimisticTaskReportAction(
    taskReportID: string,
    actionName: typeof CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED | typeof CONST.REPORT.ACTIONS.TYPE.TASK_REOPENED | typeof CONST.REPORT.ACTIONS.TYPE.TASK_CANCELLED,
    delegateAccountID: number | undefined,
    message = '',
    actorAccountID = deprecatedCurrentUserAccountID,
    createdOffset = 0,
): OptimisticTaskReportAction {
    const originalMessage = {
        taskReportID,
        type: actionName,
        text: message,
        html: message,
        whisperedTo: [],
    };
    // Onboarding callers that pass undefined still get the copilot from the module-level delegateEmail.
    // Part 19 of https://github.com/Expensify/App/issues/66425 threads the value to them and removes this fallback.
    const effectiveDelegateAccountID = delegateAccountID ?? (delegateEmail ? getPersonalDetailByEmail(delegateEmail)?.accountID : undefined);

    // Derive the avatar/person from the actor rather than the current user: onboarding tasks are completed as a
    // side effect by Concierge (or the assigned guide), so `actorAccountID` is not always the current user.
    const actorPersonalDetails = getPersonalDetail(actorAccountID);

    return {
        actionName,
        actorAccountID,
        automatic: false,
        avatar: actorPersonalDetails?.avatar,
        isAttachmentOnly: false,
        originalMessage,
        message: [
            {
                text: message,
                taskReportID,
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            },
        ],
        person: [
            {
                style: 'strong',
                text: actorPersonalDetails?.displayName ?? String(deprecatedCurrentUserAccountID),
                type: 'TEXT',
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
        created: getDBTimeWithSkew(Date.now() + createdOffset),
        isFirstItem: false,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        delegateAccountID: effectiveDelegateAccountID,
    };
}

function isWorkspaceChat(chatType: string) {
    return chatType === CONST.REPORT.CHAT_TYPE.POLICY_ADMINS || chatType === CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE || chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT;
}

/**
 * Builds an optimistic chat report with a randomly generated reportID and as much information as we currently have
 */
type BuildOptimisticChatReportParams = {
    participantList: number[];
    reportName?: string;
    chatType?: ValueOf<typeof CONST.REPORT.CHAT_TYPE>;
    policyID?: string;
    ownerAccountID?: number;
    isOwnPolicyExpenseChat?: boolean;
    oldPolicyName?: string;
    visibility?: ValueOf<typeof CONST.REPORT.VISIBILITY>;
    writeCapability?: ValueOf<typeof CONST.REPORT.WRITE_CAPABILITIES>;
    notificationPreference?: NotificationPreference;
    parentReportActionID?: string;
    parentReportID?: string;
    description?: string;
    avatarUrl?: string;
    optimisticReportID?: string;
    isPinned?: boolean;
    chatReportID?: string;
    // TODO: This'll be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66412
    currentUserAccountID?: number;
};

function buildOptimisticChatReport({
    participantList,
    reportName = CONST.REPORT.DEFAULT_REPORT_NAME,
    chatType,
    policyID = CONST.POLICY.OWNER_EMAIL_FAKE,
    ownerAccountID = CONST.REPORT.OWNER_ACCOUNT_ID_FAKE,
    isOwnPolicyExpenseChat = false,
    oldPolicyName = '',
    visibility,
    writeCapability,
    notificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
    parentReportActionID = '',
    parentReportID = undefined,
    description = '',
    avatarUrl = '',
    optimisticReportID = '',
    isPinned = false,
    chatReportID = undefined,
    currentUserAccountID = deprecatedCurrentUserAccountID,
}: BuildOptimisticChatReportParams): OptimisticChatReport {
    const isWorkspaceChatType = chatType && isWorkspaceChat(chatType);
    const participants = participantList.reduce((reportParticipants: Participants, accountID: number) => {
        const participant: ReportParticipant = {
            notificationPreference,
            ...(!isWorkspaceChatType && {role: accountID === currentUserAccountID ? CONST.REPORT.ROLE.ADMIN : CONST.REPORT.ROLE.MEMBER}),
        };
        // eslint-disable-next-line no-param-reassign
        reportParticipants[accountID] = participant;
        return reportParticipants;
    }, {} as Participants);

    const currentTime = DateUtils.getDBTime();
    const optimisticChatReport: OptimisticChatReport = {
        type: CONST.REPORT.TYPE.CHAT,
        chatType,
        isOwnPolicyExpenseChat,
        isPinned,
        lastActorAccountID: 0,
        lastMessageHtml: '',
        lastMessageText: undefined,
        lastReadTime: currentTime,
        lastVisibleActionCreated: currentTime,
        oldPolicyName,
        ownerAccountID: ownerAccountID || CONST.REPORT.OWNER_ACCOUNT_ID_FAKE,
        parentReportActionID,
        parentReportID,
        participants,
        policyID,
        reportID: optimisticReportID || generateReportID(),
        reportName,
        stateNum: 0,
        statusNum: 0,
        visibility,
        description,
        writeCapability,
        avatarUrl,
        chatReportID,
    };

    if (chatType === CONST.REPORT.CHAT_TYPE.INVOICE) {
        // TODO: update to support workspace as an invoice receiver when workspace-to-workspace invoice room implemented
        optimisticChatReport.invoiceReceiver = {
            type: 'individual',
            accountID: participantList.at(0) ?? -1,
        };
    }

    return optimisticChatReport;
}

function buildOptimisticGroupChatReport(
    participantAccountIDs: number[],
    reportName: string,
    avatarUri: string,
    currentUserAccountID: number,
    optimisticReportID?: string,
    notificationPreference?: NotificationPreference,
) {
    return buildOptimisticChatReport({
        participantList: participantAccountIDs,
        reportName,
        chatType: CONST.REPORT.CHAT_TYPE.GROUP,
        notificationPreference,
        avatarUrl: avatarUri,
        optimisticReportID,
        currentUserAccountID,
    });
}

type BuildOptimisticCreatedReportActionParams = {
    emailCreatingAction: string;
    created?: string;
    optimisticReportActionID?: string;
    // TODO: currentUserAccountID, currentUserDisplayName, currentUserEmail, currentUserAvatar will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66412
    currentUserAccountID?: number;
    currentUserDisplayName?: string;
    currentUserEmail?: string;
    currentUserAvatar?: AvatarSource;
};

/**
 * Returns the necessary reportAction onyx data to indicate that the chat has been created optimistically
 */
function buildOptimisticCreatedReportAction({
    emailCreatingAction,
    created = DateUtils.getDBTime(),
    optimisticReportActionID,
    currentUserAccountID,
    currentUserDisplayName,
    currentUserEmail,
    currentUserAvatar,
}: BuildOptimisticCreatedReportActionParams): OptimisticCreatedReportAction {
    return {
        reportActionID: optimisticReportActionID ?? rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.CREATED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: currentUserAccountID ?? deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: emailCreatingAction,
            },
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: ' created this report',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: currentUserDisplayName ?? currentUserEmail ?? getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: currentUserAvatar ?? getCurrentUserAvatar(),
        created,
        shouldShow: true,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the room has been renamed
 */
function buildOptimisticRenamedRoomReportAction(newName: string, oldName: string): OptimisticRenamedReportAction {
    const now = DateUtils.getDBTime();
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.RENAMED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: 'You',
            },
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: ` renamed this report. New title is '${newName}' (previously '${oldName}').`,
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        originalMessage: {
            oldName,
            newName,
            html: `Room renamed to ${newName}`,
            lastModified: now,
        },
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created: now,
        shouldShow: true,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the room description has been updated
 */
function buildOptimisticRoomDescriptionUpdatedReportAction(description: string, accountIDToName?: Record<string, string>): OptimisticRoomDescriptionUpdatedReportAction {
    const now = DateUtils.getDBTime();
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: description ? `set the room description to: ${Parser.htmlToText(description, {accountIDToName})}` : 'cleared the room description',
                html: description ? `<muted-text>set the room description to: ${description}</muted-text>` : '<muted-text>cleared the room description</muted-text>',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        originalMessage: {
            description,
            lastModified: now,
        },
        created: now,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the room avatar has been updated
 */
function buildOptimisticRoomAvatarUpdatedReportAction(avatarURL: string): OptimisticRoomAvatarUpdatedReportAction {
    const now = DateUtils.getDBTime();
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: avatarURL ? `changed the room avatar` : 'removed the room avatar',
                html: avatarURL ? `<muted-text>changed the room avatar</muted-text>` : '<muted-text>removed the room avatar</muted-text>',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        originalMessage: {
            avatarURL,
            lastModified: now,
        },
        created: now,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been put on hold optimistically
 * @param [created] - Action created time
 */
function buildOptimisticHoldReportAction(delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticHoldReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.HOLD,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'held this expense',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been put on hold optimistically
 * @param [created] - Action created time
 */
function buildOptimisticHoldReportActionComment(comment: string, delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticHoldReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: comment,
                html: comment, // as discussed on https://github.com/Expensify/App/pull/39452 we will not support HTML for now
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been removed from hold optimistically
 * @param [created] - Action created time
 */
function buildOptimisticUnHoldReportAction(delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticHoldReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.UNHOLD,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'unheld this expense',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

function buildOptimisticRetractedReportAction(delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticRetractedReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.RETRACTED,
        actorAccountID: deprecatedCurrentUserAccountID,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: 'retracted',
                html: `<muted-text>retracted</muted-text>`,
            },
        ],
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

function buildOptimisticReopenedReportAction(created = DateUtils.getDBTime()): OptimisticReopenedReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.REOPENED,
        actorAccountID: deprecatedCurrentUserAccountID,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: 'reopened',
                html: '<muted-text>reopened</muted-text>',
            },
        ],
        person: [
            {
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
    };
}

function buildOptimisticEditedTaskFieldReportAction({title, description}: Task, delegateAccountID: number | undefined): OptimisticEditedTaskReportAction {
    // We do not modify title & description in one request, so we need to create a different optimistic action for each field modification
    let field = '';
    let value = '';
    if (title !== undefined) {
        field = 'task title';
        value = title;
    } else if (description !== undefined) {
        field = 'description';
        value = description;
    }

    let changelog = 'edited this task';
    if (field && value) {
        changelog = `updated the ${field} to ${value}`;
    } else if (field) {
        changelog = `removed the ${field}`;
    }

    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.TASK_EDITED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: changelog,
                html: getParsedComment(changelog, undefined, undefined, title !== undefined ? [...CONST.TASK_TITLE_DISABLED_RULES] : undefined),
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        shouldShow: false,
        delegateAccountID,
    };
}

function buildOptimisticCardAssignedReportAction(assigneeAccountID: number, currentUserAccountID: number): OptimisticCardAssignedReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED,
        actorAccountID: currentUserAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        originalMessage: {assigneeAccountID, cardID: -1},
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, text: '', html: ''}],
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
    };
}

function buildOptimisticChangedTaskAssigneeReportAction(
    assigneeAccountID: number,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
): OptimisticEditedTaskReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.TASK_EDITED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: currentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: `assigned to ${getDisplayNameForParticipant({accountID: assigneeAccountID, formatPhoneNumber})}`,
                html: `assigned to <mention-user accountID="${assigneeAccountID}"/>`,
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        shouldShow: false,
        delegateAccountID,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that a chat has been archived
 *
 * @param reason - A reason why the chat has been archived
 */
function buildOptimisticClosedReportAction(
    emailClosingReport: string,
    policyName: string,
    currentUserAccountID: number,
    reason: ValueOf<typeof CONST.REPORT.ARCHIVE_REASON> = CONST.REPORT.ARCHIVE_REASON.DEFAULT,
): OptimisticClosedReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.CLOSED,
        actorAccountID: currentUserAccountID,
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: emailClosingReport,
            },
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: ' closed this report',
            },
        ],
        originalMessage: {
            policyName,
            reason,
        },
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
    };
}

/**
 * Returns an optimistic Dismissed Violation Report Action. Use the originalMessage customize this to the type of
 * violation being dismissed.
 */
function buildOptimisticDismissedViolationReportAction(
    originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION>['originalMessage'],
): OptimisticDismissedViolationReportAction {
    let text = '';
    // An unknown violation or reason gets empty text instead of throwing
    if (originalMessage && hasOwnKey(CONST.VIOLATION_DISMISSAL, originalMessage.violationName)) {
        const reasonTexts = CONST.VIOLATION_DISMISSAL[originalMessage.violationName];
        if (hasOwnKey(reasonTexts, originalMessage.reason)) {
            text = reasonTexts[originalMessage.reason];
        }
    }
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION,
        actorAccountID: deprecatedCurrentUserAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text,
            },
        ],
        originalMessage,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
    };
}

function buildOptimisticResolvedDuplicatesReportAction(): OptimisticDismissedViolationReportAction {
    return {
        actionName: CONST.REPORT.ACTIONS.TYPE.RESOLVED_DUPLICATES,
        actorAccountID: deprecatedCurrentUserAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'resolved the duplicate',
            },
        ],
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        reportActionID: rand64(),
        shouldShow: true,
    };
}

/**
 * Builds the report action for a change of approver. Pass isReassignment when the new approver replaces the
 * report's current one instead of being added to the workflow, so the message names the skipped approver.
 * Pass isFinalApprover when the new approver bypasses the remaining approvers in the chain, so the message
 * calls them the final approver.
 */
function buildOptimisticChangeApproverReportAction(
    managerID: number,
    actorAccountID: number,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    isReassignment = false,
    previousApproverID?: number,
    isFinalApprover?: boolean,
): OptimisticChangedApproverReportAction {
    const created = DateUtils.getDBTime();
    const newApproverName = getDisplayNameForParticipant({accountID: managerID, formatPhoneNumber});
    let text = `changed the ${isFinalApprover ? 'final ' : ''}approver to ${newApproverName}`;
    let html = `changed the ${isFinalApprover ? 'final ' : ''}approver to <mention-user accountID="${managerID}"/>`;
    if (isReassignment && previousApproverID) {
        text += `, skipped ${getDisplayNameForParticipant({accountID: previousApproverID, formatPhoneNumber})}`;
        html += `, skipped <mention-user accountID="${previousApproverID}"/>`;
    }
    const mentionedAccountIDs = [managerID];
    if (isReassignment && previousApproverID && previousApproverID !== managerID) {
        mentionedAccountIDs.push(previousApproverID);
    }
    return {
        actionName: managerID === actorAccountID ? CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL : CONST.REPORT.ACTIONS.TYPE.REROUTE,
        actorAccountID,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text,
                html,
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        originalMessage: {
            lastModified: created,
            mentionedAccountIDs,
            isFinalApprover,
            ...(isReassignment ? {isReassignment: true, previousApproverID} : {}),
        },
        shouldShow: false,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        isOptimisticAction: true,
        reportActionID: rand64(),
    };
}

function buildOptimisticAnnounceChat(policyID: string, accountIDs: number[], currentUserAccountID: number | undefined): OptimisticAnnounceChat {
    const announceReport = getRoom(CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE, policyID);
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(policyID);
    const announceRoomOnyxData: AnnounceRoomOnyxData = {
        onyxOptimisticData: [],
        onyxSuccessData: [],
        onyxFailureData: [],
    };

    // Do not create #announce room if the room already exists or if there are less than 3 participants in workspace
    if (accountIDs.length < 3 || announceReport) {
        return {
            announceChatReportID: '',
            announceChatReportActionID: '',
            announceChatData: announceRoomOnyxData,
        };
    }

    const announceChatData = buildOptimisticChatReport({
        participantList: accountIDs,
        reportName: CONST.REPORT.WORKSPACE_CHAT_ROOMS.ANNOUNCE,
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE,
        policyID,
        ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
        oldPolicyName: policy?.name,
        writeCapability: CONST.REPORT.WRITE_CAPABILITIES.ADMINS,
        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
        currentUserAccountID,
    });

    const announceCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.POLICY.OWNER_EMAIL_FAKE});
    announceRoomOnyxData.onyxOptimisticData.push(
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${announceChatData.reportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...announceChatData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_DRAFT}${announceChatData.reportID}`,
            value: null,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${announceChatData.reportID}`,
            value: {
                [announceCreatedAction.reportActionID]: announceCreatedAction,
            },
        },
    );
    announceRoomOnyxData.onyxSuccessData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${announceChatData.reportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${announceChatData.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${announceChatData.reportID}`,
            value: {
                [announceCreatedAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    );
    announceRoomOnyxData.onyxFailureData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${announceChatData.reportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
                pendingAction: null,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${announceChatData.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${announceChatData.reportID}`,
            value: {
                [announceCreatedAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    );
    return {
        announceChatReportID: announceChatData.reportID,
        announceChatReportActionID: announceCreatedAction.reportActionID,
        announceChatData: announceRoomOnyxData,
    };
}

// TODO: currentUserEmail will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
/**
 * Returns true if the admin room should be pinned by default for the current user.
 * Admin rooms are pinned by default for all users except for track users, Submit workspaces, Expensify Team members, and users who own a paid policy.
 * Track and Submit workspaces keep #admins hidden and unpinned until a second member joins.
 */
function shouldPinAdminRoomByDefault(currentUserEmail?: string, hasOwnedPaidPolicy = false, engagementChoice?: OnboardingPurpose, policyType?: ValueOf<typeof CONST.POLICY.TYPE>) {
    if (isTrackOnboardingChoice(engagementChoice) || policyType === CONST.POLICY.TYPE.SUBMIT) {
        return false;
    }

    return !isExpensifyTeam(currentUserEmail ?? deprecatedCurrentUserEmail) && !hasOwnedPaidPolicy;
}

function buildOptimisticWorkspaceChats(
    policyID: string,
    policyName: string,
    currentUserAccountID: number | undefined,
    currentUserEmail: string | undefined,
    expenseReportId?: string,
    hasOwnedPaidPolicy?: boolean,
    engagementChoice?: OnboardingPurpose,
    policyType?: ValueOf<typeof CONST.POLICY.TYPE>,
): OptimisticWorkspaceChats {
    const pendingChatMembers = getPendingChatMembers(currentUserAccountID ? [currentUserAccountID] : [], [], CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);
    const adminsChatData = {
        ...buildOptimisticChatReport({
            participantList: currentUserAccountID ? [currentUserAccountID] : [],
            reportName: CONST.REPORT.WORKSPACE_CHAT_ROOMS.ADMINS,
            chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS,
            policyID,
            ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
            oldPolicyName: policyName,
            // The server hides #admins on a new Submit workspace until a second admin joins.
            notificationPreference: policyType === CONST.POLICY.TYPE.SUBMIT ? CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN : undefined,
            isPinned: shouldPinAdminRoomByDefault(currentUserEmail, hasOwnedPaidPolicy, engagementChoice, policyType),
            currentUserAccountID,
        }),
    };
    const adminsChatReportID = adminsChatData.reportID;
    const adminsCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.POLICY.OWNER_EMAIL_FAKE});
    const adminsReportActionData = {
        [adminsCreatedAction.reportActionID]: adminsCreatedAction,
    };

    const expenseChatData = buildOptimisticChatReport({
        participantList: currentUserAccountID ? [currentUserAccountID] : [],
        reportName: '',
        chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
        policyID,
        ownerAccountID: currentUserAccountID,
        isOwnPolicyExpenseChat: true,
        oldPolicyName: policyName,
        optimisticReportID: expenseReportId,
        currentUserAccountID,
    });

    const expenseChatReportID = expenseChatData.reportID;
    const expenseReportCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserEmail ?? ''});
    const expenseReportActionData = {
        [expenseReportCreatedAction.reportActionID]: expenseReportCreatedAction,
    };

    return {
        adminsChatReportID,
        adminsChatData,
        adminsReportActionData,
        adminsCreatedReportActionID: adminsCreatedAction.reportActionID,
        expenseChatReportID,
        expenseChatData,
        expenseReportActionData,
        expenseCreatedReportActionID: expenseReportCreatedAction.reportActionID,
        pendingChatMembers,
    };
}

/**
 * Builds an optimistic Task Report with a randomly generated reportID
 *
 * @param ownerAccountID - Account ID of the person generating the Task.
 * @param assigneeAccountID - AccountID of the other person participating in the Task.
 * @param parentReportID - Report ID of the chat where the Task is.
 * @param title - Task title.
 * @param description - Task description.
 * @param policyID - PolicyID of the parent report
 * @param parentChatType - Chat type of the parent report.
 */

function buildOptimisticTaskReport(
    ownerAccountID: number,
    parentReportID: string,
    assigneeAccountID = 0,
    title?: string,
    description?: string,
    policyID: string = CONST.POLICY.OWNER_EMAIL_FAKE,
    notificationPreference: NotificationPreference = CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
    parentChatType?: ValueOf<typeof CONST.REPORT.CHAT_TYPE>,
): OptimisticTaskReport {
    const participants: Participants = {
        [ownerAccountID]: {
            notificationPreference,
        },
    };

    if (assigneeAccountID) {
        participants[assigneeAccountID] = {notificationPreference};
    }

    return {
        reportID: generateReportID(),
        created: DateUtils.getDBTime(),
        reportName: getParsedComment(title ?? '', undefined, undefined, [...CONST.TASK_TITLE_DISABLED_RULES]),
        description: getParsedComment(description ?? '', {}),
        ownerAccountID,
        participants,
        managerID: assigneeAccountID,
        type: CONST.REPORT.TYPE.TASK,
        // Only #admins tasks inherit chatType for Concierge routing.
        // Task reports are not expense chats, so we do not inherit policyExpenseChat (or other chat types).
        ...(parentChatType === CONST.REPORT.CHAT_TYPE.POLICY_ADMINS && {chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS}),
        parentReportID,
        policyID,
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
        lastVisibleActionCreated: DateUtils.getDBTime(),
        hasParentAccess: true,
    };
}

/**
 * Builds an optimistic EXPORTED_TO_INTEGRATION report action
 *
 * @param integration - The connectionName of the integration
 * @param markedManually - Whether the integration was marked as manually exported
 * @param exportLabel - The canonical label stored in the export action
 */
function buildOptimisticExportIntegrationAction(
    integration: ConnectionName,
    markedManually = false,
    exportLabel: string = CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY[integration],
): OptimisticExportIntegrationAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created: DateUtils.getDBTime(),
        shouldShow: true,
        originalMessage: {
            label: exportLabel,
            lastModified: DateUtils.getDBTime(),
            markedManually,
            inProgress: true,
        },
    };
}

/**
 * A helper method to create transaction thread
 *
 * @param reportAction - the parent IOU report action from which to create the thread
 * @param moneyRequestReport - the report which the report action belongs to
 */
function buildTransactionThread(
    reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>,
    moneyRequestReport: OnyxEntry<Report>,
    currentUserAccountID: number,
    existingTransactionThreadReportID?: string,
    optimisticTransactionThreadReportID?: string,
): OptimisticChatReport {
    const participantAccountIDs = [...new Set([currentUserAccountID, Number(reportAction?.actorAccountID)])].filter(Boolean);
    const existingTransactionThreadReport = getReportOrDraftReport({reportID: existingTransactionThreadReportID, reportDraft: {}});

    if (existingTransactionThreadReportID && existingTransactionThreadReport) {
        return {
            ...existingTransactionThreadReport,
            parentReportActionID: reportAction?.reportActionID,
            parentReportID: moneyRequestReport?.reportID,
            chatReportID: moneyRequestReport?.reportID,
            reportName: CONST.REPORT.DEFAULT_REPORT_NAME,
            policyID: moneyRequestReport?.policyID,
        };
    }

    return buildOptimisticChatReport({
        participantList: participantAccountIDs,
        reportName: CONST.REPORT.DEFAULT_REPORT_NAME,
        policyID: moneyRequestReport?.policyID,
        ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
        parentReportActionID: reportAction?.reportActionID,
        parentReportID: moneyRequestReport?.reportID,
        optimisticReportID: optimisticTransactionThreadReportID,
        chatReportID: moneyRequestReport?.reportID,
        currentUserAccountID,
    });
}

/**
 * Build optimistic expense entities:
 *
 * 1. CREATED action for the chatReport
 * 2. CREATED action for the iouReport
 * 3. IOU action for the iouReport linked to the transaction thread via `childReportID`
 * 4. Transaction Thread linked to the IOU action via `parentReportActionID`
 * 5. CREATED action for the Transaction Thread
 */
function buildOptimisticMoneyRequestEntities(
    optimisticMoneyRequestEntities: OptimisticMoneyRequestEntitiesWithoutTransactionThreadFlag,
): [OptimisticCreatedReportAction, OptimisticCreatedReportAction, OptimisticIOUReportAction, OptimisticChatReport, OptimisticCreatedReportAction | null];
function buildOptimisticMoneyRequestEntities(
    optimisticMoneyRequestEntities: OptimisticMoneyRequestEntitiesWithTransactionThreadFlag,
): [OptimisticCreatedReportAction, OptimisticCreatedReportAction, OptimisticIOUReportAction, OptimisticChatReport | undefined, OptimisticCreatedReportAction | null];
function buildOptimisticMoneyRequestEntities({
    iouReport,
    type,
    amount,
    currency,
    comment,
    payeeEmail,
    participants,
    transactionID,
    paymentType,
    isSettlingUp = false,
    isSendMoneyFlow = false,
    isOwnPolicyExpenseChat = false,
    isPersonalTrackingExpense,
    existingTransactionThreadReportID,
    linkedTrackedExpenseReportAction,
    optimisticCreatedReportActionID,
    optimisticIOUCreatedReportActionID,
    shouldGenerateTransactionThreadReport = true,
    reportActionID,
    currentUserAccountID,
    delegateAccountIDParam,
    getCurrencyDecimals,
}: OptimisticMoneyRequestEntities): [
    OptimisticCreatedReportAction,
    OptimisticCreatedReportAction,
    OptimisticIOUReportAction,
    OptimisticChatReport | undefined,
    OptimisticCreatedReportAction | null,
] {
    const createdActionForChat = buildOptimisticCreatedReportAction({emailCreatingAction: payeeEmail, optimisticReportActionID: optimisticCreatedReportActionID});

    // The `CREATED` action must be optimistically generated before the IOU action so that it won't appear after the IOU action in the chat.
    const iouActionCreationTime = DateUtils.getDBTime();
    const createdActionForIOUReport = buildOptimisticCreatedReportAction({
        emailCreatingAction: payeeEmail,
        created: DateUtils.subtractMillisecondsFromDateTime(iouActionCreationTime, 1),
        optimisticReportActionID: optimisticIOUCreatedReportActionID,
    });

    const iouAction = buildOptimisticIOUReportAction({
        type,
        amount,
        currency,
        comment,
        participants,
        getCurrencyDecimals,
        transactionID,
        paymentType,
        iouReportID: iouReport.reportID,
        isPersonalTrackingExpense,
        isSettlingUp,
        isSendMoneyFlow,
        isOwnPolicyExpenseChat,
        created: iouActionCreationTime,
        linkedExpenseReportAction: linkedTrackedExpenseReportAction,
        reportActionID,
        delegateAccountIDParam,
    });

    // Create optimistic transactionThread and the `CREATED` action for it, if existingTransactionThreadReportID is undefined
    const transactionThread = shouldGenerateTransactionThreadReport ? buildTransactionThread(iouAction, iouReport, currentUserAccountID, existingTransactionThreadReportID) : undefined;
    const createdActionForTransactionThread =
        !!existingTransactionThreadReportID || !shouldGenerateTransactionThreadReport ? null : buildOptimisticCreatedReportAction({emailCreatingAction: payeeEmail});

    // The IOU action and the transactionThread are co-dependent as parent-child, so we need to link them together
    iouAction.childReportID = existingTransactionThreadReportID ?? transactionThread?.reportID;

    return [createdActionForChat, createdActionForIOUReport, iouAction, transactionThread, createdActionForTransactionThread];
}

/**
 * Check if the report is empty, meaning it has no visible messages (i.e. only a "created" report action).
 *
 * @param derivedIsEmptyReport Always prefer passing this flag for this report from the report attributes (`useDerivedIsEmptyReport`), i.e.
 *                             `reportAttributes?.[reportID]?.isEmpty`.
 */
function isEmptyReport(report: OnyxEntry<Report>, isReportArchived: boolean | undefined, derivedIsEmptyReport: boolean | undefined): boolean {
    if (!report) {
        return true;
    }
    return derivedIsEmptyReport ?? generateIsEmptyReport(report, isReportArchived);
}

/** The expenses of a report that are loaded in Onyx. */
type LoadedExpenses = {
    /** How many of the report's expenses are loaded */
    count: number;

    /** Whether at least one loaded expense isn't being deleted */
    hasExpenseNotBeingDeleted: boolean;
};

/**
 * Whether a report has no expenses.
 * If some of its expenses are loaded, we go by them, so an expense deleted while offline doesn't count.
 * When they're all being deleted, the report is empty only if at least transactionCount of them are loaded, since an expense that hasn't loaded may still be on it.
 * If none are loaded yet, we can't see them, so the report is empty only when its count and totals are all zero.
 */
function hasNoExpenses(report: Report, loadedExpenseCount: number, hasExpenseNotBeingDeleted: boolean): boolean {
    if (loadedExpenseCount > 0) {
        return !hasExpenseNotBeingDeleted && loadedExpenseCount >= (report.transactionCount ?? 0);
    }
    return !report.transactionCount && !report.total && !report.nonReimbursableTotal;
}

/**
 * Checks if there are any empty open expense reports for a specific policy and user.
 * See `hasNoExpenses` for what counts as empty.
 * This excludes reports that are being deleted or have errors.
 *
 * @param reportIDsWithActiveTransactions - for each report with loaded expenses, how many are loaded and whether at least one of them isn't being deleted. A report missing from it has no loaded expenses.
 */
function hasEmptyReportsForPolicy(
    reports: OnyxCollection<Report> | undefined,
    policyID: string | undefined,
    reportIDsWithActiveTransactions: Record<string, LoadedExpenses>,
    accountID?: number,
): boolean {
    if (!accountID || !policyID || !reports) {
        return false;
    }

    return Object.values(reports).some((report) => {
        if (!report?.reportID || !report.policyID || report.policyID !== policyID || report.ownerAccountID !== accountID) {
            return false;
        }

        if (report.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || report.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || report.errors) {
            return false;
        }

        const isOutstandingExpense =
            report.type === CONST.REPORT.TYPE.EXPENSE &&
            (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) <= CONST.REPORT.STATE_NUM.SUBMITTED &&
            (report.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN) <= CONST.REPORT.STATUS_NUM.SUBMITTED;
        if (!isOutstandingExpense) {
            return false;
        }

        const loadedExpenses = reportIDsWithActiveTransactions[report.reportID];
        return hasNoExpenses(report, loadedExpenses?.count ?? 0, !!loadedExpenses?.hasExpenseNotBeingDeleted);
    });
}

/**
 * Returns a lookup object containing the policy IDs that have empty open expense reports for a specific user.
 * See `hasNoExpenses` for what counts as empty.
 * This excludes reports that are being deleted or have errors.
 */
function getPolicyIDsWithEmptyReportsForAccount(
    reports: OnyxCollection<Report> | undefined,
    accountID: number | undefined,
    reportsTransactionsParam: Record<string, Transaction[]>,
): Record<string, boolean> {
    if (!accountID || !reports) {
        return {};
    }

    const policyLookup: Record<string, boolean> = {};

    for (const report of Object.values(reports)) {
        if (!report?.reportID || !report.policyID || report.ownerAccountID !== accountID) {
            continue;
        }

        if (report.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || report.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || report.errors) {
            continue;
        }

        const isOutstandingExpense =
            report.type === CONST.REPORT.TYPE.EXPENSE &&
            (report.stateNum ?? CONST.REPORT.STATE_NUM.OPEN) <= CONST.REPORT.STATE_NUM.SUBMITTED &&
            (report.statusNum ?? CONST.REPORT.STATUS_NUM.OPEN) <= CONST.REPORT.STATUS_NUM.SUBMITTED;
        if (!isOutstandingExpense) {
            continue;
        }

        const transactions = reportsTransactionsParam[report.reportID] ?? [];
        const hasActiveTransaction = transactions.some((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        if (hasNoExpenses(report, transactions.length, hasActiveTransaction)) {
            policyLookup[report.policyID] = true;
        }
    }

    return policyLookup;
}

/**
 * Check if the report is empty, meaning it has no visible messages (i.e. only a "created" report action).
 * No cache implementation which bypasses derived value check.
 */
function generateIsEmptyReport(report: OnyxEntry<Report>, isReportArchived: boolean | undefined): boolean {
    if (!report) {
        return true;
    }

    if (report.lastMessageText) {
        return false;
    }

    const lastVisibleMessage = getLastVisibleMessage(report.reportID, isReportArchived);
    return !lastVisibleMessage.lastMessageText;
}

/**
 * Mark as unread stores lastReadTime exactly 1ms before the chosen action, so that gap is a deliberate mark
 * even when this device still has the current user as the last actor.
 * A gap that lands on a loaded action is not a mark: reject writes its action at T and the comment at T+1ms, with lastReadTime at T.
 */
function isManualMarkUnreadTime(lastReadTime: string, lastVisibleActionCreated: string | undefined, reportIDs: Array<string | undefined>): boolean {
    const markedActionCreated = DateUtils.addMillisecondsFromDateTime(lastReadTime, 1);
    let hasBoundaryAction = !!lastVisibleActionCreated && lastVisibleActionCreated === markedActionCreated;

    for (const reportID of reportIDs) {
        if (!reportID) {
            continue;
        }
        const actions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
        for (const action of Object.values(actions ?? {})) {
            if (!isActionVisibleForUnreadMark(action)) {
                continue;
            }
            if (action.created === lastReadTime) {
                return false;
            }
            if (action.created === markedActionCreated) {
                hasBoundaryAction = true;
            }
        }
    }
    return hasBoundaryAction;
}

// We need oneTransactionThreadReport to get the correct last visible action created
function isUnread(report: OnyxEntry<Report>, oneTransactionThreadReport: OnyxEntry<Report>, isReportArchived: boolean | undefined, derivedIsEmptyReport: boolean | undefined): boolean {
    if (!report) {
        return false;
    }

    if (isEmptyReport(report, isReportArchived, derivedIsEmptyReport)) {
        return false;
    }

    if (!report.lastReadTime) {
        return true;
    }
    // lastVisibleActionCreated and lastReadTime are both datetime strings and can be compared directly
    const lastVisibleActionCreated = getReportLastVisibleActionCreated(report, oneTransactionThreadReport);
    const reportLastReadTime = report.lastReadTime ?? '';
    const threadLastReadTime = oneTransactionThreadReport?.lastReadTime ?? '';
    const lastReadTime = reportLastReadTime > threadLastReadTime ? reportLastReadTime : threadLastReadTime;
    const lastMentionedTime = report.lastMentionedTime ?? '';

    // If the user was mentioned and the comment got deleted the lastMentionedTime will be more recent than the lastVisibleActionCreated
    const isUnreadFromTimestamp = lastReadTime < (lastVisibleActionCreated ?? '') || lastReadTime < lastMentionedTime;

    const drivingActorAccountID =
        (oneTransactionThreadReport?.lastVisibleActionCreated ?? '') > (report?.lastVisibleActionCreated ?? '') ? oneTransactionThreadReport?.lastActorAccountID : report?.lastActorAccountID;

    // A manual mark-as-unread wins over the "last actor is me" rule, so a report where only the current user has written
    // (e.g. a new thread) still shows as unread. Reading the report moves lastReadTime forward, so this can't stick.
    if (
        isUnreadFromTimestamp &&
        drivingActorAccountID === deprecatedCurrentUserAccountID &&
        !(lastReadTime < lastMentionedTime) &&
        !report.manuallyMarkedUnreadReportActionID &&
        !isManualMarkUnreadTime(lastReadTime, lastVisibleActionCreated, [report.reportID, oneTransactionThreadReport?.reportID])
    ) {
        return false;
    }

    return isUnreadFromTimestamp;
}

// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isIOUOwnedByCurrentUser(report: OnyxEntry<Report>, allReportsDict?: OnyxCollection<Report>, currentUserAccountID?: number): boolean {
    const allAvailableReports = allReportsDict ?? deprecatedAllReports;
    if (!report || !allAvailableReports) {
        return false;
    }

    let reportToLook = report;
    if (report.iouReportID) {
        const iouReport = allAvailableReports[`${ONYXKEYS.COLLECTION.REPORT}${report.iouReportID}`];
        if (iouReport) {
            reportToLook = iouReport;
        }
    }

    return reportToLook.ownerAccountID === (currentUserAccountID ?? deprecatedCurrentUserAccountID);
}

/**
 * Assuming the passed in report is a default room, lets us know whether we can see it or not, based on permissions and
 * the various subsets of users we've allowed to use default rooms.
 */
function canSeeDefaultRoom(report: OnyxEntry<Report>, isDefaultRoomsBetaEnabled: boolean, hasGuidesEmails: boolean, isReportArchived = false): boolean {
    // Include archived rooms
    if (isArchivedNonExpenseReport(report, isReportArchived)) {
        return true;
    }

    // If the room has an assigned guide, it can be seen.
    if (hasGuidesEmails) {
        return true;
    }

    // Include any admins and announce rooms, since only non partner-managed domain rooms are on the beta now.
    if (isAdminRoom(report) || isAnnounceRoom(report)) {
        return true;
    }

    // For all other cases, just check that the user belongs to the default rooms beta
    return isDefaultRoomsBetaEnabled;
}

function canAccessReport(report: OnyxEntry<Report>, isDefaultRoomsBetaEnabled: boolean, hasGuidesEmails: boolean, isReportArchived = false): boolean {
    // We hide default rooms (it's basically just domain rooms now) from people who aren't on the defaultRooms beta.
    if (isDefaultRoom(report) && !canSeeDefaultRoom(report, isDefaultRoomsBetaEnabled, hasGuidesEmails, isReportArchived)) {
        return false;
    }

    if (report?.errorFields?.notFound) {
        return false;
    }

    return true;
}

/** NewDot can't show unsupported report types. Bills count as unsupported for users without the newDotBillPay beta. */
function isUnsupportedReportType(reportType: string | undefined, isBillPayBetaEnabled: boolean): boolean {
    if (reportType === CONST.REPORT.TYPE.BILL) {
        return shouldHideBillReport(reportType, isBillPayBetaEnabled);
    }
    return (Object.values(CONST.REPORT.UNSUPPORTED_TYPE) as string[]).includes(reportType ?? '');
}

function isReportNotFound(report: OnyxEntry<Report>): boolean {
    return !!report?.errorFields?.notFound;
}

/**
 * Check if the report is the parent report of the currently viewed report or at least one child report has report action
 */
function shouldHideReport(
    report: OnyxEntry<Report>,
    currentReportId: string | undefined,
    isReportArchived: boolean | undefined,
    currentUserAccountID: number,
    visibleReportActionsData?: VisibleReportActions,
): boolean {
    const currentReport = getReportOrDraftReport({reportID: currentReportId});
    const parentReport = getParentReport(!isEmptyObject(currentReport) ? currentReport : undefined);
    const reportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`] ?? {};
    const reportID = report?.reportID;
    const canPerformWrite = canUserPerformWriteAction(report, isReportArchived);
    const isChildReportHasComment =
        !!reportID &&
        Object.values(reportActions ?? {})?.some(
            (reportAction) =>
                (reportAction?.childVisibleActionCount ?? 0) > 0 && isReportActionVisible(reportAction, reportID, canPerformWrite, visibleReportActionsData, currentUserAccountID),
        );
    return parentReport?.reportID !== report?.reportID && !isChildReportHasComment;
}

/**
 * Returns the reportID of the first child expense report that has violations under the same policy,
 * or undefined if none found. Used to find the REPORT_PREVIEW action to deep-link to.
 */
// TODO: currentUserEmail will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getViolatingReportIDForRBRInLHN(
    report: OnyxEntry<Report>,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    policy: OnyxEntry<Policy>,
    currentUserEmail?: string,
): string | null {
    // We only show the RBR in the highest level, which is the expense chat
    if (!report || !isPolicyExpenseChat(report)) {
        return null;
    }

    const currentUserLogin = currentUserEmail ?? deprecatedCurrentUserEmail ?? '';

    // We only show the RBR to the submitter
    if (!isCurrentUserSubmitter(report)) {
        return null;
    }
    if (!report.policyID || !deprecatedReportsByPolicyID) {
        return null;
    }

    // If any report has a violation, then it should have a RBR
    const potentialReports = Object.values(deprecatedReportsByPolicyID[report.policyID] ?? {}) ?? [];
    const violatingReport = potentialReports
        // eslint-disable-next-line rulesdir/prefer-locale-compare-from-context
        .sort((a, b) => (a?.created ?? '').localeCompare(b?.created ?? ''))
        .find((potentialReport) => {
            if (!potentialReport) {
                return false;
            }

            // Keeps the RBR in step with Home's "Review X expenses" row.
            if (!isReportEligibleForViolationFix(potentialReport, policy)) {
                return false;
            }
            // Ignore transactions that are already pending deletion (e.g. a reverted split child) so the LHN RBR stays
            // consistent with what the opened report renders, which also filters out DELETE-pending transactions.
            const transactions = getReportTransactions(potentialReport.reportID).filter((transaction) => !isTransactionPendingDelete(transaction));

            const {excludedViolations: excludedViolationNamesForLHN, excludedNotices: excludedNoticeNamesForLHN} = getSubmitterUnfixableViolationNames(potentialReport);

            return (
                !isInvoiceReport(potentialReport) &&
                ViolationsUtils.hasVisibleViolationsForUser(
                    potentialReport,
                    transactionViolations,
                    currentUserLogin,
                    deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID,
                    policy,
                    transactions,
                    excludedViolationNamesForLHN,
                ) &&
                hasViolationOfAnyTypeForRBRInLHN(
                    transactionViolations,
                    deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID,
                    currentUserLogin,
                    transactions,
                    potentialReport,
                    policy,
                    excludedViolationNamesForLHN,
                    excludedNoticeNamesForLHN,
                )
            );
        });
    return violatingReport ? violatingReport.reportID : null;
}

/**
 * Whether any transaction on the report carries a violation that should drive the LHN RBR, checking all three violation
 * types. Names in `excludedViolationNames` are dropped from every type check, so the exclusion holds regardless of which
 * bucket the back end assigns the violation to. Names in `excludedNoticeNames` are dropped from the notice check only.
 * Apart from the name filtering this is the same decision the three separate `hasViolations` /
 * `hasWarningTypeViolations` / `hasNoticeTypeViolationsForRBRInLHN` calls used to make, folded into a single pass over
 * the report transactions.
 */
function hasViolationOfAnyTypeForRBRInLHN(
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    reportTransactions: Transaction[],
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    excludedViolationNames: ViolationName[],
    excludedNoticeNames: ViolationName[],
): boolean {
    return reportTransactions.some((transaction) => {
        const rawViolations = transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction?.transactionID}`];
        if (!rawViolations?.length) {
            return false;
        }
        const violations = excludedViolationNames.length > 0 ? rawViolations.filter((violation) => !excludedViolationNames.includes(violation.name)) : rawViolations;
        if (!violations.length) {
            return false;
        }
        const noticeViolations = excludedNoticeNames.length > 0 ? violations.filter((violation) => !excludedNoticeNames.includes(violation.name)) : violations;
        // This path only runs for reports the current user submitted, so the report owner is the current user.
        return (
            hasViolation(transaction, violations, currentUserEmailParam, currentUserAccountIDParam, report, currentUserEmailParam, policy, true) ||
            hasWarningTypeViolation(transaction, violations, currentUserEmailParam, currentUserAccountIDParam, report, currentUserEmailParam, policy, true) ||
            hasNoticeTypeViolation(transaction, noticeViolations, currentUserEmailParam, currentUserAccountIDParam, report, currentUserEmailParam, policy, true)
        );
    });
}

/**
 * Checks to see if a report contains a violation
 */
function hasViolations(
    reportID: string | undefined,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    shouldShowInReview?: boolean,
    reportTransactions?: Transaction[],
    report?: OnyxEntry<Report>,
    reportOwnerLogin?: string,
    policy?: OnyxEntry<Policy>,
): boolean {
    const transactions = reportTransactions ?? getReportTransactions(reportID);
    return transactions.some((transaction) =>
        hasViolation(transaction, transactionViolations, currentUserEmailParam ?? '', currentUserAccountIDParam, report, reportOwnerLogin, policy, shouldShowInReview),
    );
}

function hasVisibleReportFieldViolations(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
): boolean {
    const areFieldsEnabledForReport = isInvoiceReport(report) ? policy?.areInvoiceFieldsEnabled : policy?.areReportFieldsEnabled;
    if (!report || !policy?.fieldList || !areFieldsEnabledForReport) {
        return false;
    }

    const isGroupPolicyReport = isExpenseReport(report) && isGroupPolicyPolicyUtils(policy);
    if (!isGroupPolicyReport && !isInvoiceReport(report)) {
        return false;
    }

    // We only show the RBR to the submitter for expense reports
    if (isGroupPolicyReport && !isCurrentUserSubmitter(report)) {
        return false;
    }

    // Only open and processing reports show RBR for field violations; a settled report never shows one
    if (!isOpenOrProcessingReport(report)) {
        return false;
    }

    const {fieldsByName} = getReportFieldMaps(report, policy.fieldList, reportNameValuePairs);

    return Object.values(fieldsByName).some((field) => {
        if (!isReportFieldTargetMatchingReport(report, field)) {
            return false;
        }
        if (shouldHideSingleReportField(field)) {
            return false;
        }
        if (isReportFieldDisabledForUser(report, field, policy, currentUserAccountID, rules, reportOwnerLogin, reportManagerLogin, reportActions)) {
            return false;
        }
        return !!getFieldViolation(field, report);
    });
}

/**
 * Checks to see if a report contains a violation of type `warning`
 */
function hasWarningTypeViolations(
    reportID: string | undefined,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    shouldShowInReview?: boolean,
    reportTransactions?: Transaction[],
    report?: OnyxEntry<Report>,
    reportOwnerLogin?: string,
    policy?: OnyxEntry<Policy>,
): boolean {
    const transactions = reportTransactions ?? getReportTransactions(reportID);
    return transactions.some((transaction) =>
        hasWarningTypeViolation(transaction, transactionViolations, currentUserEmailParam ?? '', currentUserAccountIDParam, report, reportOwnerLogin, policy, shouldShowInReview),
    );
}

/**
 * Checks to see if a transaction contains receipt error
 */
function hasReceiptError(transaction: OnyxInputOrEntry<Transaction>): boolean {
    const errors = {
        ...(transaction?.errorFields?.route ?? transaction?.errorFields?.waypoints ?? transaction?.errors),
    };
    const errorEntries = Object.entries(errors ?? {});
    const errorMessages = mapValues(Object.fromEntries(errorEntries), (error) => error);
    return Object.values(errorMessages).some((error) => isReceiptError(error));
}

/**
 * Checks to see if a report contains a violation of type `notice`
 */
function hasNoticeTypeViolations(
    reportID: string | undefined,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    shouldShowInReview: boolean,
    reportTransactions: Transaction[] | undefined,
): boolean {
    const transactions = reportTransactions ?? getReportTransactions(reportID);
    return transactions.some((transaction) =>
        hasNoticeTypeViolation(transaction, transactionViolations, currentUserEmailParam ?? '', currentUserAccountIDParam, undefined, undefined, undefined, shouldShowInReview),
    );
}

/**
 * Checks to see if a report contains any type of violation
 */
function hasAnyViolations(
    reportID: string | undefined,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    reportTransactions?: Transaction[],
    report?: OnyxEntry<Report>,
    policy?: OnyxEntry<Policy>,
) {
    return (
        hasViolations(reportID, transactionViolations, currentUserAccountIDParam, currentUserEmailParam, undefined, reportTransactions, report, undefined, policy) ||
        hasNoticeTypeViolations(reportID, transactionViolations, currentUserAccountIDParam, currentUserEmailParam, true, reportTransactions) ||
        hasWarningTypeViolations(reportID, transactionViolations, currentUserAccountIDParam, currentUserEmailParam ?? '', true, reportTransactions)
    );
}

/**
 * Checks if submission should be blocked due to strict policy rules being enabled and violations present.
 * When a user's domain has "strictly enforce workspace rules" enabled, they cannot submit reports with violations.
 */
function shouldBlockSubmitDueToStrictPolicyRules(
    reportID: string | undefined,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    areStrictPolicyRulesEnabled: boolean,
    currentUserAccountIDParam: number,
    currentUserEmailParam: string,
    reportTransactions?: Transaction[],
    report?: OnyxEntry<Report>,
    policy?: OnyxEntry<Policy>,
) {
    if (!areStrictPolicyRulesEnabled) {
        return false;
    }
    return hasAnyViolations(reportID, transactionViolations, currentUserAccountIDParam, currentUserEmailParam, reportTransactions, report, policy);
}

function shouldBlockSubmitDueToPreventSelfApproval(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    rules: OnyxCollection<Rule>,
    reportOwnerPersonalDetails: PersonalDetails | undefined,
): boolean {
    if (!policy?.preventSelfApproval || !isCurrentUserEffectiveSubmitter(report)) {
        return false;
    }

    const effectiveSubmitterAccountID = getEffectiveSubmitter(report);
    const reportOwnerLogin = reportOwnerPersonalDetails?.login;

    // getNextApproverAccountID scans the approval rules, so it runs only when the checks before it have not decided the result
    const isSubmitterSameAsNextApprover = () => {
        // reportOwnerPersonalDetails belongs to the bill receiver rather than the vendor, so pass undefined to let getAccountIDsByLogins look up the vendor by email.
        if (isBillReport(report)) {
            return getNextApproverAccountID(report, rules, undefined) === effectiveSubmitterAccountID;
        }
        const reportOwnerPersonalDetailsByLogin: PersonalDetailsByLogin = reportOwnerLogin && reportOwnerPersonalDetails ? {[reportOwnerLogin]: reportOwnerPersonalDetails} : {};
        return getNextApproverAccountID(report, rules, reportOwnerPersonalDetailsByLogin) === effectiveSubmitterAccountID;
    };

    if (isOpenExpenseReport(report)) {
        // An open report hasn't been routed to anybody yet, so what matters is who it is about to be submitted to.
        // getNextApproverAccountID answers "who approves after me", which points at somebody else whenever the
        // submitter is the first of several approvers, so it can't detect self-submission on its own.
        return isSubmittingToSelf(policy, report, reportOwnerLogin, rules) || isSubmitterSameAsNextApprover();
    }

    return isProcessingReport(report) && (report?.managerID === effectiveSubmitterAccountID || isSubmitterSameAsNextApprover());
}

/**
 * Whether Submit is blocked because the report's workspace was deleted. Deleting a workspace archives its workspace chat
 * with a POLICY_DELETED close reason but doesn't set archivedDate on the policy, so the archived-policy guard in
 * isSubmitAction doesn't catch it and the backend rejects the submission. Chats archived for other reasons (e.g. the
 * submitter was removed from the workspace) can still submit.
 */
function shouldBlockSubmitDueToDeletedWorkspace(isChatReportArchived: boolean, chatArchiveReason: ValueOf<typeof CONST.REPORT.ARCHIVE_REASON> | undefined): boolean {
    return isChatReportArchived && chatArchiveReason === CONST.REPORT.ARCHIVE_REASON.POLICY_DELETED;
}

type ReportErrorsAndReportActionThatRequiresAttention = {
    errors: ErrorFields;
    reportAction?: OnyxEntry<ReportAction>;
};

function getAllReportActionsErrorsAndReportActionThatRequiresAttention(
    report: OnyxEntry<Report>,
    reportActions: OnyxEntry<ReportActions>,
    allTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
    isReportArchived = false,
    reports?: OnyxCollection<Report>,
): ReportErrorsAndReportActionThatRequiresAttention {
    // The mirrored pay failure lives on a deleted preview, so keep that one or the chat row never gets a red dot
    // and the message below it is unreachable from the LHN.
    const reportActionsArray = Object.values(reportActions ?? {}).filter((action) => !isDeletedAction(action) || isDeletedReportPreviewWithError(action));
    const reportActionErrors: ErrorFields = {};
    let reportAction: OnyxEntry<ReportAction>;

    for (const action of reportActionsArray) {
        const actionErrors = getVisibleReportActionErrors(action);
        if (action && !isEmptyValueObject(actionErrors)) {
            Object.assign(reportActionErrors, actionErrors);

            if (!reportAction) {
                reportAction = action;
            }
        }
    }

    const smartscanErrorAction = isReportArchived ? undefined : getReportActionWithSmartscanError(reportActionsArray, report, allTransactions, currentUserAccountID, reports);
    if (smartscanErrorAction) {
        reportActionErrors.smartscan = getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericSmartscanFailureMessage');
        reportAction = smartscanErrorAction;
    }

    if (!isReportArchived && isReportOwner(report) && report?.statusNum === CONST.REPORT.STATUS_NUM.OPEN) {
        const mostRecentActiveDEWAction = getMostRecentActiveDEWSubmitFailedAction(reportActionsArray);
        if (mostRecentActiveDEWAction) {
            reportActionErrors.dewSubmitFailed = getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericCreateFailureMessage');
            reportAction = mostRecentActiveDEWAction;
        }
    }

    return {
        errors: reportActionErrors,
        reportAction,
    };
}

/**
 * Get an object of error messages keyed by microtime by combining all error objects related to the report.
 */
function getAllReportErrors(
    report: OnyxEntry<Report>,
    reportActions: OnyxEntry<ReportActions>,
    allTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
    policy: OnyxEntry<Policy>,
    isReportArchived = false,
    reports?: OnyxCollection<Report>,
): Errors {
    const reportErrorFields = report?.errorFields ?? {};
    const {errors: reportActionErrors} = getAllReportActionsErrorsAndReportActionThatRequiresAttention(
        report,
        reportActions,
        allTransactions,
        currentUserAccountID,
        isReportArchived,
        reports,
    );

    // All error objects related to the report. Each object in the sources contains error messages keyed by microtime
    const errorSources = {
        ...reportErrorFields,
        ...reportActionErrors,
    };

    if (reportErrorFields.export && !getConnectedIntegration(policy)) {
        delete errorSources.export;
    }

    // Combine all error messages keyed by microtime into one object
    const errorSourcesArray = Object.values(errorSources ?? {});
    const allReportErrors = {};

    for (const errors of errorSourcesArray) {
        if (!isEmptyObject(errors)) {
            Object.assign(allReportErrors, errors);
        }
    }
    return allReportErrors;
}

function getReceiptUploadErrorReason(
    report: Report,
    chatReport: OnyxEntry<Report>,
    reportActions: OnyxEntry<ReportActions>,
    transactions: OnyxCollection<Transaction>,
    // We'll make it required eventually. Refactor issue: https://github.com/Expensify/App/issues/66407
    isOffline?: boolean,
) {
    const parentReportAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
    const transactionThreadReportAction = getOneTransactionThreadReportAction(report, chatReport, reportActions ?? [], isOffline);
    if (transactionThreadReportAction) {
        const transactionID = isMoneyRequestAction(transactionThreadReportAction) ? getOriginalMessage(transactionThreadReportAction)?.IOUTransactionID : undefined;
        const transaction = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        if (hasReceiptError(transaction)) {
            return {
                reason: CONST.RBR_REASONS.HAS_ERRORS,
            };
        }
    }
    const transactionID = getTransactionID(report);
    const transaction = transactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
    if (isTransactionThread(parentReportAction) && hasReceiptError(transaction)) {
        return {
            reason: CONST.RBR_REASONS.HAS_ERRORS,
        };
    }
    return null;
}

/**
 * Returns the report's effective errors for LHN/option-list consumers that key off `reportErrors`.
 * When the child's RBR-worthy state is being propagated up to an accessible parent workspace chat,
 * the per-report pass in `reportAttributes.ts` suppresses the child's `brickRoadStatus`. Mirror that
 * here so consumers that read `reportErrors` directly (`shouldDisplayReportInLHN`, OptionsListUtils
 * `brickRoadIndicator`) don't promote the child's errors into a duplicate RBR — the parent chat row
 * carries the indicator instead.
 */
function getEffectiveReportErrors(attributes: ReportAttributesDerivedValue['reports'][string] | undefined): Errors {
    const isPropagatingToAccessibleParent = !!attributes?.needsParentChatErrorPropagation && !attributes?.brickRoadStatus;
    return isPropagatingToAccessibleParent ? {} : (attributes?.reportErrors ?? {});
}

function hasReportErrorsOtherThanFailedReceipt(
    report: Report,
    chatReport: OnyxEntry<Report>,
    doesReportHaveViolations: boolean,
    transactionViolations: OnyxCollection<TransactionViolation[]>,
    transactions: OnyxCollection<Transaction>,
    isOffline: boolean,
    reportAttributes?: ReportAttributesDerivedValue['reports'],
) {
    const allReportErrors = getEffectiveReportErrors(reportAttributes?.[report?.reportID]);
    const transactionReportActions = getAllReportActions(report.reportID);
    const oneTransactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, transactionReportActions, isOffline);
    let doesTransactionThreadReportHasViolations = false;
    if (oneTransactionThreadReportID) {
        const transactionReport = getReport(oneTransactionThreadReportID, deprecatedAllReports);
        // `transactionReport` is a transaction thread, never a policy expense chat, so the lookup below bails out
        // before it reads the policy. There is nothing meaningful to pass here.
        doesTransactionThreadReportHasViolations = !!transactionReport && !!getViolatingReportIDForRBRInLHN(transactionReport, transactionViolations, undefined);
    }
    return (
        doesTransactionThreadReportHasViolations ||
        doesReportHaveViolations ||
        Object.values(allReportErrors).some((error) => error?.[0] !== translateLocal('iou.error.genericSmartscanFailureMessage')) ||
        !!getReceiptUploadErrorReason(report, chatReport, transactionReportActions, transactions)
    );
}

type ShouldReportBeInOptionListParams = {
    report: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    currentReportId: string | undefined;
    isInFocusMode: boolean;
    isDefaultRoomsBetaEnabled: boolean;

    /** Only the LHN passes this, so bills stay hidden from every other option list */
    isBillPayBetaEnabled?: boolean;
    excludeEmptyChats: boolean;
    doesReportHaveViolations: boolean;
    includeSelfDM?: boolean;
    login?: string;
    currentUserLogin?: string;
    currentUserAccountID: number;
    includeDomainEmail?: boolean;
    isReportArchived: boolean | undefined;
    hasDraftComment: boolean | undefined;
    conciergeReportID: string | undefined;
    /** Pre-computed value from the report attributes. When provided, skips the expensive requiresAttentionFromCurrentUser recomputation. */
    requiresAttention?: boolean;
    /** Needed when `requiresAttention` is not pre-computed: the SUBMIT badge is suppressed when every expense was auto-rejected, which is only knowable from the violations. */
    transactionViolations?: OnyxCollection<TransactionViolations>;
    /** Needed when `requiresAttention` is not pre-computed: an approve already pending in a dynamic external workflow suppresses the green dot. */
    pendingExpenseActionMetadata: OnyxEntry<ReportMetadata>;
    /** Pre-computed isEmpty flag from the report attributes. When provided, isEmptyReport skips computing it. */
    derivedIsEmptyReport: boolean | undefined;
    hasGuidesEmails: boolean;
    /** Whether the app is offline. While offline, an expense pending deletion still counts, so it changes which report is a one-transaction report: it decides whether the thread gets its own row and, in focus mode, which thread the unread check reads. */
    isOffline: boolean;
};

function reasonForReportToBeInOptionList({
    report,
    chatReport,
    currentReportId,
    isInFocusMode,
    isDefaultRoomsBetaEnabled,
    isBillPayBetaEnabled = false,
    excludeEmptyChats,
    doesReportHaveViolations,
    hasDraftComment,
    includeSelfDM = false,
    login,
    currentUserLogin,
    currentUserAccountID,
    includeDomainEmail = false,
    isReportArchived,
    conciergeReportID,
    requiresAttention,
    transactionViolations,
    pendingExpenseActionMetadata,
    derivedIsEmptyReport,
    hasGuidesEmails,
    isOffline,
}: ShouldReportBeInOptionListParams): ValueOf<typeof CONST.REPORT_IN_LHN_REASONS> | null {
    if (report?.isHiddenForBillReceiver) {
        return null;
    }

    const isInDefaultMode = !isInFocusMode;

    // Include the currently viewed report. If we excluded the currently viewed report, then there
    // would be no way to highlight it in the options list and it would be confusing to users because they lose
    // a sense of context.
    if (report?.reportID === currentReportId) {
        return CONST.REPORT_IN_LHN_REASONS.IS_FOCUSED;
    }

    const isChatThreadReport = isChatThread(report);
    const isSelfDMReport = isSelfDM(report);
    const isSystemChatReport = isSystemChat(report);

    // Exclude reports that have no data because there wouldn't be anything to show in the option item.
    // This can happen if data is currently loading from the server or a report is in various stages of being created.
    // This can also happen for anyone accessing a public room or archived room for which they don't have access to the underlying policy.
    // Optionally exclude reports that do not belong to currently active workspace
    if (
        !report?.reportID ||
        !report?.type ||
        report?.reportName === undefined ||
        // A DM's name and avatar come entirely from `participants`, so a DM without them has nothing to render.
        // Every other report type gets its name and icon from elsewhere (the policy, the chat type, the parent action),
        // and search-shaped endpoints routinely omit `participants` to keep their payloads small, so those reports
        // stay in the list. Archived DMs are kept too, since they can no longer be repopulated.
        (!report?.participants && isDM(report) && !isReportArchived)
    ) {
        return null;
    }

    const currentReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`] ?? {};
    const reportActionKeys = Object.keys(currentReportActions);

    const isThreadReport = isThread(report);
    const parentReportActions = allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`];
    const parentReportAction = isThreadReport ? parentReportActions?.[report.parentReportActionID] : undefined;

    // We used to use the system DM for A/B testing onboarding tasks, but now only create them in the Concierge chat. We
    // still need to allow existing users who have tasks in the system DM to see them, but otherwise we don't need to
    // show that chat
    if (report?.participants?.[CONST.ACCOUNT_ID.NOTIFICATIONS] && isEmptyReport(report, isReportArchived, derivedIsEmptyReport)) {
        return null;
    }

    if (!canAccessReport(report, isDefaultRoomsBetaEnabled, hasGuidesEmails, isReportArchived)) {
        return null;
    }

    const parentReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`];

    // If this is a transaction thread associated with a report that only has one transaction, omit it
    if (isOneTransactionThread(report, parentReport, parentReportAction, isOffline)) {
        return null;
    }

    if (isUnsupportedReportType(report?.type, isBillPayBetaEnabled)) {
        return null;
    }

    const hasOnlyCreatedAction = reportActionKeys.length === 1 && currentReportActions[reportActionKeys[0]]?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED;

    // Hide empty reports that have only a `CREATED` action, a total of 0, and are in a submitted state
    // These reports should be hidden because they appear empty to users and there is nothing actionable for them to do
    if (report?.total === 0 && report?.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED && report?.statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED && hasOnlyCreatedAction) {
        return null;
    }

    // Include reports that are relevant to the user in any view mode. Criteria include having a draft or having a GBR showing.

    if (hasDraftComment) {
        return CONST.REPORT_IN_LHN_REASONS.HAS_DRAFT_COMMENT;
    }

    if (
        requiresAttention ??
        requiresAttentionFromCurrentUser(report, currentUserLogin ?? '', currentUserAccountID, transactionViolations, pendingExpenseActionMetadata, undefined, isReportArchived)
    ) {
        return CONST.REPORT_IN_LHN_REASONS.HAS_GBR;
    }

    const isEmptyChat = isEmptyReport(report, isReportArchived, derivedIsEmptyReport);
    // shouldHideReport reads every action in the report, and both checks that use it only apply to empty chats
    const canHideReport = isEmptyChat && shouldHideReport(report, currentReportId, isReportArchived, currentUserAccountID);

    // Drafts already return early above, so no draft check needed here
    if (isChatThreadReport && isEmptyChat) {
        const isParentDeleted = !isEmptyObject(parentReportAction) && isDeletedAction(parentReportAction);
        const isParentPendingDelete = !isEmptyObject(parentReportAction) && parentReportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
        const hasReplies = (parentReportAction?.childVisibleActionCount ?? 0) > 0;

        if ((isParentDeleted || isParentPendingDelete) && !hasReplies) {
            return null;
        }
    }

    // Include reports if they are pinned
    if (report.isPinned) {
        return CONST.REPORT_IN_LHN_REASONS.PINNED_BY_USER;
    }

    const reportIsSettled = report.statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED;

    // Always show IOU reports with violations unless they are reimbursed
    if (isExpenseRequest(report) && doesReportHaveViolations && !reportIsSettled) {
        return CONST.REPORT_IN_LHN_REASONS.HAS_IOU_VIOLATIONS;
    }

    // Hide only chat threads that haven't been commented on (other threads are actionable)
    if (isChatThreadReport && canHideReport && isEmptyChat) {
        return null;
    }

    // Include reports that have errors from trying to add a workspace
    // If we excluded it, then the red-brock-road pattern wouldn't work for the user to resolve the error
    if (report.errorFields?.addWorkspaceRoom) {
        return CONST.REPORT_IN_LHN_REASONS.HAS_ADD_WORKSPACE_ROOM_ERRORS;
    }

    // All unread chats (even archived ones) in GSD mode will be shown. This is because GSD mode is specifically for focusing the user on the most relevant chats, primarily, the unread ones
    if (isInFocusMode) {
        // Muted reports are never shown as unread, so they skip the transaction thread lookup and isUnread, which can read the report's actions
        if (getReportNotificationPreference(report) === CONST.REPORT.NOTIFICATION_PREFERENCE.MUTE) {
            return null;
        }
        const oneTransactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, currentReportActions, isOffline);
        const oneTransactionThreadReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${oneTransactionThreadReportID}`];
        return isUnread(report, oneTransactionThreadReport, isReportArchived, derivedIsEmptyReport) ? CONST.REPORT_IN_LHN_REASONS.IS_UNREAD : null;
    }

    // Archived reports should always be shown when in default (most recent) mode. This is because you should still be able to access and search for the chats to find them.
    if (isInDefaultMode && isArchivedNonExpenseReport(report, isReportArchived)) {
        return CONST.REPORT_IN_LHN_REASONS.IS_ARCHIVED;
    }

    // Hide chats between two users that haven't been commented on from the LNH
    const isSelfDMWithVisiblePreference = isSelfDM(report) && !isHiddenForCurrentUser(report);

    if (
        excludeEmptyChats &&
        isEmptyChat &&
        isChatReport(report) &&
        !isPolicyExpenseChat(report) &&
        !isTripRoom(report) &&
        !isConciergeChatReport(report, conciergeReportID) &&
        !isSystemChatReport &&
        !isSelfDMWithVisiblePreference &&
        canHideReport
    ) {
        return null;
    }

    if (isSelfDMReport) {
        return includeSelfDM ? CONST.REPORT_IN_LHN_REASONS.IS_SELF_DM : null;
    }

    if (Str.isDomainEmail(login ?? '') && !includeDomainEmail) {
        return null;
    }

    // Hide chat threads where the parent message is pending removal
    if (!isEmptyObject(parentReportAction) && isPendingRemove(parentReportAction) && isThreadParentMessage(parentReportAction, report?.reportID)) {
        return null;
    }

    return CONST.REPORT_IN_LHN_REASONS.DEFAULT;
}

/**
 * Takes several pieces of data from Onyx and evaluates if a report should be shown in the option list (either when searching
 * for reports or the reports shown in the LHN).
 *
 * This logic is very specific and the order of the logic is very important. It should fail quickly in most cases and also
 * filter out the majority of reports before filtering out very specific minority of reports.
 */
function shouldReportBeInOptionList(params: ShouldReportBeInOptionListParams) {
    return reasonForReportToBeInOptionList(params) !== null;
}

/**
 * Stable key for a participant set, used by the 1:1 chat lookup (`getOneOnOneChatReportID`).
 *
 * Sorting uses the default comparator to match `getChatByParticipants`, which compares `.sort()`ed number arrays.
 * That sort is lexicographic: [2, 10] becomes [10, 2]. A numeric sort here would stop matching.
 */
function getParticipantsChatKey(accountIDs: number[]): string {
    return [...accountIDs].sort().join(',');
}

/**
 * Attempts to find a report in onyx with the provided list of participants. Does not include threads, task, expense, room, and policy expense chat.
 */
function getChatByParticipants(newParticipantList: number[], reports: OnyxCollection<Report> = deprecatedAllReports, shouldIncludeGroupChats = false): OnyxEntry<Report> {
    const sortedNewParticipantList = newParticipantList.sort();
    return Object.values(reports ?? {}).find((report) => {
        const participantAccountIDs = Object.keys(report?.participants ?? {});

        // Skip if it's not a 1:1 chat
        if (!shouldIncludeGroupChats && !isOneOnOneChat(report) && !isSystemChat(report)) {
            return false;
        }

        // If we are looking for a group chat, then skip non-group chat report
        if (shouldIncludeGroupChats && !isGroupChat(report)) {
            return false;
        }

        const sortedParticipantsAccountIDs = participantAccountIDs.map(Number).sort();

        // Only return the chat if it has all the participants
        return deepEqual(sortedNewParticipantList, sortedParticipantsAccountIDs);
    });
}

/**
 * Attempts to find a policy expense report in onyx that is owned by ownerAccountID in a given policy
 */
function getPolicyExpenseChat(ownerAccountID: number | undefined, policyID: string | undefined, reports = deprecatedAllReports): OnyxEntry<Report> {
    if (!ownerAccountID || !policyID) {
        return;
    }

    return Object.values(reports ?? {}).find((report: OnyxEntry<Report>) => {
        // If the report has been deleted, then skip it
        if (!report) {
            return false;
        }

        return report.policyID === policyID && isPolicyExpenseChat(report) && !isThread(report) && report.ownerAccountID === ownerAccountID;
    });
}

/**
 * Indexes the chats getChatByParticipants can return by their participants key (see getParticipantsChatKey), for callers that look up
 * many participant lists against the same reports. The first report in collection order wins a key, like getChatByParticipants.
 */
function getChatsByParticipantsKey(reports: OnyxCollection<Report> = deprecatedAllReports, shouldIncludeGroupChats = false): Map<string, Report> {
    const chatsByParticipantsKey = new Map<string, Report>();
    for (const report of Object.values(reports ?? {})) {
        if (!report) {
            continue;
        }
        if (!shouldIncludeGroupChats && !isOneOnOneChat(report) && !isSystemChat(report)) {
            continue;
        }
        if (shouldIncludeGroupChats && !isGroupChat(report)) {
            continue;
        }
        const participantsKey = getParticipantsChatKey(Object.keys(report.participants ?? {}).map(Number));
        if (!chatsByParticipantsKey.has(participantsKey)) {
            chatsByParticipantsKey.set(participantsKey, report);
        }
    }
    return chatsByParticipantsKey;
}

/**
 * Indexes the policy expense chats of a policy by their owner, for callers that look up many owners against the same reports.
 * Each entry is what getPolicyExpenseChat returns for that owner: the first matching report in collection order.
 */
function getPolicyExpenseChatsByOwnerAccountID(policyID: string | undefined, reports: OnyxCollection<Report> = deprecatedAllReports): Map<number, Report> {
    const chatsByOwnerAccountID = new Map<number, Report>();
    if (!policyID) {
        return chatsByOwnerAccountID;
    }
    for (const report of Object.values(reports ?? {})) {
        if (!report?.ownerAccountID || report.policyID !== policyID || !isPolicyExpenseChat(report) || isThread(report)) {
            continue;
        }
        if (!chatsByOwnerAccountID.has(report.ownerAccountID)) {
            chatsByOwnerAccountID.set(report.ownerAccountID, report);
        }
    }
    return chatsByOwnerAccountID;
}

/**
 * Account IDs of the members who approve at least one of the policy's reports that are waiting for their approval.
 * Each ID gives the same answer as isApproverOfOutstandingPolicyReports, for callers that check many members.
 */
function getApproverAccountIDsOfOutstandingPolicyReports(outstandingReportsForPolicy: OnyxCollection<Report>, privateIsArchivedMap: Readonly<Record<string, boolean>>): Set<number> {
    const approverAccountIDs = new Set<number>();
    for (const report of Object.values(outstandingReportsForPolicy ?? {})) {
        if (!report?.managerID || !isProcessingReport(report) || privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]) {
            continue;
        }
        approverAccountIDs.add(report.managerID);
    }
    return approverAccountIDs;
}

/**
 * Returns the chat an expense created from the given report should go to. For IOU and expense reports that is their linked chat,
 * for any other report it is the report itself.
 * An expense report received from another session can arrive without chatReportID, so we recover its workspace chat from its own policy and owner.
 */
function getChatReportFromMoneyRequestReport(report: OnyxEntry<Report>, chatReportDraft?: OnyxEntry<Report> | EmptyObject): OnyxEntry<Report> {
    if (!isMoneyRequestReport(report)) {
        return report;
    }

    const chatReport = getReportOrDraftReport({reportID: report?.chatReportID, reportDraft: chatReportDraft});
    if (chatReport) {
        return chatReport;
    }

    // Only expense reports can be recovered this way: an IOU report's chat is a DM that no policy points at
    if (!isExpenseReport(report)) {
        return undefined;
    }

    return getPolicyExpenseChat(report?.ownerAccountID, report?.policyID);
}

function getAllPolicyReports(policyID: string): Array<OnyxEntry<Report>> {
    return Object.values(deprecatedAllReports ?? {}).filter((report) => report?.policyID === policyID);
}

/**
 * Returns true if Chronos is one of the chat participants (1:1)
 */
function chatIncludesChronos(report: OnyxInputOrEntry<Report>): boolean {
    const participantAccountIDs = Object.keys(report?.participants ?? {}).map(Number);
    return participantAccountIDs.includes(CONST.ACCOUNT_ID.CHRONOS);
}

function chatIncludesChronosWithID(reportOrID?: string | Report): boolean {
    if (!reportOrID) {
        return false;
    }

    const report = typeof reportOrID === 'string' ? getReport(reportOrID, deprecatedAllReports) : reportOrID;
    return chatIncludesChronos(report);
}

/**
 * Can only flag if:
 *
 * - It was written by someone else and isn't a whisper
 * - It's a welcome message whisper
 * - It's an ADD_COMMENT that is not an attachment
 */
function canFlagReportAction(reportAction: OnyxInputOrEntry<ReportAction>, reportID: string | undefined, currentUserAccountID: number | undefined): boolean {
    const isCurrentUserAction = reportAction?.actorAccountID === currentUserAccountID;
    if (isWhisperAction(reportAction)) {
        // Allow flagging whispers that are sent by other users
        if (!isCurrentUserAction && reportAction?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE) {
            return true;
        }

        // Disallow flagging the rest of whisper as they are sent by us
        return false;
    }

    let report = getReportOrDraftReport({reportID});

    // If the childReportID exists in reportAction and is equal to the reportID,
    // the report action being evaluated is the parent report action in a thread, and we should get the parent report to evaluate instead.
    if (reportAction?.childReportID?.toString() === reportID?.toString()) {
        report = getReportOrDraftReport({reportID: report?.parentReportID});
    }

    return !!(
        !isCurrentUserAction &&
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT &&
        !isDeletedAction(reportAction) &&
        !isCreatedTaskReportAction(reportAction) &&
        !isEmptyObject(report) &&
        report &&
        isAllowedToComment(report)
    );
}

/**
 * Whether flag comment page should show
 */
function shouldShowFlagComment(
    reportAction: OnyxInputOrEntry<ReportAction>,
    report: OnyxInputOrEntry<Report>,
    conciergeReportID: string | undefined,
    isReportArchived: boolean,
    currentUserAccountID: number | undefined,
): boolean {
    return (
        canFlagReportAction(reportAction, report?.reportID, currentUserAccountID) &&
        !isArchivedNonExpenseReport(report, isReportArchived) &&
        !chatIncludesChronos(report) &&
        !isConciergeChatReport(report, conciergeReportID) &&
        reportAction?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE
    );
}

/**
 * Performs the markdown conversion, and replaces code points > 127 with C escape sequences
 * Used for compatibility with the backend auth validator for AddComment, and to account for MD in comments
 * @returns The comment's total length as seen from the backend
 */
function getCommentLength(textComment: string, parsingDetails?: ParsingDetails): number {
    return getParsedComment(textComment, parsingDetails)
        .replaceAll(/[^ -~]/g, '\\u????')
        .trim().length;
}

function getRouteFromLink(url: string | null): string {
    if (!url) {
        return '';
    }

    // The app on the shared product host also reads the route from links to its own origin.
    // The parsed origin is compared because other hosts can start with the same characters.
    if (isSharedProductHost() && isURLOnOrigin(url, window.location.origin)) {
        return getPathFromURL(url);
    }

    // Get the reportID from URL
    let route = url;
    const localWebAndroidRegEx = /^(https:\/\/([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3}))/;
    for (const prefix of linkingPrefixes) {
        if (route.startsWith(prefix)) {
            route = route.replace(prefix, '');
        } else if (localWebAndroidRegEx.test(route)) {
            route = route.replace(localWebAndroidRegEx, '');
        } else {
            continue;
        }

        // Remove the port if it's a localhost URL
        if (/^:\d+/.test(route)) {
            route = route.replaceAll(/:\d+/g, '');
        }

        // Remove the leading slash if exists
        if (route.startsWith('/')) {
            route = route.replace('/', '');
        }
    }
    return route;
}

function parseReportRouteParams(route: string): ReportRouteParams {
    let parsingRoute = route;
    if (parsingRoute.at(0) === '/') {
        // remove the first slash
        parsingRoute = parsingRoute.slice(1);
    }

    if (!parsingRoute.startsWith(addTrailingForwardSlash(ROUTES.REPORT))) {
        return {reportID: '', isSubReportPageRoute: false};
    }

    const state = getStateFromPath(parsingRoute);
    const focusedRoute = findFocusedRoute(state);

    const reportID = focusedRoute?.params && 'reportID' in focusedRoute.params && typeof focusedRoute.params.reportID === 'string' ? focusedRoute.params.reportID : '';

    if (!reportID) {
        return {reportID: '', isSubReportPageRoute: false};
    }

    return {
        reportID,
        // We're checking the route start with `r/`, the sub report route is the route that we can open from report screen like `r/:reportID/details`
        isSubReportPageRoute: focusedRoute?.name !== SCREENS.REPORT,
    };
}

function getReportIDFromLink(url: string | null): string {
    const route = getRouteFromLink(url);
    const [path, query = ''] = route.split('#').at(0)?.split('?') ?? [];
    if (path?.replaceAll(/^\/|\/$/g, '') === ROUTES.REPORT_ATTACHMENTS.route) {
        // Attachment links also need OpenReport to initialize an anonymous public-room session.
        const params = new URLSearchParams(query);
        return params.get('type') === CONST.ATTACHMENT_TYPE.REPORT ? (params.get('reportID') ?? '') : '';
    }

    const {reportID, isSubReportPageRoute} = parseReportRouteParams(route);
    if (isSubReportPageRoute) {
        // We allow the Sub-Report deep link routes (settings, details, etc.) to be handled by their respective component pages
        return '';
    }
    return reportID;
}

/**
 * Check if the chat report is linked to an iou that is waiting for the current user to add a credit bank account.
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function hasIOUWaitingOnCurrentUserBankAccount(chatReport: OnyxInputOrEntry<Report>, currentUserAccountID?: number): boolean {
    if (chatReport?.iouReportID) {
        const iouReport = getReport(chatReport.iouReportID, deprecatedAllReports);
        if (iouReport?.isWaitingOnBankAccount && iouReport?.ownerAccountID === (currentUserAccountID ?? deprecatedCurrentUserAccountID)) {
            return true;
        }
    }

    return false;
}

/**
 * Users can submit an expense:
 * - in policy expense chats only if they are in a role of a member in the chat (in other words, if it's their policy expense chat)
 * - in an open or submitted expense report tied to a policy expense chat the user owns
 *     - employee can submit expenses in a submitted expense report only if the policy has Instant Submit settings turned on
 * - in an IOU report, which is not settled yet
 * - in a 1:1 DM chat
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function canRequestMoney(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, otherParticipants: number[], rules: OnyxCollection<Rule>, currentUserAccountID?: number): boolean {
    // User cannot submit expenses in a chat thread, task report or in a chat room
    if (isChatThread(report) || isTaskReport(report) || isSupportTicket(report) || isChatRoom(report) || isSelfDM(report) || isGroupChat(report)) {
        return false;
    }

    // Users can only submit expenses in DMs if they are a 1:1 DM
    if (isDM(report)) {
        return otherParticipants.length === 1;
    }

    // Members without create-expenses permission get no create options in the workspace chats and reports.
    if (!!policy?.id && report?.policyID === policy.id && !canCreateExpensesOnPolicy(policy)) {
        return false;
    }

    const isOwnPolicyExpenseChat = report?.isOwnPolicyExpenseChat ?? false;

    // In case there are no other participants than the current user and it's not user's own policy expense chat, they can't submit expenses from such report.
    // Expense reports are exempt because they are gated by canAddTransaction below, the same check the "Add expense" button uses. An empty expense report
    // only ever has its owner as a participant, so applying this rule to it would hide the page behind a button that is still rendered.
    if (!isExpenseReport(report) && otherParticipants.length === 0 && !isOwnPolicyExpenseChat) {
        return false;
    }

    // Current user must be a manager or owner of this IOU
    const accountID = currentUserAccountID ?? deprecatedCurrentUserAccountID;
    if (isIOUReport(report) && accountID !== report?.managerID && accountID !== report?.ownerAccountID) {
        return false;
    }

    if (isMoneyRequestReport(report)) {
        return canAddTransaction(report, rules);
    }

    // In the case of policy expense chat, users can only submit expenses from their own policy expense chat
    return !isPolicyExpenseChat(report) || isOwnPolicyExpenseChat;
}

function isGroupChatAdmin(report: OnyxEntry<Report>, accountID: number) {
    if (!report?.participants) {
        return false;
    }

    const reportParticipants = report.participants ?? {};
    const participant = reportParticipants[accountID];
    return participant?.role === CONST.REPORT.ROLE.ADMIN;
}

function isTeachersUniteReport(report: OnyxEntry<Report>): boolean {
    return isTeachersUnitePolicyID(report?.policyID);
}

/**
 * Helper method to define what expense options we want to show for particular method.
 * There are 4 expense options: Submit, Split, Pay and Track expense:
 * - Submit option should show for:
 *     - DMs
 *     - own policy expense chats
 *     - open and processing expense reports tied to own policy expense chat
 *     - unsettled IOU reports
 * - Pay option should show for:
 *     - DMs
 * - Split options should show for:
 *     - DMs
 *     - chat/policy rooms with more than 1 participant
 *     - groups chats with 2 and more participants
 *     - corporate expense chats
 * - Track expense option should show for:
 *    - Self DMs
 *    - own policy expense chats
 *    - open and processing expense reports tied to own policy expense chat
 * - Send invoice option should show for:
 *    - invoice rooms if the user is an admin of the sender workspace
 * None of the options should show in chat threads or if there is some special Expensify account
 * as a participant of the report.
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function getMoneyRequestOptions(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    reportParticipants: number[],
    rules: OnyxCollection<Rule>,
    isReportArchived = false,
    isRestrictedToPreferredPolicy = false,
    currentUserAccountID?: number,
): MoneyRequestOption[] {
    const isTeachersUniteReportValue = isTeachersUniteReport(report);

    // In any thread, task report or trip room, we do not allow any new expenses.
    // A bill mirrors the vendor's invoice, so its expenses come only from that invoice.
    if (
        isChatThread(report) ||
        isTaskReport(report) ||
        isSupportTicket(report) ||
        isInvoiceReport(report) ||
        isBillReport(report) ||
        isSystemChat(report) ||
        isReportArchived ||
        isTripRoom(report)
    ) {
        return [];
    }

    if (isInvoiceRoom(report)) {
        if (canSendInvoiceFromWorkspace(policy) && isPolicyAdmin(policy)) {
            return [CONST.IOU.TYPE.INVOICE];
        }
        return [];
    }

    const otherParticipants = reportParticipants.filter((accountID) => (currentUserAccountID ?? deprecatedCurrentUserAccountID) !== accountID);
    // We don't allow IOU actions if an Expensify account is a participant of the report, unless the policy that the report is on is owned by an Expensify account
    const doParticipantsIncludeExpensifyAccounts = lodashIntersection(reportParticipants, CONST.EXPENSIFY_ACCOUNT_IDS).length > 0;
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policyOwnerAccountID = getPolicy(report?.policyID)?.ownerAccountID;
    const isPolicyOwnedByExpensifyAccounts = policyOwnerAccountID ? CONST.EXPENSIFY_ACCOUNT_IDS.includes(policyOwnerAccountID) : false;
    if (doParticipantsIncludeExpensifyAccounts && !isPolicyOwnedByExpensifyAccounts && !isPolicyExpenseChat(report) && !isExpenseReport(report)) {
        return [];
    }

    const hasSingleParticipantInReport = otherParticipants.length === 1;
    let options: MoneyRequestOption[] = [];

    if (isSelfDM(report)) {
        options = [CONST.IOU.TYPE.TRACK];
    }

    if (canRequestMoney(report, policy, otherParticipants, rules, currentUserAccountID)) {
        if (!isTeachersUniteReportValue) {
            options = [...options, CONST.IOU.TYPE.SUBMIT];

            // If the user can request money from the workspace report, they can also track expenses
            if (isPolicyExpenseChat(report) || isExpenseReport(report)) {
                options = [...options, CONST.IOU.TYPE.TRACK];
            }
        }
    }

    // User created policy rooms and default rooms like #admins or #announce will always have the Split Expense option
    // unless there are no other participants at all (e.g. #admins room for a policy with only 1 admin)
    // DM chats will have the Split Expense option.
    // Your own expense chats will have the split expense option.
    // Only show Split Expense for TU policy
    if (
        (isChatRoom(report) && !isAnnounceRoom(report) && otherParticipants.length > 0) ||
        (isDM(report) && otherParticipants.length > 0) ||
        (isGroupChat(report) && otherParticipants.length > 0) ||
        (isPolicyExpenseChat(report) && report?.isOwnPolicyExpenseChat && isTeachersUniteReportValue)
    ) {
        options = [...options, CONST.IOU.TYPE.SPLIT];
    }

    // Pay someone option should be visible only in 1:1 DMs
    if (isDM(report) && hasSingleParticipantInReport) {
        options = [...options, CONST.IOU.TYPE.PAY];
    }

    // Apply preferred workspace restrictions if enabled
    if (isRestrictedToPreferredPolicy) {
        options = options.filter((option) => {
            // Remove the PAY option for DMs
            if (option === CONST.IOU.TYPE.PAY) {
                return !isDM(report);
            }

            // Remove SUBMIT/SPLIT options for DMs, group chats, user-created chat rooms, and IOU reports
            if (option === CONST.IOU.TYPE.SUBMIT || option === CONST.IOU.TYPE.SPLIT) {
                return !isDM(report) && !isGroupChat(report) && !isUserCreatedPolicyRoom(report) && !isIOUReport(report);
            }

            // Keep other options (TRACK, INVOICE, etc.)
            return true;
        });
    }

    return options;
}

/**
 * This is a temporary function to help with the smooth transition with the oldDot.
 * This function will be removed once the transition occurs in oldDot to new links.
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
// eslint-disable-next-line @typescript-eslint/naming-convention
function temporary_getMoneyRequestOptions(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    reportParticipants: number[],
    rules: OnyxCollection<Rule>,
    isReportArchived = false,
    isRestrictedToPreferredPolicy = false,
    currentUserAccountID?: number,
): MoneyRequestOption[] {
    return getMoneyRequestOptions(report, policy, reportParticipants, rules, isReportArchived, isRestrictedToPreferredPolicy, currentUserAccountID);
}

/**
 * Invoice sender, invoice receiver and auto-invited admins cannot leave
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function canLeaveInvoiceRoom(report: OnyxEntry<Report>, currentUserAccountID?: number): boolean {
    if (!report?.invoiceReceiver) {
        return false;
    }

    if (report?.statusNum === CONST.REPORT.STATUS_NUM.CLOSED) {
        return false;
    }
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const isSenderPolicyAdmin = getPolicy(report.policyID)?.role === CONST.POLICY.ROLE.ADMIN;

    if (isSenderPolicyAdmin) {
        return false;
    }

    if (report.invoiceReceiver.type === CONST.REPORT.INVOICE_RECEIVER_TYPE.INDIVIDUAL) {
        return report?.invoiceReceiver?.accountID !== (currentUserAccountID ?? deprecatedCurrentUserAccountID);
    }

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const isReceiverPolicyAdmin = getPolicy(report.invoiceReceiver.policyID)?.role === CONST.POLICY.ROLE.ADMIN;

    if (isReceiverPolicyAdmin) {
        return false;
    }

    return true;
}

// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isCurrentUserTheOnlyParticipant(participantAccountIDs?: number[], currentUserAccountID?: number): boolean {
    return !!(participantAccountIDs?.length === 1 && participantAccountIDs?.at(0) === (currentUserAccountID ?? deprecatedCurrentUserAccountID));
}

/**
 * Returns display names for those that can see the whisper.
 * However, it returns "you" if the current user is the only one who can see it besides the person that sent it.
 */
function getWhisperDisplayNames(translate: LocalizedTranslate, formatPhoneNumber: LocaleContextProps['formatPhoneNumber'], participantAccountIDs?: number[]): string | undefined {
    const isWhisperOnlyVisibleToCurrentUser = isCurrentUserTheOnlyParticipant(participantAccountIDs);

    // When the current user is the only participant, the display name needs to be "you" because that's the only person reading it
    if (isWhisperOnlyVisibleToCurrentUser) {
        return translate('common.youAfterPreposition');
    }

    // Resolve the translation once, not per participant.
    const hiddenText = translate('common.hidden');
    return participantAccountIDs
        ?.map((accountID) => getDisplayNameForParticipant({accountID, shouldUseShortForm: !isWhisperOnlyVisibleToCurrentUser, formatPhoneNumber, hiddenTranslation: hiddenText}))
        .join(', ');
}

/**
 * Show subscript on expense chats / threads and expense requests
 */
function shouldReportShowSubscript(report: OnyxEntry<Report>, isReportArchived = false): boolean {
    if (isArchivedNonExpenseReport(report, isReportArchived) && !isWorkspaceThread(report) && !isPolicyExpenseChat(report) && !isInvoiceRoom(report)) {
        return false;
    }

    if (isPolicyExpenseChat(report) && !isChatThread(report) && !isTaskReport(report) && !report?.isOwnPolicyExpenseChat) {
        return true;
    }

    if (isPolicyExpenseChat(report) && !isThread(report) && !isTaskReport(report)) {
        return true;
    }

    if (isExpenseRequest(report)) {
        return true;
    }

    if (isExpenseOrBillReport(report)) {
        return true;
    }

    if (isWorkspaceThread(report)) {
        return true;
    }

    if (isTripRoom(report)) {
        return true;
    }

    if (isInvoiceRoom(report)) {
        return true;
    }

    // B2B invoice reports should render diagonal (two workspace icons), not subscript.
    if (isInvoiceReport(report) && !isBusinessInvoiceRoom(report?.parentReportID)) {
        return true;
    }

    return false;
}

/**
 * Return true if reportID from path is valid
 */
function isValidReportIDFromPath(reportIDFromPath: string | undefined): boolean {
    return !!reportIDFromPath && !['', 'null', 'undefined', '0', '-1'].includes(reportIDFromPath);
}

/**
 * Return the errors we have when creating a chat, a workspace room, or a new empty report
 */
function getCreationReportErrors(report: OnyxEntry<Report>): Errors | null | undefined {
    // We are either adding a workspace room, creating a chat, or we're creating a report, it isn't possible for all of these to have errors for the same report at the same time, so
    // simply looking up the first truthy value will get the relevant property if it's set.
    return report?.errorFields?.addWorkspaceRoom ?? report?.errorFields?.createChat ?? report?.errorFields?.createReport;
}

/**
 * Return true if the expense report is marked for deletion.
 */
function isMoneyRequestReportPendingDeletion(reportOrID: OnyxEntry<Report> | string): boolean {
    const report = typeof reportOrID === 'string' ? getReport(reportOrID, deprecatedAllReports) : reportOrID;
    if (!isMoneyRequestReport(report)) {
        return false;
    }

    const parentReportAction = getReportAction(report?.parentReportID, report?.parentReportActionID);
    return parentReportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/**
 * Check if a report itself is pending deletion via its own pendingAction or pendingFields.preview.
 * Unlike isMoneyRequestReportPendingDeletion (which checks the parent report action), this checks the report directly.
 */
function isReportPendingDelete(report: OnyxEntry<Pick<Report, 'pendingAction' | 'pendingFields'>>): boolean {
    return report?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE || report?.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

function navigateToLinkedReportAction(
    ancestor: Ancestor,
    isInNarrowPaneModal: boolean,
    canUserPerformWrite: boolean | undefined,
    currentUserAccountID: number,
    visibleReportActionsData?: VisibleReportActions,
) {
    if (isInNarrowPaneModal) {
        const rootState = navigationRef.current?.getRootState();
        const topmostRHP = rootState?.routes.findLast((route) => route.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR);
        const rhpState = topmostRHP?.state;
        const rhpIndex = rhpState?.index ?? (rhpState?.routes.length ? rhpState.routes.length - 1 : -1);
        const routesBelow = rhpIndex > 0 ? (rhpState?.routes.slice(0, rhpIndex) ?? []) : [];

        // Looked up only when a one-expense report is below, since it reads report actions
        let displayedAncestorReportID: string | undefined;
        const getDisplayedAncestorReportID = () => {
            displayedAncestorReportID ??= getDisplayedReportID(ancestor.report.reportID, getIsOffline());
            return displayedAncestorReportID;
        };

        // In nested threads the ancestor's screen can be further down the stack, so the closest one is reused
        const ancestorRoute = routesBelow.findLast((route) => {
            const reportIDBelow = (route.params as {reportID?: string} | undefined)?.reportID;
            if (!reportIDBelow) {
                return false;
            }
            if (reportIDBelow === ancestor.report.reportID) {
                return true;
            }

            // A one-expense report shows its transaction thread's comments inline
            return isOneTransactionReport(getReport(reportIDBelow, deprecatedAllReports)) && reportIDBelow === getDisplayedAncestorReportID();
        });
        if (ancestorRoute?.key) {
            // The link names the thread too, so it still finds the comment after more expenses join the report
            const isAncestorShownInline = (ancestorRoute.params as {reportID?: string} | undefined)?.reportID !== ancestor.report.reportID;
            Navigation.setParams(
                {reportActionID: ancestor.reportAction.reportActionID, transactionThreadReportID: isAncestorShownInline ? ancestor.report.reportID : undefined},
                ancestorRoute.key,
                rhpState?.key,
            );

            // goBack keeps its transition handling, so it's used when the screen is right below
            if (ancestorRoute.key === routesBelow.at(-1)?.key) {
                Navigation.goBack();
                return;
            }
            if (Navigation.popToRHPRoute(ancestorRoute.key)) {
                return;
            }
        }

        Navigation.navigate(
            ROUTES.SEARCH_REPORT.getRoute({
                reportID: ancestor.report.reportID,
                reportActionID: ancestor.reportAction.reportActionID,
                backTo: SCREENS.RIGHT_MODAL.SEARCH_REPORT,
            }),
        );
        return;
    }

    // Pop the thread report screen before navigating to the chat report.
    Navigation.goBack(ROUTES.REPORT_WITH_ID.getRoute(ancestor.report.reportID));

    const reportID = ancestor.report.reportID;
    const isVisibleAction = !!reportID && isReportActionVisible(ancestor.reportAction, reportID, canUserPerformWrite, visibleReportActionsData, currentUserAccountID);

    if (isVisibleAction) {
        // Pop the chat report screen before navigating to the linked report action.
        Navigation.goBack(ROUTES.REPORT_WITH_ID.getRoute(ancestor.report.reportID, ancestor.reportAction.reportActionID));
    }
}

/**
 * Checks whether a report is in a state where its contents can be reached at all: it exists, it is not archived, it is
 * not on its way out, it did not fail to be created, and the person looking is signed in. Permission to write is left
 * out on purpose, so this also covers read-only actions such as opening an attachment.
 */
function canUserInteractWithReport(report: OnyxEntry<Report>, isReportArchived: boolean | undefined) {
    const reportErrors = getCreationReportErrors(report);

    // If the expense report is marked for deletion, let us prevent any further interaction.
    if (isMoneyRequestReportPendingDeletion(report)) {
        return false;
    }

    return !isArchivedNonExpenseReport(report, isReportArchived) && isEmptyObject(reportErrors) && report && !deprecatedIsAnonymousUser;
}

function canUserPerformWriteAction(report: OnyxEntry<Report>, isReportArchived: boolean | undefined) {
    return canUserInteractWithReport(report, isReportArchived) && isAllowedToComment(report) && canWriteInReport(report);
}

/**
 * Returns ID of the original report from which the given reportAction is first created.
 */
function getOriginalReportID(
    reportID: string | undefined,
    reportAction: OnyxInputOrEntry<ReportAction>,
    reportActions: OnyxEntry<ReportActions> | undefined,
    isOffline: boolean,
): string | undefined {
    if (!reportID) {
        return undefined;
    }
    const currentReportAction = reportAction?.reportActionID ? reportActions?.[reportAction.reportActionID] : undefined;
    const report = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    const chatReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`];
    const transactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActions ?? ([] as ReportAction[]), isOffline);
    const isThreadReportParentAction = reportAction?.childReportID?.toString() === reportID;
    if (Object.keys(currentReportAction ?? {}).length === 0) {
        return isThreadReportParentAction ? getReport(reportID, deprecatedAllReports)?.parentReportID : (transactionThreadReportID ?? reportID);
    }
    return reportID;
}

/**
 * Return the pendingAction and the errors resulting from either
 *
 * - creating a workspace room
 * - starting a chat
 * - paying the expense
 *
 * while being offline
 */
function getReportOfflinePendingActionAndErrors(report: OnyxEntry<Report>): ReportOfflinePendingActionAndErrors {
    // It shouldn't be possible for all of these actions to be pending (or to have errors) for the same report at the same time, so just take the first that exists
    const reportPendingAction = report?.pendingFields?.addWorkspaceRoom ?? report?.pendingFields?.createChat ?? report?.pendingFields?.createReport ?? report?.pendingFields?.reportName;
    const reportErrors = getCreationReportErrors(report);
    return {reportPendingAction, reportErrors};
}

/**
 * Check if the report can create the expense with type is iouType
 */
function canCreateRequest(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    iouType: ValueOf<typeof CONST.IOU.TYPE>,
    isReportArchived: boolean | undefined,
    rules: OnyxCollection<Rule>,
    isRestrictedToPreferredPolicy = false,
): boolean {
    const participantAccountIDs = Object.keys(report?.participants ?? {}).map(Number);

    if (isSupportTicket(report) || !canUserPerformWriteAction(report, isReportArchived)) {
        return false;
    }

    const requestOptions: IOUType[] = getMoneyRequestOptions(report, policy, participantAccountIDs, rules, isReportArchived, isRestrictedToPreferredPolicy);
    requestOptions.push(CONST.IOU.TYPE.CREATE);

    // REQUEST and SEND are the old names of SUBMIT and PAY, so they are allowed wherever the new type is
    if (iouType === CONST.IOU.TYPE.REQUEST) {
        return requestOptions.includes(CONST.IOU.TYPE.SUBMIT);
    }
    if (iouType === CONST.IOU.TYPE.SEND) {
        return requestOptions.includes(CONST.IOU.TYPE.PAY);
    }
    return requestOptions.includes(iouType);
}

function getWorkspaceChats(policyID: string | undefined, accountIDs: number[], reports: OnyxCollection<Report> = deprecatedAllReports): Array<OnyxEntry<Report>> {
    const accountIDsSet = new Set(accountIDs);
    return Object.values(reports ?? {}).filter(
        (report) => isPolicyExpenseChat(report) && !!policyID && report?.policyID === policyID && report?.ownerAccountID && accountIDsSet.has(report?.ownerAccountID),
    );
}

/**
 * Gets all reports that relate to the policy
 *
 * @param policyID - the workspace ID to get all associated reports
 */
function getAllWorkspaceReports(policyID?: string): Array<OnyxEntry<Report>> {
    if (!policyID) {
        return [];
    }
    return Object.values(deprecatedAllReports ?? {}).filter((report) => report?.policyID === policyID);
}

/**
 * @param policy - the workspace the report is on, null if the user isn't a member of the workspace
 */
function shouldDisableRename(report: OnyxEntry<Report>, isReportArchived = false, policy?: OnyxEntry<Policy>): boolean {
    if (
        isDefaultRoom(report) ||
        isReportArchived ||
        isPublicRoom(report) ||
        isThread(report) ||
        isMoneyRequest(report) ||
        isMoneyRequestReport(report) ||
        isPolicyExpenseChat(report) ||
        isInvoiceRoom(report) ||
        isInvoiceReport(report) ||
        isSystemChat(report)
    ) {
        return true;
    }

    if (isGroupChat(report)) {
        return false;
    }

    if (isDeprecatedGroupDM(report, isReportArchived) || isTaskReport(report)) {
        return true;
    }

    if (isPolicyGuest(policy)) {
        return true;
    }

    return false;
}

/**
 * @param policy - the workspace the report is on, null if the user isn't a member of the workspace
 */
function canEditWriteCapability(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, isReportArchived = false): boolean {
    return isPolicyAdminPolicyUtils(policy) && !isAdminRoom(report) && !isReportArchived && !isThread(report) && !isInvoiceRoom(report) && !isPolicyExpenseChat(report);
}

/**
 * @param policy - the workspace the room is on, null if the user isn't a member of the workspace
 * @param isReportArchived - whether the workspace room is archived
 */
function canEditRoomVisibility(policy: OnyxEntry<Policy>, isReportArchived: boolean): boolean {
    return !isReportArchived && isPolicyAdminPolicyUtils(policy);
}

/**
 * Returns the onyx data needed for the task assignee chat
 */
function getTaskAssigneeChatOnyxData({
    accountID,
    assigneeAccountID,
    taskReportID,
    assigneeChatReportID,
    parentReportID,
    title,
    assigneeChatReport,
    currentUserEmail,
    currentUserAccountID,
    delegateAccountID,
    isOptimisticAssigneeChatReport,
}: GetTaskAssigneeChatOnyxDataParams): OnyxDataTaskAssigneeChat {
    // Set if we need to add a comment to the assignee chat notifying them that they have been assigned a task
    let optimisticAssigneeAddComment: OptimisticReportAction | undefined;
    // Set if this is a new chat that needs to be created for the assignee
    let optimisticChatCreatedReportAction: OptimisticCreatedReportAction | undefined;
    const assigneeChatReportMetadata = getReportMetadata(assigneeChatReportID);
    const currentTime = DateUtils.getDBTime();
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> | PersonalDetailsOnyxUpdate
    > = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> | PersonalDetailsOnyxUpdate> = [];

    // You're able to assign a task to someone you haven't chatted with before - so we need to optimistically create the chat and the chat reportActions
    // Only add the assignee chat report to onyx if we haven't already set it optimistically
    if ((isOptimisticAssigneeChatReport ?? assigneeChatReportMetadata?.isOptimisticReport) && assigneeChatReport?.pendingFields?.createChat !== CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
        optimisticChatCreatedReportAction = buildOptimisticCreatedReportAction({emailCreatingAction: assigneeChatReportID});
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${assigneeChatReportID}`,
                value: {
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${assigneeChatReportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${assigneeChatReportID}`,
                value: {[optimisticChatCreatedReportAction.reportActionID]: optimisticChatCreatedReportAction as Partial<ReportAction>},
            },
        );

        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${assigneeChatReportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${assigneeChatReportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${assigneeChatReportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
        );

        // If assignee is created optimistically, we need to clear the optimistic personal details to prevent duplication with real data sent from BE.
        if (isOptimisticPersonalDetail(assigneeAccountID)) {
            successData.push(
                buildPersonalDetailsUpdate({
                    [assigneeAccountID]: null,
                }),
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${assigneeChatReportID}`,
                    value: {
                        // BE will send a different participant. We clear the optimistic one to avoid duplicated entries
                        participants: {[assigneeAccountID]: null},
                    },
                },
            );
        }

        failureData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${assigneeChatReportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${assigneeChatReportID}`,
                value: {[optimisticChatCreatedReportAction.reportActionID]: {pendingAction: null}},
            },
            // If we failed, we want to remove the optimistic personal details as it was likely due to an invalid login
            buildPersonalDetailsUpdate({
                [assigneeAccountID]: null,
            }),
        );
    }

    // If you're choosing to share the task in the same DM as the assignee then we don't need to create another reportAction indicating that you've been assigned
    if (assigneeChatReportID !== parentReportID) {
        const assigneePersonalDetails = getPersonalDetail(assigneeAccountID);
        const displayname = assigneePersonalDetails?.displayName || assigneePersonalDetails?.login || '';
        optimisticAssigneeAddComment = buildOptimisticTaskCommentReportAction(
            taskReportID,
            title,
            assigneeAccountID,
            `assigned to ${displayname}`,
            parentReportID,
            delegateAccountID,
            undefined,
            0,
            currentUserEmail,
            currentUserAccountID,
        );
        const lastAssigneeCommentText = formatReportLastMessageText(getReportActionText(optimisticAssigneeAddComment.reportAction as ReportAction));
        const optimisticAssigneeReport = {
            lastVisibleActionCreated: currentTime,
            lastMessageText: lastAssigneeCommentText,
            lastActorAccountID: accountID,
            lastReadTime: currentTime,
        };

        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${assigneeChatReportID}`,
                value: {[optimisticAssigneeAddComment.reportAction.reportActionID]: optimisticAssigneeAddComment.reportAction as ReportAction},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${assigneeChatReportID}`,
                value: optimisticAssigneeReport,
            },
        );
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${assigneeChatReportID}`,
            value: {[optimisticAssigneeAddComment.reportAction.reportActionID]: {isOptimisticAction: null}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${assigneeChatReportID}`,
            value: {[optimisticAssigneeAddComment.reportAction.reportActionID]: {pendingAction: null}},
        });
    }

    return {
        optimisticData,
        successData,
        failureData,
        optimisticAssigneeAddComment,
        optimisticChatCreatedReportAction,
    };
}

/**
 * Return iou report action display message
 */
function getIOUReportActionDisplayMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    policy: OnyxEntry<PolicyPaymentAttribution>,
    transaction?: OnyxEntry<Transaction>,
    bankAccountList?: OnyxEntry<BankAccountList>,
    reimburserAccountID?: number,
): string {
    if (!isMoneyRequestAction(reportAction)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const {automaticAction, payAsBusiness} = originalMessage ?? {};
    const IOUReportID = reportAction?.reportID;
    const iouReport = getReportOrDraftReport({reportID: IOUReportID, reportDraft: {}});
    const isInvoice = isInvoiceReport(iouReport);

    let translationKey: TranslationPaths;
    if (originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY) {
        const last4Digits = getBankAccountLastFourDigits({
            bankAccountID: originalMessage?.bankAccountID,
            bankAccountList,
            policy,
            accountNumber: originalMessage?.accountNumber,
            payerAccountID: reportAction?.actorAccountID,
            reimburserAccountID,
        });
        const crossBorderMessage = getCrossBorderReimbursedMessage(translate, originalMessage, convertToDisplayString, last4Digits);

        switch (originalMessage.paymentType) {
            case CONST.IOU.PAYMENT_TYPE.ELSEWHERE:
                translationKey = 'iou.paidElsewhere';
                break;
            case CONST.IOU.PAYMENT_TYPE.EXPENSIFY:
            case CONST.IOU.PAYMENT_TYPE.VBBA:
                if (isInvoice) {
                    return translate(payAsBusiness ? 'iou.settleInvoiceBusiness' : 'iou.settleInvoicePersonal', '', last4Digits);
                }
                if (crossBorderMessage) {
                    return crossBorderMessage;
                }
                translationKey = 'iou.businessBankAccount';

                if (automaticAction) {
                    if (originalMessage.paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
                        return translate('iou.automaticallyPaidWithExpensify', '');
                    }
                    return translate('iou.automaticallyPaidWithBusinessBankAccount', '', last4Digits);
                }
                break;
            default:
                return translate('iou.payerPaidAmount', '', '');
        }
        if (translationKey === 'iou.businessBankAccount') {
            return translate(translationKey, '', last4Digits);
        }
        if (translationKey === 'iou.paidElsewhere') {
            return getElsewherePaymentReportActionMessage(translate, originalMessage);
        }
    }

    const amount = getTransactionAmount(transaction, !isEmptyObject(iouReport) && isExpenseOrBillReport(iouReport), transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID) ?? 0;
    const formattedAmount = convertToDisplayString(amount, getCurrency(transaction)) ?? '';
    const isRequestSettled = isSettled(IOUReportID);
    const isApproved = isReportApproved({report: iouReport});
    if (isRequestSettled) {
        return translate('iou.payerSettled', formattedAmount);
    }
    if (isApproved) {
        return translate('iou.approvedAmount', formattedAmount);
    }
    if (isSplitBillReportAction(reportAction)) {
        translationKey = 'iou.didSplitAmount';
    } else if (isTrackExpenseAction(reportAction)) {
        translationKey = 'iou.trackedAmount';
    } else {
        translationKey = 'iou.expenseAmount';
    }
    return translate(translationKey, formattedAmount, getMerchantOrDescription(transaction));
}

/**
 * Checks if a report is a group chat.
 *
 * A report is a group chat if it meets the following conditions:
 * - Not a chat thread.
 * - Not a task report.
 * - Not an expense / IOU report.
 * - Not an archived room.
 * - Not a public / admin / announce chat room (chat type doesn't match any of the specified types).
 * - More than 2 participants.
 *
 */
// TODO: currentUserAccountID will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isDeprecatedGroupDM(report: OnyxEntry<Report>, isReportArchived = false, currentUserAccountID?: number): boolean {
    return !!(
        report &&
        !isChatThread(report) &&
        !isTaskReport(report) &&
        !isInvoiceReport(report) &&
        !isMoneyRequestReport(report) &&
        !isReportArchived &&
        !Object.values(CONST.REPORT.CHAT_TYPE).some((chatType) => chatType === getChatType(report)) &&
        Object.keys(report.participants ?? {})
            .map(Number)
            .filter((accountID) => accountID !== (currentUserAccountID ?? deprecatedCurrentUserAccountID)).length > 1
    );
}

/**
 * A "root" group chat is the top level group chat and does not refer to any threads off of a Group Chat
 */
function isRootGroupChat(report: OnyxEntry<Report>, isReportArchived = false): boolean {
    // Excluded via `isThread` rather than `isChatThread`: the backend gives a task the parent's chatType, and
    // `isChatThread` only matches type CHAT, so a task off a group chat would otherwise read as the root chat.
    return !isThread(report) && (isGroupChat(report) || isDeprecatedGroupDM(report, isReportArchived));
}

/**
 * Assume any report without a reportID is unusable.
 */
function isValidReport(report?: OnyxEntry<Report>): boolean {
    return !!report?.reportID;
}

/**
 * Returns the account IDs that count as participants of a report: its participants, owner and manager.
 * Build it once when checking many account IDs against the same report.
 */
function getReportParticipantAccountIDSet(report: OnyxEntry<Report>): Set<number> {
    const accountIDs = new Set<number>();
    for (const accountID of [...Object.keys(report?.participants ?? {}).map(Number), report?.ownerAccountID, report?.managerID]) {
        if (accountID) {
            accountIDs.add(accountID);
        }
    }
    return accountIDs;
}

/**
 * Check to see if we are a participant of this report.
 */
function isReportParticipant(accountID: number | undefined, report: OnyxEntry<Report>): boolean {
    if (!accountID) {
        return false;
    }
    return getReportParticipantAccountIDSet(report).has(accountID);
}

/**
 * Check to see if the current user has access to view the report.
 */
function canCurrentUserOpenReport(report: OnyxEntry<Report>, isDefaultRoomsBetaEnabled: boolean, hasGuidesEmails: boolean, isReportArchived = false): boolean {
    return (isReportParticipant(deprecatedCurrentUserAccountID, report) || isPublicRoom(report)) && canAccessReport(report, isDefaultRoomsBetaEnabled, hasGuidesEmails, isReportArchived);
}

function shouldUseFullTitleToDisplay(report: OnyxEntry<Report>): boolean {
    return (
        isMoneyRequestReport(report) || isPolicyExpenseChat(report) || isChatRoom(report) || isChatThread(report) || isTaskReport(report) || isGroupChat(report) || isInvoiceReport(report)
    );
}

function getRoom(type: ValueOf<typeof CONST.REPORT.CHAT_TYPE>, policyID: string): OnyxEntry<Report> {
    const room = Object.values(deprecatedAllReports ?? {}).find((report) => report?.policyID === policyID && report?.chatType === type && !isThread(report));
    return room;
}

/**
 *  We only want policy members who are members of the report to be able to modify the report description, but not in thread chat.
 */
function canEditReportDescription(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, isReportArchived = false): boolean {
    return (
        !isMoneyRequestReport(report) &&
        !isReportArchived &&
        isChatRoom(report) &&
        !isChatThread(report) &&
        !isEmpty(policy) &&
        hasParticipantInArray(report, deprecatedCurrentUserAccountID ? [deprecatedCurrentUserAccountID] : []) &&
        !isAuditor(report) &&
        !hasReadOnlyAllReportsAccess(policy) &&
        !isPolicyGuest(policy)
    );
}

function getReportActionWithSmartscanError(
    reportActions: ReportAction[],
    report: OnyxEntry<Report>,
    allTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
    reports?: OnyxCollection<Report>,
): ReportAction | undefined {
    return reportActions.find((action) => {
        const isReportPreview = isReportPreviewAction(action);
        const isSplitOrTrackAction = isSplitBillReportAction(action) || isTrackExpenseAction(action);
        if (!isSplitOrTrackAction && !isReportPreview) {
            return false;
        }
        const IOUReportID = getIOUReportIDFromReportActionPreview(action);
        const iouReport = IOUReportID ? reports?.[`${ONYXKEYS.COLLECTION.REPORT}${IOUReportID}`] : undefined;
        // Most previews in an old chat link to settled reports, so rule those out with a lookup before scanning the report's actions.
        const isReportPreviewError =
            isReportPreview && !isSettled(IOUReportID) && shouldShowRBRForMissingSmartscanFields(iouReport ?? report, IOUReportID, allTransactions, currentUserAccountID);
        if (isReportPreviewError) {
            return true;
        }

        const transactionID = isSplitOrTrackAction ? getOriginalMessage(action)?.IOUTransactionID : undefined;
        const transaction = allTransactions?.[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
        // hasMissingSmartscanFieldsForRBR skips DELETE-pending transactions (see its doc).
        const isTransactionThreadError = isSplitOrTrackAction && hasMissingSmartscanFieldsForRBR(transaction, report);

        return isTransactionThreadError;
    });
}

/**
 * Checks if report action has error when smart scanning
 */
function hasSmartscanError(
    reportActions: ReportAction[],
    report: OnyxEntry<Report>,
    allTransactions: OnyxCollection<Transaction>,
    currentUserAccountID: number,
    reports?: OnyxCollection<Report>,
): boolean {
    return !!getReportActionWithSmartscanError(reportActions, report, allTransactions, currentUserAccountID, reports);
}

function shouldAutoFocusOnKeyPress(event: KeyboardEvent): boolean {
    if (event.key.length > 1) {
        return false;
    }

    // If a key is pressed in combination with Meta, Control or Alt do not focus
    if (event.ctrlKey || event.metaKey) {
        return false;
    }

    if (event.code === 'Space') {
        return false;
    }

    return true;
}

/**
 * Navigates to the appropriate screen based on the presence of a private note for the current user.
 */
function navigateToPrivateNotes(report: OnyxEntry<Report>, accountID: number, includeReportIDInQuery = false) {
    if (isEmpty(report) || !accountID) {
        return;
    }
    const currentUserPrivateNote = report.privateNotes?.[accountID]?.note ?? '';
    const privateNotesEditRoute = includeReportIDInQuery
        ? createDynamicRoute(DYNAMIC_ROUTES.PRIVATE_NOTES_EDIT.getRoute(accountID, report.reportID))
        : createDynamicRoute(DYNAMIC_ROUTES.PRIVATE_NOTES_EDIT.getRoute(accountID));
    const privateNotesListRoute = includeReportIDInQuery
        ? createDynamicRoute(DYNAMIC_ROUTES.PRIVATE_NOTES_LIST.getRoute(report.reportID))
        : createDynamicRoute(DYNAMIC_ROUTES.PRIVATE_NOTES_LIST.path);

    if (isEmpty(currentUserPrivateNote)) {
        Navigation.navigate(privateNotesEditRoute);
        return;
    }
    Navigation.navigate(privateNotesListRoute);
}

/**
 * Check if Report has any held expenses
 *
 * @warning Use `hasHeldExpensesFromTransactions` instead.
 */
function hasHeldExpenses(allReportTransactions: Transaction[]): boolean {
    return allReportTransactions.some((transaction) => isOnHoldTransactionUtils(transaction));
}

/**
 * Check if Report has any held expenses
 */
function hasHeldExpensesFromTransactions(allReportTransactions: Transaction[]): boolean {
    return allReportTransactions.some((transaction) => isOnHoldTransactionUtils(transaction));
}

/**
 * Check if all expenses in the Report are on hold
 */
function hasOnlyHeldExpenses(allReportTransactions: Transaction[]): boolean {
    return allReportTransactions.length > 0 && !allReportTransactions.some((transaction) => !isOnHoldTransactionUtils(transaction));
}

/**
 * Checks if thread replies should be displayed
 */
function shouldDisplayThreadReplies(reportAction: OnyxInputOrEntry<ReportAction>, isThreadReportParentAction: boolean, isAgentProcessingInThread = false): boolean {
    const hasReplies = (reportAction?.childVisibleActionCount ?? 0) > 0 && !!reportAction?.childCommenterCount;
    return (hasReplies || isAgentProcessingInThread) && !isThreadReportParentAction;
}

/**
 * Check if money report has any transactions updated optimistically
 */
function hasUpdatedTotal(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): boolean {
    if (!report) {
        return true;
    }

    const allReportTransactions = getReportTransactions(report.reportID);

    const hasPendingTransaction = allReportTransactions.some((transaction) => !!transaction.pendingAction);
    const hasTransactionWithDifferentCurrency = allReportTransactions.some((transaction) => transaction.currency !== report.currency);
    const hasDifferentWorkspaceCurrency = report.pendingFields?.createChat && isExpenseReport(report) && report.currency !== policy?.outputCurrency;
    const hasOptimisticHeldExpense = hasHeldExpenses(allReportTransactions) && report?.unheldTotal === undefined;

    return !(hasPendingTransaction && (hasTransactionWithDifferentCurrency || hasDifferentWorkspaceCurrency)) && !hasOptimisticHeldExpense && !isReportTotalPending(report);
}

/**
 * Return held and full amount formatted with used currency
 */
function getNonHeldAndFullAmount(
    iouReport: OnyxEntry<Report>,
    shouldExcludeNonReimbursables: boolean,
    allReportTransactions: Transaction[],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
): NonHeldAndFullAmount {
    // if the report is an expense report, the total amount should be negated
    const coefficient = isExpenseReport(iouReport) ? -1 : 1;

    // Prefer the freshly computed totals from the backend. The stored total column can lag behind the
    // sum of the underlying transactions, so deriving from reimbursableTotal/nonReimbursableTotal keeps
    // displayed amounts in sync with what the user actually entered.
    const reimbursableTotal = getReimbursableTotal(iouReport);
    const unheldReimbursableTotal = getUnheldReimbursableTotal(iouReport);

    let total: number;
    let unheldTotal: number;
    if (shouldExcludeNonReimbursables) {
        total = reimbursableTotal;
        unheldTotal = unheldReimbursableTotal;
    } else {
        total = reimbursableTotal + (iouReport?.nonReimbursableTotal ?? 0);
        unheldTotal = iouReport?.unheldTotal ?? unheldReimbursableTotal + (iouReport?.unheldNonReimbursableTotal ?? 0);
    }

    const adjustedUnheldTotal = unheldTotal * coefficient;
    const adjustedTotal = total * coefficient;

    // For the "approve unheld" option to be valid, we need:
    // 1. There should be held expenses
    // 2. For expense reports with negative totals, we need to ensure the unheld amount is valid
    //    by checking that the absolute values are meaningful and different
    const hasHeldExpensesLocal = hasHeldExpenses(allReportTransactions);
    const hasValidNonHeldAmount =
        hasHeldExpensesLocal &&
        // For normal cases (positive amounts or IOU reports)
        (adjustedUnheldTotal >= 0 ||
            // For expense reports with negative amounts, check if amounts are meaningful
            (isExpenseReport(iouReport) && Math.abs(adjustedUnheldTotal) > 0 && Math.abs(adjustedUnheldTotal) !== Math.abs(adjustedTotal)));

    return {
        nonHeldAmount: convertToDisplayString(adjustedUnheldTotal, iouReport?.currency),
        fullAmount: convertToDisplayString(adjustedTotal, iouReport?.currency),
        hasValidNonHeldAmount,
    };
}

/**
 * Disable reply in thread action if:
 *
 * - The action is listed in the thread-disabled list
 * - The action is a split expense action
 * - The action is deleted and is not threaded
 * - The report is archived and the action is not threaded
 * - The action is a whisper action and it's neither a report preview nor IOU action
 * - The action is the thread's first chat
 */
function shouldDisableThread(reportAction: OnyxInputOrEntry<ReportAction>, isThreadReportParentAction: boolean, isReportArchived = false): boolean {
    const isSplitBillAction = isSplitBillReportAction(reportAction);
    const isDeletedActionLocal = isDeletedAction(reportAction);
    const isReportPreviewActionLocal = isReportPreviewAction(reportAction);
    const isIOUAction = isMoneyRequestAction(reportAction);
    const isWhisperActionLocal = isWhisperAction(reportAction) || isActionableTrackExpense(reportAction);
    const isDynamicWorkflowRoutedAction = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED);
    const isActionDisabled = CONST.REPORT.ACTIONS.THREAD_DISABLED.some((action: string) => action === reportAction?.actionName);
    return (
        isActionDisabled ||
        isSplitBillAction ||
        (isDeletedActionLocal && !reportAction?.childVisibleActionCount) ||
        (isReportArchived && !reportAction?.childVisibleActionCount) ||
        (isWhisperActionLocal && !isReportPreviewActionLocal && !isIOUAction) ||
        isThreadReportParentAction ||
        isDynamicWorkflowRoutedAction
    );
}

/**
 * The <ReportActionsListItemRenderer> does not render some ancestor report actions in a thread.
 * So we exclude report-preview action, transaction-thread action unless it is a sent-money action and
 * trip-preview action that is the first ancestor report action in the hierarchy.
 *
 * @param ancestorReportAction - The ancestor report action we determine whether it should be excluded
 * @param isFirstAncestor - Whether it is the first report action in the hierarchy
 * @returns boolean - true if the ancestor report action should be excluded, false otherwise
 */
function shouldExcludeAncestorReportAction(ancestorReportAction: ReportAction, isFirstAncestor: boolean): boolean {
    if (isTripPreview(ancestorReportAction)) {
        return !isFirstAncestor;
    }

    // Exclude transaction threads except sent-money actions
    if (isTransactionThread(ancestorReportAction)) {
        return !isSentMoneyReportAction(ancestorReportAction);
    }

    return isReportPreviewAction(ancestorReportAction);
}

type ParentReportLink = {
    /** ID of the parent report */
    reportID: string;

    /** ID of the action in the parent report that the child report was created from */
    reportActionID: string;

    /** The parent report, from the reports or the report drafts collection */
    report: Report;
};

/**
 * Traverses up the report hierarchy with the `parentReportID` until the root report and returns the parent links,
 * from the immediate parent to the top-most one. Stops at the first parent missing from both collections.
 *
 * @param report - The report to start from.
 * @param reportCollection - Collection of reports.
 * @param reportDraftCollection - Collection of report drafts.
 * @returns The parent links of the report.
 */
function getParentReportChain(report: OnyxEntry<Report>, reportCollection: OnyxCollection<Report>, reportDraftCollection: OnyxCollection<Report>): ParentReportLink[] {
    const chain: ParentReportLink[] = [];
    const visitedReportIDs = new Set<string>(report?.reportID ? [report.reportID] : []);
    let currentReport = report;

    // The visited check stops a malformed parent cycle from looping forever or listing the starting report as its own ancestor.
    while (currentReport?.parentReportID && currentReport?.parentReportActionID && !visitedReportIDs.has(currentReport.parentReportID)) {
        visitedReportIDs.add(currentReport.parentReportID);
        const parentReport =
            reportCollection?.[`${ONYXKEYS.COLLECTION.REPORT}${currentReport.parentReportID}`] ??
            reportDraftCollection?.[`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${currentReport.parentReportID}`];
        if (!parentReport) {
            break;
        }
        chain.push({reportID: currentReport.parentReportID, reportActionID: currentReport.parentReportActionID, report: parentReport});
        currentReport = parentReport;
    }

    return chain;
}

/**
 * Traverses up the report hierarchy with the `parentReportID` until the root report,
 * then returns the ancestor reports and their associated actions based on `parentReportActionID`.
 *
 * @param report - The report for which to fetch ancestor reports and actions.
 * @param reportCollection - Collection of reports.
 * @param reportDraftCollection - Collection of report drafts.
 * @param reportActionsCollection - Collection of report actions.
 * @param shouldExcludeAncestorReportActionCallback - Callback to determine if an ancestor should be excluded. Check shouldExcludeAncestorReportAction for example.
 * @returns An array of ancestor reports and their associated actions.
 */
function getAncestors(
    report: OnyxEntry<Report>,
    reportCollection: OnyxCollection<Report>,
    reportDraftCollection: OnyxCollection<Report>,
    reportActionsCollection: OnyxCollection<ReportActions>,
    shouldExcludeAncestorReportActionCallback: (reportAction: ReportAction, isFirstAncestor: boolean) => boolean = () => false,
): Ancestor[] {
    const ancestors: Ancestor[] = [];

    for (const {reportID, reportActionID, report: ancestorReport} of getParentReportChain(report, reportCollection, reportDraftCollection)) {
        const ancestorReportActions = reportActionsCollection?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`];
        const ancestorReportAction = ancestorReportActions?.[reportActionID];
        if (!ancestorReportAction || shouldExcludeAncestorReportActionCallback(ancestorReportAction, ancestors.length === 0)) {
            return ancestors;
        }
        // To maintain the order from the top-most ancestor down to the immediate parent
        // we `unshift` (push) each ancestor to the start of the array.
        ancestors.unshift({
            report: ancestorReport,
            reportAction: ancestorReportAction,
            // Pass the actions we were given, so the marker is decided from the same data the caller subscribed to.
            shouldDisplayNewMarker: isCurrentActionUnread(ancestorReport, ancestorReportAction, getSortedReportActions(Object.values(ancestorReportActions ?? {}))),
        });
    }

    return ancestors;
}

/**
 * Get optimistic data of the ancestor report actions
 * @param ancestors The thread report ancestors
 * @param lastVisibleActionCreated Last visible action created of the child report
 * @param type The type of action in the child report
 */
function getOptimisticDataForAncestors(
    ancestors: Ancestor[],
    lastVisibleActionCreated: string,
    type: string,
    commenterAccountID?: number,
): Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> {
    let previousActionDeleted = false;
    return ancestors.map(({report: ancestorReport, reportAction: ancestorReportAction}, index) => {
        const updatedReportAction = updateOptimisticParentReportAction(
            ancestorReportAction,
            lastVisibleActionCreated,
            type,
            previousActionDeleted ? index + 1 : undefined,
            commenterAccountID,
        );
        previousActionDeleted = isDeletedAction(ancestorReportAction) && updatedReportAction.childVisibleActionCount === 0;
        return {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${ancestorReport.reportID}`,
            value: {
                [ancestorReportAction.reportActionID]: updatedReportAction,
            },
        };
    });
}

function canBeAutoReimbursed(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): boolean {
    if (isEmptyObject(policy)) {
        return false;
    }
    const reimbursableTotal = getMoneyRequestSpendBreakdown(report).totalDisplaySpend;
    const autoReimbursementLimit = policy?.autoReimbursement?.limit ?? policy?.autoReimbursementLimit ?? 0;
    const isAutoReimbursable =
        isGroupPolicyPolicyUtils(policy) &&
        getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_YES &&
        autoReimbursementLimit >= reimbursableTotal &&
        reimbursableTotal > 0 &&
        CONST.DIRECT_REIMBURSEMENT_CURRENCIES.some((currency) => currency === report?.currency);
    return isAutoReimbursable;
}

/** Check if the current user is an owner of the report */
function isReportOwner(report: OnyxInputOrEntry<Report>, currentUserAccountID = deprecatedCurrentUserAccountID): boolean {
    return report?.ownerAccountID === currentUserAccountID;
}

function isApproverAllowedToApprove(policy: OnyxEntry<Policy>, isApproverReportOwner: boolean): boolean {
    return !isApproverReportOwner || (!isSubmitPolicy(policy) && !policy?.preventSelfApproval);
}

function isAllowedToApproveExpenseReport(report: OnyxEntry<Report>, approverAccountID?: number, reportPolicy?: OnyxEntry<Policy>): boolean {
    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = reportPolicy ?? getPolicy(report?.policyID);
    const accountID = approverAccountID ?? deprecatedCurrentUserAccountID;
    const effectiveSubmitterAccountID = getEffectiveSubmitter(report);
    const isEffectiveSubmitter = effectiveSubmitterAccountID !== undefined && accountID === effectiveSubmitterAccountID;

    return isApproverAllowedToApprove(policy, isEffectiveSubmitter);
}

function canReassignAsApprover({
    report,
    currentUserAccountID,
    areStrictPolicyRulesEnabled,
}: {
    report: OnyxEntry<Report>;
    currentUserAccountID: number;
    areStrictPolicyRulesEnabled: boolean;
}): boolean {
    return report?.managerID === currentUserAccountID && !areStrictPolicyRulesEnabled;
}

/**
 * What missing payment method does this report action indicate, if any?
 */
function getMissingPaymentMethodForQueuedPayment(
    userWalletTierName: string | undefined,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED>,
    bankAccountList: OnyxEntry<BankAccountList>,
): MissingPaymentMethod | undefined {
    const paymentType = getOriginalMessage(reportAction)?.paymentType;
    if (paymentType === CONST.IOU.PAYMENT_TYPE.EXPENSIFY) {
        return !userWalletTierName || userWalletTierName === CONST.WALLET.TIER_NAME.SILVER ? CONST.MISSING_PAYMENT_METHODS.WALLET : undefined;
    }

    return !hasCreditBankAccount(bankAccountList) ? CONST.MISSING_PAYMENT_METHODS.BANK_ACCOUNT : undefined;
}

/**
 * What missing payment method does this action indicate for the current report submitter, if any?
 */
function getIndicatedMissingPaymentMethod(
    userWalletTierName: string | undefined,
    reportId: string | undefined,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED>,
    bankAccountList: OnyxEntry<BankAccountList>,
): MissingPaymentMethod | undefined {
    const report = reportId ? getReport(reportId, deprecatedAllReports) : undefined;

    // The bill's owner pays the vendor, so the owner has no bank account to add.
    if (isBillReport(report)) {
        return undefined;
    }

    const isSubmitterOfUnsettledReport = !!reportId && isCurrentUserSubmitter(report) && !isSettled(reportId);
    if (!isSubmitterOfUnsettledReport) {
        return undefined;
    }

    return getMissingPaymentMethodForQueuedPayment(userWalletTierName, reportAction, bankAccountList);
}

/**
 * Whether a SmartScan expense creates a separate report under the ASAP Submit beta.
 * Adding to an existing report or submitting a tracked expense stays on the target report instead.
 */
function willScanRequestCreateNewReport(isScanRequest: boolean, isASAPSubmitBetaEnabled: boolean, action?: IOUAction, isFromExistingReport?: boolean): boolean {
    return !isFromExistingReport && action !== CONST.IOU.ACTION.SUBMIT && isScanRequest && isASAPSubmitBetaEnabled;
}

/**
 * Used from expense actions to decide if we need to build an optimistic expense report.
 * Create a new report if:
 * - we don't have an iouReport set in the chatReport
 * - we have one, but it's waiting on the payee adding a bank account
 * - we have one, but we can't add more transactions to it due to: report is approved or settled
 * - It is a SmartScan request, the user is in the ASAP Submit beta, and the action is not "submit"
 */
function shouldCreateNewMoneyRequestReport(
    existingIOUReport: OnyxInputOrEntry<Report> | undefined,
    chatReport: OnyxInputOrEntry<Report>,
    isScanRequest: boolean,
    isASAPSubmitBetaEnabled: boolean,
    rules: OnyxCollection<Rule>,
    action?: IOUAction,
    isFromExistingReport?: boolean,
): boolean {
    if (existingIOUReport && !!existingIOUReport.errorFields?.createChat) {
        return true;
    }

    return (
        !existingIOUReport ||
        isReportPendingDelete(existingIOUReport) ||
        hasIOUWaitingOnCurrentUserBankAccount(chatReport) ||
        !canAddTransaction(existingIOUReport, rules) ||
        willScanRequestCreateNewReport(isScanRequest, isASAPSubmitBetaEnabled, action, isFromExistingReport)
    );
}

type CanDuplicateExpenseIntoSourceReportParams = {
    sourceReport: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    currentUserLogin: string;
    isSourceReportArchived: boolean;
    isChatReportArchived: boolean;
    isASAPSubmitBetaEnabled: boolean;
    rules: OnyxCollection<Rule>;
};

/**
 * Whether a duplicated expense can be added to the expense report its source lives on, instead of the default workspace chat.
 * Reuses `shouldCreateNewMoneyRequestReport` so this always agrees with the report the money request builder will pick.
 * Duplicates are never scan requests because the receipt is stripped, so `isScanRequest` is always false here.
 */
function canDuplicateExpenseIntoSourceReport({
    sourceReport,
    chatReport,
    policy,
    currentUserLogin,
    isSourceReportArchived,
    isChatReportArchived,
    isASAPSubmitBetaEnabled,
    rules,
}: CanDuplicateExpenseIntoSourceReportParams): boolean {
    // Duplicating always creates a new expense, so a source workspace that can't take one (archived, approve-only
    // members, Teachers Unite) makes the copy go to the default workspace instead
    if (!isExpenseReport(sourceReport) || isSourceReportArchived || !chatReport || isChatReportArchived || !canCreateReportOnPolicy(policy, currentUserLogin)) {
        return false;
    }

    return !shouldCreateNewMoneyRequestReport(sourceReport, chatReport, false, isASAPSubmitBetaEnabled, rules, CONST.IOU.ACTION.CREATE, true);
}

/** Precomputed report-action error state used to make per-transaction RBR checks O(1). */
type ActionErrorsByTransaction = {
    /** A non-money-request action (or money-request action without an IOUTransactionID) has errors, flagging every transaction. */
    hasGlobalActionError: boolean;

    /** Transaction IDs of money-request actions whose `IOUTransactionID` has errors. */
    transactionIDsWithActionError: Set<string>;
};

/**
 * Computes report-action error state in a single pass so that per-transaction RBR checks become O(1) lookups
 * instead of re-scanning every report action for every transaction (O(transactions × actions)).
 *
 * - `hasGlobalActionError`: a non-money-request action (or money-request action without an IOUTransactionID) has
 *   errors. This flags every transaction, matching the original `.some()` fall-through behavior.
 * - `transactionIDsWithActionError`: money-request actions whose `IOUTransactionID` has errors, keyed by transaction.
 */
function getActionErrorsByTransaction(reportID: string | undefined, reportActions: OnyxEntry<ReportActions> | undefined): ActionErrorsByTransaction {
    const transactionIDsWithActionError = new Set<string>();
    if (!reportID) {
        return {hasGlobalActionError: false, transactionIDsWithActionError};
    }
    let hasGlobalActionError = false;
    for (const action of Object.values(reportActions ?? {})) {
        if (!action || isEmptyValueObject(action.errors)) {
            continue;
        }
        const iouTransactionID = isMoneyRequestAction(action) ? getOriginalMessage(action)?.IOUTransactionID : undefined;
        if (iouTransactionID) {
            transactionIDsWithActionError.add(iouTransactionID);
        } else {
            hasGlobalActionError = true;
        }
    }
    return {hasGlobalActionError, transactionIDsWithActionError};
}

/**
 * Checks if report contains actions with errors
 */
function hasActionWithErrorsForTransaction(
    reportID: string | undefined,
    transaction: Transaction | undefined,
    reportActions: OnyxEntry<ReportActions> | undefined,
    actionErrors?: ActionErrorsByTransaction,
): boolean {
    if (!reportID) {
        return false;
    }
    const {hasGlobalActionError, transactionIDsWithActionError} = actionErrors ?? getActionErrorsByTransaction(reportID, reportActions);
    return hasGlobalActionError || (!!transaction?.transactionID && transactionIDsWithActionError.has(transaction.transactionID));
}

function isNonAdminOrOwnerOfPolicyExpenseChat(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>): boolean {
    return isPolicyExpenseChat(report) && !(isPolicyAdminPolicyUtils(policy) || isPolicyOwner(policy, deprecatedCurrentUserAccountID) || isReportOwner(report));
}

function isAdminOwnerApproverOrReportOwner(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, currentUserAccountID: number | undefined): boolean {
    const isApprover = isMoneyRequestReport(report) && report?.managerID !== null && currentUserAccountID === report?.managerID;
    return isPolicyAdminPolicyUtils(policy) || isPolicyOwner(policy, deprecatedCurrentUserAccountID) || isReportOwner(report) || isApprover;
}

function isNonOwnerMangerOfIOUReport(report: OnyxEntry<Report>, currentUserAccountID: number | undefined): boolean {
    const isOwner = report?.ownerAccountID === currentUserAccountID;
    const isManager = report?.managerID === currentUserAccountID;
    return isIOUReport(report) && !isOwner && !isManager;
}

/**
 * Whether the user can join a report
 */
// TODO: currentUserEmail will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function canJoinChat(
    report: OnyxEntry<Report>,
    parentReportAction: OnyxInputOrEntry<ReportAction>,
    policy: OnyxEntry<Policy>,
    parentReport: OnyxEntry<Report>,
    isReportArchived = false,
    currentUserEmail?: string,
): boolean {
    // We disabled thread functions for whisper action
    // So we should not show join option for existing thread on whisper message that has already been left, or manually leave it
    if (isWhisperAction(parentReportAction)) {
        return false;
    }

    // If the notification preference of the chat is not hidden that means we have already joined the chat
    if (!isHiddenForCurrentUser(report)) {
        return false;
    }

    const isExpenseChat =
        isMoneyRequestReport(report) ||
        isMoneyRequest(report) ||
        isInvoiceReport(report) ||
        // The parent report can be an inaccessible private self DM when an admin opens an unreported expense.
        isTransactionThread(parentReportAction) ||
        isTrackExpenseReportNew(report, parentReport, parentReportAction) ||
        isInvoiceReport(parentReport);
    // Anyone viewing these chat types is already a participant and therefore cannot join
    if (isRootGroupChat(report, isReportArchived) || isSelfDM(report) || isInvoiceRoom(report) || isSystemChat(report) || isExpenseChat) {
        return false;
    }

    // The user who is a member of the workspace has already joined the public announce room.
    if (isPublicAnnounceRoom(report) && !isEmptyObject(policy)) {
        return false;
    }

    // For restricted visibility rooms, the user must be a workspace member with room access to join
    if (
        isUserCreatedPolicyRoom(report) &&
        report?.visibility === CONST.REPORT.VISIBILITY.RESTRICTED &&
        !canMemberReadPolicyUtils(policy, currentUserEmail ?? deprecatedCurrentUserEmail ?? '', CONST.POLICY.POLICY_FEATURE.ROOMS)
    ) {
        return false;
    }

    if (isReportArchived) {
        return false;
    }

    // Workspace admins are hidden members of trip rooms like they are of workspace chats, and post without joining
    if (isTripRoom(report) && (isPolicyAdminPolicyUtils(policy) || isPolicyOwner(policy, deprecatedCurrentUserAccountID))) {
        return false;
    }

    return isChatThread(report) || isUserCreatedPolicyRoom(report) || isNonAdminOrOwnerOfPolicyExpenseChat(report, policy);
}

/**
 * Whether the user can leave a report
 */
function canLeaveChat(
    report: OnyxEntry<Report>,
    policy: OnyxEntry<Policy>,
    currentUserAccountID: number | undefined,
    isAnonymousUser: boolean,
    isReportArchived = false,
    parentReportAction?: ReportAction,
): boolean {
    if (isSupportTicket(report)) {
        // The customer and assigned support rep must stay on the ticket. Other invited participants can leave.
        return (
            !isReportArchived &&
            !isAnonymousUser &&
            !!currentUserAccountID &&
            !isHiddenForCurrentUser(getReportNotificationPreference(report, currentUserAccountID)) &&
            report?.ownerAccountID !== currentUserAccountID &&
            report?.managerID !== currentUserAccountID
        );
    }

    if (isRootGroupChat(report, isReportArchived)) {
        return true;
    }

    if (isPolicyExpenseChat(report) && !report?.isOwnPolicyExpenseChat && !isPolicyAdminPolicyUtils(policy)) {
        return true;
    }

    if (isPublicRoom(report) && isAnonymousUser) {
        return false;
    }

    if (isHiddenForCurrentUser(report)) {
        return false;
    }

    // Self DMs and tracked expenses keep their participants, who cannot rejoin after leaving.
    // Leaving a tracked expense can also send an admin to the owner's inaccessible private self DM.
    if (isSelfDM(report) || isTrackExpenseAction(parentReportAction)) {
        return false;
    }

    // The user who is a member of the workspace cannot leave the public announce room.
    if (isPublicAnnounceRoom(report) && !isEmptyObject(policy)) {
        return false;
    }

    if (isInvoiceRoom(report)) {
        return canLeaveInvoiceRoom(report);
    }

    return (
        (isChatThread(report) && !!getReportNotificationPreference(report)) ||
        isUserCreatedPolicyRoom(report) ||
        isNonAdminOrOwnerOfPolicyExpenseChat(report, policy) ||
        isNonOwnerMangerOfIOUReport(report, currentUserAccountID)
    );
}

/**
 * Check if a report is forwarded or not
 */
function isForwardedReport(report: OnyxEntry<Report>, rules: OnyxCollection<Rule>, reportOwnerLogin: string | undefined, reportManagerLogin: string | undefined): boolean {
    return isProcessingReport(report) && !isAwaitingFirstLevelApproval(report, rules, reportOwnerLogin, reportManagerLogin);
}

function isReportOutstanding(
    iouReport: OnyxInputOrEntry<Report>,
    policyID: string | undefined,
    rules: OnyxCollection<Rule>,
    reportOwnerLogin: string | undefined,
    reportManagerLogin: string | undefined,
    reportNameValuePair: OnyxInputOrEntry<ReportNameValuePairs>,
    allowSubmitted = true,
): boolean {
    if (
        !iouReport ||
        isEmptyObject(iouReport) ||
        !isExpenseReport(iouReport) ||
        // A bill's expenses come only from the vendor's invoice, so users can't add or move expenses to it.
        isBillReport(iouReport) ||
        iouReport?.stateNum === undefined ||
        iouReport?.statusNum === undefined ||
        iouReport?.policyID !== policyID ||
        isForwardedReport(iouReport, rules, reportOwnerLogin, reportManagerLogin)
    ) {
        return false;
    }
    if (isArchivedReport(reportNameValuePair)) {
        return false;
    }

    // The current route can be any screen, so its params are checked before reportID is read
    const currentRouteParams: unknown = navigationRef.getCurrentRoute()?.params;
    const activeReportID = isRecord(currentRouteParams) && typeof currentRouteParams.reportID === 'string' ? currentRouteParams.reportID : undefined;
    const activeReport = deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${activeReportID}`];
    if (allowSubmitted || isProcessingReport(activeReport) || canAddTransaction(iouReport, rules, false, false)) {
        return iouReport.stateNum <= CONST.REPORT.STATE_NUM.SUBMITTED && iouReport.statusNum <= CONST.REPORT.STATE_NUM.SUBMITTED;
    }
    return iouReport.stateNum < CONST.REPORT.STATE_NUM.SUBMITTED && iouReport.statusNum < CONST.REPORT.STATE_NUM.SUBMITTED;
}

function getOwnerReportsManagerIDs(reports: OnyxCollection<Report>, ownerAccountID: number | undefined): Array<number | undefined> {
    return Object.values(reports ?? {}).flatMap((report) => (report?.ownerAccountID === ownerAccountID ? [report?.managerID] : []));
}

/**
 * Get outstanding expense reports for a given policy ID
 * @param policyID - The policy ID to filter reports by
 * @param reportOwnerAccountID - The accountID of the report owner
 * @param reports - Collection of reports to filter
 * @returns Array of outstanding expense reports
 */
function getOutstandingReportsForUser(
    policyID: string | undefined,
    reportOwnerAccountID: number | undefined,
    reportOwnerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    reports: OnyxCollection<Report> = deprecatedAllReports,
    allowSubmitted = true,
): Array<OnyxEntry<Report>> {
    if (!reports) {
        return [];
    }
    // Check the owner before isReportOutstanding, which can scan approval rules and read the current route for each report in the workspace
    return Object.values(reports).filter(
        (report) =>
            report?.pendingFields?.preview !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE &&
            report?.ownerAccountID === reportOwnerAccountID &&
            isReportOutstanding(
                report,
                policyID,
                rules,
                reportOwnerLogin,
                getLoginByAccountID(report?.managerID, personalDetails),
                reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report?.reportID}`],
                allowSubmitted,
            ),
    );
}

/**
 * Get the submitter's most recently created open report for a policy, or null when they have none.
 *
 * This is the fallback used when creating an expense on a workspace chat whose `iouReportID` can't be resolved,
 * so the expense joins the submitter's existing open report instead of starting a new one.
 *
 * Only reports that are still open qualify. `allowSubmitted = false` is not enough on its own: `isReportOutstanding`
 * also returns submitted reports when `canAddTransaction` is true, which it is for a report awaiting first-level
 * approval. Submitting a report clears the chat's `iouReportID`, which is precisely when this fallback runs, so
 * without the open-only filter the next expense would land on the report the submitter just sent for approval.
 *
 * @param policyID - The policy ID to filter reports by
 * @param reportOwnerAccountID - The accountID of the report owner
 * @param reports - Collection of reports to filter
 */
function getNewestOutstandingReportForUser(
    policyID: string | undefined,
    reportOwnerAccountID: number | undefined,
    reportOwnerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    reports: OnyxCollection<Report> = deprecatedAllReports,
): OnyxInputValue<Report> {
    const openReports = getOutstandingReportsForUser(policyID, reportOwnerAccountID, reportOwnerLogin, rules, personalDetails, reportNameValuePairs, reports, false).filter(
        isOpenExpenseReport,
    );

    return openReports.reduce<OnyxInputValue<Report>>((newest, report) => ((report?.created ?? '') > (newest?.created ?? '') ? (report ?? null) : newest), openReports.at(0) ?? null);
}

/**
 * Whether saving the expense for this action goes through the money request builder and its report checks: new expenses and tracked
 * expenses moved to a workspace. Other actions, like editing, move the expense to a report without them.
 */
function isSavedThroughMoneyRequestBuilder(action: IOUAction): boolean {
    return action === CONST.IOU.ACTION.CREATE || action === CONST.IOU.ACTION.SUBMIT || action === CONST.IOU.ACTION.CATEGORIZE || action === CONST.IOU.ACTION.SHARE;
}

/**
 * Returns the report the expense would join before the save path's checks run. The Report field and the report picker both start from
 * it, so they show and mark the same report. For actions saved through the money request builder it matches the builder: the report the
 * workspace chat points at, or the member's newest open report when the chat's iouReportID was cleared, e.g. after a submit.
 *
 * @param chatIOUReport - The report the workspace chat's iouReportID points at
 * @param policyID - The workspace the expense is created in
 * @param reportOwnerAccountID - The member the expense is created for
 * @param outstandingReportsForPolicy - The policy's outstanding reports, from outstandingReportsByPolicyIDSelector
 */
function getMoneyRequestReportCandidate(
    chatIOUReport: OnyxInputOrEntry<Report>,
    action: IOUAction,
    policyID: string | undefined,
    reportOwnerAccountID: number | undefined,
    reportOwnerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    outstandingReportsForPolicy: OnyxCollection<Report>,
): OnyxInputOrEntry<Report> {
    if (chatIOUReport || !isSavedThroughMoneyRequestBuilder(action)) {
        return chatIOUReport;
    }
    return getNewestOutstandingReportForUser(policyID, reportOwnerAccountID, reportOwnerLogin, rules, personalDetails, reportNameValuePairs, outstandingReportsForPolicy ?? {});
}

/**
 * Returns the report a new expense is added to when the user doesn't pick one, or undefined when saving it starts a new report.
 * The Report field and the report picker both read it, so the picker marks the same report the field shows, and picking any
 * other report, including the candidate when saving would skip it, writes the choice to the expense.
 *
 * @param candidateReport - The report the expense would join, from getMoneyRequestReportCandidate
 * @param chatReport - The workspace chat the expense is created in
 */
function getDefaultMoneyRequestReport(
    candidateReport: OnyxInputOrEntry<Report>,
    chatReport: OnyxInputOrEntry<Report>,
    isScanRequest: boolean,
    isASAPSubmitBetaEnabled: boolean,
    rules: OnyxCollection<Rule>,
    action: IOUAction,
): OnyxInputOrEntry<Report> {
    // Actions that skip the save path's checks keep the report they were given.
    if (!isSavedThroughMoneyRequestBuilder(action)) {
        return candidateReport;
    }
    return shouldCreateNewMoneyRequestReport(candidateReport, chatReport, isScanRequest, isASAPSubmitBetaEnabled, rules, action) ? undefined : candidateReport;
}

/**
 * Whether the member is the approver of any of the policy's reports that are waiting for their approval.
 * An approver assigned through "Change approver" is only stored in the report's `managerID`, so they are not covered by `isPolicyApprover`.
 * @param accountID - The accountID of the member to check
 * @param outstandingReportsForPolicy - The policy's outstanding reports, from outstandingReportsByPolicyIDSelector
 * @param privateIsArchivedMap - The archived state of every report, from usePrivateIsArchivedMap
 */
function isApproverOfOutstandingPolicyReports(
    accountID: number | undefined,
    outstandingReportsForPolicy: OnyxCollection<Report>,
    privateIsArchivedMap: Readonly<Record<string, boolean>>,
): boolean {
    if (!accountID) {
        return false;
    }
    return Object.values(outstandingReportsForPolicy ?? {}).some((report) => {
        if (report?.managerID !== accountID || !isProcessingReport(report)) {
            return false;
        }
        return !privateIsArchivedMap[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`];
    });
}

/**
 * Sort outstanding reports by their name, while keeping the selected one at the beginning.
 * @param report1 Details of the first report to be compared.
 * @param report2 Details of the second report to be compared.
 * @param selectedReportID ID of the selected report which needs to be at the beginning.
 */
function sortOutstandingReportsBySelected(
    report1: OnyxEntry<Report>,
    report2: OnyxEntry<Report>,
    selectedReportID: string | undefined,
    localeCompare: LocaleContextProps['localeCompare'],
): number {
    if (report1?.reportID === selectedReportID) {
        return -1;
    }
    if (report2?.reportID === selectedReportID) {
        return 1;
    }
    return localeCompare(report2?.created ?? '', report1?.created ?? '');
}

/**
 * @returns the object to update `report.hasOutstandingChildRequest`
 */
function getOutstandingChildRequest(iouReport: OnyxInputOrEntry<Report>): OutstandingChildRequest {
    if (!iouReport || isEmptyObject(iouReport)) {
        return {};
    }

    if (!isExpenseReport(iouReport)) {
        const {reimbursableSpend} = getMoneyRequestSpendBreakdown(iouReport);
        return {
            hasOutstandingChildRequest: iouReport.managerID === deprecatedCurrentUserAccountID && reimbursableSpend !== 0,
        };
    }

    // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
    const policy = getPolicy(iouReport.policyID);
    const shouldBeManuallySubmitted = isGroupPolicyPolicyUtils(policy) && !policy?.harvesting?.enabled && isOpenReport(iouReport);
    if (shouldBeManuallySubmitted) {
        return {
            hasOutstandingChildRequest: true,
        };
    }

    // We don't need to update hasOutstandingChildRequest in this case
    return {};
}

function canReportBeMentionedWithinPolicy(report: OnyxEntry<Report>, policyID: string | undefined): boolean {
    if (!policyID || report?.policyID !== policyID) {
        return false;
    }

    return isChatRoom(report) && !isInvoiceRoom(report) && !isThread(report);
}

type PrepareOnboardingOnyxDataParams = {
    introSelected: OnyxEntry<IntroSelected>;
    engagementChoice: OnboardingPurpose;
    onboardingMessage: OnboardingMessage;
    adminsChatReportID?: string;
    onboardingPolicyID?: string;
    userReportedIntegration?: OnboardingAccounting;
    wasInvited?: boolean;
    companySize: OnboardingCompanySize | undefined;
    isInvitedAccountant?: boolean;
    onboardingPurposeSelected?: OnboardingPurpose;
    // TODO: isSelfTourViewed will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66424
    isSelfTourViewed?: boolean;
    // TODO: should be required field. Refactor issue: https://github.com/Expensify/App/issues/66412
    currentUserEmail?: string;
    /** The concierge chat report, looked up by conciergeReportID */
    conciergeChat: OnyxEntry<Report>;
    /** The admins chat report, looked up by adminsChatReportID. Falls back to the deprecated module-level Onyx data while the refactor is in progress. */
    adminsChatReport?: OnyxEntry<Report>;
    /** The self-DM report, looked up by ONYXKEYS.SELF_DM_REPORT_ID. Falls back to the deprecated module-level Onyx data while the refactor is in progress. */
    selfDMReport?: OnyxEntry<Report>;
    /** AccountID of the delegate acting on behalf of the current user */
    delegateAccountID: number | undefined;
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number;
    /** Whether onboarding is handled outside the Concierge DM, so no message, tasks, or sign-off should be posted there. */
    shouldSkipConciergeOnboarding?: boolean;
    /** The domain of the user's company, used by the join-workspace onboarding tasks. */
    companyDomain?: string;
    /** The user's work email, used by the join-workspace onboarding tasks. */
    workEmail?: string;
    /** Whether the validation task should resume an account merge instead of validating the current account. */
    shouldResumeAccountMerge?: boolean;
    /** Whether this posts a follow-up Concierge item after onboarding has completed. */
    isIncremental?: boolean;
};

function getValidateEmailTaskLink(targetChatReportID: string | undefined, shouldResumeAccountMerge: boolean) {
    return shouldResumeAccountMerge
        ? `${environmentURL}/${ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(true)}`
        : `${environmentURL}/${createDynamicRoute(DYNAMIC_ROUTES.VERIFY_ACCOUNT.getRoute(true), ROUTES.REPORT_WITH_ID.getRoute(targetChatReportID))}`;
}

function getValidateEmailTaskDescription(workEmail: string, targetChatReportID: string | undefined, shouldResumeAccountMerge: boolean) {
    const validateEmailTask = buildOnboardingMessagesWithoutManageTeam().joinWorkspaceMessages.validateEmail.tasks.find((task) => task.type === CONST.ONBOARDING_TASK_TYPE.VALIDATE_EMAIL);
    if (!validateEmailTask) {
        return '';
    }

    const validateEmailLink = getValidateEmailTaskLink(targetChatReportID, shouldResumeAccountMerge);
    return typeof validateEmailTask.description === 'function' ? validateEmailTask.description({validateEmailLink, workEmail}) : validateEmailTask.description;
}

function prepareOnboardingOnyxData({
    introSelected,
    engagementChoice,
    onboardingMessage,
    adminsChatReportID,
    onboardingPolicyID,
    userReportedIntegration,
    wasInvited,
    companySize,
    isInvitedAccountant,
    onboardingPurposeSelected,
    isSelfTourViewed,
    currentUserEmail,
    conciergeChat,
    adminsChatReport: adminsChatReportParam,
    selfDMReport: selfDMReportParam,
    delegateAccountID,
    currentUserAccountID,
    shouldSkipConciergeOnboarding = false,
    companyDomain,
    workEmail,
    shouldResumeAccountMerge = false,
    isIncremental = false,
}: PrepareOnboardingOnyxDataParams) {
    if (engagementChoice === CONST.ONBOARDING_CHOICES.PERSONAL_SPEND) {
        // eslint-disable-next-line no-param-reassign
        onboardingMessage = buildOnboardingMessagesWithoutManageTeam().onboardingMessages[CONST.ONBOARDING_CHOICES.PERSONAL_SPEND];
    }

    if (engagementChoice === CONST.ONBOARDING_CHOICES.EMPLOYER || engagementChoice === CONST.ONBOARDING_CHOICES.SUBMIT) {
        // eslint-disable-next-line no-param-reassign
        onboardingMessage = shouldSkipConciergeOnboarding ? {message: '', tasks: []} : buildOnboardingMessagesWithoutManageTeam().onboardingMessages[CONST.ONBOARDING_CHOICES.SUBMIT];
    }

    const shouldPostTasksInAdminsRoom = isPostingTasksInAdminsRoom(engagementChoice);
    // Server picks the inboxAdminsBespoke variant at response time, so optimistic writes here would be stale.
    const shouldDeferOptimisticTasks = engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM;
    const adminsChatReport = adminsChatReportParam ?? deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${adminsChatReportID}`];
    const targetChatReport = shouldPostTasksInAdminsRoom
        ? (adminsChatReport ?? {reportID: adminsChatReportID, policyID: onboardingPolicyID, chatType: CONST.REPORT.CHAT_TYPE.POLICY_ADMINS})
        : conciergeChat;
    const {reportID: targetChatReportID = '', policyID: targetChatPolicyID = ''} = targetChatReport ?? {};
    const targetChatType = targetChatReport?.chatType;

    if (!targetChatReportID) {
        Log.warn('Missing reportID for onboarding optimistic data');
        return;
    }

    const mappedIntegrationName =
        userReportedIntegration && hasOwnKey(CONST.ONBOARDING_ACCOUNTING_MAPPING, userReportedIntegration) ? CONST.ONBOARDING_ACCOUNTING_MAPPING[userReportedIntegration] : undefined;
    const integrationName = mappedIntegrationName ?? userReportedIntegration ?? '';
    const assignedGuideEmail = getPolicy(targetChatPolicyID)?.assignedGuide?.email ?? CONST.EMAIL.QA_GUIDE;
    const assignedGuidePersonalDetail = getPersonalDetailByEmail(assignedGuideEmail);
    let assignedGuideAccountID: number;
    let isOptimisticAssignedGuide = false;
    if (assignedGuidePersonalDetail?.accountID) {
        isOptimisticAssignedGuide = assignedGuidePersonalDetail.isOptimisticPersonalDetail ?? false;
        assignedGuideAccountID = assignedGuidePersonalDetail.accountID;
    } else {
        assignedGuideAccountID = assignedGuideEmail === CONST.EMAIL.QA_GUIDE ? CONST.ACCOUNT_ID.QA_GUIDE : generateAccountID(assignedGuideEmail);
        isOptimisticAssignedGuide = !assignedGuidePersonalDetail && assignedGuideEmail !== CONST.EMAIL.QA_GUIDE;
        Onyx.update([
            buildPersonalDetailsUpdate({
                [assignedGuideAccountID]: {
                    accountID: assignedGuideAccountID,
                    isOptimisticPersonalDetail: isOptimisticAssignedGuide,
                    login: assignedGuideEmail,
                    displayName: assignedGuideEmail,
                    avatar: getDefaultAvatarURL({accountID: assignedGuideAccountID, accountEmail: assignedGuideEmail}),
                },
            }),
        ]);
    }
    const actorAccountID = shouldPostTasksInAdminsRoom ? assignedGuideAccountID : CONST.ACCOUNT_ID.CONCIERGE;
    const currentUserEmailToUse = currentUserEmail ?? deprecatedCurrentUserEmail;
    const firstAdminPolicy = getActivePolicies(allPolicies, currentUserEmailToUse).find(
        (policy) => policy.type !== CONST.POLICY.TYPE.PERSONAL && getPolicyRole(policy, currentUserEmailToUse) === CONST.POLICY.ROLE.ADMIN,
    );

    const testDriveURL = ROUTES.TEST_DRIVE_DEMO_ROOT;

    const onboardingTaskParams: OnboardingTaskLinks = {
        integrationName,
        onboardingCompanySize: companySize,
        workspaceSettingsLink: `${environmentURL}/${ROUTES.WORKSPACE_OVERVIEW.getRoute(onboardingPolicyID ?? firstAdminPolicy?.id)}`,
        workspaceCategoriesLink: `${environmentURL}/${ROUTES.WORKSPACE_CATEGORIES.getRoute(onboardingPolicyID)}`,
        workspaceTagsLink: `${environmentURL}/${ROUTES.WORKSPACE_TAGS.getRoute(onboardingPolicyID)}`,
        workspaceMembersLink: `${environmentURL}/${ROUTES.WORKSPACE_MEMBERS.getRoute(onboardingPolicyID)}`,
        workspaceMoreFeaturesLink: `${environmentURL}/${ROUTES.WORKSPACE_MORE_FEATURES.getRoute(onboardingPolicyID)}`,
        workspaceConfirmationLink: `${environmentURL}/${createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_CONFIRMATION.path, ROUTES.WORKSPACES_LIST.route)}`,
        testDriveURL: `${environmentURL}/${testDriveURL}`,
        workspaceAccountingLink: `${environmentURL}/${ROUTES.WORKSPACE_CONNECTIONS.getRoute(onboardingPolicyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING)}`,
        corporateCardLink: `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(onboardingPolicyID)}`,
        companyDomain: companyDomain ?? '',
        workEmail: workEmail ?? '',
        validateEmailLink: getValidateEmailTaskLink(targetChatReportID, shouldResumeAccountMerge),
        workEmailLink: `${environmentURL}/${ROUTES.ONBOARDING_WORK_EMAIL.getRoute(true)}`,
        joinWorkspaceLink: `${environmentURL}/${ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true)}`,
    };

    // Text message
    const message = typeof onboardingMessage.message === 'function' ? onboardingMessage.message(onboardingTaskParams) : onboardingMessage.message;
    const textComment = buildOptimisticAddCommentReportAction({text: message, actorAccountID, createdOffset: 1, delegateAccountIDParam: delegateAccountID});
    const textCommentAction: OptimisticAddCommentReportAction = textComment.reportAction;
    const textMessage: AddCommentOrAttachmentParams = {
        reportID: targetChatReportID,
        reportActionID: textCommentAction.reportActionID,
        reportComment: textComment.commentText,
    };

    // Auth needs this ID to post the inboxAdminsBespoke welcome idempotently; the real message comes from the server.
    const optimisticConciergeReportActionID: string | undefined = shouldDeferOptimisticTasks ? rand64() : undefined;

    let createWorkspaceTaskReportID;
    let addExpenseApprovalsTaskReportID;
    let setupTagsTaskReportID;
    let setupCategoriesAndTagsTaskReportID;
    let reviewWorkspaceSettingsTaskReportID;
    let addWorkEmailTaskReportID;
    let validateEmailTaskReportID;
    let joinWorkspaceTaskReportID;
    const tasks = onboardingMessage.tasks;
    const tasksData = tasks
        .filter((task) => {
            if (([CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES, CONST.ONBOARDING_TASK_TYPE.SETUP_TAGS] as string[]).includes(task.type) && userReportedIntegration) {
                return false;
            }

            if (([CONST.ONBOARDING_TASK_TYPE.ADD_ACCOUNTING_INTEGRATION, CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES_AND_TAGS] as string[]).includes(task.type) && !userReportedIntegration) {
                return false;
            }
            // Exclude createWorkspace and viewTour tasks from #admin room, for test drive receivers,
            // since these users already have them in concierge
            if (
                introSelected?.choice === CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER &&
                ([CONST.ONBOARDING_TASK_TYPE.CREATE_WORKSPACE, CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR] as string[]).includes(task.type) &&
                shouldPostTasksInAdminsRoom
            ) {
                return false;
            }

            return true;
        })
        .map((task, index) => {
            const taskDescription = typeof task.description === 'function' ? task.description(onboardingTaskParams) : task.description;
            const taskTitle = typeof task.title === 'function' ? task.title(onboardingTaskParams) : task.title;
            const currentTask = buildOptimisticTaskReport(
                actorAccountID,
                targetChatReportID,
                deprecatedCurrentUserAccountID,
                taskTitle,
                taskDescription,
                targetChatPolicyID,
                CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                targetChatType,
            );
            const emailCreatingAction = CONST.EMAIL.CONCIERGE;
            const taskCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction});
            const taskReportAction = buildOptimisticTaskCommentReportAction(
                currentTask.reportID,
                taskTitle,
                0,
                `task for ${taskTitle}`,
                targetChatReportID,
                delegateAccountID,
                actorAccountID,
                index + 3,
            );
            currentTask.parentReportActionID = taskReportAction.reportAction.reportActionID;

            let isTaskAutoCompleted: boolean = task.autoCompleted;

            const onboardingSelfTourViewed = isSelfTourViewed ?? onboarding?.selfTourViewed;
            if (task.type === CONST.ONBOARDING_TASK_TYPE.VIEW_TOUR && onboardingSelfTourViewed) {
                // If the user has already viewed the self tour, we mark the task as auto completed
                isTaskAutoCompleted = true;
            }

            if (task.type === CONST.ONBOARDING_TASK_TYPE.INVITE_ACCOUNTANT && isInvitedAccountant) {
                isTaskAutoCompleted = true;
            }

            const completedTaskReportAction = isTaskAutoCompleted
                ? // delegateEmailParam: will be threaded in PR 17
                  //  buildOptimisticTaskReportAction falls back to module-level Onyx.connect value (https://github.com/Expensify/App/issues/66425)
                  buildOptimisticTaskReportAction(currentTask.reportID, CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED, undefined, 'marked as complete', actorAccountID, 2)
                : null;
            if (task.type === CONST.ONBOARDING_TASK_TYPE.CREATE_WORKSPACE) {
                createWorkspaceTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.ADD_EXPENSE_APPROVALS) {
                addExpenseApprovalsTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.SETUP_TAGS) {
                setupTagsTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.SETUP_CATEGORIES_AND_TAGS) {
                setupCategoriesAndTagsTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS) {
                reviewWorkspaceSettingsTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.ADD_WORK_EMAIL) {
                addWorkEmailTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.VALIDATE_EMAIL) {
                validateEmailTaskReportID = currentTask.reportID;
            }
            if (task.type === CONST.ONBOARDING_TASK_TYPE.JOIN_WORKSPACE) {
                joinWorkspaceTaskReportID = currentTask.reportID;
            }

            return {
                task,
                currentTask,
                taskCreatedAction,
                taskReportAction,
                taskDescription: currentTask.description,
                completedTaskReportAction,
            };
        });

    // Sign-off welcome message
    const welcomeSignOffText =
        engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM ? translateLocal('onboarding.welcomeSignOffTitleManageTeam') : translateLocal('onboarding.welcomeSignOffTitle');
    const welcomeSignOffComment = buildOptimisticAddCommentReportAction({
        text: welcomeSignOffText,
        actorAccountID,
        createdOffset: tasksData.length + 3,
        delegateAccountIDParam: delegateAccountID,
    });
    const welcomeSignOffCommentAction: OptimisticAddCommentReportAction = welcomeSignOffComment.reportAction;
    const welcomeSignOffMessage = {
        reportID: targetChatReportID,
        reportActionID: welcomeSignOffCommentAction.reportActionID,
        reportComment: welcomeSignOffComment.commentText,
    };

    const tasksForParameters = tasksData.map<TaskForParameters>(({task, currentTask, taskCreatedAction, taskReportAction, taskDescription, completedTaskReportAction}) => ({
        type: 'task',
        task: task.type,
        taskReportID: currentTask.reportID,
        parentReportID: currentTask.parentReportID,
        parentReportActionID: taskReportAction.reportAction.reportActionID,
        createdTaskReportActionID: taskCreatedAction.reportActionID,
        completedTaskReportActionID: completedTaskReportAction?.reportActionID,
        title: currentTask.reportName ?? '',
        description: taskDescription ?? '',
    }));

    const hasOutstandingChildTask = !shouldDeferOptimisticTasks && tasksData.some((task) => !task.completedTaskReportAction);

    const tasksForOptimisticData = tasksData.reduce<
        Array<
            OnyxUpdate<
                | typeof ONYXKEYS.COLLECTION.REPORT
                | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
                | typeof ONYXKEYS.NVP_INTRO_SELECTED
                | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
                | typeof ONYXKEYS.NVP_ONBOARDING
            >
        >
    >((acc, {currentTask, taskCreatedAction, taskReportAction, taskDescription, completedTaskReportAction}) => {
        acc.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [taskReportAction.reportAction.reportActionID]: taskReportAction.reportAction as ReportAction,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${currentTask.reportID}`,
                value: {
                    ...currentTask,
                    description: taskDescription,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        description: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        managerID: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                    managerID: deprecatedCurrentUserAccountID,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${currentTask.reportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentTask.reportID}`,
                value: {
                    [taskCreatedAction.reportActionID]: taskCreatedAction as ReportAction,
                },
            },
        );

        if (completedTaskReportAction) {
            acc.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentTask.reportID}`,
                value: {
                    [completedTaskReportAction.reportActionID]: completedTaskReportAction as ReportAction,
                },
            });

            acc.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${currentTask.reportID}`,
                value: {
                    stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                    statusNum: CONST.REPORT.STATUS_NUM.APPROVED,
                    managerID: deprecatedCurrentUserAccountID,
                },
            });
        }

        return acc;
    }, []);

    const tasksForFailureData = tasksData.reduce<Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>>>((acc, {currentTask, taskReportAction}) => {
        acc.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [taskReportAction.reportAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('report.genericAddCommentFailureMessage'),
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${currentTask.reportID}`,
                value: null,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentTask.reportID}`,
                value: null,
            },
        );

        return acc;
    }, []);

    const tasksForSuccessData = tasksData.reduce<
        Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>>
    >((acc, {currentTask, taskCreatedAction, taskReportAction, completedTaskReportAction}) => {
        acc.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [taskReportAction.reportAction.reportActionID]: {pendingAction: null, isOptimisticAction: null},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${currentTask.reportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                        reportName: null,
                        description: null,
                        managerID: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${currentTask.reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentTask.reportID}`,
                value: {
                    [taskCreatedAction.reportActionID]: {pendingAction: null},
                },
            },
        );

        if (completedTaskReportAction) {
            acc.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${currentTask.reportID}`,
                value: {
                    [completedTaskReportAction.reportActionID]: {pendingAction: null, isOptimisticAction: null},
                },
            });
        }

        return acc;
    }, []);

    const optimisticData: Array<TupleToUnion<typeof tasksForOptimisticData> | OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY>> = shouldDeferOptimisticTasks ? [] : [...tasksForOptimisticData];
    const skipSignOff = engagementChoice === CONST.ONBOARDING_CHOICES.LOOKING_AROUND || shouldSkipConciergeOnboarding;
    const lastVisibleActionCreated = skipSignOff ? textCommentAction.created : welcomeSignOffCommentAction.created;
    optimisticData.push(
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${targetChatReportID}`,
            value: {
                hasOutstandingChildTask,
                ...((skipSignOff && !message) || shouldDeferOptimisticTasks ? {} : {lastVisibleActionCreated}),
                lastActorAccountID: actorAccountID,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_INTRO_SELECTED,
            value: {
                choice: engagementChoice,
                ...(isIncremental
                    ? {
                          ...(addWorkEmailTaskReportID ? {addWorkEmail: addWorkEmailTaskReportID} : {}),
                          ...(validateEmailTaskReportID ? {validateEmail: validateEmailTaskReportID} : {}),
                          ...(joinWorkspaceTaskReportID ? {joinWorkspace: joinWorkspaceTaskReportID} : {}),
                      }
                    : {
                          createWorkspace: createWorkspaceTaskReportID,
                          addExpenseApprovals: addExpenseApprovalsTaskReportID,
                          setupTags: setupTagsTaskReportID,
                          setupCategoriesAndTags: setupCategoriesAndTagsTaskReportID,
                          reviewWorkspaceSettings: reviewWorkspaceSettingsTaskReportID,
                          addWorkEmail: addWorkEmailTaskReportID,
                          validateEmail: validateEmailTaskReportID,
                          joinWorkspace: joinWorkspaceTaskReportID,
                      }),
            },
        },
    );
    if (message && !shouldDeferOptimisticTasks) {
        // Server may return empty guidedSetupData for inboxAdminsBespoke; without a real reportAction, the optimistic entry lingers.
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
            value: {
                [textCommentAction.reportActionID]: textCommentAction as ReportAction,
            },
        });
    }

    if (!wasInvited && !isIncremental) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_ONBOARDING,
            value: {hasCompletedGuidedSetupFlow: true},
        });
    }

    const successData: Array<
        | TupleToUnion<typeof tasksForSuccessData>
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.NVP_ONBOARDING | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY>
        | PersonalDetailsOnyxUpdate
    > = shouldDeferOptimisticTasks ? [] : [...tasksForSuccessData];

    // Keep blocked guidance through navigation and failed/offline completion attempts, until onboarding actually succeeds.
    if (!wasInvited && !isIncremental) {
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY,
            value: null,
        });
    }

    if (message && !shouldDeferOptimisticTasks) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
            value: {
                [textCommentAction.reportActionID]: {pendingAction: null, isOptimisticAction: null},
            },
        });
    }

    let failureReport: Partial<Report> = {
        lastMessageText: '',
        lastVisibleActionCreated: '',
        hasOutstandingChildTask: false,
    };
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- targetChatReport may be a stub with only reportID/policyID/chatType; the consumers below handle missing fields gracefully.
    const report = targetChatReport as OnyxEntry<Report>;
    const canUserPerformWriteActionVariable = canUserPerformWriteAction(report, false);
    const {lastMessageText = ''} = getLastVisibleMessageActionUtils(targetChatReportID, canUserPerformWriteActionVariable, {}, undefined, undefined, currentUserAccountID);
    if (lastMessageText) {
        const lastVisibleAction = getLastVisibleAction(targetChatReportID, canUserPerformWriteActionVariable, {}, undefined, undefined, currentUserAccountID);
        const prevLastVisibleActionCreated = lastVisibleAction?.created;
        const lastActorAccountID = lastVisibleAction?.actorAccountID;
        failureReport = {
            lastMessageText,
            lastVisibleActionCreated: prevLastVisibleActionCreated,
            lastActorAccountID,
        };
    }

    const failureData: Array<
        | TupleToUnion<typeof tasksForFailureData>
        | OnyxUpdate<typeof ONYXKEYS.NVP_INTRO_SELECTED | typeof ONYXKEYS.NVP_ONBOARDING | typeof ONYXKEYS.COLLECTION.POLICY>
        | PersonalDetailsOnyxUpdate
    > = shouldDeferOptimisticTasks ? [] : [...tasksForFailureData];
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${targetChatReportID}`,
        value: failureReport,
    });

    if (!isIncremental) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_INTRO_SELECTED,
            value: {
                createWorkspace: null,
                addExpenseApprovals: null,
                setupCategoriesAndTags: null,
                setupTags: null,
                reviewWorkspaceSettings: null,
                addWorkEmail: null,
                validateEmail: null,
                joinWorkspace: null,
            },
        });
    } else {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_INTRO_SELECTED,
            value: {
                ...(addWorkEmailTaskReportID ? {addWorkEmail: null} : {}),
                ...(validateEmailTaskReportID ? {validateEmail: null} : {}),
                ...(joinWorkspaceTaskReportID ? {joinWorkspace: null} : {}),
            },
        });
    }

    if (message) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
            value: {
                [textCommentAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('report.genericAddCommentFailureMessage'),
                },
            },
        });
    }

    if (!wasInvited && !isIncremental) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_ONBOARDING,
            value: {hasCompletedGuidedSetupFlow: false},
        });
    }

    if (userReportedIntegration) {
        // These integrations can only be connected on Control, so picking one during onboarding creates a Control workspace.
        // Intuit Enterprise Suite is a QBO alias, not a connection name.
        const requiresControlPlan: Array<AllConnectionName | typeof CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE> = [
            CONST.POLICY.CONNECTIONS.NAME.NETSUITE,
            CONST.POLICY.CONNECTIONS.NAME.QBD,
            CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
            CONST.POLICY.CONNECTIONS.NAME.CERTINIA,
            CONST.POLICY.CONNECTIONS.NAME.RILLET,
            CONST.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE,
        ];

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${onboardingPolicyID}`,
            value: {
                areConnectionsEnabled: true,
                ...(requiresControlPlan.some((integration) => integration === userReportedIntegration)
                    ? {
                          type: CONST.POLICY.TYPE.CORPORATE,
                      }
                    : {}),
                pendingFields: {
                    areConnectionsEnabled: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${onboardingPolicyID}`,
            value: {
                pendingFields: {
                    areConnectionsEnabled: null,
                },
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.POLICY}${onboardingPolicyID}`,
            value: {
                // This will be fixed as part of https://github.com/Expensify/Expensify/issues/507850
                areConnectionsEnabled: getPolicy(onboardingPolicyID)?.areConnectionsEnabled,
                pendingFields: {
                    areConnectionsEnabled: null,
                },
            },
        });
    }

    // If we post tasks in the #admins room and introSelected?.choice does not exist, it means that a guide is assigned and all messages except tasks are handled by the backend
    const guidedSetupData: GuidedSetupData = [];
    if (message) {
        guidedSetupData.push({type: 'message', ...textMessage});
    }

    let selfDMParameters: SelfDMParameters = {};
    if (
        engagementChoice === CONST.ONBOARDING_CHOICES.PERSONAL_SPEND ||
        engagementChoice === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL ||
        (engagementChoice === CONST.ONBOARDING_CHOICES.TRACK_WORKSPACE &&
            (!onboardingPurposeSelected || onboardingPurposeSelected === CONST.ONBOARDING_CHOICES.PERSONAL_SPEND || onboardingPurposeSelected === CONST.ONBOARDING_CHOICES.TRACK_PERSONAL))
    ) {
        const selfDMReportID = findSelfDMReportID();
        let selfDMReport = selfDMReportParam ?? deprecatedAllReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`];
        let createdAction: ReportAction;
        if (!selfDMReport) {
            const currentTime = DateUtils.getDBTime();
            selfDMReport = buildOptimisticSelfDMReport(currentTime);
            createdAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserEmailToUse ?? '', created: currentTime});
            selfDMParameters = {reportID: selfDMReport.reportID, createdReportActionID: createdAction.reportActionID};
            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`,
                    value: {
                        ...selfDMReport,
                        pendingFields: {
                            createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                        },
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReport.reportID}`,
                    value: {
                        isOptimisticReport: true,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    value: {
                        [createdAction.reportActionID]: createdAction,
                    },
                },
            );

            successData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReport.reportID}`,
                    value: {
                        pendingFields: {
                            createChat: null,
                        },
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReport.reportID}`,
                    value: {
                        isOptimisticReport: false,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReport.reportID}`,
                    value: {
                        [createdAction.reportActionID]: {
                            pendingAction: null,
                        },
                    },
                },
            );
        }
    }
    guidedSetupData.push(...tasksForParameters);

    if (!skipSignOff && (!introSelected?.choice || introSelected.choice === CONST.ONBOARDING_CHOICES.TEST_DRIVE_RECEIVER)) {
        // inboxAdminsBespoke may skip welcomeSignOff creation, so the optimistic push would linger as stale state.
        if (!shouldDeferOptimisticTasks) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [welcomeSignOffCommentAction.reportActionID]: welcomeSignOffCommentAction as ReportAction,
                },
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [welcomeSignOffCommentAction.reportActionID]: {pendingAction: null, isOptimisticAction: null},
                },
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${targetChatReportID}`,
                value: {
                    [welcomeSignOffCommentAction.reportActionID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('report.genericAddCommentFailureMessage'),
                    },
                },
            });
        }
        guidedSetupData.push({type: 'message', ...welcomeSignOffMessage});
    }

    if (isOptimisticAssignedGuide) {
        successData.push(buildPersonalDetailsUpdate({[assignedGuideAccountID]: null}));

        failureData.push(buildPersonalDetailsUpdate({[assignedGuideAccountID]: null}));
    }

    return {optimisticData, successData, failureData, guidedSetupData, actorAccountID, selfDMParameters, optimisticConciergeReportActionID};
}

/**
 * Whether a given report is used for onboarding tasks. In the past, it could be either the Concierge chat or the system
 * DM, and we saved the report ID in the user's `onboarding` NVP. As a fallback for users who don't have the NVP, we now
 * only use the Concierge chat.
 */
function isChatUsedForOnboarding(
    optionOrReport: OnyxEntry<Report> | OptionData,
    onboardingValue: OnyxEntry<Onboarding>,
    conciergeReportID: string | undefined,
    onboardingPurposeSelected?: OnboardingPurpose,
): boolean {
    // onboarding can be an empty object for old accounts and accounts created from olddot
    if (onboardingValue && !isEmptyObject(onboardingValue) && onboardingValue.chatReportID) {
        return onboardingValue.chatReportID === optionOrReport?.reportID;
    }
    const isConciergeChat = optionOrReport && 'isConciergeChat' in optionOrReport ? optionOrReport.isConciergeChat : undefined;
    if (isEmptyObject(onboardingValue)) {
        return isConciergeChat ?? isConciergeChatReport(optionOrReport, conciergeReportID);
    }

    return isPostingTasksInAdminsRoom(onboardingPurposeSelected)
        ? isAdminRoom(optionOrReport) && !isChatThread(optionOrReport)
        : (isConciergeChat ?? isConciergeChatReport(optionOrReport, conciergeReportID));
}

/**
 * Whether onboarding tasks should be posted in the #admins room instead of Concierge.
 * Only the "Manage my team's expenses" (MANAGE_TEAM) intent uses the #admins room with a guide;
 * Track and budget expenses (TRACK_WORKSPACE) uses Concierge chat. Guides are assigned to users who sign up
 * with emails that do not contain a '+' and who select MANAGE_TEAM.
 */
// TODO: currentUserEmailParam will be required eventually so this becomes a pure function. Subscribe the data via useOnyx and pass it from the component. Refactor issue: https://github.com/Expensify/App/issues/66412
function isPostingTasksInAdminsRoom(engagementChoice?: OnboardingPurpose, currentUserEmailParam?: string): boolean {
    const currentUserEmail = currentUserEmailParam ?? deprecatedCurrentUserEmail ?? '';
    const userHasPhonePrimaryEmail = Str.endsWith(currentUserEmail, CONST.SMS.DOMAIN);
    return engagementChoice !== undefined && engagementChoice === CONST.ONBOARDING_CHOICES.MANAGE_TEAM && (!currentUserEmail.includes('+') || userHasPhonePrimaryEmail);
}

/**
 * Get the report used for the user's onboarding process. For most users it is the Concierge chat, however in the past
 * we also used the system DM for A/B tests.
 */
function getChatUsedForOnboarding(onboardingValue: OnyxEntry<Onboarding>, conciergeReportID: string | undefined): OnyxEntry<Report> {
    return Object.values(deprecatedAllReports ?? {}).find((report) => isChatUsedForOnboarding(report, onboardingValue, conciergeReportID));
}

/**
 * Checks if given field has any violations and returns name of the first encountered one
 */
function getFieldViolation(reportField: PolicyReportField, report: OnyxEntry<Report>): ReportViolationName | undefined {
    if (!reportField || isInvoiceReport(report)) {
        return undefined;
    }

    return (reportField.value ?? reportField.defaultValue) ? undefined : CONST.REPORT_VIOLATIONS.FIELD_REQUIRED;
}

/**
 * Returns translation for given field violation
 */
function getFieldViolationTranslation(reportField: PolicyReportField, violation?: ReportViolationName): string {
    if (!violation) {
        return '';
    }

    switch (violation) {
        case 'fieldRequired':
            return translateLocal('reportViolations.fieldRequired', reportField.name);
        default:
            return '';
    }
}

function findPolicyExpenseChatByPolicyID(policyID: string): OnyxEntry<Report> {
    return Object.values(deprecatedAllReports ?? {}).find((report) => isPolicyExpenseChat(report) && report?.policyID === policyID);
}

/**
 * A function to get the report last message. This is usually used to restore the report message preview in LHN after report actions change.
 * @param reportID - the report whose last message is calculated
 * @param isReportArchived - whether the report is archived, which decides if the user can still write in it
 * @param actionsToMerge - the optimistic actions to consider on top of the stored ones
 * @param currentUserAccountID - the account whose whisper visibility decides which action is the last visible one
 * @param reportIDToName - names for the rooms the last message mentions by reportID, so they aren't shown as #Hidden
 * @returns containing the calculated message preview data of the report
 */
function getReportLastMessage(
    reportID: string,
    isReportArchived: boolean | undefined,
    actionsToMerge: Record<string, NullishDeep<ReportAction> | null> | undefined,
    currentUserAccountID: number,
    reportIDToName?: Record<string, string>,
) {
    let result: Partial<Report> = {
        lastMessageText: '',
        lastVisibleActionCreated: '',
    };

    const {lastMessageText = ''} = getLastVisibleMessage(reportID, isReportArchived, actionsToMerge, currentUserAccountID, reportIDToName);

    if (lastMessageText) {
        const report = getReport(reportID, deprecatedAllReports);
        const lastVisibleAction = getLastVisibleActionReportActionsUtils(
            reportID,
            canUserPerformWriteAction(report, isReportArchived),
            actionsToMerge,
            undefined,
            undefined,
            currentUserAccountID,
        );
        const lastVisibleActionCreated = lastVisibleAction?.created;
        const lastActorAccountID = lastVisibleAction?.actorAccountID;
        result = {
            lastMessageText,
            lastVisibleActionCreated,
            lastActorAccountID,
        };
    }

    return result;
}

function getReportLastVisibleActionCreated(report: OnyxEntry<Pick<Report, 'lastVisibleActionCreated'>>, oneTransactionThreadReport: OnyxEntry<Pick<Report, 'lastVisibleActionCreated'>>) {
    const reportLastVisibleActionCreated = report?.lastVisibleActionCreated ?? '';
    const threadLastVisibleActionCreated = oneTransactionThreadReport?.lastVisibleActionCreated ?? '';
    return reportLastVisibleActionCreated > threadLastVisibleActionCreated ? reportLastVisibleActionCreated : threadLastVisibleActionCreated;
}

function getAttachmentSourceURLFromReportAction(reportAction: OnyxEntry<ReportAction>): string | undefined {
    const message = Array.isArray(reportAction?.message) ? (reportAction?.message?.at(-1) ?? null) : (reportAction?.message ?? null);
    const html = message?.html ?? '';
    return getAttachmentDetails(html, reportAction?.reportActionID).sourceURL ?? undefined;
}

/** Every icon getIntegrationIcon can return, so a caller that shows any integration loads them all */
const INTEGRATION_ICON_NAMES = [
    'XeroSquare',
    'QBOSquare',
    'NetSuiteSquare',
    'IntacctSquare',
    'QBDSquare',
    'CertiniaSquare',
    'RilletSquare',
    'DualEntrySquare',
    'CampfireSquare',
    'DigitsSquare',
    'ZohoBooksSquare',
    'BusinessCentralSquare',
    'OdooSquare',
    'CountSquare',
    'GustoSquare',
    'IntuitSquare',
] as const;

function getIntegrationIcon(
    connectionName?: ConnectionName,
    expensifyIcons?: Partial<Record<TupleToUnion<typeof INTEGRATION_ICON_NAMES>, IconAsset>> | undefined,
    policy?: OnyxEntry<Policy>,
) {
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.XERO) {
        return expensifyIcons?.XeroSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.QBO) {
        if (isIntuitEnterpriseSuiteConnection(policy)) {
            return expensifyIcons?.IntuitSquare;
        }
        return expensifyIcons?.QBOSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.NETSUITE) {
        return expensifyIcons?.NetSuiteSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT) {
        return expensifyIcons?.IntacctSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.QBD) {
        return expensifyIcons?.QBDSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.CERTINIA) {
        return expensifyIcons?.CertiniaSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.RILLET) {
        return expensifyIcons?.RilletSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.DUALENTRY) {
        return expensifyIcons?.DualEntrySquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE) {
        return expensifyIcons?.CampfireSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.DIGITS) {
        return expensifyIcons?.DigitsSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS) {
        return expensifyIcons?.ZohoBooksSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL) {
        return expensifyIcons?.BusinessCentralSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.ODOO) {
        return expensifyIcons?.OdooSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.COUNT) {
        return expensifyIcons?.CountSquare;
    }
    if (connectionName === CONST.POLICY.CONNECTIONS.NAME.GUSTO) {
        return expensifyIcons?.GustoSquare;
    }

    return undefined;
}

/**
 * Whether an export is already in flight, which the backend records as the report's latest action.
 */
function isQueuedForExport(reportActions?: ReportAction[]): boolean {
    const latestAction = reportActions?.reduce<ReportAction | undefined>((latest, action) => (!latest || action.created > latest.created ? action : latest), undefined);

    return latestAction?.actionName === CONST.REPORT.ACTIONS.TYPE.QUEUED_FOR_EXPORT;
}

function canBeExported(report: OnyxEntry<Report>) {
    if (!report?.statusNum) {
        return false;
    }
    const isCorrectState = [CONST.REPORT.STATUS_NUM.APPROVED, CONST.REPORT.STATUS_NUM.CLOSED, CONST.REPORT.STATUS_NUM.REIMBURSED].some((status) => status === report.statusNum);
    return isExpenseReport(report) && isCorrectState;
}

/**
 * Whether the current user can email the report to someone. The submitter and workspace admins can, and so can the approver once the report is submitted.
 */
function canShareReport(report: OnyxEntry<Report>, policy: OnyxEntry<Policy>, currentUserAccountID: number): boolean {
    if (!isExpenseReport(report)) {
        return false;
    }
    if (isCurrentUserSubmitter(report, currentUserAccountID) || isPolicyAdmin(policy)) {
        return true;
    }
    return !isOpenReport(report) && report?.managerID === currentUserAccountID;
}

function getIntegrationNameFromExportMessage(reportActions: OnyxEntry<ReportActions> | ReportAction[]) {
    if (!reportActions) {
        return '';
    }

    if (Array.isArray(reportActions)) {
        const exportIntegrationAction = reportActions.find((action) => isExportIntegrationAction(action));
        if (!exportIntegrationAction || !isExportIntegrationAction(exportIntegrationAction)) {
            return null;
        }

        return getOriginalMessage(exportIntegrationAction)?.label ?? null;
    }
}

/** Actions that reset the approval state, which invalidates any export or export failure recorded before them */
const RESET_APPROVAL_ACTION_TYPES = new Set<string>([
    CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER,
    CONST.REPORT.ACTIONS.TYPE.RETRACTED,
    CONST.REPORT.ACTIONS.TYPE.SUBMITTED,
    CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
    CONST.REPORT.ACTIONS.TYPE.REOPENED,
    CONST.REPORT.ACTIONS.TYPE.UNAPPROVED,
]);

/**
 * The `created` time of the report's most recent approval reset, or an empty string when it has never been reset.
 */
function getLastApprovalResetTime(reportActionList: ReportAction[]): string {
    return reportActionList.reduce((latest, action) => (RESET_APPROVAL_ACTION_TYPES.has(action.actionName) && action.created > latest ? action.created : latest), '');
}

/** Whether the server saved this action. An action that failed or is being deleted was never saved, so it hasn't changed the report on the server. */
function isReportActionSaved(action: OnyxEntry<ReportAction>): action is ReportAction {
    return !!action && isEmptyObject(action.errors) && action.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/** Actions that leave a report approved or closed until an approval reset */
const STANDING_APPROVAL_ACTION_TYPES = new Set<string>([CONST.REPORT.ACTIONS.TYPE.APPROVED, CONST.REPORT.ACTIONS.TYPE.CLOSED, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED]);

/**
 * The report's latest approval or close that no later approval reset undid, or undefined when there is none. A report
 * keeps this when it moves to another workspace, so it tells what state a paid report had before it was paid. Approvals
 * and resets that failed or are being deleted are skipped, because the server never saved them.
 */
function getLatestStandingApprovalAction(reportActionList: ReportAction[]): ReportAction | undefined {
    const savedActions = reportActionList.filter(isReportActionSaved);
    const lastResetTime = getLastApprovalResetTime(savedActions);
    let latestApprovalAction: ReportAction | undefined;
    for (const action of savedActions) {
        if (!STANDING_APPROVAL_ACTION_TYPES.has(action.actionName) || action.created <= lastResetTime) {
            continue;
        }
        if (!latestApprovalAction || action.created > latestApprovalAction.created) {
            latestApprovalAction = action;
        }
    }
    return latestApprovalAction;
}

function isExported(reportActions: OnyxEntry<ReportActions> | ReportAction[], report?: OnyxEntry<Report>): boolean {
    if (report?.isExportedToIntegration !== undefined) {
        return report.isExportedToIntegration;
    }

    // Fallback to checking actions for backward compatibility
    if (!reportActions) {
        return false;
    }

    const reportActionList = Array.isArray(reportActions) ? reportActions : Object.values(reportActions);

    const validExportLabels = new Set<string>(Object.values(CONST.EXPORT_LABELS));

    const lastResetCreated = getLastApprovalResetTime(reportActionList);
    let lastSuccessfulExportCreated = '';

    for (const action of reportActionList) {
        if (isExportIntegrationAction(action)) {
            const originalMessage = getOriginalMessage(action);
            const label = originalMessage?.label;
            // It's possible for originalMessage?.markedManually to be `false`, but the report is still has a valid automatic export.
            const isValidExport = originalMessage?.markedManually || (label && validExportLabels.has(label) && originalMessage?.type !== CONST.EXPORT_TEMPLATE);
            if (isValidExport && action.created > lastSuccessfulExportCreated) {
                lastSuccessfulExportCreated = action.created;
            }
        }
    }

    return lastSuccessfulExportCreated > lastResetCreated;
}

function isReportExportedOrPending(reportActions: OnyxEntry<ReportActions> | ReportAction[], report?: OnyxEntry<Report>): boolean {
    return !!report?.pendingFields?.export || isExported(reportActions, report);
}

/**
 * Whether an export this client started is still running.
 *
 * There is no client event meaning "the export finished" - the 200 only means the request was accepted, and the real
 * outcome arrives later over Pusher - so the state is resolved by comparison at read time
 * rather than cleared from a callback. Nothing is stored, so no stale flag can strand the button and no other flow
 * has to remember to clear one.
 *
 * Ordered the same way `isExported` orders an export against the actions that reset it: the attempt's own timestamp
 * is read off the action that started it.
 */
function isExportInProgress(reportActions: OnyxEntry<ReportActions> | ReportAction[]): boolean {
    const reportActionList = Array.isArray(reportActions) ? reportActions : Object.values(reportActions ?? {});

    if (reportActionList.length === 0) {
        return false;
    }

    let lastExportStartedCreated = '';
    let lastExportResolvedCreated = '';

    for (const action of reportActionList) {
        // One action type covers both halves of an export, and only `pendingAction` separates them: a pending one is a request
        // the server hasn't answered yet (an export, or a queued Mark as exported), anything else is a finished export.
        const isExportIntegration = isExportIntegrationAction(action);
        if (isExportIntegration && action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD) {
            // A rejected request leaves its errors on the started action, and nothing will ever answer it
            if (isEmptyObject(action.errors) && action.created > lastExportStartedCreated) {
                lastExportStartedCreated = action.created;
            }
            continue;
        }

        // Every outcome ends the attempt, finished exports and reconciled ones included, unlike `hasExportError` which only
        // counts failures. A pending one is this client's own optimistic action, which says nothing about what the server did.
        const isOutcome = (isExportIntegration || isIntegrationMessageAction(action)) && !action.pendingAction;
        // Resetting the approval state invalidates the export the same way it invalidates a finished one in `isExported`.
        if ((isOutcome || RESET_APPROVAL_ACTION_TYPES.has(action.actionName)) && action.created > lastExportResolvedCreated) {
            lastExportResolvedCreated = action.created;
        }
    }

    return !!lastExportStartedCreated && lastExportResolvedCreated < lastExportStartedCreated;
}

function hasExportError(reportActions: OnyxEntry<ReportActions> | ReportAction[], report?: OnyxEntry<Report>) {
    if (report?.hasExportError) {
        return true;
    }

    const exportErrors = report?.errorFields?.export;
    if (exportErrors && Object.values(exportErrors).some((error) => error != null)) {
        return true;
    }

    // Fallback to checking actions for backward compatibility. Reconciled integration messages are informational
    // (the export was already recorded in the integration), not errors.
    if (!reportActions) {
        return false;
    }

    const reportActionList = Array.isArray(reportActions) ? reportActions : Object.values(reportActions);

    // A message older than the last reset describes an export the report has since moved past, which is how the
    // server reads it too
    const lastResetCreated = getLastApprovalResetTime(reportActionList);

    const integrationMessages = reportActionList.filter(isIntegrationMessageAction);
    if (integrationMessages.length === 0) {
        return false;
    }

    // Only the latest integration message reflects the current export state. A later reconciled message clears an earlier failure.
    const latestMessage = integrationMessages.reduce((latest, action) => (action.created > latest.created ? action : latest));

    return !getOriginalMessage(latestMessage)?.result?.reconciled && latestMessage.created > lastResetCreated;
}

function doesReportContainRequestsFromMultipleUsers(iouReport: OnyxEntry<Report>, shouldExcludeDeletedTransactions = false): boolean {
    const transactions = getReportTransactions(iouReport?.reportID).filter(
        (transaction) => !shouldExcludeDeletedTransactions || transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
    );

    return isIOUReport(iouReport) && transactions.some((transaction) => (Number(transaction?.modifiedAmount) || transaction?.amount) <= 0);
}

/**
 * Determines whether the report can be moved to the workspace.
 */
function isWorkspaceEligibleForReportChange(submitterEmail: string | undefined, newPolicy: OnyxEntry<Policy>, report?: Report): boolean {
    if (!submitterEmail || !newPolicy || !isGroupPolicyPolicyUtils(newPolicy) || isTeachersUnitePolicyID(newPolicy.id)) {
        return false;
    }
    if (report?.stateNum === CONST.REPORT.STATE_NUM.APPROVED && report.statusNum === CONST.REPORT.STATUS_NUM.CLOSED && !isPolicyAdminPolicyUtils(newPolicy)) {
        return false;
    }
    // Moving a report creates expenses there, so the submitter must hold create-expenses permission.
    if (!canCreateExpensesOnPolicy(newPolicy, submitterEmail)) {
        return false;
    }
    return !!newPolicy.role && !newPolicy.isJoinRequestPending && !isArchivedOrPendingDeletePolicy(newPolicy);
}

/**
 * Checks if someone took control of the report and if that take control is still valid
 * A take control is invalidated if there's a SUBMITTED action after it
 */
function getBypassApproverAccountIDIfTakenControl(expenseReport: OnyxEntry<Report>): number | null {
    if (!expenseReport?.reportID) {
        return null;
    }

    if (!isProcessingReport(expenseReport)) {
        return null;
    }

    const reportActions = getAllReportActions(expenseReport.reportID);
    if (!reportActions) {
        return null;
    }

    // Sort actions by created timestamp to get chronological order
    const sortedActions = getSortedReportActions(Object.values(reportActions ?? {}), true);

    // Look through actions in reverse chronological order (newest first)
    // If we find a SUBMITTED action, there's no valid take control since any take control would be older
    for (const action of sortedActions) {
        if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SUBMITTED)) {
            return null;
        }

        if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REROUTE)) {
            return expenseReport.managerID ?? null;
        }

        if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL)) {
            return action.actorAccountID ?? null;
        }
    }

    return null;
}

function getApprovalChain(
    policy: OnyxEntry<Policy>,
    expenseReport: OnyxEntry<Report>,
    ownerLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    personalDetailsList?: OnyxEntry<PersonalDetailsList>,
): string[] {
    const approvalChain: string[] = [];
    const fullApprovalChain: string[] = [];
    const reportTotal = expenseReport?.total ?? 0;

    if (isSubmitAndClose(policy)) {
        return approvalChain;
    }

    // A bill checks preventSelfApproval and rule approvers against the vendor who sent the invoice, not the bill receiver.
    const submitterLogin = isBillReport(expenseReport) ? getLoginByAccountID(getEffectiveSubmitter(expenseReport), personalDetailsList ?? getAllPersonalDetails()) : ownerLogin;

    // Get category/tag approver list
    const ruleApprovers = getRuleApprovers(policy, expenseReport);

    // Push rule approvers to approvalChain list before submitsTo/forwardsTo approvers
    for (const ruleApprover of ruleApprovers) {
        // Don't push submitter to approve as a rule approver
        if (fullApprovalChain.includes(ruleApprover) || (!!submitterLogin && ruleApprover === submitterLogin)) {
            continue;
        }
        fullApprovalChain.push(ruleApprover);
    }

    let nextApproverEmail = getManagerAccountEmail(policy, ownerLogin, rules, reportTotal);

    while (nextApproverEmail && !approvalChain.includes(nextApproverEmail)) {
        approvalChain.push(nextApproverEmail);
        nextApproverEmail = getForwardsToAccount(policy, nextApproverEmail, reportTotal, rules, ownerLogin);
    }

    for (const approver of approvalChain) {
        if (fullApprovalChain.includes(approver)) {
            continue;
        }

        fullApprovalChain.push(approver);
    }

    if (!!submitterLogin && fullApprovalChain.at(-1) === submitterLogin && policy?.preventSelfApproval) {
        fullApprovalChain.pop();
    }
    return fullApprovalChain;
}

function getReportMetadata(reportID: string | undefined) {
    return reportID ? allReportMetadataKeyValue[reportID] : undefined;
}

function isWaitingForSubmissionFromCurrentUser(chatReport: OnyxEntry<Report>, policy: OnyxEntry<Policy>) {
    return chatReport?.isOwnPolicyExpenseChat && !policy?.harvesting?.enabled;
}

function getChatListItemReportName(
    action: ReportAction & {reportName?: string},
    report: Report | undefined,
    parentReport: OnyxEntry<Report>,
    conciergeReportID: string | undefined,
    linkedTransactions: Transaction[],
    Localize: {translate: LocalizedTranslate; formatPhoneNumber: LocaleContextProps['formatPhoneNumber']},
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    personalDetailsList: OnyxEntry<PersonalDetailsList>,
    derivedReportName: string | undefined,
): string {
    const {translate, formatPhoneNumber} = Localize;
    const reportForHeader = getReportForHeader(report, parentReport);
    if (reportForHeader && isInvoiceReport(reportForHeader)) {
        // Search snapshots of invoice reports may only carry `parentReportID` as the invoice room ID, so fall back to it
        // when `chatReportID` is missing (without mutating the Onyx report) so `getInvoiceReportName` finds the payer for an invoice with no stored name.
        const invoiceReport = reportForHeader.chatReportID ? reportForHeader : {...reportForHeader, chatReportID: reportForHeader.parentReportID};
        return getInvoiceReportName(invoiceReport, linkedTransactions, translate, formatPhoneNumber, convertToDisplayString, personalDetailsList);
    }

    if (action?.reportName) {
        return action.reportName;
    }

    if (isConciergeChatReport(report, conciergeReportID)) {
        return CONST.CONCIERGE_DISPLAY_NAME;
    }

    if (report?.reportID) {
        return getReportName(getReport(report.reportID, deprecatedAllReports), derivedReportName);
    }

    return getReportName(report, derivedReportName);
}

/**
 * Generates report attributes for a report
 * This function should be called only in reportAttributes.ts
 * DO NOT USE THIS FUNCTION ANYWHERE ELSE
 */
function generateReportAttributes({
    report,
    chatReport,
    reportActions,
    transactionViolations,
    isReportArchived = false,
    allTransactions,
    reports,
    policies,
    reportMetadata,
    cardList,
    currentUserLogin,
    currentUserAccountID,
    isOffline,
    reportsTransactions,
    allReportNameValuePairs,
    isTravelApprovalEnabled,
}: {
    report: OnyxEntry<Report>;
    chatReport: OnyxEntry<Report>;
    reportActions?: OnyxCollection<ReportActions>;
    transactionViolations: OnyxCollection<TransactionViolation[]>;
    isReportArchived: boolean;
    allTransactions: OnyxCollection<Transaction>;
    currentUserLogin: string;
    currentUserAccountID: number;
    isOffline: boolean;
    actionBadge?: ValueOf<typeof CONST.REPORT.ACTION_BADGE>;
    actionTargetReportActionID?: string;
    reports?: OnyxCollection<Report>;
    policies: OnyxCollection<Policy>;
    reportMetadata?: OnyxEntry<ReportMetadata>;
    cardList?: OnyxEntry<CardList>;
    reportsTransactions?: Record<string, Transaction[]>;
    allReportNameValuePairs?: OnyxCollection<ReportNameValuePairs>;
    isTravelApprovalEnabled?: boolean;
}) {
    const reportActionsList = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.reportID}`];
    const parentReportActionsList = reportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.parentReportID}`];
    const hasViolationsToDisplayInLHN = !!getViolatingReportIDForRBRInLHN(report, transactionViolations, policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`]);
    const hasAnyTypeOfViolations = hasViolationsToDisplayInLHN;
    const reportErrors = getAllReportErrors(
        report,
        reportActionsList,
        allTransactions,
        currentUserAccountID,
        policies?.[`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`],
        isReportArchived,
        reports,
    );
    const hasErrors = Object.entries(reportErrors ?? {}).length > 0;
    const oneTransactionThreadReportID = getOneTransactionThreadReportID(report, chatReport, reportActionsList, isOffline);
    const parentReportAction = report?.parentReportActionID ? parentReportActionsList?.[report.parentReportActionID] : undefined;
    const {reason, actionBadge, reportAction} =
        getReasonAndReportActionThatRequiresAttention({
            optionOrReport: report,
            currentUserLogin,
            currentUserAccountID,
            transactionViolations,
            parentReportAction,
            isReportArchived,
            allReportActions: reportActions,
            reports,
            policies,
            reportMetadata,
            cardList,
            reportsTransactions,
            allReportNameValuePairs,
            isTravelApprovalEnabled,
        }) ?? {};

    return {
        hasViolationsToDisplayInLHN,
        hasAnyViolations: hasAnyTypeOfViolations,
        reportErrors,
        hasErrors,
        oneTransactionThreadReportID,
        parentReportAction,
        requiresAttention: !!reason,
        actionBadge,
        actionTargetReportActionID: reportAction?.reportActionID,
    };
}

type ReportParticipantForDisplay = {
    accountID: number;
    details: PersonalDetails;
    isDisabled: boolean;
    isPendingDelete: boolean;
    pendingAction?: PendingAction;
    role?: ValueOf<typeof CONST.REPORT.ROLE>;
};

function getReportPersonalDetailsParticipants(report: Report, personalDetailsParam: OnyxEntry<PersonalDetailsList>, reportMetadata: OnyxEntry<ReportMetadata>, isRoomMembersList = false) {
    const chatParticipants = getParticipantsList(report, personalDetailsParam, isRoomMembersList, reportMetadata);
    const participantsForDisplay = chatParticipants.reduce<ReportParticipantForDisplay[]>((acc, accountID) => {
        const details = personalDetailsParam?.[accountID];
        if (!details) {
            return acc;
        }

        const pendingChatMember = reportMetadata?.pendingChatMembers?.findLast((member) => member.accountID === accountID.toString());
        const pendingAction = pendingChatMember?.pendingAction ?? report?.participants?.[accountID]?.pendingAction;

        acc.push({
            accountID,
            details,
            pendingAction,
            isPendingDelete: pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            isDisabled: !!details.isOptimisticPersonalDetail || pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            role: report?.participants?.[accountID]?.role,
        });

        return acc;
    }, []);

    return {
        chatParticipants,
        participantsForDisplay,
        personalDetailsParticipants: participantsForDisplay.reduce<Record<number, PersonalDetails>>((acc, participant) => {
            acc[participant.accountID] = participant.details;
            return acc;
        }, {}),
    };
}

/**
 * Returns whether the current user can reject the report.
 * Pass `isReportLevelReject = true` for report-level Reject (`RejectExpenseReport`), which also supports submitted and
 * closed bills. Expense-level Reject (`RejectMoneyRequest`) stays blocked on bills, because a bill keeps the expenses
 * of the vendor's invoice.
 */
function canRejectReportAction(report: Report, currentUserAccountID: number | undefined, policy: OnyxEntry<Policy>, isReportLevelReject = false): boolean {
    const isBill = isBillReport(report);
    const isReportBeingProcessed = isProcessingReport(report);
    const isIOU = isIOUReport(report);
    const isInvoice = isInvoiceReport(report);
    const isCurrentUserManager = !!currentUserAccountID && report?.managerID === currentUserAccountID;
    const isCurrentUserAdmin = isPolicyAdmin(policy);

    if (isBill && !isReportLevelReject) {
        return false;
    }

    if (!isCurrentUserManager && !isCurrentUserAdmin) {
        return false;
    }

    // A policy admin who owns a bill can reject it because the vendor, not the bill owner, receives the rejection.
    if (!isBill && !isCurrentUserManager && isCurrentUserSubmitter(report, currentUserAccountID)) {
        return false;
    }

    // Rejecting changes the report state, which is blocked on archived or pending-delete policies.
    if (isArchivedOrPendingDeletePolicy(policy)) {
        return false;
    }

    if (isIOU) {
        return false; // Disable IOU
    }

    if (isInvoice) {
        return false; // Disable invoice
    }

    if (isReportBeingProcessed) {
        return true; // non-IOU reports can be rejected while processing
    }

    // Submit & Close and canceled payments can both leave bills with a closed status that Auth allows rejecting.
    if (isBill && isClosedReport(report)) {
        return report.stateNum === CONST.REPORT.STATE_NUM.APPROVED || report.stateNum === CONST.REPORT.STATE_NUM.SUBMITTED;
    }

    return false;
}

/**
 * Whether Pay is blocked by archived state. Expense reports key on the policy archived or pending-delete state,
 * so reports archived for other reasons (e.g. the submitter was unshared from the policy) can still be paid.
 * IOU and invoice reports have no policy archived state, so the passed report/chat archived flag blocks instead.
 */
function isPayBlockedByArchivedState(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>, isReportOrChatArchived: boolean): boolean {
    return isExpenseOrBillReport(report) ? isArchivedOrPendingDeletePolicy(policy) : isReportOrChatArchived;
}

/**
 * Whether Pay is blocked by archived state, by a cancelled payment that is still going back to the payer, or by a linked
 * bill. The receiver of an invoice with a linked bill pays the bill, as in Classic, so the invoice offers no Pay.
 */
function isPayBlocked(report: OnyxInputOrEntry<Report>, policy: OnyxInputOrEntry<Policy>, isReportOrChatArchived: boolean): boolean {
    return isPayBlockedByArchivedState(report, policy, isReportOrChatArchived) || !!report?.isWaitingForCancelledReimbursement || !!report?.isHiddenForBillReceiver;
}

function hasReportBeenReopened(report: OnyxEntry<Report>, reportActions?: OnyxEntry<ReportActions> | ReportAction[]): boolean {
    if (report?.hasReportBeenReopened !== undefined) {
        return report.hasReportBeenReopened;
    }

    // Fallback to checking actions for backward compatibility
    if (!reportActions) {
        return false;
    }

    const reportActionList = Array.isArray(reportActions) ? reportActions : Object.values(reportActions);
    return reportActionList.some((action) => isReopenedAction(action));
}

function hasReportBeenRetracted(report: OnyxEntry<Report>, reportActions?: OnyxEntry<ReportActions> | ReportAction[]): boolean {
    if (report?.hasReportBeenRetracted !== undefined) {
        return report.hasReportBeenRetracted;
    }

    // Fallback to checking actions for backward compatibility
    if (!reportActions) {
        return false;
    }

    const reportActionList = Array.isArray(reportActions) ? reportActions : Object.values(reportActions);
    return reportActionList.some((action) => isRetractedAction(action));
}

function isSearchRelevantReportAction(action: OnyxInputOrEntry<ReportAction>): action is ReportAction {
    return (
        isExportIntegrationAction(action) ||
        isIntegrationMessageAction(action) ||
        isDynamicExternalWorkflowSubmitFailedAction(action) ||
        isDynamicExternalWorkflowApproveFailedAction(action) ||
        isSubmittedAction(action) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.APPROVED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.RETRACTED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REOPENED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MARKED_REDEEMED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED) ||
        isPayAction(action)
    );
}

function selectFilteredReportActions(
    reportActions: Record<string, Record<string, OnyxInputOrEntry<ReportAction>> | undefined> | null | undefined,
): Record<string, ReportAction[]> | undefined {
    if (!reportActions) {
        return {};
    }

    return Object.fromEntries(
        Object.entries(reportActions).map(([reportActionsKey, actionsGroup]) => [reportActionsKey, Object.values(actionsGroup ?? {}).filter(isSearchRelevantReportAction)]),
    );
}

function selectFilteredReportActionsForReports(
    reportActions: Record<string, Record<string, OnyxInputOrEntry<ReportAction>> | undefined> | null | undefined,
    reportActionsKeys: string[],
): Record<string, ReportAction[]> {
    const result: Record<string, ReportAction[]> = {};
    for (const reportActionsKey of reportActionsKeys) {
        const actionsGroup = reportActions?.[reportActionsKey];
        // Leave out reports with no live actions, like selectFilteredReportActions does, so Search falls back to the snapshot's actions
        if (!actionsGroup) {
            continue;
        }
        result[reportActionsKey] = Object.values(actionsGroup).filter(isSearchRelevantReportAction);
    }
    return result;
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been rejected optimistically
 * @param [created] - Action created time
 */
function buildOptimisticRejectReportAction(delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticRejectReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.REJECTEDTRANSACTION_THREAD,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'rejected this expense',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been rejected optimistically
 * @param [created] - Action created time
 */
function buildOptimisticRejectReportActionComment(comment: string, delegateAccountID: number | undefined, created = DateUtils.getDBTime()): OptimisticRejectReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: comment,
                html: getParsedComment(comment),
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Builds an optimistic report action for report-level rejection.
 * Uses REJECTED when rejecting to a previous approver, REJECTEDTOSUBMITTER when rejecting to the submitter.
 */
function buildOptimisticReportLevelRejectAction(
    isRejectToSubmitter: boolean,
    actorAccountID: number | undefined,
    currentUserDisplayName: string | undefined,
    currentUserAvatarSource: AvatarSource | undefined,
    delegateAccountID: number | undefined,
    created = DateUtils.getDBTime(),
): OptimisticRejectReportAction {
    return {
        reportActionID: rand64(),
        actionName: isRejectToSubmitter ? CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER : CONST.REPORT.ACTIONS.TYPE.REJECTED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'rejected',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: currentUserDisplayName,
            },
        ],
        automatic: false,
        avatar: currentUserAvatarSource,
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Builds an optimistic ADDCOMMENT action for the required rejection reason on report-level reject.
 */
function buildOptimisticReportLevelRejectCommentAction(
    comment: string,
    actorAccountID: number | undefined,
    currentUserDisplayName: string | undefined,
    currentUserAvatarSource: AvatarSource | undefined,
    delegateAccountID: number | undefined,
    created = DateUtils.getDBTime(),
): OptimisticRejectReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                text: comment,
                html: comment,
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: currentUserDisplayName,
            },
        ],
        automatic: false,
        avatar: currentUserAvatarSource,
        created,
        shouldShow: true,
        delegateAccountID,
    };
}

/**
 * Returns the necessary reportAction onyx data to indicate that the transaction has been marked as resolved optimistically
 * @param [created] - Action created time
 */
function buildOptimisticMarkedAsResolvedReportAction(created = DateUtils.getDBTime()): OptimisticRejectReportAction {
    return {
        reportActionID: rand64(),
        actionName: CONST.REPORT.ACTIONS.TYPE.REJECTED_TRANSACTION_MARKASRESOLVED,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: deprecatedCurrentUserAccountID,
        message: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'normal',
                text: 'marked the rejection reason as resolved',
            },
        ],
        person: [
            {
                type: CONST.REPORT.MESSAGE.TYPE.TEXT,
                style: 'strong',
                text: getCurrentUserDisplayNameOrEmail(),
            },
        ],
        automatic: false,
        avatar: getCurrentUserAvatar(),
        created,
        shouldShow: true,
    };
}

/**
 * Returns the report's lifecycle status, shared by the display label and the sort rank.
 * The status is determined by the stateNum and statusNum of the report.
 * The mapping is as follows:
 * ========================================
 * State  |  Status  |  What to display?  |
 * 0	  |  0	     |  Draft             |
 * 1	  |  1	     |  Outstanding       |
 * 1	  |  2	     |  Done              |
 * 2	  |  2	     |  Done              |
 * 2	  |  3	     |  Approved          |
 * 2	  |  4	     |  Paid              |
 * 3	  |  4	     |  Paid              |
 * 6      |  4	     |  Paid              |
 * ========================================
 */

function getReportStatus({stateNum, statusNum, isDeleted}: Omit<GetReportStatusParams, 'translate'>): ReportStatus | undefined {
    if (isDeleted) {
        return CONST.SEARCH.STATUS.EXPENSE.DELETED;
    }
    if (stateNum === undefined || statusNum === undefined) {
        return CONST.SEARCH.STATUS.EXPENSE.UNREPORTED;
    }

    if (stateNum === CONST.REPORT.STATE_NUM.OPEN && statusNum === CONST.REPORT.STATUS_NUM.OPEN) {
        return CONST.SEARCH.STATUS.EXPENSE.DRAFTS;
    }
    if (stateNum === CONST.REPORT.STATE_NUM.SUBMITTED && statusNum === CONST.REPORT.STATUS_NUM.SUBMITTED) {
        return CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING;
    }
    if (isDoneReportStatus(stateNum, statusNum)) {
        return CONST.SEARCH.STATUS.EXPENSE.DONE;
    }
    if (stateNum === CONST.REPORT.STATE_NUM.APPROVED && statusNum === CONST.REPORT.STATUS_NUM.APPROVED) {
        return CONST.SEARCH.STATUS.EXPENSE.APPROVED;
    }
    if (
        (stateNum === CONST.REPORT.STATE_NUM.APPROVED && statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED) ||
        (stateNum === CONST.REPORT.STATE_NUM.BILLING && statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED) ||
        (stateNum === CONST.REPORT.STATE_NUM.AUTOREIMBURSED && statusNum === CONST.REPORT.STATUS_NUM.REIMBURSED)
    ) {
        return CONST.SEARCH.STATUS.EXPENSE.PAID;
    }

    return undefined;
}

const REPORT_STATUS_TRANSLATION_KEY = {
    [CONST.SEARCH.STATUS.EXPENSE.UNREPORTED]: 'common.unreported',
    [CONST.SEARCH.STATUS.EXPENSE.DRAFTS]: 'common.draft',
    [CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING]: 'common.outstanding',
    [CONST.SEARCH.STATUS.EXPENSE.APPROVED]: 'iou.approved',
    [CONST.SEARCH.STATUS.EXPENSE.PAID]: 'iou.settledExpensify',
    [CONST.SEARCH.STATUS.EXPENSE.DONE]: 'common.done',
    [CONST.SEARCH.STATUS.EXPENSE.DELETED]: 'iou.deleted',
} as const satisfies Record<ReportStatus, TranslationPaths>;

// Keep the lifecycle order in sync with the backend Search status sort, so loaded rows and later pages agree.
const REPORT_STATUS_SORT_RANK: Record<ReportStatus, number> = {
    [CONST.SEARCH.STATUS.EXPENSE.UNREPORTED]: 0,
    [CONST.SEARCH.STATUS.EXPENSE.DRAFTS]: 1,
    [CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING]: 2,
    [CONST.SEARCH.STATUS.EXPENSE.APPROVED]: 3,
    [CONST.SEARCH.STATUS.EXPENSE.PAID]: 4,
    [CONST.SEARCH.STATUS.EXPENSE.DONE]: 5,
    [CONST.SEARCH.STATUS.EXPENSE.DELETED]: 6,
};

/** Returns the translated status, or an empty string for unrecognized state/status combinations. */
function getReportStatusTranslation({translate, ...params}: GetReportStatusParams): string {
    const status = getReportStatus(params);
    return status ? translate(REPORT_STATUS_TRANSLATION_KEY[status]) : '';
}

/** All Paid states share a rank. Unrecognized statuses get -1 so they sort before every known status. */
function getReportStatusSortRank(params: Omit<GetReportStatusParams, 'translate'>): number {
    const status = getReportStatus(params);
    return status ? REPORT_STATUS_SORT_RANK[status] : -1;
}

/**
 * Returns the tooltip text shown on hover of the "Paid" report status label, distinguishing the three paid sub-states.
 * Returns an empty string for any state/status that isn't one of the paid sub-states.
 */
function getReportStatusTooltipTranslation({stateNum, statusNum, isDeleted, translate}: GetReportStatusParams): string {
    if (isDeleted || statusNum !== CONST.REPORT.STATUS_NUM.REIMBURSED) {
        return '';
    }

    if (stateNum === CONST.REPORT.STATE_NUM.APPROVED) {
        return translate('iou.paidStatusMarkedAsPaid');
    }
    if (stateNum === CONST.REPORT.STATE_NUM.BILLING) {
        return translate('iou.paidStatusWithdrawing');
    }
    if (stateNum === CONST.REPORT.STATE_NUM.AUTOREIMBURSED) {
        return translate('iou.paidStatusConfirmed');
    }

    return '';
}

const REPORT_STATUS_BADGE_STYLE = {
    [CONST.SEARCH.STATUS.EXPENSE.UNREPORTED]: 'unreported',
    [CONST.SEARCH.STATUS.EXPENSE.DRAFTS]: 'draft',
    [CONST.SEARCH.STATUS.EXPENSE.OUTSTANDING]: 'outstanding',
    [CONST.SEARCH.STATUS.EXPENSE.APPROVED]: 'approved',
    [CONST.SEARCH.STATUS.EXPENSE.PAID]: 'paid',
    [CONST.SEARCH.STATUS.EXPENSE.DONE]: 'closed',
    [CONST.SEARCH.STATUS.EXPENSE.DELETED]: 'deleted',
} as const satisfies Record<ReportStatus, keyof ThemeColors['reportStatusBadge']>;

/** Returns the badge colors for the report status, using the same mapping as its label so a badge never shows without text or the other way around. */
function getReportStatusColorStyle(theme: ThemeColors, stateNum?: number, statusNum?: number, isDeleted?: boolean): {backgroundColor?: ColorValue; textColor?: ColorValue} | undefined {
    const status = getReportStatus({stateNum, statusNum, isDeleted});
    return status ? theme.reportStatusBadge[REPORT_STATUS_BADGE_STYLE[status]] : undefined;
}

function getStatusBadgeBackgroundColor(theme: ThemeColors, stateNum?: number, statusNum?: number, isDeleted?: boolean, isSelected?: boolean): ColorValue | undefined {
    const reportStatusColorStyle = getReportStatusColorStyle(theme, stateNum, statusNum, isDeleted);
    const isUnreported = (stateNum === undefined || statusNum === undefined) && !isDeleted;
    return isSelected && isUnreported ? theme.buttonHoveredBG : reportStatusColorStyle?.backgroundColor;
}

/**
 * Checks if a workspace member is leaving a workspace room
 * This is used to determine if we need to show special handling when a workspace member leaves a room
 */
function isWorkspaceMemberLeavingWorkspaceRoom(report: OnyxEntry<Report>, isPolicyEmployee: boolean, isPolicyAdminParam: boolean, isPolicyGuestParam = false): boolean {
    if (!report) {
        return false;
    }
    const hasAccessPolicyExpenseChat = isPolicyExpenseChat(report) && (report.isOwnPolicyExpenseChat || isPolicyAdminParam);
    return (report.visibility === CONST.REPORT.VISIBILITY.RESTRICTED || hasAccessPolicyExpenseChat) && isPolicyEmployee && !isPolicyGuestParam;
}

/**
 * Checks whether a list report field has at least one enabled value.
 * A value without a matching `disabledOptions` entry is treated as enabled, because fields created outside NewDot
 * can arrive with an empty `disabledOptions` array even when `values` has entries. Iterate over `values` rather than
 * calling `disabledOptions.some(...)`, which would return false for those fields and hide them.
 */
function hasEnabledListValue(reportField: PolicyReportField): boolean {
    return reportField.values.some((_, index) => !reportField.disabledOptions?.at(index));
}

function shouldHideSingleReportField(reportField: PolicyReportField) {
    const hasEnableOption = reportField.type !== CONST.REPORT_FIELD_TYPES.LIST || hasEnabledListValue(reportField);

    return isReportFieldOfTypeTitle(reportField) || !hasEnableOption;
}

function isReportNameValuePairField(value: unknown): value is PolicyReportField {
    return typeof value === 'object' && value !== null && 'fieldID' in value && typeof value.fieldID === 'string' && 'name' in value && typeof value.name === 'string';
}

function getReportFieldFromReportNameValuePairs(reportNameValuePairs: OnyxEntry<ReportNameValuePairs>, reportFieldIDOrKey: string): PolicyReportField | undefined {
    for (const [key, value] of Object.entries(reportNameValuePairs ?? {})) {
        if (key === reportFieldIDOrKey && isReportNameValuePairField(value)) {
            return value;
        }
    }

    return undefined;
}

function getInvoiceReportFieldsFromReportNameValuePairs(reportNameValuePairs: OnyxEntry<ReportNameValuePairs>): PolicyReportField[] {
    const fieldsByID = new Map<string, PolicyReportField>();

    for (const value of Object.values(reportNameValuePairs ?? {})) {
        if (!isReportNameValuePairField(value) || value.target !== CONST.REPORT_FIELD_TARGETS.INVOICE) {
            continue;
        }
        fieldsByID.set(value.fieldID, value);
    }

    return [...fieldsByID.values()];
}

/**
 * Get both field values map and fields-by-name map in a single pass
 */
function getReportFieldMaps(
    report: OnyxEntry<Report>,
    fieldList: Record<string, PolicyReportField>,
    reportNameValuePairs: OnyxEntry<ReportNameValuePairs>,
): {fieldValues: Record<string, string>; fieldsByName: Record<string, PolicyReportField>} {
    const availableFields = getAvailableReportFields(report, Object.values(fieldList ?? {}));
    const invoiceReportFields = report?.type === CONST.REPORT.TYPE.INVOICE ? getInvoiceReportFieldsFromReportNameValuePairs(reportNameValuePairs) : [];
    const fieldsMatchingReport = [...availableFields, ...invoiceReportFields].filter((field) => isReportFieldTargetMatchingReport(report, field));
    const fields = [...new Map(fieldsMatchingReport.map((field) => [field.fieldID, field])).values()];
    const fieldValues: Record<string, string> = {};
    const fieldsByName: Record<string, PolicyReportField> = {};

    for (const field of fields) {
        if (field.name) {
            const fieldKey = getReportFieldKey(field.fieldID);
            const shouldReadReportNameValuePair = report?.type === CONST.REPORT.TYPE.INVOICE && field.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
            const reportNameValuePairField = shouldReadReportNameValuePair
                ? (getReportFieldFromReportNameValuePairs(reportNameValuePairs, fieldKey) ?? getReportFieldFromReportNameValuePairs(reportNameValuePairs, field.fieldID))
                : undefined;
            const key = field.name.toLowerCase();
            fieldValues[key] = reportNameValuePairField?.value ?? field.value ?? field.defaultValue ?? '';
            fieldsByName[key] = reportNameValuePairField ? {...field, value: reportNameValuePairField.value} : field;
        }
    }

    return {fieldValues, fieldsByName};
}

const sortableColumnNames = [
    CONST.SEARCH.TABLE_COLUMNS.DATE,
    CONST.SEARCH.TABLE_COLUMNS.POSTED,
    CONST.SEARCH.TABLE_COLUMNS.MERCHANT,
    CONST.SEARCH.TABLE_COLUMNS.VENDOR,
    CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY,
    CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE,
    CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE,
    CONST.SEARCH.TABLE_COLUMNS.TAG,
    CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE,
    CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE,
    CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT,
    CONST.SEARCH.TABLE_COLUMNS.TOTAL,
    CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE,
    CONST.SEARCH.TABLE_COLUMNS.BILLABLE,
    CONST.SEARCH.TABLE_COLUMNS.HELD,
    CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE,
    CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT,
    CONST.SEARCH.TABLE_COLUMNS.MCC,
    CONST.SEARCH.TABLE_COLUMNS.TAX_CODE,
    CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT,
    CONST.SEARCH.TABLE_COLUMNS.TAX_RATE,
    CONST.SEARCH.TABLE_COLUMNS.CARD,
    CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID,
    CONST.SEARCH.TABLE_COLUMNS.ATTENDEES,
    CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE,
    CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID,
    CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
    CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
] as const;

type SortableColumnName = TupleToUnion<typeof sortableColumnNames>;

function getReportCustomColumnValue(key: SearchColumnType, report: OnyxEntry<Report>): string | undefined {
    switch (key) {
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
            return report?.submitterUserID;
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
            return report?.submitterPayrollID;
        case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
            return report?.orderDealNumbers;
        default:
            return undefined;
    }
}

/**
 * Type guard to check if a column name is sortable
 */
function isSortableColumnName(key: unknown): key is SortableColumnName {
    return sortableColumnNames.some((val) => val === key);
}

/**
 * Get the sortable value for a transaction based on the column type.
 * Used for sorting transactions in MoneyRequestReportTransactionList.
 */
function getTransactionSortValue(
    translate: LocalizedTranslate,
    transaction: Transaction,
    key: SortableColumnName,
    report: Report,
    policy: OnyxEntry<Policy>,
    policyCategories?: PolicyCategories,
    policyTagLists?: PolicyTagLists,
    accountIDToName?: Record<string, string>,
): string | number | undefined {
    switch (key) {
        case CONST.SEARCH.TABLE_COLUMNS.DATE:
            return getTransactionCreated(transaction);
        case CONST.SEARCH.TABLE_COLUMNS.POSTED:
            // Posted date is stored as a "yyyyMMdd" string, which already sorts chronologically as a string (mirrors the Search sort path that sorts on the posted date).
            return getPostedDate(transaction);
        case CONST.SEARCH.TABLE_COLUMNS.MERCHANT:
            return getMerchant(transaction);
        case CONST.SEARCH.TABLE_COLUMNS.VENDOR:
            return getVendorDisplayName(policy, transaction.comment?.vendor);
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY:
            return getCategory(transaction);
        case CONST.SEARCH.TABLE_COLUMNS.CATEGORY_GL_CODE:
        case CONST.SEARCH.SORT_BY_COLUMNS.CATEGORY_GL_CODE:
            return getCategoryGLCode(policyCategories, getCategory(transaction));
        case CONST.SEARCH.TABLE_COLUMNS.TAG:
            return getTag(transaction);
        case CONST.SEARCH.TABLE_COLUMNS.TAG_GL_CODE:
        case CONST.SEARCH.SORT_BY_COLUMNS.TAG_GL_CODE:
            return getTagGLCode(policyTagLists, getTag(transaction));
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_AMOUNT:
            return getTransactionAmount(transaction, isExpenseOrBillReport(report), transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID);
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL:
            return Math.abs(transaction.convertedAmount ?? 0);
        case CONST.SEARCH.TABLE_COLUMNS.DESCRIPTION:
            return Parser.htmlToText(getDescription(transaction), {accountIDToName});
        case CONST.SEARCH.TABLE_COLUMNS.REIMBURSABLE:
            return getReimbursable(transaction) ? 1 : 0;
        case CONST.SEARCH.TABLE_COLUMNS.BILLABLE:
            return transaction.billable ? 1 : 0;
        case CONST.SEARCH.TABLE_COLUMNS.HELD:
            return isOnHoldTransactionUtils(transaction) ? 1 : 0;
        case CONST.SEARCH.TABLE_COLUMNS.EXCHANGE_RATE:
            return getExchangeRate(transaction, report?.currency);
        case CONST.SEARCH.TABLE_COLUMNS.ORIGINAL_AMOUNT:
            return getOriginalAmountForDisplay(transaction, isExpenseOrBillReport(report));
        case CONST.SEARCH.TABLE_COLUMNS.MCC:
            return getMCCForDisplay(transaction.mcc);
        case CONST.SEARCH.TABLE_COLUMNS.TAX_CODE:
            return transaction.taxCode ?? '';
        case CONST.SEARCH.TABLE_COLUMNS.TAX_AMOUNT:
            return getTaxAmount(transaction, isExpenseOrBillReport(report));
        case CONST.SEARCH.TABLE_COLUMNS.TAX_RATE:
            return getTaxName(translate, policy, transaction) ?? '';
        case CONST.SEARCH.TABLE_COLUMNS.CARD:
            return transaction.cardID ?? CONST.DEFAULT_NUMBER_ID;
        case CONST.SEARCH.TABLE_COLUMNS.WITHDRAWAL_ID:
            return transaction.withdrawalID ? transaction.withdrawalID : '';
        case CONST.SEARCH.TABLE_COLUMNS.ATTENDEES:
            return convertAttendeesToArray(transaction.comment?.attendees).length;
        case CONST.SEARCH.TABLE_COLUMNS.TOTAL_PER_ATTENDEE: {
            const attendeesCount = convertAttendeesToArray(transaction.comment?.attendees).length;
            if (!attendeesCount) {
                return 0;
            }
            const totalAmount = getTransactionAmount(transaction, isExpenseReport(report), transaction.reportID === CONST.REPORT.UNREPORTED_REPORT_ID);
            return totalAmount / attendeesCount;
        }
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_USER_ID:
        case CONST.SEARCH.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID:
        case CONST.SEARCH.TABLE_COLUMNS.ORDER_DEAL_NUMBERS:
            return getReportCustomColumnValue(key, report);
        default:
            return '';
    }
}

function getLinkedIOUTransaction(reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>, transactions: Transaction[]): OnyxEntry<Transaction> {
    const transactionID = isMoneyRequestAction(reportAction) ? getOriginalMessage(reportAction)?.IOUTransactionID : undefined;
    return transactionID ? transactions.find((item) => item.transactionID === transactionID) : undefined;
}

/**
 * Returns true if the "Mark as done" copy/button should be shown.
 * Aligns with backend: only shown when all four conditions are true (isTrackIntentUser, isSubmitAndClose, isSubmitter, isSubmittingToSelf).
 *
 */
function shouldShowMarkAsDone({
    isTrackIntentUser,
    report,
    policy,
    rules,
}: {
    isTrackIntentUser?: boolean;
    report: OnyxEntry<Report>;
    policy: OnyxEntry<Policy>;
    rules: OnyxCollection<Rule>;
}): boolean {
    if (!isTrackIntentUser || !isSubmitAndClose(policy) || !isReportOwner(report)) {
        return false;
    }
    // Submit & Close policies have no approval chain, so the next approver is never looked up by login and personalDetailsByLogins isn't needed.
    return getNextApproverAccountID(report, rules, undefined) === report?.ownerAccountID;
}

/**
 * Returns whether all selected reports have the same visible, editable report field values.
 * Disabled, hidden, and formula fields are ignored because users cannot edit them to resolve a mismatch.
 */
function doReportsHaveMatchingReportFieldValues(selectedReports: Array<OnyxEntry<Report>>, policy: OnyxEntry<Policy>): boolean {
    if (selectedReports.length < 2 || !policy?.areReportFieldsEnabled) {
        return true;
    }

    const policyFields = Object.values(policy?.fieldList ?? {});
    const policyFieldsByID = new Map(policyFields.map((field) => [field.fieldID, field]));

    const getComparableFieldValues = (report: OnyxEntry<Report>) => {
        if (!report) {
            return undefined;
        }

        const fields = getAvailableReportFields(report, policyFields).filter((field) => {
            const fieldType = policyFieldsByID.get(field.fieldID)?.type ?? field.type;
            return fieldType !== CONST.REPORT_FIELD_TYPES.FORMULA && !shouldHideSingleReportField(field) && isReportFieldTargetMatchingReport(report, field);
        });

        return new Map(
            fields.map((field) => {
                let externalID;
                const policyField = policyFieldsByID.get(field.fieldID);
                const fieldType = policyField?.type ?? field.type;
                const value = field.value ?? field.defaultValue ?? '';
                if (fieldType === CONST.REPORT_FIELD_TYPES.LIST) {
                    // Resolve unique labels from current options: field edits can retain the previous selection's ID.
                    // Keep option labels and IDs from the same source because policy options may have been reordered.
                    const optionField = policyField ?? field;
                    const optionValues = optionField.values ?? [];
                    const optionIndex = optionValues.indexOf(value);
                    if (optionIndex !== -1 && optionIndex === optionValues.lastIndexOf(value)) {
                        externalID = optionField.externalIDs?.at(optionIndex);
                    }
                    // Duplicate labels still need the saved identity; defaults apply only to unselected fields.
                    externalID ??= field.externalID ?? (field.value == null ? field.defaultExternalID : undefined) ?? undefined;
                }

                return [
                    field.fieldID,
                    {
                        value: fieldType === CONST.REPORT_FIELD_TYPES.TEXT ? value.trim() : value,
                        externalID: externalID === '' ? undefined : externalID,
                    },
                ];
            }),
        );
    };

    const firstReportFieldValues = getComparableFieldValues(selectedReports.at(0));
    if (!firstReportFieldValues) {
        return false;
    }

    for (const report of selectedReports.slice(1)) {
        const reportFieldValues = getComparableFieldValues(report);
        if (!reportFieldValues || reportFieldValues.size !== firstReportFieldValues.size) {
            return false;
        }

        for (const [fieldID, {value, externalID}] of firstReportFieldValues) {
            const otherField = reportFieldValues.get(fieldID);
            if (otherField?.value !== value || otherField.externalID !== externalID) {
                return false;
            }
        }
    }

    return true;
}

/**
 * Determines whether the current user is eligible to initiate a merge of the selected expense reports.
 *
 * @param policy - The workspace policy the selected reports belong to. A single policy is enough because cross-workspace
 * merges are rejected below, so every report that reaches the policy check shares the first report's `policyID`.
 */
function canMergeReports(
    selectedReports: Array<OnyxEntry<Report>>,
    currentUserAccountID: number | undefined,
    rules: OnyxCollection<Rule>,
    // Every selected report shares an owner, because cross-account merges are rejected below.
    reportOwnerLogin: string | undefined,
    // Every selected processing report shares a manager, because merges across managers are rejected below.
    reportManagerLogin: string | undefined,
    reportNameValuePairs: OnyxCollection<ReportNameValuePairs>,
    policy: OnyxEntry<Policy>,
): boolean {
    // Need at least 2 reports and a valid caller identity.
    if (selectedReports.length < 2 || !currentUserAccountID) {
        return false;
    }

    const firstSelectedReport = selectedReports.at(0);

    const validator = (report: OnyxEntry<Report>): boolean => {
        if (!report || !isExpenseReport(report)) {
            return false;
        }

        // Cross-account merges are not supported.
        if (!firstSelectedReport?.ownerAccountID || firstSelectedReport.ownerAccountID !== report.ownerAccountID) {
            return false;
        }

        // Cross-workspace merges are not supported in v1.
        if (!firstSelectedReport.policyID || firstSelectedReport.policyID !== report.policyID) {
            return false;
        }

        // All reports must be at the same point in the approval workflow so that
        // merging cannot be used to skip approval steps (e.g. merging an Open
        // draft into a report that is already Processing / waiting for approval).
        if (firstSelectedReport.stateNum !== report.stateNum || firstSelectedReport.statusNum !== report.statusNum) {
            return false;
        }

        // Processing and Approved reports must share the same managerID so the
        // merged report preserves a single approval chain. Open drafts may
        // legitimately have no managerID.
        if (isProcessingReport(report) || isReportApproved({report})) {
            if (!firstSelectedReport.managerID || firstSelectedReport.managerID !== report.managerID) {
                return false;
            }
        }

        // The user must be able to write to the report, AND must be either the
        // report owner or an admin / approver on the workspace.
        const isReportArchived = isArchivedReport(reportNameValuePairs?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${report.reportID}`]);
        const hasWriteAccess = canUserPerformWriteAction(report, isReportArchived);
        const isAdmin = policy?.role === CONST.POLICY.ROLE.ADMIN;
        const isReportEligibleForMerge = isMoneyRequestReportEligibleForMerge(report, isAdmin, rules, reportOwnerLogin, reportManagerLogin, currentUserAccountID, true);

        if (!hasWriteAccess || !isReportEligibleForMerge) {
            return false;
        }

        return true;
    };

    return selectedReports.every(validator);
}

export {
    areAllRequestsBeingSmartScanned,
    getAllPolicyExpenseChatReportActions,
    buildOptimisticAddCommentReportAction,
    buildOptimisticApprovedReportAction,
    buildOptimisticCreatedReportForUnapprovedAction,
    buildOptimisticUnapprovedReportAction,
    buildOptimisticCancelPaymentReportAction,
    buildOptimisticChangedTaskAssigneeReportAction,
    buildOptimisticChatReport,
    buildOptimisticClosedReportAction,
    buildOptimisticCreatedReportAction,
    buildOptimisticDismissedViolationReportAction,
    buildOptimisticEditedTaskFieldReportAction,
    buildOptimisticExpenseReport,
    buildOptimisticEmptyReport,
    buildOptimisticGroupChatReport,
    buildOptimisticHoldReportAction,
    buildOptimisticHoldReportActionComment,
    buildOptimisticRetractedReportAction,
    buildOptimisticReopenedReportAction,
    buildOptimisticIOUReport,
    buildOptimisticIOUReportAction,
    buildOptimisticModifiedExpenseReportAction,
    buildOptimisticConciergeAutoSelectDistanceRateReportAction,
    buildOptimisticMoneyRequestEntities,
    buildOptimisticMovedReportAction,
    buildOptimisticChangePolicyReportAction,
    buildOptimisticRenamedRoomReportAction,
    buildOptimisticRoomDescriptionUpdatedReportAction,
    buildOptimisticRoomAvatarUpdatedReportAction,
    buildOptimisticReportPreview,
    buildOptimisticActionableTrackExpenseWhisper,
    buildOptimisticSubmittedReportAction,
    buildOptimisticTaskCommentReportAction,
    buildOptimisticTaskReport,
    buildOptimisticTaskReportAction,
    buildOptimisticUnHoldReportAction,
    buildOptimisticAnnounceChat,
    buildOptimisticWorkspaceChats,
    buildOptimisticCardAssignedReportAction,
    buildOptimisticReceiptAddedAction,
    buildOptimisticReceiptRemovedAction,
    buildOptimisticRejectReportAction,
    buildOptimisticRejectReportActionComment,
    buildOptimisticReportLevelRejectAction,
    buildOptimisticReportLevelRejectCommentAction,
    buildOptimisticMarkedAsResolvedReportAction,
    buildParticipantsFromAccountIDs,
    buildOptimisticChangeApproverReportAction,
    buildTransactionThread,
    canAccessReport,
    isReportNotFound,
    canAddTransaction,
    shouldShowAddExpenseAction,
    canDuplicateExpenseIntoSourceReport,
    canDeleteTransaction,
    canBeAutoReimbursed,
    canApproveIOU,
    canApproveBill,
    canApproveExpenseReport,
    canPayBill,
    isBillPayer,
    canIOUBePaid,
    canSubmitReport,
    canCreateRequest,
    canCreateTaskInReport,
    canCurrentUserOpenReport,
    canDeleteMoneyRequestReport,
    canDeleteReportAction,
    canHoldUnholdReportAction,
    canInviteMembersToReport,
    canEditReportPolicy,
    canCurrentUserEditExpense,
    canEditFieldOfMoneyRequest,
    canEditMultipleTransactions,
    canEditMoneyRequest,
    resolveCanEditMoneyRequest,
    resolveCanEditFieldOfMoneyRequest,
    applyRules,
    doesNeedRules,
    canEditReportAction,
    getReportNameValuePairsCollection,
    canEditReportDescription,
    canEditRoomVisibility,
    canEditWriteCapability,
    canFlagReportAction,
    canJoinChat,
    canLeaveChat,
    canRequestMoney,
    canReassignAsApprover,
    canReportBeMentionedWithinPolicy,
    canSeeDefaultRoom,
    canShowReportRecipientLocalTime,
    canUserInteractWithReport,
    canUserPerformWriteAction,
    chatIncludesChronos,
    chatIncludesChronosWithID,
    chatIncludesConcierge,
    doesReportBelongToWorkspace,
    shouldEnableNegative,
    findLastAccessedReport,
    findSelfDMReportID,
    formatReportLastMessageText,
    generateReportID,
    getFinalizedDeferredBatchReportState,
    getCreationReportErrors,
    getAllPolicyReports,
    getAllWorkspaceReports,
    getAvailableReportFields,
    getBankAccountRoute,
    getInvoiceReceiverPolicyID,
    getInvoiceReceiverPersonalDetail,
    getChatByParticipants,
    getChatRoomSubtitle,
    getChildReportNotificationPreference,
    getCommentLength,
    getDefaultGroupAvatar,
    getDefaultWorkspaceAvatar,
    getDefaultWorkspaceAvatarTestID,
    getDeletedParentActionMessageForChatReport,
    getDisplayNameForParticipant,
    getDisplayNamesWithTooltips,
    getEffectiveSubmitter,
    prepareOnboardingOnyxData,
    getValidateEmailTaskDescription,
    getIOUReportActionDisplayMessage,
    getIOUReportActionMessage,
    getWorkspaceNameUpdatedMessage,
    getDeletedTransactionMessage,
    getIcons,
    sortIconsByName,
    getIconsForParticipants,
    getIndicatedMissingPaymentMethod,
    getMissingPaymentMethodForQueuedPayment,
    getLastVisibleMessage,
    getLatestStandingApprovalAction,
    getMoneyRequestSpendBreakdown,
    getNegatedReportTotals,
    getNonHeldAndFullAmount,
    getReimbursableTotal,
    getUnheldReimbursableTotal,
    getOneOnOneChatParticipants,
    getOptimisticDataForAncestors,
    getOriginalReportID,
    getOutstandingChildRequest,
    getParentNavigationSubtitle,
    getParsedComment,
    getParticipantIcon,
    getParticipantsAccountIDsForDisplay,
    getParticipantsChatKey,
    getChatsByParticipantsKey,
    getPolicyExpenseChatsByOwnerAccountID,
    getApproverAccountIDsOfOutstandingPolicyReports,
    getParticipantsList,
    getPendingChatMembers,
    getPendingDeleteMemberAccountIDs,
    getPersonalDetailsForAccountID,
    getMentionedReportIDsInDescriptions,
    getPolicyDescriptionText,
    getPolicyExpenseChat,
    getChatReportFromMoneyRequestReport,
    getPolicyName,
    getReimbursementDeQueuedOrCanceledActionMessage,
    getReimbursementQueuedActionMessage,
    getReimbursementQueuedMessageKey,
    getQueuedPaymentPayeeAccountID,
    getReimbursementQueuedMessage,
    getReportDescription,
    getReportFieldKey,
    getReportFieldMaps,
    getReportFieldOptionExternalID,
    getReportIDFromLink,
    getReportNotificationPreference,
    getReportNotificationPreferenceForSettings,
    getReportOfflinePendingActionAndErrors,
    getReportParticipantsTitle,
    getReportPreviewMessage,
    getReportPreviewMessageForCopy,
    getReportPreviewReportActionMessage,
    getReportRecipientAccountIDs,
    shouldCurrentUserSubmitReport,
    canSubmitAndIsAwaitingForCurrentUser,
    getParentReport,
    getReportOrDraftReport,
    getRoom,
    getRootParentReport,
    getRouteFromLink,
    canDeleteCardTransaction,
    isTeachersUniteReport,
    getTaskAssigneeChatOnyxData,
    getTransactionCommentObject,
    getTransactionDetails,
    getTransactionDisplayAmount,
    getTransactionPolicyConvertedDisplayAmount,
    getTransactionReportName,
    getDisplayedReportID,
    getTransactionsWithReceipts,
    getUserDetailTooltipText,
    getViolatingReportIDForRBRInLHN,
    getWhisperDisplayNames,
    getWorkspaceChats,
    getWorkspaceIcon,
    goBackToDetailsPage,
    goBackFromPrivateNotes,
    getHarvestOriginalReportID,
    getPayeeName,
    getPolicyIDsWithEmptyReportsForAccount,
    getActionErrorsByTransaction,
    hasActionWithErrorsForTransaction,
    hasReportBeenForwardedSinceLastSubmit,
    hasAutomatedExpensifyAccountIDs,
    hasEmptyReportsForPolicy,
    hasEnabledListValue,
    hasHeldExpenses,
    hasOnlyHeldExpenses,
    hasReceiptError,
    hasReportNameError,
    getReportActionWithSmartscanError,
    hasSmartscanError,
    hasUpdatedTotal,
    hasViolations,
    hasVisibleReportFieldViolations,
    isActionCreator,
    isAdminRoom,
    isAdminsOnlyPostingRoom,
    isAllowedToApproveExpenseReport,
    isAllowedToComment,
    isAnnounceRoom,
    isApproverAllowedToApprove,
    isArchivedNonExpenseReport,
    isArchivedReport,
    isClosedReport,
    isCanceledTaskReport,
    isChatReport,
    isChatRoom,
    isTripRoom,
    isChatThread,
    isClosedExpenseReportWithNoExpenses,
    isCompletedTaskReport,
    isConciergeChatReport,
    isCurrentUserEffectiveSubmitter,
    isCurrentUserSubmitter,
    isCurrentUserTheOnlyParticipant,
    isDM,
    isDefaultRoom,
    isDeprecatedGroupDM,
    generateIsEmptyReport,
    isEmptyReport,
    isRootGroupChat,
    isExpenseOrBillReport,
    isExpenseReport,
    isExpenseRequest,
    isFinancialReportsForBusinesses,
    isGroupChat,
    isGroupChatAdmin,
    isHarvestCreatedExpenseReport,
    isHoldCreator,
    didCurrentUserPlaceHoldOnReportExpense,
    isIOUOwnedByCurrentUser,
    isIOUReport,
    isIOUReportUsingReport,
    isJoinRequestInAdminRoom,
    isDomainRoom,
    isMoneyRequest,
    isMoneyRequestReport,
    isMoneyRequestReportPendingDeletion,
    isReportPendingDelete,
    isOneOnOneChat,
    isOneTransactionThread,
    isOpenExpenseReport,
    isOpenTaskReport,
    isResolvedSupportTicket,
    isSupportTicket,
    isOptimisticPersonalDetail,
    isGroupPolicyExpenseReport,
    isGroupPolicyExpenseOrBillReport,
    isPayer,
    isPolicyAdmin,
    isPolicyExpenseChat,
    isProcessingReport,
    isOpenReport,
    isOpenOrProcessingReport,
    isReportEligibleForViolationFix,
    getSubmitterUnfixableViolationNames,
    isAwaitingFirstLevelApproval,
    isPublicRoom,
    isReportActionSaved,
    isReportApproved,
    isReportManuallyReimbursed,
    isReportFieldDisabled,
    isReportFieldDisabledForUser,
    isReportFieldOfTypeTitle,
    isReportFieldTargetMatchingReport,
    shouldDisplayReportFields,
    isReportManager,
    isReportOwner,
    getReportParticipantAccountIDSet,
    isReportParticipant,
    isSelfDM,
    isSelfDMOrSelfDMThread,
    isSettled,
    isSystemChat,
    isTaskReport,
    isThread,
    isThreadMemberProtectedByParentReport,
    isTripRoomTraveler,
    isTrackExpenseReport,
    isUnread,
    isUnreadWithMention,
    isUnsupportedReportType,
    isUserCreatedPolicyRoom,
    isValidReport,
    isValidReportIDFromPath,
    isWorkspaceMemberLeavingWorkspaceRoom,
    isInvoiceRoom,
    isInvoiceRoomWithID,
    isInvoiceReport,
    isOpenInvoiceReport,
    isReportTransactionThread,
    isReportTransactionThreadNew,
    getDefaultNotificationPreferenceForReport,
    canWriteInReport,
    getSidePanelBasePath,
    navigateToDetailsPage,
    navigateToPrivateNotes,
    navigateBackOnDeleteTransaction,
    parseReportRouteParams,
    requiresAttentionFromCurrentUser,
    selectFilteredReportActions,
    selectFilteredReportActionsForReports,
    shouldAutoFocusOnKeyPress,
    shouldCreateNewMoneyRequestReport,
    willScanRequestCreateNewReport,
    shouldDisableDetailPage,
    shouldDisableRename,
    shouldDisableThread,
    shouldDisplayThreadReplies,
    shouldReportBeInOptionList,
    shouldReportShowSubscript,
    shouldShowFlagComment,
    sortOutstandingReportsBySelected,
    shouldUseFullTitleToDisplay,
    updateOptimisticParentReportAction,
    updateReportPreview,
    temporary_getMoneyRequestOptions,
    buildOptimisticInvoiceReport,
    isCurrentUserInvoiceReceiver,
    rejectMoneyRequestReason,
    isAdminOwnerApproverOrReportOwner,
    canEditReportTitle,
    isChatUsedForOnboarding,
    buildOptimisticExportIntegrationAction,
    getChatUsedForOnboarding,
    getFieldViolationTranslation,
    getFieldViolation,
    findPolicyExpenseChatByPolicyID,
    getIntegrationIcon,
    INTEGRATION_ICON_NAMES,
    canBeExported,
    canShareReport,
    isExported,
    isQueuedForExport,
    isReportExportedOrPending,
    hasExpensifyGuidesEmails,
    hasExportError,
    isExportInProgress,
    hasOnlyNonReimbursableTransactions,
    isCardOnlyReport,
    hasSettledZeroReimbursableSpend,
    isPayOptional,
    isBankPayBlockedBySpend,
    getReportLastMessage,
    getReportLastVisibleActionCreated,
    getMostRecentlyVisitedReport,
    getAttachmentSourceURLFromReportAction,
    getIntegrationNameFromExportMessage,
    getApprovalChain,
    isIndividualInvoiceRoom,
    hasOutstandingChildRequest,
    reasonForReportToBeInOptionList,
    getReasonAndReportActionThatRequiresAttention,
    getUnresolvedCardFraudAlertAction,
    buildOptimisticChangeFieldAction,
    isPolicyRelatedReport,
    hasReportErrorsOtherThanFailedReceipt,
    getEffectiveReportErrors,
    getAllReportErrors,
    getBadgeFromIOUReport,
    getIOUReportActionWithBadge,
    getAllReportActionsErrorsAndReportActionThatRequiresAttention,
    shouldExcludeAncestorReportAction,
    getReportMetadata,
    buildOptimisticSelfDMReport,
    isHiddenForCurrentUser,
    getReportSubtitlePrefix,
    computeOptimisticReportName,
    computeOptimisticReportNameWithMetadata,
    getPolicyChangeMessage,
    getUpdateEmployeeDisplayNameMessage,
    getPolicyChangeLogCopyMessage,
    getMovedTransactionMessage,
    getUnreportedTransactionMessage,
    navigateToLinkedReportAction,
    buildOptimisticUnreportedTransactionAction,
    buildOptimisticUndeletedTransactionAction,
    buildOptimisticMergedReportsAction,
    isBusinessInvoiceRoom,
    buildOptimisticResolvedDuplicatesReportAction,
    getTitleReportField,
    getTitleFieldWithFallback,
    getReportFieldFromReportNameValuePairs,
    getReportFieldsByPolicyID,
    getChatListItemReportName,
    buildOptimisticMovedTransactionAction,
    getOutstandingReportsForUser,
    getOwnerReportsManagerIDs,
    getNewestOutstandingReportForUser,
    getDefaultMoneyRequestReport,
    getMoneyRequestReportCandidate,
    isSavedThroughMoneyRequestBuilder,
    isApproverOfOutstandingPolicyReports,
    isReportOutstanding,
    isReportTotalPending,
    generateReportAttributes,
    getHumanReadableStatus,
    getReportPersonalDetailsParticipants,
    isWorkspaceEligibleForReportChange,
    pushTransactionViolationsOnyxData,
    pushTransactionAutoSelectionsOnyxData,
    navigateOnDeleteExpense,
    canRejectReportAction,
    canRemoveSupportTicketParticipant,
    isPayBlocked,
    hasReportBeenRejectedToSubmitter,
    hasReportBeenReopened,
    hasReportBeenRetracted,
    getNextApproverAccountID,
    isWorkspaceTaskReport,
    isWorkspaceThread,
    isMoneyRequestReportEligibleForMerge,
    getReportStatusTranslation,
    getReportStatusSortRank,
    getReportStatusTooltipTranslation,
    getReportStatusColorStyle,
    getStatusBadgeBackgroundColor,
    getMovedActionMessage,
    excludeParticipantsForDisplay,
    getReceiptUploadErrorReason,
    getAncestors,
    getParentReportChain,
    doesReportContainRequestsFromMultipleUsers,
    shouldBlockSubmitDueToStrictPolicyRules,
    isWorkspaceChat,
    isOneTransactionReport,
    isTrackExpenseReportNew,
    shouldHideSingleReportField,
    getBillableAndTaxTotal,
    getReportForHeader,
    isReportOpenOrUnsubmitted,
    getIconsForExpenseReport,
    shouldBlockSubmitDueToDeletedWorkspace,
    shouldBlockSubmitDueToPreventSelfApproval,
    getReportCustomColumnValue,
    getTransactionSortValue,
    isSortableColumnName,
    getLinkedIOUTransaction,
    shouldShowMarkAsDone,
    hasHeldExpensesFromTransactions,
    canMergeReports,
    doReportsHaveMatchingReportFieldValues,
    canModifyHoldStatus,
    replaceLocalAttachmentReferences,
    getUploadingAttachmentIDsRemovedFromDraft,
    getUploadingAttachmentLabelsRenamedInDraft,
    restoreAttachmentAnchorAttributes,
    restoreAttachmentAnchorLabels,
    getUploadingAttachmentHtmlFromComment,
    buildEditedCommentWithAttachment,
    getUploadingAttachmentLabelFromDraft,
    applyLabelToUploadingAttachmentHtml,
    parseMovedTransactionReportIDs,
};

export type {
    LoadedExpenses,
    CanDeleteMoneyRequestReportParams,
    RuleDependent,
    SortableColumnName,
    Ancestor,
    DisplayNameWithTooltips,
    EditRequestField,
    OptimisticAddCommentReportAction,
    OptimisticChatReport,
    OptimisticCreatedReportAction,
    OptimisticExportIntegrationAction,
    OptimisticIOUReportAction,
    OptimisticTaskReportAction,
    OptionData,
    ReportStateAndStatus,
    TransactionDetails,
    PartialReportAction,
    SelfDMParameters,
    OptimisticReportAction,
    ActionErrorsByTransaction,
    LastAccessedReport,
    PolicyOptimisticOnyxData,
};
