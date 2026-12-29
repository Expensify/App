import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import {getAccountIDToNameMapForMentionsInMarkdown} from '@hooks/useAccountIDToNameMap';
import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import {getExportLabelForConnection} from '@libs/AccountingUtils';
import {isClientTheLeader} from '@libs/ActiveClientManager';
import addEncryptedAuthTokenToURL from '@libs/addEncryptedAuthTokenToURL';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import AgentZeroReasoningStore from '@libs/AgentZeroReasoningStore';
import {waitForWrites} from '@libs/API';
import * as API from '@libs/API';
import type {
    AddCommentOrAttachmentParams,
    AddWorkspaceRoomParams,
    CompleteGuidedSetupParams,
    CreateSupportTicketParams,
    DeleteAppReportParams,
    DeleteCommentParams,
    ExportReportPDFParams,
    FlagCommentParams,
    GetNewerActionsParams,
    GetOlderActionsParams,
    GetReportPrivateNoteParams,
    InviteToGroupChatParams,
    InviteToRoomParams,
    LeaveRoomParams,
    MarkAsExportedParams,
    MarkAsUnreadParams,
    MergeReportsParams,
    MoveIOUReportToExistingPolicyParams,
    MoveIOUReportToPolicyAndInviteSubmitterParams,
    OpenReportParams,
    OpenReportStatusPageParams,
    OpenRoomMembersPageParams,
    ReadNewestActionParams,
    RemoveFromGroupChatParams,
    RemoveFromRoomParams,
    ReportExportParams,
    ResolveActionableMentionWhisperParams,
    ResolveActionableReportMentionWhisperParams,
    SearchForReportsParams,
    SearchForRoomsToMentionParams,
    SearchForUsersParams,
    ShareReportParams,
    TogglePinnedChatParams,
    TransactionThreadInfo,
    UpdateChatNameParams,
    UpdateCommentParams,
    UpdateGroupChatAvatarParams,
    UpdateGroupChatMemberRolesParams,
    UpdatePolicyRoomNameParams,
    UpdateReportNotificationPreferenceParams,
    UpdateReportPrivateNoteParams,
    UpdateReportWriteCapabilityParams,
    UpdateRoomAvatarParams,
    UpdateRoomDescriptionParams,
} from '@libs/API/parameters';
import type ExportReportCSVParams from '@libs/API/parameters/ExportReportCSVParams';
import type UpdateRoomVisibilityParams from '@libs/API/parameters/UpdateRoomVisibilityParams';
import {READ_COMMANDS, SIDE_EFFECT_REQUEST_COMMANDS, WRITE_COMMANDS} from '@libs/API/types';
import * as ApiUtils from '@libs/ApiUtils';
import * as Browser from '@libs/Browser';
import trackConciergeResponse from '@libs/ConciergeResponseIndicator';
import type {CustomRNImageManipulatorResult} from '@libs/cropOrRotateImage/types';
import DateUtils from '@libs/DateUtils';
import * as Environment from '@libs/Environment/Environment';
import {getOldDotURLFromEnvironment} from '@libs/Environment/Environment';
import getEnvironment from '@libs/Environment/getEnvironment';
import type EnvironmentType from '@libs/Environment/getEnvironment/types';
import {getMicroSecondOnyxErrorWithTranslationKey, getMicroSecondTranslationErrorWithTranslationKey} from '@libs/ErrorUtils';
import fileDownload from '@libs/fileDownload';
import {getExportFileName} from '@libs/fileDownload/FileUtils';
import {trackFullstoryEvent} from '@libs/Fullstory/utils';
import getDistanceTransactionForPolicyChange from '@libs/getDistanceTransactionForPolicyChange';
import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import HttpUtils from '@libs/HttpUtils';
import Log from '@libs/Log';
import {isEmailPublicDomain} from '@libs/LoginUtils';
import {getMovedReportID} from '@libs/ModifiedExpenseMessage';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getReportRouteForCurrentContext from '@libs/Navigation/helpers/getReportRouteForCurrentContext';
import isSearchTopmostFullScreenRoute from '@libs/Navigation/helpers/isSearchTopmostFullScreenRoute';
import type {LinkToOptions} from '@libs/Navigation/helpers/linkTo/types';
import Navigation from '@libs/Navigation/Navigation';
import REPORT_LINK_ROUTE_PARAMS from '@libs/Navigation/reportLinkRouteParams';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import buildDownloadFormData from '@libs/Network/buildDownloadFormData';
import enhanceParameters from '@libs/Network/enhanceParameters';
import {getDBTimeWithSkew, getIsOffline as isOfflineNetwork, getServerAnchoredDBTime} from '@libs/NetworkState';
import {buildOptimisticNextStep} from '@libs/NextStepUtils';
import LocalNotification from '@libs/Notification/LocalNotification';
import {rand64} from '@libs/NumberUtils';
import {isRecord} from '@libs/ObjectUtils';
import {isSupportedInviteOnboardingChoice, isSupportedPendingInviteOnboarding} from '@libs/OnboardingUtils';
import capturePageHTML from '@libs/PageHTMLCapture';
import {prunePagesToNewestWindow} from '@libs/PaginationUtils';
import Parser from '@libs/Parser';
import {getParsedMessageWithShortMentions} from '@libs/ParsingUtils';
import {getAccountIDToNameMap, getAllPersonalDetailLogins, getPersonalDetail} from '@libs/PersonalDetailsStore';
import * as PersonalDetailsUtils from '@libs/PersonalDetailsUtils';
import {addSMSDomainIfPhoneNumber} from '@libs/PhoneNumber';
import {isMapOrGPSRequired} from '@libs/PolicyDistanceRatesUtils';
import {
    getDefaultApprover,
    hasDependentTags,
    isGroupPolicy,
    getMemberAccountIDsForWorkspace,
    getReimbursementChoice,
    getSubmitToAccountID,
    isInstantSubmitEnabled,
    isPolicyAdmin as isPolicyAdminPolicyUtils,
    isPolicyMember,
    isSubmitAndClose,
} from '@libs/PolicyUtils';
import processReportIDDeeplink from '@libs/processReportIDDeeplink';
import Pusher from '@libs/Pusher';
import type {UserIsLeavingRoomEvent, UserIsTypingEvent} from '@libs/Pusher/types';
import * as ReportActionsFollowupUtils from '@libs/ReportActionFollowupUtils';
import * as ReportActionsUtils from '@libs/ReportActionsUtils';
import {buildReportIDToNameMap, getMentionedReportIDs, getReportIDToNameMapForRoomsInMarkdown} from '@libs/ReportIDToNameMapUtils';
import {updateTitleFieldToMatchPolicy} from '@libs/ReportTitleUtils';
import type {Ancestor, OptimisticAddCommentReportAction, OptimisticChatReport, SelfDMParameters} from '@libs/ReportUtils';
import {
    buildEditedCommentWithAttachment,
    buildOptimisticAddCommentReportAction,
    buildOptimisticChangeFieldAction,
    buildOptimisticChangePolicyReportAction,
    buildOptimisticChatReport,
    buildOptimisticConciergeAutoSelectDistanceRateReportAction,
    buildOptimisticModifiedExpenseReportAction,
    buildOptimisticCreatedReportAction,
    buildOptimisticEmptyReport,
    buildOptimisticExportIntegrationAction,
    buildOptimisticGroupChatReport,
    buildOptimisticIOUReportAction,
    buildOptimisticMergedReportsAction,
    buildOptimisticMovedReportAction,
    buildOptimisticRenamedRoomReportAction,
    buildOptimisticReportPreview,
    buildOptimisticRoomAvatarUpdatedReportAction,
    buildOptimisticRoomDescriptionUpdatedReportAction,
    buildOptimisticSelfDMReport,
    buildOptimisticUnHoldReportAction,
    buildOptimisticUnreportedTransactionAction,
    buildTransactionThread,
    canUserPerformWriteAction as canUserPerformWriteActionReportUtils,
    computeOptimisticReportName,
    findSelfDMReportID,
    formatReportLastMessageText,
    generateReportID,
    getChatByParticipants,
    getChildReportNotificationPreference,
    getDefaultNotificationPreferenceForReport,
    getLastVisibleMessage,
    getNegatedReportTotals,
    getNextApproverAccountID,
    getOptimisticDataForAncestors,
    getOriginalReportID,
    getOutstandingChildRequest,
    getParsedComment,
    getPendingChatMembers,
    getPolicyExpenseChat,
    getReportFieldKey,
    getReportLastMessage,
    getReportLastVisibleActionCreated,
    getReportMetadata,
    getReportNotificationPreference,
    getReportOrDraftReport,
    getReportPreviewReportActionMessage,
    getUploadingAttachmentHtmlFromComment,
    hasOutstandingChildRequest,
    isAdminRoom,
    isChatThread as isChatThreadReportUtils,
    isConciergeChatReport,
    isCurrentUserSubmitter,
    isExpenseReport,
    isExportInProgress,
    isGroupChat as isGroupChatReportUtils,
    isHiddenForCurrentUser,
    isInvoiceReport,
    isIOUReportUsingReport,
    isMoneyRequestReport,
    isOpenExpenseReport,
    isOptimisticPersonalDetail,
    isProcessingReport,
    isReportManuallyReimbursed,
    isReportNotFound,
    isSelfDM,
    isTripRoom,
    getUploadingAttachmentIDsRemovedFromDraft,
    getUploadingAttachmentLabelsRenamedInDraft,
    isValidReportIDFromPath,
    prepareOnboardingOnyxData,
    replaceLocalAttachmentReferences,
    restoreAttachmentAnchorAttributes,
    restoreAttachmentAnchorLabels,
} from '@libs/ReportUtils';
import {buildOptimisticSnapshotData, getCurrentSearchQueryJSON} from '@libs/SearchQueryUtils';
import playSound, {SOUNDS} from '@libs/Sound';
import {startSendMessagePhase} from '@libs/telemetry/sendMessageSpans';
import {
    getAmount,
    getCurrency,
    getConvertedAmount,
    getNegatedAmountTransaction,
    getReimbursable,
    hasValidModifiedAmount,
    isOnHold,
    isManualDistanceRequest,
    isOdometerDistanceRequest,
    recalculateUnreportedTransactionDetails,
    shouldClearConvertedAmount,
} from '@libs/TransactionUtils';
import {appendParam, getSearchParamFromPath} from '@libs/Url';
import {buildSecureDownloadURL} from '@libs/UrlUtils';
import ViolationsUtils from '@libs/Violations/ViolationsUtils';
import Visibility from '@libs/Visibility';

import {showSupportalPermissionDenied} from '@userActions/App';
import {cacheAttachment, removeCachedAttachment} from '@userActions/Attachment';
import {clearByKey} from '@userActions/CachedPDFPaths';
import {setDownload} from '@userActions/Download';
import {close} from '@userActions/Modal';
import navigateFromNotification from '@userActions/navigateFromNotification';
import {getAll, getAllIncludingOngoing, getClientRequestIndex, onOngoingRequestFinishedByOtherTab, update as updatePersistedRequest} from '@userActions/PersistedRequests';
import {buildAddMembersToWorkspaceOnyxData, buildRoomMembersOnyxData} from '@userActions/Policy/Member';
import {createPolicyExpenseChats} from '@userActions/Policy/Policy';
import type {CurrentUser} from '@userActions/Policy/Policy';
import {
    createUpdateCommentMatcher,
    resolveCommentDeletionConflicts,
    resolveDuplicationConflictAction,
    resolveEditCommentWithNewAddCommentRequest,
    resolveOpenReportDuplicationConflictAction,
} from '@userActions/RequestConflictUtils';
import {isAnonymousUser} from '@userActions/Session';
import {buildTaskData} from '@userActions/Task';
import {getChangeTransactionsReportOnyxData} from '@userActions/Transaction';
import {onServerDataReady} from '@userActions/Welcome';
import {getIntroSelectedCompanySize, getOnboardingMessages, markOnboardingCompletedByThisClient} from '@userActions/Welcome/OnboardingFlow';
import type {OnboardingCompanySize, OnboardingMessage} from '@userActions/Welcome/OnboardingFlow';

import CONFIG from '@src/CONFIG';
import type {OnboardingAccounting} from '@src/CONST';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Route} from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/NewRoomForm';
import type {
    AnyRequest,
    Attachment,
    BankAccountList,
    CardList,
    CurrencyList,
    IntroSelected,
    InvitedEmailsToAccountIDs,
    NewGroupChatDraft,
    OnboardingPurpose,
    OnboardingRHPVariant,
    Pages,
    PersonalDetailsList,
    Policy,
    PolicyCategories,
    PolicyEmployee,
    PolicyEmployeeList,
    PolicyReportField,
    PolicyTagLists,
    RecentlyUsedReportFields,
    Report,
    ReportAction,
    ReportLoadingState,
    ReportUserIsTyping,
    Rule,
    Session,
    SidePanelContext,
    Transaction,
    TransactionViolation,
    TransactionViolations,
    VisibleReportActions,
} from '@src/types/onyx';
import type {DeferredAttachmentEdit} from '@src/types/onyx/DeferredAttachmentEdits';
import type {Decision} from '@src/types/onyx/OriginalMessage';
import type PersonalDetails from '@src/types/onyx/PersonalDetails';
import type {CurrentUserPersonalDetails, Timezone} from '@src/types/onyx/PersonalDetails';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type {NotificationPreference, Participants, Participant as ReportParticipant, RoomVisibility, WriteCapability} from '@src/types/onyx/Report';
import type {Message, ReportActions} from '@src/types/onyx/ReportAction';
import type {OnyxData} from '@src/types/onyx/Request';
import type {SearchResultDataType} from '@src/types/onyx/SearchResults';
import type {FileObject} from '@src/types/utils/Attachment';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type {Dimensions} from '@src/types/utils/Layout';

import type {Connection, NullishDeep, OnyxCollection, OnyxCollectionInputValue, OnyxEntry, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {isConciergeDescendantSelector} from '@selectors/Report';
/* eslint-disable max-lines */
import {Str} from 'expensify-common';
import cloneDeep from 'lodash/cloneDeep';
import isEmpty from 'lodash/isEmpty';
import {DeviceEventEmitter, Linking} from 'react-native';
import Onyx from 'react-native-onyx';

import {clearDeferredAttachmentEdit, deferAttachmentEdit, startDeferredAttachmentEditReplays} from './DeferredAttachmentEdits';
import deleteReport from './DeleteReport';
import {notifyNewAction} from './reportActionSubscribers';

type Video = Dimensions & {
    url: string;
    thumbnailUrl: string;
    duration: number;
};

type TaskMessage = Required<Pick<AddCommentOrAttachmentParams, 'reportID' | 'reportActionID' | 'reportComment'>>;

type GuidedSetupTask = {
    type: 'task';
    task: string;
    taskReportID: string;
    parentReportID: string;
    parentReportActionID: string;
    assigneeChatReportID?: string;
    createdTaskReportActionID: string;
    completedTaskReportActionID?: string;
    title: string;
    description: string;
};

type TaskForParameters =
    | GuidedSetupTask
    | ({
          type: 'message';
      } & TaskMessage);

type GuidedSetupData = Array<
    | ({type: 'message'} & AddCommentOrAttachmentParams)
    | TaskForParameters
    | ({
          type: 'video';
      } & Video &
          AddCommentOrAttachmentParams)
>;

type ReportError = {
    type?: string;
};

type ParticipantInfo = {
    login: string;

    /** Sent to the server, so only pass it when it's a real accountID */
    accountID?: number;

    /**
     * The participant's accountID used to build optimistic personal details when a new report is created, so it may be an optimistic one.
     * It is never sent to the server. Participants without it get no optimistic personal details.
     */
    accountIDForOptimisticData?: number;
};

type OpenReportActionBaseParams = {
    reportID: string | undefined;
    introSelected: OnyxEntry<IntroSelected>;

    /** The ID used to fetch a specific range of report actions related to the current reportActionID when opening a chat */
    reportActionID?: string;

    participants?: ParticipantInfo[];

    /** The optimistic report object created when making a new chat, saved as optimistic data */
    newReportObject?: OptimisticChatReport;

    /** The parent report action that a thread was created from (only passed for new threads) */
    parentReportActionID?: string;

    /** Whether or not this report is being opened from a deep link */
    isFromDeepLink?: boolean;

    isNewThread?: boolean;

    /** The transaction object for legacy transactions that don't have a transaction thread or money request preview yet */
    transaction?: Transaction;

    transactionViolations?: TransactionViolations;

    /** The parent report ID for the transaction thread (optional, defaults to transaction.reportID) */
    parentReportID?: string;

    /** Whether the transaction is another member's legacy expense. Its optimistic IOU action has no actor and is removed once OpenReport finishes */
    isOtherMemberLegacyExpense?: boolean;

    /** The hash of the Search snapshot the expense row comes from */
    snapshotHash?: number;

    shouldAddPendingFields?: boolean;

    /** The optimistic selfDM report when it exists on the server but was filtered out from OpenApp response (e.g., no actions yet) */
    optimisticSelfDMReport?: Report;

    /** The parent IOU action from another member's self DM, which the current user does not have locally */
    parentReportAction?: ReportAction;

    currentUserLogin?: string;
    currentUserAccountID: number;

    /** Whether the user has seen the self tour */
    // TODO: This will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66424
    isSelfTourViewed?: boolean;

    /** Whether the user has completed the guided setup flow */
    hasCompletedGuidedSetupFlow: boolean | undefined;

    hasReportActions: boolean | undefined;

    /**
     * Whether this report's actions loaded at least once this session (RAM-only, so falsy means a page refresh /
     * cold start — when a manual unread marker is cleared). Only the report screen passes it; other callers omit
     * it to leave the marker alone.
     */
    hasOnceLoadedReportActions?: boolean;

    /** Whether opening the report should update its read state. Set to false when fetching report data without the user actually viewing the conversation */
    shouldMarkAsRead?: boolean;

    /** Keeps a manual unread marker and the return-trip flag untouched, for a screen loaded before the user sees it. */
    shouldKeepManualUnreadMarker?: boolean;

    /** The Concierge chat report used to build the guided setup onboarding data */
    conciergeChat: OnyxEntry<Report>;

    /** The report policy's last full policy snapshot, so the server can leave out the members, tags and categories the client already has */
    fullPolicySnapshot?: {policyID: string; lastModified: number};
    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;

    /** Whether the guided setup should create the "Review your workspace settings" task already completed */
    shouldAutoCompleteReviewWorkspaceSettingsTask?: boolean;

    /** Records the result under this ID in OPEN_REPORT_RESULT, once the response is stored in Onyx or the request failed */
    openReportResultID?: string;
};

type OpenReportActionParams = OpenReportActionBaseParams &
    (
        | {
              /** Required when creating a report or opening a transaction that may need optimistic actions. */
              personalDetails: OnyxEntry<PersonalDetailsList>;
          }
        | {
              personalDetails?: OnyxEntry<PersonalDetailsList>;
              newReportObject?: never;
              transaction?: never;
          }
    );

type PregeneratedResponseParams = {
    optimisticConciergeReportActionID: string;
    optimisticConciergeCreated: string;
    pregeneratedResponse: string;
};

type AddCommentParams = {
    report: OnyxEntry<Report>;
    notifyReportID: string;
    ancestors: Ancestor[];
    text: string;
    timezoneParam: Timezone;
    currentUserAccountID: number;
    shouldPlaySound?: boolean;
    isInSidePanel?: boolean;
    sidePanelContext?: SidePanelContext;
    pregeneratedResponseParams?: PregeneratedResponseParams;
    reportActionID?: string;
    delegateAccountID: number | undefined;
    conciergeReportID: string | undefined;
    conciergeThreadReportID?: string;

    /** Opens the Concierge thread in the side panel instead of navigating the main pane to it */
    openInSidePanel?: (reportID: string) => void;

    /** Names of the rooms the report's current last visible message mentions, so the preview restored on failure doesn't show them as #Hidden */
    reportIDToName?: Record<string, string>;
};

type AddActionsParams = {
    report: OnyxEntry<Report>;
    notifyReportID: string | string[];
    ancestors: Ancestor[];
    timezoneParam: Timezone;
    currentUserAccountID: number;
    text?: string;
    file?: FileObject;
    additionalFiles?: FileObject[];
    isInSidePanel?: boolean;
    sidePanelContext?: SidePanelContext;
    pregeneratedResponseParams?: PregeneratedResponseParams;
    reportActionID?: string;
    delegateAccountID: number | undefined;
    conciergeReportID: string | undefined;
    conciergeThreadReportID?: string;

    /** Opens the Concierge thread in the side panel instead of navigating the main pane to it */
    openInSidePanel?: (reportID: string) => void;

    /** Names of the rooms the report's current last visible message mentions, so the preview restored on failure doesn't show them as #Hidden */
    reportIDToName?: Record<string, string>;
};

type AddAttachmentWithCommentParams = {
    report: OnyxEntry<Report>;
    notifyReportID: string | string[];
    ancestors: Ancestor[];
    attachments: FileObject | FileObject[];
    currentUserAccountID: number;
    text?: string;
    timezone?: Timezone;
    shouldPlaySound?: boolean;
    isInSidePanel?: boolean;
    delegateAccountID: number | undefined;
    sidePanelContext?: SidePanelContext;
    conciergeReportID: string | undefined;
    conciergeThreadReportID?: string;

    /** Opens the Concierge thread in the side panel instead of navigating the main pane to it */
    openInSidePanel?: (reportID: string) => void;

    /** Names of the rooms the report's current last visible message mentions, so the preview restored on failure doesn't show them as #Hidden */
    reportIDToName?: Record<string, string>;
};

type MergeReportsProps = {
    destinationReportID: string;
    sourceReportIDs: string[];
    isASAPSubmitBetaEnabled: boolean;
    accountID: number;
    email: string;
    policy: OnyxEntry<Policy>;
    policyCategories?: OnyxEntry<PolicyCategories>;
    policyTagList: OnyxEntry<PolicyTagLists>;
    allTransactionViolation?: OnyxCollection<TransactionViolation[]>;
    allReports?: OnyxCollection<Report>;
    allReportsTransactions: Record<string, Transaction[]>;
    allReportActions?: Record<string, OnyxEntry<ReportActions>>;
    hash?: number;
    bankAccountList: OnyxEntry<BankAccountList>;
    rules: OnyxCollection<Rule>;
    cardList: OnyxEntry<CardList>;
    isTrackIntentUser: boolean | undefined;
    personalPolicyOutputCurrency: string | undefined;
    selfDMReportActions: OnyxEntry<ReportActions>;
    delegateAccountID: number | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    isVendorMatchingBetaEnabled: boolean | undefined;
    isChatReportArchived: boolean;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    personalDetailsByLogins: PersonalDetailsByLogin;
};

const addNewMessageWithText = new Set<string>([WRITE_COMMANDS.ADD_COMMENT, WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT]);
const STALE_DM_RECOVERY_TARGET_TTL_MS = 30000;
const staleDMRecoveryTargetBySourceReportID: Record<string, string> = {};
const staleDMRecoverySourceByTargetReportID: Record<string, string> = {};
const staleDMRecoveryCleanupTimersBySourceReportID: Record<string, ReturnType<typeof setTimeout>> = {};

function clearStaleDMRecoveryTargetBySourceReportID(sourceReportID: string) {
    const targetReportID = staleDMRecoveryTargetBySourceReportID[sourceReportID];
    if (!targetReportID) {
        return;
    }

    delete staleDMRecoveryTargetBySourceReportID[sourceReportID];
    delete staleDMRecoverySourceByTargetReportID[targetReportID];

    const timeoutID = staleDMRecoveryCleanupTimersBySourceReportID[sourceReportID];
    if (timeoutID) {
        clearTimeout(timeoutID);
    }
    delete staleDMRecoveryCleanupTimersBySourceReportID[sourceReportID];
}

function setStaleDMRecoveryTarget(sourceReportID: string, targetReportID: string) {
    clearStaleDMRecoveryTargetBySourceReportID(sourceReportID);
    const existingSourceReportID = staleDMRecoverySourceByTargetReportID[targetReportID];
    if (existingSourceReportID) {
        clearStaleDMRecoveryTargetBySourceReportID(existingSourceReportID);
    }

    staleDMRecoveryTargetBySourceReportID[sourceReportID] = targetReportID;
    staleDMRecoverySourceByTargetReportID[targetReportID] = sourceReportID;
    staleDMRecoveryCleanupTimersBySourceReportID[sourceReportID] = setTimeout(() => {
        clearStaleDMRecoveryTargetBySourceReportID(sourceReportID);
    }, STALE_DM_RECOVERY_TARGET_TTL_MS);
}

function getStaleDMRecoveryTarget(reportID: string) {
    return staleDMRecoveryTargetBySourceReportID[reportID];
}

function clearStaleDMRecoveryTargetByTargetReportID(targetReportID: string) {
    const sourceReportID = staleDMRecoverySourceByTargetReportID[targetReportID];
    if (!sourceReportID) {
        return;
    }

    clearStaleDMRecoveryTargetBySourceReportID(sourceReportID);
}

let allReports: OnyxCollection<Report>;
Onyx.connect({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;
    },
});

// RAM-only set of reportIDs the user navigated away from this session, so `openReport` can clear a manual
// unread marker on the return trip only. A blur uniquely identifies that trip: it doesn't fire on the repeated
// openReport calls of a single visit, and being RAM-only it is empty after a refresh.
const reportsNavigatedAwayFrom = new Set<string>();

/** Records that the user navigated away from the report, so the next `openReport` clears its manual unread marker. */
function flagReportNavigatedAway(reportID: string | undefined) {
    if (!reportID) {
        return;
    }
    reportsNavigatedAwayFrom.add(reportID);
}

/** Ends the return trip without clearing the marker, for a pre-mounted report the user sees only now, on its reveal. */
function clearReportNavigatedAway(reportID: string | undefined) {
    if (!reportID) {
        return;
    }
    reportsNavigatedAwayFrom.delete(reportID);
}

/**
 * Builds a partial PersonalDetailsList containing only the records passed in. Skips entries with no accountID.
 */
function buildPersonalDetailsList(details: Array<OnyxEntry<PersonalDetails>>): PersonalDetailsList {
    const result: PersonalDetailsList = {};
    for (const detail of details) {
        if (detail?.accountID == null) {
            continue;
        }
        result[detail.accountID] = detail;
    }
    return result;
}

const typingWatchTimers: Record<string, NodeJS.Timeout> = {};

// Track subscriptions to conciergeReasoning Pusher events to avoid duplicates.
// Maps reportID to the PusherSubscription handle for proper per-callback cleanup.
const reasoningSubscriptions = new Map<string, ReturnType<typeof Pusher.subscribe>>();

let reportIDDeeplinkedFromOldDot: string | undefined;
Linking.getInitialURL().then((url) => {
    reportIDDeeplinkedFromOldDot = processReportIDDeeplink(url ?? '');
});

// We use connectWithoutView because `allAttachments` doesn't affect the UI rendering, it's only used to retrieve attachment local source when deleting a comment
let allAttachments: OnyxCollection<Attachment> = {};
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.ATTACHMENT,
    callback: (value) => (allAttachments = value),
});

// We use connectWithoutView because these loading states are only read by the handler below, not rendered
let allReportLoadingStates: OnyxCollection<ReportLoadingState> = {};
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
    callback: (value) => (allReportLoadingStates = value),
});

// Far longer than a waiting tab needs, since `created` is when the request was made and it can sit in the offline queue before it runs
const OPEN_REPORT_RESULT_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** The result IDs the leader will record for this OpenReport, read from the updates it writes once the response is stored */
function getExpectedOpenReportResultIDs(request: AnyRequest): string[] {
    const resultIDs: string[] = [];
    for (const update of request.responseStoredData ?? []) {
        const value: unknown = update.value;
        if (typeof update.key === 'string' && update.key.startsWith(ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT) && isRecord(value) && typeof value.id === 'string') {
            resultIDs.push(value.id);
        }
    }
    return resultIDs;
}

/** The result ID the leader will record for this OpenReport on a linked message, which records only one */
function getExpectedOpenReportResultID(request: AnyRequest): string | undefined {
    return getExpectedOpenReportResultIDs(request).at(0);
}

// In a tab that isn't the leader, the leader sends OpenReport and applies the response only in its own memory, so the
// RAM-only loading state never clears here. Settle it once the leader is done.
onOngoingRequestFinishedByOtherTab((request, wasQueuedAgain) => {
    if (request.command !== WRITE_COMMANDS.OPEN_REPORT) {
        return;
    }
    const reportID = typeof request.data?.reportID === 'string' ? request.data.reportID : undefined;
    if (!reportID) {
        return;
    }

    // Settle only while this tab is still loading the report and no other OpenReport for it is pending, since that one
    // settles the report when it finishes. Ignore this tab's own copy of the request that just finished.
    const finishedRequestIndex = getClientRequestIndex(request);
    const canSettleReportLoading = () =>
        allReportLoadingStates?.[`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`]?.isLoadingInitialReportActions === true &&
        !getAllIncludingOngoing().some(
            (pendingRequest) =>
                pendingRequest.command === WRITE_COMMANDS.OPEN_REPORT && pendingRequest.data?.reportID === reportID && getClientRequestIndex(pendingRequest) !== finishedRequestIndex,
        );
    if (!canSettleReportLoading()) {
        return;
    }

    const linkedReportActionID = typeof request.data?.reportActionID === 'string' ? request.data.reportActionID : undefined;
    if (!linkedReportActionID) {
        // The leader retries a request it put back in the queue, so wait for it to finish
        if (!wasQueuedAgain) {
            markLocalReportActionsAsLoaded(reportID);
        }
        return;
    }

    // The response lands a moment after the request clears. Wait for the linked message, so the list doesn't treat it as
    // missing and jump to the end. Check again when it arrives, since the user may have reopened the report or signed out.
    // We use connectWithoutView because this is a one-time wait in action code.
    // The message may never come (deleted, hidden, or the request failed), so also stop once the leader records the result.
    // A request put back in the queue starts waiting too, since running out of retries won't clear the ongoing request again.
    const expectedResultID = getExpectedOpenReportResultID(request);
    const connections: Connection[] = [];
    let isSettled = false;
    const settle = (hasFailed = false) => {
        if (isSettled) {
            return;
        }
        isSettled = true;
        for (const connection of connections) {
            connection.unsubscribe();
        }
        // Only this tab reads the result, so drop it once settled. One written after this expires at a later startup.
        if (expectedResultID) {
            Onyx.set(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${expectedResultID}`, null);
        }
        if (!canSettleReportLoading()) {
            return;
        }
        // Match the leader's failure data, which stops loading without marking the actions as loaded
        if (hasFailed) {
            Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isLoadingInitialReportActions: false});
            return;
        }
        markLocalReportActionsAsLoaded(reportID);
    };
    connections.push(
        Onyx.connectWithoutView({
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            callback: (reportActions) => {
                if (!reportActions?.[linkedReportActionID]) {
                    return;
                }
                settle();
            },
        }),
    );
    if (expectedResultID) {
        connections.push(
            Onyx.connectWithoutView({
                key: `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${expectedResultID}`,
                callback: (result) => {
                    if (result?.id !== expectedResultID) {
                        return;
                    }
                    settle(result.hasFailed);
                },
            }),
        );
    }
});

// We use connectWithoutView because the currency list here only feeds the optimistic IOU action that openReport builds
// for legacy transactions. That path runs outside React and cannot read useCurrencyListActions().
let currencyList: OnyxEntry<CurrencyList>;
Onyx.connectWithoutView({
    key: ONYXKEYS.CURRENCY_LIST,
    callback: (value) => (currencyList = value),
});

/**
 * Same lookup as useCurrencyListActions().getCurrencyDecimals, for the legacy transaction fallback in openReport.
 * Remove it together with that fallback: https://github.com/Expensify/App/issues/80180
 */
function getCurrencyDecimalsForLegacyTransaction(currencyCode: string | undefined): number {
    return currencyList?.[currencyCode ?? '']?.decimals ?? CONST.DEFAULT_CURRENCY_DECIMALS;
}

// Lets an edit saved after the upload finishes find which synced attachment each local URI in the draft became.
const attachmentIDByLocalSource: Partial<Record<string, string>> = {};

let environment: EnvironmentType;
getEnvironment().then((env) => {
    environment = env;
});

function clearGroupChat() {
    Onyx.set(ONYXKEYS.NEW_GROUP_CHAT_DRAFT, null);
}

function startNewChat() {
    clearGroupChat();
    Navigation.navigate(ROUTES.NEW);
}

/** Get the private pusher channel name for a Report. */
function getReportChannelName(reportID: string): string {
    return `${CONST.PUSHER.PRIVATE_REPORT_CHANNEL_PREFIX}${reportID}${CONFIG.PUSHER.SUFFIX}`;
}

/** Loads the policy expense chats the workspace picker needs, since OpenApp no longer returns all of them. */
function openRecipientPicker() {
    API.read(READ_COMMANDS.OPEN_RECIPIENT_PICKER, null);
}

function openUnreportedExpense(reportID: string | undefined, backToReport?: string) {
    if (!reportID) {
        return;
    }
    Navigation.navigate(ROUTES.ADD_EXISTING_EXPENSE.getRoute(reportID, backToReport));
}

/**
 * There are 2 possibilities that we can receive via pusher for a user's typing/leaving status:
 * 1. The "new" way from New Expensify is passed as {[login]: Boolean} (e.g. {yuwen@expensify.com: true}), where the value
 * is whether the user with that login is typing/leaving on the report or not.
 * 2. The "old" way from e.com which is passed as {userLogin: login} (e.g. {userLogin: bstites@expensify.com})
 *
 * This method makes sure that no matter which we get, we return the "new" format
 */
function getNormalizedStatus(typingStatus: UserIsTypingEvent | UserIsLeavingRoomEvent): ReportUserIsTyping {
    let normalizedStatus: ReportUserIsTyping;

    if (typingStatus.userLogin) {
        normalizedStatus = {[typingStatus.userLogin]: true};
    } else {
        normalizedStatus = typingStatus;
    }

    return normalizedStatus;
}

/** Initialize our pusher subscriptions to listen for someone typing in a report. */
function subscribeToReportTypingEvents(reportID: string, currentUserAccountID: number) {
    if (!reportID) {
        return;
    }

    // Make sure we have a clean Typing indicator before subscribing to typing events
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING}${reportID}`, {});

    const pusherChannelName = getReportChannelName(reportID);
    Pusher.subscribe(pusherChannelName, Pusher.TYPE.USER_IS_TYPING, (typingStatus) => {
        // If the pusher message comes from OldDot, we expect the typing status to be keyed by user
        // login OR by 'Concierge'. If the pusher message comes from NewDot, it is keyed by accountID
        // since personal details are keyed by accountID.
        const normalizedTypingStatus = getNormalizedStatus(typingStatus);
        const accountIDOrLogin = Object.keys(normalizedTypingStatus).at(0);

        if (!accountIDOrLogin) {
            return;
        }

        // Don't show the typing indicator if the user is typing on another platform
        if (Number(accountIDOrLogin) === currentUserAccountID) {
            return;
        }

        // Use a combo of the reportID and the accountID or login as a key for holding our timers.
        const reportUserIdentifier = `${reportID}-${accountIDOrLogin}`;
        clearTimeout(typingWatchTimers[reportUserIdentifier]);
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING}${reportID}`, normalizedTypingStatus);

        // Regular user typing indicators: time out after 1.5s of inactivity.
        // Concierge (AgentZero-initiated): use a longer 10s timeout. AgentZero sends a single typing event for Concierge, not a stream, so client holds the indicator longer.
        const isCurrentlyTyping = normalizedTypingStatus[accountIDOrLogin];
        if (isCurrentlyTyping) {
            // While the accountIDOrLogin could be 'Concierge' from OldDot, we only want the longer timeout for events queued from AgentZero (which will only send the accountID)
            const isConciergeUser = Number(accountIDOrLogin) === CONST.ACCOUNT_ID.CONCIERGE;
            const timeoutDuration = isConciergeUser ? 10000 : 1500;
            typingWatchTimers[reportUserIdentifier] = setTimeout(() => {
                const typingStoppedStatus: ReportUserIsTyping = {};
                typingStoppedStatus[accountIDOrLogin] = false;
                Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING}${reportID}`, typingStoppedStatus);
                delete typingWatchTimers[reportUserIdentifier];
            }, timeoutDuration);
        }
    }).catch((error: ReportError) => {
        Log.hmmm('[Report] Failed to initially subscribe to Pusher channel', {errorType: error.type, pusherChannelName});
    });
}

/** Initialize our pusher subscriptions to listen for someone leaving a room. */
function subscribeToReportLeavingEvents(reportID: string | undefined, currentUserAccountID: number) {
    if (!reportID) {
        return;
    }

    // Make sure we have a clean Leaving indicator before subscribing to leaving events
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM}${reportID}`, false);

    const pusherChannelName = getReportChannelName(reportID);
    Pusher.subscribe(pusherChannelName, Pusher.TYPE.USER_IS_LEAVING_ROOM, (leavingStatus: UserIsLeavingRoomEvent) => {
        // If the pusher message comes from OldDot, we expect the leaving status to be keyed by user
        // login OR by 'Concierge'. If the pusher message comes from NewDot, it is keyed by accountID
        // since personal details are keyed by accountID.
        const normalizedLeavingStatus = getNormalizedStatus(leavingStatus);
        const accountIDOrLogin = Object.keys(normalizedLeavingStatus).at(0);

        if (!accountIDOrLogin) {
            return;
        }

        if (Number(accountIDOrLogin) !== currentUserAccountID) {
            return;
        }

        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM}${reportID}`, true);
    }).catch((error: ReportError) => {
        Log.hmmm('[Report] Failed to initially subscribe to Pusher channel', {errorType: error.type, pusherChannelName});
    });
}

/**
 * Remove our pusher subscriptions to listen for someone typing in a report.
 */
function unsubscribeFromReportChannel(reportID: string) {
    if (!reportID) {
        return;
    }

    const pusherChannelName = getReportChannelName(reportID);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING}${reportID}`, {});
    Pusher.unsubscribe(pusherChannelName, Pusher.TYPE.USER_IS_TYPING);
}

/**
 * Remove our pusher subscriptions to listen for someone leaving a report.
 */
function unsubscribeFromLeavingRoomReportChannel(reportID: string | undefined) {
    if (!reportID) {
        return;
    }

    const pusherChannelName = getReportChannelName(reportID);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM}${reportID}`, false);
    Pusher.unsubscribe(pusherChannelName, Pusher.TYPE.USER_IS_LEAVING_ROOM);
}

/**
 * Subscribe to conciergeReasoning Pusher events for a report.
 * Tracks subscriptions to avoid duplicates and updates AgentZeroReasoningStore with reasoning data.
 */
function subscribeToReportReasoningEvents(reportID: string) {
    if (!reportID || reasoningSubscriptions.has(reportID)) {
        return;
    }

    const pusherChannelName = getReportChannelName(reportID);

    const handle = Pusher.subscribe(pusherChannelName, Pusher.TYPE.CONCIERGE_REASONING, (eventData) => {
        // Attribute the reasoning to the agent the server names (Concierge or a custom agent).
        // Older backends omit actorAccountID; those payloads default to Concierge.
        const agentAccountID = typeof eventData.actorAccountID === 'number' && eventData.actorAccountID > 0 ? eventData.actorAccountID : CONST.ACCOUNT_ID.CONCIERGE;

        AgentZeroReasoningStore.addReasoning(reportID, agentAccountID, {
            reasoning: eventData.reasoning,
            agentZeroRequestID: eventData.agentZeroRequestID,
            loopCount: eventData.loopCount,
        });
    });

    // Store the handle immediately to prevent duplicate subscriptions
    reasoningSubscriptions.set(reportID, handle);

    handle.catch((error: ReportError) => {
        Log.hmmm('[Report] Failed to subscribe to Pusher concierge reasoning events', {errorType: error.type, pusherChannelName, reportID});
        // Remove from subscriptions if subscription failed
        reasoningSubscriptions.delete(reportID);
    });
}

/**
 * Unsubscribe from conciergeReasoning Pusher events for a report.
 * Clears reasoning state and removes from subscription tracking.
 */
function unsubscribeFromReportReasoningChannel(reportID: string) {
    const handle = reasoningSubscriptions.get(reportID);
    if (!reportID || !handle) {
        return;
    }

    // Use the per-callback handle for precise cleanup instead of the global
    // Pusher.unsubscribe which removes ALL callbacks for the event on the channel.
    handle.unsubscribe();
    AgentZeroReasoningStore.clearReportReasoning(reportID);
    reasoningSubscriptions.delete(reportID);
}

/**
 * Clear the AgentZero processing indicator for a single agent in a report.
 * Used by the safety timeout (lease pattern) and network reconnect handler
 * to auto-clear stale indicators when the CLEAR update was missed. Only the given
 * agent's slot is cleared so a co-resident agent's indicator stays intact.
 */
function clearAgentZeroProcessingIndicator(reportID: string, agentAccountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {agentZeroProcessingRequestIndicator: {[agentAccountID]: null}});
    AgentZeroReasoningStore.clearReasoning(reportID, agentAccountID);
}

/**
 * Builds an optimistic report action with resolved followups (followup-list marked as selected).
 * @param reportAction - The report action to check and potentially resolve
 * @returns Null if the action doesn't have unresolved followups or the updated report action with resolved followups.
 */
function buildOptimisticResolvedFollowups(reportAction: OnyxEntry<ReportAction>): ReportAction | null {
    if (!reportAction) {
        return null;
    }

    const message = ReportActionsUtils.getReportActionMessage(reportAction);
    if (!message) {
        return null;
    }
    const html = message?.html ?? '';
    const followups = ReportActionsFollowupUtils.parseFollowupsFromHtml(html);

    if (!followups || followups.length === 0) {
        return null;
    }

    // Mark followup-list as selected after a comment has been posted below the follow up list comment
    const updatedHtml = html.replace(/<followup-list(\s[^>]*)?>/, '<followup-list selected>');
    return {
        ...reportAction,
        message: [
            {
                ...message,
                html: updatedHtml,
            },
        ],
    };
}

/**
 * Add up to two report actions to a report. This method can be called for the following situations:
 *
 * - Adding one comment
 * - Adding one attachment
 * - Add both a comment and attachment simultaneously
 *
 * @param report - The report where the comment should be added
 * @param notifyReportID - The report ID we should notify for new actions. This is usually the same as reportID, except when adding a comment to an expense report with a single transaction thread, in which case we want to notify the parent expense report.
 * @param isInSidePanel - Whether the comment is being added from the side panel
 * @param pregeneratedResponseParams - Optional params for pre-generated response (API only; the optimistic action is queued by SuggestedFollowup)
 */
function addActions({
    report,
    notifyReportID,
    ancestors,
    timezoneParam,
    currentUserAccountID,
    text = '',
    file,
    additionalFiles = [],
    isInSidePanel = false,
    sidePanelContext,
    pregeneratedResponseParams,
    reportActionID,
    delegateAccountID,
    conciergeReportID,
    conciergeThreadReportID,
    openInSidePanel,
    reportIDToName,
}: AddActionsParams) {
    if (!report?.reportID) {
        return;
    }
    const sourceReportID = report.reportID;
    const reportID = getStaleDMRecoveryTarget(sourceReportID) ?? sourceReportID;
    const reportForAction = reportID === sourceReportID ? report : (allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] ?? report);

    // Anchor the Concierge question's `created` to the server clock so skew can't hide it from the session view,
    // clamped after the last action so successive sends stay monotonic.
    const isConciergeChat = isConciergeChatReport(reportForAction, conciergeReportID);
    const lastActionCreated = reportForAction?.lastVisibleActionCreated;

    let resolvedNotifyReportID: AddActionsParams['notifyReportID'];
    if (typeof notifyReportID === 'string') {
        resolvedNotifyReportID = getStaleDMRecoveryTarget(notifyReportID) ?? notifyReportID;
    } else if (Array.isArray(notifyReportID)) {
        resolvedNotifyReportID = notifyReportID.map((id) => getStaleDMRecoveryTarget(id) ?? id);
    } else {
        resolvedNotifyReportID = notifyReportID;
    }
    let reportCommentText = '';
    let reportCommentAction: OptimisticAddCommentReportAction | undefined;
    let attachmentAction: OptimisticAddCommentReportAction | undefined;
    let commandName: typeof WRITE_COMMANDS.ADD_COMMENT | typeof WRITE_COMMANDS.ADD_ATTACHMENT | typeof WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT = WRITE_COMMANDS.ADD_COMMENT;

    const attachmentID = rand64();
    const additionalAttachments = additionalFiles.map((additionalFile) => ({file: additionalFile, attachmentID: rand64()}));
    if (text && !file) {
        const reportComment = buildOptimisticAddCommentReportAction({
            text,
            reportID,
            reportActionID,
            delegateAccountIDParam: delegateAccountID,
            anchorCreatedToServer: isConciergeChat,
            lastActionCreated,
        });
        reportCommentAction = reportComment.reportAction;
        reportCommentText = reportComment.commentText;
    }

    if (file) {
        // When we are adding an attachment we will call AddAttachment.
        // It supports sending an attachment with an optional comment and AddComment supports adding a single text comment only.
        commandName = WRITE_COMMANDS.ADD_ATTACHMENT;
        const attachment = buildOptimisticAddCommentReportAction({
            text,
            file,
            reportID,
            attachmentID,
            additionalAttachments,
            delegateAccountIDParam: delegateAccountID,
            anchorCreatedToServer: isConciergeChat,
            lastActionCreated,
        });
        attachmentAction = attachment.reportAction;
        for (const sentAttachment of [{file, attachmentID}, ...additionalAttachments]) {
            cacheAttachment({attachmentID: sentAttachment.attachmentID, uri: sentAttachment.file.uri ?? '', mimeType: sentAttachment.file.type});
            if (sentAttachment.file.uri) {
                attachmentIDByLocalSource[sentAttachment.file.uri] = sentAttachment.attachmentID;
            }
        }
    }

    if (text && file) {
        // When there is both text and a file, the text for the report comment needs to be parsed)
        reportCommentText = getParsedComment(text ?? '', {reportID});

        // And the API command needs to go to the new API which supports combining both text and attachments in a single report action
        commandName = WRITE_COMMANDS.ADD_TEXT_AND_ATTACHMENT;
    }

    // Store all markdown text attachments i.e `![](https://images.unsplash.com/...)`
    const resolvedReportActionID = file ? attachmentAction?.reportActionID : reportCommentAction?.reportActionID;
    const attachmentTags = [...reportCommentText.matchAll(CONST.REGEX.ATTACHMENT.ATTACHMENT)];

    const attachments = attachmentTags.flatMap((htmlTag, index) => {
        const tag = htmlTag[0];

        // [2] means the exact value, in this case source url and attachment id of the attachment tag
        const source = tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_SOURCE)?.[2];
        const dataAttachmentID = tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.[2];

        if (!source) {
            return [];
        }

        return {
            uri: source,
            attachmentID: dataAttachmentID ?? `${resolvedReportActionID}_${index + 1}`,
        };
    });

    for (const attachment of attachments) {
        cacheAttachment({attachmentID: attachment.attachmentID, uri: attachment.uri ?? ''});
    }

    // Always prefer the file as the last action over text
    const lastAction = attachmentAction ?? reportCommentAction;
    const currentTime = getDBTimeWithSkew();
    const lastComment = ReportActionsUtils.getReportActionMessage(lastAction);
    const lastCommentText = formatReportLastMessageText(lastComment?.text ?? '');

    const optimisticReport: Partial<Report> = {
        lastVisibleActionCreated: lastAction?.created,
        lastMessageText: lastCommentText,
        lastMessageHtml: lastCommentText,
        lastActorAccountID: currentUserAccountID,
        lastReadTime: currentTime,
        lastActionType: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
    };

    const shouldUpdateNotificationPreference = !isEmptyObject(reportForAction) && isHiddenForCurrentUser(reportForAction);
    if (shouldUpdateNotificationPreference) {
        optimisticReport.participants = {
            [currentUserAccountID]: {notificationPreference: getDefaultNotificationPreferenceForReport(reportForAction)},
        };
    }

    // Optimistically add the new actions to the store before waiting to save them to the server
    const optimisticReportActions: Record<string, OptimisticAddCommentReportAction | ReportAction> = {};

    // Only add the reportCommentAction when there is no file attachment. If there is both a file attachment and text, that will all be contained in the attachmentAction.
    if (text && reportCommentAction?.reportActionID && !file) {
        optimisticReportActions[reportCommentAction.reportActionID] = reportCommentAction;
    }
    if (file && attachmentAction?.reportActionID) {
        optimisticReportActions[attachmentAction.reportActionID] = attachmentAction;
    }

    // Check if the last visible action is from Concierge with unresolved followups
    // If so, optimistically resolve them by adding the updated action to optimisticReportActions
    const lastVisibleAction = ReportActionsUtils.getLastVisibleAction(reportID, undefined, {}, undefined, undefined, currentUserAccountID);
    const lastActorAccountID = lastVisibleAction?.actorAccountID;
    const lastActionReportActionID = lastVisibleAction?.reportActionID;
    const resolvedAction = buildOptimisticResolvedFollowups(lastVisibleAction);
    if (lastActorAccountID === CONST.ACCOUNT_ID.CONCIERGE && lastActionReportActionID && resolvedAction) {
        optimisticReportActions[lastActionReportActionID] = resolvedAction;
    }

    const parameters: AddCommentOrAttachmentParams = {
        reportID,
        reportActionID: resolvedReportActionID,
        commentReportActionID: file && reportCommentAction ? reportCommentAction.reportActionID : null,
        reportComment: reportCommentText,
        file,
        clientCreatedTime: file ? attachmentAction?.created : reportCommentAction?.created,
        idempotencyKey: Str.guid(),
    };

    if (reportIDDeeplinkedFromOldDot === reportID && isConciergeChat) {
        parameters.isOldDotConciergeChat = true;
    }

    // FullStory can't capture keyboard events, so emit a custom event to track every Concierge message, including Enter-key sends
    if (isConciergeChat) {
        // eslint-disable-next-line @typescript-eslint/naming-convention -- FullStory schema uses external snake_case keys.
        trackFullstoryEvent(CONST.FULLSTORY.EVENT.CONCIERGE_MESSAGE_SENT, {has_attachment: !!file});
    }

    if (file) {
        parameters.attachmentID = attachmentID;
    }

    if (file && additionalAttachments.length > 0) {
        for (const [index, additionalAttachment] of additionalAttachments.entries()) {
            parameters[`file_${index + 1}`] = additionalAttachment.file;
        }
        parameters.attachmentIDs = [attachmentID, ...additionalAttachments.map((additionalAttachment) => additionalAttachment.attachmentID)].join(',');
    }

    if (isInSidePanel && (isConciergeChat || isAdminRoom(reportForAction))) {
        const pageHTML = capturePageHTML();
        if (pageHTML) {
            parameters.pageHTML = pageHTML;
        }
    }

    // The side panel is web-only. On native the same context is threaded via the Concierge route's sourceReportID
    // param (see useSidePanelContext), so gate on the context being present rather than on isInSidePanel.
    if (isConciergeChat && sidePanelContext && commandName === WRITE_COMMANDS.ADD_COMMENT) {
        parameters.sidePanelContext = JSON.stringify(sidePanelContext);
    }

    // Reserve a reply identity for questions the user explicitly sends to Concierge. The
    // server reuses it for both draft events and the final action, excluding unsolicited replies.
    const isConciergeDMOrThread =
        isConciergeChat ||
        (!!conciergeReportID && (reportForAction.parentReportID === conciergeReportID || isConciergeDescendantSelector(reportForAction.parentReportID, conciergeReportID)(allReports)));
    const isConciergeConversation = isConciergeDMOrThread || isAdminRoom(reportForAction);
    if (isConciergeConversation && !pregeneratedResponseParams && resolvedReportActionID) {
        parameters.optimisticConciergeReportActionID = rand64();
        trackConciergeResponse({
            accountID: currentUserAccountID,
            reportID,
            questionReportActionID: resolvedReportActionID,
            responseReportActionID: parameters.optimisticConciergeReportActionID,
        });
    }

    // Add pregenerated params
    if (pregeneratedResponseParams) {
        parameters.optimisticConciergeReportActionID = pregeneratedResponseParams.optimisticConciergeReportActionID;
        parameters.optimisticConciergeCreated = pregeneratedResponseParams.optimisticConciergeCreated;
        parameters.pregeneratedResponse = pregeneratedResponseParams.pregeneratedResponse;
    }

    const optimisticData: Array<
        | OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.SNAPSHOT>
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: optimisticReport,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: optimisticReportActions,
        },
    ];

    // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
    const snapshotDataToStore: NullishDeep<SearchResultDataType> = {};
    snapshotDataToStore[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = optimisticReport;
    snapshotDataToStore[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = optimisticReportActions;

    // Reuse the same effective author the comment itself was stamped with, so the thread summary avatars can never disagree with the comment's avatar.
    optimisticData.push(...getOptimisticDataForAncestors(ancestors, currentTime, CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, lastAction?.delegateAccountID ?? currentUserAccountID));

    const successReportActions: OnyxCollection<NullishDeep<ReportAction>> = {};

    for (const [actionKey] of Object.entries(optimisticReportActions)) {
        successReportActions[actionKey] = {pendingAction: null, isOptimisticAction: null};
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: successReportActions,
        },
    ];

    let failureReport: Partial<Report> = {
        lastMessageText: '',
        lastVisibleActionCreated: '',
    };
    const {lastMessageText = ''} = ReportActionsUtils.getLastVisibleMessage(reportID, undefined, {}, lastVisibleAction, undefined, currentUserAccountID, reportIDToName);
    if (lastMessageText) {
        const lastVisibleActionCreated = lastVisibleAction?.created;
        failureReport = {
            lastMessageText,
            lastVisibleActionCreated,
            lastActorAccountID,
        };
    }

    const failureReportActions: Record<string, OptimisticAddCommentReportAction | ReportAction | null> = {};

    for (const [actionKey, action] of Object.entries(optimisticReportActions)) {
        failureReportActions[actionKey] = {
            ...action,
            errors: getMicroSecondOnyxErrorWithTranslationKey('report.genericAddCommentFailureMessage'),
        };
    }
    // In case of error bring back the follow up buttons to the cast comment
    if (lastActorAccountID === CONST.ACCOUNT_ID.CONCIERGE && lastActionReportActionID) {
        failureReportActions[lastActionReportActionID] = lastVisibleAction;
    }

    // In case of error, remove the optimistic Concierge response
    if (pregeneratedResponseParams) {
        failureReportActions[pregeneratedResponseParams.optimisticConciergeReportActionID] = null;
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: failureReport,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: failureReportActions,
        },
    ];

    // Update the timezone if it's been 5 minutes from the last time the user added a comment
    if (DateUtils.canUpdateTimezone() && currentUserAccountID) {
        const timezone = DateUtils.getCurrentTimezone(timezoneParam);
        parameters.timezone = JSON.stringify(timezone);
        optimisticData.push(PersonalDetailsUtils.buildPersonalDetailsUpdate({[currentUserAccountID]: {timezone}}));
        DateUtils.setTimezoneUpdated();
    }

    // Concierge answers each question in a thread off it, so build that thread here and hand its ID to the server.
    let conciergeThreadOnyxData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [];
    if (conciergeThreadReportID && resolvedReportActionID) {
        parameters.conciergeThreadReportID = conciergeThreadReportID;

        const optimisticThread = buildOptimisticChatReport({
            participantList: [currentUserAccountID, CONST.ACCOUNT_ID.CONCIERGE],
            parentReportActionID: resolvedReportActionID,
            parentReportID: reportID,
            optimisticReportID: conciergeThreadReportID,
            currentUserAccountID,
        });
        const optimisticThreadCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.REPORT.OWNER_EMAIL_FAKE, currentUserAccountID});
        parameters.conciergeThreadCreatedReportActionID = optimisticThreadCreatedAction.reportActionID;

        const optimisticThreadDetails = {
            childReportID: conciergeThreadReportID,
            childType: CONST.REPORT.TYPE.CHAT,

            // Concierge starts thinking in the thread right away, so count that as its first reply.
            childVisibleActionCount: 1,
            childCommenterCount: 1,
            childOldestFourAccountIDs: String(CONST.ACCOUNT_ID.CONCIERGE),
            childLastVisibleActionCreated: currentTime,
        };

        const optimisticParentReportAction = {...optimisticReportActions[resolvedReportActionID], ...optimisticThreadDetails};

        conciergeThreadOnyxData = [
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${conciergeThreadReportID}`,
                value: {...optimisticThread, pendingFields: {createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeThreadReportID}`,
                value: {[optimisticThreadCreatedAction.reportActionID]: optimisticThreadCreatedAction},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${conciergeThreadReportID}`,
                value: {isOptimisticReport: true},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[resolvedReportActionID]: optimisticParentReportAction},
            },
        ];
        optimisticData.push(...conciergeThreadOnyxData);
        snapshotDataToStore[`${ONYXKEYS.COLLECTION.REPORT}${conciergeThreadReportID}`] = optimisticThread;
        snapshotDataToStore[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] = {...optimisticReportActions, [resolvedReportActionID]: optimisticParentReportAction};
        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${conciergeThreadReportID}`,
                value: {pendingFields: {createChat: null}, errorFields: {createChatThread: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeThreadReportID}`,
                value: {[optimisticThreadCreatedAction.reportActionID]: {pendingAction: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${conciergeThreadReportID}`,
                value: {isOptimisticReport: false},
            },
        );
        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${conciergeThreadReportID}`,
                value: {
                    pendingFields: {createChat: null},
                    errorFields: {createChatThread: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')},
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${conciergeThreadReportID}`,
                value: {[optimisticThreadCreatedAction.reportActionID]: {pendingAction: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {
                    [resolvedReportActionID]: {
                        childReportID: null,
                        childType: '',
                        childVisibleActionCount: 0,
                        childCommenterCount: 0,
                        childOldestFourAccountIDs: '',
                        childLastVisibleActionCreated: '',
                    },
                },
            },
        );
    }

    const optimisticSnapshotUpdate = buildOptimisticSnapshotData(CONST.SEARCH.DATA_TYPES.CHAT, snapshotDataToStore);
    if (optimisticSnapshotUpdate) {
        optimisticData.push(optimisticSnapshotUpdate);
    }

    // Pregenerated replies already show their own answer, so only questions waiting on Concierge track a turn here.
    const conciergeProcessingReportID = isConciergeDMOrThread && !pregeneratedResponseParams ? (conciergeThreadReportID ?? reportID) : undefined;
    if (conciergeProcessingReportID && resolvedReportActionID && parameters.optimisticConciergeReportActionID) {
        AgentZeroOptimisticStore.addTurn(conciergeProcessingReportID, CONST.ACCOUNT_ID.CONCIERGE, conciergeThreadReportID ? null : (lastVisibleAction?.reportActionID ?? null), {
            questionReportActionID: resolvedReportActionID,
            responseReportActionID: parameters.optimisticConciergeReportActionID,
        });
    }

    API.write(commandName, parameters, {
        optimisticData,
        successData,
        failureData,
        conciergeProcessingReportID,
    });
    startSendMessagePhase(reportActionID, CONST.TELEMETRY.SPAN_SEND_MESSAGE_PHASE.PROPAGATE);

    if (conciergeThreadReportID && resolvedReportActionID) {
        Onyx.update(conciergeThreadOnyxData).then(() => {
            if (openInSidePanel) {
                openInSidePanel(conciergeThreadReportID);
                return;
            }
            Navigation.navigate(getReportRouteForCurrentContext({reportID: conciergeThreadReportID}));
        });
    }
    notifyNewAction(resolvedNotifyReportID, lastAction, lastAction?.actorAccountID === currentUserAccountID);
}

/** Add an attachment with an optional comment to a report */
function addAttachmentWithComment({
    report,
    notifyReportID,
    ancestors,
    attachments,
    currentUserAccountID,
    text = '',
    timezone = CONST.DEFAULT_TIME_ZONE,
    shouldPlaySound = false,
    isInSidePanel = false,
    delegateAccountID,
    sidePanelContext,
    conciergeReportID,
    conciergeThreadReportID,
    openInSidePanel,
    reportIDToName,
}: AddAttachmentWithCommentParams) {
    if (!report?.reportID) {
        return;
    }

    const handlePlaySound = () => {
        if (!shouldPlaySound) {
            return;
        }
        playSound(SOUNDS.DONE);
    };

    if (!Array.isArray(attachments) || conciergeThreadReportID) {
        const [file, ...additionalFiles] = Array.isArray(attachments) ? attachments : [attachments];
        addActions({
            report,
            notifyReportID,
            ancestors,
            timezoneParam: timezone,
            currentUserAccountID,
            text,
            file,
            additionalFiles,
            isInSidePanel,
            delegateAccountID,
            sidePanelContext,
            conciergeReportID,
            conciergeThreadReportID,
            openInSidePanel,
            reportIDToName,
        });
        handlePlaySound();
        return;
    }

    // Multiple attachments - first: combine text + first attachment as a single action
    addActions({
        report,
        notifyReportID,
        ancestors,
        timezoneParam: timezone,
        currentUserAccountID,
        text,
        file: attachments?.at(0),
        isInSidePanel,
        delegateAccountID,
        conciergeReportID,
        reportIDToName,
    });

    // Remaining: attachment-only actions (no text duplication)
    for (let i = 1; i < attachments?.length; i += 1) {
        addActions({
            report,
            notifyReportID,
            ancestors,
            timezoneParam: timezone,
            currentUserAccountID,
            text: '',
            file: attachments?.at(i),
            isInSidePanel,
            delegateAccountID,
            sidePanelContext,
            conciergeReportID,
            reportIDToName,
        });
    }

    // Play sound once
    handlePlaySound();
}

/** Add a single comment to a report */
function addComment({
    report,
    notifyReportID,
    ancestors,
    text,
    timezoneParam,
    currentUserAccountID,
    shouldPlaySound,
    isInSidePanel,
    sidePanelContext,
    pregeneratedResponseParams,
    reportActionID,
    delegateAccountID,
    conciergeReportID,
    conciergeThreadReportID,
    openInSidePanel,
    reportIDToName,
}: AddCommentParams) {
    if (shouldPlaySound) {
        playSound(SOUNDS.DONE);
    }
    addActions({
        report,
        notifyReportID,
        ancestors,
        timezoneParam,
        currentUserAccountID,
        text,
        isInSidePanel,
        pregeneratedResponseParams,
        reportActionID,
        delegateAccountID,
        sidePanelContext,
        conciergeReportID,
        conciergeThreadReportID,
        openInSidePanel,
        reportIDToName,
    });
}

function updateChatName(reportID: string, oldReportName: string | undefined, reportName: string, type: typeof CONST.REPORT.CHAT_TYPE.GROUP | typeof CONST.REPORT.CHAT_TYPE.TRIP_ROOM) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName,
                pendingFields: {
                    reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    reportName: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    reportName: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName: oldReportName ?? null,
                pendingFields: {
                    reportName: null,
                },
            },
        },
    ];

    const command = type === CONST.REPORT.CHAT_TYPE.GROUP ? WRITE_COMMANDS.UPDATE_GROUP_CHAT_NAME : WRITE_COMMANDS.UPDATE_TRIP_ROOM_NAME;
    const parameters: UpdateChatNameParams = {reportName, reportID};

    API.write(command, parameters, {optimisticData, successData, failureData});
}

/**
 * Helper function to build optimistic, success, and failure Onyx updates
 * when updating or removing a report's avatar.
 *
 * @param reportID - The report ID of the policy room.
 * @param oldAvatarUrl - The existing avatar URL before the update.
 * @param [file] - (Optional) The selected image file to update the avatar with.
 * If not provided, the existing avatar will be removed.
 */
function buildUpdateReportAvatarOnyxData(reportID: string, oldAvatarUrl: string | undefined, file?: File | CustomRNImageManipulatorResult) {
    // If we have no file that means we are removing the avatar.
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                avatarUrl: file ? (file?.uri ?? '') : null,
                pendingFields: {
                    avatar: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    avatar: null,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                avatarUrl: oldAvatarUrl ?? null,
                pendingFields: {
                    avatar: null,
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    avatar: null,
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

/**
 * Updates the avatar for a group chat.
 */
function updateGroupChatAvatar(reportID: string, oldAvatarUrl: string | undefined, file?: File | CustomRNImageManipulatorResult) {
    const {optimisticData, successData, failureData} = buildUpdateReportAvatarOnyxData(reportID, oldAvatarUrl, file);
    const parameters: UpdateGroupChatAvatarParams = {file, reportID};
    API.write(WRITE_COMMANDS.UPDATE_GROUP_CHAT_AVATAR, parameters, {optimisticData, failureData, successData});
}

/**
 * Updates the avatar for a policy room.
 */
function updatePolicyRoomAvatar(reportID: string, currentUserAccountID: number, oldAvatarUrl: string | undefined, file?: File | CustomRNImageManipulatorResult) {
    const avatarURL = file?.uri ?? '';
    const {optimisticData, successData, failureData} = buildUpdateReportAvatarOnyxData(reportID, oldAvatarUrl, file);

    const optimisticAction = buildOptimisticRoomAvatarUpdatedReportAction(avatarURL);
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[optimisticAction.reportActionID]: optimisticAction},
    });

    // Update the report with last action details
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {
            lastActorAccountID: currentUserAccountID,
            lastVisibleActionCreated: optimisticAction.created,
            lastMessageText: ReportActionsUtils.getReportActionMessage(optimisticAction)?.text,
        },
    });

    // Add success data to clear pending action
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {
            [optimisticAction.reportActionID]: {pendingAction: null},
        },
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {
            [optimisticAction.reportActionID]: {
                pendingAction: null,
            },
        },
    });

    const parameters: UpdateRoomAvatarParams = {reportID, file, reportActionID: optimisticAction.reportActionID};
    API.write(WRITE_COMMANDS.UPDATE_ROOM_AVATAR, parameters, {optimisticData, failureData, successData});
}

/**
 * Clear error and pending fields for the report avatar
 */
function clearAvatarErrors(reportID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        errorFields: {
            avatar: null,
        },
    });
}

/** The report keys the onboarding tasks write in both the optimistic and the success data */
type GuidedSetupReportOnyxKey = typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS;

type GuidedSetupOptimisticOnyxUpdate = OnyxUpdate<GuidedSetupReportOnyxKey | typeof ONYXKEYS.NVP_INTRO_SELECTED | typeof ONYXKEYS.NVP_ONBOARDING | typeof ONYXKEYS.COLLECTION.POLICY>;

type GuidedSetupSuccessOnyxUpdate =
    | OnyxUpdate<GuidedSetupReportOnyxKey | typeof ONYXKEYS.COLLECTION.POLICY | typeof ONYXKEYS.NVP_ONBOARDING | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY>
    | PersonalDetailsUtils.PersonalDetailsOnyxUpdate;

type GuidedSetupFailureOnyxUpdate =
    | OnyxUpdate<
          | typeof ONYXKEYS.COLLECTION.REPORT
          | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
          | typeof ONYXKEYS.NVP_INTRO_SELECTED
          | typeof ONYXKEYS.NVP_ONBOARDING
          | typeof ONYXKEYS.COLLECTION.POLICY
      >
    | PersonalDetailsUtils.PersonalDetailsOnyxUpdate;

type GuidedSetupDataForOpenReport = {
    optimisticData: GuidedSetupOptimisticOnyxUpdate[];
    successData: GuidedSetupSuccessOnyxUpdate[];
    failureData: GuidedSetupFailureOnyxUpdate[];
    guidedSetupData: string;
};

function buildParticipantInfoFromAccountIDs(accountIDs: number[], personalDetails: OnyxEntry<PersonalDetailsList>): ParticipantInfo[] {
    return accountIDs.flatMap((accountID) => {
        const login = personalDetails?.[accountID]?.login;
        return login ? [{login, accountIDForOptimisticData: accountID}] : [];
    });
}

function isOpenReportWithGuidedSetupData(request: AnyRequest): boolean {
    return request.command === WRITE_COMMANDS.OPEN_REPORT && !!request.data?.guidedSetupData;
}

/** Returns a copy of the tasks with the task of the given type marked as already completed */
function markTaskAsAutoCompleted(tasks: OnboardingMessage['tasks'], taskType: OnboardingMessage['tasks'][number]['type']): OnboardingMessage['tasks'] {
    return tasks.map((task) => (task.type === taskType ? {...task, autoCompleted: true} : task));
}

/**
 * Prepares guided setup data for an OpenReport request when onboarding is not yet completed.
 * Returns the onyx data arrays and guidedSetupData string to include in the API parameters,
 * or undefined if no guided setup is needed.
 */
function getGuidedSetupDataForOpenReport(
    introSelected: OnyxEntry<IntroSelected>,
    // TODO: undefined will be removed once all openReport callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID: number | undefined,
    conciergeChat: OnyxEntry<Report>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
    shouldAutoCompleteReviewWorkspaceSettingsTask?: boolean,
): GuidedSetupDataForOpenReport | undefined {
    const isInviteOnboardingComplete = introSelected?.isInviteOnboardingComplete ?? false;
    const isOnboardingCompleted = hasCompletedGuidedSetupFlow ?? false;
    const isPendingInviteOnboarding = isSupportedPendingInviteOnboarding(introSelected);

    // Some cases we can have two open report requests with guide setup data because isInviteOnboardingComplete is not updated completely.
    // Then we need to check the list request and prevent the guided setup data from being duplicated.
    const allPersistedRequests = getAll();
    const hasOpenReportWithGuidedSetupData = allPersistedRequests.some(isOpenReportWithGuidedSetupData);

    // Prepare guided setup data only when nvp_introSelected is set and regular onboarding is pending or a supported invite onboarding flow still needs to run.
    // OldDot users will never have nvp_introSelected set, so they will not see guided setup messages.
    if (!introSelected || isInviteOnboardingComplete || hasOpenReportWithGuidedSetupData || (isOnboardingCompleted && !isPendingInviteOnboarding)) {
        return undefined;
    }

    const {choice, inviteType} = introSelected;
    const isInviteIOUorInvoice = inviteType === CONST.ONBOARDING_INVITE_TYPES.IOU || inviteType === CONST.ONBOARDING_INVITE_TYPES.INVOICE;
    if (!isSupportedInviteOnboardingChoice(choice) || isInviteIOUorInvoice) {
        return undefined;
    }

    const onboardingMessage = getOnboardingMessages().onboardingMessages[choice];
    if (choice === CONST.ONBOARDING_CHOICES.CHAT_SPLIT) {
        onboardingMessage.tasks = markTaskAsAutoCompleted(onboardingMessage.tasks, CONST.ONBOARDING_TASK_TYPE.START_CHAT);
    }

    // The user already reviewed their workspace settings before this guided setup ran, so create that task already completed.
    if (shouldAutoCompleteReviewWorkspaceSettingsTask) {
        onboardingMessage.tasks = markTaskAsAutoCompleted(onboardingMessage.tasks, CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS);
    }

    const onboardingData = prepareOnboardingOnyxData({
        introSelected,
        engagementChoice: choice,
        onboardingMessage,
        conciergeChat,
        companySize: getIntroSelectedCompanySize(introSelected),
        isSelfTourViewed,
        wasInvited: isPendingInviteOnboarding && isOnboardingCompleted,
        currentUserAccountID,
        delegateAccountID,
    });

    if (!onboardingData) {
        return undefined;
    }

    return {
        optimisticData: [
            ...onboardingData.optimisticData,
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_INTRO_SELECTED,
                value: {
                    isInviteOnboardingComplete: true,
                },
            },
        ],
        successData: onboardingData.successData,
        failureData: [
            ...onboardingData.failureData,
            // Lets a later OpenReport run the guided setup again when this one fails.
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.NVP_INTRO_SELECTED,
                value: {
                    isInviteOnboardingComplete: false,
                },
            },
        ] as GuidedSetupFailureOnyxUpdate[],
        guidedSetupData: JSON.stringify(onboardingData.guidedSetupData),
    };
}

function isGuidedSetupTask(item: unknown): item is GuidedSetupTask {
    return typeof item === 'object' && item !== null && 'type' in item && item.type === 'task';
}

/**
 * Completes the "Review your workspace settings" task inside an OpenReport that is already queued with guided setup data.
 * No other OpenReport gets that data while it waits, so the queued one is what creates the task.
 */
function completeReviewWorkspaceSettingsTaskInQueuedGuidedSetup() {
    const persistedRequests = getAll();
    const requestIndex = persistedRequests.findIndex(isOpenReportWithGuidedSetupData);
    if (requestIndex === -1) {
        return;
    }

    const request = persistedRequests.at(requestIndex);
    const queuedGuidedSetupData = request?.data?.guidedSetupData;
    if (!request || typeof queuedGuidedSetupData !== 'string') {
        return;
    }

    // This runs inside a settings save, so unreadable queued data must not stop the save
    let guidedSetupData: unknown;
    try {
        guidedSetupData = JSON.parse(queuedGuidedSetupData);
    } catch (error) {
        Log.warn('[Report] Could not read the queued guided setup data', {error});
        return;
    }
    if (!Array.isArray(guidedSetupData)) {
        return;
    }

    const tasks = guidedSetupData.filter(isGuidedSetupTask);
    const reviewWorkspaceSettingsTask = tasks.find((task) => task.task === CONST.ONBOARDING_TASK_TYPE.REVIEW_WORKSPACE_SETTINGS);
    if (!reviewWorkspaceSettingsTask || reviewWorkspaceSettingsTask.completedTaskReportActionID) {
        return;
    }

    const {taskReportID, parentReportID, parentReportActionID} = reviewWorkspaceSettingsTask;
    const hasOtherOpenTask = tasks.some((task) => task !== reviewWorkspaceSettingsTask && !task.completedTaskReportActionID);
    const {optimisticData, successData, failureData, parameters} = buildTaskData(
        {reportID: taskReportID, parentReportID, parentReportActionID},
        taskReportID,
        // The queued guided setup already marked Concierge as having open tasks, this one included
        true,
        hasOtherOpenTask,
        undefined,
        undefined,
        // The guided setup posts its tasks as Concierge, so the backend attributes this completion to Concierge too.
        CONST.ACCOUNT_ID.CONCIERGE,
    );
    const updatedGuidedSetupData = guidedSetupData.map((item: unknown) =>
        item === reviewWorkspaceSettingsTask ? {...reviewWorkspaceSettingsTask, completedTaskReportActionID: parameters.completedTaskReportActionID} : item,
    );
    // The queued request's own failure data already removes the task, so only its preview in Concierge needs undoing
    const taskPreviewFailureData = failureData.filter((update) => update.key === `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`);

    Onyx.update(optimisticData);
    updatePersistedRequest(requestIndex, {
        ...request,
        data: {...request.data, guidedSetupData: JSON.stringify(updatedGuidedSetupData)},
        successData: [...(request.successData ?? []), ...successData],
        failureData: [...(request.failureData ?? []), ...taskPreviewFailureData],
    });
}

/**
 * Gets the latest page of report actions and updates the last read message
 * If a chat with the passed reportID is not found, we will create a chat based on the passed participantList
 */
function openReport(params: OpenReportActionParams) {
    const {
        reportID,
        introSelected,
        reportActionID,
        participants = [],
        newReportObject,
        parentReportActionID,
        isFromDeepLink = false,
        personalDetails,
        isNewThread = false,
        transaction,
        transactionViolations,
        parentReportID,
        isOtherMemberLegacyExpense = false,
        snapshotHash,
        shouldAddPendingFields = true,
        optimisticSelfDMReport,
        parentReportAction,
        currentUserLogin,
        currentUserAccountID,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        hasReportActions,
        // Defaults to true so only the report screen, the one caller that passes it, can clear a manual unread marker.
        hasOnceLoadedReportActions = true,
        shouldMarkAsRead = true,
        shouldKeepManualUnreadMarker = false,
        conciergeChat,
        fullPolicySnapshot,
        delegateAccountID,
        shouldAutoCompleteReviewWorkspaceSettingsTask,
        openReportResultID: requestedResultID,
    } = params;
    if (!reportID) {
        return;
    }

    const participantLoginList = participants.map((p) => p.login).filter((login) => !!login);
    const participantAccountIDList = participants.map((p) => p.accountID).filter((id): id is number => id !== undefined);
    const existingReportName = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.reportName;
    const isCreatingNewReport = !isEmptyObject(newReportObject);
    let shouldClearManualUnreadMarker = false;
    if (!shouldKeepManualUnreadMarker) {
        // True only on a genuine return trip: `flagReportNavigatedAway` sets it on blur/unmount, so it is false on the
        // first open, on the repeated openReport calls of a single visit, and after a refresh (the set is RAM-only).
        const didNavigateBackToReport = reportsNavigatedAwayFrom.has(reportID);
        reportsNavigatedAwayFrom.delete(reportID);

        // A refresh resets the report screen's RAM-only `hasOnceLoadedReportActions`, which is how we detect one here.
        // A genuine first open has no marker to clear, so this only affects a marker persisted from before the refresh.
        const isFirstLoadAfterRefresh = !hasOnceLoadedReportActions;
        shouldClearManualUnreadMarker = didNavigateBackToReport || isFirstLoadAfterRefresh;
    }
    const optimisticReport: Partial<Pick<Report, 'reportName' | 'manuallyMarkedUnreadReportActionID'>> = hasReportActions || !existingReportName ? {} : {reportName: existingReportName};

    // A manual mark-as-unread keeps its marker anchored while the user stays in the report, and is cleared only on
    // a return trip or a refresh. This is a client-side decision, so it goes in optimisticData to apply immediately
    // and offline. It is deliberately not restored in failureData — that would resurrect a marker already moved past.
    if (shouldClearManualUnreadMarker) {
        optimisticReport.manuallyMarkedUnreadReportActionID = null;
    }

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.TRANSACTION
              | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.NVP_INTRO_SELECTED
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
              | typeof ONYXKEYS.COLLECTION.SNAPSHOT
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingInitialReportActions: true,
                isLoadingOlderReportActions: false,
                hasLoadingOlderReportActionsError: false,
                isLoadingNewerReportActions: false,
                hasLoadingNewerReportActionsError: false,
            },
        },
    ];

    // We need a report update for both:
    // 1) existing reports with a known name, and
    // 2) new reports, because the new-report flow mutates optimisticData.at(0) into a SET on REPORT_<id>.
    if (isCreatingNewReport || Object.keys(optimisticReport).length > 0) {
        optimisticData.unshift({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: optimisticReport,
        });
    }

    const successData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                errorFields: {
                    notFound: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                hasOnceLoadedReportActions: true,
                isLoadingInitialReportActions: false,
            },
        },
    ];

    const failureData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.NVP_INTRO_SELECTED
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
              | typeof ONYXKEYS.COLLECTION.SNAPSHOT
              | typeof ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingInitialReportActions: false,
            },
        },
    ];

    // A request for the newest page replaces a queued one, so it also has to record the results that the queued one's callers wait for. They can be in another tab.
    const replacedRequest = reportActionID
        ? undefined
        : getAll().find((request) => request.command === WRITE_COMMANDS.OPEN_REPORT && request.data?.reportID === reportID && !request.data?.reportActionID);
    const openReportResultIDs = replacedRequest ? getExpectedOpenReportResultIDs(replacedRequest) : [];
    if (requestedResultID) {
        openReportResultIDs.push(requestedResultID);
    } else if (reportActionID) {
        // Keyed by the request, so a later write for another OpenReport of the same report can't overwrite this one's result
        openReportResultIDs.push(rand64());
    }

    // Lets a tab that isn't the leader stop waiting for a message that never comes. On success it lands after the response's data is stored.
    let responseStoredData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT>> | undefined;
    if (openReportResultIDs.length > 0) {
        const created = Date.now();
        responseStoredData = [];
        for (const openReportResultID of openReportResultIDs) {
            const openReportResultKey = `${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${openReportResultID}` as const;
            responseStoredData.push({onyxMethod: Onyx.METHOD.SET, key: openReportResultKey, value: {id: openReportResultID, created}});
            failureData.push({onyxMethod: Onyx.METHOD.SET, key: openReportResultKey, value: {id: openReportResultID, created, hasFailed: true}});
        }
    }

    if (isNewThread) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {errorFields: {createChatThread: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')}},
        });
    }

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM>> = [];

    const parameters: OpenReportParams = {
        reportID,
        reportActionID,
        emailList: participantLoginList ? participantLoginList.join(',') : '',
        accountIDList: participantAccountIDList ? participantAccountIDList.join(',') : '',
        parentReportActionID,
        transactionID: transaction?.transactionID,
        includePartiallySetupBankAccounts: true,
        useLastUnreadReportAction: shouldMarkAsRead ? true : undefined,
        includeLockedBankAccounts: true,
        fullPolicySnapshotPolicyID: fullPolicySnapshot?.policyID,
        fullPolicySnapshotLastModified: fullPolicySnapshot?.lastModified,
    };

    if (optimisticSelfDMReport) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReport.reportID}`,
            value: optimisticSelfDMReport,
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${optimisticSelfDMReport.reportID}`,
            value: null,
        });
    }

    // Some old transactions don't have a transaction thread or money request preview because they were
    // created before we started requiring them. When users open the report, we build
    // the missing pieces here so the UI works. Backend also creates them via moneyRequestPreviewReportActionID.
    // We log at the end of this block to track how often this path gets hit.
    // https://github.com/Expensify/App/issues/80180 - remove once all old transactions are migrated
    if (transaction && !parentReportActionID) {
        const transactionParentReportID = parentReportID ?? transaction?.reportID;
        const iouReportActionID = rand64();

        // Get the parent report to determine the actual submitter/owner of the expense
        // Use optimisticSelfDMReport if provided (when selfDM exists but wasn't in allReports)
        const parentReport =
            transactionParentReportID === optimisticSelfDMReport?.reportID ? optimisticSelfDMReport : allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${transactionParentReportID}`];

        const submitterAccountID = isOtherMemberLegacyExpense ? CONST.DEFAULT_NUMBER_ID : (parentReport?.ownerAccountID ?? currentUserAccountID ?? CONST.DEFAULT_NUMBER_ID);
        const submitterPersonalDetails = submitterAccountID ? personalDetails?.[submitterAccountID] : undefined;
        const submitterEmail = isOtherMemberLegacyExpense ? '' : (submitterPersonalDetails?.login ?? currentUserLogin ?? '');

        const optimisticIOUAction = buildOptimisticIOUReportAction({
            // Another member's legacy expense is tracked in their self DM
            type: isSelfDM(parentReport) || isOtherMemberLegacyExpense ? CONST.IOU.REPORT_ACTION_TYPE.TRACK : CONST.IOU.REPORT_ACTION_TYPE.CREATE,
            amount: Math.abs(transaction.amount),
            currency: transaction.currency,
            comment: transaction.comment?.comment ?? '',
            participants: [],
            transactionID: transaction.transactionID,
            isOwnPolicyExpenseChat: false,
            reportActionID: iouReportActionID,
            iouReportID: transactionParentReportID,
            delegateAccountIDParam: delegateAccountID,
            getCurrencyDecimals: getCurrencyDecimalsForLegacyTransaction,
        });

        // Override actor fields to show the submitter instead of current user.
        // This is needed for legacy transactions where the approver opens the transaction but it should show the submitter
        optimisticIOUAction.actorAccountID = submitterAccountID;
        optimisticIOUAction.person = [
            {
                style: 'strong',
                text: submitterPersonalDetails?.displayName ?? submitterEmail,
                type: 'TEXT',
            },
        ];
        optimisticIOUAction.avatar = submitterPersonalDetails?.avatar;

        // We have a case where the transaction data is only available from the snapshot
        // So we need to add the transaction data to Onyx so it's available when opening the report
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: transaction,
        });

        // Add violations if they exist. This is needed when opening from search results where
        // violations are in the snapshot but not yet synced to the main collections, so we need
        // to add them to Onyx to ensure they show up in the transaction thread
        if (transactionViolations) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: transactionViolations,
            });
        }

        // Attach the optimistic IOU report action created for the transaction to the transaction thread
        // Set chatReportID to link back to the parent policy expense chat for proper avatar rendering
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                parentReportActionID: iouReportActionID,
                chatReportID: transactionParentReportID,
            },
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionParentReportID}`,
            value: {
                [iouReportActionID]: {
                    ...optimisticIOUAction,
                    childReportID: reportID,
                    isOptimisticAction: true,
                },
            },
        });

        if (isOtherMemberLegacyExpense) {
            const removePlaceholderAction: OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS> = {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionParentReportID}`,
                value: {[iouReportActionID]: null},
            };
            successData.push(removePlaceholderAction);
            failureData.push(removePlaceholderAction);

            // The Search row still has no IOU action, so the thread ID on the row is what lets the next tap reopen this thread
            if (snapshotHash) {
                const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
                optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {transactionThreadReportID: reportID};
                optimisticData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const,
                    value: {data: optimisticSnapshotData},
                });

                const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
                failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {...transaction, transactionThreadReportID: null};
                failureData.push({
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const,
                    value: {data: failureSnapshotData},
                });
            }
        }

        parameters.moneyRequestPreviewReportActionID = iouReportActionID;

        // Log how often the legacy transaction fallback path is taken
        Log.info('[Report] Legacy transaction fallback: creating money request preview', false, {
            transactionParentReportID,
            transactionID: transaction.transactionID,
            reportID,
        });
    }

    const guidedSetup = getGuidedSetupDataForOpenReport(
        introSelected,
        currentUserAccountID,
        conciergeChat,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        delegateAccountID,
        shouldAutoCompleteReviewWorkspaceSettingsTask,
    );
    if (guidedSetup) {
        optimisticData.push(...guidedSetup.optimisticData);
        successData.push(...guidedSetup.successData);
        failureData.push(...guidedSetup.failureData);
        parameters.guidedSetupData = guidedSetup.guidedSetupData;
    } else if (shouldAutoCompleteReviewWorkspaceSettingsTask) {
        // A guided setup already in the queue is the one that creates the task, so it has to create it completed
        completeReviewWorkspaceSettingsTaskInQueuedGuidedSetup();
    }

    if (isFromDeepLink) {
        parameters.shouldRetry = false;
    }

    // If we are creating a new report, we need to add the optimistic report data and a report action
    if (isCreatingNewReport) {
        const shouldKeepPersonalDetailsOnFailure = shouldAddPendingFields && !isNewThread && !transaction && !newReportObject.parentReportID;

        // Change the method to set for new reports because it doesn't exist yet, is faster,
        // and we need the data to be available when we navigate to the chat page
        const optimisticDataItem = optimisticData.at(0);
        if (optimisticDataItem) {
            optimisticDataItem.onyxMethod = Onyx.METHOD.SET;
            optimisticDataItem.value = {
                ...optimisticReport,
                reportName: CONST.REPORT.DEFAULT_REPORT_NAME,
                ...newReportObject,
                pendingFields: shouldAddPendingFields
                    ? {
                          createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                      }
                    : undefined,
            };
        }

        let emailCreatingAction: string = CONST.REPORT.OWNER_EMAIL_FAKE;
        if (newReportObject.ownerAccountID && newReportObject.ownerAccountID !== CONST.REPORT.OWNER_ACCOUNT_ID_FAKE) {
            emailCreatingAction = personalDetails?.[newReportObject.ownerAccountID]?.login ?? '';
        }
        const optimisticCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction});
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[optimisticCreatedAction.reportActionID]: {...optimisticCreatedAction, pendingAction: shouldAddPendingFields ? CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD : null}},
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
        );
        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
        );

        // Add optimistic personal details for new participants
        const optimisticPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
        const settledPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
        for (const {login, accountIDForOptimisticData: accountID} of participants) {
            if (!login || accountID === undefined) {
                continue;
            }

            const isOptimisticAccount = !personalDetails?.[accountID];

            if (!isOptimisticAccount) {
                continue;
            }

            optimisticPersonalDetails[accountID] = {
                login,
                accountID,
                displayName: login,
                isOptimisticPersonalDetail: true,
            };
            settledPersonalDetails[accountID] = null;
        }

        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                        reportName: null,
                    },
                    errorFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
        );

        optimisticData.push(PersonalDetailsUtils.buildPersonalDetailsUpdate(optimisticPersonalDetails));
        if (!shouldKeepPersonalDetailsOnFailure) {
            failureData.push(PersonalDetailsUtils.buildPersonalDetailsUpdate(settledPersonalDetails));
        }

        if (!isNewThread) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    errorFields: {
                        createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                    },
                },
            });
        }

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
        });

        // Add the createdReportActionID parameter to the API call
        parameters.createdReportActionID = optimisticCreatedAction.reportActionID;

        // If we are creating a thread, ensure the report action has childReportID property added
        if (newReportObject.parentReportID && parentReportActionID) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newReportObject.parentReportID}`,
                value: {[parentReportActionID]: {...parentReportAction, childReportID: reportID, childType: CONST.REPORT.TYPE.CHAT}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newReportObject.parentReportID}`,
                // Nothing from the server repairs another member's self DM, so drop the dead thread to let the next open retry
                value: {[parentReportActionID]: parentReportAction ? {childReportID: null, childType: ''} : {childType: ''}},
            });
        }
    }

    if (shouldMarkAsRead) {
        parameters.clientLastReadTime = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]?.lastReadTime ?? '';
    }

    const paginationConfig = {
        resourceID: reportID,
        cursorID: reportActionID,
    };

    if (isFromDeepLink) {
        finallyData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM,
            value: false,
        });

        API.paginate(CONST.API_REQUEST_TYPE.WRITE, WRITE_COMMANDS.OPEN_REPORT, parameters, {optimisticData, successData, failureData, finallyData, responseStoredData}, paginationConfig);
    } else {
        // eslint-disable-next-line rulesdir/no-multiple-api-calls
        API.paginate(CONST.API_REQUEST_TYPE.WRITE, WRITE_COMMANDS.OPEN_REPORT, parameters, {optimisticData, successData, failureData, finallyData, responseStoredData}, paginationConfig, {
            checkAndFixConflictingRequest: (persistedRequests) => resolveOpenReportDuplicationConflictAction(persistedRequests, parameters),
        });
    }
}

/**
 * Drops stale mid-chat pagination rows after the list shows the live tail and scroll completed.
 */
function pruneReportActionPagesToNewestWindow(reportID: string | undefined, sortedReportActions: ReportAction[], pages: Pages | undefined) {
    if (!reportID || !pages?.length || pages.length <= 1) {
        return;
    }

    const pruned = prunePagesToNewestWindow(sortedReportActions, pages, (action) => action.reportActionID);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${reportID}`, pruned);
}

/**
 * Create a group chat report. Simplified version specifically for group chats without unnecessary logic.
 *
 * @param reportID The ID of the group chat report to open
 * @param participantsPersonalDetails The personal details of the participants included in the group chat. Logins and accountIDs are derived from this, and entries flagged with `isOptimisticPersonalDetail` are the new participants we still need to create optimistic personal details for.
 * @param newReportObject The optimistic report object for the new group chat
 * @param currentUserLogin The login of the current user
 * @param introSelected The intro selected data for guided setup
 * @param avatar The avatar file to upload for the group chat (optional)
 */
type CreateGroupChatParams = {
    reportID: string;
    participantsPersonalDetails: OnyxEntry<PersonalDetailsList>;
    newReportObject: OptimisticChatReport;
    currentUserLogin: string;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean;
    hasCompletedGuidedSetupFlow: boolean;
    conciergeChat: OnyxEntry<Report>;
    currentUserAccountID: number;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;
    avatar?: File | CustomRNImageManipulatorResult;
};

function createGroupChat({
    reportID,
    participantsPersonalDetails,
    newReportObject,
    currentUserLogin,
    introSelected,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    conciergeChat,
    currentUserAccountID,
    delegateAccountID,
    avatar,
}: CreateGroupChatParams) {
    const participantLoginList = Object.values(participantsPersonalDetails ?? {})
        .map((participant) => participant?.login)
        .filter((login): login is string => !!login);

    const optimisticReport = {
        reportName: CONST.REPORT.DEFAULT_REPORT_NAME,
    };

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.NVP_INTRO_SELECTED
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                ...optimisticReport,
                ...newReportObject,
                pendingFields: {
                    createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                isOptimisticReport: true,
            },
        },
    ];

    const successData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
              | typeof ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    createChat: null,
                    reportName: null,
                },
                errorFields: {
                    createChat: null,
                    notFound: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                hasOnceLoadedReportActions: true,
                isLoadingInitialReportActions: false,
            },
        },
    ];

    const failureData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.NVP_INTRO_SELECTED
              | typeof ONYXKEYS.NVP_ONBOARDING
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingInitialReportActions: false,
            },
        },
    ];

    // Create optimistic created action
    const optimisticCreatedAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.REPORT.OWNER_EMAIL_FAKE});
    optimisticData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[optimisticCreatedAction.reportActionID]: {...optimisticCreatedAction, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD}},
    });

    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
    });

    // Add optimistic personal details for new participants
    const optimisticPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
    const settledPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
    for (const participant of Object.values(participantsPersonalDetails ?? {})) {
        const login = participant?.login;
        if (!login) {
            continue;
        }

        const accountID = participant.accountID;
        const isOptimisticAccount = isOptimisticPersonalDetail(accountID);

        if (!isOptimisticAccount) {
            continue;
        }

        optimisticPersonalDetails[accountID] = {
            login,
            accountID,
            displayName: login,
            isOptimisticPersonalDetail: true,
        };
        settledPersonalDetails[accountID] = null;
    }

    optimisticData.push(PersonalDetailsUtils.buildPersonalDetailsUpdate(optimisticPersonalDetails));

    failureData.push(PersonalDetailsUtils.buildPersonalDetailsUpdate(settledPersonalDetails));
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {
            errorFields: {
                createChat: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[optimisticCreatedAction.reportActionID]: {pendingAction: null}},
    });

    // Build API parameters
    const parameters: OpenReportParams = {
        reportID,
        emailList: participantLoginList.join(','),
        accountIDList: '',
        chatType: CONST.REPORT.CHAT_TYPE.GROUP,
        groupChatAdminLogins: currentUserLogin,
        optimisticAccountIDList: Object.keys(newReportObject.participants ?? {}).join(','),
        reportName: newReportObject.reportName ?? '',
        createdReportActionID: optimisticCreatedAction.reportActionID,
        clientLastReadTime: '',
        includePartiallySetupBankAccounts: true,
    };

    // Include avatar if provided
    if (avatar) {
        parameters.file = avatar;
    }

    // Preserve guided setup data when creating group chats
    const guidedSetup = getGuidedSetupDataForOpenReport(introSelected, currentUserAccountID, conciergeChat, isSelfTourViewed, hasCompletedGuidedSetupFlow, delegateAccountID);
    if (guidedSetup) {
        optimisticData.push(...guidedSetup.optimisticData);
        successData.push(...guidedSetup.successData);
        failureData.push(...guidedSetup.failureData);
        parameters.guidedSetupData = guidedSetup.guidedSetupData;
    }

    const paginationConfig = {
        resourceID: reportID,
    };

    API.paginate(CONST.API_REQUEST_TYPE.WRITE, WRITE_COMMANDS.OPEN_REPORT, parameters, {optimisticData, successData, failureData}, paginationConfig, {
        checkAndFixConflictingRequest: (persistedRequests) => resolveOpenReportDuplicationConflictAction(persistedRequests, parameters),
    });
}

function prepareOnyxDataForCleanUpOptimisticParticipants(
    reportID: string,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    currentUserAccountID: number | undefined,
): {settledPersonalDetails: OnyxEntry<PersonalDetailsList>; redundantParticipants: Record<number, null>; missingLoginParticipants: number[]} | undefined {
    const existingReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!existingReport?.participants) {
        return undefined;
    }
    const settledPersonalDetails: OnyxEntry<PersonalDetailsList> = {};
    const redundantParticipants: Record<number, null> = {};
    const missingLoginParticipants: number[] = [];
    for (const accountID in existingReport.participants) {
        // Never clean up the current user's own personal details. Removing them here (even momentarily) drops the
        // current user's avatar down to the fallback avatar until the real details settle, which is what caused the
        // avatar to flicker between the user initials and the default avatar. See https://github.com/Expensify/App/issues/95427
        if (Number(accountID) === currentUserAccountID) {
            continue;
        }
        if (personalDetails?.[accountID]?.isOptimisticPersonalDetail) {
            settledPersonalDetails[accountID] = null;
            redundantParticipants[accountID] = null;
        } else if (personalDetails?.[accountID] && !Object.hasOwn(personalDetails[accountID], 'login')) {
            missingLoginParticipants.push(Number(accountID));
        }
    }
    return {settledPersonalDetails, redundantParticipants, missingLoginParticipants};
}

/**
 * This will return an optimistic report object for a given user we want to create a chat with without saving it, when the only thing we know about recipient is his accountID. *
 * @param accountID accountID of the user that the optimistic chat report is created with.
 */
function getOptimisticChatReport(accountID: number, currentUserAccountID: number): OptimisticChatReport {
    return buildOptimisticChatReport({
        participantList: [accountID, currentUserAccountID],
        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
        currentUserAccountID,
    });
}

type CreateTransactionThreadReportParams = {
    introSelected: OnyxEntry<IntroSelected>;
    currentUserLogin: string;
    currentUserAccountID: number;

    /** The IOU report that the transaction thread is being created from */
    iouReport?: OnyxEntry<Report>;

    /** The IOU report action that the transaction thread is being created from */
    iouReportAction?: OnyxEntry<ReportAction>;

    /** The transaction object for legacy transactions that don't have a transaction thread or money request preview yet */
    transaction?: Transaction;

    transactionViolations?: TransactionViolations;

    /** The personal details of the participants */
    personalDetails: OnyxEntry<PersonalDetailsList>;

    /** Whether the user has seen the self tour */
    // TODO: This will be required eventually. Refactor issue: https://github.com/Expensify/App/issues/66424
    isSelfTourViewed?: boolean;

    /** Whether the user has completed the guided setup flow */
    hasCompletedGuidedSetupFlow: boolean | undefined;

    conciergeChat: OnyxEntry<Report>;

    /** The lastModified of the expense report policy's cached full policy snapshot, so the server can leave out the collections the client already has */
    fullPolicySnapshotLastModified?: number;
    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;

    /** The self DM holding the expense, used instead of the current user's when set */
    selfDMReportID?: string;

    /** Whether the expense belongs to the current user. Read from the IOU action's actor when not set, so pass it for a legacy expense that has no IOU action */
    isOwnedByCurrentUser?: boolean;

    /** The hash of the Search snapshot the expense row comes from */
    snapshotHash?: number;
};

function createTransactionThreadReport(params: CreateTransactionThreadReportParams): OptimisticChatReport | undefined {
    const {
        introSelected,
        currentUserLogin,
        currentUserAccountID,
        iouReport,
        iouReportAction,
        transaction,
        transactionViolations,
        personalDetails,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        conciergeChat,
        fullPolicySnapshotLastModified,
        delegateAccountID,
    } = params;

    const isTrackExpense = !iouReport && ReportActionsUtils.isTrackExpenseAction(iouReportAction);
    const isUnreportedTransaction = transaction?.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
    const shouldUseSelfDM = isTrackExpense || isUnreportedTransaction;
    const isOwnedByCurrentUser = params.isOwnedByCurrentUser ?? iouReportAction?.actorAccountID === currentUserAccountID;
    const isInUnknownSelfDM = shouldUseSelfDM && !isOwnedByCurrentUser && !params.selfDMReportID;

    // Without an IOU action, the fallback ownership is always false, so only a caller that said the expense isn't the user's gets here
    const isOtherMemberLegacyExpense = isInUnknownSelfDM && params.isOwnedByCurrentUser === false && !!transaction && !iouReportAction?.reportActionID;
    if (isInUnknownSelfDM && !isOtherMemberLegacyExpense) {
        Log.warn('Cannot build transaction thread in the current user self DM for an expense owned by another user', {
            transactionID: transaction?.transactionID,
            reportActionID: iouReportAction?.reportActionID,
        });
        return;
    }

    const selfDMReportID = shouldUseSelfDM && !isOtherMemberLegacyExpense ? (params.selfDMReportID ?? findSelfDMReportID()) : undefined;

    // Another member's legacy expense has no IOU action to find their self DM, so it opens under a generated parent until the backend links it
    const placeholderParentReportID = isOtherMemberLegacyExpense ? generateReportID() : undefined;

    let optimisticSelfDMReport: Report | undefined;
    let parentReportAction: ReportAction | undefined;
    let reportToUse: OnyxEntry<Report> = placeholderParentReportID ? {reportID: placeholderParentReportID} : iouReport;
    if (selfDMReportID) {
        reportToUse = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`];

        // The viewer doesn't have another member's self DM loaded, and the thread only needs its ID as the parent
        if (!reportToUse && !isOwnedByCurrentUser) {
            reportToUse = {reportID: selfDMReportID};
            parentReportAction = iouReportAction ?? undefined;
        }

        // selfDMReportID may be set but the report is filtered out.
        // Create an optimistic report if needed to proceed with the transaction thread.
        if (!reportToUse) {
            optimisticSelfDMReport = buildOptimisticSelfDMReport(DateUtils.getDBTime(), selfDMReportID);
            reportToUse = optimisticSelfDMReport;
        }
    }

    if (!reportToUse?.reportID) {
        Log.warn('Cannot build transaction thread report without a valid report');
        return;
    }

    // Sync fresh report and parent IOU action data from the snapshot into the main Onyx collections.
    // When navigating from search, allReports may be stale and missing parentReportID/parentReportActionID,
    // causing getAllAncestorReportActionIDs() to fail when adding comments optimistically; reportActions may
    // be empty so the transaction thread cannot resolve its parent IOU action to render the expense view.
    if (iouReport?.reportID && reportToUse.reportID === iouReport.reportID) {
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${iouReport.reportID}`, iouReport);
        if (iouReportAction?.reportActionID) {
            Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${iouReport.reportID}`, {[iouReportAction.reportActionID]: iouReportAction});
        }
    }

    const optimisticTransactionThreadReportID = generateReportID();
    const optimisticTransactionThread = buildTransactionThread(iouReportAction, reportToUse, currentUserAccountID, undefined, optimisticTransactionThreadReportID);
    const shouldAddPendingFields = transaction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || iouReportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
    const participantAccountIDsForDetails = [currentUserAccountID];
    if (iouReportAction?.actorAccountID && iouReportAction.actorAccountID !== currentUserAccountID) {
        participantAccountIDsForDetails.push(iouReportAction.actorAccountID);
    }
    const participants = buildParticipantInfoFromAccountIDs(participantAccountIDsForDetails, personalDetails);
    openReport({
        reportID: optimisticTransactionThreadReportID,
        introSelected,
        conciergeChat,
        participants,
        personalDetails,
        newReportObject: optimisticTransactionThread,
        parentReportActionID: iouReportAction?.reportActionID,
        transaction,
        transactionViolations,
        parentReportID: selfDMReportID ?? placeholderParentReportID,
        isOtherMemberLegacyExpense,
        snapshotHash: params.snapshotHash,
        shouldAddPendingFields,
        optimisticSelfDMReport,
        parentReportAction,
        currentUserLogin,
        currentUserAccountID,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        hasReportActions: false,
        fullPolicySnapshot:
            !selfDMReportID && reportToUse.policyID && fullPolicySnapshotLastModified ? {policyID: reportToUse.policyID, lastModified: fullPolicySnapshotLastModified} : undefined,
        delegateAccountID,
    });
    return optimisticTransactionThread;
}

/**
 * Navigates to a report, handling modal dismissal and delayed navigation for composer focus.
 *
 * @param reportID The ID of the report to navigate to
 * @param options.shouldDismissModal Whether to dismiss the modal before navigating (defaults to true)
 * @param options.afterTransition Callback to run after the navigate transition completes
 * @param options.sourceReportID The report the user was viewing before this navigation, threaded onto the route (see navigateToConciergeChat)
 * @param options.sourcePolicyID The workspace page the user was viewing before this navigation, threaded onto the route (see navigateToConciergeChat)
 */
function navigateToReport(reportID: string | undefined, options?: {shouldDismissModal?: boolean; afterTransition?: () => void; sourceReportID?: string; sourcePolicyID?: string}) {
    const shouldDismissModal = options?.shouldDismissModal ?? true;

    if (shouldDismissModal) {
        if (!reportID) {
            Navigation.dismissModal({afterTransition: options?.afterTransition});
            return;
        }
        Navigation.dismissModal();
    }

    if (!reportID) {
        return;
    }
    // In some cases when RHP modal gets hidden and then we navigate to report Composer focus breaks, wrapping navigation in setTimeout fixes this
    setTimeout(() => {
        Navigation.isNavigationReady().then(() => {
            const route = ROUTES.REPORT_WITH_ID.getRoute(reportID, undefined, undefined, undefined, undefined, undefined, options?.sourceReportID, options?.sourcePolicyID);
            if (options?.afterTransition) {
                Navigation.navigate(route, {afterTransition: options.afterTransition});
            } else {
                Navigation.navigate(route);
            }
        });
    }, 0);
}

type NavigateToAndOpenReportParams = {
    login: string;
    personalDetailsByLogin: PersonalDetailsByLogin;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    currentUserAccountID: number;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;
    conciergeChat: OnyxEntry<Report>;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;

    /** Whether the current session is a supportal session.*/
    isSupportalSession: boolean;
    shouldDismissModal?: boolean;
    shouldRevalidateExistingChat?: boolean;
    hasReportActions?: boolean;
    linkToOptions?: LinkToOptions;
    /** The report the user was viewing before this navigation, threaded onto the destination route (see navigateToConciergeChat) */
    sourceReportID?: string;

    /** The workspace page the user was viewing before this navigation, threaded onto the destination route (see navigateToConciergeChat) */
    sourcePolicyID?: string;
};

/**
 * This will find an existing chat, or create a new one if none exists, for the given user. It will then navigate to this chat.
 */
function navigateToAndOpenReport({
    login,
    personalDetailsByLogin,
    personalDetails,
    currentUserAccountID,
    introSelected,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    conciergeChat,
    delegateAccountID,
    isSupportalSession,
    shouldDismissModal = true,
    shouldRevalidateExistingChat = false,
    hasReportActions,
    linkToOptions,
    sourceReportID,
    sourcePolicyID,
}: NavigateToAndOpenReportParams) {
    const [accountID] = PersonalDetailsUtils.getAccountIDsByLogins([login], personalDetailsByLogin);
    const chat = getChatByParticipants([accountID, currentUserAccountID]);
    const createAndOpenNewOptimisticChat = (sourceCachedReportID?: string) => {
        // The server rejects chat creation during a support session, so block it here instead of letting the agent land on an
        // optimistic report that then fails with a generic error. This has to live inside the create closure (not before the
        // existing-vs-new branch below) because the shouldRevalidateExistingChat path re-enters it asynchronously for chats
        // that only turn out to be notFound later. Opening an existing chat stays allowed.
        if (isSupportalSession) {
            showSupportalPermissionDenied({command: WRITE_COMMANDS.OPEN_REPORT});
            return;
        }

        const fallbackChat = buildOptimisticChatReport({
            participantList: [accountID, currentUserAccountID],
            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
            currentUserAccountID,
        });
        if (sourceCachedReportID) {
            setStaleDMRecoveryTarget(sourceCachedReportID, fallbackChat.reportID);
        }

        // We pass newReportObject to force chat creation on the server.
        openReport({
            reportID: fallbackChat.reportID,
            introSelected,
            reportActionID: '',
            participants: [{login, accountIDForOptimisticData: accountID}],
            personalDetails,
            newReportObject: fallbackChat,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            hasReportActions: false,
            currentUserAccountID,
            conciergeChat,
            delegateAccountID,
        });

        navigateToReport(fallbackChat.reportID, {shouldDismissModal, sourceReportID, sourcePolicyID, ...linkToOptions});
    };

    if (isEmptyObject(chat) || isReportNotFound(chat)) {
        createAndOpenNewOptimisticChat(chat?.reportID);
        return;
    }

    // The create path above (createAndOpenNewOptimisticChat) enqueues an onboarding OpenReport carrying guidedSetupData
    // whenever guided setup is still pending. When the DM already exists we take an existing-chat path instead, which would
    // otherwise skip that OpenReport — breaking callers that rely on it being enqueued (e.g. the Concierge limit-increase
    // reply must be stamped after the onboarding welcome message + tasks). So when onboarding is pending, enqueue the same
    // onboarding OpenReport here too, so the create-path branch's assumption holds regardless of whether the DM already
    // exists. getGuidedSetupDataForOpenReport de-dupes, so this won't duplicate onboarding. See https://github.com/Expensify/App/issues/99396.
    const isOnboardingCompleted = hasCompletedGuidedSetupFlow ?? false;
    const isRegularOnboardingPending = !!introSelected && !introSelected.inviteType && isSupportedInviteOnboardingChoice(introSelected.choice) && !isOnboardingCompleted;
    const isOnboardingPending = isRegularOnboardingPending || isSupportedPendingInviteOnboarding(introSelected);

    if (!shouldRevalidateExistingChat) {
        if (isOnboardingPending) {
            openReport({
                reportID: chat.reportID,
                introSelected,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                personalDetails,
                hasReportActions,
                currentUserAccountID,
                conciergeChat,
                delegateAccountID,
            });
        }
        navigateToReport(chat.reportID, {shouldDismissModal, sourceReportID, sourcePolicyID, ...linkToOptions});
        return;
    }

    let hasAttemptedFallback = false;
    const reportConnection = Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.REPORT}${chat.reportID}`,
        callback: (updatedReport) => {
            const notFoundError = updatedReport?.errorFields?.notFound;
            if (notFoundError === null) {
                reportConnection.unsubscribe();
                return;
            }

            if (!notFoundError || hasAttemptedFallback) {
                return;
            }

            hasAttemptedFallback = true;
            reportConnection.unsubscribe();
            createAndOpenNewOptimisticChat(chat.reportID);
        },
    });

    // Re-open existing chats to re-validate server-side access and refresh stale local state. Pass hasCompletedGuidedSetupFlow
    // so a pending onboarding OpenReport is enqueued here too (see the create-path assumption note above).
    openReport({
        reportID: chat.reportID,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        personalDetails,
        hasReportActions,
        currentUserAccountID,
        conciergeChat,
        delegateAccountID,
    });
    navigateToReport(chat.reportID, {shouldDismissModal, sourceReportID, sourcePolicyID, ...linkToOptions});
}

type NavigateToAndCreateGroupChatParams = {
    participantsPersonalDetails: OnyxEntry<PersonalDetailsList>;
    reportName: string;
    currentUserLogin: string;
    optimisticReportID: string;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean;
    hasCompletedGuidedSetupFlow: boolean;
    conciergeChat: OnyxEntry<Report>;
    currentUserAccountID: number;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;

    /** Whether the current session is a supportal session.*/
    isSupportalSession: boolean;
    avatarUri?: string;
    avatarFile?: File | CustomRNImageManipulatorResult | undefined;
};

function navigateToAndCreateGroupChat(params: NavigateToAndCreateGroupChatParams) {
    const {
        participantsPersonalDetails,
        reportName,
        currentUserLogin,
        optimisticReportID,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        conciergeChat,
        currentUserAccountID,
        delegateAccountID,
        isSupportalSession,
        avatarUri,
        avatarFile,
    } = params;

    // Creating a group chat is always a create, so it is blocked outright during a support session.
    if (isSupportalSession) {
        showSupportalPermissionDenied({command: WRITE_COMMANDS.OPEN_REPORT});
        return;
    }

    const participantAccountIDs = Object.values(participantsPersonalDetails ?? {})
        .filter((participant): participant is PersonalDetails => !!participant?.login)
        .map((participant) => participant.accountID);

    // If we are creating a group chat then participantAccountIDs is expected to contain currentUserAccountID
    const newChat = buildOptimisticGroupChatReport(participantAccountIDs, reportName, avatarUri ?? '', currentUserAccountID, optimisticReportID, CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN);
    createGroupChat({
        reportID: newChat.reportID,
        participantsPersonalDetails,
        newReportObject: newChat,
        currentUserLogin,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        conciergeChat,
        currentUserAccountID,
        delegateAccountID,
        avatar: avatarFile,
    });

    navigateToReport(newChat.reportID, {afterTransition: clearGroupChat});
}

/**
 * This will find an existing chat, or create a new one if none exists, for the given accountID or set of accountIDs. It will then navigate to this chat.
 *
 * @param participantAccountIDs of user logins to start a chat report with.
 */
function navigateToAndOpenReportWithAccountIDs(
    participantAccountIDs: number[],
    currentUserAccountID: number,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    conciergeChat: OnyxEntry<Report>,
    shouldRevalidateExistingChat = false,
    hasReportActions?: boolean,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
) {
    const participants = participantAccountIDs.map((accountID): ParticipantInfo => {
        return {
            login: '',
            accountID,
        };
    });
    const chat = getChatByParticipants([...participantAccountIDs, currentUserAccountID]);
    const createAndOpenNewOptimisticChat = (sourceCachedReportID?: string) => {
        const fallbackChat = buildOptimisticChatReport({
            participantList: [...participantAccountIDs, currentUserAccountID],
            currentUserAccountID,
        });
        if (sourceCachedReportID) {
            setStaleDMRecoveryTarget(sourceCachedReportID, fallbackChat.reportID);
        }

        // We pass newReportObject to force chat creation on the server.
        openReport({
            reportID: fallbackChat.reportID,
            introSelected,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            hasReportActions: false,
            newReportObject: fallbackChat,
            parentReportActionID: '0',
            participants,
            personalDetails,
            currentUserAccountID,
            conciergeChat,
            delegateAccountID,
        });

        navigateToReport(fallbackChat.reportID, {shouldDismissModal: false});
    };

    if (!chat || isReportNotFound(chat)) {
        createAndOpenNewOptimisticChat(chat?.reportID);
        return;
    }

    if (!shouldRevalidateExistingChat) {
        navigateToReport(chat.reportID, {shouldDismissModal: false});
        return;
    }

    let hasAttemptedFallback = false;
    const reportConnection = Onyx.connectWithoutView({
        key: `${ONYXKEYS.COLLECTION.REPORT}${chat.reportID}`,
        callback: (updatedReport) => {
            const notFoundError = updatedReport?.errorFields?.notFound;
            if (notFoundError === null) {
                reportConnection.unsubscribe();
                return;
            }

            if (!notFoundError || hasAttemptedFallback) {
                return;
            }

            hasAttemptedFallback = true;
            reportConnection.unsubscribe();
            createAndOpenNewOptimisticChat(chat.reportID);
        },
    });

    // Re-open existing chats to re-validate server-side access and refresh stale local state.
    openReport({
        reportID: chat.reportID,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        personalDetails,
        hasReportActions,
        currentUserAccountID,
        conciergeChat,
        delegateAccountID,
    });
    navigateToReport(chat.reportID, {shouldDismissModal: false});
}

/**
 * This will navigate to an existing thread, or create a new one if necessary.
 * If the child report doesn't exist, creates an optimistic report and calls openReport().
 *
 * @param childReport The report we are trying to open
 * @param parentReportAction the parent comment of a thread
 * @param parentReport The parent report
 * @param currentUserAccountID the account ID of the current user, used for creating optimistic report if needed
 */
// eslint-disable-next-line @typescript-eslint/max-params
function navigateToAndOpenChildReport(
    childReport: OnyxEntry<Report>,
    parentReportAction: ReportAction,
    parentReport: OnyxEntry<Report>,
    currentUserAccountID: number,
    introSelected: OnyxEntry<IntroSelected>,
    // The personal details of the child report participants (the current user and the parent action's actor).
    participantsPersonalDetails: OnyxEntry<PersonalDetailsList>,
    isSelfTourViewed: boolean | undefined,
    conciergeChat: OnyxEntry<Report>,
    // The stored onboarding flag, so a new thread only carries guided setup data while the user hasn't finished it
    hasCompletedGuidedSetupFlow: boolean | undefined,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
    // Passed from the side panel, so the thread opens there instead of in the main pane.
    openInSidePanel?: (reportID: string) => void,
) {
    const report =
        childReport ??
        createChildReport(
            childReport,
            parentReportAction,
            parentReport,
            currentUserAccountID,
            introSelected,
            isSelfTourViewed,
            participantsPersonalDetails,
            conciergeChat,
            hasCompletedGuidedSetupFlow,
            delegateAccountID,
        );
    if (openInSidePanel) {
        openInSidePanel(report.reportID);
        return;
    }
    const backTo = Navigation.getActiveRoute();

    // A money-request/expense/invoice child report must open in the wide/super-wide RHP (SEARCH_MONEY_REQUEST_REPORT in
    // the Search context, EXPENSE_REPORT_RHP in the inbox), mirroring how report links are routed in Link.ts and
    // ParentNavigationSubtitle. Invoice reports render in that same wide RHP, and the invoice preview card already opens
    // them there, so they must pass this guard too.
    // Other child reports keep the standard SEARCH_REPORT / REPORT_WITH_ID navigation.
    // These reports open scrolled to the top. Opening from the "X Replies" link should instead land on the latest
    // message, so we append the shouldScrollToLatest flag for the money-request branches.
    const isMoneyRequestOrInvoice = isMoneyRequestReport(report) || isInvoiceReport(report);

    if (isSearchTopmostFullScreenRoute()) {
        if (isMoneyRequestOrInvoice) {
            Navigation.navigate(appendParam(ROUTES.SEARCH_MONEY_REQUEST_REPORT.getRoute({reportID: report.reportID, backTo}), REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'));
        } else {
            Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: report.reportID, backTo}));
        }
        return;
    }

    if (!isMoneyRequestOrInvoice) {
        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(report.reportID, undefined, undefined, backTo));
        return;
    }

    // Narrow layouts navigate to the full report view since the super-wide RHP is not available there and would
    // break the navigation logic. This mirrors the split the expense preview card already makes in
    // MoneyRequestReportPreview.
    const moneyRequestRoute = getIsNarrowLayout()
        ? ROUTES.REPORT_WITH_ID.getRoute(report.reportID, undefined, undefined, backTo)
        : ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: report.reportID, backTo});
    Navigation.navigate(appendParam(moneyRequestRoute, REPORT_LINK_ROUTE_PARAMS.SHOULD_SCROLL_TO_LATEST, 'true'));
}

/**
 * Creates a child report and returns it without checking for existing reports.
 * If childReportID is not provided, creates an optimistic report and calls openReport()
 * so the optimistic data is available when navigating to the thread.
 */
function createChildReport(
    childReport: OnyxEntry<Report>,
    parentReportAction: ReportAction,
    parentReport: OnyxEntry<Report>,
    currentUserAccountID: number,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    // The personal details of the child report participants (the current user and the parent action's actor).
    participantsPersonalDetails: OnyxEntry<PersonalDetailsList>,
    conciergeChat: OnyxEntry<Report>,
    // The stored onboarding flag, so a new thread only carries guided setup data while the user hasn't finished it
    hasCompletedGuidedSetupFlow: boolean | undefined,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
): Report {
    const participantAccountIDs = [...new Set([currentUserAccountID, Number(parentReportAction.actorAccountID)])];
    // Threads from DMs and selfDMs don't have a chatType. All other threads inherit the chatType from their parent
    const childReportChatType = parentReport && isSelfDM(parentReport) ? undefined : parentReport?.chatType;
    const newChat = buildOptimisticChatReport({
        participantList: participantAccountIDs,
        reportName: ReportActionsUtils.getReportActionText(parentReportAction),
        chatType: childReportChatType,
        policyID: parentReport?.policyID ?? CONST.POLICY.OWNER_EMAIL_FAKE,
        ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
        oldPolicyName: parentReport?.policyName ?? '',
        notificationPreference: getChildReportNotificationPreference(parentReportAction),
        parentReportActionID: parentReportAction.reportActionID,
        parentReportID: parentReport?.reportID,
        optimisticReportID: parentReportAction.childReportID,
        currentUserAccountID,
    });

    const childReportID = childReport?.reportID ?? parentReportAction.childReportID;
    if (!childReportID) {
        // When creating a new thread, the thread creator should never see the Join button.
        // Override their notification preference to ALWAYS regardless of who authored the parent message.
        if (newChat.participants?.[currentUserAccountID]) {
            newChat.participants[currentUserAccountID] = {
                ...newChat.participants[currentUserAccountID],
                notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
            };
        }

        const participants = buildParticipantInfoFromAccountIDs(participantAccountIDs, participantsPersonalDetails);

        openReport({
            reportID: newChat.reportID,
            introSelected,
            participants,
            personalDetails: participantsPersonalDetails,
            newReportObject: newChat,
            parentReportActionID: parentReportAction.reportActionID,
            isNewThread: true,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            hasReportActions: false,
            currentUserAccountID,
            conciergeChat,
            delegateAccountID,
        });
    } else {
        Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`, newChat);
    }

    return newChat;
}

/**
 * Creates an explanation thread for a report action with reasoning
 * Adds a "Please explain this to me." comment from the user
 */
type ExplainParams = {
    childReport: OnyxEntry<Report>;
    originalReport: OnyxEntry<Report>;
    reportAction: OnyxEntry<ReportAction>;
    translate: LocalizedTranslate;
    currentUserAccountID: number;
    introSelected: OnyxEntry<IntroSelected>;
    conciergeChat: OnyxEntry<Report>;
    isSelfTourViewed: boolean | undefined;
    /** The stored onboarding flag, so a new explanation thread only carries guided setup data while the user hasn't finished it */
    hasCompletedGuidedSetupFlow: boolean | undefined;
    delegateAccountID: number | undefined;
    /** The personal details of the explanation thread participants (the current user and the report action's actor). */
    participantsPersonalDetails: OnyxEntry<PersonalDetailsList>;
    timezone?: Timezone;

    /** False when the caller opens the thread itself, as the side panel does */
    shouldNavigateToThread?: boolean;
};

/** Opens the explanation thread for a report action and asks Concierge to explain it. Returns the thread's reportID. */
function explain({
    childReport,
    originalReport,
    reportAction,
    translate,
    currentUserAccountID,
    introSelected,
    conciergeChat,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    delegateAccountID,
    participantsPersonalDetails,
    timezone = CONST.DEFAULT_TIME_ZONE,
    shouldNavigateToThread = true,
}: ExplainParams): string | undefined {
    if (!originalReport?.reportID || !reportAction) {
        return;
    }

    // Check if explanation thread report already exists
    const report =
        childReport ??
        createChildReport(
            childReport,
            reportAction,
            originalReport,
            currentUserAccountID,
            introSelected,
            isSelfTourViewed,
            participantsPersonalDetails,
            conciergeChat,
            hasCompletedGuidedSetupFlow,
            delegateAccountID,
        );

    if (shouldNavigateToThread && isSearchTopmostFullScreenRoute()) {
        Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID: report.reportID, backTo: Navigation.getActiveRoute()}));
    } else if (shouldNavigateToThread) {
        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(report.reportID, undefined, undefined, Navigation.getActiveRoute()));
    }
    // The explanation thread is a direct child of the explained action, so that action is its only ancestor.
    // addComment needs it to bump the parent's reply count, which drives the Replies link.
    const ancestors: Ancestor[] = [{report: originalReport, reportAction, shouldDisplayNewMarker: false}];

    // Schedule adding the explanation comment on the next animation frame
    // so it runs immediately after navigation completes.
    requestAnimationFrame(() => {
        addComment({
            report,
            notifyReportID: report.reportID,
            ancestors,
            text: translate('reportActionContextMenu.explainMessage'),
            timezoneParam: timezone,
            currentUserAccountID,
            shouldPlaySound: true,
            delegateAccountID,
            // Passing conciergeReportID as undefined is intentional, the explanation posts to a thread, never the Concierge chat.
            conciergeReportID: undefined,
        });
    });

    return report.reportID;
}

/**
 * Gets the older actions that have not been read yet.
 * Normally happens when you scroll up on a chat, and the actions have not been read yet.
 */
function getOlderActions(reportID: string | undefined, reportActionID: string | undefined) {
    if (!reportID || !reportActionID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingOlderReportActions: true,
                hasLoadingOlderReportActionsError: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingOlderReportActions: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingOlderReportActions: false,
                hasLoadingOlderReportActionsError: true,
            },
        },
    ];

    const parameters: GetOlderActionsParams = {
        reportID,
        reportActionID,
    };

    API.paginate(
        CONST.API_REQUEST_TYPE.READ,
        READ_COMMANDS.GET_OLDER_ACTIONS,
        parameters,
        {optimisticData, successData, failureData},
        {
            resourceID: reportID,
            cursorID: reportActionID,
        },
    );
}

/**
 * Gets the newer actions that have not been read yet.
 * Normally happens when you are not located at the bottom of the list and scroll down on a chat.
 */
function getNewerActions(reportID: string | undefined, reportActionID: string | undefined) {
    if (!reportID || !reportActionID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingNewerReportActions: true,
                hasLoadingNewerReportActionsError: false,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingNewerReportActions: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingNewerReportActions: false,
                hasLoadingNewerReportActionsError: true,
            },
        },
    ];

    const parameters: GetNewerActionsParams = {
        reportID,
        reportActionID,
    };

    API.paginate(
        CONST.API_REQUEST_TYPE.READ,
        READ_COMMANDS.GET_NEWER_ACTIONS,
        parameters,
        {optimisticData, successData, failureData},
        {
            resourceID: reportID,
            cursorID: reportActionID,
        },
    );
}

/** Marks the new report actions as read
 * @param hasOnceLoadedReportActions Whether the report actions have been loaded at least once.
 * If false, the API call will be skipped to avoid 401 errors from reading reports not yet shared with the user.
 * @param shouldResetUnreadMarker Indicates whether the unread indicator should be reset.
 * Currently, the unread indicator needs to be reset only when users mark a report as read.
 * @param readTime When the user saw the report (defaults to now). A delayed read passes it so newer actions stay unread.
 */
function readNewestAction(reportID: string | undefined, isReportActionsLoaded: boolean, shouldResetUnreadMarker = false, readTime?: string) {
    if (!reportID) {
        return;
    }

    // Do not try to mark the report as read if the report has not been loaded and shared with the user.
    if (!isReportActionsLoaded) {
        return;
    }

    const lastReadTime = readTime ?? getDBTimeWithSkew();

    // Deliberately leaves `manuallyMarkedUnreadReportActionID` alone so an auto-read doesn't wipe a marker the
    // user created. `openReport` clears it on a return trip or a refresh.
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastReadTime,
            },
        },
    ];

    const parameters: ReadNewestActionParams = {
        reportID,
        lastReadTime,
    };

    API.writeWithNoDuplicatesConflictAction(
        WRITE_COMMANDS.READ_NEWEST_ACTION,
        parameters,
        {optimisticData},
        (request) => request.command === WRITE_COMMANDS.READ_NEWEST_ACTION && request.data?.reportID === parameters.reportID,
    );

    if (shouldResetUnreadMarker) {
        DeviceEventEmitter.emit(`readNewestAction_${reportID}`, lastReadTime);
    }
}

type MarkCommentAsUnreadParams = {
    reportID: string | undefined;

    /** The report to mark unread. Its last visible action sets the new read time, and its current read state is restored if the request fails */
    report: OnyxEntry<Report>;

    /** The report's one-transaction thread, if it has one, whose last visible action and read state count as the report's */
    oneTransactionThreadReport: OnyxEntry<Report>;

    reportActions: OnyxEntry<ReportActions>;
    reportAction: ReportAction;
    currentUserAccountID: number;
};

/**
 * Sets the last read time on a report
 */
function markCommentAsUnread({reportID, report, oneTransactionThreadReport: transactionThreadReport, reportActions, reportAction, currentUserAccountID}: MarkCommentAsUnreadParams) {
    if (!reportID) {
        Log.warn('7339cd6c-3263-4f89-98e5-730f0be15784 Invalid report passed to MarkCommentAsUnread. Not calling the API because it wil fail.');
        return;
    }

    // Find the latest report actions from other users
    const reportActionsFromOtherUsers = Object.values(reportActions ?? {}).filter(
        (current) =>
            !ReportActionsUtils.isDeletedAction(current) &&
            current.actorAccountID !== currentUserAccountID &&
            // Whisper action doesn't affect lastVisibleActionCreated, so skip whisper action except actionable mention whisper
            (!ReportActionsUtils.isWhisperAction(current) || current.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER),
    );
    const eligibleReportActions = reportAction?.created
        ? reportActionsFromOtherUsers
        : reportActionsFromOtherUsers.filter((action) => ReportActionsUtils.canReportActionTriggerUnreadMarker(action, currentUserAccountID));
    const unreadCandidates = eligibleReportActions.length > 0 ? eligibleReportActions : reportActionsFromOtherUsers;
    const latestReportActionFromOtherUsers = unreadCandidates.reduce((latest: ReportAction | null, current) => (!latest || current.created > latest.created ? current : latest), null);

    const transactionThreadReportID = transactionThreadReport?.reportID;

    const lastVisibleActionCreated = getReportLastVisibleActionCreated(report, transactionThreadReport);
    const otherUserActionTime = latestReportActionFromOtherUsers?.created;

    // Prefer the latest action from other users so the unread divider appears before their
    // message, but cap it at lastVisibleActionCreated so isUnread() stays true (IOU reports
    // can have action timestamps exceeding lastVisibleActionCreated).
    let actionCreationTime: string;
    if (reportAction?.created) {
        actionCreationTime = reportAction.created;
    } else if (otherUserActionTime && lastVisibleActionCreated && otherUserActionTime <= lastVisibleActionCreated) {
        actionCreationTime = otherUserActionTime;
    } else {
        actionCreationTime = lastVisibleActionCreated || DateUtils.getDBTime(0);
    }

    // We subtract 1 millisecond so that the lastReadTime is updated to just before a given reportAction's created date
    // For example, if we want to mark a report action with ID 100 and created date '2014-04-01 16:07:02.999' unread, we set the lastReadTime to '2014-04-01 16:07:02.998'
    // Since the report action with ID 100 will be the first with a timestamp above '2014-04-01 16:07:02.998', it's the first one that will be shown as unread
    const lastReadTime = DateUtils.subtractMillisecondsFromDateTime(actionCreationTime, 1);

    const lastActorAccountID =
        reportAction?.actorAccountID && reportAction.actorAccountID !== currentUserAccountID
            ? reportAction.actorAccountID
            : (latestReportActionFromOtherUsers?.actorAccountID ?? report?.lastActorAccountID);

    const reportValue = {
        lastReadTime,
        manuallyMarkedUnreadReportActionID: reportAction?.reportActionID ?? null,
        ...(lastActorAccountID && {lastActorAccountID}),
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: reportValue,
        },
    ];

    // Deliberately omits `manuallyMarkedUnreadReportActionID`. If this request is still queued when `openReport`
    // clears the marker (e.g. the mark happened offline), reasserting the id on reconnect would resurrect a marker
    // the user has moved past. The optimistic value above persists on its own, since the server MERGE never
    // carries this client-only field.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastReadTime,
                ...(lastActorAccountID && {lastActorAccountID}),
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                lastReadTime: report?.lastReadTime ?? null,
                lastActorAccountID: report?.lastActorAccountID ?? null,
                manuallyMarkedUnreadReportActionID: report?.manuallyMarkedUnreadReportActionID ?? null,
            },
        },
    ];

    // An id from another report is rejected, and failureData then rolls the optimistic mark back. Only an action on
    // this report can be sent. When the boundary action is not loaded here, omit the id so the server keeps lastReadTime.
    let boundaryAction: ReportAction | undefined;
    if (reportAction?.created) {
        boundaryAction = reportAction;
    } else if (otherUserActionTime && lastVisibleActionCreated && otherUserActionTime <= lastVisibleActionCreated) {
        boundaryAction = latestReportActionFromOtherUsers ?? undefined;
    } else if (lastVisibleActionCreated) {
        boundaryAction = findActionAtLastVisibleTime([reportActions], lastVisibleActionCreated);
    }
    const reportActionID = boundaryAction?.reportActionID;

    const parameters: MarkAsUnreadParams = {
        reportID,
        lastReadTime,
        reportActionID,
    };

    API.write(WRITE_COMMANDS.MARK_AS_UNREAD, parameters, {optimisticData, successData, failureData});
    DeviceEventEmitter.emit(`unreadAction_${reportID}`, lastReadTime);

    // The row follows the newer of the two cursors, so a thread read past the newest line hides the parent mark.
    // The server stores the time on the report in the request, so the rewind has to be a thread action.
    const threadLastVisibleActionCreated = transactionThreadReport?.lastVisibleActionCreated;
    const threadReadTime = transactionThreadReport?.lastReadTime ?? '';
    if (transactionThreadReportID && lastVisibleActionCreated && threadReadTime >= lastVisibleActionCreated) {
        const threadActions = ReportActionsUtils.getAllReportActions(transactionThreadReportID);
        const threadBoundaryAction = findThreadMarkAnchor(threadActions, lastVisibleActionCreated, threadLastVisibleActionCreated);
        if (threadBoundaryAction) {
            const threadLastReadTime = DateUtils.subtractMillisecondsFromDateTime(threadBoundaryAction.created, 1);
            const threadOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                    value: {lastReadTime: threadLastReadTime},
                },
            ];
            const threadSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                    value: {lastReadTime: threadLastReadTime},
                },
            ];
            const threadFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${transactionThreadReportID}`,
                    value: {lastReadTime: transactionThreadReport?.lastReadTime ?? null},
                },
            ];
            // Read state is stored per report, so the thread's cursor can only move through a MarkAsUnread of its own
            // report. The two writes are independent, not chained.
            // eslint-disable-next-line rulesdir/no-multiple-api-calls
            API.write(
                WRITE_COMMANDS.MARK_AS_UNREAD,
                {
                    reportID: transactionThreadReportID,
                    lastReadTime: threadLastReadTime,
                    reportActionID: threadBoundaryAction.reportActionID,
                },
                {optimisticData: threadOptimisticData, successData: threadSuccessData, failureData: threadFailureData},
            );
            DeviceEventEmitter.emit(`unreadAction_${transactionThreadReportID}`, threadLastReadTime);
        }
    }
}

/**
 * The server sets lastReadTime from reportActionID (created minus 1ms) and ignores the lastReadTime in the request.
 * The id has to belong to the report in that request. An id from another report is rejected, and failureData rolls the
 * mark back. It also has to be the action exactly at lastVisibleActionCreated. An older action would move the server's
 * boundary behind the one the optimistic and success data write, so when no exact action is loaded the request goes
 * without an id and the server keeps the lastReadTime parameter instead.
 */
function findActionAtLastVisibleTime(actionGroups: Array<OnyxEntry<ReportActions> | undefined>, lastVisibleActionCreated: string): ReportAction | undefined {
    for (const actions of actionGroups) {
        for (const action of Object.values(actions ?? {})) {
            if (!ReportActionsUtils.isActionVisibleForUnreadMark(action) || action.created !== lastVisibleActionCreated) {
                continue;
            }
            return action;
        }
    }
    return undefined;
}

// When the parent's line is newer there is no thread action at the combined boundary, so the thread's own newest
// action is the latest id that still puts its cursor behind that line.
function findThreadMarkAnchor(
    threadActions: OnyxEntry<ReportActions>,
    combinedLastVisibleActionCreated: string,
    threadLastVisibleActionCreated: string | undefined,
): ReportAction | undefined {
    const atCombinedBoundary = findActionAtLastVisibleTime([threadActions], combinedLastVisibleActionCreated);
    if (atCombinedBoundary) {
        return atCombinedBoundary;
    }
    if (!threadLastVisibleActionCreated || threadLastVisibleActionCreated >= combinedLastVisibleActionCreated) {
        return undefined;
    }
    return findActionAtLastVisibleTime([threadActions], threadLastVisibleActionCreated);
}

/** Toggles the pinned state of the report. */
function togglePinnedState(reportID: string | undefined, isPinnedChat: boolean) {
    if (!reportID) {
        return;
    }

    const pinnedValue = !isPinnedChat;

    // Optimistically pin/unpin the report before we send out the command
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {isPinned: pinnedValue},
        },
    ];

    const parameters: TogglePinnedChatParams = {
        reportID,
        pinnedValue,
    };

    API.write(WRITE_COMMANDS.TOGGLE_PINNED_CHAT, parameters, {optimisticData});
}

/** Saves the report draft to Onyx */
function saveReportDraft(reportID: string, report: Report) {
    return Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`, report);
}

/**
 * Saves the comment left by the user as they are typing. By saving this data the user can switch between chats, close
 * tab, refresh etc without worrying about loosing what they typed out.
 * When empty string or null is passed, it will delete the draft comment from Onyx store.
 */
function saveReportDraftComment(reportID: string, comment: string | null, callback: () => void = () => {}) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`, comment || null).then(callback);
}

/** Broadcasts whether or not a user is typing on a report over the report's private pusher channel. */
function broadcastUserIsTyping(reportID: string, currentUserAccountID: number) {
    const privateReportChannelName = getReportChannelName(reportID);
    const typingStatus: UserIsTypingEvent = {
        [currentUserAccountID]: true,
    };
    Pusher.sendEvent(privateReportChannelName, Pusher.TYPE.USER_IS_TYPING, typingStatus);
}

/** Broadcasts to the report's private pusher channel whether a user is leaving a report */
function broadcastUserIsLeavingRoom(reportID: string, currentUserAccountID: number) {
    const privateReportChannelName = getReportChannelName(reportID);
    const leavingStatus: UserIsLeavingRoomEvent = {
        [currentUserAccountID]: true,
    };
    Pusher.sendEvent(privateReportChannelName, Pusher.TYPE.USER_IS_LEAVING_ROOM, leavingStatus);
}

type DeleteReportCommentParams = {
    report: OnyxEntry<Report>;
    reportAction: ReportAction;
    originalReportActions: OnyxEntry<ReportActions>;
    reportActions: OnyxEntry<ReportActions>;
    ancestors: Ancestor[];
    isReportArchived: boolean | undefined;
    isOriginalReportArchived: boolean | undefined;
    currentEmail: string;
    isOffline: boolean;
    currentUserAccountID: number;
    visibleReportActionsData?: VisibleReportActions;

    /** Names of the rooms the report's remaining messages mention, so the restored last message doesn't show them as #Hidden */
    reportIDToName?: Record<string, string>;
};

/** Deletes a comment from the report, basically sets it as empty string */
function deleteReportComment({
    report,
    reportAction,
    originalReportActions,
    reportActions,
    ancestors,
    isReportArchived,
    isOriginalReportArchived,
    currentEmail,
    isOffline,
    currentUserAccountID,
    visibleReportActionsData,
    reportIDToName,
}: DeleteReportCommentParams) {
    const reportID = report?.reportID;
    const originalReportID = getOriginalReportID(reportID, reportAction, reportActions, isOffline);
    const reportActionID = reportAction.reportActionID;

    if (!reportActionID || !originalReportID || !reportID) {
        return;
    }
    clearDeferredAttachmentEdit(reportActionID);
    const reportActionMessage = ReportActionsUtils.getReportActionMessage(reportAction);
    const reportCommentText = reportActionMessage?.html ?? '';

    const attachmentTags = [...reportCommentText.matchAll(CONST.REGEX.ATTACHMENT.ATTACHMENT)];

    const attachments = attachmentTags.flatMap((htmlTag, index) => {
        const tag = htmlTag[0];

        const dataAttachmentID = tag.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.[2]; // [2] means the exact value of the attachment id of the attachment tag
        const attachmentID = dataAttachmentID ?? `${reportActionID}_${index + 1}`;
        const attachment = allAttachments?.[`${ONYXKEYS.COLLECTION.ATTACHMENT}${attachmentID}`];

        return {
            attachmentID,
            localSource: attachment?.source,
        };
    });

    for (const attachment of attachments) {
        removeCachedAttachment({attachmentID: attachment.attachmentID, localSource: attachment.localSource});
    }

    const isDeletedParentAction = ReportActionsUtils.isThreadParentMessage(reportAction, reportID);
    const deletedMessage: Message[] = [
        {
            translationKey: '',
            type: 'COMMENT',
            html: '',
            text: '',
            isEdited: true,
            isDeletedParentAction,
        },
    ];
    const optimisticReportActions: Record<string, NullishDeep<ReportAction>> = {
        [reportActionID]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            previousMessage: reportAction.message,
            message: deletedMessage,
            errors: null,
            linkMetadata: [],
        },
    };

    // Optimistically hide whispers associated with the deleted comment. We use the same conventions
    // as the backend (UpdateReportComment.cpp) to locate the correct whisper(s):
    //   - ACTIONABLE_MENTION_WHISPER has ID = parentCommentID + 1
    //   - ACTIONABLE_REPORT_MENTION_WHISPER has ID = parentCommentID + 2, and its originalMessage
    //     also stores the parent's reportActionID so we can verify the match.
    const unresolvedMentionWhisperIDs: string[] = [];

    const mentionWhisperID = String(BigInt(reportActionID) + 1n);
    const mentionWhisperAction = originalReportActions?.[mentionWhisperID];
    if (ReportActionsUtils.isActionableMentionWhisper(mentionWhisperAction)) {
        const originalMessage = ReportActionsUtils.getOriginalMessage(mentionWhisperAction);
        if (!originalMessage?.resolution && !originalMessage?.deleted) {
            unresolvedMentionWhisperIDs.push(mentionWhisperID);
        }
    }

    const reportMentionWhisperID = String(BigInt(reportActionID) + 2n);
    const reportMentionWhisperAction = originalReportActions?.[reportMentionWhisperID];
    if (ReportActionsUtils.isActionableReportMentionWhisper(reportMentionWhisperAction)) {
        const originalMessage = ReportActionsUtils.getOriginalMessage(reportMentionWhisperAction);
        if (!originalMessage?.resolution && !originalMessage?.deleted) {
            unresolvedMentionWhisperIDs.push(reportMentionWhisperID);
        }
    }

    // Whispers created during a message edit receive a random ID (not parentID+1/+2), but the
    // backend stores the parent's reportActionID in originalMessage.parentReportActionID. Scan
    // all actions to catch any such whispers that the offset lookup above would miss.
    for (const [actionID, action] of Object.entries(originalReportActions ?? {})) {
        if (unresolvedMentionWhisperIDs.includes(actionID)) {
            continue;
        }
        if (!ReportActionsUtils.isActionableMentionWhisper(action) && !ReportActionsUtils.isActionableReportMentionWhisper(action)) {
            continue;
        }
        const originalMessage = ReportActionsUtils.getOriginalMessage(action);
        if (originalMessage?.parentReportActionID === reportActionID && !originalMessage?.resolution && !originalMessage?.deleted) {
            unresolvedMentionWhisperIDs.push(actionID);
        }
    }

    const deletedTime = DateUtils.getDBTime();
    for (const whisperID of unresolvedMentionWhisperIDs) {
        optimisticReportActions[whisperID] = {
            originalMessage: {deleted: deletedTime},
        };
    }

    // If we are deleting the last visible message, let's find the previous visible one (or set an empty one if there are none) and update the lastMessageText in the LHN.
    // Similarly, if we are deleting the last read comment we will want to update the lastVisibleActionCreated to use the previous visible message.
    const canUserPerformWriteAction = canUserPerformWriteActionReportUtils(report, isReportArchived);
    const optimisticLastReportData = optimisticReportLastData(
        originalReportID,
        currentUserAccountID,
        optimisticReportActions,
        canUserPerformWriteAction,
        isOriginalReportArchived,
        reportIDToName,
    );

    const optimisticReport: Partial<Report> = {
        ...optimisticLastReportData,
    };

    const didCommentMentionCurrentUser = ReportActionsUtils.didMessageMentionCurrentUser(reportAction, currentEmail, currentUserAccountID);
    if (didCommentMentionCurrentUser && reportAction.created === report?.lastMentionedTime) {
        const latestMentionedReportAction = Object.values(originalReportActions ?? {}).find(
            (action) =>
                action.reportActionID !== reportAction.reportActionID &&
                ReportActionsUtils.didMessageMentionCurrentUser(action, currentEmail, currentUserAccountID) &&
                ReportActionsUtils.isReportActionVisible(action, reportID, undefined, visibleReportActionsData, currentUserAccountID),
        );
        optimisticReport.lastMentionedTime = latestMentionedReportAction?.created ?? null;
    }

    // If the API call fails we must show the original message again, so we revert the message content back to how it was
    // and remove the pendingAction so the strike-through clears
    const failureReportActionsData: NullishDeep<ReportActions> = {
        [reportActionID]: {
            message: reportAction.message,
            pendingAction: null,
            previousMessage: null,
        },
    };
    for (const whisperID of unresolvedMentionWhisperIDs) {
        failureReportActionsData[whisperID] = {
            originalMessage: {deleted: null},
        };
    }
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: failureReportActionsData,
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: null,
                    previousMessage: null,
                },
            },
        },
    ];

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: optimisticReportActions,
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`,
            value: optimisticReport,
        },
    ];

    // Update optimistic data for parent report action if the report is a child report and the reportAction has no visible child
    const childVisibleActionCount = reportAction.childVisibleActionCount ?? 0;
    if (childVisibleActionCount === 0) {
        optimisticData.push(...getOptimisticDataForAncestors(ancestors, optimisticReport?.lastVisibleActionCreated ?? '', CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE));
    }

    // This is a workaround, so we need to fix this properly in the future
    // Force LHN re-evaluation for empty child thread by triggering an Onyx update
    if (reportAction.childReportID && childVisibleActionCount === 0) {
        const childReportKey: `${typeof ONYXKEYS.COLLECTION.REPORT}${string}` = `${ONYXKEYS.COLLECTION.REPORT}${reportAction.childReportID}`;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: childReportKey,
            value: {
                lastMessageText: '',
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: childReportKey,
            value: {
                lastMessageText: '',
            },
        });
    }

    const parameters: DeleteCommentParams = {
        reportID: originalReportID,
        reportActionID,
    };

    clearByKey(reportActionID);

    API.write(
        WRITE_COMMANDS.DELETE_COMMENT,
        parameters,
        {optimisticData, successData, failureData},
        {
            checkAndFixConflictingRequest: (persistedRequests) => resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID),
        },
    );

    // if we are linking to the report action, and we are deleting it, and it's not a deleted parent action,
    // we should navigate to its report in order to not show not found page
    if (Navigation.isActiveRoute(ROUTES.REPORT_WITH_ID.getRoute(reportID, reportActionID)) && !isDeletedParentAction) {
        Navigation.goBack(ROUTES.REPORT_WITH_ID.getRoute(reportID));
    } else if (!isDeletedParentAction && reportAction.childReportID) {
        const isOnChildReport = Navigation.isActiveRoute(ROUTES.REPORT_WITH_ID.getRoute(reportAction.childReportID));
        const isOnSearchChildReport = Navigation.getTopmostSearchReportRouteParams()?.reportID === reportAction.childReportID;
        if (isOnChildReport || isOnSearchChildReport) {
            Navigation.goBack();
        }
    }
}

/**
 * Removes the links in html of a comment.
 * example:
 *      html="test <a href="https://www.google.com" target="_blank" rel="noreferrer noopener">https://www.google.com</a> test"
 *      links=["https://www.google.com"]
 * returns: "test https://www.google.com test"
 */
function removeLinksFromHtml(html: string, links: string[]): string {
    let htmlCopy = html.slice();
    for (const link of links) {
        // We want to match the anchor tag of the link and replace the whole anchor tag with the text of the anchor tag
        const regex = new RegExp(`<(a)[^><]*href\\s*=\\s*(['"])(${Str.escapeForRegExp(link)})\\2(?:".*?"|'.*?'|[^'"><])*>([\\s\\S]*?)<\\/\\1>(?![^<]*(<\\/pre>|<\\/code>))`, 'g');
        htmlCopy = htmlCopy.replace(regex, '$4');
    }
    return htmlCopy;
}

/**
 * This function will handle removing only links that were purposely removed by the user while editing.
 *
 * @param newCommentText text of the comment after editing.
 * @param originalCommentMarkdown original markdown of the comment before editing.
 * @param availableMentionLogins logins that short mentions such as `@john` resolve against.
 * @param videoAttributeCache cache of video attributes ([videoSource]: videoAttributes)
 */
function handleUserDeletedLinksInHtml(
    newCommentText: string,
    originalCommentMarkdown: string,
    currentUserLogin: string,
    availableMentionLogins: string[] | undefined,
    videoAttributeCache?: Record<string, string>,
): string {
    if (newCommentText.length > CONST.MAX_MARKUP_LENGTH) {
        return newCommentText;
    }

    const userEmailDomain = isEmailPublicDomain(currentUserLogin) ? '' : Str.extractEmailDomain(currentUserLogin);

    const htmlForNewComment = getParsedMessageWithShortMentions({
        text: newCommentText,
        userEmailDomain,
        availableMentionLogins: availableMentionLogins ?? [],
        parserOptions: {
            extras: {videoAttributeCache},
        },
    });

    const removedLinks = Parser.getRemovedMarkdownLinks(originalCommentMarkdown, newCommentText);
    return removeLinksFromHtml(htmlForNewComment, removedLinks);
}

startDeferredAttachmentEditReplays((deferredEdit, syncedAction) => {
    // The report cache can still be empty right after a cold start; a later update re-fires this callback.
    const originalReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${deferredEdit.reportID}`];
    if (!originalReport) {
        return false;
    }
    const {textForNewComment, isOriginalReportArchived, currentUserLogin, currentUserAccountID, videoAttributeCache, reportIDToName, accountIDToName} = deferredEdit;

    // Off the current stack so the replay does not re-enter Onyx from inside its own subscriber.
    Promise.resolve().then(() =>
        editReportComment(
            originalReport,
            syncedAction,
            textForNewComment,
            isOriginalReportArchived,
            currentUserLogin,
            getAllPersonalDetailLogins(),
            currentUserAccountID,
            videoAttributeCache,
            reportIDToName,
            accountIDToName,
        ),
    );
    return true;
});

/** Saves a new message for a comment. Marks the comment as edited, which will be reflected in the UI. */
function editReportComment(
    originalReport: OnyxEntry<Report>,
    originalReportAction: OnyxEntry<ReportAction>,
    textForNewComment: string,
    isOriginalReportArchived: boolean | undefined,
    currentUserLogin: string,
    availableMentionLogins: string[] | undefined,
    currentUserAccountID: number,
    videoAttributeCache?: Record<string, string>,
    reportIDToName?: Record<string, string>,
    accountIDToName?: Record<string, string>,
) {
    const originalReportID = originalReport?.reportID;
    if (!originalReportID || !originalReportAction) {
        return;
    }

    const canUserPerformWriteAction = canUserPerformWriteActionReportUtils(originalReport, isOriginalReportArchived);

    // Do not autolink if someone explicitly tries to remove a link from message.
    // https://github.com/Expensify/App/issues/9090
    // https://github.com/Expensify/App/issues/13221
    const originalCommentHTML = ReportActionsUtils.getReportActionHtml(originalReportAction);
    const originalCommentMarkdown = Parser.htmlToMarkdown(originalCommentHTML ?? '', {reportIDToName, accountIDToName}).trim();
    const removedAttachmentIDs = getUploadingAttachmentIDsRemovedFromDraft(textForNewComment, originalCommentHTML);
    const draftForNewComment = replaceLocalAttachmentReferences(textForNewComment, originalCommentHTML, originalReportAction.reportActionID, attachmentIDByLocalSource);

    // Skip the Edit if draft is not changed
    if (originalCommentMarkdown === draftForNewComment) {
        return;
    }
    const htmlForNewComment = restoreAttachmentAnchorLabels(
        restoreAttachmentAnchorAttributes(
            handleUserDeletedLinksInHtml(draftForNewComment, originalCommentMarkdown, currentUserLogin, availableMentionLogins, videoAttributeCache),
            originalCommentHTML,
        ),
        draftForNewComment,
        originalReportAction.reportActionID,
    );

    const reportComment = Parser.htmlToText(htmlForNewComment, {accountIDToName});

    // For comments shorter than or equal to 10k chars, convert the comment from MD into HTML because that's how it is stored in the database
    // For longer comments, skip parsing and display plaintext for performance reasons. It takes over 40s to parse a 100k long string!!
    let parsedOriginalCommentHTML = originalCommentHTML;
    if (draftForNewComment.length <= CONST.MAX_MARKUP_LENGTH) {
        const autolinkFilter = {filterRules: Parser.rules.map((rule) => rule.name).filter((name) => name !== 'autolink')};
        parsedOriginalCommentHTML = Parser.replace(originalCommentMarkdown, autolinkFilter);
    }

    // Skip the Edit if message is not changed
    if (parsedOriginalCommentHTML === htmlForNewComment.trim() || originalCommentHTML === htmlForNewComment.trim()) {
        return;
    }

    // Optimistically update the reportAction with the new message
    const reportActionID = originalReportAction.reportActionID;
    const originalMessage = ReportActionsUtils.getReportActionMessage(originalReportAction);

    // Optimistic message only: the sent copy is stripped, so without this the attachment vanishes until upload lands.
    const renamedAttachmentLabels = getUploadingAttachmentLabelsRenamedInDraft(textForNewComment, originalCommentHTML);
    const uploadingAttachmentHtml = getUploadingAttachmentHtmlFromComment(originalCommentHTML, removedAttachmentIDs, renamedAttachmentLabels);
    const optimisticHtml = buildEditedCommentWithAttachment(htmlForNewComment, uploadingAttachmentHtml);
    const optimisticText = uploadingAttachmentHtml ? Parser.htmlToText(optimisticHtml, {accountIDToName}) : reportComment;

    const optimisticReportActions: Record<string, NullishDeep<ReportAction>> = {
        [reportActionID]: {
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            message: [
                {
                    ...originalMessage,
                    type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
                    isEdited: true,
                    html: optimisticHtml,
                    text: optimisticText,
                },
            ],
            lastModified: DateUtils.getDBTime(),
        },
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: optimisticReportActions,
        },
    ];

    const lastVisibleAction = ReportActionsUtils.getLastVisibleAction(originalReportID, canUserPerformWriteAction, optimisticReportActions, undefined, undefined, currentUserAccountID);
    if (reportActionID === lastVisibleAction?.reportActionID) {
        const lastMessageText = formatReportLastMessageText(reportComment);
        const optimisticReport = {
            lastMessageText,
        };
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`,
            value: optimisticReport,
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    ...originalReportAction,
                    pendingAction: null,
                },
            },
        },
    ];

    // A thread is named after a snapshot of its parent message, so the snapshot needs refreshing whenever that message changes.
    const childReportID = originalReportAction.childReportID;
    const childReport = childReportID ? allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${childReportID}`] : undefined;
    if (childReportID && childReport && (childReport.reportName === originalCommentHTML || childReport.reportName === originalMessage?.text)) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${childReportID}`,
            value: {reportName: reportComment},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${childReportID}`,
            value: {reportName: childReport.reportName},
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    const parameters: UpdateCommentParams = {
        reportID: originalReportID,
        reportComment: htmlForNewComment,
        reportActionID,
    };

    // A newer edit supersedes one still waiting on its upload, otherwise the old one replays over it.
    clearDeferredAttachmentEdit(reportActionID);

    // Nothing is left in the queue to re-attach the file, so this edit would carry the text alone. The upload is
    // already in flight, so the edit is parked until the attachment syncs and replayed against the stored copy.
    const hasQueuedAttachmentRequest = getAll().some((request) => addNewMessageWithText.has(request.command) && request.data?.reportActionID === reportActionID);
    if (uploadingAttachmentHtml && !hasQueuedAttachmentRequest) {
        Onyx.update(optimisticData);
        const deferredEdit: DeferredAttachmentEdit = {
            reportID: originalReportID,
            textForNewComment,
            currentUserLogin,
            currentUserAccountID,
            isOriginalReportArchived,
            videoAttributeCache,
            // The caller's maps only have the rooms and users the original HTML mentions by ID. An offline message mentions
            // them by name, and the synced copy this edit is compared against mentions them by ID, so look them up here.
            reportIDToName: getReportIDToNameMapForRoomsInMarkdown(buildReportIDToNameMap(allReports), textForNewComment),
            accountIDToName: getAccountIDToNameMapForMentionsInMarkdown(getAccountIDToNameMap(), textForNewComment),
        };
        deferAttachmentEdit(reportActionID, deferredEdit);
        return;
    }

    API.write(
        WRITE_COMMANDS.UPDATE_COMMENT,
        parameters,
        {optimisticData, successData, failureData},
        {
            checkAndFixConflictingRequest: (persistedRequests) => {
                const addCommentIndex = persistedRequests.findIndex((request) => addNewMessageWithText.has(request.command) && request.data?.reportActionID === reportActionID);
                if (addCommentIndex > -1) {
                    return resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, addCommentIndex, removedAttachmentIDs, renamedAttachmentLabels);
                }
                return resolveDuplicationConflictAction(persistedRequests as AnyRequest[], createUpdateCommentMatcher(reportActionID));
            },
        },
    );
}

/** Clears drafts for all comment report action across all reports */
function clearAllReportActionDrafts() {
    Onyx.setCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS, {});
}

/** Clears drafts for the comment report actions of a single report, keeping drafts of other reports */
function clearReportActionDrafts(reportID: string | undefined) {
    if (!reportID) {
        return;
    }

    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${reportID}`, null);
}

/** Saves the draft for a comment report action. This will put the comment into "edit mode" */
function saveReportActionDraft(reportID: string | undefined, reportAction: ReportAction | null, reportActions: OnyxEntry<ReportActions>, draftMessage: string, isOffline: boolean) {
    if (!reportAction) {
        return;
    }

    const originalReportID = getOriginalReportID(reportID, reportAction, reportActions, isOffline);
    if (!originalReportID) {
        return;
    }

    Onyx.setCollection(ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS, {
        [`${ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS}${originalReportID}`]: {
            [reportAction.reportActionID]: {message: draftMessage},
        },
    });
}

function updateNotificationPreference(
    reportID: string,
    previousValue: NotificationPreference | undefined,
    newValue: NotificationPreference,
    currentUserAccountID: number,
    parentReportID?: string,
    parentReportActionID?: string,
) {
    // No change needed
    if (previousValue === newValue) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: {
                    [currentUserAccountID]: {
                        notificationPreference: newValue,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: {
                    [currentUserAccountID]: {
                        notificationPreference: previousValue,
                    },
                },
            },
        },
    ];

    if (parentReportID && parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
            value: {[parentReportActionID]: {childReportNotificationPreference: newValue}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
            value: {[parentReportActionID]: {childReportNotificationPreference: previousValue}},
        });
    }

    const parameters: UpdateReportNotificationPreferenceParams = {reportID, notificationPreference: newValue};

    API.write(WRITE_COMMANDS.UPDATE_REPORT_NOTIFICATION_PREFERENCE, parameters, {optimisticData, failureData});
}

function updateRoomVisibility(reportID: string, previousValue: RoomVisibility | undefined, newValue: RoomVisibility) {
    if (previousValue === newValue) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {visibility: newValue},
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {visibility: previousValue},
        },
    ];

    const parameters: UpdateRoomVisibilityParams = {reportID, visibility: newValue};

    API.write(WRITE_COMMANDS.UPDATE_ROOM_VISIBILITY, parameters, {optimisticData, failureData});
}

type ToggleSubscribeToChildReportParams = {
    childReportID: string | undefined;
    currentUserAccountID: number;
    parentReportAction: ReportAction;
    parentReport: OnyxEntry<Report>;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean | undefined;
    hasCompletedGuidedSetupFlow: boolean | undefined;
    conciergeChat: OnyxEntry<Report>;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;
    prevNotificationPreference: NotificationPreference | undefined;
    personalDetails: OnyxEntry<PersonalDetailsList>;
    hasReportActions: boolean;
};

/**
 * This will subscribe to an existing thread, or create a new one and then subscribe to it if necessary
 *
 * @param childReportID The reportID we are trying to open
 * @param parentReportAction the parent comment of a thread
 * @param parentReport The parent report
 * @param prevNotificationPreference The previous notification preference for the child report
 */
function toggleSubscribeToChildReport({
    childReportID,
    currentUserAccountID,
    parentReportAction,
    parentReport,
    introSelected,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    conciergeChat,
    delegateAccountID,
    prevNotificationPreference,
    personalDetails,
    hasReportActions,
}: ToggleSubscribeToChildReportParams) {
    if (childReportID) {
        openReport({
            reportID: childReportID,
            introSelected,
            personalDetails,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            hasReportActions,
            currentUserAccountID,
            conciergeChat,
            delegateAccountID,
        });
        const parentReportActionID = parentReportAction.reportActionID;
        if (!prevNotificationPreference || isHiddenForCurrentUser(prevNotificationPreference)) {
            updateNotificationPreference(
                childReportID,
                prevNotificationPreference,
                CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
                currentUserAccountID,
                parentReport?.reportID,
                parentReportActionID,
            );
        } else {
            updateNotificationPreference(
                childReportID,
                prevNotificationPreference,
                CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                currentUserAccountID,
                parentReport?.reportID,
                parentReportActionID,
            );
        }
    } else {
        const participantAccountIDs = [...new Set([currentUserAccountID, Number(parentReportAction.actorAccountID)])];
        const newChat = buildOptimisticChatReport({
            participantList: participantAccountIDs,
            reportName: ReportActionsUtils.getReportActionText(parentReportAction),
            chatType: parentReport?.chatType,
            policyID: parentReport?.policyID ?? CONST.POLICY.OWNER_EMAIL_FAKE,
            ownerAccountID: CONST.POLICY.OWNER_ACCOUNT_ID_FAKE,
            notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS,
            parentReportActionID: parentReportAction.reportActionID,
            parentReportID: parentReport?.reportID,
            currentUserAccountID,
        });

        const participants = buildParticipantInfoFromAccountIDs(participantAccountIDs, personalDetails);
        openReport({
            reportID: newChat.reportID,
            introSelected,
            participants,
            personalDetails,
            newReportObject: newChat,
            parentReportActionID: parentReportAction.reportActionID,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            conciergeChat,
            hasReportActions: false,
            currentUserAccountID,
            delegateAccountID,
        });
        const notificationPreference = isHiddenForCurrentUser(prevNotificationPreference) ? CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS : CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN;
        updateNotificationPreference(newChat.reportID, prevNotificationPreference, notificationPreference, currentUserAccountID, parentReport?.reportID, parentReportAction.reportActionID);
    }
}

function updateReportName(reportID: string, value: string, previousValue: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName: value,
                pendingFields: {
                    reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName: previousValue,
                pendingFields: {
                    reportName: null,
                },
                errorFields: {
                    reportName: getMicroSecondOnyxErrorWithTranslationKey('report.genericUpdateReportNameEditFailureMessage'),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    reportName: null,
                },
                errorFields: {
                    reportName: null,
                },
            },
        },
    ];

    const parameters = {
        reportID,
        reportName: value,
    };

    API.write(WRITE_COMMANDS.SET_REPORT_NAME, parameters, {optimisticData, failureData, successData});
}

function clearReportFieldKeyErrors(reportID: string | undefined, fieldKey: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        pendingFields: {
            [fieldKey]: null,
        },
        errorFields: {
            [fieldKey]: null,
        },
    });
}

function updateReportField({
    report,
    reportField,
    previousReportField,
    policy,
    isASAPSubmitBetaEnabled,
    accountID,
    email,
    hasViolationsParam,
    recentlyUsedReportFields,
    shouldFixViolations = false,
    isTrackIntentUser,
    rules,
}: {
    report: Report;
    reportField: PolicyReportField;
    previousReportField: PolicyReportField;
    policy: OnyxEntry<Policy>;
    isASAPSubmitBetaEnabled: boolean;
    accountID: number;
    email: string;
    hasViolationsParam: boolean;
    recentlyUsedReportFields: OnyxEntry<RecentlyUsedReportFields>;
    shouldFixViolations: boolean | undefined;
    isTrackIntentUser: boolean | undefined;
    rules: OnyxCollection<Rule>;
}) {
    const reportID = report.reportID;
    const fieldKey = getReportFieldKey(reportField.fieldID);
    const recentlyUsedValuesForField = recentlyUsedReportFields?.[fieldKey];
    const recentlyUsedValues = Array.isArray(recentlyUsedValuesForField) ? recentlyUsedValuesForField : [];

    const optimisticChangeFieldAction = buildOptimisticChangeFieldAction(reportField, previousReportField, accountID);
    const predictedNextStatus = getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO ? CONST.REPORT.STATUS_NUM.CLOSED : CONST.REPORT.STATUS_NUM.OPEN;

    // A closed or open report has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report,
        predictedNextStatus,
        shouldFixViolations,
        policy,
        currentUserAccountIDParam: accountID,
        currentUserEmailParam: email,
        hasViolations: hasViolationsParam,
        isASAPSubmitBetaEnabled,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins: undefined,
    });

    const isInvoiceField = report.type === CONST.REPORT.TYPE.INVOICE && reportField.target === CONST.REPORT_FIELD_TARGETS.INVOICE;
    const optimisticReportFieldValue = isInvoiceField ? null : reportField;
    const failureReportFieldValue = isInvoiceField ? null : previousReportField;

    const optimisticData: Array<
        OnyxUpdate<
            typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.RECENTLY_USED_REPORT_FIELDS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                fieldList: {
                    [fieldKey]: optimisticReportFieldValue,
                },
                nextStep: optimisticNextStep,
                pendingFields: {
                    [fieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticChangeFieldAction.reportActionID]: optimisticChangeFieldAction,
            },
        },
    ];

    if (isInvoiceField) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: {
                [fieldKey]: reportField,
                [reportField.fieldID]: reportField,
            },
        });
    }

    if (reportField.type === 'dropdown' && reportField.value) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RECENTLY_USED_REPORT_FIELDS,
            value: {
                [fieldKey]: [...new Set([...recentlyUsedValues, reportField.value])],
            },
        });
    }

    const failureData: Array<
        OnyxUpdate<
            typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.RECENTLY_USED_REPORT_FIELDS
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                fieldList: {
                    [fieldKey]: failureReportFieldValue,
                },
                nextStep: report.nextStep ?? null,
                pendingFields: {
                    [fieldKey]: null,
                    nextStep: null,
                },
                errorFields: {
                    [fieldKey]: getMicroSecondOnyxErrorWithTranslationKey('report.genericUpdateReportFieldFailureMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticChangeFieldAction.reportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('report.genericUpdateReportFieldFailureMessage'),
                },
            },
        },
    ];

    if (isInvoiceField) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: {
                [fieldKey]: previousReportField,
                [reportField.fieldID]: previousReportField,
            },
        });
    }

    if (reportField.type === 'dropdown') {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.RECENTLY_USED_REPORT_FIELDS,
            value: {
                [fieldKey]: recentlyUsedValues,
            },
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    [fieldKey]: null,
                    nextStep: null,
                },
                errorFields: {
                    [fieldKey]: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticChangeFieldAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    if (isInvoiceField) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
            value: {
                [fieldKey]: {
                    pendingAction: null,
                },
                [reportField.fieldID]: {
                    pendingAction: null,
                },
            },
        });
    }

    const parameters = {
        reportID,
        reportFields: JSON.stringify({[fieldKey]: reportField}),
        reportFieldsActionIDs: JSON.stringify({[fieldKey]: optimisticChangeFieldAction.reportActionID}),
    };

    API.write(WRITE_COMMANDS.SET_REPORT_FIELD, parameters, {optimisticData, failureData, successData});
}

function deleteReportField(reportID: string, reportField: PolicyReportField) {
    const fieldKey = getReportFieldKey(reportField.fieldID);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                fieldList: {
                    [fieldKey]: null,
                },
                pendingFields: {
                    [fieldKey]: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                fieldList: {
                    [fieldKey]: reportField,
                },
                pendingFields: {
                    [fieldKey]: null,
                },
                errorFields: {
                    [fieldKey]: getMicroSecondOnyxErrorWithTranslationKey('report.genericUpdateReportFieldFailureMessage'),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    [fieldKey]: null,
                },
                errorFields: {
                    [fieldKey]: null,
                },
            },
        },
    ];

    const parameters = {
        reportID,
        fieldID: fieldKey,
    };

    API.write(WRITE_COMMANDS.DELETE_REPORT_FIELD, parameters, {optimisticData, failureData, successData});
}

function updateDescription(report: Report, newMarkdownValue: string, currentUserAccountID: number, reportIDToName: Record<string, string>, accountIDToName: Record<string, string>) {
    // No change needed
    const currentDescription = report.description ?? '';
    if (Parser.htmlToMarkdown(currentDescription, {reportIDToName, accountIDToName}) === newMarkdownValue) {
        return;
    }

    const reportID = report.reportID;
    const parsedDescription = getParsedComment(newMarkdownValue, {reportID});
    const optimisticDescriptionUpdatedReportAction = buildOptimisticRoomDescriptionUpdatedReportAction(parsedDescription, accountIDToName);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                description: parsedDescription,
                pendingFields: {description: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
                lastActorAccountID: currentUserAccountID,
                lastVisibleActionCreated: optimisticDescriptionUpdatedReportAction.created,
                lastMessageText: ReportActionsUtils.getReportActionMessage(optimisticDescriptionUpdatedReportAction)?.text,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticDescriptionUpdatedReportAction.reportActionID]: optimisticDescriptionUpdatedReportAction,
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                description: currentDescription,
                pendingFields: {description: null},
                lastActorAccountID: report?.lastActorAccountID,
                lastVisibleActionCreated: report?.lastVisibleActionCreated,
                lastMessageText: report?.lastMessageText,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticDescriptionUpdatedReportAction.reportActionID]: null,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {pendingFields: {description: null}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticDescriptionUpdatedReportAction.reportActionID]: {pendingAction: null},
            },
        },
    ];

    const parameters: UpdateRoomDescriptionParams = {reportID, description: parsedDescription, reportActionID: optimisticDescriptionUpdatedReportAction.reportActionID};

    API.write(WRITE_COMMANDS.UPDATE_ROOM_DESCRIPTION, parameters, {optimisticData, failureData, successData});
}

function updateWriteCapability(report: Report, newValue: WriteCapability) {
    // No change needed
    if (report.writeCapability === newValue) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
            value: {writeCapability: newValue},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`,
            value: {writeCapability: report.writeCapability},
        },
    ];

    const parameters: UpdateReportWriteCapabilityParams = {reportID: report.reportID, writeCapability: newValue};

    API.write(WRITE_COMMANDS.UPDATE_REPORT_WRITE_CAPABILITY, parameters, {optimisticData, failureData});
}

type NavigateToConciergeChatParams = {
    /** The stored Concierge report ID, when the client already knows it. */
    conciergeReportID: string | undefined;

    /** The onboarding choice the user made, used when the Concierge chat has to be created. */
    introSelected: OnyxEntry<IntroSelected>;

    /** The account ID of the current user. */
    currentUserAccountID: number;

    /** Whether the user has already viewed the self tour. */
    isSelfTourViewed: boolean | undefined;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;

    /**
     * Whether the user has completed the guided setup (onboarding) flow. Only read on the branch where
     * `conciergeReportID` is undefined — the one that has to find or create the Concierge chat — where it decides
     * whether a still-pending onboarding OpenReport is enqueued. When the report ID is already known this function
     * only navigates, so the value is unused there.
     */
    hasCompletedGuidedSetupFlow: boolean | undefined;

    /** Whether to dismiss the current modal instead of navigating on top of it. */
    shouldDismissModal?: boolean;

    /** Guard called after the server data is ready, so a page that unmounted in the meantime does not navigate. */
    checkIfCurrentPageActive?: () => boolean;

    /** Extra navigation options (for example `forceReplace` or `afterTransition`). */
    linkToOptions?: LinkToOptions;

    /** The report action to open the Concierge chat on. */
    reportActionID?: string;

    /**
     * Personal details used to build the Concierge chat when it does not exist yet. Only Concierge's record is read, so
     * callers should pass a list narrowed to it (see `usePersonalDetailsByIDs([CONST.ACCOUNT_ID.CONCIERGE])`) instead of
     * subscribing to the whole personal details list.
     */
    conciergePersonalDetails: OnyxEntry<PersonalDetailsList>;

    /**
     * The report the user was viewing when they opened Concierge from the side-pane button (native). Threaded onto
     * the Concierge route so the composer can attach it as sidePanelContext, scoped to this navigation entry.
     */
    sourceReportID?: string;

    /** The workspace page the user was viewing when they opened Concierge from the side-pane button (native), threaded the same way as sourceReportID. */
    sourcePolicyID?: string;
};

/**
 * Navigates to the 1:1 report with Concierge
 */
function navigateToConciergeChat({
    conciergeReportID,
    introSelected,
    currentUserAccountID,
    isSelfTourViewed,
    delegateAccountID,
    hasCompletedGuidedSetupFlow,
    shouldDismissModal = false,
    checkIfCurrentPageActive = () => true,
    linkToOptions,
    reportActionID,
    conciergePersonalDetails,
    sourceReportID,
    sourcePolicyID,
}: NavigateToConciergeChatParams): Promise<void> {
    // If conciergeReportID contains a concierge report ID, we navigate to the concierge chat using the stored report ID.
    // Otherwise, we would find the concierge chat and navigate to it.
    // A resolved promise is returned on every branch so callers can sequence work (e.g. another API.write) to run only
    // after the concierge chat has been created/opened and its onboarding OpenReport enqueued. See https://github.com/Expensify/App/issues/99396.
    if (!conciergeReportID) {
        // In order to avoid creating concierge repeatedly,
        // we need to ensure that the server data has been successfully pulled
        return onServerDataReady().then(() => {
            // If we don't have a chat with Concierge then create it
            if (!checkIfCurrentPageActive()) {
                return;
            }
            navigateToAndOpenReport({
                login: CONST.EMAIL.CONCIERGE,
                personalDetailsByLogin: {[CONST.EMAIL.CONCIERGE]: {accountID: CONST.ACCOUNT_ID.CONCIERGE, login: CONST.EMAIL.CONCIERGE}},
                // OpenApp may load Concierge while waiting for server data. Read its current record at this
                // non-React boundary so a stale caller snapshot cannot replace it with an optimistic profile.
                personalDetails: buildPersonalDetailsList([getPersonalDetail(CONST.ACCOUNT_ID.CONCIERGE) ?? conciergePersonalDetails?.[CONST.ACCOUNT_ID.CONCIERGE] ?? undefined]),
                currentUserAccountID,
                introSelected,
                // The Concierge chat does not exist yet on this path (it is being created here), so there is no report to thread.
                conciergeChat: undefined,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                // Not gated: this is the Concierge fallback, not the Start chat flow. Concierge is a core report reached while
                // simply navigating around, so blocking it for support agents would pop the denied modal during plain navigation.
                isSupportalSession: false,
                delegateAccountID,
                shouldDismissModal,
                linkToOptions,
                // Thread the source report here too: on this path the Concierge chat is being found/created, and without it
                // a first-time user (or any client with no cached CONCIERGE_REPORT_ID) would open Concierge with no context.
                sourceReportID,
                sourcePolicyID,
            });
        });
    }
    if (shouldDismissModal) {
        const reportParams = {reportID: conciergeReportID, reportActionID};
        if (linkToOptions?.afterTransition) {
            Navigation.dismissModalWithReport(reportParams, undefined, {afterTransition: linkToOptions.afterTransition});
        } else {
            Navigation.dismissModalWithReport(reportParams);
        }
        return Promise.resolve();
    }
    Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(conciergeReportID, undefined, undefined, undefined, undefined, undefined, sourceReportID, sourcePolicyID), linkToOptions);
    return Promise.resolve();
}

type BuildNewReportOptimisticDataParams = {
    policy: OnyxEntry<Policy>;
    reportID: string;
    reportActionID: string;
    ownerPersonalDetails: CurrentUserPersonalDetails;
    reportPreviewReportActionID: string;
    hasViolationsParam: boolean;
    isASAPSubmitBetaEnabled: boolean;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    reportName?: string;
    /** Hashes of other searches whose results should also get the new report, e.g. a cached one the user is sent to next. */
    additionalSnapshotHashes?: number[];
};

function buildNewReportOptimisticData({
    policy,
    reportID,
    reportActionID,
    ownerPersonalDetails,
    reportPreviewReportActionID,
    hasViolationsParam,
    isASAPSubmitBetaEnabled,
    isTrackIntentUser,
    getCurrencyDecimals,
    rules,
    personalDetailsByLogins,
    reportName,
    additionalSnapshotHashes,
}: BuildNewReportOptimisticDataParams) {
    const {accountID, login, email} = ownerPersonalDetails;
    const timeOfCreation = DateUtils.getDBTime();
    const parentReport = getPolicyExpenseChat(accountID, policy?.id);
    const optimisticReportData = buildOptimisticEmptyReport({
        reportID,
        accountID,
        login,
        parentReport,
        parentReportActionID: reportPreviewReportActionID,
        policy,
        timeOfCreation,
        isASAPSubmitBetaEnabled,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
    });

    if (reportName) {
        optimisticReportData.reportName = reportName;
    }

    // A new report is open and has no next approver, so personalDetailsByLogins isn't needed.
    const optimisticNextStep = buildOptimisticNextStep({
        report: optimisticReportData,
        predictedNextStatus: CONST.REPORT.STATUS_NUM.OPEN,
        policy,
        currentUserAccountIDParam: accountID,
        currentUserEmailParam: email ?? '',
        hasViolations: hasViolationsParam,
        isASAPSubmitBetaEnabled,
        isTrackIntentUser,
        rules,
        personalDetailsByLogins: undefined,
    });
    if (optimisticNextStep) {
        optimisticReportData.nextStep = optimisticNextStep;
    }

    const optimisticCreateAction = {
        action: CONST.REPORT.ACTIONS.TYPE.CREATED,
        accountEmail: login,
        accountID,
        created: timeOfCreation,
        message: {
            isNewDot: true,
            lastModified: timeOfCreation,
        },
        reportActionID,
        reportID,
        sequenceNumber: 0,
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
    };

    const message = getReportPreviewReportActionMessage({reportOrID: optimisticReportData}, getCurrencyDecimals);
    const createReportActionMessage = [
        {
            html: message,
            text: message,
            type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
        },
    ];

    const optimisticReportPreview = {
        action: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
        actionName: CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW,
        childReportName: optimisticReportData.reportName,
        childReportID: reportID,
        childType: CONST.REPORT.TYPE.EXPENSE,
        created: timeOfCreation,
        shouldShow: true,
        childOwnerAccountID: accountID,
        automatic: false,
        avatar: ownerPersonalDetails.avatar,
        isAttachmentOnly: false,
        reportActionID: reportPreviewReportActionID,
        message: createReportActionMessage,
        originalMessage: {
            linkedReportID: reportID,
        },
        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
        actorAccountID: accountID,
    };

    const outstandingChildRequest = getOutstandingChildRequest(optimisticReportData);

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: optimisticReportData,
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                hasOnceLoadedReportActions: true,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[reportActionID]: optimisticCreateAction},
        },
    ];
    if (parentReport) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`,
            value: {[reportPreviewReportActionID]: optimisticReportPreview},
        });
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
            value: {iouReportID: reportID, ...outstandingChildRequest},
        });
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${parentReport.reportID}`,
            value: {
                hasOnceLoadedReportActions: true,
            },
        });
    }

    if (!reportName) {
        optimisticData.push(...updateTitleFieldToMatchPolicy(reportID, policy));
    }

    const currentSearchQueryJSON = getCurrentSearchQueryJSON();
    const reportsSnapshotHashes = [...(currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.EXPENSE_REPORT ? [currentSearchQueryJSON.hash] : []), ...(additionalSnapshotHashes ?? [])];
    for (const snapshotHash of reportsSnapshotHashes) {
        // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
        const optimisticSnapshotData: SearchResultDataType = {};
        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = optimisticReportData;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${snapshotHash}` as const,
            value: {
                data: optimisticSnapshotData,
            },
        });
    }

    if (currentSearchQueryJSON?.type === CONST.SEARCH.DATA_TYPES.CHAT) {
        // Building this object sequentially resolves TypeScript type inference issues
        const optimisticSnapshotData: SearchResultDataType = {};
        if (parentReport) {
            optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport?.reportID}`] = {
                [reportPreviewReportActionID]: {...optimisticReportPreview, reportID: parentReport?.reportID},
            };
            optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${parentReport?.reportID}`] = parentReport;
        }
        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = optimisticReportData;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchQueryJSON.hash}` as const,
            value: {
                data: optimisticSnapshotData,
            },
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {errorFields: {createReport: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')}},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[reportActionID]: {errors: {createReport: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage')}}},
        },
    ];
    if (parentReport) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReport.reportID}`,
            value: {hasOutstandingChildRequest: parentReport.hasOutstandingChildRequest},
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    createReport: null,
                },
                errorFields: {
                    createReport: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        },
    ];
    if (parentReport) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReport.reportID}`,
            value: {
                [reportPreviewReportActionID]: {
                    pendingAction: null,
                    errors: null,
                },
            },
        });
    }

    return {
        optimisticReportName: optimisticReportData.reportName,
        reportPreviewAction: optimisticReportPreview,
        parentReportID: parentReport?.reportID,
        optimisticData,
        successData,
        failureData,
        optimisticReportData,
    };
}

type CreateNewReportParams = {
    ownerPersonalDetails: CurrentUserPersonalDetails;
    hasViolations: boolean;
    isASAPSubmitBetaEnabled: boolean;
    policy: OnyxEntry<Policy>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    shouldNotifyNewAction?: boolean;
    shouldDismissEmptyReportsConfirmation?: boolean;
    managedCardTransactionID?: string;
    reportName?: string;
    additionalSnapshotHashes?: number[];
};

function createNewReport({
    ownerPersonalDetails,
    hasViolations,
    isASAPSubmitBetaEnabled,
    policy,
    isTrackIntentUser,
    getCurrencyDecimals,
    rules,
    personalDetailsByLogins,
    shouldNotifyNewAction = false,
    shouldDismissEmptyReportsConfirmation,
    managedCardTransactionID,
    reportName,
    additionalSnapshotHashes,
}: CreateNewReportParams) {
    const optimisticReportID = generateReportID();
    const reportActionID = rand64();
    const reportPreviewReportActionID = rand64();

    const {parentReportID, reportPreviewAction, optimisticData, successData, failureData, optimisticReportData} = buildNewReportOptimisticData({
        policy,
        reportID: optimisticReportID,
        reportActionID,
        ownerPersonalDetails,
        reportPreviewReportActionID,
        hasViolationsParam: hasViolations,
        isASAPSubmitBetaEnabled,
        isTrackIntentUser,
        getCurrencyDecimals,
        rules,
        personalDetailsByLogins,
        reportName,
        additionalSnapshotHashes,
    });

    if (shouldDismissEmptyReportsConfirmation) {
        Onyx.merge(ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED, true);
    }

    API.write(
        WRITE_COMMANDS.CREATE_APP_REPORT,
        {
            type: CONST.REPORT.TYPE.EXPENSE,
            policyID: policy?.id,
            reportID: optimisticReportID,
            reportActionID,
            reportPreviewReportActionID,
            ownerEmail: ownerPersonalDetails.login,
            ...(managedCardTransactionID ? {managedCardTransactionID} : {}),
            ...(shouldDismissEmptyReportsConfirmation ? {shouldDismissEmptyReportsConfirmation} : {}),
            ...(reportName ? {reportName} : {}),
        },
        {optimisticData, successData, failureData},
    );
    if (shouldNotifyNewAction) {
        notifyNewAction(parentReportID, reportPreviewAction, true);
    }

    return {...optimisticReportData, reportPreviewReportActionID};
}

const NO_SUPPORT_REP_AVAILABLE_MESSAGE = 'No support rep is available to take this ticket.';

function isNoSupportRepAvailableResponse(response: {jsonCode?: number | string; message?: string} | void): boolean {
    return response?.jsonCode === CONST.JSON_CODE.EXP_ERROR && response.message === NO_SUPPORT_REP_AVAILABLE_MESSAGE;
}

function openSupportTicket(resolvedSupportTicketReportID?: string) {
    const newSupportTicketReportID = resolvedSupportTicketReportID ? undefined : generateReportID();
    const parameters: CreateSupportTicketParams = resolvedSupportTicketReportID ? {resolvedSupportTicketReportID, idempotencyKey: Str.guid()} : {newSupportTicketReportID};
    const onyxData: OnyxData<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE> = newSupportTicketReportID
        ? {
              optimisticData: [
                  // The request does not survive reloads, so its fetch guard must stay in RAM.
                  // Set it before publishing the report ID; merges can wait on storage reads.
                  {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${newSupportTicketReportID}`,
                      value: {isCreatingSupportTicket: true},
                  },
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.REPORT}${newSupportTicketReportID}`,
                      value: {reportID: newSupportTicketReportID, type: CONST.REPORT.TYPE.SUPPORT_TICKET},
                  },
              ],
              successData: [
                  {
                      onyxMethod: Onyx.METHOD.MERGE,
                      key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${newSupportTicketReportID}`,
                      value: {isCreatingSupportTicket: false},
                  },
              ],
              failureData: [
                  {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.REPORT}${newSupportTicketReportID}`,
                      value: null,
                  },
                  {
                      onyxMethod: Onyx.METHOD.SET,
                      key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${newSupportTicketReportID}`,
                      value: null,
                  },
              ],
          }
        : {};

    // Start the request before navigating so the optimistic support-ticket metadata is available for the pending LHN title.
    // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Reopening must wait for the server-selected report ID before navigating.
    const request = API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.CREATE_SUPPORT_TICKET, parameters, onyxData);
    if (newSupportTicketReportID) {
        Navigation.navigate(getReportRouteForCurrentContext({reportID: newSupportTicketReportID, isPendingCreation: true}));
    }

    return request
        .then((response) => {
            if (resolvedSupportTicketReportID && response?.reportID) {
                Navigation.navigate(getReportRouteForCurrentContext({reportID: response.reportID}));
            }
            return response;
        })
        .catch(async (error: unknown) => {
            if (onyxData.failureData) {
                await Onyx.update(onyxData.failureData);
            }
            throw error;
        });
}

function dismissFailedSupportTicket(supportTicketReportID: string, parentReportID: string, parentReportActionID: string) {
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${supportTicketReportID}`, null);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${supportTicketReportID}`, null);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${supportTicketReportID}`, null);
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`, {[parentReportActionID]: null});
}

/** Opens a support ticket without going through createChildReport, which would overwrite an unloaded ticket with an optimistic chat. */
function navigateToSupportTicket(reportID: string | undefined) {
    if (!reportID) {
        return;
    }
    Navigation.navigate(getReportRouteForCurrentContext({reportID}));
}

/**
 * Removes the report after failure to create. Also removes it's related report actions and next step from Onyx.
 */
function removeFailedReport(reportID: string | undefined) {
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, null);
    Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, null);
}

/** Add a policy report (workspace room) optimistically and navigate to it. */
function addPolicyReport(policyReport: OptimisticChatReport) {
    const createdReportAction = buildOptimisticCreatedReportAction({emailCreatingAction: CONST.POLICY.OWNER_EMAIL_FAKE});

    // Onyx.set is used on the optimistic data so that it is present before navigating to the workspace room. With Onyx.merge the workspace room reportID is not present when
    // fetchReportIfNeeded is called on the ReportScreen, so openReport is called which is unnecessary since the optimistic data will be stored in Onyx.
    // Therefore, Onyx.set is used instead of Onyx.merge.
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.FORMS.NEW_ROOM_FORM | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>
    > = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${policyReport.reportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                ...policyReport,
            },
        },
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyReport.reportID}`,
            value: {[createdReportAction.reportActionID]: createdReportAction},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.NEW_ROOM_FORM,
            value: {isLoading: true},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${policyReport.reportID}`,
            value: {
                isOptimisticReport: true,
            },
        },
    ];
    const successData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.FORMS.NEW_ROOM_FORM>
    > = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${policyReport.reportID}`,
            value: {
                pendingFields: {
                    addWorkspaceRoom: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${policyReport.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${policyReport.reportID}`,
            value: {
                [createdReportAction.reportActionID]: {
                    pendingAction: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.NEW_ROOM_FORM,
            value: {isLoading: false},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.FORMS.NEW_ROOM_FORM | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${policyReport.reportID}`,
            value: {
                errorFields: {
                    addWorkspaceRoom: getMicroSecondOnyxErrorWithTranslationKey('report.genericCreateReportFailureMessage'),
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.FORMS.NEW_ROOM_FORM,
            value: {isLoading: false},
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${policyReport.reportID}`,
            value: {
                isOptimisticReport: false,
            },
        },
    ];

    const parameters: AddWorkspaceRoomParams = {
        policyID: policyReport.policyID,
        reportName: policyReport.reportName,
        visibility: policyReport.visibility,
        reportID: policyReport.reportID,
        createdReportActionID: createdReportAction.reportActionID,
        writeCapability: policyReport.writeCapability,
        description: policyReport.description,
    };

    API.write(WRITE_COMMANDS.ADD_WORKSPACE_ROOM, parameters, {optimisticData, successData, failureData});
}

/**
 * @param reportID The reportID of the policy report (workspace room)
 */
// TODO: Refactor to use options object parameter to reduce parameter count. Refactor issue: https://github.com/Expensify/App/issues/66425
// eslint-disable-next-line @typescript-eslint/max-params
function navigateToConciergeChatAndDeleteReport(
    reportID: string | undefined,
    conciergeReportID: string | undefined,
    currentUserAccountID: number,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    reportOwnerPersonalDetail: OnyxEntry<PersonalDetails>,
    currentUserPersonalDetail: OnyxEntry<PersonalDetails>,
    conciergePersonalDetail: OnyxEntry<PersonalDetails>,
    shouldPopToTop = false,
    shouldDeleteChildReports = false,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
) {
    // Dismiss the current report screen and replace it with Concierge Chat
    if (shouldPopToTop) {
        Navigation.popToSidebar();
    } else {
        Navigation.goBack();
    }
    const personalDetails = buildPersonalDetailsList([reportOwnerPersonalDetail, currentUserPersonalDetail, conciergePersonalDetail]);
    navigateToConciergeChat({
        conciergeReportID,
        introSelected,
        currentUserAccountID,
        isSelfTourViewed,
        delegateAccountID,
        hasCompletedGuidedSetupFlow,
        shouldDismissModal: false,
        linkToOptions: {afterTransition: () => deleteReport(reportID, shouldDeleteChildReports)},
        conciergePersonalDetails: personalDetails,
    });
}

function cleanUpOptimisticPersonalDetailsForFailedChat(report: OnyxEntry<Report>, currentUserAccountID: number, optimisticPersonalDetails: OnyxEntry<PersonalDetailsList>) {
    const personalDetailsToRemove: PersonalDetailsList = {};

    for (const accountID of Object.keys(report?.participants ?? {}).map(Number)) {
        if (accountID === currentUserAccountID || !optimisticPersonalDetails?.[accountID]?.isOptimisticPersonalDetail) {
            continue;
        }
        personalDetailsToRemove[accountID] = null;
    }

    if (isEmptyObject(personalDetailsToRemove)) {
        return;
    }

    Onyx.update([PersonalDetailsUtils.buildPersonalDetailsUpdate(personalDetailsToRemove)]);
}

type ClearCreateChatErrorParams = {
    /** The report whose failed chat creation is being dismissed */
    report: OnyxEntry<Report>;

    /** The stored Concierge report ID, when the client already knows it */
    conciergeReportID: string | undefined;

    /** The user's onboarding choice, used when opening or creating the Concierge chat */
    introSelected: OnyxEntry<IntroSelected>;

    /** The account ID of the current user */
    currentUserAccountID: number;

    /** Whether the user has already viewed the self tour */
    isSelfTourViewed: boolean | undefined;

    /** Whether the user has completed the guided setup (onboarding) flow */
    hasCompletedGuidedSetupFlow: boolean | undefined;

    /** The report owner's personal details, included in the lookup list passed to navigateToConciergeChat */
    reportOwnerPersonalDetail: OnyxEntry<PersonalDetails>;

    /** The current user's personal details, included in the lookup list passed to navigateToConciergeChat */
    currentUserPersonalDetail: OnyxEntry<PersonalDetails>;

    /** Concierge's personal details, included in the lookup list passed to navigateToConciergeChat */
    conciergePersonalDetail: OnyxEntry<PersonalDetails>;

    /** Personal details used to identify optimistic records to remove after chat creation fails */
    optimisticPersonalDetails: OnyxEntry<PersonalDetailsList>;

    /** The accountID of the copilot acting on behalf of the current user, if any */
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number;
};

function clearCreateChatError({
    report,
    conciergeReportID,
    introSelected,
    currentUserAccountID,
    isSelfTourViewed,
    hasCompletedGuidedSetupFlow,
    reportOwnerPersonalDetail,
    currentUserPersonalDetail,
    conciergePersonalDetail,
    optimisticPersonalDetails,
    delegateAccountID,
}: ClearCreateChatErrorParams) {
    const metaData = getReportMetadata(report?.reportID);
    const isOptimisticReport = metaData?.isOptimisticReport;
    if (report?.errorFields?.createChat && !isOptimisticReport) {
        clearReportFieldKeyErrors(report.reportID, 'createChat');
        return;
    }

    if (report?.errorFields?.createChat && isOptimisticReport) {
        cleanUpOptimisticPersonalDetailsForFailedChat(report, currentUserAccountID, optimisticPersonalDetails);
    }

    navigateToConciergeChatAndDeleteReport(
        report?.reportID,
        conciergeReportID,
        currentUserAccountID,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        reportOwnerPersonalDetail,
        currentUserPersonalDetail,
        conciergePersonalDetail,
        undefined,
        true,
        delegateAccountID,
    );
}

/**
 * @param policyRoomReport The policy room report
 * @param policyRoomName The updated name for the policy room
 */
function updatePolicyRoomName(policyRoomReport: Report, policyRoomName: string) {
    const reportID = policyRoomReport.reportID;
    const previousName = policyRoomReport.reportName;

    // No change needed
    if (previousName === policyRoomName) {
        return;
    }

    const optimisticRenamedAction = buildOptimisticRenamedRoomReportAction(policyRoomName, previousName ?? '');

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName: policyRoomName,
                pendingFields: {
                    reportName: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
                errorFields: {
                    reportName: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticRenamedAction.reportActionID]: optimisticRenamedAction,
            },
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    reportName: null,
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[optimisticRenamedAction.reportActionID]: {pendingAction: null}},
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportName: previousName,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {[optimisticRenamedAction.reportActionID]: null},
        },
    ];

    const parameters: UpdatePolicyRoomNameParams = {
        reportID,
        policyRoomName,
        renamedRoomReportActionID: optimisticRenamedAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.UPDATE_POLICY_ROOM_NAME, parameters, {optimisticData, successData, failureData});
}

/**
 * @param reportID The reportID of the policy room.
 */
function clearPolicyRoomNameErrors(reportID: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        errorFields: {
            reportName: null,
        },
        pendingFields: {
            reportName: null,
        },
    });
}

function setIsComposerFullSize(reportID: string, isComposerFullSize: boolean) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}${reportID}`, isComposerFullSize);
}

/**
 * @param action the associated report action (optional)
 * @param isRemote whether or not this notification is a remote push notification
 * @param currentUserAccountID the current user's account ID
 */
function shouldShowReportActionNotification(
    reportID: string,
    topmostOneTransactionThreadReportID: string | undefined,
    currentUserAccountID: number,
    action: ReportAction | null = null,
    isRemote = false,
): boolean {
    const tag = isRemote ? '[PushNotification]' : '[LocalNotification]';
    const topmostReportID = Navigation.getFocusedReportId();

    // Due to payload size constraints, some push notifications may have their report action stripped
    // so we must double check that we were provided an action before using it in these checks.
    if (action && ReportActionsUtils.isDeletedAction(action)) {
        Log.info(`${tag} Skipping notification because the action was deleted`, false, {reportID, action});
        return false;
    }

    if (!isClientTheLeader()) {
        Log.info(`${tag} Skipping notification because this client is not the leader`);
        return false;
    }

    // We don't want to send a local notification if the user preference is daily, mute or hidden,
    // unless the action is explicitly marked as important for the current user (e.g. a payment they are owed).
    const isImportant = action ? ReportActionsUtils.isImportantForCurrentUser(action, currentUserAccountID) : false;
    const notificationPreference = getReportNotificationPreference(allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`]);
    if (!isImportant && notificationPreference !== CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS) {
        Log.info(`${tag} No notification because user preference is to be notified: ${notificationPreference}`);
        return false;
    }

    // If this comment is from the current user we don't want to parrot whatever they wrote back to them.
    if (action?.actorAccountID === currentUserAccountID) {
        Log.info(`${tag} No notification because comment is from the currently logged in user`);
        return false;
    }

    // If we are currently viewing this report do not show a notification.
    if (reportID === topmostReportID && Visibility.isVisible() && Visibility.hasFocus()) {
        Log.info(`${tag} No notification because it was a comment for the current report`);
        return false;
    }

    // If the report is a transaction thread and we are currently viewing the associated one-transaction report do no show a notification.
    if (reportID === topmostOneTransactionThreadReportID && Visibility.isVisible() && Visibility.hasFocus()) {
        Log.info(`${tag} No notification because the report is a transaction thread associated with the current one-transaction report`);
        return false;
    }

    const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!report || report?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
        Log.info(`${tag} No notification because the report does not exist or is pending deleted`, false);
        return false;
    }

    // If this notification was delayed and the user saw the message already, don't show it
    if (action && report?.lastReadTime && report.lastReadTime >= action.created) {
        Log.info(`${tag} No notification because the comment was already read`, false, {created: action.created, lastReadTime: report.lastReadTime});
        return false;
    }

    // If this is a whisper targeted to someone else, don't show it
    if (action && ReportActionsUtils.isWhisperActionTargetedToOthers(action, currentUserAccountID)) {
        Log.info(`${tag} No notification because the action is whispered to someone else`, false);
        return false;
    }

    if (action && ReportActionsUtils.isPushScopedToOthers(action, currentUserAccountID)) {
        Log.info(`${tag} No notification because the action is only meant for other accounts`, false);
        return false;
    }

    return true;
}

function showReportActionNotification(
    reportID: string,
    reportAction: ReportAction,
    topmostOneTransactionThreadReportID: string | undefined,
    currentUserAccountID: number,
    currentUserLogin: string,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    derivedReportName: string | undefined,
    derivedMovedFromReportName: string | undefined,
) {
    if (!shouldShowReportActionNotification(reportID, topmostOneTransactionThreadReportID, currentUserAccountID, reportAction)) {
        return;
    }

    Log.info('[LocalNotification] Creating notification');

    const localReportID = `${ONYXKEYS.COLLECTION.REPORT}${reportID}`;
    const report = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`];
    if (!report) {
        Log.hmmm("[LocalNotification] couldn't show report action notification because the report wasn't found", {localReportID, reportActionID: reportAction.reportActionID});
        return;
    }

    const onClick = () => close(() => navigateFromNotification(reportID));

    if (reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE) {
        const movedFromReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.FROM)}`];
        const movedToReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(reportAction, CONST.REPORT.MOVE_TYPE.TO)}`];
        LocalNotification.showModifiedExpenseNotification({
            report,
            reportAction,
            onClick,
            movedFromReport,
            movedToReport,
            currentUserAccountID,
            currentUserLogin,
            formatPhoneNumber,
            derivedMovedFromReportName,
        });
    } else {
        // Read the same COMMENT part that the notification body is built from
        const messageParts = Array.isArray(reportAction.message) ? reportAction.message : [reportAction.message];
        const commentHtml = messageParts.find((part) => part?.type === CONST.REPORT.MESSAGE.TYPE.COMMENT)?.html;
        const reportIDToName = buildReportIDToNameMap(allReports, getMentionedReportIDs(commentHtml));
        LocalNotification.showCommentNotification(report, reportAction, onClick, derivedReportName, formatPhoneNumber, reportIDToName);
    }

    notifyNewAction(reportID, undefined, reportAction.actorAccountID === currentUserAccountID, 'realtime');
}

/** Clear the errors associated with the IOUs of a given report. */
function clearIOUError(reportID: string | undefined) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {errorFields: {iou: null}});
}

function clearReportErrors(reportID: string | undefined) {
    if (!reportID) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {errors: null});
}

function doneCheckingPublicRoom() {
    Onyx.set(ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM, false);
}

function navigateToMostRecentReport(
    currentReport: OnyxEntry<Report>,
    conciergeReportID: string | undefined,
    currentUserAccountID: number,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    lastAccessedReportID?: string,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
) {
    if (lastAccessedReportID) {
        // Check if route exists for super wide RHP vs regular full screen report
        const topmostSuperWideRHP = Navigation.getTopmostSuperWideRHPReportID();

        if (lastAccessedReportID === topmostSuperWideRHP && !getIsNarrowLayout()) {
            Navigation.dismissToSuperWideRHP();
        } else {
            const lastAccessedReportRoute = ROUTES.REPORT_WITH_ID.getRoute(lastAccessedReportID);
            Navigation.goBack(lastAccessedReportRoute);
        }
    } else {
        const isChatThread = isChatThreadReportUtils(currentReport);

        // If it is not a chat thread we should call Navigation.goBack to pop the current route first before navigating to Concierge.
        if (!isChatThread) {
            Navigation.goBack();
        }

        navigateToConciergeChat({
            conciergeReportID,
            introSelected,
            currentUserAccountID,
            isSelfTourViewed,
            delegateAccountID,
            hasCompletedGuidedSetupFlow,
            conciergePersonalDetails: personalDetails,
            shouldDismissModal: false,
            linkToOptions: {forceReplace: true},
        });
    }
}

function getSearchThreadLeaveRoute(report: Report, activeRoute: string): Route | undefined {
    if (!isSearchTopmostFullScreenRoute() || !isChatThreadReportUtils(report) || !report.parentReportID || !report.parentReportActionID) {
        return undefined;
    }

    const parentBackTo = getSearchParamFromPath(activeRoute, 'backTo');
    const nestedBackTo = parentBackTo ? getSearchParamFromPath(parentBackTo, 'backTo') : undefined;

    return ROUTES.SEARCH_REPORT.getRoute({
        reportID: report.parentReportID,
        reportActionID: report.parentReportActionID,
        backTo: nestedBackTo ?? parentBackTo ?? undefined,
    });
}

function getMostRecentReportID(conciergeReportID: string | undefined, lastAccessedReportID?: string) {
    return lastAccessedReportID ?? conciergeReportID;
}

function joinRoom(report: OnyxEntry<Report>, currentUserAccountID: number) {
    if (!report) {
        return;
    }
    updateNotificationPreference(
        report.reportID,
        getReportNotificationPreference(report),
        getDefaultNotificationPreferenceForReport(report),
        currentUserAccountID,
        report.parentReportID,
        report.parentReportActionID,
    );
}

function leaveGroupChat(
    report: Report,
    shouldClearQuickAction: boolean,
    currentUserAccountID: number,
    conciergeReportID: string | undefined,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    lastAccessedReportID?: string,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
) {
    const reportID = report.reportID;
    // Use merge instead of set to avoid deleting the report too quickly, which could cause a brief "not found" page to appear.
    // The remaining parts of the report object will be removed after the API call is successful.
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                reportID: null,
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                participants: {
                    [currentUserAccountID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                    },
                },
            },
        },
    ];
    // Clean up any quick actions for the report we're leaving from
    if (shouldClearQuickAction) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
            value: null,
        });
    }

    // Ensure that any remaining data is removed upon successful completion, even if the server sends a report removal response.
    // This is done to prevent the removal update from lingering in the applyHTTPSOnyxUpdates function.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: null,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: report,
        },
    ];

    if (isSearchTopmostFullScreenRoute()) {
        Navigation.revealRouteBeforeDismissingModal(getReportRouteForCurrentContext({reportID}));
    } else {
        navigateToMostRecentReport(
            report,
            conciergeReportID,
            currentUserAccountID,
            introSelected,
            isSelfTourViewed,
            hasCompletedGuidedSetupFlow,
            personalDetails,
            lastAccessedReportID,
            delegateAccountID,
        );
    }
    API.write(WRITE_COMMANDS.LEAVE_GROUP_CHAT, {reportID}, {optimisticData, successData, failureData});
}

/** Leave a report by setting the state to submitted and closed */
function leaveRoom(
    report: Report,
    currentUserAccountID: number,
    conciergeReportID: string | undefined,
    introSelected: OnyxEntry<IntroSelected>,
    isSelfTourViewed: boolean | undefined,
    hasCompletedGuidedSetupFlow: boolean | undefined,
    personalDetails: OnyxEntry<PersonalDetailsList>,
    isWorkspaceMemberLeavingWorkspaceRoom = false,
    lastAccessedReportID?: string,
    // TODO: This will be made required once all callers thread the value. Refactor issue: https://github.com/Expensify/App/issues/66425
    delegateAccountID?: number,
) {
    const reportID = report.reportID;
    const isChatThread = isChatThreadReportUtils(report);
    const activeRoute = Navigation.getActiveRoute();

    // Pusher's leavingStatus should be sent earlier.
    // Place the broadcast before calling the LeaveRoom API to prevent a race condition
    // between Onyx report being null and Pusher's leavingStatus becoming true.
    broadcastUserIsLeavingRoom(reportID, currentUserAccountID);

    // If a workspace member is leaving a workspace room, they don't actually lose the room from Onyx.
    // Instead, their notification preference just gets set to "hidden".
    // Same applies for chat threads too
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value:
                isWorkspaceMemberLeavingWorkspaceRoom || isChatThread
                    ? {
                          participants: {
                              [currentUserAccountID]: {
                                  notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                              },
                          },
                      }
                    : {
                          reportID: null,
                          stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                          statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
                          participants: {
                              [currentUserAccountID]: {
                                  notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                              },
                          },
                      },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    if (isWorkspaceMemberLeavingWorkspaceRoom || isChatThread) {
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: {
                    [currentUserAccountID]: {
                        notificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN,
                    },
                },
            },
        });
    } else {
        // Use the Onyx.set method to remove all other key values except reportName to prevent showing the room name as random numbers after leaving it.
        // See https://github.com/Expensify/App/issues/55676 for more information.
        successData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {reportName: report.reportName},
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: report,
        },
    ];

    if (report.parentReportID && report.parentReportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`,
            value: {[report.parentReportActionID]: {childReportNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}},
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`,
            value: {[report.parentReportActionID]: {childReportNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.HIDDEN}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report.parentReportID}`,
            value: {
                [report.parentReportActionID]: {
                    childReportNotificationPreference: report?.participants?.[currentUserAccountID]?.notificationPreference ?? getDefaultNotificationPreferenceForReport(report),
                },
            },
        });
    }

    const parameters: LeaveRoomParams = {
        reportID,
    };

    API.write(WRITE_COMMANDS.LEAVE_ROOM, parameters, {optimisticData, successData, failureData});

    // Trip rooms appear directly in Search, so leaving should not open their parent workspace chat.
    if (isTripRoom(report) && isSearchTopmostFullScreenRoute()) {
        Navigation.dismissModal();
        return;
    }

    const searchThreadLeaveRoute = getSearchThreadLeaveRoute(report, activeRoute);
    if (searchThreadLeaveRoute) {
        Navigation.goBack(searchThreadLeaveRoute, {compareParams: false});
        return;
    }

    // If this is the leave action from a workspace room, simply dismiss the modal, i.e., allow the user to view the room and join again immediately.
    // If this is the leave action from a chat thread (even if the chat thread is in a room), do not allow the user to stay in the thread after leaving.
    if (isWorkspaceMemberLeavingWorkspaceRoom && !isChatThread) {
        Navigation.dismissModal();
        return;
    }
    // In other cases, the report is deleted and we should move the user to another report.
    navigateToMostRecentReport(
        report,
        conciergeReportID,
        currentUserAccountID,
        introSelected,
        isSelfTourViewed,
        hasCompletedGuidedSetupFlow,
        personalDetails,
        lastAccessedReportID,
        delegateAccountID,
    );
}

function buildInviteToRoomOnyxData(
    report: Report,
    inviteeEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    newAccountIDs: number[],
    newLogins: string[],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    const reportID = report.reportID;
    const reportMetadata = getReportMetadata(reportID);
    const isGroupChat = isGroupChatReportUtils(report);

    const defaultNotificationPreference = getDefaultNotificationPreferenceForReport(report);

    const inviteeEmails = Object.keys(inviteeEmailsToAccountIDs);
    // A missing account ID would be written into the participants map as an "undefined" key, so drop those
    // before any optimistic data is built. The emails are left untouched so the invite still reaches the
    // server, which reconciles the real account ID.
    const inviteeAccountIDs = Object.values(inviteeEmailsToAccountIDs).filter((accountID) => accountID != null);

    const participantsAfterInvitation = inviteeAccountIDs.reduce(
        (reportParticipants: Participants, accountID: number) => {
            const participant: ReportParticipant = {
                notificationPreference: defaultNotificationPreference,
                role: CONST.REPORT.ROLE.MEMBER,
            };
            // eslint-disable-next-line no-param-reassign
            reportParticipants[accountID] = participant;
            return reportParticipants;
        },
        {...report.participants},
    );

    const newPersonalDetailsOnyxData = PersonalDetailsUtils.getPersonalDetailsOnyxDataForOptimisticUsers(newLogins, newAccountIDs, formatPhoneNumber);
    const pendingChatMembers = getPendingChatMembers(inviteeAccountIDs, reportMetadata?.pendingChatMembers ?? [], CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD);

    const newParticipantAccountCleanUp = newAccountIDs.reduce<Record<number, null>>((participantCleanUp, newAccountID) => {
        // eslint-disable-next-line no-param-reassign
        participantCleanUp[newAccountID] = null;
        return participantCleanUp;
    }, {});

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA> | PersonalDetailsUtils.PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: participantsAfterInvitation,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers,
            },
        },
    ];
    optimisticData.push(...(newPersonalDetailsOnyxData.optimisticData ?? []));

    const successPendingChatMembers = reportMetadata?.pendingChatMembers
        ? reportMetadata?.pendingChatMembers?.filter(
              (pendingMember) => !(inviteeAccountIDs.includes(Number(pendingMember.accountID)) && pendingMember.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE),
          )
        : null;
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA> | PersonalDetailsUtils.PersonalDetailsOnyxUpdate> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: newParticipantAccountCleanUp,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers: successPendingChatMembers,
            },
        },
    ];
    successData.push(...(newPersonalDetailsOnyxData.finallyData ?? []));

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers:
                    pendingChatMembers.map((pendingChatMember) => {
                        if (!inviteeAccountIDs.includes(Number(pendingChatMember.accountID))) {
                            return pendingChatMember;
                        }
                        return {
                            ...pendingChatMember,
                            errors: getMicroSecondOnyxErrorWithTranslationKey('roomMembersPage.error.genericAdd'),
                        };
                    }) ?? null,
            },
        },
    ];

    return {optimisticData, successData, failureData, isGroupChat, inviteeEmails};
}

/** Invites people to a room */
function inviteToRoom(
    report: Report,
    inviteeEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    newAccountIDs: number[],
    newLogins: string[],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    const {optimisticData, successData, failureData, isGroupChat, inviteeEmails} = buildInviteToRoomOnyxData(report, inviteeEmailsToAccountIDs, newAccountIDs, newLogins, formatPhoneNumber);

    if (isGroupChat) {
        const parameters: InviteToGroupChatParams = {
            reportID: report.reportID,
            inviteeEmails,
            accountIDList: newAccountIDs.join(),
        };

        API.write(WRITE_COMMANDS.INVITE_TO_GROUP_CHAT, parameters, {optimisticData, successData, failureData});
        return;
    }

    const parameters: InviteToRoomParams = {
        reportID: report.reportID,
        inviteeEmails,
        accountIDList: newAccountIDs.join(),
    };

    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    API.write(WRITE_COMMANDS.INVITE_TO_ROOM, parameters, {optimisticData, successData, failureData});
}

/** Invites people to a room via concierge whisper */
function inviteToRoomAction(
    report: Report,
    ancestors: Ancestor[],
    inviteeEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    timezoneParam: Timezone,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
) {
    const inviteeEmails = Object.keys(inviteeEmailsToAccountIDs);

    addComment({
        report,
        notifyReportID: report.reportID,
        ancestors,
        text: inviteeEmails.map((login) => `@${login}`).join(' '),
        timezoneParam,
        currentUserAccountID,
        shouldPlaySound: false,
        delegateAccountID,
        // Passing conciergeReportID as undefined is intentional, this posts to the room, never the Concierge chat.
        conciergeReportID: undefined,
    });
}

function clearAddRoomMemberError(reportID: string, invitedAccountID: string) {
    const reportMetadata = getReportMetadata(reportID);
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        participants: {
            [invitedAccountID]: null,
        },
    });
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {
        pendingChatMembers: reportMetadata?.pendingChatMembers?.filter((pendingChatMember) => pendingChatMember.accountID !== invitedAccountID),
    });
    Onyx.update([PersonalDetailsUtils.buildPersonalDetailsUpdate({[invitedAccountID]: null})]);
}

function updateGroupChatMemberRoles(reportID: string, accountIDList: number[], role: ValueOf<typeof CONST.REPORT.ROLE>) {
    const memberRoles: Record<number, string> = {};
    const optimisticParticipants: Record<number, Partial<ReportParticipant>> = {};
    const successParticipants: Record<number, Partial<ReportParticipant>> = {};

    for (const accountID of accountIDList) {
        memberRoles[accountID] = role;
        optimisticParticipants[accountID] = {
            role,
            pendingFields: {
                role: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
            },
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
        };
        successParticipants[accountID] = {
            pendingFields: {
                role: null,
            },
            pendingAction: null,
        };
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {participants: optimisticParticipants},
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {participants: successParticipants},
        },
    ];
    const parameters: UpdateGroupChatMemberRolesParams = {reportID, memberRoles: JSON.stringify(memberRoles)};
    API.write(WRITE_COMMANDS.UPDATE_GROUP_CHAT_MEMBER_ROLES, parameters, {optimisticData, successData});
}

/** Invites people to a group chat */
function inviteToGroupChat(
    report: Report,
    inviteeEmailsToAccountIDs: InvitedEmailsToAccountIDs,
    newAccountIDs: number[],
    newLogins: string[],
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
) {
    inviteToRoom(report, inviteeEmailsToAccountIDs, newAccountIDs, newLogins, formatPhoneNumber);
}

/** Removes people from a room
 *  Please see https://github.com/Expensify/App/blob/main/README.md#Security for more details
 */
function removeFromRoom(report: Report, targetAccountIDs: number[]) {
    const reportID = report.reportID;
    const reportMetadata = getReportMetadata(reportID);

    const removeParticipantsData: Record<number, null> = {};
    for (const accountID of targetAccountIDs) {
        removeParticipantsData[accountID] = null;
    }
    const pendingChatMembers = getPendingChatMembers(targetAccountIDs, reportMetadata?.pendingChatMembers ?? [], CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
            },
        },
    ];

    // We need to add success data here since in high latency situations,
    // the OpenRoomMembersPage call has the chance of overwriting the optimistic data we set above.
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                participants: removeParticipantsData,
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`,
            value: {
                pendingChatMembers: reportMetadata?.pendingChatMembers ?? null,
            },
        },
    ];

    if (isGroupChatReportUtils(report)) {
        const parameters: RemoveFromGroupChatParams = {
            reportID,
            accountIDList: targetAccountIDs.join(),
        };
        API.write(WRITE_COMMANDS.REMOVE_FROM_GROUP_CHAT, parameters, {optimisticData, failureData, successData});
        return;
    }

    const parameters: RemoveFromRoomParams = {
        reportID,
        targetAccountIDs,
    };

    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    API.write(WRITE_COMMANDS.REMOVE_FROM_ROOM, parameters, {optimisticData, failureData, successData});
}

function removeFromGroupChat(report: Report, accountIDList: number[]) {
    removeFromRoom(report, accountIDList);
}

/**
 * @param reportIDToName - names of the rooms the report's remaining messages mention, so the new last message doesn't show them as #Hidden
 */
function optimisticReportLastData(
    reportID: string,
    currentUserAccountID: number,
    optimisticReportActions: Record<string, NullishDeep<ReportAction> | null> = {},
    canUserPerformWriteAction?: boolean,
    isReportArchived?: boolean,
    reportIDToName?: Record<string, string>,
) {
    const lastMessageText = getLastVisibleMessage(reportID, isReportArchived, optimisticReportActions, currentUserAccountID, reportIDToName).lastMessageText ?? '';
    const lastVisibleAction = ReportActionsUtils.getLastVisibleAction(reportID, canUserPerformWriteAction, optimisticReportActions, undefined, undefined, currentUserAccountID);
    return {
        lastMessageText,
        lastVisibleActionCreated: lastVisibleAction?.created ?? '',
        lastActorAccountID: lastMessageText ? lastVisibleAction?.actorAccountID : CONST.DEFAULT_NUMBER_ID,
    };
}

/** Flag a comment as offensive */
function flagComment(
    reportAction: OnyxEntry<ReportAction>,
    severity: string,
    originalReport: OnyxEntry<Report> | undefined,
    isOriginalReportArchived: boolean | undefined,
    currentUserAccountID: number,
    // Names of the rooms the report's messages mention, so the last message restored after hiding this one doesn't show them as #Hidden
    reportIDToName?: Record<string, string>,
) {
    const originalReportID = originalReport?.reportID;
    const message = ReportActionsUtils.getReportActionMessage(reportAction);

    if (!message || !reportAction) {
        return;
    }

    let updatedDecision: Decision;
    if (severity === CONST.MODERATION.FLAG_SEVERITY_SPAM || severity === CONST.MODERATION.FLAG_SEVERITY_INCONSIDERATE) {
        if (!message?.moderationDecision) {
            updatedDecision = {
                decision: CONST.MODERATION.MODERATOR_DECISION_PENDING,
            };
        } else {
            updatedDecision = message.moderationDecision;
        }
    } else if (severity === CONST.MODERATION.FLAG_SEVERITY_ASSAULT || severity === CONST.MODERATION.FLAG_SEVERITY_HARASSMENT) {
        updatedDecision = {
            decision: CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE,
        };
    } else {
        updatedDecision = {
            decision: CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE,
        };
    }

    const reportActionID = reportAction.reportActionID;

    const shouldHideMessage = (
        [CONST.MODERATION.FLAG_SEVERITY_HARASSMENT, CONST.MODERATION.FLAG_SEVERITY_ASSAULT, CONST.MODERATION.FLAG_SEVERITY_INTIMIDATION, CONST.MODERATION.FLAG_SEVERITY_BULLYING] as string[]
    ).includes(severity);

    const updatedMessage: Message = {
        ...message,
        moderationDecision: updatedDecision,
        ...(shouldHideMessage ? {translationKey: '', type: 'COMMENT', html: '', text: '', isEdited: true} : {}),
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                    message: [updatedMessage],
                },
            },
        },
    ];

    const canUserPerformWriteAction = canUserPerformWriteActionReportUtils(originalReport, isOriginalReportArchived);

    const optimisticLastReportData = optimisticReportLastData(
        originalReportID ?? String(CONST.DEFAULT_NUMBER_ID),
        currentUserAccountID,
        {
            [reportActionID]: {...reportAction, message: [updatedMessage], pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE},
        } as ReportActions,
        canUserPerformWriteAction,
        isOriginalReportArchived,
        reportIDToName,
    );

    const optimisticReport: Partial<Report> = {
        ...optimisticLastReportData,
    };

    if (shouldHideMessage) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`,
            value: optimisticReport,
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    ...reportAction,
                    pendingAction: null,
                },
            },
        },
    ];

    // Onyx.MERGE with a originalReport null value would delete the originalReport entry, so we skip the rollback entirely
    if (shouldHideMessage && originalReport) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`,
            value: originalReport,
        });
    }

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${originalReportID}`,
            value: {
                [reportActionID]: {
                    pendingAction: null,
                },
            },
        },
    ];

    const parameters: FlagCommentParams = {
        severity,
        reportActionID,
        // This check is to prevent flooding Concierge with test flags
        // If you need to test moderation responses from Concierge on dev, set this to false!
        isDevRequest: Environment.isDevelopment(),
    };

    API.write(WRITE_COMMANDS.FLAG_COMMENT, parameters, {optimisticData, successData, failureData});
}

/** Updates a given user's private notes on a report */
const updatePrivateNotes = (reportID: string, accountID: number, note: string) => {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                privateNotes: {
                    [accountID]: {
                        pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                        errors: null,
                        note,
                    },
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                privateNotes: {
                    [accountID]: {
                        pendingAction: null,
                        errors: null,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                privateNotes: {
                    [accountID]: {
                        errors: getMicroSecondOnyxErrorWithTranslationKey('privateNotes.error.genericFailureMessage'),
                    },
                },
            },
        },
    ];

    const parameters: UpdateReportPrivateNoteParams = {reportID, privateNotes: note};

    API.write(WRITE_COMMANDS.UPDATE_REPORT_PRIVATE_NOTE, parameters, {optimisticData, successData, failureData});
};

/** Fetches all the private notes for a given report */
function getReportPrivateNote(reportID: string | undefined, session: OnyxEntry<Session>) {
    if (isAnonymousUser(session)) {
        return;
    }

    if (!reportID) {
        return;
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingPrivateNotes: true,
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingPrivateNotes: false,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingPrivateNotes: false,
            },
        },
    ];

    const parameters: GetReportPrivateNoteParams = {reportID};

    API.read(READ_COMMANDS.GET_REPORT_PRIVATE_NOTE, parameters, {optimisticData, successData, failureData});
}

type CompleteOnboardingProps = {
    engagementChoice: OnboardingPurpose;
    onboardingMessage: OnboardingMessage;
    firstName?: string;
    lastName?: string;
    adminsChatReportID?: string;
    onboardingPolicyID?: string;
    paymentSelected?: string;
    companySize?: OnboardingCompanySize;
    userReportedIntegration?: OnboardingAccounting;
    userReportedIntegrationName?: string;
    wasInvited?: boolean;
    selectedInterestedFeatures?: string[];
    isInvitedAccountant?: boolean;
    onboardingPurposeSelected?: OnboardingPurpose;
    personalTrackGoal?: string;
    shouldWaitForRHPVariantInitialization?: boolean;
    introSelected: OnyxEntry<IntroSelected>;
    isSelfTourViewed: boolean | undefined;
    /** The concierge chat report, looked up by ONYXKEYS.CONCIERGE_REPORT_ID. */
    conciergeChat: OnyxEntry<Report>;
    /** The admins chat report, looked up by ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID. */
    adminsChatReport?: OnyxEntry<Report>;
    /** The self-DM report, looked up by ONYXKEYS.SELF_DM_REPORT_ID. */
    selfDMReport?: OnyxEntry<Report>;
    /** Whether onboarding is handled outside the Concierge DM, so no message, tasks, or sign-off should be posted there. */
    shouldSkipConciergeOnboarding?: boolean;
    /** The domain of the user's company, used by the join-workspace onboarding tasks. */
    companyDomain?: string;
    /** The user's work email, used by the join-workspace onboarding tasks. */
    workEmail?: string;
    /** The account ID of the current user, used to build the onboarding Onyx data. */
    currentUserAccountID: number;
    /** AccountID of the delegate acting on behalf of the current user */
    delegateAccountID: number | undefined;
};

async function completeOnboarding({
    engagementChoice,
    onboardingMessage,
    firstName = '',
    lastName = '',
    adminsChatReportID,
    onboardingPolicyID,
    paymentSelected,
    companySize,
    userReportedIntegration,
    userReportedIntegrationName,
    wasInvited,
    selectedInterestedFeatures,
    isInvitedAccountant,
    onboardingPurposeSelected,
    personalTrackGoal,
    shouldWaitForRHPVariantInitialization = false,
    introSelected,
    isSelfTourViewed,
    conciergeChat,
    adminsChatReport,
    selfDMReport,
    shouldSkipConciergeOnboarding,
    companyDomain,
    workEmail,
    currentUserAccountID,
    delegateAccountID,
}: CompleteOnboardingProps) {
    const onboardingData = prepareOnboardingOnyxData({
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
        conciergeChat,
        adminsChatReport,
        selfDMReport,
        shouldSkipConciergeOnboarding,
        companyDomain,
        workEmail,
        currentUserAccountID,
        delegateAccountID,
    });
    if (!onboardingData) {
        return;
    }

    const {optimisticData, successData, failureData, guidedSetupData, actorAccountID, selfDMParameters, optimisticConciergeReportActionID} = onboardingData;

    const parameters: CompleteGuidedSetupParams = {
        engagementChoice,
        firstName,
        lastName,
        actorAccountID,
        guidedSetupData: JSON.stringify(guidedSetupData),
        paymentSelected,
        companySize,
        userReportedIntegration,
        userReportedIntegrationName,
        policyID: onboardingPolicyID,
        selfDMReportID: selfDMParameters.reportID,
        selfDMCreatedReportActionID: selfDMParameters.createdReportActionID,
        optimisticConciergeReportActionID,
        selectedInterestedFeatures: selectedInterestedFeatures && selectedInterestedFeatures.length > 0 ? JSON.stringify(selectedInterestedFeatures) : undefined,
        personalTrackGoal,
    };

    // Side-effect requests are never queued or retried, so offline we fall through to API.write.
    // Checked twice because waitForWrites also resolves when the connection drops mid-wait.
    if (shouldWaitForRHPVariantInitialization && !isOfflineNetwork()) {
        // Wait for the workspace to be created before completing the guided setup
        await waitForWrites(SIDE_EFFECT_REQUEST_COMMANDS.COMPLETE_GUIDED_SETUP);

        if (!isOfflineNetwork()) {
            // We need to access the nvp_onboardingRHPVariant directly from the response to redirect the user to the correct page
            markOnboardingCompletedByThisClient();
            // eslint-disable-next-line rulesdir/no-api-side-effects-method
            return API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.COMPLETE_GUIDED_SETUP, parameters, {optimisticData, successData, failureData});
        }
    }

    markOnboardingCompletedByThisClient();
    // API calls are not chained in this case
    // eslint-disable-next-line rulesdir/no-multiple-api-calls
    return API.write(WRITE_COMMANDS.COMPLETE_GUIDED_SETUP, parameters, {optimisticData, successData, failureData});
}

/**
 * Extracts the onboarding RHP variant directly from the completeOnboarding API response
 * to avoid a race condition where the Onyx callback hasn't fired yet when navigateAfterOnboarding is called.
 */
function extractRHPVariantFromResponse(response: Awaited<ReturnType<typeof completeOnboarding>>): OnboardingRHPVariant | undefined {
    const raw: unknown = response?.onyxData?.find((update) => (update.key as string) === ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT)?.value;
    return typeof raw === 'string' ? Object.values(CONST.ONBOARDING_RHP_VARIANT).find((v) => v === raw) : undefined;
}

/** Loads necessary data for rendering the RoomMembersPage */
function openRoomMembersPage(reportID: string) {
    const parameters: OpenRoomMembersPageParams = {reportID};

    API.read(READ_COMMANDS.OPEN_ROOM_MEMBERS_PAGE, parameters);
}

/** Loads the report's history and upcoming steps for the ReportHistoryPage */
function openReportStatusPage(reportID: string) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingReportStatus: true,
            },
        },
    ];

    const finallyData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`,
            value: {
                isLoadingReportStatus: false,
            },
        },
    ];

    const parameters: OpenReportStatusPageParams = {reportID};

    API.read(READ_COMMANDS.OPEN_REPORT_STATUS_PAGE, parameters, {optimisticData, finallyData});
}

/**
 * Checks if there are any errors in the private notes for a given report
 *
 * @returns Returns true if there are errors in any of the private notes on the report
 */
function hasErrorInPrivateNotes(report: OnyxEntry<Report>): boolean {
    const privateNotes = report?.privateNotes ?? {};
    return Object.values(privateNotes).some((privateNote) => !isEmpty(privateNote.errors));
}

/** Clears all errors associated with a given private note */
function clearPrivateNotesError(reportID: string, accountID: number) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {privateNotes: {[accountID]: {errors: null}}});
}

/**
 * Saves the private notes left by the user as they are typing. By saving this data the user can switch between chats, close
 * tab, refresh etc without worrying about loosing what they typed out.
 */
function savePrivateNotesDraft(reportID: string, note: string) {
    Onyx.merge(`${ONYXKEYS.COLLECTION.PRIVATE_NOTES_DRAFT}${reportID}`, note);
}

function searchForReports(isOffline: boolean, searchInput: string, policyID?: string, isUserSearch = false) {
    const searchLoadingKey = isUserSearch ? ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS : ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS;
    // We do not try to make this request while offline because it sets a loading indicator optimistically
    if (isOffline) {
        Onyx.set(searchLoadingKey, false);
        return;
    }

    const successData: Array<OnyxUpdate<typeof searchLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: searchLoadingKey,
            value: false,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof searchLoadingKey>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: searchLoadingKey,
            value: false,
        },
    ];

    const searchForRoomToMentionParams: SearchForRoomsToMentionParams = {query: searchInput.toLowerCase(), policyID};
    const searchForReportsOrUsersParams: SearchForReportsParams | SearchForUsersParams = {searchInput: searchInput.toLowerCase(), canCancel: true};
    const searchInServerCommand = isUserSearch ? READ_COMMANDS.SEARCH_FOR_USERS : READ_COMMANDS.SEARCH_FOR_REPORTS;

    // We want to cancel all pending SearchForReports API calls before making another one
    if (!policyID) {
        HttpUtils.cancelPendingRequests(searchInServerCommand);
    }

    API.read(policyID ? READ_COMMANDS.SEARCH_FOR_ROOMS_TO_MENTION : searchInServerCommand, policyID ? searchForRoomToMentionParams : searchForReportsOrUsersParams, {
        successData,
        failureData,
    });
}

function performServerSearch(searchInput: string, policyID?: string, isUserSearch = false) {
    const searchLoadingKey = isUserSearch ? ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS : ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS;
    // We are not getting isOffline from components as useEffect change will re-trigger the search on network change
    const isOffline = isOfflineNetwork();

    if (!policyID && !isUserSearch) {
        Onyx.set(ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS, null);
    }

    if (isOffline || !searchInput.trim().length) {
        Onyx.set(searchLoadingKey, false);
        return;
    }

    // Why not set this in optimistic data? It won't run until the API request happens and while the API request is debounced
    // we want to show the loading state right away. Otherwise, we will see a flashing UI where the client options are sorted and
    // tell the user there are no options, then we start searching, and tell them there are no options again.
    Onyx.set(searchLoadingKey, true);
    searchForReports(isOffline, searchInput, policyID, isUserSearch);
}

function searchInServer(searchInput: string, policyID?: string) {
    performServerSearch(searchInput, policyID);
}

function searchUserInServer(searchInput: string) {
    performServerSearch(searchInput, undefined, true);
}

function updateLastVisitTime(reportID: string) {
    if (!isValidReportIDFromPath(reportID)) {
        return;
    }
    Onyx.merge(ONYXKEYS.REPORT_LAST_VISIT_TIMES, {[reportID]: DateUtils.getDBTime()});
}

function updateLoadingInitialReportAction(reportID: string | undefined, isLoadingInitialReportActions = false) {
    if (!isValidReportIDFromPath(reportID)) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isLoadingInitialReportActions});
}

/**
 * Marks a report's initial actions as loaded without a server round-trip. Used for optimistic reports whose local
 * actions are the complete truth (openReport is intentionally never called for them), so the RAM-only loading state
 * can be reconstructed after an app restart drops the stamp written at creation. Also used in a tab that isn't the
 * leader, once the leader tab has finished this tab's OpenReport.
 */
function markLocalReportActionsAsLoaded(reportID: string | undefined) {
    if (!isValidReportIDFromPath(reportID)) {
        return;
    }
    Onyx.merge(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${reportID}`, {isLoadingInitialReportActions: false, hasOnceLoadedReportActions: true});
}

/**
 * Removes OpenReport results nobody picked up, such as the ones a single tab writes with no other tab waiting.
 * Only old ones go: a fresh result may still be on its way to a waiting tab through shared storage.
 */
function clearExpiredOpenReportResults() {
    // We use connectWithoutView for a one-time read at startup, since Onyx.get is only allowed in components, pages and hooks, and nothing renders this.
    const connection = Onyx.connectWithoutView({
        key: ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT,
        callback: (results) => {
            connection.unsubscribe();
            const now = Date.now();
            for (const result of Object.values(results)) {
                if (!result || now - result.created < OPEN_REPORT_RESULT_MAX_AGE_MS) {
                    continue;
                }
                Onyx.set(`${ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT}${result.id}`, null);
            }
        },
    });
}

function setNewRoomFormLoading(isLoading = true) {
    Onyx.merge(`${ONYXKEYS.FORMS.NEW_ROOM_FORM}`, {isLoading});
}

function clearNewRoomFormError() {
    return Onyx.set(ONYXKEYS.FORMS.NEW_ROOM_FORM, {
        isLoading: false,
        errorFields: null,
        errors: null,
        [INPUT_IDS.ROOM_NAME]: '',
        [INPUT_IDS.REPORT_DESCRIPTION]: '',
        [INPUT_IDS.POLICY_ID]: '',
        [INPUT_IDS.WRITE_CAPABILITY]: '',
        [INPUT_IDS.VISIBILITY]: '',
    });
}

/**
 * Builds optimistic and failure rollback data for adding invitees to a report's participants.
 * Skips IDs that already exist in participants to avoid overwriting their settings.
 * On failure, only nulls out the newly added keys so Onyx removes them without overwriting
 * concurrent participant changes.
 */
function buildParticipantsInviteData(
    targetReport: OnyxEntry<Report>,
    inviteeAccountIDs: number[],
): {optimistic: Pick<Report, 'participants'>; failure: {participants: Record<number, null>}} | undefined {
    if (!targetReport || inviteeAccountIDs.length === 0) {
        return undefined;
    }

    const defaultPref = getDefaultNotificationPreferenceForReport(targetReport);
    const participantsAfterInvitation = inviteeAccountIDs.reduce(
        (acc: Participants, accountID: number) => {
            if (accountID in (targetReport.participants ?? {})) {
                return acc;
            }

            acc[accountID] = {
                notificationPreference: defaultPref,
                role: CONST.REPORT.ROLE.MEMBER,
            };
            return acc;
        },
        {...targetReport.participants},
    );

    const rollback: Record<number, null> = {};
    for (const accountID of inviteeAccountIDs) {
        if (!(accountID in (targetReport.participants ?? {}))) {
            rollback[accountID] = null;
        }
    }

    return {
        optimistic: {participants: participantsAfterInvitation},
        failure: {participants: rollback},
    };
}

function resolveActionableMentionWhisper(
    report: OnyxEntry<Report>,
    reportAction: OnyxEntry<ReportAction>,
    resolution: ValueOf<typeof CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION> | ValueOf<typeof CONST.REPORT.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER>,
    isReportArchived: boolean | undefined,
    currentUserAccountID: number,
    parentReport?: OnyxEntry<Report>,
    // Names of the rooms the report's messages mention, so the last message restored after resolving the whisper doesn't show them as #Hidden
    reportIDToName?: Record<string, string>,
) {
    const reportID = report?.reportID;
    if (!reportAction || !reportID) {
        return;
    }

    const message = ReportActionsUtils.getReportActionMessage(reportAction);
    if (!message) {
        return;
    }

    const updatedMessage: Message = {
        ...message,
        resolution,
    };

    const optimisticReportActions = {
        [reportAction.reportActionID]: {
            originalMessage: {
                resolution,
            },
        },
    };

    const reportUpdateDataWithPreviousLastMessage = getReportLastMessage(reportID, isReportArchived, optimisticReportActions, currentUserAccountID, reportIDToName);

    const reportUpdateDataWithCurrentLastMessage = {
        lastMessageText: report.lastMessageText,
        lastVisibleActionCreated: report.lastVisibleActionCreated,
        lastActorAccountID: report.lastActorAccountID,
    };

    // When the resolution is 'invited', optimistically add the invited users to report.participants
    // so the members list updates immediately without waiting for the server response.
    const isInviteResolution = resolution === CONST.REPORT.ACTIONABLE_MENTION_WHISPER_RESOLUTION.INVITE;
    const originalMessage = ReportActionsUtils.isActionableMentionWhisper(reportAction) ? ReportActionsUtils.getOriginalMessage(reportAction) : undefined;
    const inviteeAccountIDs = isInviteResolution ? (originalMessage?.inviteeAccountIDs ?? []) : [];

    const participantsInviteData = isInviteResolution && report ? buildParticipantsInviteData(report, inviteeAccountIDs) : undefined;
    const participantsOptimisticData = participantsInviteData?.optimistic;
    const participantsFailureData = participantsInviteData?.failure;

    // When the action belongs to a child report (e.g. a one-transaction thread), also update
    // the parent report's participants so the members list the user is viewing updates immediately.
    // When parentReport is the same as the current report (e.g. viewing a transaction thread directly),
    // fall back to the report's parentReportID to find the actual ancestor (IOU/expense/invoice report).
    const isParentReportDifferent = !!parentReport?.reportID && parentReport.reportID !== reportID;
    let parentInviteData = isInviteResolution && isParentReportDifferent ? buildParticipantsInviteData(parentReport, inviteeAccountIDs) : undefined;
    if (!parentInviteData && isInviteResolution && report?.parentReportID && report.parentReportID !== reportID) {
        const ancestorReport = allReports?.[`${ONYXKEYS.COLLECTION.REPORT}${report.parentReportID}`];
        if (ancestorReport && (isMoneyRequestReport(ancestorReport) || isInvoiceReport(ancestorReport))) {
            parentInviteData = buildParticipantsInviteData(ancestorReport, inviteeAccountIDs);
        }
    }
    let parentReportIDForUpdate: string | undefined;
    if (parentInviteData) {
        parentReportIDForUpdate = isParentReportDifferent ? parentReport.reportID : report?.parentReportID;
    }
    const parentParticipantsOptimisticData = parentInviteData?.optimistic;
    const parentParticipantsFailureData = parentInviteData?.failure;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    message: [updatedMessage],
                    originalMessage: {
                        resolution,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                ...reportUpdateDataWithPreviousLastMessage,
                ...participantsOptimisticData,
            },
        },
    ];

    if (parentParticipantsOptimisticData && parentReportIDForUpdate) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReportIDForUpdate}`,
            value: parentParticipantsOptimisticData,
        });
    }

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    message: [message],
                    originalMessage: {
                        resolution: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                ...reportUpdateDataWithCurrentLastMessage, // revert back to the current report last message data in case of failure
                ...participantsFailureData,
            },
        },
    ];

    if (parentParticipantsFailureData && parentReportIDForUpdate) {
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${parentReportIDForUpdate}`,
            value: parentParticipantsFailureData,
        });
    }

    const parameters: ResolveActionableMentionWhisperParams = {
        reportActionID: reportAction.reportActionID,
        resolution,
    };

    if (isInviteResolution && originalMessage?.inviteeEmails?.length) {
        // inviteeEmails[i] pairs with inviteeAccountIDs[i] (parallel arrays from the backend whisper). Forward
        // only invitees not already in the room — the same skip-existing test as buildParticipantsInviteData
        // above — so a stale whisper doesn't re-invite a member; an email with no accountID (new user) is kept.
        const inviteeEmailsToInvite = originalMessage.inviteeEmails.filter((email, index) => {
            const inviteeAccountID = inviteeAccountIDs.at(index);
            return inviteeAccountID === undefined || !(inviteeAccountID in (report?.participants ?? {}));
        });
        if (inviteeEmailsToInvite.length > 0) {
            parameters.reportID = reportID;
            parameters.inviteeEmails = inviteeEmailsToInvite;
        }
    }

    API.write(WRITE_COMMANDS.RESOLVE_ACTIONABLE_MENTION_WHISPER, parameters, {optimisticData, failureData});
}

function resolveActionableMentionConfirmWhisper(
    report: OnyxEntry<Report>,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER>,
    resolution: ValueOf<typeof CONST.REPORT.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER>,
    isReportArchived: boolean,
    currentUserAccountID: number,
    // Names of the rooms the report's messages mention, so the last message restored after resolving the whisper doesn't show them as #Hidden
    reportIDToName?: Record<string, string>,
) {
    resolveActionableMentionWhisper(report, reportAction, resolution, isReportArchived, currentUserAccountID, undefined, reportIDToName);
}

function resolveActionableReportMentionWhisper(
    report: OnyxEntry<Report>,
    reportAction: OnyxEntry<ReportAction>,
    resolution: ValueOf<typeof CONST.REPORT.ACTIONABLE_REPORT_MENTION_WHISPER_RESOLUTION>,
    isReportArchived: boolean | undefined,
    currentUserAccountID: number,
    // Names of the rooms the report's messages mention, so the last message restored after resolving the whisper doesn't show them as #Hidden
    reportIDToName?: Record<string, string>,
) {
    const reportId = report?.reportID;
    if (!reportAction || !reportId) {
        return;
    }

    const optimisticReportActions = {
        [reportAction.reportActionID]: {
            originalMessage: {
                resolution,
            },
        },
    };

    const reportUpdateDataWithPreviousLastMessage = getReportLastMessage(reportId, isReportArchived, optimisticReportActions, currentUserAccountID, reportIDToName);

    const reportUpdateDataWithCurrentLastMessage = {
        lastMessageText: report.lastMessageText,
        lastVisibleActionCreated: report.lastVisibleActionCreated,
        lastActorAccountID: report.lastActorAccountID,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportId}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {
                        resolution,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportId}`,
            value: reportUpdateDataWithPreviousLastMessage,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportId}`,
            value: {
                [reportAction.reportActionID]: {
                    originalMessage: {
                        resolution: null,
                    },
                },
            },
        },
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportId}`,
            value: reportUpdateDataWithCurrentLastMessage, // revert back to the current report last message data in case of failure
        },
    ];

    const parameters: ResolveActionableReportMentionWhisperParams = {
        reportActionID: reportAction.reportActionID,
        resolution,
    };

    API.write(WRITE_COMMANDS.RESOLVE_ACTIONABLE_REPORT_MENTION_WHISPER, parameters, {optimisticData, failureData});
}

function dismissTrackExpenseActionableWhisper(reportID: string | undefined, reportAction: OnyxEntry<ReportAction>): void {
    const isArrayMessage = Array.isArray(reportAction?.message);
    const message = ReportActionsUtils.getReportActionMessage(reportAction);
    if (!message || !reportAction || !reportID) {
        return;
    }

    const updatedMessage: Message = {
        ...message,
        resolution: CONST.REPORT.ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION.NOTHING,
    };

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    message: isArrayMessage ? [updatedMessage] : updatedMessage,
                    originalMessage: {
                        resolution: CONST.REPORT.ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION.NOTHING,
                    },
                },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [reportAction.reportActionID]: {
                    message: [message],
                    originalMessage: {
                        resolution: null,
                    },
                },
            },
        },
    ];

    const params = {
        reportActionID: reportAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.DISMISS_TRACK_EXPENSE_ACTIONABLE_WHISPER, params, {optimisticData, failureData});
}

function setGroupDraft(newGroupDraft: Partial<NewGroupChatDraft>) {
    Onyx.merge(ONYXKEYS.NEW_GROUP_CHAT_DRAFT, newGroupDraft);
}

function exportToIntegration(reportID: string, connectionName: ConnectionName, policy: OnyxEntry<Policy>) {
    // The server stamps the outcome with its own clock, so the start is too, or a device running ahead would sort the outcome first
    const action = {...buildOptimisticExportIntegrationAction(connectionName, false, getExportLabelForConnection(connectionName, policy)), created: getServerAnchoredDBTime()};
    const optimisticReportActionID = action.reportActionID;

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: action,
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        },
    ];

    const params = {
        reportIDList: reportID,
        connectionName,
        type: 'MANUAL',
        optimisticReportActions: JSON.stringify({
            [reportID]: optimisticReportActionID,
        }),
    } satisfies ReportExportParams;

    API.write(WRITE_COMMANDS.REPORT_EXPORT, params, {optimisticData, failureData});
}

type FailedExportReport = {
    reportID: string;
    reportActions?: OnyxEntry<ReportActions>;
    isExportPending?: boolean;
};

async function fetchReportNames(reportIDs: string[]): Promise<Record<string, string>> {
    if (!reportIDs.length) {
        return {};
    }

    try {
        // eslint-disable-next-line rulesdir/no-api-side-effects-method -- Get returns report names outside onyxData.
        const response = await API.makeRequestWithSideEffects(SIDE_EFFECT_REQUEST_COMMANDS.GET_REPORT_NAMES, {
            returnValueList: 'reportNames',
            reportIDList: reportIDs.join(','),
        });
        return response?.reportNames ?? {};
    } catch {
        // The picker still works with report IDs when names cannot be loaded.
        return {};
    }
}

/**
 * Retry failed reports listed in the workspace alert, including those the client has yet to load.
 *
 * Keep the retry status with the workspace alert so feedback stays in the room where the admin started the retry.
 */
function reExportFailedReports(reports: FailedExportReport[], connectionName: ConnectionName, adminsRoomReportID: string, reportActionID: string, exportLabel: string) {
    const reportIDs = reports.filter(({reportActions, isExportPending}) => !isExportPending && !isExportInProgress(reportActions)).map(({reportID}) => reportID);
    if (!reportIDs.length) {
        return false;
    }

    const optimisticReportActions: Record<string, string> = {};
    const retryStateKey = `${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${adminsRoomReportID}` as const;
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: retryStateKey,
            value: {exportRetryByActionID: {[reportActionID]: {isLoading: true, hasError: false}}},
        },
    ];
    const failureData: typeof optimisticData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: retryStateKey,
            value: {exportRetryByActionID: {[reportActionID]: {isLoading: false, hasError: true}}},
        },
    ];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: retryStateKey,
            value: {exportRetryByActionID: {[reportActionID]: null}},
        },
    ];

    const exportStartedAt = getServerAnchoredDBTime();
    for (const reportID of reportIDs) {
        const action = {...buildOptimisticExportIntegrationAction(connectionName, false, exportLabel), created: exportStartedAt};
        const optimisticReportActionID = action.reportActionID;
        optimisticReportActions[reportID] = optimisticReportActionID;

        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {
                    [optimisticReportActionID]: action,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    pendingFields: {
                        export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
        );

        failureData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {
                    [optimisticReportActionID]: null,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
                value: {
                    pendingFields: {
                        export: null,
                    },
                },
            },
        );
    }

    const params = {
        reportIDList: reportIDs,
        connectionName,
        type: 'MANUAL',
        optimisticReportActions: JSON.stringify(optimisticReportActions),
    } satisfies ReportExportParams;

    API.write(WRITE_COMMANDS.REPORT_EXPORT, params, {optimisticData, successData, failureData});
    return true;
}

/** A report to mark as exported, with the export state it had before, so a failed request can restore it */
type ReportToMarkAsExported = Pick<Report, 'reportID' | 'isExportedToIntegration'>;

function markAsManuallyExported(reports: ReportToMarkAsExported[], connectionName: ConnectionName, policy: OnyxEntry<Policy>) {
    const label = getExportLabelForConnection(connectionName, policy);

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const reportData: Array<{reportID: string; label: string; optimisticReportActionID: string}> = [];

    for (const {reportID, isExportedToIntegration: previousExportedValue} of reports) {
        const action = buildOptimisticExportIntegrationAction(connectionName, true, label);
        const optimisticReportActionID = action.reportActionID;

        reportData.push({
            reportID,
            label,
            optimisticReportActionID,
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: action,
            },
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    export: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                },
                isExportedToIntegration: true,
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: {
                    pendingAction: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
            value: {
                [optimisticReportActionID]: {
                    errors: getMicroSecondOnyxErrorWithTranslationKey('common.genericErrorMessage'),
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    export: null,
                },
                isExportedToIntegration: previousExportedValue,
            },
        });
    }

    const params = {
        markedManually: true,
        data: JSON.stringify(reportData),
    } satisfies MarkAsExportedParams;

    API.write(WRITE_COMMANDS.MARK_AS_EXPORTED, params, {optimisticData, successData, failureData});
}

function exportReportToCSV({reportID, transactionIDList}: ExportReportCSVParams, onDownloadFailed: () => void, translate: LocalizedTranslate, reportTransactions: Transaction[]) {
    let reportIDParam = reportID;
    const allReportTransactions = reportTransactions.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const allTransactionIDs = allReportTransactions.map((transaction) => transaction.transactionID);
    if (allTransactionIDs.length !== transactionIDList.length) {
        reportIDParam = '-1';
    }
    const finalParameters = enhanceParameters(WRITE_COMMANDS.EXPORT_REPORT_TO_CSV, {
        reportID: reportIDParam,
        transactionIDList,
    });

    const formData = buildDownloadFormData(ApiUtils.getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV}), finalParameters);

    fileDownload(
        translate,
        ApiUtils.getCommandURL({command: WRITE_COMMANDS.EXPORT_REPORT_TO_CSV}),
        getExportFileName(translate('export.basicExport'), rand64()),
        '',
        false,
        formData,
        CONST.NETWORK.METHOD.POST,
        onDownloadFailed,
        undefined,
        false,
    );
}

/**
 * Validates a Submit-via-PDF secure access link. On success the backend adds the viewer to the workspace, shares the
 * report with them, and sets them as the report manager; the report then loads normally. On failure the viewer keeps
 * no access and falls through to the standard "Hmm… not there" 404 (handled by ReportNotFoundGuard).
 */
function joinReportViaSecureLink(reportID: string, secureKey: string) {
    // On failure (expired/invalid/single-use-consumed link) mark the report not-found. ReportFetchHandler defers the
    // normal openReport while the secureKey is on the route, so this failure signal is what releases that gate and
    // lets the report fall through to the standard "Hmm… not there" 404 instead of loading forever.
    // Clear the flag on start and on success so a retry, or the report later becoming accessible via a normal path,
    // is never latched to a stale 404 from a previous failed attempt.
    const clearNotFoundData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                errorFields: {
                    notFound: null,
                },
            },
        },
    ];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                errorFields: {
                    notFound: getMicroSecondOnyxErrorWithTranslationKey('notFound.noAccess'),
                },
            },
        },
    ];
    API.write(WRITE_COMMANDS.JOIN_REPORT_VIA_SECURE_LINK, {reportID, secureKey}, {optimisticData: clearNotFoundData, successData: clearNotFoundData, failureData});
}

async function exportReportToPDF({reportID}: ExportReportPDFParams) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME>> = [
        {
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${reportID}`,
            value: null,
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME}${reportID}`,
            value: 'error',
        },
    ];
    const params = {
        reportID,
    } satisfies ExportReportPDFParams;

    return API.write(WRITE_COMMANDS.EXPORT_REPORT_TO_PDF, params, {optimisticData, failureData});
}

/** Emails the report to the given login and gives them access to it. */
function shareReport(reportID: string, shareToLogin: string) {
    const params = {
        reportID,
        shareToEmail: addSMSDomainIfPhoneNumber(shareToLogin),
        // The shared expense report is read-only for the recipient, so they only get read access
        permissions: CONST.REPORT.PERMISSIONS.READ,
    } satisfies ShareReportParams;

    API.write(WRITE_COMMANDS.SHARE_REPORT, params);
}

function downloadReportPDF(fileName: string, reportName: string, translate: LocalizedTranslate, currentUserLogin: string, encryptedAuthToken: string) {
    const baseURL = getOldDotURLFromEnvironment(environment);
    const downloadFileName = `${reportName}.pdf`;
    setDownload(fileName, true);
    const pdfURL = buildSecureDownloadURL({baseURL, secureType: CONST.SECURE_DOWNLOAD_TYPE.PDF_REPORT, fileName, downloadName: downloadFileName, email: currentUserLogin});
    fileDownload(translate, addEncryptedAuthTokenToURL(pdfURL, encryptedAuthToken, true), downloadFileName, '', Browser.isMobileSafari()).then(() => setDownload(fileName, false));
}

// A newer deletion cancels this so a stale clear can't wipe its URL.
let pendingDeleteTransactionNavigateBackUrlClear: {cancel: () => void} | undefined;

function setDeleteTransactionNavigateBackUrl(url: string) {
    pendingDeleteTransactionNavigateBackUrlClear?.cancel();
    pendingDeleteTransactionNavigateBackUrlClear = undefined;
    Onyx.set(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL, url);
}

function clearDeleteTransactionNavigateBackUrl() {
    Onyx.merge(ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL, null);
}

function clearDeleteTransactionNavigateBackUrlAfterTransitions(shouldClear: () => Promise<boolean>) {
    pendingDeleteTransactionNavigateBackUrlClear?.cancel();
    let isCancelled = false;
    let frameID: number | undefined;
    const transitionHandle = TransitionTracker.runAfterTransitions({
        callback: () => {
            shouldClear().then((shouldClearUrl) => {
                if (isCancelled || !shouldClearUrl) {
                    return;
                }
                // One more frame so the popped screen's guard doesn't flash Not Found.
                frameID = requestAnimationFrame(clearDeleteTransactionNavigateBackUrl);
            });
        },
        waitForUpcomingTransition: true,
    });
    pendingDeleteTransactionNavigateBackUrlClear = {
        cancel: () => {
            isCancelled = true;
            transitionHandle.cancel();
            if (frameID === undefined) {
                return;
            }
            cancelAnimationFrame(frameID);
        },
    };
}

type DeleteAppReportProps = {
    report: OnyxEntry<Report>;
    reportActions: OnyxEntry<ReportActions>;
    parentReportAction: OnyxEntry<ReportAction>;
    selfDMReport: OnyxEntry<Report>;
    currentUserEmailParam: string;
    currentUserAccountIDParam: number;
    reportTransactions: Record<string, Transaction>;
    allTransactionViolations: OnyxCollection<TransactionViolations>;
    bankAccountList: OnyxEntry<BankAccountList>;
    delegateAccountID: number | undefined;
    hash?: number;
    isChatReportArchived: boolean;
};

function buildOptimisticDeleteParentReportAction(
    parentReportID: string | undefined,
    parentReportActionID: string,
    parentReportAction?: OnyxEntry<ReportAction>,
    shouldDeleteParentReportAction = false,
) {
    // Mirror the per-transaction delete path: mark the preview's message as deleted so `isDeletedAction` treats it as
    // removed. `pendingAction` alone isn't inspected by `isDeletedAction`, so without this the chat keeps surfacing a
    // stale "Mark as done"/action badge in the LHN while the report is queued for deletion offline. The message can be
    // either the legacy array shape or the newer object shape, so handle both to match how `isDeletedAction` reads them.
    const parentPreviewMessage = parentReportAction?.message;
    let deletedPreviewMessage;
    if (Array.isArray(parentPreviewMessage)) {
        deletedPreviewMessage = cloneDeep(parentPreviewMessage);
        const firstPreviewMessage = deletedPreviewMessage.at(0);
        if (firstPreviewMessage) {
            firstPreviewMessage.deleted = DateUtils.getDBTime();
        }
    } else if (parentPreviewMessage) {
        deletedPreviewMessage = cloneDeep(parentPreviewMessage);
        deletedPreviewMessage.deleted = DateUtils.getDBTime();
    }

    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
            value: {
                [parentReportActionID]: {
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    ...(deletedPreviewMessage ? {message: deletedPreviewMessage} : {}),
                },
            },
        },
    ];

    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
            value: {
                [parentReportActionID]: shouldDeleteParentReportAction
                    ? null
                    : {
                          pendingAction: null,
                          errors: null,
                      },
            },
        },
    ];

    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`,
            value: {
                [parentReportActionID]: {
                    ...parentReportAction,
                    errors: getMicroSecondOnyxErrorWithTranslationKey('iou.error.genericDeleteFailureMessage'),
                },
            },
        },
    ];

    return {optimisticData, successData, failureData};
}

function clearChatIOUReportID(
    reports: Array<OnyxEntry<Report>>,
    currentUserEmailParam: string,
    currentUserAccountIDParam: number,
    allTransactionViolations: OnyxCollection<TransactionViolations>,
    bankAccountList: OnyxEntry<BankAccountList>,
    isChatReportArchived: boolean,
) {
    const optimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT>> = [];
    const failureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

    // Multiple reports are currently only used by `mergeReports`.
    // `mergeReports` currently only supports merging reports with the same policy and the same `ownerAccountID`,
    // so they will always belong to the same parentReportID.
    const chatReport = getReportOrDraftReport({reportID: reports.find((report) => !!report?.parentReportID)?.parentReportID});
    // Only clear the pointer when the chat still references the report being deleted, so we don't nullify a different active expense report.
    const shouldClearChatIOUReportID = reports.some((report) => chatReport?.iouReportID === report?.reportID);
    if (chatReport) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                hasOutstandingChildRequest: hasOutstandingChildRequest(
                    chatReport,
                    reports,
                    currentUserEmailParam,
                    currentUserAccountIDParam,
                    allTransactionViolations,
                    bankAccountList,
                    isChatReportArchived,
                ),
                ...(shouldClearChatIOUReportID ? {iouReportID: null} : {}),
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${chatReport.reportID}`,
            value: {
                hasOutstandingChildRequest: chatReport.hasOutstandingChildRequest,
                ...(shouldClearChatIOUReportID ? {iouReportID: chatReport.iouReportID} : {}),
            },
        });
    }

    return {optimisticData, failureData};
}

/** Deletes a report and un-reports all transactions on the report along with its reportActions, any linked reports and any linked IOU report actions. */
function deleteAppReport({
    report,
    reportActions,
    parentReportAction,
    selfDMReport,
    currentUserEmailParam,
    currentUserAccountIDParam,
    reportTransactions,
    allTransactionViolations,
    bankAccountList,
    delegateAccountID,
    hash,
    isChatReportArchived,
}: DeleteAppReportProps) {
    if (!report?.reportID) {
        Log.warn('[Report] deleteAppReport called with no reportID');
        return;
    }
    const reportID = report.reportID;

    // Update search results to mark report as deleted when called from search
    if (hash) {
        // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
        const optimisticSnapshotData: SearchResultDataType = {};
        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {...report, pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE};
        Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`, {
            data: optimisticSnapshotData,
        });
    }

    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.SELF_DM_REPORT_ID
        >
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_METADATA | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
        >
    > = [];

    let selfDMReportID = selfDMReport?.reportID;
    let createdAction: ReportAction;
    let selfDMParameters: SelfDMParameters = {};
    // Only update the current user's self DM when they own the report.
    const shouldMoveExpensesToSelfDM = report.ownerAccountID === currentUserAccountIDParam;

    if (shouldMoveExpensesToSelfDM && !selfDMReportID) {
        const currentTime = DateUtils.getDBTime();
        const optimisticSelfDMReport = buildOptimisticSelfDMReport(currentTime);
        selfDMReportID = optimisticSelfDMReport.reportID;
        createdAction = buildOptimisticCreatedReportAction({emailCreatingAction: currentUserEmailParam ?? '', created: currentTime});
        selfDMParameters = {reportID: optimisticSelfDMReport.reportID, createdReportActionID: createdAction.reportActionID};
        optimisticData.push(
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`,
                value: {
                    ...optimisticSelfDMReport,
                    pendingFields: {
                        createChat: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: ONYXKEYS.SELF_DM_REPORT_ID,
                value: selfDMReportID,
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReportID}`,
                value: {
                    isOptimisticReport: true,
                },
            },
            {
                onyxMethod: Onyx.METHOD.SET,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {
                    [createdAction.reportActionID]: createdAction,
                },
            },
        );

        successData.push(
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`,
                value: {
                    pendingFields: {
                        createChat: null,
                    },
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_METADATA}${selfDMReportID}`,
                value: {
                    isOptimisticReport: false,
                },
            },
            {
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {
                    [createdAction.reportActionID]: {
                        pendingAction: null,
                    },
                },
            },
        );
    }

    // 1. Get all report transactions
    const transactionIDToReportActionAndThreadData: Record<string, TransactionThreadInfo> = {};

    for (const reportAction of Object.values(reportActions ?? {})) {
        if (!ReportActionsUtils.isMoneyRequestAction(reportAction)) {
            continue;
        }

        if (ReportActionsUtils.isDeletedAction(reportAction)) {
            continue;
        }

        const originalMessage = ReportActionsUtils.getOriginalMessage(reportAction);
        if (originalMessage?.type !== CONST.IOU.REPORT_ACTION_TYPE.CREATE && originalMessage?.type !== CONST.IOU.REPORT_ACTION_TYPE.TRACK) {
            continue;
        }

        const transactionID = ReportActionsUtils.getOriginalMessage(reportAction)?.IOUTransactionID;
        const childReportID = reportAction.childReportID;
        const newReportActionID = rand64();

        // 1. Update the transaction and its violations
        if (transactionID) {
            const transaction = reportTransactions[`${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`];
            const transactionViolations = allTransactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`] ?? [];

            const {comment} = recalculateUnreportedTransactionDetails();

            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                    value: {reportID: CONST.REPORT.UNREPORTED_REPORT_ID, comment},
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    value: null,
                },
            );

            failureData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
                    value: {
                        reportID: transaction?.reportID,
                        comment: transaction?.comment,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`,
                    value: transactionViolations,
                },
            );

            if (isOnHold(transaction)) {
                const unHoldAction = buildOptimisticUnHoldReportAction(delegateAccountID);
                if (shouldMoveExpensesToSelfDM) {
                    optimisticData.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                        value: {[unHoldAction.reportActionID]: unHoldAction},
                    });

                    successData.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                        value: {[unHoldAction.reportActionID]: {pendingAction: null}},
                    });

                    failureData.push({
                        onyxMethod: Onyx.METHOD.MERGE,
                        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                        value: {[unHoldAction.reportActionID]: null},
                    });
                }

                transactionIDToReportActionAndThreadData[transactionID] = {
                    ...transactionIDToReportActionAndThreadData[transactionID],
                    unholdReportActionID: unHoldAction.reportActionID,
                };
            }
        }

        if (shouldMoveExpensesToSelfDM) {
            // 2. Move the report action to self DM
            const updatedReportAction = {
                ...reportAction,
                reportID: selfDMReportID,
                originalMessage: {
                    ...reportAction.originalMessage,
                    type: CONST.IOU.TYPE.TRACK,
                },
                reportActionID: newReportActionID,
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            };

            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {[newReportActionID]: updatedReportAction},
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {[newReportActionID]: {pendingAction: null}},
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${selfDMReportID}`,
                value: {[newReportActionID]: null},
            });

            // 3. Update transaction thread
            optimisticData.push(
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${childReportID}`,
                    value: {
                        parentReportActionID: newReportActionID,
                        parentReportID: selfDMReportID,
                        chatReportID: selfDMReportID,
                        policyID: CONST.POLICY.ID_FAKE,
                    },
                },
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                    value: {
                        [newReportActionID]: {
                            actionName: CONST.REPORT.ACTIONS.TYPE.IOU,
                            originalMessage: {
                                IOUTransactionID: transactionID,
                                movedToReportID: selfDMReportID,
                            },
                        },
                    },
                },
            );
        }

        // 4. Add UNREPORTED_TRANSACTION report action
        const unreportedAction = shouldMoveExpensesToSelfDM ? buildOptimisticUnreportedTransactionAction(childReportID, reportID) : undefined;
        const movedReportActionID = unreportedAction?.reportActionID ?? rand64();

        if (unreportedAction) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                value: {[unreportedAction.reportActionID]: unreportedAction},
            });

            successData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                value: {[unreportedAction.reportActionID]: {pendingAction: null}},
            });

            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                value: {[unreportedAction.reportActionID]: null},
            });
        } else {
            // Auth removes access to the transaction thread from everyone except the report owner when moving the transaction
            // to the owner's self DM, so remove the thread from the admin after the deletion succeeds.
            successData.push(
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT}${childReportID}`,
                    value: null,
                },
                {
                    onyxMethod: Onyx.METHOD.SET,
                    key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${childReportID}`,
                    value: null,
                },
            );
        }

        if (transactionID) {
            transactionIDToReportActionAndThreadData[transactionID] = {
                ...transactionIDToReportActionAndThreadData[transactionID],
                moneyRequestPreviewReportActionID: newReportActionID,
                movedReportActionID,
            };
        }
    }

    // 6. Delete report actions on the report
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: null,
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: reportActions ?? null,
    });

    // 7. Mark the iouReport as being deleted and then delete it
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {
            pendingFields: {
                preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
            },
        },
    });

    successData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: null,
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.SET,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: report,
    });

    // 8. Mark chat report preview action as deleted
    const reportActionID = report?.parentReportActionID;
    const parentReportID = report?.parentReportID;

    if (reportActionID) {
        const {
            optimisticData: parentOptimisticData,
            successData: parentSuccessData,
            failureData: parentFailureData,
        } = buildOptimisticDeleteParentReportAction(parentReportID, reportActionID, parentReportAction);
        optimisticData.push(...parentOptimisticData);
        successData.push(...parentSuccessData);
        failureData.push(...parentFailureData);
    }

    const {optimisticData: clearChatIOUOptimisticData, failureData: clearChatIOUFailureData} = clearChatIOUReportID(
        [report],
        currentUserEmailParam,
        currentUserAccountIDParam,
        allTransactionViolations,
        bankAccountList,
        isChatReportArchived,
    );
    optimisticData.push(...clearChatIOUOptimisticData);
    failureData.push(...clearChatIOUFailureData);

    if (hash) {
        // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
        const failureSnapshotData: NullishDeep<SearchResultDataType> = {};
        failureSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${reportID}`] = {pendingAction: null};
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                data: failureSnapshotData,
            },
        });
    }

    const parameters: DeleteAppReportParams = {
        reportID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
        selfDMReportID: selfDMParameters.reportID,
        selfDMCreatedReportActionID: selfDMParameters.createdReportActionID,
    };

    API.write(WRITE_COMMANDS.DELETE_APP_REPORT, parameters, {optimisticData, successData, failureData});
}

/**
 * Moves an IOU report to a policy by converting it to an expense report
 */
function moveIOUReportToPolicy(
    iouReport: OnyxEntry<Report>,
    policy: Policy,
    reportPreviewAction: OnyxEntry<ReportAction>,
    currentUserAccountID: number,
    submitterLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    expenseData: MoveIOUReportExpenseData,
    isFromSettlementButton?: boolean,
    reportTransactions: Transaction[] = [],
): {policyExpenseChatReportID?: string; useTemporaryOptimisticExpenseChatReportID: boolean} | undefined {
    // This flow only works for IOU reports
    if (!policy || !iouReport || !isIOUReportUsingReport(iouReport)) {
        return;
    }
    const isReimbursed = isReportManuallyReimbursed(iouReport);

    // We do not want to create negative amount expenses
    if (!isReimbursed && ReportActionsUtils.hasRequestFromCurrentAccount(iouReport, iouReport.managerID ?? CONST.DEFAULT_NUMBER_ID) && !isFromSettlementButton) {
        return;
    }

    const policyID = policy.id;
    const iouReportID = iouReport.reportID;
    const employeeAccountID = iouReport.ownerAccountID;
    const expenseChatReportId = getPolicyExpenseChat(employeeAccountID, policyID)?.reportID;
    const useTemporaryOptimisticExpenseChatReportID = !expenseChatReportId;
    const optimisticExpenseChatReportID = expenseChatReportId ?? generateReportID();

    const {optimisticData, successData, failureData, movedExpenseReportAction, movedReportAction, distanceRateUpdatedReportActionID, transactionIDToReportActionAndThreadData} =
        convertIOUReportToExpenseReport(
            iouReport,
            policy,
            policyID,
            optimisticExpenseChatReportID,
            reportPreviewAction,
            currentUserAccountID,
            submitterLogin,
            rules,
            expenseData,
            reportTransactions,
        );

    const parameters: MoveIOUReportToExistingPolicyParams = {
        iouReportID,
        policyID,
        changePolicyReportActionID: movedExpenseReportAction.reportActionID,
        dmMovedReportActionID: movedReportAction.reportActionID,
        optimisticReportID: optimisticExpenseChatReportID,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };

    API.write(WRITE_COMMANDS.MOVE_IOU_REPORT_TO_EXISTING_POLICY, parameters, {optimisticData, successData, failureData});
    return {policyExpenseChatReportID: optimisticExpenseChatReportID, useTemporaryOptimisticExpenseChatReportID};
}

/**
 * Moves an IOU report to a policy by converting it to an expense report and invites the submitter
 */
function moveIOUReportToPolicyAndInviteSubmitter(
    iouReport: OnyxEntry<Report>,
    policy: Policy,
    reportActions: OnyxCollection<ReportActions>,
    reportPreviewAction: OnyxEntry<ReportAction>,
    currentUserAccountID: number,
    submitterLogin: string | undefined,
    doesSubmitterPersonalDetailExist: boolean,
    rules: OnyxCollection<Rule>,
    expenseData: MoveIOUReportExpenseData,
    reportTransactions: Transaction[] = [],
): {policyExpenseChatReportID?: string} | undefined {
    if (!policy || !iouReport) {
        return;
    }

    const reportID = iouReport.reportID;
    const isPolicyAdmin = isPolicyAdminPolicyUtils(policy);
    const submitterAccountID = iouReport.ownerAccountID;
    const policyID = policy.id;

    // This flow only works for admins moving an IOU report to a policy where the submitter is NOT yet a member of the policy
    if (!isPolicyAdmin || !isIOUReportUsingReport(iouReport) || !submitterAccountID || !submitterLogin || isPolicyMember(policy, submitterLogin)) {
        return;
    }

    const isReimbursed = isReportManuallyReimbursed(iouReport);

    // We only allow moving IOU report to a policy if it doesn't have requests from multiple users, as we do not want to create negative amount expenses
    if (!isReimbursed && ReportActionsUtils.hasRequestFromCurrentAccount(iouReport, iouReport.managerID ?? CONST.DEFAULT_NUMBER_ID)) {
        return;
    }

    const optimisticData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.TRANSACTION
              | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [];
    const successData: Array<
        | OnyxUpdate<
              | typeof ONYXKEYS.COLLECTION.POLICY
              | typeof ONYXKEYS.COLLECTION.REPORT
              | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
              | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
              | typeof ONYXKEYS.COLLECTION.TRANSACTION
          >
        | PersonalDetailsUtils.PersonalDetailsOnyxUpdate
    > = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.POLICY
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
            | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];

    // Optimistically add the submitter to the workspace and create a expense chat for them
    const policyKey = `${ONYXKEYS.COLLECTION.POLICY}${policyID}` as const;
    const invitedEmailsToAccountIDs: InvitedEmailsToAccountIDs = {
        [submitterLogin]: submitterAccountID,
    };

    // Set up new member optimistic data
    const role = CONST.POLICY.ROLE.USER;

    // Build announce room members data for the new member
    const announceRoomMembers = buildRoomMembersOnyxData(CONST.REPORT.CHAT_TYPE.POLICY_ANNOUNCE, policyID, [submitterAccountID]);

    // Create policy expense chat for the submitter
    const policyExpenseChats = createPolicyExpenseChats({
        policyID,
        invitedEmailsToAccountIDs,
        currentUser: {accountID: currentUserAccountID},
        reportActionsList: reportActions,
        doesPersonalDetailExistByAccountID: {[submitterAccountID]: doesSubmitterPersonalDetailExist},
    });
    const optimisticPolicyExpenseChatReportID = policyExpenseChats.reportCreationData[submitterLogin].reportID;
    const optimisticPolicyExpenseChatCreatedReportActionID = policyExpenseChats.reportCreationData[submitterLogin].reportActionID;

    // Set up optimistic member state
    const optimisticMembersState: OnyxCollectionInputValue<PolicyEmployee> = {
        [submitterLogin]: {
            role,
            email: submitterLogin,
            pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD,
            submitsTo: getDefaultApprover(policy),
        },
    };

    const successMembersState: OnyxCollectionInputValue<PolicyEmployee> = {
        [submitterLogin]: {pendingAction: null},
    };

    const failureMembersState: OnyxCollectionInputValue<PolicyEmployee> = {
        [submitterLogin]: {
            errors: getMicroSecondOnyxErrorWithTranslationKey('workspace.people.error.genericAdd'),
        },
    };

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: policyKey,
        value: {
            employeeList: optimisticMembersState,
        },
    });

    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: policyKey,
        value: {
            employeeList: successMembersState,
        },
    });

    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: policyKey,
        value: {
            employeeList: failureMembersState,
        },
    });

    optimisticData.push(...policyExpenseChats.onyxOptimisticData, ...(announceRoomMembers.optimisticData ?? []));
    successData.push(...policyExpenseChats.onyxSuccessData, ...(announceRoomMembers.successData ?? []));
    failureData.push(...policyExpenseChats.onyxFailureData, ...(announceRoomMembers.failureData ?? []));

    const {
        optimisticData: convertedOptimisticData,
        successData: convertedSuccessData,
        failureData: convertedFailureData,
        movedExpenseReportAction,
        movedReportAction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = convertIOUReportToExpenseReport(
        iouReport,
        policy,
        policyID,
        optimisticPolicyExpenseChatReportID,
        reportPreviewAction,
        currentUserAccountID,
        submitterLogin,
        rules,
        expenseData,
        reportTransactions,
    );

    optimisticData.push(...convertedOptimisticData);
    successData.push(...convertedSuccessData);
    failureData.push(...convertedFailureData);

    const parameters: MoveIOUReportToPolicyAndInviteSubmitterParams = {
        iouReportID: reportID,
        policyID,
        policyExpenseChatReportID: optimisticPolicyExpenseChatReportID ?? String(CONST.DEFAULT_NUMBER_ID),
        policyExpenseCreatedReportActionID: optimisticPolicyExpenseChatCreatedReportActionID ?? String(CONST.DEFAULT_NUMBER_ID),
        changePolicyReportActionID: movedExpenseReportAction.reportActionID,
        dmMovedReportActionID: movedReportAction.reportActionID,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };

    API.write(WRITE_COMMANDS.MOVE_IOU_REPORT_TO_POLICY_AND_INVITE_SUBMITTER, parameters, {optimisticData, successData, failureData});
    return {policyExpenseChatReportID: optimisticPolicyExpenseChatReportID};
}

function convertIOUReportToExpenseReport(
    iouReport: Report,
    policy: Policy,
    policyID: string,
    optimisticPolicyExpenseChatReportID: string,
    reportPreviewAction: OnyxEntry<ReportAction>,
    currentUserAccountID: number,
    submitterLogin: string | undefined,
    rules: OnyxCollection<Rule>,
    expenseData: MoveIOUReportExpenseData,
    reportTransactions: Transaction[] = [],
) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];

    const expenseReport = {
        ...iouReport,
        chatReportID: optimisticPolicyExpenseChatReportID,
        policyID,
        policyName: policy.name,
        parentReportID: optimisticPolicyExpenseChatReportID,
        type: CONST.REPORT.TYPE.EXPENSE,
        ...getNegatedReportTotals(iouReport),
        // The server always reopens a moved IOU, even one that was already paid, so the workspace's coding and approval workflow can run on it
        stateNum: CONST.REPORT.STATE_NUM.OPEN,
        statusNum: CONST.REPORT.STATUS_NUM.OPEN,
    };

    // isUnapproved returns before the lookup by login, so personalDetailsByLogins isn't needed.
    const nextApproverAccountID = getNextApproverAccountID(iouReport, rules, undefined, true);
    if (iouReport.managerID !== nextApproverAccountID) {
        expenseReport.managerID = nextApproverAccountID;
    }

    const reportID = iouReport.reportID;

    // Create MOVED report action and add it to the expense report which indicates to the user where the report has been moved
    const movedExpenseReportAction = buildOptimisticMovedReportAction(iouReport.policyID, policyID, optimisticPolicyExpenseChatReportID, reportID, policy.name, true);

    // Queued deletions retain their report ID, but moving the report must not revive or count them.
    const negatedTransactions = reportTransactions
        .filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
        .map((transaction) => getNegatedAmountTransaction(transaction));
    const {
        optimisticData: distanceRateOptimisticData,
        successData: distanceRateSuccessData,
        failureData: distanceRateFailureData,
        updatedTransactions,
        hasRepricedTransaction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildDistanceRatePolicyChangeData({
        ...expenseData,
        report: expenseReport,
        policy,
        transactions: negatedTransactions,
        // Every moved IOU report gets its distance expenses repriced, whatever its status.
        shouldMigrateDistanceRates: true,
        movedReportActionCreated: movedExpenseReportAction.created,
        currentUserAccountID,
        ownerLogin: submitterLogin,
        rules,
        // IOU expenses keep their P2P rate on the transaction, so there is no workspace rate to match.
        sourcePolicy: undefined,
        policies: undefined,
    });

    const repricedTransactionIDs: string[] = [];
    for (const [index, transaction] of negatedTransactions.entries()) {
        const updatedTransaction = updatedTransactions.at(index);
        if (updatedTransaction && hasPolicyChangePriceChanged(transaction, updatedTransaction)) {
            repricedTransactionIDs.push(transaction.transactionID);
        }
    }

    // Search can load only some of a report's expenses, while its cached total counts all of them.
    const isEveryTransactionLoaded = iouReport.transactionCount !== undefined && reportTransactions.length >= iouReport.transactionCount;
    // The report moves to the workspace currency with the repriced expenses totaled in it. Converting the other expenses needs exchange
    // rates the app doesn't have, so the report keeps its currency and total until the server responds unless every expense is already in the workspace currency.
    const isEveryExpenseInWorkspaceCurrency =
        isEveryTransactionLoaded && updatedTransactions.length > 0 && updatedTransactions.every((transaction) => getCurrency(transaction) === policy.outputCurrency);
    const reportCurrency = isEveryExpenseInWorkspaceCurrency ? policy.outputCurrency : iouReport.currency;
    const isReportCurrencyChanged = reportCurrency !== iouReport.currency;
    if (reportCurrency && (isReportCurrencyChanged || hasRepricedTransaction)) {
        const newTotals = getPolicyChangeReportTotals({
            report: expenseReport,
            originalTransactions: negatedTransactions,
            updatedTransactions,
            sourceCurrency: iouReport.currency,
            destinationCurrency: reportCurrency,
            isEveryTransactionLoaded,
        });
        const {optimisticValue, successValue} = getPolicyChangeReportTotalsOnyxValues(iouReport, reportCurrency, newTotals);
        Object.assign(expenseReport, optimisticValue);
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: successValue});
    }

    // Convert transactions array to Record<string, Transaction> for computeOptimisticReportName
    const transactionsRecord: Record<string, Transaction> = {};
    for (const transaction of reportTransactions) {
        if (transaction?.transactionID) {
            transactionsRecord[transaction.transactionID] = transaction;
        }
    }

    // Compute the optimistic report name after repricing, since a title formula can use the total
    const computedName = computeOptimisticReportName(expenseReport, policy, policyID, transactionsRecord, expenseData.getCurrencyDecimals);
    if (computedName !== null) {
        expenseReport.reportName = computedName;
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: expenseReport,
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {...iouReport, ...getReportTotalsRollbackValue(iouReport)},
    });

    // For performance reasons, we are going to compose a merge collection data for transactions
    const transactionsOptimisticData: Record<string, Transaction> = {};
    const transactionFailureData: Record<string, Transaction> = {};
    for (const transaction of reportTransactions) {
        transactionsOptimisticData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = getNegatedAmountTransaction(transaction);

        transactionFailureData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
        value: transactionsOptimisticData,
    });
    // The repriced values apply on top of the negated amounts.
    optimisticData.push(...distanceRateOptimisticData);
    // A cached conversion is for the old price or the old report currency, so the Total column would show it until the expense is converted again.
    // The failure data below restores the original transactions, conversions included.
    const transactionIDsWithStaleConversion = isReportCurrencyChanged ? negatedTransactions.map((transaction) => transaction.transactionID) : repricedTransactionIDs;
    for (const transactionID of transactionIDsWithStaleConversion) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transactionID}`,
            value: {convertedAmount: null},
        });
    }
    successData.push(...distanceRateSuccessData);
    // The rollback restores the original IOU transactions last, because the repricing rollback holds negated amounts.
    failureData.push(...distanceRateFailureData);
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE_COLLECTION,
        key: `${ONYXKEYS.COLLECTION.TRANSACTION}`,
        value: transactionFailureData,
    });

    // We need to move the report preview action from the DM to the expense chat.
    const oldChatReportID = iouReport.chatReportID;

    if (reportPreviewAction?.reportActionID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: null},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: reportPreviewAction},
        });

        // Add the reportPreview action to expense chat
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticPolicyExpenseChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: {...reportPreviewAction, childReportName: expenseReport.reportName, created: DateUtils.getDBTime()}},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${optimisticPolicyExpenseChatReportID}`,
            value: {[reportPreviewAction.reportActionID]: null},
        });
    }

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[movedExpenseReportAction.reportActionID]: movedExpenseReportAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {
            [movedExpenseReportAction.reportActionID]: {
                ...movedExpenseReportAction,
                pendingAction: null,
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[movedExpenseReportAction.reportActionID]: null},
    });

    // To optimistically remove the GBR from the DM we need to update the hasOutstandingChildRequest param to false
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${oldChatReportID}`,
        value: {
            hasOutstandingChildRequest: false,
            iouReportID: null,
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${oldChatReportID}`,
        value: {
            hasOutstandingChildRequest: true,
            iouReportID: reportID,
        },
    });

    // Create the MOVED report action and add it to the DM chat which indicates to the user where the report has been moved
    const movedReportAction = buildOptimisticMovedReportAction(iouReport.policyID, policyID, optimisticPolicyExpenseChatReportID, reportID, policy.name);
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {[movedReportAction.reportActionID]: movedReportAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {[movedReportAction.reportActionID]: {pendingAction: null}},
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldChatReportID}`,
        value: {[movedReportAction.reportActionID]: null},
    });

    return {optimisticData, successData, failureData, movedExpenseReportAction, movedReportAction, distanceRateUpdatedReportActionID, transactionIDToReportActionAndThreadData};
}

/**
 * Dismisses the change report policy educational modal so that it doesn't show up again.
 */
function dismissChangePolicyModal() {
    const date = new Date();
    const optimisticData = [
        {
            onyxMethod: Onyx.METHOD.MERGE,
            key: ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING,
            value: {
                [CONST.CHANGE_POLICY_TRAINING_MODAL]: {
                    timestamp: DateUtils.getDBTime(date.valueOf()),
                    dismissedMethod: 'click' as const,
                },
            },
        },
    ];
    API.write(WRITE_COMMANDS.DISMISS_PRODUCT_TRAINING, {name: CONST.CHANGE_POLICY_TRAINING_MODAL, dismissedMethod: 'click'}, {optimisticData});
}

/**
 * @private
 * Builds a map of parentReportID to child report IDs for efficient traversal.
 */
function buildReportIDToThreadsReportIDsMap(): Record<string, string[]> {
    const reportIDToThreadsReportIDsMap: Record<string, string[]> = {};
    for (const report of Object.values(allReports ?? {})) {
        if (!report?.parentReportID) {
            continue;
        }
        if (!reportIDToThreadsReportIDsMap[report.parentReportID]) {
            reportIDToThreadsReportIDsMap[report.parentReportID] = [];
        }
        reportIDToThreadsReportIDsMap[report.parentReportID].push(report.reportID);
    }
    return reportIDToThreadsReportIDsMap;
}

/**
 * @private
 * Recursively updates the policyID for a report and all its child reports.
 */
function updatePolicyIdForReportAndThreads(
    currentReportID: string,
    policyID: string,
    reportIDToThreadsReportIDsMap: Record<string, string[]>,
    optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    >,
    failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    >,
) {
    const reportKey = `${ONYXKEYS.COLLECTION.REPORT}${currentReportID}` as const;
    const currentReport = allReports?.[reportKey];
    const originalPolicyID = currentReport?.policyID;

    if (originalPolicyID) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: reportKey,
            value: {policyID},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: reportKey,
            value: {policyID: originalPolicyID},
        });
    }

    // Recursively process child reports for the current report
    const childReportIDs = reportIDToThreadsReportIDsMap[currentReportID] || [];
    for (const childReportID of childReportIDs) {
        updatePolicyIdForReportAndThreads(childReportID, policyID, reportIDToThreadsReportIDsMap, optimisticData, failureData);
    }
}

function navigateToTrainingModal(isChangePolicyTrainingModalDismissed: boolean) {
    if (isChangePolicyTrainingModalDismissed) {
        return;
    }

    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.CHANGE_POLICY_EDUCATIONAL.path), {waitForTransition: true});
}

type ChangePolicyExpenseData = {
    sourcePolicy: OnyxEntry<Policy>;
    policies: OnyxCollection<Policy>;
    policyCategories: OnyxEntry<PolicyCategories>;
    policyTagList: OnyxEntry<PolicyTagLists>;
    transactionViolations: OnyxCollection<TransactionViolations>;
    reportActions: OnyxEntry<ReportActions>;
    getCurrencySymbol: CurrencyListActionsContextType['getCurrencySymbol'];
    isVendorMatchingBetaEnabled: boolean;
};

/** Data for repricing and violations when an IOU report moves to a workspace. `reportActions` holds the IOU report's actions. */
type MoveIOUReportExpenseData = Omit<ChangePolicyExpenseData, 'sourcePolicy' | 'policies'> & {
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
};

type DistanceRateThreadData = Pick<TransactionThreadInfo, 'modifiedExpenseReportActionID' | 'transactionThreadReportID' | 'transactionThreadCreatedReportActionID'>;

/** Whether moving an expense to another workspace changed its price, given both in expense report amounts. */
function hasPolicyChangePriceChanged(originalTransaction: Transaction, updatedTransaction: Transaction): boolean {
    return getAmount(originalTransaction, true) !== getAmount(updatedTransaction, true) || getCurrency(originalTransaction) !== getCurrency(updatedTransaction);
}

type ReportTotals = Pick<Report, 'total' | 'unheldTotal' | 'reimbursableTotal' | 'nonReimbursableTotal' | 'unheldReimbursableTotal' | 'unheldNonReimbursableTotal'>;

/** Adds a signed amount to each report total that counts the transaction. Totals that aren't cached stay unknown. */
function addTransactionAmountToReportTotals(totals: ReportTotals, transaction: Transaction, amount: number): ReportTotals {
    const isUnheld = !isOnHold(transaction);
    const isReimbursable = getReimbursable(transaction);
    const add = (value: number | undefined, isCounted: boolean) => (value !== undefined && isCounted ? value + amount : value);
    return {
        total: add(totals.total, true),
        unheldTotal: add(totals.unheldTotal, isUnheld),
        reimbursableTotal: add(totals.reimbursableTotal, isReimbursable),
        unheldReimbursableTotal: add(totals.unheldReimbursableTotal, isReimbursable && isUnheld),
        nonReimbursableTotal: add(totals.nonReimbursableTotal, !isReimbursable),
        unheldNonReimbursableTotal: add(totals.unheldNonReimbursableTotal, !isReimbursable && isUnheld),
    };
}

/**
 * Calculates a report's totals after its expenses move to a workspace in another currency or get repriced.
 * The original and updated transactions must be in the same order and use expense report amounts.
 */
function getPolicyChangeReportTotals({
    report,
    originalTransactions,
    updatedTransactions,
    sourceCurrency,
    destinationCurrency,
    isEveryTransactionLoaded = true,
}: {
    report: ReportTotals;
    originalTransactions: Transaction[];
    updatedTransactions: Transaction[];
    sourceCurrency: string | undefined;
    destinationCurrency: string;
    /** Whether the transactions are all of the report's, so its totals can be rebuilt from them */
    isEveryTransactionLoaded?: boolean;
}): ReportTotals {
    const isReportCurrencyUnchanged = sourceCurrency === destinationCurrency;
    const getReportCurrencyAmount = (transaction: Transaction, canUseConversion: boolean): number | undefined => {
        if (getCurrency(transaction) === destinationCurrency) {
            if (transaction.amount == null && !hasValidModifiedAmount(transaction)) {
                return undefined;
            }
            return getAmount(transaction, true);
        }
        return canUseConversion && transaction.convertedAmount != null ? getConvertedAmount(transaction, true) : undefined;
    };
    const hasUnvaluedTransaction = updatedTransactions.some((transaction, index) => {
        const originalTransaction = originalTransactions[index];
        const isPriceUnchanged = !hasPolicyChangePriceChanged(originalTransaction, transaction);
        return getReportCurrencyAmount(transaction, isReportCurrencyUnchanged && isPriceUnchanged) === undefined;
    });
    // Unknown FX may already be included in cached totals, or excluded for an expense added offline, and expenses that aren't loaded are only in cached totals.
    // Apply only known differences to that baseline and leave absent subtotals unknown.
    const shouldAdjustCachedTotals = isReportCurrencyUnchanged && (hasUnvaluedTransaction || !isEveryTransactionLoaded);
    let newTotals: ReportTotals = shouldAdjustCachedTotals
        ? {
              total: report.total,
              unheldTotal: report.unheldTotal,
              nonReimbursableTotal: report.nonReimbursableTotal,
              unheldNonReimbursableTotal: report.unheldNonReimbursableTotal,
              reimbursableTotal: report.reimbursableTotal,
              unheldReimbursableTotal: report.unheldReimbursableTotal,
          }
        : {total: 0, unheldTotal: 0, nonReimbursableTotal: 0, unheldNonReimbursableTotal: 0, reimbursableTotal: 0, unheldReimbursableTotal: 0};

    for (const [index, transaction] of updatedTransactions.entries()) {
        const originalTransaction = originalTransactions[index];
        const isPriceUnchanged = !hasPolicyChangePriceChanged(originalTransaction, transaction);
        const updatedAmount = getReportCurrencyAmount(transaction, isReportCurrencyUnchanged && isPriceUnchanged);
        let transactionAmount = updatedAmount;
        if (shouldAdjustCachedTotals) {
            if (isPriceUnchanged) {
                continue;
            }
            const originalAmount = getReportCurrencyAmount(originalTransaction, true);
            if (originalAmount === undefined || updatedAmount === undefined) {
                continue;
            }
            transactionAmount = updatedAmount - originalAmount;
        }
        if (transactionAmount === undefined) {
            continue;
        }

        // Keep the signed hold and reimbursement subtotals in step with the same contribution or delta.
        newTotals = addTransactionAmountToReportTotals(newTotals, transaction, -transactionAmount);
    }
    return newTotals;
}

/**
 * Restores a report's currency and totals, clearing any subtotal it didn't have. The total stops being pending,
 * since a pending marker from an earlier queued change would otherwise come back with nothing left to clear it.
 */
function getReportTotalsRollbackValue(report: Report) {
    return {
        currency: report.currency ?? null,
        total: report.total ?? null,
        unheldTotal: report.unheldTotal ?? null,
        nonReimbursableTotal: report.nonReimbursableTotal ?? null,
        unheldNonReimbursableTotal: report.unheldNonReimbursableTotal ?? null,
        reimbursableTotal: report.reimbursableTotal ?? null,
        unheldReimbursableTotal: report.unheldReimbursableTotal ?? null,
        pendingFields: {...report.pendingFields, total: null},
    };
}

/** Builds the report updates for totals a policy change recalculates. The totals stay pending until the server sends its own. */
function getPolicyChangeReportTotalsOnyxValues(originalReport: Report, currency: string, totals: ReportTotals) {
    return {
        optimisticValue: {currency, ...totals, pendingFields: {...originalReport.pendingFields, total: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE}},
        successValue: {pendingFields: {total: null}},
        failureValue: getReportTotalsRollbackValue(originalReport),
    };
}

/**
 * Builds the distance rate, violation and Concierge updates made when a report's expenses move to another workspace.
 * The transactions must already use expense report amounts.
 */
function buildDistanceRatePolicyChangeData({
    report,
    policy,
    transactions,
    shouldMigrateDistanceRates,
    movedReportActionCreated,
    currentUserAccountID,
    ownerLogin,
    rules,
    getCurrencyDecimals,
    sourcePolicy,
    policies,
    policyCategories,
    policyTagList,
    transactionViolations,
    reportActions,
    getCurrencySymbol,
    isVendorMatchingBetaEnabled,
}: {
    report: Report;
    policy: Policy;
    transactions: Transaction[];
    shouldMigrateDistanceRates: boolean;
    movedReportActionCreated: string;
    currentUserAccountID: number;
    ownerLogin: string | undefined;
    rules: OnyxCollection<Rule>;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
} & ChangePolicyExpenseData) {
    const optimisticData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureData: Array<
        OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS>
    > = [];
    const reportID = report.reportID;
    const isDestinationGroupPolicy = isGroupPolicy(policy);
    // Keep the expense explanation before the move so the combined single-expense timeline does not reorder after sync.
    const modifiedExpenseActionCreated = DateUtils.subtractMillisecondsFromDateTime(movedReportActionCreated, 1);
    const distanceRateUpdatedActionCreated = DateUtils.addMillisecondsFromDateTime(movedReportActionCreated, 1);
    const transactionIDToReportActionAndThreadData: Record<string, DistanceRateThreadData> = {};
    const iouActionsByTransactionID = ReportActionsUtils.getIOUActionsByTransactionID(reportActions, true);
    const policyHasDependentTags = hasDependentTags(policy, policyTagList);
    const enabledTagsByListName = isDestinationGroupPolicy && transactions.length > 0 ? ViolationsUtils.getEnabledTagsByListName(policyTagList, policyHasDependentTags) : undefined;
    let hasFallbackDistanceRate = false;
    let hasRepricedTransaction = false;
    const updatedTransactions = transactions.map((transaction) => {
        const {updatedTransaction, repricedTransaction, isFallback, isRepriced, commuterExclusionUpdate} = shouldMigrateDistanceRates
            ? getDistanceTransactionForPolicyChange({transaction, policy, sourcePolicy, policies, rules, isExpenseReport: true, getCurrencySymbol, getCurrencyDecimals})
            : {updatedTransaction: transaction, isFallback: false, isRepriced: false, repricedTransaction: undefined, commuterExclusionUpdate: {}};
        hasFallbackDistanceRate ||= isFallback;
        hasRepricedTransaction ||= !!repricedTransaction;
        if (updatedTransaction !== transaction) {
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {customUnit: {...updatedTransaction.comment?.customUnit, ...commuterExclusionUpdate, defaultP2PRate: null}},
                    ...(isRepriced
                        ? {
                              amount: updatedTransaction.amount,
                              modifiedAmount: updatedTransaction.modifiedAmount,
                              modifiedMerchant: updatedTransaction.modifiedMerchant,
                              modifiedCurrency: updatedTransaction.modifiedCurrency,
                              taxCode: updatedTransaction.taxCode ?? null,
                              taxValue: updatedTransaction.taxValue ?? null,
                              taxAmount: updatedTransaction.taxAmount ?? null,
                          }
                        : {}),
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            });
            successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, value: {pendingAction: null}});
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                value: {
                    comment: {
                        customUnit: {
                            customUnitRateID: transaction.comment?.customUnit?.customUnitRateID ?? null,
                            defaultP2PRate: transaction.comment?.customUnit?.defaultP2PRate ?? null,
                            distanceUnit: transaction.comment?.customUnit?.distanceUnit ?? null,
                            quantity: transaction.comment?.customUnit?.quantity ?? null,
                            commuterExclusion: transaction.comment?.customUnit?.commuterExclusion ?? null,
                            reimbursableDistance: transaction.comment?.customUnit?.reimbursableDistance ?? null,
                            commuterExclusionType: transaction.comment?.customUnit?.commuterExclusionType ?? null,
                            commuterExclusionMethod: transaction.comment?.customUnit?.commuterExclusionMethod ?? null,
                        },
                    },
                    amount: transaction.amount,
                    modifiedAmount: transaction.modifiedAmount ?? null,
                    modifiedMerchant: transaction.modifiedMerchant ?? null,
                    modifiedCurrency: transaction.modifiedCurrency ?? null,
                    taxCode: transaction.taxCode ?? null,
                    taxValue: transaction.taxValue ?? null,
                    taxAmount: transaction.taxAmount ?? null,
                    pendingAction: transaction.pendingAction ?? null,
                },
            });
        }
        if (isDestinationGroupPolicy) {
            optimisticData.push(
                ViolationsUtils.getViolationsOnyxData({
                    updatedTransaction,
                    transactionViolations: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? [],
                    policy,
                    policyTagList: policyTagList ?? {},
                    policyCategories: policyCategories ?? {},
                    hasDependentTags: policyHasDependentTags,
                    enabledTagsByListName,
                    isInvoiceTransaction: false,
                    shouldRemoveRejectedExpenseViolation: true,
                    ownerLogin,
                    isVendorMatchingBetaEnabled,
                    iouReport: {...report, policyID: policy.id},
                }),
            );
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`,
                value: transactionViolations?.[`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transaction.transactionID}`] ?? null,
            });
        }
        if (!repricedTransaction) {
            return updatedTransaction;
        }
        const iouAction = iouActionsByTransactionID.get(transaction.transactionID);
        // Legacy expenses can store '0' instead of a real thread ID on either link.
        const iouThreadReportID = iouAction?.childReportID === '0' ? undefined : iouAction?.childReportID;
        const expenseThreadReportID = transaction.transactionThreadReportID === '0' ? undefined : transaction.transactionThreadReportID;
        let transactionThreadReportID = iouThreadReportID || expenseThreadReportID;
        let transactionThreadCreatedReportActionID: string | undefined;
        if (!transactionThreadReportID && iouAction) {
            // Construct local data only. Opening each thread would queue an API request per expense.
            const thread = buildTransactionThread(iouAction, {...report, policyID: policy.id}, currentUserAccountID, undefined, generateReportID());
            transactionThreadReportID = thread.reportID;
            const createdAction = buildOptimisticCreatedReportAction({
                currentUserAccountID: CONST.ACCOUNT_ID.CONCIERGE,
                emailCreatingAction: CONST.EMAIL.CONCIERGE,
                created: movedReportActionCreated,
            });
            transactionThreadCreatedReportActionID = createdAction.reportActionID;
            optimisticData.push(
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: thread},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: {[createdAction.reportActionID]: createdAction}},
                {onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`, value: {transactionThreadReportID: thread.reportID}},
            );
            successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: {[createdAction.reportActionID]: {pendingAction: null}}});
            failureData.push(
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT}${thread.reportID}`, value: null},
                {onyxMethod: Onyx.METHOD.SET, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${thread.reportID}`, value: null},
                {
                    onyxMethod: Onyx.METHOD.MERGE,
                    key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
                    value: {transactionThreadReportID: transaction.transactionThreadReportID ?? null},
                },
            );
            optimisticData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[iouAction.reportActionID]: {childReportID: thread.reportID}},
            });
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
                value: {[iouAction.reportActionID]: {childReportID: iouAction.childReportID ?? null}},
            });
        }
        if (!transactionThreadReportID) {
            return updatedTransaction;
        }
        const modifiedAction = buildOptimisticModifiedExpenseReportAction(
            {reportID: transactionThreadReportID},
            transaction,
            {customUnitRateID: repricedTransaction.comment?.customUnit?.customUnitRateID},
            true,
            policy,
            undefined,
            repricedTransaction,
            false,
            CONST.ACCOUNT_ID.CONCIERGE,
        );
        modifiedAction.created = modifiedExpenseActionCreated;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {[modifiedAction.reportActionID]: modifiedAction},
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`,
            value: {[modifiedAction.reportActionID]: {pendingAction: null}},
        });
        if (!transactionThreadCreatedReportActionID) {
            failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${transactionThreadReportID}`, value: {[modifiedAction.reportActionID]: null}});
        }
        transactionIDToReportActionAndThreadData[transaction.transactionID] = {
            modifiedExpenseReportActionID: modifiedAction.reportActionID,
            ...(transactionThreadCreatedReportActionID ? {transactionThreadReportID, transactionThreadCreatedReportActionID} : {}),
        };
        return updatedTransaction;
    });
    let distanceRateUpdatedReportActionID: string | undefined;
    if (hasFallbackDistanceRate) {
        const action = buildOptimisticConciergeAutoSelectDistanceRateReportAction(policy.name, distanceRateUpdatedActionCreated);
        distanceRateUpdatedReportActionID = action.reportActionID;
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: action}});
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: {pendingAction: null}}});
        failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, value: {[action.reportActionID]: null}});
    }

    return {
        optimisticData,
        successData,
        failureData,
        updatedTransactions,
        hasRepricedTransaction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    };
}

function buildOptimisticChangePolicyData({
    report,
    parentReport,
    policy,
    currentUserAccountID,
    currentUserEmail,
    ownerLogin,
    managerLogin,
    hasViolationsParam,
    isASAPSubmitBetaEnabled,
    isReportLastVisibleArchived,
    optimisticPolicyExpenseChatReport,
    reportPreviewAction,
    isTrackIntentUser,
    getCurrencyDecimals,
    reportTransactions,
    rules,
    delegateAccountID,
    personalDetailsByLogins,
    sourcePolicy,
    policies,
    policyCategories,
    policyTagList,
    transactionViolations,
    reportActions,
    getCurrencySymbol,
    isVendorMatchingBetaEnabled,
}: {
    report: Report;
    parentReport: OnyxEntry<Report>;
    policy: Policy;
    currentUserAccountID: number;
    currentUserEmail: string;
    ownerLogin: string | undefined;
    managerLogin: string | undefined;
    hasViolationsParam: boolean;
    isASAPSubmitBetaEnabled: boolean;
    isReportLastVisibleArchived: boolean | undefined;
    optimisticPolicyExpenseChatReport?: Report;
    reportPreviewAction: OnyxEntry<ReportAction>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    reportTransactions: Transaction[];
    rules: OnyxCollection<Rule>;
    delegateAccountID: number | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
} & ChangePolicyExpenseData) {
    const optimisticData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.SNAPSHOT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];
    const successData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.TRANSACTION>> = [];
    const failureData: Array<
        OnyxUpdate<
            | typeof ONYXKEYS.COLLECTION.REPORT
            | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
            | typeof ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS
            | typeof ONYXKEYS.COLLECTION.TRANSACTION
            | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
        >
    > = [];

    // 1. Optimistically set the policyID on the report (and all its threads) by:
    // 1.1 Preprocess reports to create a map of parentReportID to child reports list of reportIDs
    // 1.2 Recursively update the policyID of the report and all its child reports
    const reportID = report.reportID;
    const reportIDToThreadsReportIDsMap = buildReportIDToThreadsReportIDsMap();
    updatePolicyIdForReportAndThreads(reportID, policy.id, reportIDToThreadsReportIDsMap, optimisticData, failureData);

    const newManagerAccountID = getSubmitToAccountID(policy, report, ownerLogin, rules, personalDetailsByLogins);
    const shouldResetApprovalChain = isProcessingReport(report) && newManagerAccountID !== report.managerID && managerLogin && isPolicyMember(policy, managerLogin);
    if (shouldResetApprovalChain) {
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                managerID: newManagerAccountID,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                managerID: report.managerID,
            },
        });
    }

    // We reopen and reassign the report if the report is open/submitted and the manager is not a member of the new policy. This is to prevent the old manager from seeing a report that they can't action on.
    let newStatusNum = report?.statusNum;
    const isOpenOrSubmitted = isOpenExpenseReport(report) || isProcessingReport(report);
    if (isOpenOrSubmitted && managerLogin && !isPolicyMember(policy, managerLogin)) {
        newStatusNum = CONST.REPORT.STATUS_NUM.OPEN;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                stateNum: CONST.REPORT.STATE_NUM.OPEN,
                statusNum: CONST.REPORT.STATUS_NUM.OPEN,
                managerID: getNextApproverAccountID(report, rules, personalDetailsByLogins, true),
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                stateNum: report.stateNum,
                statusNum: report.statusNum,
                managerID: report.managerID,
            },
        });
    }

    const isInstantSubmitEnabledLocal = isInstantSubmitEnabled(policy);
    const isSubmitAndCloseLocal = isSubmitAndClose(policy);
    const arePaymentsDisabled = getReimbursementChoice(policy) === CONST.POLICY.REIMBURSEMENT_CHOICES.REIMBURSEMENT_NO;
    if (isProcessingReport(report) && isInstantSubmitEnabledLocal && isSubmitAndCloseLocal && arePaymentsDisabled) {
        newStatusNum = CONST.REPORT.STATUS_NUM.CLOSED;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                stateNum: CONST.REPORT.STATE_NUM.APPROVED,
                statusNum: CONST.REPORT.STATUS_NUM.CLOSED,
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                stateNum: report.stateNum,
                statusNum: report.statusNum,
            },
        });
    }

    if (newStatusNum != null && newStatusNum !== undefined) {
        const optimisticNextStep = buildOptimisticNextStep({
            report: {...report, policyID: policy.id},
            predictedNextStatus: newStatusNum,
            policy,
            currentUserAccountIDParam: currentUserAccountID,
            currentUserEmailParam: currentUserEmail,
            hasViolations: hasViolationsParam,
            isASAPSubmitBetaEnabled,
            bypassNextApproverID: shouldResetApprovalChain ? newManagerAccountID : undefined,
            isTrackIntentUser,
            rules,
            personalDetailsByLogins,
        });

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                nextStep: optimisticNextStep,
                pendingFields: {
                    nextStep: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                },
            },
        });

        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                pendingFields: {
                    nextStep: null,
                },
            },
        });

        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
            value: {
                nextStep: report.nextStep ?? null,
                pendingFields: {
                    nextStep: null,
                },
            },
        });
    }

    let shouldSetOutstandingChildRequest = false;
    if (newStatusNum === CONST.REPORT.STATUS_NUM.OPEN || isOpenOrSubmitted) {
        if (newStatusNum === CONST.REPORT.STATUS_NUM.OPEN) {
            shouldSetOutstandingChildRequest = isCurrentUserSubmitter(report);
        } else if (isProcessingReport(report)) {
            shouldSetOutstandingChildRequest = report.managerID === currentUserAccountID;
        }
    }

    // 2. If this is a thread, we have to mark the parent report preview action as deleted to properly update the UI
    if (report.parentReportID && report.parentReportActionID) {
        const oldWorkspaceChatReportID = report.parentReportID;
        const oldReportPreviewActionID = report.parentReportActionID;
        const deletedTime = DateUtils.getDBTime();
        const firstMessage = Array.isArray(reportPreviewAction?.message) ? reportPreviewAction.message.at(0) : null;
        const updatedReportPreviewAction = {
            ...reportPreviewAction,
            originalMessage: {
                deleted: deletedTime,
            },
            ...(firstMessage && {
                message: [
                    {
                        ...firstMessage,
                        deleted: deletedTime,
                    },
                    ...(Array.isArray(reportPreviewAction?.message) ? reportPreviewAction.message.slice(1) : []),
                ],
            }),
            ...(!Array.isArray(reportPreviewAction?.message) && {
                message: {
                    deleted: deletedTime,
                },
            }),
        };

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldWorkspaceChatReportID}`,
            value: {[oldReportPreviewActionID]: updatedReportPreviewAction},
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${oldWorkspaceChatReportID}`,
            value: {
                [oldReportPreviewActionID]: {
                    ...reportPreviewAction,
                    originalMessage: {
                        deleted: null,
                    },
                    ...(!Array.isArray(reportPreviewAction?.message) && {
                        message: {
                            deleted: null,
                        },
                    }),
                },
            },
        });

        // Update the expense chat report
        const lastMessageText = getLastVisibleMessage(
            oldWorkspaceChatReportID,
            isReportLastVisibleArchived,
            {
                [oldReportPreviewActionID]: updatedReportPreviewAction,
            },
            currentUserAccountID,
        )?.lastMessageText;
        const lastVisibleActionCreated = getReportLastMessage(
            oldWorkspaceChatReportID,
            isReportLastVisibleArchived,
            {
                [oldReportPreviewActionID]: updatedReportPreviewAction,
            },
            currentUserAccountID,
        )?.lastVisibleActionCreated;

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${oldWorkspaceChatReportID}`,
            value: {
                hasOutstandingChildRequest: false,
                iouReportID: null,
                lastMessageText,
                lastVisibleActionCreated,
            },
        });
        // Onyx.MERGE with a null value would delete the oldWorkspaceChatReport entry, so we skip the rollback entirely
        if (parentReport) {
            failureData.push({
                onyxMethod: Onyx.METHOD.MERGE,
                key: `${ONYXKEYS.COLLECTION.REPORT}${oldWorkspaceChatReportID}`,
                value: parentReport,
            });
        }
    }

    // 3. Optimistically create a new REPORT_PREVIEW reportAction with the newReportPreviewActionID
    // and set it as a parent of the moved report
    const policyExpenseChat = optimisticPolicyExpenseChatReport ?? getPolicyExpenseChat(report.ownerAccountID, policy.id);
    const optimisticReportPreviewAction = buildOptimisticReportPreview(policyExpenseChat, report, getCurrencyDecimals, delegateAccountID, '', null);

    const newPolicyExpenseChatReportID = policyExpenseChat?.reportID;

    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newPolicyExpenseChatReportID}`,
        value: {[optimisticReportPreviewAction.reportActionID]: optimisticReportPreviewAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newPolicyExpenseChatReportID}`,
        value: {
            [optimisticReportPreviewAction.reportActionID]: {
                pendingAction: null,
                isOptimisticAction: false,
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newPolicyExpenseChatReportID}`,
        value: {[optimisticReportPreviewAction.reportActionID]: null},
    });

    // Set the new report preview action as a parent of the moved report,
    // and set the parentReportID on the moved report as the expense chat reportID
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {parentReportActionID: optimisticReportPreviewAction.reportActionID, parentReportID: newPolicyExpenseChatReportID, chatReportID: newPolicyExpenseChatReportID},
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`,
        value: {parentReportActionID: report.parentReportActionID, parentReportID: report.parentReportID, chatReportID: report.chatReportID},
    });

    // Set lastVisibleActionCreated
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${newPolicyExpenseChatReportID}`,
        value: {
            lastVisibleActionCreated: optimisticReportPreviewAction?.created,
            ...(shouldSetOutstandingChildRequest ? {hasOutstandingChildRequest: true} : {}),
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT}${newPolicyExpenseChatReportID}`,
        value: {lastVisibleActionCreated: policyExpenseChat?.lastVisibleActionCreated, hasOutstandingChildRequest: policyExpenseChat?.hasOutstandingChildRequest},
    });

    // 4. Optimistically create a CHANGE_POLICY reportAction on the report using the reportActionID
    const optimisticMovedReportAction = buildOptimisticChangePolicyReportAction(report.policyID, policy.id, currentUserAccountID, delegateAccountID);
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {[optimisticMovedReportAction.reportActionID]: optimisticMovedReportAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {
            [optimisticMovedReportAction.reportActionID]: {
                pendingAction: null,
                errors: null,
            },
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`,
        value: {
            [optimisticMovedReportAction.reportActionID]: {
                errors: getMicroSecondTranslationErrorWithTranslationKey('common.genericErrorMessage'),
            },
        },
    });

    // Queued deletions retain their report ID, but moving the report must not revive or count them.
    const activeReportTransactions = reportTransactions.filter((transaction) => transaction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
    const {
        optimisticData: distanceRateOptimisticData,
        successData: distanceRateSuccessData,
        failureData: distanceRateFailureData,
        updatedTransactions: updatedReportTransactions,
        hasRepricedTransaction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildDistanceRatePolicyChangeData({
        report,
        policy,
        transactions: activeReportTransactions,
        // The status before this move, which can reopen or close the report, decides whether the expenses are repriced.
        shouldMigrateDistanceRates: isOpenOrSubmitted && isGroupPolicy(policy),
        movedReportActionCreated: optimisticMovedReportAction.created,
        currentUserAccountID,
        ownerLogin,
        rules,
        getCurrencyDecimals,
        sourcePolicy,
        policies,
        policyCategories,
        policyTagList,
        transactionViolations,
        reportActions,
        getCurrencySymbol,
        isVendorMatchingBetaEnabled,
    });
    optimisticData.push(...distanceRateOptimisticData);
    successData.push(...distanceRateSuccessData);
    failureData.push(...distanceRateFailureData);

    const currentSearchQueryJSON = getCurrentSearchQueryJSON();

    // Search data might not have the new policy data so we should add it optimistically.
    if (policy && currentSearchQueryJSON) {
        // Initializing as an empty typed object to allow dynamic key assignment resolves TypeScript type inference issue
        const optimisticSnapshotData: SearchResultDataType = {};
        optimisticSnapshotData[`${ONYXKEYS.COLLECTION.POLICY}${policy.id}`] = policy;
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${currentSearchQueryJSON.hash}` as const,
            value: {
                data: optimisticSnapshotData,
            },
        });
    }

    // 5. Make sure the expense report is not archived
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
        value: {
            private_isArchived: null,
        },
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`,
        value: {
            private_isArchived: DateUtils.getDBTime(),
        },
    });

    // 6. Invalidate stale conversions after workspace currency changes or expense repricing.
    // A changed amount or expense currency invalidates convertedAmount even when the expense uses the destination currency.
    // Unchanged expenses keep conversions that are still valid for the destination.
    const sourceCurrency = report.currency;
    const destinationCurrency = policy.outputCurrency;

    for (const [index, transaction] of updatedReportTransactions.entries()) {
        const originalTransaction = activeReportTransactions[index];
        const hasChangedPrice = hasPolicyChangePriceChanged(originalTransaction, transaction);
        if (!shouldClearConvertedAmount(transaction, sourceCurrency, destinationCurrency) && !hasChangedPrice) {
            continue;
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE,
                convertedAmount: null,
            },
        });
        successData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                pendingAction: null,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`,
            value: {
                pendingAction: originalTransaction.pendingAction ?? null,
                convertedAmount: originalTransaction.convertedAmount ?? null,
            },
        });
    }

    // 7. Repricing can change totals even when the report's output currency stays the same.
    if (destinationCurrency && ((sourceCurrency && sourceCurrency !== destinationCurrency) || hasRepricedTransaction)) {
        const newTotals = getPolicyChangeReportTotals({
            report,
            originalTransactions: activeReportTransactions,
            updatedTransactions: updatedReportTransactions,
            sourceCurrency,
            destinationCurrency,
        });
        const {optimisticValue, successValue, failureValue} = getPolicyChangeReportTotalsOnyxValues(report, destinationCurrency, newTotals);
        optimisticData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: optimisticValue});
        successData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: successValue});
        failureData.push({onyxMethod: Onyx.METHOD.MERGE, key: `${ONYXKEYS.COLLECTION.REPORT}${reportID}`, value: failureValue});
        const previewMessage = getReportPreviewReportActionMessage(
            {
                reportOrID: {
                    ...report,
                    policyID: policy.id,
                    parentReportID: newPolicyExpenseChatReportID,
                    currency: destinationCurrency,
                    ...newTotals,
                },
                policy,
            },
            getCurrencyDecimals,
        );
        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${newPolicyExpenseChatReportID}`,
            value: {[optimisticReportPreviewAction.reportActionID]: {message: [{html: previewMessage, text: previewMessage, isEdited: false, type: CONST.REPORT.MESSAGE.TYPE.COMMENT}]}},
        });
    }

    return {
        optimisticData,
        successData,
        failureData,
        optimisticReportPreviewAction,
        optimisticMovedReportAction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    };
}

function shouldBlockChangeReportPolicyForMapOrGPSRequirement(reportTransactions: Transaction[], policy: Policy): boolean {
    const isTargetPolicyRequiringMapOrGPS = isMapOrGPSRequired(policy);
    return reportTransactions.some((transaction) => isTargetPolicyRequiringMapOrGPS && (isManualDistanceRequest(transaction) || isOdometerDistanceRequest(transaction)));
}

/**
 * Changes the policy of a report and all its child reports, and moves the report to the new policy's expense chat.
 */
function changeReportPolicy({
    report,
    parentReport,
    policy,
    currentUserAccountID,
    email,
    ownerLogin,
    managerLogin,
    hasViolationsParam,
    isChangePolicyTrainingModalDismissed,
    isASAPSubmitBetaEnabled,
    isReportLastVisibleArchived = false,
    reportPreviewAction,
    isTrackIntentUser,
    getCurrencyDecimals,
    reportTransactions,
    rules,
    delegateAccountID,
    personalDetailsByLogins,
    ...expenseData
}: {
    report: Report;
    parentReport: OnyxEntry<Report>;
    policy: Policy;
    currentUserAccountID: number;
    email: string;
    ownerLogin: string | undefined;
    managerLogin: string | undefined;
    hasViolationsParam: boolean;
    isChangePolicyTrainingModalDismissed: boolean;
    isASAPSubmitBetaEnabled: boolean;
    isReportLastVisibleArchived?: boolean;
    reportPreviewAction: OnyxEntry<ReportAction>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    reportTransactions: Transaction[];
    rules: OnyxCollection<Rule>;
    delegateAccountID: number | undefined;
    personalDetailsByLogins: PersonalDetailsByLogin;
} & ChangePolicyExpenseData) {
    if (!report || !policy || report.policyID === policy.id || !isExpenseReport(report) || shouldBlockChangeReportPolicyForMapOrGPSRequirement(reportTransactions, policy)) {
        return;
    }

    const {
        optimisticData,
        successData,
        failureData,
        optimisticReportPreviewAction,
        optimisticMovedReportAction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildOptimisticChangePolicyData({
        ...expenseData,
        report,
        parentReport,
        policy,
        currentUserAccountID,
        currentUserEmail: email,
        ownerLogin,
        managerLogin,
        hasViolationsParam,
        isASAPSubmitBetaEnabled,
        isReportLastVisibleArchived,
        reportPreviewAction,
        isTrackIntentUser,
        getCurrencyDecimals,
        reportTransactions,
        rules,
        delegateAccountID,
        personalDetailsByLogins,
    });

    const params = {
        reportID: report.reportID,
        policyID: policy.id,
        reportPreviewReportActionID: optimisticReportPreviewAction.reportActionID,
        changePolicyReportActionID: optimisticMovedReportAction.reportActionID,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };
    API.write(WRITE_COMMANDS.CHANGE_REPORT_POLICY, params, {optimisticData, successData, failureData});

    // If the dismissedProductTraining.changeReportModal is not set,
    // navigate to the change policy educational modal over the current report.
    navigateToTrainingModal(isChangePolicyTrainingModalDismissed);
}

/**
 * Invites the submitter to the new report policy, changes the policy of a report and all its child reports, and moves the report to the new policy's expense chat
 */
function changeReportPolicyAndInviteSubmitter({
    report,
    parentReport,
    policy,
    currentUser,
    submitterLogin,
    managerLogin,
    hasViolationsParam,
    isChangePolicyTrainingModalDismissed,
    isASAPSubmitBetaEnabled,
    employeeList,
    isReportLastVisibleArchived,
    reportActionsList,
    reportPreviewAction,
    isTrackIntentUser,
    getCurrencyDecimals,
    reportTransactions,
    rules,
    personalDetailsByLogins,
    delegateAccountID,
    ...expenseData
}: {
    report: Report;
    parentReport: OnyxEntry<Report>;
    policy: Policy;
    currentUser: CurrentUser;
    submitterLogin: string | undefined;
    managerLogin: string | undefined;
    hasViolationsParam: boolean;
    isChangePolicyTrainingModalDismissed: boolean;
    isASAPSubmitBetaEnabled: boolean;
    employeeList: PolicyEmployeeList | undefined;
    isReportLastVisibleArchived: boolean | undefined;
    reportActionsList: OnyxCollection<ReportActions>;
    reportPreviewAction: OnyxEntry<ReportAction>;
    isTrackIntentUser: boolean | undefined;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    reportTransactions: Transaction[];
    rules: OnyxCollection<Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin;
    delegateAccountID: number | undefined;
} & ChangePolicyExpenseData) {
    if (
        !report.reportID ||
        !policy?.id ||
        report.policyID === policy.id ||
        !isExpenseReport(report) ||
        !report.ownerAccountID ||
        !submitterLogin ||
        shouldBlockChangeReportPolicyForMapOrGPSRequirement(reportTransactions, policy)
    ) {
        return;
    }

    const {accountID: currentUserAccountID, email: currentUserEmail = ''} = currentUser;
    const policyMemberAccountIDs = Object.values(getMemberAccountIDsForWorkspace(employeeList, personalDetailsByLogins, false, false));
    const {
        optimisticData: optimisticAddMembersData,
        successData: successAddMembersData,
        failureData: failureAddMembersData,
        membersChats,
    } = buildAddMembersToWorkspaceOnyxData(
        {[submitterLogin]: report.ownerAccountID},
        // We pass empty new personal details here because we already retrieved the submitter login
        // from the personal details and returned early above if submitter login is falsy.
        // Reaching this point means the submitter's personal details already exist.
        {},
        policy,
        policyMemberAccountIDs,
        CONST.POLICY.ROLE.USER,
        currentUser,
        reportActionsList,
        {policyExpenseChatNotificationPreference: CONST.REPORT.NOTIFICATION_PREFERENCE.ALWAYS},
    );
    const optimisticPolicyExpenseChatReportID = membersChats.reportCreationData[submitterLogin].reportID;
    const optimisticPolicyExpenseChatCreatedReportActionID = membersChats.reportCreationData[submitterLogin].reportActionID;

    if (!optimisticPolicyExpenseChatReportID) {
        return;
    }

    const {
        optimisticData: optimisticChangePolicyData,
        successData: successChangePolicyData,
        failureData: failureChangePolicyData,
        optimisticReportPreviewAction,
        optimisticMovedReportAction,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData,
    } = buildOptimisticChangePolicyData({
        ...expenseData,
        report,
        parentReport,
        policy,
        currentUserAccountID,
        currentUserEmail,
        ownerLogin: submitterLogin,
        managerLogin,
        hasViolationsParam,
        isASAPSubmitBetaEnabled,
        isReportLastVisibleArchived,
        optimisticPolicyExpenseChatReport: membersChats.reportCreationData[submitterLogin],
        reportPreviewAction,
        isTrackIntentUser,
        getCurrencyDecimals,
        reportTransactions,
        rules,
        delegateAccountID,
        personalDetailsByLogins,
    });

    const optimisticData = [...optimisticAddMembersData, ...optimisticChangePolicyData];
    const successData = [...successAddMembersData, ...successChangePolicyData];
    const failureData = [...failureAddMembersData, ...failureChangePolicyData];

    const params = {
        reportID: report.reportID,
        policyID: policy.id,
        reportPreviewReportActionID: optimisticReportPreviewAction.reportActionID,
        changePolicyReportActionID: optimisticMovedReportAction.reportActionID,
        policyExpenseChatReportID: optimisticPolicyExpenseChatReportID,
        policyExpenseCreatedReportActionID: optimisticPolicyExpenseChatCreatedReportActionID,
        distanceRateUpdatedReportActionID,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
    };
    API.write(WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER, params, {optimisticData, successData, failureData});

    // If the dismissedProductTraining.changeReportModal is not set,
    // navigate to the change policy educational modal over the current report.
    navigateToTrainingModal(isChangePolicyTrainingModalDismissed);
}

/**
 * Generic helper function to resolve Concierge AI-suggested options (category or description)
 * @param reportID - The report ID where the comment should be added and the report action should be updated
 * @param notifyReportID - The report ID we should notify for new actions
 * @param reportActionID - The specific report action ID to update
 * @param selectedValue - The value selected by the user
 * @param timezoneParam - The user's timezone
 * @param selectedField - The field to update in the original message ('selectedCategory' or 'selectedDescription')
 * @param ancestors - Array of ancestor reports for proper threading
 */
function resolveConciergeOptions(
    report: OnyxEntry<Report>,
    notifyReportID: string | undefined,
    reportActionID: string | undefined,
    selectedValue: string,
    timezoneParam: Timezone,
    selectedField: 'selectedCategory' | 'selectedDescription',
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    conciergeReportID: string | undefined,
    ancestors: Ancestor[] = [],
) {
    if (!report?.reportID || !reportActionID) {
        return;
    }

    const reportID = report.reportID;
    addComment({report, notifyReportID: notifyReportID ?? reportID, ancestors, text: selectedValue, timezoneParam, currentUserAccountID, delegateAccountID, conciergeReportID});

    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {
        [reportActionID]: {
            originalMessage: selectedField === 'selectedCategory' ? {selectedCategory: selectedValue} : {selectedDescription: selectedValue},
        },
    });
}

/**
 * Resolves Concierge category options by adding a comment and updating the report action
 * @param reportID - The report ID where the comment should be added and the report action should be updated
 * @param notifyReportID - The report ID we should notify for new actions. This is usually the same as reportID, except when adding a comment to an expense report with a single transaction thread, in which case we want to notify the parent expense report.
 * @param reportActionID - The specific report action ID to update
 * @param selectedCategory - The category selected by the user
 * @param timezoneParam - The user's timezone
 * @param ancestors - Array of ancestor reports for proper threading
 */
function resolveConciergeCategoryOptions(
    report: OnyxEntry<Report>,
    notifyReportID: string | undefined,
    reportActionID: string | undefined,
    selectedCategory: string,
    timezoneParam: Timezone,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    conciergeReportID: string | undefined,
    ancestors: Ancestor[] = [],
) {
    resolveConciergeOptions(
        report,
        notifyReportID,
        reportActionID,
        selectedCategory,
        timezoneParam,
        'selectedCategory',
        currentUserAccountID,
        delegateAccountID,
        conciergeReportID,
        ancestors,
    );
}

/**
 * Resolves Concierge description options by adding a comment and updating the report action
 * @param reportID - The report ID where the comment should be added and the report action should be updated
 * @param notifyReportID - The report ID we should notify for new actions. This is usually the same as reportID, except when adding a comment to an expense report with a single transaction thread, in which case we want to notify the parent expense report.
 * @param reportActionID - The specific report action ID to update
 * @param selectedDescription - The description selected by the user
 * @param timezoneParam - The user's timezone
 * @param ancestors - Array of ancestor reports for proper threading
 */
function resolveConciergeDescriptionOptions(
    report: OnyxEntry<Report>,
    notifyReportID: string | undefined,
    reportActionID: string | undefined,
    selectedDescription: string,
    timezoneParam: Timezone,
    currentUserAccountID: number,
    delegateAccountID: number | undefined,
    conciergeReportID: string | undefined,
    ancestors: Ancestor[] = [],
) {
    resolveConciergeOptions(
        report,
        notifyReportID,
        reportActionID,
        selectedDescription,
        timezoneParam,
        'selectedDescription',
        currentUserAccountID,
        delegateAccountID,
        conciergeReportID,
        ancestors,
    );
}

/**
 * Enhances existing transaction thread reports with additional context for navigation
 *
 * This is NOT the same as createTransactionThreadReport - this function only adds missing
 * context fields to existing transaction threads, while createTransactionThreadReport
 * creates entirely new transaction threads with comprehensive data.
 *
 * Use this when navigating to existing transaction threads that need additional context
 * like policyID, parentReportID, etc. for proper threading and navigation.
 */
function setOptimisticTransactionThread(reportID?: string, parentReportID?: string, parentReportActionID?: string, policyID?: string) {
    if (!reportID) {
        return;
    }

    // Use merge with selective updates to avoid overwriting existing comprehensive data
    // This will only add/update the specified fields without overwriting existing data
    Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, {
        reportID,
        policyID,
        parentReportID,
        parentReportActionID,
        chatReportID: parentReportID,
        type: CONST.REPORT.TYPE.CHAT,
        // Add additional fields to ensure complete report structure
        lastReadTime: DateUtils.getDBTime(),
        lastVisibleActionCreated: DateUtils.getDBTime(),
    });
}

function clearConciergeThinkingKickoff() {
    Onyx.set(ONYXKEYS.CONCIERGE_THINKING_KICKOFF, null);
}

function setViewingPublicRoomReportID(reportID: string) {
    Onyx.set(ONYXKEYS.VIEWING_PUBLIC_ROOM_REPORT_ID, reportID);
}

function mergeReports({
    destinationReportID,
    sourceReportIDs,
    hash,
    isASAPSubmitBetaEnabled,
    accountID,
    email,
    policy,
    policyCategories,
    policyTagList,
    allTransactionViolation,
    allReportsTransactions,
    bankAccountList,
    allReports: allReportsParam,
    allReportActions = {},
    rules,
    cardList,
    isTrackIntentUser,
    personalPolicyOutputCurrency,
    selfDMReportActions,
    delegateAccountID,
    getCurrencyDecimals,
    getCurrencySymbol,
    isVendorMatchingBetaEnabled,
    isChatReportArchived,
    currentUserPersonalDetails,
    personalDetailsByLogins,
}: MergeReportsProps) {
    const reports = allReportsParam ?? allReports;
    const destinationReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`];

    const transactionsToMove: Transaction[] = [];
    const transactionIDsToMove: string[] = [];
    for (const sourceReportID of sourceReportIDs) {
        const transactions = allReportsTransactions[sourceReportID] ?? [];
        transactionsToMove.push(...transactions);
        transactionIDsToMove.push(...transactions.map((t) => t.transactionID));
    }

    const changeTransactionsReportOnyxData = getChangeTransactionsReportOnyxData({
        isVendorMatchingBetaEnabled,
        transactionIDs: transactionIDsToMove,
        isASAPSubmitBetaEnabled,
        accountID,
        email,
        newReport: destinationReport,
        policy,
        policyCategories,
        policyTagList: policyTagList ?? {},
        transactions: transactionsToMove,
        allTransactionViolation,
        reports,
        rules,
        skippedReportIDs: sourceReportIDs,
        cardList,
        isTrackIntentUser,
        personalPolicyOutputCurrency,
        selfDMReportActions,
        delegateAccountID,
        getCurrencyDecimals,
        getCurrencySymbol,
        currentUserPersonalDetails,
        personalDetailsByLogins,
    });

    const {
        optimisticData: moveOptimisticData = [],
        successData: moveSuccessData = [],
        failureData: moveFailureData = [],
        transactionIDToReportActionAndThreadData = {},
        updatedReportTotals,
        updatedReportUnheldTotals,
        updatedReportTransactionCounts,
        updatedReportNonReimbursableTotals,
        updatedReportUnheldNonReimbursableTotals,
        updatedReportReimbursableTotals,
        updatedReportUnheldReimbursableTotals,
    } = changeTransactionsReportOnyxData ?? {};

    const deleteOptimisticData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];
    const deleteSuccessData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS>> = [];
    const deleteFailureData: Array<OnyxUpdate<typeof ONYXKEYS.COLLECTION.REPORT | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS | typeof ONYXKEYS.COLLECTION.SNAPSHOT>> = [];

    const allSourceReport: Report[] = [];
    for (const sourceReportID of sourceReportIDs) {
        const sourceReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`];
        if (!sourceReport) {
            continue;
        }
        allSourceReport.push(sourceReport);

        // Mark source report as deleted
        deleteOptimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`,
            value: {
                pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                pendingFields: {
                    preview: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                },
                errors: null,
                errorFields: null,
            },
        });

        deleteSuccessData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`,
            value: null,
        });

        deleteFailureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`,
            value: sourceReport,
        });

        // Mark comments on the source report as deleted
        const reportActions = allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`];
        deleteOptimisticData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`,
            value: null,
        });

        deleteFailureData.push({
            onyxMethod: Onyx.METHOD.SET,
            key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${sourceReportID}`,
            value: reportActions ?? null,
        });

        // Mark parent report preview action as deleted (if exists)
        const parentReportID = sourceReport.parentReportID;
        const parentReportActionID = sourceReport.parentReportActionID;
        if (parentReportID && parentReportActionID) {
            const parentReportAction = allReportActions[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${parentReportID}`]?.[parentReportActionID];
            const {
                optimisticData: parentOptimisticData,
                successData: parentSuccessData,
                failureData: parentFailureData,
            } = buildOptimisticDeleteParentReportAction(parentReportID, parentReportActionID, parentReportAction, true);
            deleteOptimisticData.push(...parentOptimisticData);
            deleteSuccessData.push(...parentSuccessData);
            deleteFailureData.push(...parentFailureData);
        }
    }

    const {optimisticData: clearChatIOUOptimisticData, failureData: clearChatIOUFailureData} = clearChatIOUReportID(
        allSourceReport,
        email,
        accountID,
        allTransactionViolation,
        bankAccountList,
        isChatReportArchived,
    );
    deleteOptimisticData.push(...clearChatIOUOptimisticData);
    deleteFailureData.push(...clearChatIOUFailureData);

    const optimisticData = [...moveOptimisticData, ...deleteOptimisticData];
    const successData = [...moveSuccessData, ...deleteSuccessData];
    const failureData = [...moveFailureData, ...deleteFailureData];

    const mergedReportsAction = buildOptimisticMergedReportsAction(
        destinationReportID,
        allSourceReport.map((sourceReport) => ({reportID: sourceReport.reportID, reportName: sourceReport.reportName ?? ''})),
        transactionIDsToMove.length,
        currentUserPersonalDetails,
        delegateAccountID,
    );
    optimisticData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReportID}`,
        value: {[mergedReportsAction.reportActionID]: mergedReportsAction},
    });
    successData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReportID}`,
        value: {[mergedReportsAction.reportActionID]: {pendingAction: null}},
    });
    failureData.push({
        onyxMethod: Onyx.METHOD.MERGE,
        key: `${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${destinationReportID}`,
        value: {[mergedReportsAction.reportActionID]: null},
    });

    if (hash) {
        const optimisticSnapshotData: NullishDeep<SearchResultDataType> = {};
        const failureSnapshotData: SearchResultDataType = {};
        for (const transaction of transactionsToMove) {
            optimisticSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = {
                ...transaction,
                reportID: destinationReportID,
            };

            failureSnapshotData[`${ONYXKEYS.COLLECTION.TRANSACTION}${transaction.transactionID}`] = transaction;
        }
        for (const sourceReportID of sourceReportIDs) {
            const sourceReport = reports?.[`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`];
            if (sourceReport) {
                optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`] = {
                    ...sourceReport,
                    pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE,
                    errors: null,
                } as NullishDeep<Report>;

                failureSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${sourceReportID}`] = {...sourceReport, pendingAction: sourceReport.pendingAction ?? null};
            }
        }
        if (destinationReport) {
            optimisticSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`] = {
                ...destinationReport,
                total: updatedReportTotals?.[destinationReportID] ?? destinationReport.total,
                unheldTotal: updatedReportUnheldTotals?.[destinationReportID] ?? destinationReport.unheldTotal,
                transactionCount: updatedReportTransactionCounts?.[destinationReportID] ?? destinationReport.transactionCount,
                reimbursableTotal: updatedReportReimbursableTotals?.[destinationReportID] ?? destinationReport.reimbursableTotal,
                unheldReimbursableTotal: updatedReportUnheldReimbursableTotals?.[destinationReportID] ?? destinationReport.unheldReimbursableTotal,
                nonReimbursableTotal: updatedReportNonReimbursableTotals?.[destinationReportID] ?? destinationReport.nonReimbursableTotal,
                unheldNonReimbursableTotal: updatedReportUnheldNonReimbursableTotals?.[destinationReportID] ?? destinationReport.unheldNonReimbursableTotal,
            };

            failureSnapshotData[`${ONYXKEYS.COLLECTION.REPORT}${destinationReportID}`] = {...destinationReport};
        }

        optimisticData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                data: optimisticSnapshotData,
            },
        });
        failureData.push({
            onyxMethod: Onyx.METHOD.MERGE,
            key: `${ONYXKEYS.COLLECTION.SNAPSHOT}${hash}`,
            value: {
                data: failureSnapshotData,
            },
        });
    }

    const parameters: MergeReportsParams = {
        reportID: destinationReportID,
        sourceReportIDList: sourceReportIDs,
        transactionIDToReportActionAndThreadData: JSON.stringify(transactionIDToReportActionAndThreadData),
        mergedReportsReportActionID: mergedReportsAction.reportActionID,
    };

    API.write(WRITE_COMMANDS.MERGE_REPORTS, parameters, {
        optimisticData,
        successData,
        failureData,
    });
}

/** Saves the message the user is typing into the Concierge prompt box on the home page. */
function saveConciergePromptDraft(draft: string | null) {
    Onyx.set(ONYXKEYS.CONCIERGE_PROMPT_DRAFT, draft);
}

export type {Video, GuidedSetupData, GuidedSetupTask, TaskForParameters, IntroSelected, OpenReportActionParams};

export {
    addAttachmentWithComment,
    addComment,
    addPolicyReport,
    broadcastUserIsTyping,
    buildOptimisticChangePolicyData,
    buildOptimisticResolvedFollowups,
    clearAddRoomMemberError,
    clearAvatarErrors,
    clearDeleteTransactionNavigateBackUrl,
    clearDeleteTransactionNavigateBackUrlAfterTransitions,
    clearIOUError,
    clearReportErrors,
    clearNewRoomFormError,
    clearExpiredOpenReportResults,
    setNewRoomFormLoading,
    clearPolicyRoomNameErrors,
    clearPrivateNotesError,
    clearStaleDMRecoveryTargetByTargetReportID,
    clearReportFieldKeyErrors,
    completeOnboarding,
    extractRHPVariantFromResponse,
    createNewReport,
    openSupportTicket,
    isNoSupportRepAvailableResponse,
    dismissFailedSupportTicket,
    navigateToSupportTicket,
    clearAllReportActionDrafts,
    clearReportActionDrafts,
    deleteReportComment,
    deleteReportField,
    dismissTrackExpenseActionableWhisper,
    doneCheckingPublicRoom,
    downloadReportPDF,
    editReportComment,
    explain,
    exportReportToCSV,
    exportReportToPDF,
    shareReport,
    exportToIntegration,
    fetchReportNames,
    reExportFailedReports,
    joinReportViaSecureLink,
    flagComment,
    getExpectedOpenReportResultID,
    getMostRecentReportID,
    getNewerActions,
    getOlderActions,
    getReportPrivateNote,
    handleUserDeletedLinksInHtml,
    hasErrorInPrivateNotes,
    inviteToGroupChat,
    buildInviteToRoomOnyxData,
    inviteToRoom,
    inviteToRoomAction,
    joinRoom,
    leaveGroupChat,
    leaveRoom,
    markAsManuallyExported,
    markCommentAsUnread,
    flagReportNavigatedAway,
    clearReportNavigatedAway,
    navigateToAndOpenChildReport,
    navigateToAndOpenReport,
    navigateToAndOpenReportWithAccountIDs,
    navigateToAndCreateGroupChat,
    navigateToConciergeChat,
    navigateToConciergeChatAndDeleteReport,
    clearCreateChatError,
    openReport,
    openReportStatusPage,
    openRoomMembersPage,
    readNewestAction,
    removeFromGroupChat,
    removeFromRoom,
    resolveActionableMentionWhisper,
    resolveActionableMentionConfirmWhisper,
    resolveActionableReportMentionWhisper,
    resolveConciergeCategoryOptions,
    resolveConciergeDescriptionOptions,
    savePrivateNotesDraft,
    saveReportActionDraft,
    saveReportDraftComment,
    searchInServer,
    searchUserInServer,
    setDeleteTransactionNavigateBackUrl,
    setGroupDraft,
    setIsComposerFullSize,
    shouldShowReportActionNotification,
    showReportActionNotification,
    startNewChat,
    subscribeToReportLeavingEvents,
    clearAgentZeroProcessingIndicator,
    clearConciergeThinkingKickoff,
    subscribeToReportReasoningEvents,
    unsubscribeFromReportReasoningChannel,
    subscribeToReportTypingEvents,
    togglePinnedState,
    toggleSubscribeToChildReport,
    unsubscribeFromLeavingRoomReportChannel,
    unsubscribeFromReportChannel,
    updateDescription,
    updateGroupChatAvatar,
    updatePolicyRoomAvatar,
    updateGroupChatMemberRoles,
    updateChatName,
    updateLastVisitTime,
    updateLoadingInitialReportAction,
    markLocalReportActionsAsLoaded,
    updateNotificationPreference,
    updatePolicyRoomName,
    updatePrivateNotes,
    updateReportField,
    updateReportName,
    updateRoomVisibility,
    updateWriteCapability,
    deleteAppReport,
    mergeReports,
    getOptimisticChatReport,
    saveReportDraft,
    moveIOUReportToPolicy,
    moveIOUReportToPolicyAndInviteSubmitter,
    convertIOUReportToExpenseReport,
    dismissChangePolicyModal,
    changeReportPolicy,
    changeReportPolicyAndInviteSubmitter,
    removeFailedReport,
    createTransactionThreadReport,
    openRecipientPicker,
    openUnreportedExpense,
    optimisticReportLastData,
    setOptimisticTransactionThread,
    prepareOnyxDataForCleanUpOptimisticParticipants,
    pruneReportActionPagesToNewestWindow,
    getGuidedSetupDataForOpenReport,
    getReportChannelName,
    setViewingPublicRoomReportID,
    saveConciergePromptDraft,
};
