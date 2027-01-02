import type {LocaleContextProps, LocalizedTranslate} from '@components/LocaleContextProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';
import usePrevious from '@hooks/usePrevious';

// eslint-disable-next-line @dword-design/import-alias/prefer-alias
import {getDisplayNameForParticipant, getReportOrDraftReport} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {
    Card,
    OnyxInputOrEntry,
    OriginalMessageIOU,
    PersonalDetails,
    PersonalDetailsList,
    Policy,
    PrivatePersonalDetails,
    ReportMetadata,
    ReportNameValuePairs,
    Transaction,
    VisibleReportActions,
} from '@src/types/onyx';
import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {DecisionName, OriginalMessageMergedReports, OriginalMessageReimbursed} from '@src/types/onyx/OriginalMessage';
import type Report from '@src/types/onyx/Report';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {Message, OldDotReportAction, PolicyChangeLogCopyReportActionNames, ReportActions} from '@src/types/onyx/ReportAction';
import type ReportActionName from '@src/types/onyx/ReportActionName';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {Locale as DateFnsLocale} from 'date-fns';
import type {NullishDeep, OnyxCollection, OnyxEntry, OnyxKey, OnyxUpdate} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

/* eslint-disable max-lines */
import {format, parseJSON} from 'date-fns';
import {fastMerge, Str} from 'expensify-common';
import clone from 'lodash/clone';
import isEmpty from 'lodash/isEmpty';
import Onyx from 'react-native-onyx';

import type {MessageElementBase, MessageTextElement} from './MessageElement';
import type {OptimisticIOUReportAction, PartialReportAction} from './ReportUtils';

import {isBillPayHistoryAction} from './BillPayReportActionUtils';
import {isBillReport} from './BillUtils';
import {getBankName, getCustomOrFormattedFeedName, getEffectiveFeedReimbursable, isCardPendingActivate} from './CardUtils';
import {getDecodedCategoryName, normalizeCategoryAuditName} from './CategoryUtils';
import {convertAmountToDisplayString, convertToBackendAmount, convertToShortDisplayString} from './CurrencyUtils';
import DateUtils from './DateUtils';
import {getFormattedDistanceInUnits} from './DistanceDisplayUtils';
import {getEnvironmentURL, getOldDotEnvironmentURL} from './Environment/Environment';
import getBase62ReportID from './getBase62ReportID';
import {isReportMessageAttachment} from './isReportMessageAttachment';
import {toLocaleOrdinal} from './LocaleDigitUtils';
import {formatPhoneNumber as legacyFormatPhoneNumber} from './LocalePhoneNumber';
import {formatList, formatMessageElementList} from './Localize';
import Log from './Log';
import getReportURLForCurrentContext from './Navigation/helpers/getReportURLForCurrentContext';
import {getIsOffline, subscribe as subscribeNetworkState} from './NetworkState';
import {hasKey} from './ObjectUtils';
import Parser from './Parser';
import {arePersonalDetailsMissing, getEffectiveDisplayName, temporaryGetDisplayNameOrDefault} from './PersonalDetailsUtils';
import {canCreateRoomsOnPolicy} from './PolicyUtils/permissions';
import {formatTaxRateName} from './PolicyUtils/tax';
import stripFollowupListFromHtml from './ReportActionFollowupUtils/stripFollowupListFromHtml';
import {getOriginalMessage, getReportActionHtml, getReportActionMessage, getReportActionText, getTextFromHtml} from './ReportActionMessageUtils';
import {isActionOfType, isDynamicExternalWorkflowApproveFailedAction, isModifiedExpenseAction, isMoneyRequestAction} from './ReportActionTypeGuards';
import {doesReportContainRequestsFromMultipleUsers} from './ReportTransactions';
import StringUtils from './StringUtils';
import {getAutoReportingOffsetDisplayName, parseAutoReportingOffset} from './SubmissionScheduleUtils';
import {getWorkArrangementLabel} from './WorkArrangementUtils';
import {getUnitTranslationKey, getWorkspaceAddressStreetLines} from './WorkspaceDisplayUtils';
import {getReportFieldTypeTranslationKey} from './WorkspaceReportFieldUtils';

type LastVisibleMessage = {
    lastMessageText: string;
    lastMessageHtml?: string;
};

type MemberChangeMessageUserMentionElement = {
    readonly kind: 'userMention';
    readonly accountID: number;
} & MessageElementBase;

type MemberChangeMessageRoomReferenceElement = {
    readonly kind: 'roomReference';
    readonly roomName: string;
    readonly roomID: number;
} & MessageElementBase;

type MemberChangeMessageElement = MessageTextElement | MemberChangeMessageUserMentionElement | MemberChangeMessageRoomReferenceElement;

type SystemMessageRun = {
    /** IDs of every canonical action represented by this run, in chronological order. */
    reportActionIDs: string[];

    /** Oldest action supplies the normal actor header and timestamp in either list direction. */
    earliestReportAction: ReportAction;

    /** Whether every member action is currently present in the displayed action list. */
    isExpanded: boolean;
};

type SystemMessageDisplayState = {
    /** Actions that map one-to-one to rendered rows in the money-request audit list. */
    displayReportActions: ReportAction[];

    /** Collapsible runs keyed by the first action that represents the run. */
    runsByAnchorReportActionID: Map<string, SystemMessageRun>;

    /** Displayed row index for every canonical action, including members of collapsed runs. */
    reportActionIDToDisplayIndex: Map<string, number>;
};

function isPolicyExpenseChat(report: OnyxInputOrEntry<Report>): boolean {
    return report?.chatType === CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT || !!(report && typeof report === 'object' && 'isPolicyExpenseChat' in report && report.isPolicyExpenseChat);
}

function isHarvestCreatedExpenseReport(origin?: string, originalID?: string): boolean {
    return !!originalID && origin === 'harvest';
}

const paySiblingCache = new WeakMap<ReportActions, Set<string>>();
const crossBorderPayEntryIDsCache = new WeakMap<ReportActions, Set<number>>();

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

let deprecatedIsNetworkOffline = getIsOffline();
subscribeNetworkState(() => {
    deprecatedIsNetworkOffline = getIsOffline();
});

let deprecatedCurrentUserAccountID: number | undefined;
Onyx.connect({
    key: ONYXKEYS.SESSION,
    callback: (value) => {
        // When signed out, value is undefined
        if (!value) {
            return;
        }

        deprecatedCurrentUserAccountID = value.accountID;
    },
});

let allReportNameValuePair: OnyxCollection<ReportNameValuePairs>;
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    callback: (value) => {
        if (!value) {
            return;
        }
        allReportNameValuePair = value;
    },
});

let environmentURL: string;
getEnvironmentURL().then((url: string) => (environmentURL = url));

let oldDotEnvironmentURL: string;
getOldDotEnvironmentURL().then((url: string) => (oldDotEnvironmentURL = url));

/*
 * Url to the Xero non reimbursable expenses list
 */
const XERO_NON_REIMBURSABLE_EXPENSES_URL = 'https://go.xero.com/Bank/BankAccounts.aspx';

/*
 * Url to the NetSuite global search, which should be suffixed with the reportID.
 */
const NETSUITE_NON_REIMBURSABLE_EXPENSES_URL_PREFIX =
    'https://system.netsuite.com/app/common/search/ubersearchresults.nl?quicksearch=T&searchtype=Uber&frame=be&Uber_NAMEtype=KEYWORDSTARTSWITH&Uber_NAME=';

/*
 * Url prefix to any Salesforce transaction or transaction list.
 */
const SALESFORCE_EXPENSES_URL_PREFIX = 'https://login.salesforce.com/';

/*
 * Url to the QBO expenses list
 */
const QBO_EXPENSES_URL = 'https://qbo.intuit.com/app/expenses';

const REPORT_FIELD_TYPE_VALUES = Object.values(CONST.REPORT_FIELD_TYPES);

const POLICY_CHANGE_LOG_ARRAY = new Set<ReportActionName>(Object.values(CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG));

const MEMBER_CHANGE_ARRAY = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM,
    CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.REMOVE_FROM_ROOM,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_FROM_ROOM,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_POLICY,
]);

// This list is intentionally independent from every POLICY_CHANGE_LOG constant and from the content-router resolver map.
// New policy actions must opt in here after they are confirmed to be passive audit content.
const SYSTEM_POLICY_CHANGE_LOG_ACTION_TYPES = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_AGENT_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_BUDGET,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EXPENSIFY_CARD_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_INTEGRATION,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_VENDOR,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_ACCOUNTING,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CATEGORIES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CODING_RULES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_CURRENCY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_DISTANCE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_EMPLOYEES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_HR,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_INVOICES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_OVERVIEW,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_PER_DIEM,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RECEIPT_PARTNERS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_REPORT_FIELDS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_RULES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAGS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TAXES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TIME_TRACKING,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_TRAVEL,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.COPY_WORKFLOWS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_FORCE_UPGRADE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.CORPORATE_UPGRADE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_AGENT_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_ALL_TAGS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_BUDGET,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_SUB_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_MULTIPLE_TAGS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAG,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_TAGS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INDIVIDUAL_BUDGET_NOTIFICATION,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_ROOM,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_EXPENSIFY_CARD_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SHARED_BUDGET_NOTIFICATION,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.TEAM_DOWNGRADE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AGENT_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUDIT_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_BUDGET,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_COMMUTER_EXCLUSIONS,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_SUB_RATE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EXPENSIFY_CARD_RULE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_CHOICE,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSER,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_NAME,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED,
    CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE,
]);

const SIMPLE_MESSAGE_ACTION_TYPES = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED,
    CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
    CONST.REPORT.ACTIONS.TYPE.HOLD,
    CONST.REPORT.ACTIONS.TYPE.HOLD_COMMENT,
    CONST.REPORT.ACTIONS.TYPE.UNHOLD,
    CONST.REPORT.ACTIONS.TYPE.REJECTEDTRANSACTION_THREAD,
    CONST.REPORT.ACTIONS.TYPE.REJECTED_TRANSACTION_MARKASRESOLVED,
    CONST.REPORT.ACTIONS.TYPE.RETRACTED,
    CONST.REPORT.ACTIONS.TYPE.REOPENED,
    CONST.REPORT.ACTIONS.TYPE.CHANGE_POLICY,
    CONST.REPORT.ACTIONS.TYPE.DELETED_TRANSACTION,
    CONST.REPORT.ACTIONS.TYPE.UNDELETED_TRANSACTION,
    CONST.REPORT.ACTIONS.TYPE.MERGED_WITH_CASH_TRANSACTION,
    CONST.REPORT.ACTIONS.TYPE.MERGED_EXPENSE_DELETED,
    CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS,
    CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION,
    CONST.REPORT.ACTIONS.TYPE.RESOLVED_DUPLICATES,
    CONST.REPORT.ACTIONS.TYPE.DEMOTED_FROM_WORKSPACE,
    CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL,
    CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL,
    CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION,
]);

const SYSTEM_MESSAGE_ACTION_TYPES = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.MODIFIED_EXPENSE,
    CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION,
    CONST.REPORT.ACTIONS.TYPE.MOVED,
    CONST.REPORT.ACTIONS.TYPE.RENAMED,
    CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
    CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN,
    CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING,
    CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN,
    CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
    CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED,
    CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL,
    CONST.REPORT.ACTIONS.TYPE.REROUTE,
    CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER,
    CONST.REPORT.ACTIONS.TYPE.REMOVED_FROM_APPROVAL_CHAIN,
    CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED,
    CONST.REPORT.ACTIONS.TYPE.CARD_FROZEN,
    CONST.REPORT.ACTIONS.TYPE.CARD_UNFROZEN,
    CONST.REPORT.ACTIONS.TYPE.CARD_DEACTIVATED,
    CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.LEAVE_ROOM,
    CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_MATCH_VENDOR,
    CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE,
    CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE,
    CONST.REPORT.ACTIONS.TYPE.UNREPORTED_TRANSACTION,
    CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS,
    CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
    CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION,
    CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT,
    CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
    CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
]);

const NON_COLLAPSIBLE_SYSTEM_MESSAGE_ACTION_TYPES = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
    CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED,
    CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN,
    CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING,
    CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN,
    CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
    CONST.REPORT.ACTIONS.TYPE.OUTDATED_BANK_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACCOUNT_CHANGED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
    CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP,
    CONST.REPORT.ACTIONS.TYPE.RECEIPT_SCAN_FAILED,
    CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED,
    CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED,
    CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED,
]);

// A Map lookup only matches codes we list, so a reason like "toString" can't resolve to an Object prototype member
const PAYOUT_FAILURE_REASONS = new Map(Object.entries(CONST.WISE.PAYOUT_FAILURE_REASON));

const deprecatedOldDotReportActions = new Set<ReportActionName>([
    CONST.REPORT.ACTIONS.TYPE.DELETED_ACCOUNT,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
    CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP_REQUESTED,
    CONST.REPORT.ACTIONS.TYPE.DONATION,
]);

function isCreatedAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED;
}

function hasDeletedMessage(reportAction: OnyxInputOrEntry<ReportAction | OptimisticIOUReportAction>): boolean {
    const message = reportAction?.message ?? [];

    if (!Array.isArray(message)) {
        return message?.html === '' || !!message?.deleted;
    }

    // A legacy deleted comment has either an empty array or an object with html field with empty string as value
    const isLegacyDeletedComment = message.length === 0 || message.at(0)?.html === '';
    if (isLegacyDeletedComment || !!message.at(0)?.deleted) {
        return true;
    }

    const originalMessage = getOriginalMessage<ReportActionName>(reportAction);
    return !!originalMessage && typeof originalMessage === 'object' && 'deleted' in originalMessage && !!originalMessage?.deleted;
}

function isDeletedAction(reportAction: OnyxInputOrEntry<ReportAction | OptimisticIOUReportAction>): boolean {
    // Most actions are not deleted, so check the message before the list of excluded action types
    if (!hasDeletedMessage(reportAction)) {
        return false;
    }

    if (isInviteOrRemovedAction(reportAction) || isActionableMentionWhisper(reportAction) || isActionableCardFraudAlert(reportAction)) {
        return false;
    }

    if (reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.HOLD || reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.UNHOLD) {
        return false;
    }

    // for report actions with this type we get an empty array as message by design
    if (
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DIRECTOR_INFORMATION_REQUIRED ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.MERGED_EXPENSE_DELETED ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES ||
        reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_DISPLAY_NAME ||
        isCardIssuedAction(reportAction) ||
        isPolicyCopyReportAction(reportAction)
    ) {
        return false;
    }

    return true;
}

/**
 * This function will add attachment ID attribute on img and video HTML tags inside the passed html content
 * of a report action. For newer attachments, it will use the existing attachmentID unique id value. otherwise, it falls back to the reportActionID concatenated
 * with the order index that the attachment appears inside the report action message, so as to identify
 * attachments with identical source inside a report action.
 */
function getHtmlWithAttachmentID(html: string, reportActionID: string | undefined) {
    if (!reportActionID) {
        return html;
    }

    let index = 0;
    return html.replaceAll(CONST.REGEX.ATTACHMENT.ATTACHMENT, (match) => {
        const attachmentID = match.match(CONST.REGEX.ATTACHMENT.ATTACHMENT_ID)?.[2];

        // If the attachment ID is already present, skip it
        return attachmentID ? match : match.replaceAll(CONST.REGEX.ATTACHMENT.ATTACHMENT_REGEX, (m) => m.concat(`${CONST.ATTACHMENT_ID_ATTRIBUTE}="${reportActionID}_${++index}" `));
    });
}

function isDeletedParentAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return (getReportActionMessage(reportAction)?.isDeletedParentAction ?? false) && (reportAction?.childVisibleActionCount ?? 0) > 0;
}

function isReversedTransaction(reportAction: OnyxInputOrEntry<ReportAction | OptimisticIOUReportAction>) {
    return (getReportActionMessage(reportAction)?.isReversedTransaction ?? false) && (reportAction?.childVisibleActionCount ?? 0) > 0;
}

function isPendingRemove(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return getReportActionMessage(reportAction)?.moderationDecision?.decision === CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE;
}

/**
 * Derives the moderation decision and whether the action is flagged from the action itself.
 * Used by leaves that previously received the equivalent values as props from ReportActionItem.
 */
function getModerationFlagState(reportAction: OnyxInputOrEntry<ReportAction>): {latestDecision: DecisionName | undefined; hasBeenFlagged: boolean} {
    // Moderation only applies to ADD_COMMENT actions
    if (reportAction?.actionName !== CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) {
        return {latestDecision: undefined, hasBeenFlagged: false};
    }
    const latestDecision = getReportActionMessage(reportAction)?.moderationDecision?.decision;
    const hasBeenFlagged =
        !!latestDecision &&
        ![CONST.MODERATION.MODERATOR_DECISION_APPROVED, CONST.MODERATION.MODERATOR_DECISION_PENDING].some((item) => item === latestDecision) &&
        !isPendingRemove(reportAction);
    return {latestDecision, hasBeenFlagged};
}

function isExportedToIntegrationAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION);
}

function isReportPreviewAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW);
}

function isSubmittedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED);
}

function isSubmittedAndClosedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED);
}

function isDynamicExternalWorkflowSubmitAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) && getOriginalMessage(reportAction)?.workflow === CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL;
}

function isMarkAsClosedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CLOSED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CLOSED) && !!getOriginalMessage(reportAction)?.amount;
}

function isApprovedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.APPROVED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.APPROVED);
}

function isUnapprovedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.UNAPPROVED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED);
}

function isForwardedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.FORWARDED);
}

function getForwardedReportActionMessage(reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED>>, translate: LocalizedTranslate): string {
    const originalMessage = getOriginalMessage(reportAction);
    if (originalMessage?.workflow === CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL && originalMessage?.to) {
        return translate('iou.forwarded');
    }
    return translate('iou.forwarded', originalMessage?.message);
}

function isDynamicExternalWorkflowSubmitFailedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED);
}

function getMostRecentActiveDEWSubmitFailedAction(reportActions: OnyxEntry<ReportActions> | ReportAction[]): ReportAction | undefined {
    const actionsArray = Array.isArray(reportActions) ? reportActions : Object.values(reportActions ?? {});
    let mostRecentDewSubmitFailedAction: ReportAction | undefined;
    let mostRecentSubmittedAction: ReportAction | undefined;
    for (const action of actionsArray) {
        if (isDynamicExternalWorkflowSubmitFailedAction(action)) {
            if (!mostRecentDewSubmitFailedAction || (action.created && mostRecentDewSubmitFailedAction.created && action.created > mostRecentDewSubmitFailedAction.created)) {
                mostRecentDewSubmitFailedAction = action;
            }
        } else if (isSubmittedAction(action)) {
            if (!mostRecentSubmittedAction || (action.created && mostRecentSubmittedAction.created && action.created > mostRecentSubmittedAction.created)) {
                mostRecentSubmittedAction = action;
            }
        }
    }
    if (!mostRecentDewSubmitFailedAction) {
        return undefined;
    }
    if (!mostRecentSubmittedAction || mostRecentDewSubmitFailedAction.created > mostRecentSubmittedAction.created) {
        return mostRecentDewSubmitFailedAction;
    }
    return undefined;
}

/** Checks if there's a pending DEW submission in progress. */
function hasPendingDEWSubmit(reportMetadata: OnyxEntry<ReportMetadata>, isDEWPolicy: boolean): boolean {
    return isDEWPolicy && reportMetadata?.pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.SUBMIT;
}

/** Actions that clear a DEW_APPROVE_FAILED error (approval succeeded or report was retracted/reopened). */
function isActionThatSupersedesDEWApproveFailure(action: ReportAction): boolean {
    return isApprovedAction(action) || isForwardedAction(action) || isRetractedAction(action) || isReopenedAction(action);
}

function getMostRecentActiveDEWApproveFailedAction(reportActions: OnyxEntry<ReportActions> | ReportAction[]): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> | undefined {
    const actionsArray = Array.isArray(reportActions) ? reportActions : Object.values(reportActions ?? {});
    let mostRecentDewApproveFailedAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED> | undefined;
    let mostRecentSupersedingAction: ReportAction | undefined;
    for (const action of actionsArray) {
        if (isDynamicExternalWorkflowApproveFailedAction(action)) {
            if (!mostRecentDewApproveFailedAction || (action.created && mostRecentDewApproveFailedAction.created && action.created > mostRecentDewApproveFailedAction.created)) {
                mostRecentDewApproveFailedAction = action;
            }
        } else if (isActionThatSupersedesDEWApproveFailure(action)) {
            if (!mostRecentSupersedingAction || (action.created && mostRecentSupersedingAction.created && action.created > mostRecentSupersedingAction.created)) {
                mostRecentSupersedingAction = action;
            }
        }
    }
    if (!mostRecentDewApproveFailedAction) {
        return undefined;
    }
    if (!mostRecentSupersedingAction || mostRecentDewApproveFailedAction.created > mostRecentSupersedingAction.created) {
        return mostRecentDewApproveFailedAction;
    }
    return undefined;
}

function hasPendingDEWApprove(reportMetadata: OnyxEntry<ReportMetadata>, isDEWPolicy: boolean): boolean {
    return isDEWPolicy && reportMetadata?.pendingExpenseAction === CONST.EXPENSE_PENDING_ACTION.APPROVE;
}

function isDynamicExternalWorkflowForwardedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.FORWARDED) && getOriginalMessage(reportAction)?.workflow === CONST.POLICY.APPROVAL_MODE.DYNAMICEXTERNAL;
}

function isMovedTransactionAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MOVED_TRANSACTION);
}

function isMovedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MOVED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MOVED);
}

function isPolicyChangeLogAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<ValueOf<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG>> {
    return reportAction?.actionName ? POLICY_CHANGE_LOG_ARRAY.has(reportAction.actionName) : false;
}

function isApprovalFlowAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED) ||
        isMarkAsClosedAction(reportAction) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.APPROVED) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.FORWARDED)
    );
}

function isSimpleMessageAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return !!reportAction && (SIMPLE_MESSAGE_ACTION_TYPES.has(reportAction.actionName) || isUnapprovedAction(reportAction) || isRejectedAction(reportAction));
}

/**
 * Whether an action is system-generated audit-trail content eligible for collapse classification.
 * Structural previews and interactive/actionable rows are deliberately excluded so new action types opt in explicitly.
 */
function isSystemMessageAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction {
    if (
        !reportAction ||
        reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL ||
        reportAction.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL
    ) {
        return false;
    }

    return (
        isApprovalFlowAction(reportAction) ||
        isPayAction(reportAction) ||
        isSimpleMessageAction(reportAction) ||
        isOldDotReportAction(reportAction) ||
        isMemberChangeAction(reportAction) ||
        SYSTEM_POLICY_CHANGE_LOG_ACTION_TYPES.has(reportAction.actionName) ||
        SYSTEM_MESSAGE_ACTION_TYPES.has(reportAction.actionName)
    );
}

/**
 * Whether a system message may be hidden inside an expandable run.
 * Error/status actions remain standalone so their feedback and recovery controls stay visible.
 */
function isCollapsibleSystemMessageAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction {
    return (
        isSystemMessageAction(reportAction) &&
        !reportAction.pendingAction &&
        !reportAction.error &&
        isEmpty(reportAction.errors) &&
        !hasReasoning(reportAction) &&
        !reportAction.childVisibleActionCount &&
        !NON_COLLAPSIBLE_SYSTEM_MESSAGE_ACTION_TYPES.has(reportAction.actionName)
    );
}

/**
 * Creates a displayed report-action list while retaining a lookup from every canonical action to its rendered row.
 * A run stays expanded when pagination extends it as long as any prior member ID remains in expandedReportActionIDs.
 */
function getSystemMessageDisplayState(
    reportActions: ReportAction[],
    expandedReportActionIDs: ReadonlySet<string>,
    forceExpandedReportActionIDs: readonly string[] = [],
): SystemMessageDisplayState {
    const displayReportActions: ReportAction[] = [];
    const runsByAnchorReportActionID = new Map<string, SystemMessageRun>();
    const reportActionIDToDisplayIndex = new Map<string, number>();
    const forcedExpandedIDs = new Set(forceExpandedReportActionIDs.filter(Boolean));
    // Build the same oldest-first, bounded runs for the ascending and inverted audit lists.
    // CREATED is always logically oldest, even when its timestamp is later than other actions.
    const firstAction = reportActions.at(0);
    const lastAction = reportActions.at(-1);
    const isNewestFirst = !!firstAction && !!lastAction && isNewerReportAction(firstAction, lastAction);
    const chronologicalActions = isNewestFirst ? [...reportActions].reverse() : reportActions;

    const appendAction = (reportAction: ReportAction) => {
        reportActionIDToDisplayIndex.set(reportAction.reportActionID, displayReportActions.length);
        displayReportActions.push(reportAction);
    };

    for (let index = 0; index < chronologicalActions.length;) {
        const reportAction = chronologicalActions.at(index);
        if (!reportAction) {
            index++;
            continue;
        }

        // Database timestamps are UTC even when they omit the timezone suffix.
        const earliestTime = parseJSON(reportAction.created).getTime();
        const actorAccountID = getReportActionActorAccountID(reportAction, undefined, undefined);
        if (!isCollapsibleSystemMessageAction(reportAction) || !actorAccountID || !Number.isFinite(earliestTime)) {
            appendAction(reportAction);
            index++;
            continue;
        }

        let runEndIndex = index + 1;
        while (runEndIndex < chronologicalActions.length) {
            const nextAction = chronologicalActions.at(runEndIndex);
            if (!isCollapsibleSystemMessageAction(nextAction)) {
                break;
            }
            const elapsedTime = parseJSON(nextAction.created).getTime() - earliestTime;
            if (
                !Number.isFinite(elapsedTime) ||
                elapsedTime < 0 ||
                elapsedTime > CONST.REPORT.ACTIONS.MAX_SYSTEM_MESSAGE_COLLAPSE_TIME ||
                Number(getReportActionActorAccountID(nextAction, undefined, undefined)) !== Number(actorAccountID) ||
                getDelegateAccountIDFromReportAction(nextAction) !== getDelegateAccountIDFromReportAction(reportAction) ||
                getHumanAgentAccountIDFromReportAction(nextAction) !== getHumanAgentAccountIDFromReportAction(reportAction) ||
                getSupportAccountIDFromReportAction(nextAction) !== getSupportAccountIDFromReportAction(reportAction)
            ) {
                break;
            }
            runEndIndex++;
        }

        const runActions = chronologicalActions.slice(index, runEndIndex);
        if (runActions.length === 1) {
            appendAction(reportAction);
            index = runEndIndex;
            continue;
        }

        const reportActionIDs = runActions.map((action) => action.reportActionID);
        const isExpanded = reportActionIDs.some((reportActionID) => expandedReportActionIDs.has(reportActionID) || forcedExpandedIDs.has(reportActionID));
        const anchorAction = (isNewestFirst ? runActions.at(-1) : reportAction) ?? reportAction;
        runsByAnchorReportActionID.set(anchorAction.reportActionID, {reportActionIDs, earliestReportAction: reportAction, isExpanded});

        if (isExpanded) {
            for (const runAction of runActions) {
                appendAction(runAction);
            }
        } else {
            const anchorDisplayIndex = displayReportActions.length;
            displayReportActions.push(anchorAction);
            for (const reportActionID of reportActionIDs) {
                reportActionIDToDisplayIndex.set(reportActionID, anchorDisplayIndex);
            }
        }

        index = runEndIndex;
    }

    if (isNewestFirst) {
        displayReportActions.reverse();
        for (const [reportActionID, index] of reportActionIDToDisplayIndex) {
            reportActionIDToDisplayIndex.set(reportActionID, displayReportActions.length - 1 - index);
        }
    }

    return {displayReportActions, runsByAnchorReportActionID, reportActionIDToDisplayIndex};
}

function isAddCommentAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT);
}

function isCreatedTaskReportAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) && !!getOriginalMessage(reportAction)?.taskReportID;
}

function isCreatedSupportTicketReportAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) && reportAction.childType === CONST.REPORT.TYPE.SUPPORT_TICKET;
}

function isTripPreview(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TRIP_PREVIEW);
}

function isHoldAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.HOLD> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.HOLD);
}

function isReimbursementDirectionInformationRequiredAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DIRECTOR_INFORMATION_REQUIRED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DIRECTOR_INFORMATION_REQUIRED);
}

function isCardBrokenConnectionAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN | typeof CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS> {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS)
    );
}

function getPersonalCardName(card: Card | undefined, originalCardName: string | undefined): string {
    return originalCardName ?? card?.cardName ?? (card ? getBankName(card.bank) : '');
}

function getCardConnectionBrokenMessage(
    card: Card | undefined,
    originalCardName: string | undefined,
    translate: LocaleContextProps['translate'],
    is30DaysReminder: boolean,
    connectionLink?: string,
) {
    const cardName = getPersonalCardName(card, originalCardName);
    return is30DaysReminder
        ? translate('personalCard.conciergeBrokenConnection30Days', cardName, connectionLink)
        : translate('personalCard.conciergeBrokenConnection', cardName, connectionLink);
}

function getElsewherePaymentReportActionMessage(translate: LocalizedTranslate, originalMessage: OriginalMessageIOU | undefined, payer?: string): string {
    if (originalMessage?.isSubmitterMarkedPaymentReceived) {
        return translate('iou.receivedPaymentReportAction', payer);
    }

    return translate('iou.paidElsewhere', payer, originalMessage?.comment?.trim());
}

function getElsewherePaymentReportActionMessageBG(originalMessage: OriginalMessageIOU | undefined, payer?: string): string {
    if (originalMessage?.isSubmitterMarkedPaymentReceived) {
        return `${payer ? `${payer} ` : ''}received payment`;
    }

    const comment = originalMessage?.comment?.trim();
    return `${payer ? `${payer} ` : ''}marked as paid${comment ? `, saying "${comment}"` : ''}`;
}

/**
 * Builds the payment message for a cross-border FX reimbursement, which reports the amount credited to the employee
 * in their deposit currency plus both account last-4s, since the company and employee move different currencies.
 *
 * Returns undefined for any payment that did not record both a credited amount and the currency it is in, so callers
 * can fall through to the wording that names the report total instead.
 */
function getCrossBorderReimbursedMessage(
    translate: LocalizedTranslate,
    originalMessage: Pick<OriginalMessageIOU | OriginalMessageReimbursed, 'creditedAmount' | 'creditedCurrency' | 'debitBankAccountLast4' | 'creditBankAccountLast4'>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    fallbackDebitBankAccountLast4?: string,
): string | undefined {
    const {creditedAmount, creditedCurrency} = originalMessage;
    if (!creditedAmount || !creditedCurrency) {
        return undefined;
    }

    return translate('iou.reimbursedCrossBorder', {
        amount: convertToDisplayString(creditedAmount, creditedCurrency),
        debitBankAccount: originalMessage.debitBankAccountLast4 ?? fallbackDebitBankAccountLast4 ?? '',
        creditBankAccount: originalMessage.creditBankAccountLast4 ?? '',
    });
}

function getPaymentMessageWithExpectedDate(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, paymentMessage: string, expectedDate: string | undefined): string {
    if (!expectedDate) {
        return paymentMessage;
    }

    const formattedExpectedDate = DateUtils.formatWithUTCTimeZone(expectedDate, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, dateFnsLocale);
    if (!formattedExpectedDate) {
        return paymentMessage;
    }
    const expectedDateMessage = translate('nextStep.message.waitingForPayment', {
        actorType: CONST.NEXT_STEP.ACTOR_TYPE.UNSPECIFIED_ADMIN,
        eta: formattedExpectedDate,
        etaType: CONST.NEXT_STEP.ETA_TYPE.DATE_TIME,
    });
    return translate('iou.paymentWithExpectedDate', {paymentMessage, expectedDateMessage});
}

function getMarkedReimbursedMessage(translate: LocalizedTranslate, reportAction: OnyxInputOrEntry<ReportAction>): string {
    const originalMessage = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED) ? getOriginalMessage(reportAction) : undefined;
    return translate('iou.paidElsewhere', undefined, originalMessage?.message?.trim());
}

function getReimbursedMessage(
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    reportAction: OnyxInputOrEntry<ReportAction>,
    reportOwnerAccountID: number | undefined,
    submitterLoginParam: string | undefined,
    actorLoginParam: string | undefined,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    currentUserAccountID: number,
    accountIDToName?: Record<string, string>,
): string {
    const effectiveCurrentUserAccountID = currentUserAccountID;
    const submitterLogin = submitterLoginParam ?? '';
    const actorLogin = actorLoginParam ?? '';
    const originalMessage = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED) ? getOriginalMessage(reportAction) : undefined;

    // Auth stores the payment method as `method`; the openReport path maps it to `paymentMethod` via getDisplayInformation().
    // Real-time Pusher updates only carry `method`, so we fall back to it here for compatibility.
    const effectivePaymentMethod = originalMessage?.paymentMethod ?? originalMessage?.method;

    // If no structured data, or if this is a Pusher-only payload for a payment method that requires
    // bank account digits (ACH, Fast_ACH, StripeConnect) but `creditBankAccountLast4` hasn't been
    // populated yet by the openReport path, fall back to the pre-formatted server message fragments
    // which already contain the correct account info. Check payments don't need enriched fields, so
    // they are excluded from this fallback.
    if (!effectivePaymentMethod || !originalMessage || (!originalMessage.paymentMethod && effectivePaymentMethod !== 'Check' && !originalMessage.creditBankAccountLast4)) {
        const messageFragments = reportAction?.message;
        let fallback = getReportActionMessageText(reportAction ?? undefined, undefined, accountIDToName);
        if (Array.isArray(messageFragments) && messageFragments.length > 1) {
            fallback = messageFragments
                .slice(1)
                .map((fragment) => fragment?.text ?? '')
                .join('')
                .trim();
        }
        return fallback;
    }

    const {debitBankAccountLast4, creditBankAccountLast4, expectedDate, isInvoiceOrBill, isSubmitterAddingBankAccount, stripePaymentType} = originalMessage;

    // The openReport path provides `debitBankAccountLast4`; real-time Pusher payloads carry the raw masked `accountNumber` instead.
    const effectiveDebitBankAccountLast4 = debitBankAccountLast4 ?? originalMessage.accountNumber?.slice(-4);

    // Resolve submitter from report owner
    const submitterAccountID = reportOwnerAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const isCurrentUser = submitterAccountID === effectiveCurrentUserAccountID;

    const isAutomation = !!reportAction?.delegateAccountID;

    let paymentSuffix = '';
    if (effectivePaymentMethod === 'Fast_ACH' && expectedDate && expectedDate !== '???') {
        const formattedDate = DateUtils.formatWithUTCTimeZone(expectedDate, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, dateFnsLocale);
        paymentSuffix = translate('iou.reimbursedWithFastACH', {isCurrentUser, submitterLogin, creditBankAccount: creditBankAccountLast4 ?? '', expectedDate: formattedDate});
    } else if (effectivePaymentMethod === 'Check') {
        paymentSuffix = translate('iou.reimbursedWithCheck');
    } else if (effectivePaymentMethod === 'StripeConnect') {
        paymentSuffix = translate('iou.reimbursedWithStripeConnect', {isCurrentUser, submitterLogin, creditBankAccount: creditBankAccountLast4 ?? '', isCard: stripePaymentType === 'card'});
    } else {
        let formattedDate: string | undefined;
        if (expectedDate) {
            formattedDate = DateUtils.formatWithUTCTimeZone(expectedDate, CONST.DATE.MONTH_DAY_YEAR_ABBR_FORMAT, dateFnsLocale);
        }
        paymentSuffix = translate('iou.reimbursedWithACH', {creditBankAccount: creditBankAccountLast4, expectedDate: formattedDate});
    }

    if (isSubmitterAddingBankAccount) {
        return `${translate('iou.reimbursedSubmitterAddedBankAccount', submitterLogin)}${paymentSuffix}`;
    }

    // The employee is credited in their own currency, so name that amount and both accounts, not the report total.
    const crossBorderMessage = getCrossBorderReimbursedMessage(translate, originalMessage, convertToDisplayString, effectiveDebitBankAccountLast4);
    if (crossBorderMessage) {
        return isAutomation ? `${crossBorderMessage} ${translate('iou.reimbursedOnBehalfOf', actorLogin.toLowerCase())}` : crossBorderMessage;
    }

    const actionText = isInvoiceOrBill ? translate('iou.paidThisBill') : translate('iou.reimbursedThisReport');
    let message = actionText;
    if (isAutomation) {
        message += ` ${translate('iou.reimbursedOnBehalfOf', actorLogin.toLowerCase())}`;
    }
    if (effectiveDebitBankAccountLast4) {
        message += ` ${translate('iou.reimbursedFromBankAccount', effectiveDebitBankAccountLast4)}`;
    }
    return message + paymentSuffix;
}

function getDelegateAccountIDFromReportAction(reportAction: OnyxInputOrEntry<ReportAction>): number | undefined {
    if (!reportAction || reportAction?.actorAccountID === CONST.ACCOUNT_ID.CONCIERGE) {
        return undefined;
    }

    if (reportAction.delegateAccountID) {
        return reportAction.delegateAccountID;
    }

    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage) {
        return undefined;
    }

    if ('delegateAccountID' in originalMessage) {
        return originalMessage.delegateAccountID;
    }

    return undefined;
}

/**
 * Returns the accountID of the support agent who took this action through Supportal. The UI only uses it to label the action, because the
 * agent's personal details aren't shared with the customer.
 */
function getSupportAccountIDFromReportAction(reportAction: OnyxInputOrEntry<ReportAction>): number | undefined {
    // The server stamps every action a support request adds, including the ones Concierge posts in it, and the agent didn't take those.
    if (!reportAction || reportAction.actorAccountID === CONST.ACCOUNT_ID.CONCIERGE) {
        return undefined;
    }

    if (typeof reportAction.supportAccountID === 'number') {
        return reportAction.supportAccountID;
    }

    // Report history from the server keeps the agent only in the stored message, which the client receives as originalMessage.
    const originalMessage = getOriginalMessage(reportAction);
    if (originalMessage && typeof originalMessage === 'object' && 'supportAccountID' in originalMessage && typeof originalMessage.supportAccountID === 'number') {
        return originalMessage.supportAccountID;
    }

    return undefined;
}

function getHumanAgentAccountIDFromReportAction(reportAction: OnyxInputOrEntry<ReportAction>): number | undefined {
    if (!reportAction || reportAction?.actorAccountID !== CONST.ACCOUNT_ID.CONCIERGE) {
        return undefined;
    }

    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage) {
        return undefined;
    }

    if ('humanAgentAccountID' in originalMessage && typeof originalMessage.humanAgentAccountID === 'number') {
        return originalMessage.humanAgentAccountID;
    }

    return undefined;
}

/**
 * Returns the human Concierge agent's first name for the "assisted by [Name]" label.
 * We intentionally use the first name only (not `displayName`, which is "First Last")
 * to keep the label casual and minimize exposed agent identity.
 */
function getHumanAgentFirstName(reportAction: OnyxInputOrEntry<ReportAction>, personalDetails: OnyxEntry<PersonalDetailsList>): string | undefined {
    const humanAgentAccountID = getHumanAgentAccountIDFromReportAction(reportAction);
    if (!humanAgentAccountID) {
        return undefined;
    }
    const firstName = personalDetails?.[humanAgentAccountID]?.firstName;
    return firstName?.trim() ? firstName : undefined;
}

function isExportIntegrationAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION> {
    return reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION;
}

function isIntegrationMessageAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE> {
    return reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE;
}

function isTravelUpdate(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE);
}

function isTravelBookingDecision(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION);
}

function isTravelNudge(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE);
}

/**
 * We are in the process of deprecating reportAction.originalMessage and will be setting the db version of "message" to reportAction.message in the future see: https://github.com/Expensify/App/issues/39797
 * In the interim, we must check to see if we have an object or array for the reportAction.message, if we have an array we will use the originalMessage as this means we have not yet migrated.
 */
function getWhisperedTo(reportAction: OnyxInputOrEntry<ReportAction>): number[] {
    if (!reportAction) {
        return [];
    }
    const originalMessage = getOriginalMessage(reportAction);
    const message = getReportActionMessage(reportAction);

    if (!(originalMessage && typeof originalMessage === 'object' && 'whisperedTo' in originalMessage) && !(message && typeof message === 'object' && 'whisperedTo' in message)) {
        return [];
    }

    if (message !== null && !Array.isArray(message) && typeof message === 'object' && 'whisperedTo' in message) {
        return message?.whisperedTo ?? [];
    }

    if (originalMessage && typeof originalMessage === 'object' && 'whisperedTo' in originalMessage) {
        return originalMessage?.whisperedTo ?? [];
    }

    if (typeof originalMessage !== 'object') {
        Log.info('Original message is not an object for reportAction: ', true, {
            reportActionID: reportAction?.reportActionID,
            actionName: reportAction?.actionName,
        });
    }

    return [];
}

function isWhisperAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return getWhisperedTo(reportAction).length > 0;
}

/**
 * Checks whether the report action is a whisper targeting someone other than the current user.
 */
// TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
function isWhisperActionTargetedToOthers(reportAction: OnyxInputOrEntry<ReportAction>, currentUserAccountID?: number): boolean {
    if (!isWhisperAction(reportAction)) {
        return false;
    }
    const effectiveCurrentUserAccountID = currentUserAccountID ?? deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID;
    return !getWhisperedTo(reportAction).includes(effectiveCurrentUserAccountID);
}

function isPushScopedToOthers(reportAction: OnyxInputOrEntry<ReportAction>, currentUserAccountID: number): boolean {
    const originalMessage = reportAction ? getOriginalMessage(reportAction) : undefined;
    if (!originalMessage?.shouldScopePushToActionableAccounts || !originalMessage.actionableForAccountIDs?.length) {
        return false;
    }
    return !originalMessage.actionableForAccountIDs.some((accountID) => accountID === currentUserAccountID);
}

/**
 * Whether the action is marked as important for the current user via importantForAccountIDs
 */
function isImportantForCurrentUser(reportAction: OnyxInputOrEntry<ReportAction>, currentUserAccountID: number): boolean {
    const originalMessage = reportAction ? getOriginalMessage(reportAction) : undefined;
    if (!originalMessage?.importantForAccountIDs?.length) {
        return false;
    }
    return originalMessage.importantForAccountIDs.some((accountID) => accountID === currentUserAccountID);
}

function isReimbursementQueuedAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_QUEUED);
}

function isMemberChangeAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<ValueOf<typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG | typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG>> {
    return reportAction?.actionName ? MEMBER_CHANGE_ARRAY.has(reportAction.actionName) : false;
}

function isInviteMemberAction(
    reportAction: OnyxEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM | typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM);
}

function isLeavePolicyAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_POLICY> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_POLICY);
}

function isReimbursementCanceledAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED);
}

function isReimbursementDeQueuedAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED);
}

function isReimbursementDeQueuedOrCanceledAction(
    reportAction: OnyxEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEQUEUED | typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED> {
    return isReimbursementDeQueuedAction(reportAction) || isReimbursementCanceledAction(reportAction);
}

function isClosedAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CLOSED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CLOSED);
}

function isRenamedAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.RENAMED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.RENAMED);
}

function isReopenedAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REOPENED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REOPENED);
}

function isRetractedAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.RETRACTED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.RETRACTED);
}

function isRejectedAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REJECTED) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REJECTED_TO_SUBMITTER);
}

function isInviteOrRemovedAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<ValueOf<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG | typeof CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG>> {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.REMOVE_FROM_ROOM) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.REMOVE_FROM_ROOM)
    );
}

/**
 * Returns whether the comment is a thread parent message/the first message in a thread
 */
function isThreadParentMessage(reportAction: OnyxEntry<ReportAction>, reportID: string | undefined): boolean {
    const {childType, childVisibleActionCount = 0, childReportID} = reportAction ?? {};
    return childType === CONST.REPORT.TYPE.CHAT && (childVisibleActionCount > 0 || String(childReportID) === reportID);
}

/**
 * Determines if the given report action is sent money report action by checking for 'pay' type and presence of IOUDetails object.
 */
function isSentMoneyReportAction(reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>): boolean {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU) &&
        getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY &&
        !!getOriginalMessage(reportAction)?.IOUDetails
    );
}

/**
 * Returns whether the thread is a transaction thread, which is any thread with IOU parent
 * report action from requesting money (type - create) or from sending money (type - pay with IOUDetails field)
 */
function isTransactionThread(parentReportAction: OnyxInputOrEntry<ReportAction>): boolean {
    if (isEmptyObject(parentReportAction) || !isMoneyRequestAction(parentReportAction)) {
        return false;
    }
    const originalMessage = getOriginalMessage(parentReportAction);
    return (
        originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.CREATE ||
        originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.TRACK ||
        (originalMessage?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && !!originalMessage?.IOUDetails)
    );
}

/**
 * Sort an array of reportActions by their created timestamp first, and reportActionID second
 * This gives us a stable order even in the case of multiple reportActions created on the same millisecond
 *
 */
function getSortedReportActions(reportActions: ReportAction[] | null, shouldSortInDescendingOrder = false): ReportAction[] {
    if (!Array.isArray(reportActions)) {
        throw new Error(`ReportActionsUtils.getSortedReportActions requires an array, received ${typeof reportActions}`);
    }

    const invertedMultiplier = shouldSortInDescendingOrder ? -1 : 1;

    const sortedActions = reportActions?.filter(Boolean).sort((first, second) => {
        // First sort by action type, ensuring that `CREATED` actions always come first if they have the same or even a later timestamp as another action type
        if ((first.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED || second.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) && first.actionName !== second.actionName) {
            return (first.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED ? -1 : 1) * invertedMultiplier;
        }

        // Ensure that neither first's nor second's created property is undefined
        if (first.created === undefined || second.created === undefined) {
            return (first.created === undefined ? -1 : 1) * invertedMultiplier;
        }

        // Then sort by timestamp
        if (first.created !== second.created) {
            return (first.created < second.created ? -1 : 1) * invertedMultiplier;
        }

        // Ensure that `REPORT_PREVIEW` actions always come after if they have the same timestamp as another action type
        if ((first.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW || second.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) && first.actionName !== second.actionName) {
            return (first.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW ? 1 : -1) * invertedMultiplier;
        }

        // Then fallback on reportActionID as the final sorting criteria. It is a random number,
        // but using this will ensure that the order of reportActions with the same created time and action type
        // will be consistent across all users and devices
        return (first.reportActionID < second.reportActionID ? -1 : 1) * invertedMultiplier;
    });

    return sortedActions;
}

/**
 * Predicate for IOU actions of type `create`. Used by `getCombinedReportActions` to drop
 * preview cards we never want to show (on single-transaction reports normally, and on
 * SendMoney reports where a `type=create` can only be a phantom from OpenReport's orphan path).
 */
function isIOUCreateAction(action: ReportAction): boolean {
    return isMoneyRequestAction(action) && getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.CREATE;
}

/**
 * Returns a sorted and filtered list of report actions from a report and it's associated child
 * transaction thread report in order to correctly display reportActions from both reports in the one-transaction report view.
 */
function getCombinedReportActions(reportActions: ReportAction[], transactionThreadReportID: string | null, transactionThreadReportActions: ReportAction[], isSelfDM = false): ReportAction[] {
    const isSentMoneyReport = reportActions.some((action) => isSentMoneyReportAction(action));

    // SendMoney reports never legitimately have a `type=create` IOU action — drop any that appear,
    // since they can only be phantoms synthesized by OpenReport's orphan-thread path.
    if (isSentMoneyReport) {
        return reportActions.filter((action) => !isIOUCreateAction(action));
    }

    // Nothing to combine when there's no transaction thread.
    if (!transactionThreadReportID) {
        return reportActions;
    }

    // Usually, we filter out the created action from the transaction thread report actions, since we already have the parent report's created action in `reportActions`
    // However, in the case of moving track expense, the transaction thread will be created first in a track expense, thus we should keep the CREATED of the transaction thread and filter out CREATED action of the IOU
    // This makes sense because in a combined report action list, whichever CREATED is first need to be retained.
    const transactionThreadCreatedAction = transactionThreadReportActions?.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);
    const parentReportCreatedAction = reportActions?.find((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED);

    let filteredTransactionThreadReportActions = transactionThreadReportActions;
    let filteredParentReportActions = reportActions;

    if (transactionThreadCreatedAction && parentReportCreatedAction && transactionThreadCreatedAction.created > parentReportCreatedAction.created) {
        filteredTransactionThreadReportActions = transactionThreadReportActions?.filter((action) => action.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED);
    } else if (transactionThreadCreatedAction) {
        filteredParentReportActions = reportActions?.filter((action) => action.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED);
    }

    // Filter out request and send money request actions because we don't want to show any preview actions for one transaction reports
    const filteredReportActions = [...filteredParentReportActions, ...filteredTransactionThreadReportActions].filter((action) => {
        if (isIOUCreateAction(action)) {
            return false;
        }
        if (!isMoneyRequestAction(action)) {
            return true;
        }
        if (isSelfDM) {
            return true;
        }
        return getOriginalMessage(action)?.type !== CONST.IOU.REPORT_ACTION_TYPE.TRACK;
    });

    return getSortedReportActions(filteredReportActions, true);
}

const iouRequestTypes: Array<ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>> = [CONST.IOU.REPORT_ACTION_TYPE.CREATE, CONST.IOU.REPORT_ACTION_TYPE.SPLIT, CONST.IOU.REPORT_ACTION_TYPE.TRACK];

// Get all IOU report actions for the report.
const iouRequestTypesSet = new Set<ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>>([...iouRequestTypes, CONST.IOU.REPORT_ACTION_TYPE.PAY]);

/**
 * Extracts the first href URL from an HTML anchor string.
 * Handles href values wrapped in either double quotes (") or single quotes (').
 */
function extractLinksFromMessageHtmlString(message: string): string {
    if (!message) {
        return '';
    }

    // Prefer non-global regex to avoid lastIndex pitfalls
    const doubleQuotedHrefRegex = /<a\s+(?:[^>]*?\s+)?href="([^"]*)"/i;
    const singleQuotedHrefRegex = /<a\s+(?:[^>]*?\s+)?href='([^']*)'/i;

    let match = doubleQuotedHrefRegex.exec(message);
    if (match?.[1]) {
        return match[1];
    }
    match = singleQuotedHrefRegex.exec(message);
    return match?.[1] ?? '';
}

/**
 * Returns the report action immediately before the specified index.
 * @param reportActions - all actions
 * @param actionIndex - index of the action
 */
function findPreviousAction(reportActions: ReportAction[], actionIndex: number, isOffline: boolean): OnyxEntry<ReportAction> {
    for (let i = actionIndex + 1; i < reportActions.length; i++) {
        const action = reportActions.at(i);

        // Find the next non-pending deletion report action, as the pending delete action means that it is not displayed in the UI, but still is in the report actions list.
        // If we are offline, all actions are pending but shown in the UI, so we take the previous action, even if it is a delete.
        if (!isOffline && action?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        if (action?.shouldShow === false) {
            continue;
        }

        return action;
    }

    return undefined;
}

/**
 * Returns the report action immediately after the specified index.
 * @param reportActions - all actions
 * @param actionIndex - index of the action
 */
function findNextAction(reportActions: ReportAction[], actionIndex: number, isOffline: boolean): OnyxEntry<ReportAction> {
    for (let i = actionIndex - 1; i >= 0; i--) {
        const action = reportActions.at(i);

        // Find the next non-pending deletion report action, as the pending delete action means that it is not displayed in the UI, but still is in the report actions list.
        // If we are offline, all actions are pending but shown in the UI, so we take the previous action, even if it is a delete.
        if (!isOffline && action?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE) {
            continue;
        }

        if (action?.shouldShow === false) {
            continue;
        }

        return action;
    }

    return undefined;
}

/**
 * Returns true when the previous report action (before actionIndex) is made by the same actor who performed the action at actionIndex.
 * Also checks to ensure that the comment is not too old to be shown as a grouped comment.
 *
 * @param reportActions - report actions ordered from latest
 * @param actionIndex - index of the comment item in state to check
 */
function isConsecutiveActionMadeByPreviousActor(reportActions: ReportAction[], actionIndex: number, isOffline: boolean): boolean {
    const previousAction = findPreviousAction(reportActions, actionIndex, isOffline);
    const currentAction = reportActions.at(actionIndex);

    return canActionsBeGrouped(currentAction, previousAction);
}

/**
 * Returns true when the next report action (after actionIndex) is made by the same actor who performed the action at actionIndex.
 * Also checks to ensure that the comment is not too old to be shown as a grouped comment.
 *
 * @param reportActions - report actions ordered from oldest
 * @param actionIndex - index of the comment item in state to check
 */
function hasNextActionMadeBySameActor(reportActions: ReportAction[], actionIndex: number, isOffline: boolean) {
    const currentAction = reportActions.at(actionIndex);
    const nextAction = findNextAction(reportActions, actionIndex, isOffline);

    if (actionIndex === 0) {
        return false;
    }

    return canActionsBeGrouped(currentAction, nextAction);
}

function getReportActionActorAccountID(
    reportAction: OnyxEntry<ReportAction>,
    iouReport: OnyxEntry<Report>,
    report: OnyxEntry<Report>,
    delegatePersonalDetails?: PersonalDetails | undefined | null,
    // When true (e.g. in search results) the actual author is returned instead of the Concierge
    // display override used in inbox timelines for automated actions.
    shouldUseRealActor = false,

    // Bill intake saves a bill's creation and submission actions under the receiver's account,
    // and its invoice's actions under the vendor's account. The history should show the person
    // who entered the bill instead, or Concierge if the bill came from an email.
    billPayHistory?: {isInvoiceLinkedToBill: boolean; processorAccountID: number | undefined},
): number | undefined {
    if (billPayHistory && isBillPayHistoryAction(reportAction, iouReport, billPayHistory.isInvoiceLinkedToBill)) {
        return billPayHistory.processorAccountID || CONST.ACCOUNT_ID.CONCIERGE;
    }

    switch (reportAction?.actionName) {
        case CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW: {
            const ownerAccountID = iouReport?.ownerAccountID ?? reportAction?.childOwnerAccountID;
            const actorAccountID = iouReport?.managerID ?? reportAction?.childManagerAccountID;

            if (isPolicyExpenseChat(report) || delegatePersonalDetails) {
                return ownerAccountID;
            }

            return actorAccountID;
        }

        case CONST.REPORT.ACTIONS.TYPE.CREATED: {
            const reportNameValuePairs = allReportNameValuePair?.[`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${iouReport?.reportID}`];
            if (!shouldUseRealActor && isHarvestCreatedExpenseReport(reportNameValuePairs?.origin, reportNameValuePairs?.originalID)) {
                return CONST.ACCOUNT_ID.CONCIERGE;
            }
            return reportAction?.actorAccountID;
        }

        case CONST.REPORT.ACTIONS.TYPE.DEW_SUBMIT_FAILED:
        case CONST.REPORT.ACTIONS.TYPE.DEW_APPROVE_FAILED:
        case CONST.REPORT.ACTIONS.TYPE.SUBMITTED:
        case CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED:
        case CONST.REPORT.ACTIONS.TYPE.APPROVED:
        case CONST.REPORT.ACTIONS.TYPE.FORWARDED:
        case CONST.REPORT.ACTIONS.TYPE.IOU: {
            const originalMessage = getOriginalMessage(reportAction);
            const actionName = reportAction?.actionName;

            // Check if this should show Concierge as the actor
            const wasSubmittedViaHarvesting = originalMessage && 'harvesting' in originalMessage ? originalMessage.harvesting : false;
            const wasAutomatic = originalMessage && 'automaticAction' in originalMessage ? originalMessage.automaticAction : false;
            const isPayment = originalMessage && 'type' in originalMessage && originalMessage.type === CONST.IOU.REPORT_ACTION_TYPE.PAY;

            // Show Concierge for:
            // - Harvesting (delayed submissions)
            // - Automatic approvals/forwards via workspace rules
            // - Automatic payments via workspace rules
            if (!shouldUseRealActor && (wasSubmittedViaHarvesting || (wasAutomatic && actionName !== CONST.REPORT.ACTIONS.TYPE.IOU) || (wasAutomatic && isPayment))) {
                return CONST.ACCOUNT_ID.CONCIERGE;
            }

            // For SUBMITTED actions, check adminAccountID first (admin-submit case)
            if (actionName === CONST.REPORT.ACTIONS.TYPE.SUBMITTED || actionName === CONST.REPORT.ACTIONS.TYPE.SUBMITTED_AND_CLOSED) {
                return reportAction?.adminAccountID ?? reportAction?.actorAccountID;
            }

            return reportAction?.actorAccountID;
        }

        default:
            return reportAction?.actorAccountID;
    }
}

/**
 * Combines the logic for grouping chat messages isConsecutiveActionMadeByPreviousActor and hasNextActionMadeBySameActor.
 * Returns true when messages are made by the same actor and not separated by more than 5 minutes.
 *
 * @param currentAction - Chronologically - latest action.
 * @param adjacentAction - Chronologically - previous action. Named adjacentAction to avoid confusion as isConsecutiveActionMadeByPreviousActor and hasNextActionMadeBySameActor take action lists that are in opposite orders.
 */
function canActionsBeGrouped(currentAction?: ReportAction, adjacentAction?: ReportAction): boolean {
    // It's OK for there to be no previous action, and in that case, false will be returned
    // so that the comment isn't grouped
    if (!currentAction || !adjacentAction) {
        return false;
    }

    // Comments are only grouped if they happen within 5 minutes of each adjacent
    if (new Date(currentAction?.created).getTime() - new Date(adjacentAction.created).getTime() > CONST.REPORT.ACTIONS.MAX_GROUPING_TIME) {
        return false;
    }
    // Do not group if adjacent action was a created action
    if (adjacentAction.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return false;
    }

    // Do not group if adjacent or current action was a renamed action
    if (adjacentAction.actionName === CONST.REPORT.ACTIONS.TYPE.RENAMED || currentAction.actionName === CONST.REPORT.ACTIONS.TYPE.RENAMED) {
        return false;
    }

    // Do not group if the delegate account ID is different
    if (adjacentAction.delegateAccountID !== currentAction.delegateAccountID) {
        return false;
    }

    if (getHumanAgentAccountIDFromReportAction(currentAction) !== getHumanAgentAccountIDFromReportAction(adjacentAction)) {
        return false;
    }

    // Each support action carries its own "via Expensify Support" label, so it can't be folded under the customer's own action.
    if (getSupportAccountIDFromReportAction(currentAction) !== getSupportAccountIDFromReportAction(adjacentAction)) {
        return false;
    }

    // Do not group if one of previous / adjacent action is report preview and another one is not report preview
    if ((isReportPreviewAction(adjacentAction) && !isReportPreviewAction(currentAction)) || (isReportPreviewAction(currentAction) && !isReportPreviewAction(adjacentAction))) {
        return false;
    }

    const currentActionActorAccountID = getReportActionActorAccountID(currentAction, undefined, undefined);
    const adjacentActionActorAccountID = getReportActionActorAccountID(adjacentAction, undefined, undefined);

    if (isSubmittedAction(currentAction) || isSubmittedAndClosedAction(currentAction)) {
        const currentActionAdminAccountID = currentAction.adminAccountID;
        return typeof currentActionAdminAccountID === 'number' ? currentActionAdminAccountID === adjacentActionActorAccountID : currentActionActorAccountID === adjacentActionActorAccountID;
    }

    if (isSubmittedAction(adjacentAction) || isSubmittedAndClosedAction(adjacentAction)) {
        return typeof adjacentAction.adminAccountID === 'number'
            ? currentActionActorAccountID === adjacentAction.adminAccountID
            : currentActionActorAccountID === adjacentActionActorAccountID;
    }

    return currentActionActorAccountID === adjacentActionActorAccountID;
}

/**
 * Checks if a reportAction is deprecated.
 */
function isReportActionDeprecated(reportAction: OnyxEntry<ReportAction>, key: string | number): boolean {
    if (!reportAction) {
        return true;
    }

    // HACK ALERT: We're temporarily filtering out any reportActions keyed by sequenceNumber
    // to prevent bugs during the migration from sequenceNumber -> reportActionID
    if (String(reportAction.sequenceNumber) === key) {
        Log.info('Front-end filtered out reportAction keyed by sequenceNumber!', false, reportAction);
        return true;
    }

    if (deprecatedOldDotReportActions.has(reportAction.actionName)) {
        return true;
    }

    return false;
}

/**
 * Checks if a given report action corresponds to an actionable mention whisper.
 * @param reportAction
 */
function isActionableMentionWhisper(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER);
}

function isActionableMentionInviteToSubmitExpenseConfirmWhisper(
    reportAction: OnyxEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER);
}

/**
 * Checks if a given report action corresponds to an actionable report mention whisper.
 * @param reportAction
 */
function isActionableReportMentionWhisper(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER);
}

/**
 * Checks whether an action is actionable track expense.
 */
function isActionableTrackExpense(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER);
}

function isActionableWhisper(
    reportAction: OnyxEntry<ReportAction>,
): reportAction is ReportAction<
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_TRACK_EXPENSE_WHISPER
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_REPORT_MENTION_WHISPER
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER
> {
    return (
        isActionableMentionWhisper(reportAction) ||
        isActionableTrackExpense(reportAction) ||
        isActionableReportMentionWhisper(reportAction) ||
        isActionableMentionInviteToSubmitExpenseConfirmWhisper(reportAction)
    );
}

const {POLICY_CHANGE_LOG: policyChangelogTypes, ROOM_CHANGE_LOG: roomChangeLogTypes, ...otherActionTypes} = CONST.REPORT.ACTIONS.TYPE;
const supportedActionTypes = new Set<ReportActionName>([...Object.values(otherActionTypes), ...Object.values(policyChangelogTypes), ...Object.values(roomChangeLogTypes)]);

/**
 * Checks whether an action is actionable track expense and resolved.
 *
 */
function isResolvedActionableWhisper(reportAction: OnyxEntry<ReportAction>): boolean {
    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage || typeof originalMessage !== 'object') {
        return false;
    }
    const resolution = 'resolution' in originalMessage ? originalMessage?.resolution : null;
    if (resolution) {
        return true;
    }

    const deleted = 'deleted' in originalMessage ? originalMessage?.deleted : null;
    if (!deleted) {
        return false;
    }

    return true;
}

/**
 * Checks whether an action is concierge category options and resolved.
 */
function isResolvedConciergeCategoryOptions(reportAction: OnyxEntry<ReportAction>): boolean {
    const originalMessage = getOriginalMessage(reportAction);
    const selectedCategory = originalMessage && typeof originalMessage === 'object' && 'selectedCategory' in originalMessage ? originalMessage?.selectedCategory : null;
    return !!selectedCategory;
}

/**
 * Checks whether an action is concierge description options and resolved.
 */
function isResolvedConciergeDescriptionOptions(reportAction: OnyxEntry<ReportAction>): boolean {
    const originalMessage = getOriginalMessage(reportAction);
    const selectedDescription = originalMessage && typeof originalMessage === 'object' && 'selectedDescription' in originalMessage ? originalMessage?.selectedDescription : null;
    return !!selectedDescription;
}

/**
 * A deleted report preview stays visible while it carries a payment failure. That error is the payer's only feedback
 * when a delete races their queued payment.
 */
function isDeletedReportPreviewWithError(reportAction: OnyxEntry<ReportAction>): boolean {
    return isReportPreviewAction(reportAction) && isDeletedAction(reportAction) && !!reportAction?.errors?.[CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY];
}

/**
 * The errors a consumer should act on. While the expense report still exists a payment failure belongs on the pay
 * action inside it, so drop the copy mirrored onto the chat's preview.
 */
function getVisibleReportActionErrors(reportAction: OnyxEntry<ReportAction>): ReportAction['errors'] {
    const errors = reportAction?.errors ?? {};
    if (!isReportPreviewAction(reportAction) || isDeletedAction(reportAction) || !(CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY in errors)) {
        return errors;
    }
    const {[CONST.IOU.PAY_FAILURE_PREVIEW_ERROR_KEY]: payFailure, ...rest} = errors;
    return rest;
}

/**
 * Whether the action previews a vendor invoice that the current user pays through its linked bill. The bill receiver
 * must not see that invoice in chats, but can still open it directly.
 */
function isReportPreviewHiddenForBillReceiver(reportAction: OnyxEntry<ReportAction>): boolean {
    const linkedReportID = getIOUReportIDFromReportActionPreview(reportAction);
    return !!linkedReportID && !!getReportOrDraftReport({reportID: linkedReportID})?.isHiddenForBillReceiver;
}

/** An acknowledged export or integration message resolves a pending export attempt, including failures. */
function isExportOutcomeAction(action: OnyxEntry<ReportAction>): boolean {
    return !!action && ((isExportIntegrationAction(action) && getOriginalMessage(action)?.type !== CONST.EXPORT_TEMPLATE) || isIntegrationMessageAction(action)) && !action.pendingAction;
}

/** Compute once for a visibility batch, rather than searching the report again for every pending start. */
function getLatestExportOutcomeCreated(reportActions: OnyxEntry<ReportActions> | Array<ReportAction | null | undefined>): string {
    let latestCreated = '';
    for (const action of Object.values(reportActions ?? {})) {
        if (action && isExportOutcomeAction(action) && action.created > latestCreated) {
            latestCreated = action.created;
        }
    }
    return latestCreated;
}

/**
 * Checks if a reportAction is fit for display, meaning that it's not deprecated, is of a valid
 * and supported type, it's not deleted and also not closed.
 */
// TODO: Remove optional (?) on currentUserAccountID once all callers pass it. Refactor issue: https://github.com/Expensify/App/issues/66408
function shouldReportActionBeVisible(
    reportAction: OnyxEntry<ReportAction>,
    key: string | number,
    canUserPerformWriteAction?: boolean,
    currentUserAccountID?: number,
    reportID?: string,
    isSupportTicketReport = false,
    reportActions?: OnyxEntry<ReportActions>,
    policy?: OnyxEntry<Policy>,
    currentUserEmail?: string,
    latestExportOutcomeCreated?: string,
): boolean {
    if (!reportAction) {
        return false;
    }

    const actionName = reportAction.actionName;

    if (
        isExportIntegrationAction(reportAction) &&
        reportAction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD &&
        isEmptyObject(reportAction.errors) &&
        !getOriginalMessage(reportAction)?.markedManually &&
        reportAction.created
    ) {
        const outcomeCreated = latestExportOutcomeCreated ?? getLatestExportOutcomeCreated(reportActions ?? getAllReportActions(reportAction.reportID ?? reportID));
        // Keep the stored start for export-progress checks; only its obsolete row disappears after an acknowledged outcome.
        if (outcomeCreated && outcomeCreated >= reportAction.created) {
            return false;
        }
    }

    if (isReportActionDeprecated(reportAction, key)) {
        return false;
    }

    // Filter out any unsupported reportAction types
    if (!supportedActionTypes.has(actionName)) {
        return false;
    }

    if (isMovedTransactionAction(reportAction)) {
        const movedTransactionOriginalMessage = getOriginalMessage(reportAction);
        const fromReportID = movedTransactionOriginalMessage?.fromReportID;

        if (fromReportID === CONST.REPORT.UNREPORTED_REPORT_ID) {
            return false;
        }
    }

    // Ignore closed action here since we're already displaying a footer that explains why the report was closed
    if (actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED && !isMarkAsClosedAction(reportAction) && !isSupportTicketReport) {
        return false;
    }

    // Queued-for-export is a backend bookkeeping action with no user-facing message. Hide it explicitly so a future
    // backend change that adds message text does not surface it in chat. Matches Auth's Report::HIDDEN_ACTIONS.
    if (actionName === CONST.REPORT.ACTIONS.TYPE.QUEUED_FOR_EXPORT) {
        return false;
    }

    // Hide automatic TAKE_CONTROL actions created by OldDot's auto-pay workflow.
    // When automaticAction is true and there are no mentionedAccountIDs, this indicates
    // the TAKE_CONTROL was a side effect of auto-pay rather than a manual approver change.
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL)) {
        const originalMessage = getOriginalMessage(reportAction);
        if (originalMessage?.automaticAction && !originalMessage?.mentionedAccountIDs?.length) {
            return false;
        }
    }

    if (isWhisperActionTargetedToOthers(reportAction, currentUserAccountID)) {
        return false;
    }

    if (isPendingRemove(reportAction) && !reportAction.childVisibleActionCount) {
        return false;
    }

    if (
        (isActionableReportMentionWhisper(reportAction) ||
            isActionableJoinRequestPendingReportAction(reportAction) ||
            isActionableMentionWhisper(reportAction) ||
            isActionableCardFraudAlert(reportAction)) &&
        !canUserPerformWriteAction
    ) {
        return false;
    }

    if (isActionableReportMentionWhisper(reportAction) && policy && !canCreateRoomsOnPolicy(policy, currentUserEmail ?? '')) {
        return false;
    }

    if (isTripPreview(reportAction) || isTravelUpdate(reportAction) || isTravelNudge(reportAction) || isTravelBookingDecision(reportAction)) {
        return true;
    }

    // If action is actionable whisper and resolved by user, then we don't want to render anything
    if (isActionableWhisper(reportAction) && isResolvedActionableWhisper(reportAction)) {
        return false;
    }

    // Auth sets shouldShow to false on REIMBURSED and MARKED_REIMBURSED actions created from NewDot, because NewDot shows an IOU PAY action instead.
    // Invoices keep them visible, because paying a linked bill adds no IOU PAY action to the invoice.
    if (isPaymentRecordedByReimbursedAction(reportAction)) {
        if (reportAction.shouldShow === false) {
            return false;
        }

        // The isNewDot/shouldShow are baked at write time and can be stale for actions created outside NewDot (e.g OldDot or a background job).
        // Not applied to REIMBURSED in general, which carries bank account details a domestic PAY doesn't replace.
        if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED) && hasSiblingPayReportAction(reportAction, reportAction.reportID ?? reportID, reportActions)) {
            return false;
        }

        // The update that adds the Wise transfer details rewrites REIMBURSED with shouldShow true. The PAY action of a Wise payment
        // already names the amount and both accounts, so REIMBURSED would repeat it.
        if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED) && hasCrossBorderPayForReimbursement(reportAction, reportAction.reportID ?? reportID, reportActions)) {
            return false;
        }
    }

    if (isSupportTicketReport && actionName === CONST.REPORT.ACTIONS.TYPE.CLOSED) {
        return true;
    }

    if (!isVisiblePreviewOrMoneyRequest(reportAction)) {
        return false;
    }

    if (isReportPreviewHiddenForBillReceiver(reportAction)) {
        return false;
    }

    if (isDeletedReportPreviewWithError(reportAction)) {
        return true;
    }

    // All other actions are displayed except thread parents, deleted, or non-pending actions
    return !!reportAction.pendingAction || !isDeletedAction(reportAction) || isDeletedParentAction(reportAction) || isReversedTransaction(reportAction);
}

/** Whether an action can automatically create an unread divider for this account. */
function canReportActionTriggerUnreadMarker(reportAction: ReportAction, currentUserAccountID: number): boolean {
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED)) {
        const recipients = getOriginalMessage(reportAction)?.actionableForAccountIDs;
        // Older actions have no recipient metadata, so preserve their existing behavior.
        return !recipients || recipients.includes(currentUserAccountID);
    }
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW)) {
        // A preview only triggers the marker for the accounts it is explicitly actionable for; previews with no recipient metadata (e.g. ordinary submissions) must not trigger it, so default to false.
        return getOriginalMessage(reportAction)?.actionableForAccountIDs?.includes(currentUserAccountID) ?? false;
    }
    return !(isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION) && getOriginalMessage(reportAction)?.label === CONST.EXPORT_LABELS.NETSUITE);
}

/** A loaded action that can be the boundary of a manual unread mark. Deleted actions and whispers never move lastVisibleActionCreated, so they can't anchor a mark. */
function isActionVisibleForUnreadMark(action: OnyxInputOrEntry<ReportAction>): action is ReportAction {
    return !!action?.created && !isDeletedAction(action) && (!isWhisperAction(action) || action.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER);
}

/**
 * Checks if the new marker should be hidden for the report action.
 */
function shouldHideNewMarker(reportAction: OnyxEntry<ReportAction>, isOffline: boolean): boolean {
    if (!reportAction) {
        return true;
    }
    return !isOffline && reportAction.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

/**
 * Checks if a report action is visible using the pre-computed derived value when available,
 * falling back to runtime calculation if not.
 */
function isReportActionVisible(
    reportAction: OnyxEntry<ReportAction>,
    reportID: string | undefined,
    canUserPerformWriteAction?: boolean,
    visibleReportActions?: VisibleReportActions,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
    reportActions?: OnyxEntry<ReportActions>,
    latestExportOutcomeCreated?: string,
): boolean {
    if (!reportAction?.reportActionID) {
        return false;
    }

    const isSupportTicketReport = getReportOrDraftReport({reportID})?.type === CONST.REPORT.TYPE.SUPPORT_TICKET;

    // Actions with pendingAction are optimistic or in-flight, so their visibility may differ
    // from what's cached in visibleReportActions (which reflects persisted Onyx data).
    // We must recalculate visibility at runtime to ensure accuracy for these transient states.
    if (reportAction.pendingAction) {
        return shouldReportActionBeVisible(
            reportAction,
            reportAction.reportActionID,
            canUserPerformWriteAction,
            currentUserAccountID,
            reportID,
            isSupportTicketReport,
            reportActions,
            undefined,
            undefined,
            latestExportOutcomeCreated,
        );
    }

    if (visibleReportActions && reportID) {
        const reportCache = visibleReportActions[reportID];
        if (!reportCache) {
            return shouldReportActionBeVisible(reportAction, reportAction.reportActionID, canUserPerformWriteAction, currentUserAccountID, reportID, isSupportTicketReport, reportActions);
        }
        const staticVisibility = reportCache[reportAction.reportActionID];
        // If action is not in derived value cache, fall back to runtime calculation
        if (staticVisibility === undefined) {
            return shouldReportActionBeVisible(reportAction, reportAction.reportActionID, canUserPerformWriteAction, currentUserAccountID, reportID, isSupportTicketReport, reportActions);
        }
        if (!staticVisibility) {
            return false;
        }
        if (!canUserPerformWriteAction && isActionableWhisperRequiringWritePermission(reportAction)) {
            return false;
        }
        return true;
    }
    return shouldReportActionBeVisible(reportAction, reportAction.reportActionID, canUserPerformWriteAction, currentUserAccountID, reportID, isSupportTicketReport, reportActions);
}

/**
 * Checks if a report action is visible as last action using the pre-computed derived value when available,
 * falling back to runtime calculation if not.
 */
function isReportActionVisibleAsLastAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
    canUserPerformWriteAction?: boolean,
    visibleReportActions?: VisibleReportActions,
    reportID?: string,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
    reportActions?: OnyxEntry<ReportActions>,
    latestExportOutcomeCreated?: string,
): boolean {
    if (!reportAction) {
        return false;
    }

    if (Object.keys(getVisibleReportActionErrors(reportAction) ?? {}).length > 0) {
        return false;
    }

    const actionReportID = reportAction.reportID ?? reportID;
    if (!actionReportID) {
        return false;
    }

    return (
        (!(isWhisperAction(reportAction) && !isReportPreviewAction(reportAction) && !isMoneyRequestAction(reportAction) && !isModifiedExpenseAction(reportAction)) ||
            isActionableMentionWhisper(reportAction)) &&
        isReportActionVisible(reportAction, actionReportID, canUserPerformWriteAction, visibleReportActions, currentUserAccountID, reportActions, latestExportOutcomeCreated) &&
        reportAction.actionName !== CONST.REPORT.ACTIONS.TYPE.CREATED &&
        reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE
    );
}

/**
 * For policy change logs, report URLs are generated in the server,
 * which includes a baseURL placeholder that's replaced in the client.
 */
function replaceBaseURLInPolicyChangeLogAction(reportAction: ReportAction): ReportAction {
    if (!reportAction?.message || !isPolicyChangeLogAction(reportAction)) {
        return reportAction;
    }

    const updatedReportAction = clone(reportAction);
    const firstMessage = Array.isArray(reportAction.message) ? reportAction.message.at(0) : undefined;
    if (Array.isArray(reportAction.message) && firstMessage) {
        // The action clone is shallow, so copy the message before resolving its URL.
        updatedReportAction.message = [{...firstMessage, html: getReportActionHtml(reportAction)?.replace('%baseURL', environmentURL)}, ...reportAction.message.slice(1)];
    }

    return updatedReportAction;
}

function getLastVisibleAction(
    reportID: string | undefined,
    canUserPerformWriteAction?: boolean,
    actionsToMerge: Record<string, NullishDeep<ReportAction> | null> = {},
    reportActionsParam: OnyxCollection<ReportActions> = allReportActions,
    visibleReportActionsData?: VisibleReportActions,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
): OnyxEntry<ReportAction> {
    let reportActions: Array<ReportAction | null | undefined> = [];
    if (!isEmpty(actionsToMerge)) {
        // fastMerge returns the merged type of a full action and a partial update, which TypeScript cannot prove to be a whole action without a field-by-field rebuild
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
        reportActions = Object.values(fastMerge(reportActionsParam?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {}, actionsToMerge ?? {}, true)) as Array<
            ReportAction | null | undefined
        >;
    } else {
        reportActions = Object.values(reportActionsParam?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {});
    }

    // Skip visibility work for older actions, but keep forward traversal so equal actions retain the first match.
    let latestExportOutcomeCreated: string | undefined;
    let newest: ReportAction | undefined;
    for (const action of reportActions) {
        if (!action || (newest && !isNewerReportAction(action, newest))) {
            continue;
        }
        if (action.pendingAction && isExportIntegrationAction(action)) {
            latestExportOutcomeCreated ??= getLatestExportOutcomeCreated(reportActions);
        }
        if (isReportActionVisibleAsLastAction(action, canUserPerformWriteAction, visibleReportActionsData, reportID, currentUserAccountID, undefined, latestExportOutcomeCreated)) {
            newest = action;
        }
    }
    return newest;
}

/**
 * Gets the last visible action for a report, including checking transaction thread for one-transaction reports.
 * This ensures LHN preview shows the most recent action whether it's on the parent report or transaction thread.
 */
function getLastVisibleActionIncludingTransactionThread(
    reportID: string | undefined,
    canUserPerformWriteAction?: boolean,
    reportActionsParam: OnyxCollection<ReportActions> = allReportActions,
    visibleReportActionsData?: VisibleReportActions,
    transactionThreadReportID?: string,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
): OnyxEntry<ReportAction> {
    const parentLastAction = getLastVisibleAction(reportID, canUserPerformWriteAction, {}, reportActionsParam, visibleReportActionsData, currentUserAccountID);

    if (!transactionThreadReportID) {
        return parentLastAction;
    }

    const childLastAction = getLastVisibleAction(transactionThreadReportID, canUserPerformWriteAction, {}, reportActionsParam, visibleReportActionsData, currentUserAccountID);

    if (
        childLastAction &&
        !isCreatedAction(childLastAction) &&
        (!parentLastAction ||
            (childLastAction.created && parentLastAction.created && childLastAction.created > parentLastAction.created) ||
            (childLastAction.created && !parentLastAction.created))
    ) {
        return childLastAction;
    }

    return parentLastAction;
}

function formatLastMessageText(lastMessageText: string | undefined) {
    const trimmedMessage = String(lastMessageText).trim();

    // Add support for inline code containing only space characters
    // The message will appear as a blank space in the LHN
    if (
        (trimmedMessage === '' && (lastMessageText?.length ?? 0) > 0) ||
        (trimmedMessage === '?\u2026' && (lastMessageText?.length ?? 0) > CONST.REPORT.MIN_LENGTH_LAST_MESSAGE_WITH_ELLIPSIS)
    ) {
        return ' ';
    }

    return StringUtils.lineBreaksToSpaces(trimmedMessage).substring(0, CONST.REPORT.LAST_MESSAGE_TEXT_MAX_LENGTH).trim();
}

/**
 * @param reportIDToName - names for the rooms the last visible message mentions by reportID, so they aren't shown as #Hidden
 * @param accountIDToName - names for the users the last visible message mentions by accountID
 */
function getLastVisibleMessage(
    reportID: string | undefined,
    canUserPerformWriteAction?: boolean,
    actionsToMerge: Record<string, NullishDeep<ReportAction> | null> = {},
    reportAction: OnyxInputOrEntry<ReportAction> | undefined = undefined,
    visibleReportActionsData?: VisibleReportActions,
    // TODO: Remove optional (?) once all callers pass currentUserAccountID. Refactor issue: https://github.com/Expensify/App/issues/66408
    currentUserAccountID?: number,
    reportIDToName?: Record<string, string>,
    accountIDToName?: Record<string, string>,
): LastVisibleMessage {
    const lastVisibleAction = reportAction ?? getLastVisibleAction(reportID, canUserPerformWriteAction, actionsToMerge, undefined, visibleReportActionsData, currentUserAccountID);
    const message = getReportActionMessage(lastVisibleAction);

    if (message && isReportMessageAttachment(message)) {
        return {
            lastMessageText: CONST.ATTACHMENT_MESSAGE_TEXT,
            lastMessageHtml: CONST.TRANSLATION_KEYS.ATTACHMENT,
        };
    }

    if (isCreatedAction(lastVisibleAction)) {
        return {
            lastMessageText: '',
        };
    }

    let messageText = getReportActionMessageText(lastVisibleAction, reportIDToName, accountIDToName) ?? '';
    if (messageText) {
        messageText = formatLastMessageText(messageText);
    }
    return {
        lastMessageText: messageText,
    };
}

/**
 * The report's last message fields as they were before an optimistic comment, to put back when the comment fails to post.
 * A report without a visible message gets empty ones.
 */
function getLastVisibleMessageFailureData(reportID: string | undefined, lastVisibleAction: OnyxEntry<ReportAction>, currentUserAccountID: number | undefined): Partial<Report> {
    const {lastMessageText = ''} = getLastVisibleMessage(reportID, undefined, {}, lastVisibleAction, undefined, currentUserAccountID);
    if (!lastMessageText) {
        return {lastMessageText: '', lastVisibleActionCreated: ''};
    }
    return {
        lastMessageText,
        lastVisibleActionCreated: lastVisibleAction?.created,
        lastActorAccountID: lastVisibleAction?.actorAccountID,
    };
}

/**
 * A helper method to filter out report actions keyed by sequenceNumbers.
 */
function filterOutDeprecatedReportActions(reportActions: OnyxEntry<ReportActions>): ReportAction[] {
    return Object.entries(reportActions ?? {})
        .filter(([key, reportAction]) => !isReportActionDeprecated(reportAction, key))
        .map((entry) => entry[1]);
}

/**
 * Determines whether a report action should be visible in the report view.
 * Filters out:
 * - ReportPreview with shouldShow set to false and without a pending action
 * - Money request with parent action deleted
 */
function isVisiblePreviewOrMoneyRequest(action: ReportAction): boolean {
    const isDeletedMoneyRequest = isMoneyRequestAction(action) && isDeletedParentAction(action);
    const isHiddenReportPreviewWithoutPendingAction = isReportPreviewAction(action) && action.pendingAction === undefined && action.shouldShow === false;

    return !isDeletedMoneyRequest && !isHiddenReportPreviewWithoutPendingAction;
}

/**
 * Helper for filtering out report actions that should not be displayed in the report view.
 * Delegates visibility logic to isVisiblePreviewOrMoneyRequest.
 */
function getFilteredReportActionsForReportView(actions: ReportAction[]) {
    return actions.filter(isVisiblePreviewOrMoneyRequest);
}

function getDynamicExternalWorkflowRoutedAction(
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.SUBMITTED> | ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.FORWARDED>,
): ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED> {
    const originalMessage = getOriginalMessage(reportAction);
    return {
        reportActionID: `${reportAction.reportActionID}DEW`,
        created: DateUtils.addMillisecondsFromDateTime(reportAction.created, 1),
        actionName: CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED,
        actorAccountID: CONST.ACCOUNT_ID.CONCIERGE,
        message: [{html: 'DYNAMIC_EXTERNAL_WORKFLOW', type: 'COMMENT', text: ''}],
        originalMessage: {
            to: originalMessage?.to ?? '',
            message: originalMessage?.message ?? '',
        },
    };
}

function withDEWRoutedActionsArray(reportActions: ReportAction[]): ReportAction[] {
    return reportActions.flatMap((reportAction) => {
        if ((isDynamicExternalWorkflowSubmitAction(reportAction) || isDynamicExternalWorkflowForwardedAction(reportAction)) && getOriginalMessage(reportAction)?.to) {
            return [reportAction, getDynamicExternalWorkflowRoutedAction(reportAction)];
        }
        return reportAction;
    });
}

function withDEWRoutedActionsObject(reportActions: OnyxEntry<ReportActions>): OnyxEntry<ReportActions> {
    return Object.entries(reportActions ?? {}).reduce<ReportActions>((acc, value) => {
        const [reportActionID, reportAction] = value;
        acc[reportActionID] = reportAction;

        if ((isDynamicExternalWorkflowSubmitAction(reportAction) || isDynamicExternalWorkflowForwardedAction(reportAction)) && getOriginalMessage(reportAction)?.to) {
            const dynamicExternalWorkflowRoutedAction = getDynamicExternalWorkflowRoutedAction(reportAction);
            acc[dynamicExternalWorkflowRoutedAction.reportActionID] = dynamicExternalWorkflowRoutedAction;
        }
        return acc;
    }, {});
}

// Onyx replaces report values on writes. Arrays supplied by callers can be mutable and must bypass this cache.
const sortedReportActionsWithInvisibleCache = new WeakMap<ReportActions, {environmentURL: string; actions: ReportAction[]}>();

/**
 * This method returns the report actions that are ready for display in the ReportActionsList.
 * Unfiltered results for immutable Onyx objects are shared. Callers must not mutate the returned array.
 * The report actions need to be sorted by created timestamp first, and reportActionID second
 * to ensure they will always be displayed in the same order (in case multiple actions have the same timestamp).
 * This is all handled with getSortedReportActions() which is used by several other methods to keep the code DRY.
 */
function getSortedReportActionsForDisplay(
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
    canUserPerformWriteAction?: boolean,
    shouldIncludeInvisibleActions = false,
    visibleReportActionsData?: VisibleReportActions,
    reportID?: string,
    currentUserAccountID?: number,
): ReportAction[] {
    const canCache = shouldIncludeInvisibleActions && reportActions && !Array.isArray(reportActions);
    if (canCache) {
        const cached = sortedReportActionsWithInvisibleCache.get(reportActions);
        if (cached && cached.environmentURL === environmentURL) {
            return cached.actions;
        }
    }

    let filteredReportActions: ReportAction[] = [];
    if (!reportActions) {
        return [];
    }

    if (shouldIncludeInvisibleActions) {
        filteredReportActions = Object.values(reportActions).filter(Boolean);
    } else {
        filteredReportActions = getVisibleReportActionsForDisplay(reportActions, canUserPerformWriteAction, visibleReportActionsData, reportID, currentUserAccountID);
    }

    const baseURLAdjustedReportActions = filteredReportActions.map((reportAction) => replaceBaseURLInPolicyChangeLogAction(reportAction));
    const sortedActions = getSortedReportActions(withDEWRoutedActionsArray(baseURLAdjustedReportActions), true);
    // Do not retain placeholder URLs while the asynchronous environment lookup is pending.
    if (canCache && environmentURL) {
        sortedReportActionsWithInvisibleCache.set(reportActions, {environmentURL, actions: sortedActions});
    }
    return sortedActions;
}

/** Returns display-visible stored actions without sorting or adding synthetic workflow actions. */
function getVisibleReportActionsForDisplay(
    reportActions: NonNullable<OnyxEntry<ReportActions>> | ReportAction[],
    canUserPerformWriteAction?: boolean,
    visibleReportActionsData?: VisibleReportActions,
    reportID?: string,
    currentUserAccountID?: number,
): ReportAction[] {
    const visibleReportActions: ReportAction[] = [];
    const latestExportOutcomeCreated = getLatestExportOutcomeCreated(reportActions);

    for (const [collectionKey, reportAction] of Object.entries(reportActions)) {
        if (isReportActionDeprecated(reportAction, collectionKey)) {
            continue;
        }

        const actionReportID = reportAction?.reportID ?? reportID;
        if (!actionReportID) {
            continue;
        }

        if (isReportActionVisible(reportAction, actionReportID, canUserPerformWriteAction, visibleReportActionsData, currentUserAccountID, undefined, latestExportOutcomeCreated)) {
            visibleReportActions.push(reportAction);
        }
    }

    return visibleReportActions;
}

/**
 * Returns true if action `a` is newer than action `b`,
 * matching getSortedReportActions order (descending by timestamp, with CREATED always oldest).
 */
function isNewerReportAction(a: ReportAction, b: ReportAction): boolean {
    if (a.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return false;
    }
    if (b.actionName === CONST.REPORT.ACTIONS.TYPE.CREATED) {
        return true;
    }

    // Undefined created is treated as oldest (mirrors getSortedReportActions which places undefined first in ascending order)
    if (a.created === undefined && b.created !== undefined) {
        return false;
    }
    if (a.created !== undefined && b.created === undefined) {
        return true;
    }

    if (a.created !== b.created) {
        return a.created > b.created;
    }

    if (a.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && b.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
        return true;
    }
    if (b.actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW && a.actionName !== CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) {
        return false;
    }

    return a.reportActionID > b.reportActionID;
}

/**
 * Returns true if action `a` is older than action `b`.
 * This is the inverse of isNewerReportAction.
 */
function isOlderReportAction(a: ReportAction, b: ReportAction): boolean {
    return isNewerReportAction(b, a);
}

/**
 * Returns the ID of the author's newest comment that can show the feedback prompt.
 * The comment has to be in Onyx because the streaming draft is built on the client and cannot hold a reaction.
 *
 * @param sortedVisibleReportActions - visible report actions sorted newest first
 * @param persistedReportActionIDs - IDs of the report actions stored in Onyx
 * @param authorAccountID - Concierge or a custom agent
 */
function getLatestConciergeFeedbackActionID(
    sortedVisibleReportActions: ReportAction[],
    persistedReportActionIDs: string[],
    authorAccountID: number = CONST.ACCOUNT_ID.CONCIERGE,
): string | undefined {
    const latestComment = sortedVisibleReportActions.find((action) => action.actorAccountID === authorAccountID && isConciergeFeedbackCandidate(action));

    if (!latestComment || !persistedReportActionIDs.includes(latestComment.reportActionID)) {
        return undefined;
    }

    return latestComment.reportActionID;
}

/**
 * Returns the IDs of the comments that show the feedback prompt: the newest comment of Concierge and the newest comment of each custom agent.
 *
 * @param sortedVisibleReportActions - visible report actions sorted newest first
 * @param persistedReportActionIDs - IDs of the report actions stored in Onyx
 * @param customAgentAccountIDs - accountIDs of the custom agents that wrote in the report
 */
function getFeedbackPromptActionIDs(sortedVisibleReportActions: ReportAction[], persistedReportActionIDs: string[], customAgentAccountIDs: number[]): string[] {
    const actionIDs: string[] = [];
    for (const authorAccountID of [CONST.ACCOUNT_ID.CONCIERGE, ...customAgentAccountIDs]) {
        const actionID = getLatestConciergeFeedbackActionID(sortedVisibleReportActions, persistedReportActionIDs, authorAccountID);
        if (actionID) {
            actionIDs.push(actionID);
        }
    }
    // Most reports have nothing to rate. Sharing one empty list keeps the report list from rendering every row again.
    return actionIDs.length > 0 ? actionIDs : getEmptyArray<string>();
}

/** Whether the comment can carry the inline feedback prompt, which needs a comment the server knows about */
function isConciergeFeedbackCandidate(action: ReportAction): boolean {
    return (
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) &&
        !isDeletedAction(action) &&
        !isWhisperAction(action) &&
        // A failed comment does not exist on the server, so a reaction on it cannot be saved
        isEmptyObject(action.errors)
    );
}

/**
 * Returns the ID of the author's newest comment in a report that can show the feedback prompt.
 * Reading the report's own actions is what lets a thread decide about the message it hangs off, which lives in the parent report.
 */
function getLatestConciergeFeedbackActionIDFromReportActions(reportActions: OnyxEntry<ReportActions>, authorAccountID: number = CONST.ACCOUNT_ID.CONCIERGE): string | undefined {
    let latestComment: ReportAction | undefined;

    for (const action of Object.values(reportActions ?? {})) {
        if (action.actorAccountID === authorAccountID && isConciergeFeedbackCandidate(action) && (!latestComment || action.created > latestComment.created)) {
            latestComment = action;
        }
    }

    return latestComment?.reportActionID;
}

/**
 * The first visible action is the second last action in sortedReportActions which satisfy following conditions:
 * 1. That is not pending deletion as pending deletion actions are kept in sortedReportActions in memory.
 * 2. That has at least one visible child action.
 * 3. While offline all actions in `sortedReportActions` are visible.
 * 4. We will get the second last action from filtered actions because the last
 *    action is always the created action
 */
function getFirstVisibleReportActionID(sortedReportActions: ReportAction[] = [], isOffline = false): string | undefined {
    if (!Array.isArray(sortedReportActions)) {
        return '';
    }
    const sortedFilterReportActions = sortedReportActions.filter((action) => !isDeletedAction(action) || (action?.childVisibleActionCount ?? 0) > 0 || isOffline);
    return sortedFilterReportActions.length > 1 ? sortedFilterReportActions.at(sortedFilterReportActions.length - 2)?.reportActionID : undefined;
}

/**
 * @returns The latest report action in the `onyxData` or `null` if one couldn't be found
 */
function getLatestReportActionFromOnyxData<TKey extends OnyxKey>(onyxData: Array<OnyxUpdate<TKey>> | null): NonNullable<OnyxEntry<ReportAction>> | null {
    const reportActionUpdate = onyxData?.find((onyxUpdate) => onyxUpdate.key.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS));

    if (!reportActionUpdate) {
        return null;
    }

    // The key check above cannot narrow the generic Onyx update value, and the push payload has no runtime decoder
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const reportActions = Object.values((reportActionUpdate.value as ReportActions) ?? {});
    const sortedReportActions = getSortedReportActions(reportActions);
    return sortedReportActions.at(-1) ?? null;
}

/**
 * Find the transaction associated with this reportAction, if one exists.
 */
function getLinkedTransactionID(reportAction: OnyxEntry<ReportAction> | undefined): string | undefined {
    if (!reportAction || !isMoneyRequestAction(reportAction)) {
        return undefined;
    }
    return getOriginalMessage(reportAction)?.IOUTransactionID;
}

/**
 * The expense's thread, or the open report when that report is the thread.
 * Self DM expenses are unreported, so their thread is the report already on screen.
 */
function resolveTransactionThreadReport(
    transaction: OnyxEntry<Transaction> | undefined,
    transactionThreadReport: OnyxEntry<Report> | undefined,
    report: OnyxEntry<Report> | undefined,
    parentReportAction: OnyxEntry<ReportAction> | undefined,
): OnyxEntry<Report> | undefined {
    if (transactionThreadReport?.reportID || !transaction?.transactionID) {
        return transactionThreadReport;
    }

    if (getLinkedTransactionID(parentReportAction) === transaction.transactionID) {
        return report;
    }

    return transactionThreadReport;
}

function getReportAction(reportID: string | undefined, reportActionID: string | undefined): ReportAction | undefined {
    if (!reportID || !reportActionID) {
        return undefined;
    }

    return allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`]?.[reportActionID];
}

/**
 * Get the iouReportID for a given report action.
 */
function getIOUReportIDFromReportActionPreview(reportAction: OnyxEntry<ReportAction>): string | undefined {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW) ? getOriginalMessage(reportAction)?.linkedReportID : undefined;
}

/**
 * A helper method to identify if the message is deleted or not.
 */
function isMessageDeleted(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    return getReportActionMessage(reportAction)?.isDeletedParentAction ?? false;
}

/**
 * Simple hook to check whether the ReportActionItem should return item based on whether the ReportPreview was recently deleted and the ReportActionItem has not yet unloaded
 */
function useTableReportViewActionRenderConditionals({childMoneyRequestCount, childVisibleActionCount, pendingAction, actionName}: ReportAction) {
    const previousChildMoneyRequestCount = usePrevious(childMoneyRequestCount);

    const isActionAReportPreview = actionName === CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW;
    const isActionInUpdateState = pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.UPDATE;
    const reportsCount = childMoneyRequestCount;
    const previousReportsCount = previousChildMoneyRequestCount ?? 0;
    const commentsCount = childVisibleActionCount ?? 0;

    const isEmptyPreviewWithComments = reportsCount === 0 && commentsCount > 0 && previousReportsCount > 0;

    // We only want to remove the item if the ReportPreview has comments but no reports, so we avoid having a ReportActionItem with no ReportPreview but only comments
    return !(isActionAReportPreview && isActionInUpdateState && isEmptyPreviewWithComments);
}

/**
 * Returns the number of expenses associated with a report preview
 */
function getNumberOfMoneyRequests(reportPreviewAction: OnyxEntry<ReportAction>): number {
    return reportPreviewAction?.childMoneyRequestCount ?? 0;
}

function isSplitBillAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.SPLIT;
}

function isIOURequestReportAction(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    const type = isMoneyRequestAction(reportAction) && getOriginalMessage(reportAction)?.type;
    return !!type && iouRequestTypes.includes(type);
}

function isTrackExpenseAction(reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.TRACK;
}

function isPayAction(reportAction: OnyxInputOrEntry<ReportAction | OptimisticIOUReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.IOU) && getOriginalMessage(reportAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY;
}

/**
 * Expense payments waiting for a bank account or wallet use a separate status message. Direct-send payments still render.
 */
function shouldHidePayAction(reportAction: OnyxEntry<ReportAction | OptimisticIOUReportAction>, isWaitingOnBankAccount: boolean): boolean {
    return isWaitingOnBankAccount && isPayAction(reportAction) && !isSentMoneyReportAction(reportAction);
}

/**
 * A cancellation, failed reimbursement, or workflow reset separates payment attempts on the same report.
 */
function isPaymentAttemptBoundary(action: OnyxEntry<ReportAction>): boolean {
    return (
        isReimbursementDeQueuedOrCanceledAction(action) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.RETRACTED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REOPENED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.UNAPPROVED)
    );
}

/**
 * Finds the MARKED_REIMBURSED actions that have a PAY sibling in the same payment attempt. A historical PAY
 * must not hide a later manual reimbursement after that payment was canceled or failed.
 */
function getPaySiblingActionIDs(reportActions: ReportActions): Set<string> {
    const cachedSiblings = paySiblingCache.get(reportActions);
    if (cachedSiblings) {
        return cachedSiblings;
    }

    const paymentActions = getSortedReportActions(
        Object.values(reportActions).filter((action) => isPayAction(action) || isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED) || isPaymentAttemptBoundary(action)),
    );
    const siblings = new Set<string>();
    let hasPay = false;
    let pendingSiblings: string[] = [];
    for (const action of paymentActions) {
        if (isPaymentAttemptBoundary(action)) {
            hasPay = false;
            pendingSiblings = [];
        } else if (isPayAction(action)) {
            hasPay = true;
            for (const actionID of pendingSiblings) {
                siblings.add(actionID);
            }
            pendingSiblings = [];
        } else if (hasPay) {
            siblings.add(action.reportActionID);
        } else {
            // MARKED_REIMBURSED and PAY can be created in either order.
            pendingSiblings.push(action.reportActionID);
        }
    }

    // Cache all siblings together, but invalidate on any history update: even a positive match can
    // change if an intervening cancellation arrives later. Weak keys release obsolete snapshots.
    paySiblingCache.set(reportActions, siblings);
    return siblings;
}

/**
 * Checks whether a MARKED_REIMBURSED action has a PAY sibling in the same payment attempt.
 * The write-time isNewDot/shouldShow flags can be stale for background jobs (Expensify/Expensify#636674).
 * `callerReportActions` (e.g. a Search snapshot) is used when the loaded Onyx history can't answer, e.g. the report's timeline isn't loaded.
 */
function hasSiblingPayReportAction(reportAction: OnyxEntry<ReportAction>, reportID: string | undefined, callerReportActions?: OnyxEntry<ReportActions>): boolean {
    if (!reportID || !reportAction?.reportActionID) {
        return false;
    }

    const reportActionID = reportAction.reportActionID;
    const loadedReportActions = getAllReportActions(reportID);
    // An action absent from a collection cannot be matched. Avoid caching the empty fallback for unknown reports.
    if (loadedReportActions[reportActionID]) {
        if (getPaySiblingActionIDs(loadedReportActions).has(reportActionID)) {
            return true;
        }
        // A loaded history that contains a PAY also holds the cancellations that separate payment attempts, so its answer is final.
        if (Object.values(loadedReportActions).some((action) => isPayAction(action))) {
            return false;
        }
    }

    return !!callerReportActions?.[reportActionID] && getPaySiblingActionIDs(callerReportActions).has(reportActionID);
}

/**
 * Whether the PAY action shows a cross-border (Wise) payment: the amount the employee was credited and both accounts,
 * which is everything the REIMBURSED action of the same payment says.
 */
function isCrossBorderPayAction(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> {
    if (!isPayAction(reportAction) || isDeletedAction(reportAction)) {
        return false;
    }
    const originalMessage = getOriginalMessage(reportAction);
    return originalMessage?.paymentType === CONST.IOU.PAYMENT_TYPE.VBBA && !!originalMessage.creditedAmount && !!originalMessage.creditedCurrency && !!originalMessage.creditBankAccountLast4;
}

/** Collected once per report snapshot, so checking each REIMBURSED action is a set lookup instead of a scan of the whole history */
function getCrossBorderPayEntryIDs(reportActions: ReportActions): Set<number> {
    const cachedEntryIDs = crossBorderPayEntryIDsCache.get(reportActions);
    if (cachedEntryIDs) {
        return cachedEntryIDs;
    }

    const entryIDs = new Set<number>();
    for (const action of Object.values(reportActions)) {
        const entryID = isCrossBorderPayAction(action) ? getOriginalMessage(action)?.entryID : undefined;
        if (entryID) {
            entryIDs.add(entryID);
        }
    }

    // Onyx hands out a new object on every change, so the weak key drops the cached set as soon as any action changes.
    crossBorderPayEntryIDsCache.set(reportActions, entryIDs);
    return entryIDs;
}

/**
 * Whether a cross-border PAY action records the same payment as this REIMBURSED action. The two are matched by their
 * shared entryID rather than by order, so a REIMBURSED of a later domestic payment is never matched with an earlier Wise PAY.
 * Both the loaded history and `callerReportActions` (e.g. a Search snapshot) are checked, since either can be the one
 * that already has the Wise details.
 */
function hasCrossBorderPayForReimbursement(
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED>,
    reportID: string | undefined,
    callerReportActions?: OnyxEntry<ReportActions>,
): boolean {
    const entryID = getOriginalMessage(reportAction)?.entryID;
    if (!entryID) {
        return false;
    }
    // An unloaded report falls back to a new empty object on every call, so it is skipped rather than cached.
    const loadedReportActions = getAllReportActions(reportID);
    if (!isEmptyObject(loadedReportActions) && getCrossBorderPayEntryIDs(loadedReportActions).has(entryID)) {
        return true;
    }
    return !!callerReportActions && getCrossBorderPayEntryIDs(callerReportActions).has(entryID);
}

function isTaskAction(reportAction: OnyxEntry<ReportAction>): boolean {
    const reportActionName = reportAction?.actionName;
    return (
        reportActionName === CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED ||
        reportActionName === CONST.REPORT.ACTIONS.TYPE.TASK_CANCELLED ||
        reportActionName === CONST.REPORT.ACTIONS.TYPE.TASK_REOPENED ||
        reportActionName === CONST.REPORT.ACTIONS.TYPE.TASK_EDITED
    );
}

/**
 * @param actionName - The name of the action
 * @returns - Whether the action is a tag modification action
 * */
function isCategoryModificationAction(actionName: string): boolean {
    return (
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY
    );
}

function isTagModificationAction(actionName: string): boolean {
    return (
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_ENABLED ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_NAME ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAG ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_MULTIPLE_TAGS ||
        actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG
    );
}

/**
 * Used for Send Money flow, which is a special case where we have no IOU create action and only one IOU pay action.
 * In other reports, pay actions do not count as a transactions, but this is an exception to this rule.
 */
function getSendMoneyFlowAction(actions: OnyxEntry<ReportActions> | ReportAction[], chatReport: OnyxEntry<Report>): ReportAction<'IOU'> | undefined {
    if (!chatReport || !actions) {
        return undefined;
    }

    let iouAction = null;
    for (const reportAction of Object.values(actions)) {
        if (isMoneyRequestAction(reportAction)) {
            if (iouAction !== null) {
                // We more than one IOU action
                return undefined;
            }
            iouAction = reportAction;
        }
    }

    // sendMoneyFlow has only one IOU action...
    if (iouAction === null) {
        return undefined;
    }

    // ...which is 'pay'...
    const isFirstActionPay = getOriginalMessage(iouAction)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY;

    const {type, chatType, parentReportID, parentReportActionID} = chatReport;

    // ...and can only be triggered on DM chats
    const isDM = type === CONST.REPORT.TYPE.CHAT && !chatType && !(parentReportID && parentReportActionID);

    return isFirstActionPay && isDM ? iouAction : undefined;
}

/** Whether action has no linked report by design */
const isIOUActionTypeExcludedFromFiltering = (type: OriginalMessageIOU['type'] | undefined) =>
    [CONST.IOU.REPORT_ACTION_TYPE.SPLIT, CONST.IOU.REPORT_ACTION_TYPE.TRACK, CONST.IOU.REPORT_ACTION_TYPE.PAY].some((actionType) => actionType === type);

/**
 * Determines whether the given action is an IOU and, if a list of report transaction IDs is provided,
 * whether it corresponds to one of those transactions. This covers a rare case where IOU report actions was
 * not deleted or moved after the expense was removed from the report.
 *
 * For compatibility and to avoid using isMoneyRequest next to this function as it is checked here already:
 * - If the action is not a money request and `defaultToFalseForNonIOU` is false (default), the result is true.
 * - If no `reportTransactionIDs` are provided, the function returns true if the action is an IOU.
 * - If `reportTransactionIDs` are provided, the function checks if the IOU transaction ID from the action matches any of them.
 */
const isIOUActionMatchingTransactionList = (
    action: ReportAction,
    reportTransactionIDs?: string[] | ReadonlySet<string>,
    defaultToFalseForNonIOU = false,
): action is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU> => {
    if (!isMoneyRequestAction(action)) {
        return !defaultToFalseForNonIOU;
    }

    if (isIOUActionTypeExcludedFromFiltering(getOriginalMessage(action)?.type) || reportTransactionIDs === undefined) {
        return true;
    }

    const {IOUTransactionID} = getOriginalMessage(action) ?? {};
    if (!IOUTransactionID) {
        return false;
    }
    return Array.isArray(reportTransactionIDs) ? reportTransactionIDs.includes(IOUTransactionID) : reportTransactionIDs.has(IOUTransactionID);
};

const oneTransactionThreadReportTypesSet = new Set<Report['type']>([CONST.REPORT.TYPE.IOU, CONST.REPORT.TYPE.EXPENSE, CONST.REPORT.TYPE.BILL, CONST.REPORT.TYPE.INVOICE]);

function canHaveOneTransactionThread(type: Report['type']): boolean {
    return oneTransactionThreadReportTypesSet.has(type);
}

/**
 * Gets the report action for the transaction thread associated with a report by iterating over the reportActions and identifying the IOU report actions.
 * Returns a report action if there is exactly one transaction thread for the report, and undefined otherwise.
 */
function getOneTransactionThreadReportAction(
    report: OnyxEntry<Pick<Report, 'type' | 'transactionCount'>>,
    chatReport: OnyxEntry<Report>,
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
    isOffline: boolean | undefined = undefined,
    reportTransactionIDs?: string[],
): ReportAction<'IOU'> | undefined {
    if (!canHaveOneTransactionThread(report?.type)) {
        return;
    }

    // Loaded actions can miss some expenses of a bill, so only the count from the server shows that a bill has one expense.
    if (report?.type === CONST.REPORT.TYPE.BILL && report.transactionCount !== 1) {
        return;
    }

    const reportActionsArray = Array.isArray(reportActions) ? reportActions : Object.values(reportActions ?? {});
    if (!reportActionsArray.length) {
        return;
    }

    const sendMoneyFlow = getSendMoneyFlowAction(reportActions, chatReport);

    if (sendMoneyFlow?.childReportID) {
        return sendMoneyFlow;
    }

    // If there are multiple visible transactions, this is not a one-transaction report even if only one IOU action exists.
    // This handles edge cases like importing legacy transactions where the transactions exist but their IOU actions haven't
    // been created yet. Checking it before the loop skips scanning the actions when the answer is already known.
    if (reportTransactionIDs && reportTransactionIDs.length > 1) {
        return;
    }

    let iouRequestAction = null;
    for (const action of reportActionsArray) {
        // If the original message is a 'pay' IOU without IOUDetails, it shouldn't be added to the transaction count.
        // However, it is excluded from the matching function in order to display it properly, so we need to compare the type here.
        if (
            !isIOUActionMatchingTransactionList(action, reportTransactionIDs, true) ||
            (getOriginalMessage(action)?.type === CONST.IOU.REPORT_ACTION_TYPE.PAY && !getOriginalMessage(action)?.IOUDetails)
        ) {
            continue;
        }

        const originalMessage = getOriginalMessage(action);
        const actionType = originalMessage?.type;
        if (
            actionType &&
            iouRequestTypesSet.has(actionType) &&
            !!originalMessage?.IOUTransactionID &&
            // Include deleted IOU reportActions if the action is pending deletion and the user is offline
            (!isDeletedAction(action) || (action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && (isOffline ?? deprecatedIsNetworkOffline)))
        ) {
            if (iouRequestAction !== null) {
                // We found a second action so this is for sure not a one-transaction report
                return;
            }
            iouRequestAction = action;
        }
    }

    // If we don't have any IOU request actions, or we have more than one IOU request actions, this isn't a oneTransaction report
    if (iouRequestAction === null) {
        return;
    }

    const originalMessage = getOriginalMessage(iouRequestAction);

    // If there's only one IOU request action associated with the report but it's been deleted, then we don't consider this a oneTransaction report
    // and want to display it using the standard view
    if (((originalMessage?.deleted ?? '') !== '' || isDeletedAction(iouRequestAction)) && isMoneyRequestAction(iouRequestAction)) {
        return;
    }

    return iouRequestAction;
}

/**
 * Resolves the transaction thread reportID from the IOU action the thread is derived from.
 * Since we don't always create the transaction thread optimistically, we fall back to CONST.FAKE_REPORT_ID.
 */
function getTransactionThreadReportIDFromAction(reportAction: ReportAction<'IOU'> | undefined): string | undefined {
    return reportAction ? (reportAction.childReportID ?? CONST.FAKE_REPORT_ID) : undefined;
}

/**
 * Gets the reportID for the transaction thread associated with a report by iterating over the reportActions and identifying the IOU report actions.
 * Returns a reportID if there is exactly one transaction thread for the report, and undefined otherwise.
 */
function getOneTransactionThreadReportID(...args: Parameters<typeof getOneTransactionThreadReportAction>): string | undefined {
    return getTransactionThreadReportIDFromAction(getOneTransactionThreadReportAction(...args));
}

/**
 * When we delete certain reports, we want to check whether there are any visible actions left to display.
 * If there are no visible actions left (including system messages), we can hide the report from view entirely
 */
function doesReportHaveVisibleActions(reportID: string, reportActionsParam: OnyxEntry<ReportActions>, canUserPerformWriteAction?: boolean): boolean {
    const visibleReportActions = Object.values(reportActionsParam ?? {}).filter((action) => isReportActionVisibleAsLastAction(action, canUserPerformWriteAction, undefined, reportID));

    // Exclude the task system message and the created message
    const visibleReportActionsWithoutTaskSystemMessage = visibleReportActions.filter((action) => !isTaskAction(action) && !isCreatedAction(action));
    return visibleReportActionsWithoutTaskSystemMessage.length > 0;
}

function getAllReportActions(reportID: string | undefined): ReportActions {
    return allReportActions?.[`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`] ?? {};
}

/**
 * Check whether a report action is an attachment (a file, such as an image or a zip).
 *
 */
function isReportActionAttachment(reportAction: OnyxInputOrEntry<ReportAction>): boolean {
    const message = getReportActionMessage(reportAction);

    if (reportAction && ('isAttachmentOnly' in reportAction || 'isAttachmentWithText' in reportAction)) {
        return reportAction.isAttachmentOnly ?? reportAction.isAttachmentWithText ?? false;
    }

    if (message) {
        return isReportMessageAttachment(message);
    }

    return false;
}

function getMemberChangeMessageElements(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    actorDetails: OnyxEntry<PersonalDetails>,
    targetAccountDetailsList: OnyxEntry<PersonalDetailsList>,
    memberChangeLogRoomReportName: string | undefined,
): readonly MemberChangeMessageElement[] {
    const isInviteAction = isInviteMemberAction(reportAction);
    const isLeaveAction = isLeavePolicyAction(reportAction);

    if (!isMemberChangeAction(reportAction)) {
        return [];
    }

    // Currently, we only render messages when members are invited
    let verb = translate('workspace.invite.removed');
    if (isInviteAction) {
        verb = translate('workspace.invite.invited');
    }

    if (isLeaveAction) {
        verb = getPolicyChangeLogEmployeeLeftMessage(translate, legacyFormatPhoneNumber, reportAction, actorDetails);
    }

    const originalMessage = getOriginalMessage(reportAction);
    const targetAccountIDs: number[] = originalMessage?.targetAccountIDs ?? [];

    const mentionElements = targetAccountIDs.map((accountID): MemberChangeMessageUserMentionElement => {
        const personalDetail = targetAccountDetailsList?.[accountID];
        const handleText = personalDetail ? getEffectiveDisplayName(legacyFormatPhoneNumber, personalDetail) : translate('common.hidden');

        return {
            kind: 'userMention',
            content: `@${handleText}`,
            accountID,
        };
    });

    const buildRoomElements = (): readonly MemberChangeMessageElement[] => {
        if (memberChangeLogRoomReportName && originalMessage) {
            const preposition = isInviteAction ? ` ${translate('workspace.invite.to')} ` : ` ${translate('workspace.invite.from')} `;

            if (originalMessage.reportID) {
                return [
                    {
                        kind: 'text',
                        content: preposition,
                    },
                    {
                        kind: 'roomReference',
                        roomName: memberChangeLogRoomReportName,
                        roomID: originalMessage.reportID,
                        content: memberChangeLogRoomReportName,
                    },
                ];
            }
        }

        return [];
    };

    return [
        {
            kind: 'text',
            content: `${verb} `,
        },
        ...formatMessageElementList(mentionElements),
        ...buildRoomElements(),
    ];
}

function isOldDotLegacyAction(action: OldDotReportAction | PartialReportAction): action is PartialReportAction {
    return [
        CONST.REPORT.ACTIONS.TYPE.DELETED_ACCOUNT,
        CONST.REPORT.ACTIONS.TYPE.DONATION,
        CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_QUICK_BOOKS,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
    ].some((oldDotActionName) => oldDotActionName === action?.actionName);
}

function isOldDotReportAction(action: ReportAction | OldDotReportAction) {
    if (!action?.actionName) {
        return false;
    }
    return [
        CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD,
        CONST.REPORT.ACTIONS.TYPE.CHANGE_TYPE,
        CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV,
        CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE,
        CONST.REPORT.ACTIONS.TYPE.MANAGER_ATTACH_RECEIPT,
        CONST.REPORT.ACTIONS.TYPE.MANAGER_DETACH_RECEIPT,
        CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED,
        CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION,
        CONST.REPORT.ACTIONS.TYPE.OUTDATED_BANK_ACCOUNT,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACCOUNT_CHANGED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED,
        CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT,
        CONST.REPORT.ACTIONS.TYPE.SHARE,
        CONST.REPORT.ACTIONS.TYPE.STRIPE_PAID,
        CONST.REPORT.ACTIONS.TYPE.UNSHARE,
        CONST.REPORT.ACTIONS.TYPE.DELETED_ACCOUNT,
        CONST.REPORT.ACTIONS.TYPE.DONATION,
        CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_QUICK_BOOKS,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REQUESTED,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_SETUP,
        CONST.REPORT.ACTIONS.TYPE.REIMBURSED,
    ].some((oldDotActionName) => oldDotActionName === action.actionName);
}

function getMessageOfOldDotLegacyAction(oldDotAction: PartialReportAction | OldDotReportAction, accountIDToName?: Record<string, string>) {
    // OldDot actions keep their server message fragments, which the OldDot action types do not declare
    const legacyAction = oldDotAction && 'message' in oldDotAction ? oldDotAction : undefined;
    if (!Array.isArray(legacyAction?.message)) {
        return getReportActionText(legacyAction, undefined, accountIDToName);
    }
    if (legacyAction?.message.length !== 0) {
        // Sometime html can be an empty string
        return legacyAction?.message?.map((element) => getTextFromHtml(element?.html || element?.text, undefined, undefined, accountIDToName)).join('') ?? '';
    }
    return '';
}

/** Formats a Wise delivery date the same way in the report, LHN preview and thread title */
function formatReimbursementDate(date: string): string {
    // getMessageOfOldDotReportAction is also called outside React (LHN text, report names), so the date-fns locale
    // comes from IntlStore instead of useLocalize
    return DateUtils.formatToLongDateInUTC(date, IntlStore.getDateFnsLocale(IntlStore.getCurrentLocale()));
}

/**
 * Wise reuses the REIMBURSEMENT_DELAYED action for a changed delivery estimate and for a deposit that arrived after all, so only the
 * fraud review hold, which carries no date, keeps the original "delayed" copy.
 */
function getReimbursementDelayedMessage(
    translate: LocalizedTranslate,
    {expectedDate, previousExpectedDate, completed}: {expectedDate?: string; previousExpectedDate?: string; completed?: boolean},
): string {
    const formattedExpectedDate = expectedDate ? formatReimbursementDate(expectedDate) : '';
    if (completed) {
        return formattedExpectedDate
            ? translate('report.actions.type.reimbursementArrived', {arrivalDate: formattedExpectedDate})
            : translate('report.actions.type.reimbursementArrivedWithoutDate');
    }
    if (!expectedDate || !formattedExpectedDate) {
        return translate('report.actions.type.reimbursementDelayed');
    }

    // The message only shows the day, so compare UTC days rather than timestamps. Otherwise an estimate that moves a few hours
    // earlier on the same day, or a date-only value next to Auth's "yyyy-MM-dd HH:mm:ss", would read as good news with an unchanged date.
    // An invalid previous date formats to an empty string, which never counts as later.
    const expectedDay = DateUtils.formatMachineDateWithUTCTimeZone(expectedDate);
    const previousDay = previousExpectedDate ? DateUtils.formatMachineDateWithUTCTimeZone(previousExpectedDate) : '';
    const isSooner = !!previousDay && expectedDay < previousDay;
    return isSooner
        ? translate('report.actions.type.reimbursementEstimateSooner', {expectedDate: formattedExpectedDate})
        : translate('report.actions.type.reimbursementEstimateUpdated', {expectedDate: formattedExpectedDate});
}

/**
 * Builds the failed deposit message. Codes we have no words for, including ones Wise adds later, and a reason that hasn't
 * arrived yet (Auth adds it when Wise's payout failure webhook lands) all read as the bank rejecting the payment.
 */
function getReimbursementDepositFailedMessage(translate: LocalizedTranslate, reason: string | undefined): string {
    const reasonKey = (reason ? PAYOUT_FAILURE_REASONS.get(reason) : undefined) ?? 'reasonNotSpecified';
    return translate('report.actions.type.reimbursementDepositFailed', {
        reason: translate(`report.actions.type.reimbursementDepositFailedReason.${reasonKey}`),
    });
}

/**
 * Helper method to format message of OldDot Actions.
 */
function getMessageOfOldDotReportAction(
    translate: LocalizedTranslate,
    oldDotAction: PartialReportAction | OldDotReportAction,
    withMarkdown = true,
    accountIDToName?: Record<string, string>,
): string {
    if (isOldDotLegacyAction(oldDotAction)) {
        return getMessageOfOldDotLegacyAction(oldDotAction, accountIDToName);
    }

    const {originalMessage, actionName} = oldDotAction;
    switch (actionName) {
        case CONST.REPORT.ACTIONS.TYPE.CHANGE_FIELD: {
            const {oldValue, newValue, fieldName} = originalMessage;
            if (!newValue) {
                // A cleared field has no new value to show, so it must never fall through to `set {field} to ""`
                return oldValue ? translate('report.actions.type.changeFieldRemoved', oldValue, fieldName) : translate('report.actions.type.changeFieldCleared', fieldName);
            }
            if (!oldValue) {
                return translate('report.actions.type.changeFieldEmpty', newValue, fieldName);
            }
            return translate('report.actions.type.changeField', oldValue, newValue, fieldName);
        }
        case CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_CSV:
            return translate('report.actions.type.exportedToCSV');
        case CONST.REPORT.ACTIONS.TYPE.INTEGRATIONS_MESSAGE: {
            const {result, label} = originalMessage;
            const errorMessage = result?.messages?.join(', ') ?? '';
            const integrationName = label;

            // Reconciled results are informational (the payment already exists in the integration), so show the message without the "failed to export" framing
            if (result?.reconciled) {
                return errorMessage;
            }
            const linkText = result?.link?.text ?? '';
            const linkURL = result?.link?.url ?? '';
            if (errorMessage.includes(CONST.ERROR.INTEGRATION_MESSAGE_INVALID_CREDENTIALS)) {
                const translateErrorMessage = translate('report.actions.error.invalidCredentials');
                const translateLinkText = translate('report.connectionSettings');
                return translate('report.actions.type.integrationsMessage', translateErrorMessage, integrationName, translateLinkText, linkURL);
            }
            return translate('report.actions.type.integrationsMessage', errorMessage, integrationName, linkText, linkURL);
        }
        case CONST.REPORT.ACTIONS.TYPE.MANAGER_ATTACH_RECEIPT:
            return translate('report.actions.type.managerAttachReceipt');
        case CONST.REPORT.ACTIONS.TYPE.MANAGER_DETACH_RECEIPT:
            return translate('report.actions.type.managerDetachReceipt');
        case CONST.REPORT.ACTIONS.TYPE.MARK_REIMBURSED_FROM_INTEGRATION: {
            const {amount, currency} = originalMessage;
            if (!amount || !currency) {
                return getMessageOfOldDotLegacyAction(oldDotAction, accountIDToName);
            }
            return translate('report.actions.type.markedReimbursedFromIntegration', amount, currency);
        }
        case CONST.REPORT.ACTIONS.TYPE.OUTDATED_BANK_ACCOUNT:
            return translate('report.actions.type.outdatedBankAccount');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_BOUNCE:
            return originalMessage?.returnReason
                ? translate('report.actions.type.reimbursementACHBounceWithReason', {returnReason: originalMessage.returnReason})
                : translate('report.actions.type.reimbursementACHBounceDefault');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACH_CANCELED:
            return translate('report.actions.type.reimbursementACHCancelled');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_ACCOUNT_CHANGED:
            return translate('report.actions.type.reimbursementAccountChanged');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DELAYED:
            return getReimbursementDelayedMessage(translate, {
                expectedDate: originalMessage?.expectedDate,
                previousExpectedDate: originalMessage?.previousExpectedDate,
                completed: originalMessage?.completed,
            });
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_DEPOSIT_FAILED:
            return getReimbursementDepositFailedMessage(translate, originalMessage?.reason);
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_HELD:
            return translate('report.actions.type.reimbursementHeld');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_REFUNDED:
            return originalMessage?.debitBankAccountLast4
                ? translate('report.actions.type.reimbursementRefunded', {bankAccountLastFour: originalMessage.debitBankAccountLast4})
                : translate('report.actions.type.reimbursementRefundedWithoutBankAccount');
        case CONST.REPORT.ACTIONS.TYPE.REIMBURSEMENT_RELEASED: {
            const formattedExpectedDate = originalMessage?.expectedDate ? formatReimbursementDate(originalMessage.expectedDate) : '';
            return formattedExpectedDate
                ? translate('report.actions.type.reimbursementReleased', {expectedDate: formattedExpectedDate})
                : translate('report.actions.type.reimbursementReleasedWithoutDate');
        }
        case CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT:
            return translate(`report.actions.type.selectedForRandomAudit${withMarkdown ? 'Markdown' : ''}`);
        case CONST.REPORT.ACTIONS.TYPE.SHARE:
            return translate('report.actions.type.share', originalMessage.to);
        case CONST.REPORT.ACTIONS.TYPE.UNSHARE:
            return translate('report.actions.type.unshare', originalMessage.to);
        case CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL:
            return translate('report.actions.type.takeControl');
        default:
            return '';
    }
}

/** A decision made in Expensify names the approver as the actor, while Concierge posts the ones made in Spotnana or by a deadline */
function getTravelBookingDecisionMessage(translate: LocalizedTranslate, action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION>): string {
    const originalMessage = getOriginalMessage(action);
    const bookingTitle = originalMessage?.bookingTitle;
    const isPostedByConcierge = action.actorAccountID === CONST.ACCOUNT_ID.CONCIERGE;

    switch (originalMessage?.decision) {
        case CONST.TRAVEL.BOOKING_APPROVAL.DECISION.APPROVED:
            return isPostedByConcierge ? translate('travel.approval.decision.wasApproved', bookingTitle) : translate('travel.approval.decision.approved', bookingTitle);
        case CONST.TRAVEL.BOOKING_APPROVAL.DECISION.REJECTED:
            return isPostedByConcierge ? translate('travel.approval.decision.wasRejected', bookingTitle) : translate('travel.approval.decision.rejected', bookingTitle);
        case CONST.TRAVEL.BOOKING_APPROVAL.DECISION.AUTO_APPROVED:
            return translate('travel.approval.decision.autoApproved', bookingTitle);
        case CONST.TRAVEL.BOOKING_APPROVAL.DECISION.CANCELED:
            return translate('travel.approval.decision.canceled', bookingTitle);
        default:
            return '';
    }
}

function getTravelUpdateMessage(
    translate: LocalizedTranslate,
    action: ReportAction<'TRAVEL_TRIP_ROOM_UPDATE'>,
    formatDate?: (datetime: string, includeTimezone: boolean, isLowercase?: boolean | undefined) => string,
) {
    const details = getOriginalMessage(action);
    const formattedStartDate = formatDate?.(details?.start.date ?? '', false) ?? format(details?.start.date ?? '', CONST.DATE.FNS_DATE_TIME_FORMAT_STRING);
    const railOrigin = details?.start.cityName ?? details?.start.shortName ?? '';
    const railDestination = details?.end.cityName ?? details?.end.shortName ?? '';

    switch (details?.operation) {
        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_CREATED:
            if (details.type === CONST.RESERVATION_TYPE.HOTEL && details.start.longName) {
                // Spotnana sends some hotel names in all caps, so this matches how the trip room preview shows them
                return translate('travel.updates.hotelBooked', Str.recapitalize(details.start.longName), formattedStartDate);
            }
            if (details.type === CONST.RESERVATION_TYPE.CAR && details.vendor) {
                return translate('travel.updates.carBooked', details.vendor, formattedStartDate);
            }
            if (details.type === CONST.RESERVATION_TYPE.TRAIN && (railOrigin || railDestination)) {
                return translate('travel.updates.railTicketBooked', railOrigin, railDestination, formattedStartDate);
            }
            return translate('travel.updates.defaultBooked', details.type);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_TICKETED:
            return translate(
                'travel.updates.bookingTicketed',
                details.route?.airlineCode ?? '',
                details.start.shortName ?? '',
                details.end?.shortName ?? '',
                formattedStartDate,
                details.confirmations?.at(0)?.value,
            );

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.TICKET_VOIDED:
            return translate('travel.updates.ticketVoided', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.TICKET_REFUNDED:
            return translate('travel.updates.ticketRefunded', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_CANCELLED:
            return translate('travel.updates.flightCancelled', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_SCHEDULE_CHANGE_PENDING:
            return translate('travel.updates.flightScheduleChangePending', details.route?.airlineCode ?? '');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_SCHEDULE_CHANGE_CLOSED:
            return translate('travel.updates.flightScheduleChangeClosed', details.route?.airlineCode ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_CHANGED:
            return translate('travel.updates.flightUpdated', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_CABIN_CHANGED:
            return translate('travel.updates.flightCabinChanged', details.route?.airlineCode ?? '', details.route?.class ?? '');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_SEAT_CONFIRMED:
            return translate('travel.updates.flightSeatConfirmed', details.route?.airlineCode ?? '');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_SEAT_CHANGED:
            return translate('travel.updates.flightSeatChanged', details.route?.airlineCode ?? '');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.FLIGHT_SEAT_CANCELLED:
            return translate('travel.updates.flightSeatCancelled', details.route?.airlineCode ?? '');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.PAYMENT_DECLINED:
            return translate('travel.updates.paymentDeclined');

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_CANCELED_BY_TRAVELER:
            return translate('travel.updates.bookingCancelledByTraveler', details.type, details.reservationID);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_CANCELED_BY_VENDOR:
            return translate('travel.updates.bookingCancelledByVendor', details.type, details.reservationID);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_REBOOKED:
            return translate('travel.updates.bookingRebooked', details.type, details.confirmations?.at(0)?.value);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_UPDATED:
            return translate('travel.updates.bookingUpdated', details.type);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.TRIP_UPDATED:
            if (details.type === CONST.RESERVATION_TYPE.CAR || details.type === CONST.RESERVATION_TYPE.HOTEL) {
                return translate('travel.updates.defaultUpdate', details.type);
            }
            if (details.type === CONST.RESERVATION_TYPE.TRAIN) {
                return translate('travel.updates.railTicketUpdate', railOrigin, railDestination, formattedStartDate);
            }
            return translate('travel.updates.flightUpdated', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.BOOKING_OTHER_UPDATE:
            if (details.type === CONST.RESERVATION_TYPE.CAR || details.type === CONST.RESERVATION_TYPE.HOTEL) {
                return translate('travel.updates.defaultUpdate', details.type);
            }
            if (details.type === CONST.RESERVATION_TYPE.TRAIN) {
                return translate('travel.updates.railTicketUpdate', railOrigin, railDestination, formattedStartDate);
            }
            return translate('travel.updates.flightUpdated', details.route?.airlineCode ?? '', details.start.shortName ?? '', details.end?.shortName ?? '', formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.REFUND:
            return translate('travel.updates.railTicketRefund', railOrigin, railDestination, formattedStartDate);

        case CONST.TRAVEL.UPDATE_OPERATION_TYPE.EXCHANGE:
            return translate('travel.updates.railTicketExchange', railOrigin, railDestination, formattedStartDate);

        default:
            return translate('travel.updates.defaultUpdate', details?.type ?? '');
    }
}

function getDynamicExternalWorkflowSubmitFailedActionMessage(translate: LocalizedTranslate, action: ReportAction): string {
    if (!isDynamicExternalWorkflowSubmitFailedAction(action)) {
        return '';
    }
    const originalMessage = getOriginalMessage(action);
    const wasSubmittedViaHarvesting = originalMessage?.harvesting ?? false;
    const message = originalMessage?.message ?? translate('iou.error.genericCreateFailureMessage');
    const failedSubmitReason = wasSubmittedViaHarvesting ? translate('iou.failedToAutoSubmitViaDEW', message) : translate('iou.failedToSubmitViaDEW', message);
    return failedSubmitReason;
}

function getDynamicExternalWorkflowApproveFailedActionMessage(translate: LocalizedTranslate, action: ReportAction): string {
    if (!isDynamicExternalWorkflowApproveFailedAction(action)) {
        return '';
    }
    const originalMessage = getOriginalMessage(action);
    const wasAutoApproveAction = originalMessage?.automaticAction ?? false;
    const message = originalMessage?.message ?? translate('iou.error.genericCreateFailureMessage');
    const failedApproveReason = wasAutoApproveAction ? translate('iou.failedToAutoApproveViaDEW', message) : translate('iou.failedToApproveViaDEW', message);
    return failedApproveReason;
}

function getMemberChangeMessageFragment(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    actorDetails: OnyxEntry<PersonalDetails>,
    targetAccountDetailsList: OnyxEntry<PersonalDetailsList>,
    memberChangeLogRoomReportName: string | undefined,
    accountIDToName?: Record<string, string>,
): Message {
    const messageElements: readonly MemberChangeMessageElement[] = getMemberChangeMessageElements(
        translate,
        reportAction,
        actorDetails,
        targetAccountDetailsList,
        memberChangeLogRoomReportName,
    );
    const html = messageElements
        .map((messageElement) => {
            switch (messageElement.kind) {
                case 'userMention':
                    return `<mention-user accountID=${messageElement.accountID}>${messageElement.content}</mention-user>`;
                case 'roomReference':
                    return `<a href="${environmentURL}/r/${messageElement.roomID}" target="_blank">${messageElement.roomName}</a>`;
                default:
                    return messageElement.content;
            }
        })
        .join('');

    return {
        html: `<muted-text>${html}</muted-text>`,
        text: getReportActionMessage(reportAction) ? getReportActionText(reportAction, undefined, accountIDToName) : '',
        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
    };
}

function getUpdateRoomDescriptionFragment(translate: LocalizedTranslate, reportAction: ReportAction, accountIDToName?: Record<string, string>): Message {
    const html = getUpdateRoomDescriptionMessage(translate, reportAction);
    return {
        html: `<muted-text>${html}</muted-text>`,
        text: getReportActionMessage(reportAction) ? getReportActionText(reportAction, undefined, accountIDToName) : '',
        type: CONST.REPORT.MESSAGE.TYPE.COMMENT,
    };
}

/**
 * Plain text version of getMessageOfOldDotReportAction for surfaces that can't render HTML (LHN, thread title, clipboard).
 * Some OldDot messages contain markup such as <concierge-link>, which would otherwise show as raw tags there.
 */
function getMessageTextOfOldDotReportAction(
    translate: LocalizedTranslate,
    oldDotAction: PartialReportAction | OldDotReportAction,
    withMarkdown = true,
    accountIDToName?: Record<string, string>,
): string {
    return Parser.htmlToText(getMessageOfOldDotReportAction(translate, oldDotAction, withMarkdown, accountIDToName), {accountIDToName});
}

/**
 * @param reportIDToName - names for the rooms a workspace description changelog's own message mentions, used when the description was cleared, see getWorkspaceDescriptionUpdatedMessage
 */
function getReportActionMessageFragments(
    translate: LocalizedTranslate,
    action: ReportAction,
    isSupportTicketReport = false,
    reportIDToName?: Record<string, string>,
    accountIDToName?: Record<string, string>,
): Message[] {
    if (isOldDotReportAction(action)) {
        const oldDotMessage = getMessageOfOldDotReportAction(translate, action, undefined, accountIDToName);
        const html = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SELECTED_FOR_RANDOM_AUDIT) ? Parser.replace(oldDotMessage) : oldDotMessage;
        return [{text: Parser.htmlToText(oldDotMessage, {accountIDToName}), html: `<muted-text>${html}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION)) {
        const message = getUpdateRoomDescriptionMessage(translate, action);
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR)) {
        const message = getRoomAvatarUpdatedMessage(translate, action);
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION)) {
        const message = getWorkspaceDescriptionUpdatedMessage(translate, action, reportIDToName, accountIDToName);
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT)) {
        const message = getWorkspaceRulesDocumentUpdatedMessage(translate, action);
        const linkedMessage = getWorkspaceRulesDocumentUpdatedMessage(translate, action, true);
        return [{text: message, html: `<muted-text>${linkedMessage}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.RETRACTED)) {
        const message = translate('iou.retracted');
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isSupportTicketReport && (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CLOSED) || isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REOPENED))) {
        const supportTicketText = getReportActionText(action, undefined, accountIDToName);
        return [{text: supportTicketText, html: `<muted-text>${Str.htmlEncode(supportTicketText)}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.REOPENED)) {
        const message = translate('iou.reopened');
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_UPDATE)) {
        const message = getTravelUpdateMessage(translate, action);
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION)) {
        const message = getTravelBookingDecisionMessage(translate, action);
        return [{text: message, html: `<muted-text>${Str.htmlEncode(message)}</muted-text>`, type: 'COMMENT'}];
    }

    if (isConciergeCategoryOptions(action) || isConciergeDescriptionOptions(action)) {
        const message = getReportActionMessageText(action, undefined, accountIDToName);
        return [{text: message, html: message, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED)) {
        const message = getDynamicExternalWorkflowRoutedMessage(action, translate);
        return [{text: message, html: `<muted-text>${message}</muted-text>`, type: 'COMMENT'}];
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE)) {
        const message = getConciergeAutoSelectDistanceRateMessage(translate, action, accountIDToName);
        // The helper returns plain text, so only the html fragment is encoded — a workspace name containing an entity like `&copy;` would otherwise be parsed as markup.
        return [{text: message, html: `<muted-text>${Str.htmlEncode(message)}</muted-text>`, type: 'COMMENT'}];
    }

    if (isDynamicExternalWorkflowSubmitFailedAction(action)) {
        const failedSubmitReason = getDynamicExternalWorkflowSubmitFailedActionMessage(translate, action);
        return [{text: failedSubmitReason, html: `<muted-text>${failedSubmitReason}</muted-text>`, type: 'COMMENT'}];
    }

    if (isDynamicExternalWorkflowApproveFailedAction(action)) {
        const failedApproveReason = getDynamicExternalWorkflowApproveFailedActionMessage(translate, action);
        return [{text: failedApproveReason, html: `<muted-text>${failedApproveReason}</muted-text>`, type: 'COMMENT'}];
    }

    const actionMessage = action.previousMessage ?? action.message;
    if (Array.isArray(actionMessage)) {
        return actionMessage.filter((item): item is Message => !!item);
    }
    return actionMessage ? [actionMessage] : [];
}

/**
 * Helper method to determine if the provided accountID has submitted an expense on the specified report.
 *
 * @param reportID
 * @param currentAccountID
 * @returns
 */
function hasRequestFromCurrentAccount(report: OnyxEntry<Report>, currentAccountID: number): boolean {
    const reportID = report?.reportID;
    if (!reportID) {
        return false;
    }

    const reportActions = Object.values(getAllReportActions(reportID));
    if (reportActions.length === 0) {
        // In case the reportActions of the report have not been loaded, we will check based on the transactions.
        return doesReportContainRequestsFromMultipleUsers(report, true);
    }

    return reportActions.some((action) => action.actionName === CONST.REPORT.ACTIONS.TYPE.IOU && action.actorAccountID === currentAccountID && !isDeletedAction(action));
}

/**
 * Constructs a message for an actionable mention whisper report action.
 * @param reportAction
 * @returns the actionable mention whisper message.
 */
function getActionableMentionWhisperMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER>>,
    targetAccountDetails: OnyxEntry<PersonalDetailsList>,
): string {
    if (!reportAction) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const targetAccountIDs: number[] = originalMessage?.inviteeAccountIDs ?? [];

    const mentionElements = targetAccountIDs.map((accountID): string => {
        const personalDetail = targetAccountDetails?.[accountID];
        const displayName = personalDetail ? getEffectiveDisplayName(legacyFormatPhoneNumber, personalDetail) : undefined;
        const handleText = isEmpty(displayName) ? translate('common.hidden') : displayName;
        return `<mention-user accountID=${accountID}>@${handleText}</mention-user>`;
    });
    const preMentionsText = 'Heads up, ';
    const mentions = mentionElements.join(', ').replaceAll(/, ([^,]*)$/g, ' and $1');
    const postMentionsText = ` ${mentionElements.length > 1 ? "aren't members" : "isn't a member"} of this room.`;

    return `${preMentionsText}${mentions}${postMentionsText}`;
}

/**
 * Note: Prefer `ReportActionsUtils.isCurrentActionUnread` over this method, if applicable.
 * Check whether a specific report action is unread.
 */
function isReportActionUnread(reportAction: OnyxEntry<ReportAction>, lastReadTime?: string) {
    if (!lastReadTime) {
        return !isCreatedAction(reportAction);
    }

    return !!(reportAction && lastReadTime && reportAction.created && lastReadTime < reportAction.created);
}

/**
 * Finds the action just before the given one in the given list, which decides whether the given one is the first unread action.
 * Shared by isCurrentActionUnread and the useAncestors selector, so both look at the same action.
 */
function getReportActionBefore(sortedReportActions: ReportAction[], reportActionID: string): {isFound: boolean; previousReportAction: ReportAction | undefined} {
    const index = sortedReportActions.findIndex((action) => action.reportActionID === reportActionID);
    return {isFound: index !== -1, previousReportAction: index > 0 ? sortedReportActions.at(index - 1) : undefined};
}

/**
 * Check whether the current report action of the report is unread or not
 *
 */
function isCurrentActionUnread(report: OnyxEntry<Report>, reportAction: ReportAction, visibleReportActions?: ReportAction[]): boolean {
    const lastReadTime = report?.lastReadTime ?? '';

    // A read action can't be the first unread one, so only an unread action needs the sorted list to find the action before it.
    if (!isReportActionUnread(reportAction, lastReadTime)) {
        return false;
    }
    const sortedReportActions = visibleReportActions ?? getSortedReportActions(Object.values(getAllReportActions(report?.reportID)));
    const {isFound, previousReportAction} = getReportActionBefore(sortedReportActions, reportAction.reportActionID);
    if (!isFound) {
        return false;
    }
    return !previousReportAction || !isReportActionUnread(previousReportAction, lastReadTime);
}

/**
 * Checks if a given report action corresponds to a join request action.
 * @param reportAction
 */
function isActionableJoinRequest(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST);
}

function isActionableJoinRequestPendingReportAction(reportAction: OnyxEntry<ReportAction>): boolean {
    return isActionableJoinRequest(reportAction) && getOriginalMessage(reportAction)?.choice === '';
}

function isConciergeCategoryOptions(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_CATEGORY_OPTIONS);
}

function isConciergeDescriptionOptions(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.CONCIERGE_DESCRIPTION_OPTIONS> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_DESCRIPTION_OPTIONS);
}

function getActionableJoinRequestPendingReportAction(reportID: string): OnyxEntry<ReportAction> {
    const findPendingRequest = Object.values(getAllReportActions(reportID)).find((reportActionItem) => isActionableJoinRequestPendingReportAction(reportActionItem));
    return findPendingRequest;
}

/**
 * Checks if any report actions correspond to a join request action that is still pending.
 * @param reportID
 */
function isActionableJoinRequestPending(reportID: string): boolean {
    return !!getActionableJoinRequestPendingReportAction(reportID);
}

function isApprovedOrSubmittedReportAction(action: OnyxEntry<ReportAction>) {
    return [CONST.REPORT.ACTIONS.TYPE.APPROVED, CONST.REPORT.ACTIONS.TYPE.SUBMITTED].some((type) => type === action?.actionName);
}

/**
 * Gets the text version of the message in a report action
 *
 * @param reportIDToName - names for the rooms the message mentions by reportID, so they aren't shown as #Hidden
 * @param accountIDToName - names for the users the message mentions by accountID
 */
function getReportActionMessageText(reportAction: OnyxEntry<ReportAction>, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>): string {
    if (!Array.isArray(reportAction?.message)) {
        return getReportActionText(reportAction, reportIDToName, accountIDToName);
    }
    // Sometime html can be an empty string
    return reportAction?.message?.reduce((acc, curr) => `${acc}${getTextFromHtml(curr?.html || curr?.text, reportAction.reportActionID, reportIDToName, accountIDToName)}`, '') ?? '';
}

function getAgentPromptUpdatedMessage(
    translate: LocalizedTranslate,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED>,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = getOriginalMessage(reportAction);
    return originalMessage ? translate('agentPromptUpdated', originalMessage) : getReportActionMessageText(reportAction, undefined, accountIDToName);
}

function getAgentPromptUpdatedMessageHTML(
    translate: LocalizedTranslate,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AGENT_PROMPT_UPDATED>,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage) {
        return Str.htmlEncode(getReportActionMessageText(reportAction, undefined, accountIDToName));
    }

    return translate('agentPromptUpdated', {
        ...originalMessage,
        updatedBy: `<mention-user accountID="${originalMessage.updatedByAccountID}"/>`,
        previousPrompt: Str.htmlEncode(originalMessage.previousPrompt),
        newPrompt: Str.htmlEncode(originalMessage.newPrompt),
    });
}

function getDismissedViolationMessageText(translate: LocalizedTranslate, originalMessage: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DISMISSED_VIOLATION>['originalMessage']): string {
    const reason = originalMessage?.reason;
    const violationName = originalMessage?.violationName;
    if (reason === 'manual' && (violationName === CONST.VIOLATIONS.RTER || violationName === CONST.VIOLATIONS.DUPLICATED_TRANSACTION)) {
        return translate(`violationDismissal.${violationName}.${reason}`);
    }

    // There is no text for any other pair, so return the key path that production showed before
    return `violationDismissal.${violationName}.${reason}`;
}

function getMentionedAccountIDsFromAction(reportAction: OnyxInputOrEntry<ReportAction>) {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT) ? (getOriginalMessage(reportAction)?.mentionedAccountIDs ?? []) : [];
}

function getMentionedEmailsFromMessage(message: string) {
    const mentionEmailRegex = /<mention-user>(.*?)<\/mention-user>/g;
    const matches = [...message.matchAll(mentionEmailRegex)];
    return matches.map((match) => Str.removeSMSDomain(match[1].substring(1)));
}

function didMessageMentionCurrentUser(reportAction: OnyxInputOrEntry<ReportAction>, currentUserEmail: string, currentUserAccountID?: number) {
    const accountIDsFromMessage = getMentionedAccountIDsFromAction(reportAction);
    const message = getReportActionMessage(reportAction)?.html ?? '';
    const emailsFromMessage = getMentionedEmailsFromMessage(message);
    return (
        accountIDsFromMessage.includes(currentUserAccountID ?? deprecatedCurrentUserAccountID ?? CONST.DEFAULT_NUMBER_ID) ||
        emailsFromMessage.includes(currentUserEmail) ||
        message.includes('<mention-here>')
    );
}

/**
 * Check if the current user is the requestor of the action
 */
function wasActionTakenByCurrentUser(reportAction: OnyxInputOrEntry<ReportAction>, currentUserAccountID?: number): boolean {
    return (currentUserAccountID ?? deprecatedCurrentUserAccountID) === reportAction?.actorAccountID;
}

/**
 * Check if the current user authored the action. For report previews, the author is the last actor on the child report.
 */
function isReportActionFromCurrentUser(reportAction: OnyxInputOrEntry<ReportAction>, currentUserAccountID: number): boolean {
    return currentUserAccountID === (isReportPreviewAction(reportAction) ? reportAction.childLastActorAccountID : reportAction?.actorAccountID);
}

/**
 * Get IOU action for a reportID and transactionID
 */
function getIOUActionForReportID(reportID: string | undefined, transactionID: string | undefined, shouldPreferLiveAction = false): OnyxEntry<ReportAction> {
    if (!reportID || !transactionID) {
        return undefined;
    }
    const reportActions = getAllReportActions(reportID);

    return getIOUActionForTransactionID(Object.values(reportActions ?? {}), transactionID, shouldPreferLiveAction);
}

/**
 * Get the IOU action for a transactionID from given reportActions.
 * With `shouldPreferLiveAction`, a live action wins over a deleted one claiming the same transaction, which happens after an undelete.
 */
function getIOUActionForTransactionID(reportActions: ReportAction[], transactionID: string, shouldPreferLiveAction = false): OnyxEntry<ReportAction> {
    const isMatch = (reportAction: ReportAction) => (isMoneyRequestAction(reportAction) ? getOriginalMessage(reportAction)?.IOUTransactionID : undefined) === transactionID;
    const firstMatch = reportActions.find(isMatch);
    if (!shouldPreferLiveAction) {
        return firstMatch;
    }
    // Deleting blanks the message, so a missing message doesn't mean the action is deleted
    const isLive = (reportAction: ReportAction) => reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && (!reportAction.message || !isDeletedAction(reportAction));
    return reportActions.find((reportAction) => isMatch(reportAction) && isLive(reportAction)) ?? firstMatch;
}

/**
 * Index the money request actions of a report by their IOUTransactionID, so callers that look up many transactions
 * don't scan every action once per transaction. Each entry is what getIOUActionForTransactionID returns for that
 * transaction: the first matching action, or with `shouldPreferLiveAction` the first live one, falling back to the first match.
 */
function getIOUActionsByTransactionID(
    reportActions: OnyxEntry<ReportActions> | ReportAction[],
    shouldPreferLiveAction = false,
): Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> {
    const actionsByTransactionID = new Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>();
    const reportActionsArray = Array.isArray(reportActions) ? reportActions : Object.values(reportActions ?? {});
    // Transactions whose stored action is live, so later live actions don't replace it
    const transactionIDsWithLiveAction = new Set<string>();
    for (const reportAction of reportActionsArray) {
        if (!isMoneyRequestAction(reportAction)) {
            continue;
        }
        const transactionID = getOriginalMessage(reportAction)?.IOUTransactionID;
        if (!transactionID) {
            continue;
        }
        if (!actionsByTransactionID.has(transactionID)) {
            actionsByTransactionID.set(transactionID, reportAction);
        }
        if (!shouldPreferLiveAction || transactionIDsWithLiveAction.has(transactionID)) {
            continue;
        }
        // Deleting blanks the message, so a missing message doesn't mean the action is deleted
        const isLive = reportAction.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE && (!reportAction.message || !isDeletedAction(reportAction));
        if (isLive) {
            actionsByTransactionID.set(transactionID, reportAction);
            transactionIDsWithLiveAction.add(transactionID);
        }
    }
    return actionsByTransactionID;
}

/**
 * Returns a lookup with the same result as getIOUActionForReportID, for callers that look up many transactions. Each report's
 * actions are indexed once, on first use, instead of scanned per transaction. The lookup reads the actions as they are when a
 * report is first indexed, so use it within one synchronous pass.
 */
function createIOUActionForReportIDLookup(
    shouldPreferLiveAction = false,
): (reportID: string | undefined, transactionID: string | undefined) => OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>> {
    const iouActionsByReportID = new Map<string, Map<string, ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.IOU>>>();
    return (reportID, transactionID) => {
        if (!reportID || !transactionID) {
            return undefined;
        }
        let iouActionsByTransactionID = iouActionsByReportID.get(reportID);
        if (!iouActionsByTransactionID) {
            iouActionsByTransactionID = getIOUActionsByTransactionID(getAllReportActions(reportID), shouldPreferLiveAction);
            iouActionsByReportID.set(reportID, iouActionsByTransactionID);
        }
        return iouActionsByTransactionID.get(transactionID);
    };
}

/** IOU action types that reference a transaction without being the action that created the expense. */
const nonExpenseCreationIOUTypes = new Set<ValueOf<typeof CONST.IOU.REPORT_ACTION_TYPE>>([
    CONST.IOU.REPORT_ACTION_TYPE.PAY,
    CONST.IOU.REPORT_ACTION_TYPE.APPROVE,
    CONST.IOU.REPORT_ACTION_TYPE.REJECT,
    CONST.IOU.REPORT_ACTION_TYPE.CANCEL,
    CONST.IOU.REPORT_ACTION_TYPE.DELETE,
]);

/**
 * The transaction an action created, or undefined when the action merely references one.
 *
 * Several IOU actions carry the same `IOUTransactionID`. Paying, approving or rejecting an expense all reference
 * the transaction they act on, and each has its own thread. Callers that want the expense itself (to open it, or
 * to page to it in the prev/next carousel) must not match those, or they land the user on, say, the
 * "marked as paid" system message thread instead of the expense.
 *
 * Actions with no `type` are kept: legacy IOU actions predate the field and are expense-creating.
 */
function getExpenseCreationTransactionID(reportAction: ReportAction): string | undefined {
    if (!isMoneyRequestAction(reportAction)) {
        return undefined;
    }
    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage?.IOUTransactionID) {
        return undefined;
    }
    return !originalMessage.type || !nonExpenseCreationIOUTypes.has(originalMessage.type) ? originalMessage.IOUTransactionID : undefined;
}

/**
 * Get the action that created an expense, for a transactionID, from the given reportActions.
 */
function getExpenseCreationIOUActionForTransactionID(reportActions: ReportAction[], transactionID: string): OnyxEntry<ReportAction> {
    return reportActions.find((reportAction) => getExpenseCreationTransactionID(reportAction) === transactionID);
}

/**
 * Get the pay action that sent money with Pay someone, for a transactionID. That money has no action that created it.
 */
function getSentMoneyReportActionForTransactionID(reportActions: ReportAction[], transactionID: string): OnyxEntry<ReportAction> {
    return reportActions.find(
        (reportAction) => isMoneyRequestAction(reportAction) && isSentMoneyReportAction(reportAction) && getOriginalMessage(reportAction)?.IOUTransactionID === transactionID,
    );
}

/**
 * Get the track expense actionable whisper of the corresponding track expense
 */
function getTrackExpenseActionableWhisper(transactionID: string | undefined, chatReportID: string | undefined, reportActionsParam: OnyxEntry<ReportActions>) {
    if (!transactionID || !chatReportID) {
        return undefined;
    }

    return Object.values(reportActionsParam ?? {}).find((action: ReportAction) => isActionableTrackExpense(action) && getOriginalMessage(action)?.transactionID === transactionID);
}

/**
 * Checks if a given report action corresponds to a add payment card action.
 * @param reportAction
 */
function isActionableAddPaymentCard(reportAction: OnyxEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_ADD_PAYMENT_CARD> {
    return reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_ADD_PAYMENT_CARD;
}
/**
 * Checks if a given report action corresponds to a actionable card fraud alert action.
 */
function isActionableCardFraudAlert(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT> {
    return reportAction?.actionName === CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT;
}

/**
 * Whether the action records a payment that ReimburseReport or MarkReimbursed made
 */
function isPaymentRecordedByReimbursedAction(
    reportAction: OnyxEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REIMBURSED | typeof CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REIMBURSED) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.MARKED_REIMBURSED);
}

/**
 * Checks if a report action is an actionable whisper that requires write permission to be visible.
 */
function isActionableWhisperRequiringWritePermission(reportAction: OnyxEntry<ReportAction>): boolean {
    if (!reportAction) {
        return false;
    }

    return (
        isActionableReportMentionWhisper(reportAction) ||
        isActionableJoinRequestPendingReportAction(reportAction) ||
        isActionableMentionWhisper(reportAction) ||
        isActionableCardFraudAlert(reportAction)
    );
}

function getExportIntegrationLastMessageText(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, integrationName?: string, report?: OnyxEntry<Report>): string {
    const fragments = getExportIntegrationActionFragments(translate, reportAction, integrationName, false, report);
    return fragments.reduce((acc, fragment) => `${acc} ${fragment.text}`, '');
}

function getExportIntegrationMessageHTML(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    integrationName?: string,
    shouldOmitTrailingPeriod = false,
    report?: OnyxEntry<Report>,
): string {
    const fragments = getExportIntegrationActionFragments(translate, reportAction, integrationName, shouldOmitTrailingPeriod, report);
    const htmlFragments = fragments.map(({text, url}) => (url ? `<a href="${Str.htmlEncode(url)}">${Str.htmlEncode(text)}</a>` : Str.htmlEncode(text)));
    return htmlFragments.join(' ');
}

function getExportIntegrationActionFragments(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    integrationName?: string,
    shouldOmitTrailingPeriod = false,
    report?: OnyxEntry<Report>,
): Array<{text: string; url: string}> {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.EXPORTED_TO_INTEGRATION)) {
        throw Error(`received wrong action type. actionName: ${reportAction?.actionName}`);
    }

    const isPending = reportAction?.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD;
    const originalMessage = getOriginalMessage(reportAction);
    const {label, markedManually, automaticAction, didReuseExistingRecords} = originalMessage ?? {};
    const displayLabel = integrationName ?? label ?? '';
    const reimbursableUrls = originalMessage?.reimbursableUrls ?? [];
    const nonReimbursableUrls = originalMessage?.nonReimbursableUrls ?? [];
    const travelBillingUrls = originalMessage?.travelInvoicingUrls ?? [];
    const reportID = reportAction?.reportID;
    const wasExportedAfterBase62 = (reportAction?.created ?? '') > '2022-11-14';
    const base62ReportID = getBase62ReportID(Number(reportID));

    const result: Array<{text: string; url: string}> = [];
    // A queued Mark as exported is pending too, but nothing is being exported, so it already reads as marked
    if (markedManually) {
        result.push({
            text: translate('report.actions.type.exportedToIntegration.manual', displayLabel),
            url: '',
        });
    } else if (isPending) {
        result.push({
            text: translate('report.actions.type.exportedToIntegration.pending', displayLabel),
            url: '',
        });
    } else if (automaticAction) {
        result.push({
            text: translate('report.actions.type.exportedToIntegration.automaticActionOne', displayLabel),
            url: '',
        });
        const url = label && hasKey(CONST.HELP_DOC_LINKS, label) ? CONST.HELP_DOC_LINKS[label] : undefined;
        result.push({
            text: translate('report.actions.type.exportedToIntegration.automaticActionTwo'),
            url: url || '',
        });
    } else {
        result.push({
            text: translate('report.actions.type.exportedToIntegration.automatic', displayLabel),
            url: '',
        });
    }

    // Bills export to a single accounting record, so link directly with "View bill".
    if (isBillReport(report)) {
        const billUrl = reimbursableUrls.at(0) ?? '';
        if (reimbursableUrls.length === 1 && billUrl.startsWith('https://')) {
            const lastFragment = result.at(-1);
            if (lastFragment && !lastFragment.text.endsWith('.')) {
                lastFragment.text = `${lastFragment.text}.`;
            }
            result.push({
                text: translate('report.actions.type.exportedToIntegration.viewBill'),
                url: billUrl,
            });
        }
        return result;
    }

    if (reimbursableUrls.length || nonReimbursableUrls.length || travelBillingUrls.length) {
        result.push({
            text: translate(
                didReuseExistingRecords ? 'report.actions.type.exportedToIntegration.automaticActionThreeExistingRecord' : 'report.actions.type.exportedToIntegration.automaticActionThree',
            ),
            url: '',
        });
    }

    const hasReimbursable = reimbursableUrls.length > 0;
    const hasNonReimbursable = nonReimbursableUrls.length > 0;
    const hasTravelBilling = travelBillingUrls.length > 0;
    const linkItemCount = (hasReimbursable ? 1 : 0) + (hasNonReimbursable ? 1 : 0) + (hasTravelBilling ? 1 : 0);

    if (reimbursableUrls.length === 1) {
        const reimbursableUrl = reimbursableUrls.at(0) ?? '';
        let suffix = '';
        if (linkItemCount === 1) {
            suffix = shouldOmitTrailingPeriod ? '' : '.';
        } else if (linkItemCount === 3) {
            suffix = ',';
        }
        result.push({
            text: translate('report.actions.type.exportedToIntegration.reimburseableLink') + suffix,
            url: reimbursableUrl.startsWith('https://') ? reimbursableUrl : '',
        });
    }
    if (hasReimbursable && (hasNonReimbursable || hasTravelBilling) && linkItemCount === 2) {
        result.push({
            text: translate('common.and'),
            url: '',
        });
    }
    if (nonReimbursableUrls.length) {
        const baseText = translate('report.actions.type.exportedToIntegration.nonReimbursableLink');
        const text = linkItemCount === 3 ? `${baseText},` : baseText;
        let url = '';

        if (nonReimbursableUrls.length === 1) {
            const nonReimbursableUrl = nonReimbursableUrls.at(0) ?? '';
            url = nonReimbursableUrl.startsWith('https://') ? nonReimbursableUrl : '';
        } else {
            switch (label) {
                case CONST.EXPORT_LABELS.INTACCT:
                case CONST.EXPORT_LABELS.SAGE_INTACCT:
                case CONST.EXPORT_LABELS.QBD:
                case CONST.EXPORT_LABELS.BUSINESS_CENTRAL:
                    // These integrations store IDs, not URLs.
                    url = '';
                    break;
                case CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.xero:
                    url = XERO_NON_REIMBURSABLE_EXPENSES_URL;
                    break;
                case CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite:
                    url = NETSUITE_NON_REIMBURSABLE_EXPENSES_URL_PREFIX;
                    url += wasExportedAfterBase62 ? base62ReportID : reportID;
                    break;
                case CONST.EXPORT_LABELS.CERTINIA:
                    // The first three characters in a Salesforce ID is the expense type
                    url = nonReimbursableUrls.at(0)?.substring(0, SALESFORCE_EXPENSES_URL_PREFIX.length + 3) ?? '';
                    break;
                case CONST.EXPORT_LABELS.RILLET:
                    url = nonReimbursableUrls.at(0)?.substring(0, nonReimbursableUrls.at(0)?.lastIndexOf('/')) ?? '';
                    break;
                case CONST.EXPORT_LABELS.DUALENTRY:
                    url = nonReimbursableUrls.at(0)?.substring(0, nonReimbursableUrls.at(0)?.lastIndexOf('/')) ?? '';
                    break;
                case CONST.EXPORT_LABELS.CAMPFIRE:
                case CONST.EXPORT_LABELS.DIGITS:
                case CONST.EXPORT_LABELS.ZOHO_BOOKS:
                case CONST.EXPORT_LABELS.ODOO:
                case CONST.EXPORT_LABELS.COUNT:
                    url = nonReimbursableUrls.at(0)?.substring(0, nonReimbursableUrls.at(0)?.lastIndexOf('/')) ?? '';
                    break;
                default:
                    url = QBO_EXPENSES_URL;
            }
        }

        result.push({text, url});
    }

    if (nonReimbursableUrls.length && travelBillingUrls.length) {
        result.push({
            text: translate('common.and'),
            url: '',
        });
    }
    if (travelBillingUrls.length) {
        const text = translate('report.actions.type.exportedToIntegration.travelCardLink');
        let url = '';

        if (travelBillingUrls.length === 1) {
            const travelBillingUrl = travelBillingUrls.at(0) ?? '';
            url = travelBillingUrl.startsWith('https://') ? travelBillingUrl : '';
        } else if (label === CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite) {
            url = NETSUITE_NON_REIMBURSABLE_EXPENSES_URL_PREFIX;
            url += wasExportedAfterBase62 ? base62ReportID : reportID;
        }

        result.push({text, url});
    }

    return result;
}

function getUpdateRoomDescriptionMessage(translate: LocalizedTranslate, reportAction: ReportAction): string {
    const originalMessage = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_DESCRIPTION) ? getOriginalMessage(reportAction) : undefined;
    if (originalMessage?.description) {
        return `${translate('roomChangeLog.updateRoomDescription')} ${originalMessage?.description}`;
    }
    return translate('roomChangeLog.clearRoomDescription');
}

function getRoomAvatarUpdatedMessage(translate: LocalizedTranslate, reportAction: ReportAction): string {
    const originalMessage = isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.UPDATE_ROOM_AVATAR) ? getOriginalMessage(reportAction) : undefined;
    if (originalMessage?.avatarURL) {
        return translate('roomChangeLog.changedRoomAvatar');
    }

    return translate('roomChangeLog.removedRoomAvatar');
}

function isPolicyChangeLogAddEmployeeMessage(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_EMPLOYEE);
}

function getPolicyChangeLogAddEmployeeMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxInputOrEntry<ReportAction>,
): string {
    if (!isPolicyChangeLogAddEmployeeMessage(reportAction)) {
        return '';
    }

    const originalMessage = getOriginalMessage(reportAction);
    const email = originalMessage?.email ?? '';
    const role = originalMessage?.role ?? '';
    const formattedEmail = formatPhoneNumber(email);
    return translate('report.actions.type.addEmployee', formattedEmail, role, originalMessage?.didJoinPolicy);
}

function isPolicyChangeLogChangeRoleMessage(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE);
}

type PolicyChangeLogApprovalLimitContext = {
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];

    /** Currency of the approval limit saved on the action. Older actions don't have it, so they use the server message */
    currency?: string;

    /** The member's approval limit after the change, saved on the action */
    limit?: number;

    /** The member's approval limit before the change, saved on the action */
    previousLimit?: number;
};

function buildPolicyChangeLogUpdateEmployeeSingleFieldMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    field: string | undefined,
    oldValue: unknown,
    newValue: unknown,
    rawEmail: string,
    approvalLimitContext: PolicyChangeLogApprovalLimitContext,
): string {
    if (!field) {
        return '';
    }

    const email = formatPhoneNumber(rawEmail ?? '');
    const stringOldValue = typeof oldValue === 'string' ? oldValue : '';
    const stringNewValue = typeof newValue === 'string' ? newValue : '';
    const customFieldType = Object.values(CONST.CUSTOM_FIELD_KEYS).find((value) => value === field);
    if (customFieldType) {
        const translationKey = field === CONST.CUSTOM_FIELD_KEYS.customField1 ? 'report.actions.type.updatedCustomField1' : 'report.actions.type.updatedCustomField2';
        return translate(translationKey, email, stringNewValue, stringOldValue);
    }

    if (field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.ROLE) {
        const newRole = translate('workspace.common.roleName', stringNewValue).toLowerCase();
        const oldRole = translate('workspace.common.roleName', stringOldValue).toLowerCase();
        return translate('report.actions.type.updateRole', email, oldRole, newRole);
    }

    const newApprover = stringNewValue ? formatPhoneNumber(stringNewValue) : '';
    const previousApprover = stringOldValue ? formatPhoneNumber(stringOldValue) : undefined;

    if (field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.SUBMITS_TO) {
        // An empty submitsTo (for example, a blank Submit To value in a member import) sends the member's reports to the default approver
        return buildSubmitsToMessage(translate, {members: email, approver: newApprover, previousApprover, isDefaultApprover: !newApprover});
    }

    if (field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.FORWARDS_TO) {
        return buildForwardsToMessage(translate, {approver: email, forwardsTo: newApprover, previousForwardsTo: previousApprover});
    }

    const {convertToDisplayString, currency, limit, previousLimit} = approvalLimitContext;

    if (field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT) {
        if (!currency || typeof limit !== 'number' || typeof previousLimit !== 'number') {
            return '';
        }
        return buildApprovalLimitMessage(translate, {member: email, limit, previousLimit, currency, convertToDisplayString});
    }

    if (field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO) {
        // A removal only shows the previous limit and a change only shows the new one, so only that limit needs to be saved on the action
        const hasLimitToShow = newApprover ? typeof limit === 'number' : typeof previousLimit === 'number';
        if (!currency || !hasLimitToShow) {
            return '';
        }
        return buildOverLimitForwardsToMessage(translate, {member: email, approver: newApprover, previousApprover, limit, previousLimit, currency, convertToDisplayString});
    }

    // We don't have dedicated copy for this field, so the caller falls back to the server-provided message instead of guessing
    return '';
}

function getPolicyChangeLogUpdateEmployee(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxInputOrEntry<ReportAction>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    if (!isPolicyChangeLogChangeRoleMessage(reportAction)) {
        return '';
    }

    const originalMessage = getOriginalMessage(reportAction);
    const email = originalMessage?.email ?? '';
    const fieldChanges = originalMessage?.fields;

    // Use the currency and limits saved on the action, so the message doesn't change when the workspace currency or member limit changes later
    const approvalLimitContext: PolicyChangeLogApprovalLimitContext = {
        convertToDisplayString,
        currency: originalMessage?.currency,
        limit: originalMessage?.limit,
        previousLimit: originalMessage?.previousLimit,
    };

    if (Array.isArray(fieldChanges) && fieldChanges.length > 0) {
        const hasOverLimitForwardsToChange = fieldChanges.some((fieldChange) => fieldChange?.field === CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.OVER_LIMIT_FORWARDS_TO);

        // The overLimitForwardsTo message already includes the limit, so the approvalLimit change is folded into it instead of being shown twice
        const fieldChangesToShow = hasOverLimitForwardsToChange
            ? fieldChanges.filter((fieldChange) => fieldChange?.field !== CONST.POLICY_CHANGE_LOG_EMPLOYEE_FIELDS.APPROVAL_LIMIT)
            : fieldChanges;
        const messages = fieldChangesToShow.map((fieldChange) => {
            if (!fieldChange || typeof fieldChange !== 'object') {
                return '';
            }
            return buildPolicyChangeLogUpdateEmployeeSingleFieldMessage(
                translate,
                formatPhoneNumber,
                fieldChange.field,
                fieldChange.oldValue,
                fieldChange.newValue,
                email,
                approvalLimitContext,
            );
        });

        if (messages.every(Boolean)) {
            return messages.join(', ');
        }

        // At least one field has no dedicated copy, so prefer the server message to avoid dropping or misreporting a change
        return getReportActionText(reportAction, undefined, accountIDToName) || messages.filter(Boolean).join(', ');
    }

    const message = buildPolicyChangeLogUpdateEmployeeSingleFieldMessage(
        translate,
        formatPhoneNumber,
        originalMessage?.field,
        originalMessage?.oldValue,
        originalMessage?.newValue,
        email,
        approvalLimitContext,
    );
    return message || getReportActionText(reportAction, undefined, accountIDToName);
}

function getPolicyChangeLogEmployeeLeftMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.LEAVE_POLICY>,
    actorDetails: OnyxEntry<PersonalDetails>,
    useName = false,
): string {
    const originalMessage = getOriginalMessage(reportAction);
    if (!!originalMessage && !originalMessage.email) {
        originalMessage.email = actorDetails?.login;
    }
    const nameOrEmail = useName && !!actorDetails?.firstName ? `${actorDetails?.firstName}:` : (originalMessage?.email ?? '');
    const formattedNameOrEmail = formatPhoneNumber(nameOrEmail);
    return translate('report.actions.type.leftWorkspace', formattedNameOrEmail);
}

function isPolicyChangeLogDeleteMemberMessage(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE> {
    return isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_EMPLOYEE);
}

/**
 * @param reportIDToName - names for the rooms the action's message mentions. A cleared description falls back to that message, which is converted to text here,
 * so the caller's own htmlToText can no longer name them.
 */
function getWorkspaceDescriptionUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>) {
    const {oldDescription, newDescription} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DESCRIPTION) ? getOriginalMessage(action) : undefined) ?? {};
    const message =
        typeof oldDescription === 'string' && newDescription
            ? translate('workspaceActions.updateWorkspaceDescription', newDescription, oldDescription)
            : getReportActionText(action, reportIDToName, accountIDToName);
    return message;
}

function getWorkspaceRulesDocumentUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, shouldLinkToOverview = false) {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_RULES_DOCUMENT) ? getOriginalMessage(action) : undefined;
    const overviewURL = shouldLinkToOverview && originalMessage?.policyID ? `${environmentURL}/${ROUTES.WORKSPACE_OVERVIEW.getRoute(originalMessage.policyID)}` : undefined;
    return translate('workspaceActions.updateRulesDocument', !!originalMessage?.isReplacement, overviewURL);
}

function getWorkspaceCurrencyUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>) {
    const {oldCurrency, newCurrency} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY) ? getOriginalMessage(action) : undefined) ?? {};
    const message =
        oldCurrency && newCurrency ? translate('workspaceActions.updatedWorkspaceCurrencyAction', oldCurrency, newCurrency) : getReportActionText(action, undefined, accountIDToName);
    return message;
}

type AutoReportingFrequencyKey = ValueOf<typeof CONST.POLICY.AUTO_REPORTING_FREQUENCIES>;
type AutoReportingFrequencyDisplayNames = Record<AutoReportingFrequencyKey, string>;

const getAutoReportingFrequencyDisplayNames = (translate: LocalizedTranslate): AutoReportingFrequencyDisplayNames => ({
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MONTHLY]: translate('workflowsPage.frequencies.monthly'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.IMMEDIATE]: translate('workflowsPage.frequencies.daily'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.WEEKLY]: translate('workflowsPage.frequencies.weekly'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.SEMI_MONTHLY]: translate('workflowsPage.frequencies.twiceAMonth'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.TRIP]: translate('workflowsPage.frequencies.byTrip'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL]: translate('workflowsPage.frequencies.manually'),
    [CONST.POLICY.AUTO_REPORTING_FREQUENCIES.INSTANT]: translate('workflowsPage.frequencies.instant'),
});

function getWorkspaceFrequencyUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldFrequency, newFrequency} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REPORTING_FREQUENCY) ? getOriginalMessage(action) : undefined) ?? {};

    if (!oldFrequency || !newFrequency) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const frequencyDisplayNames = getAutoReportingFrequencyDisplayNames(translate);
    const oldFrequencyTranslation = frequencyDisplayNames[oldFrequency]?.toLowerCase();
    const newFrequencyTranslation = frequencyDisplayNames[newFrequency]?.toLowerCase();

    if (!oldFrequencyTranslation || !newFrequencyTranslation) {
        return getReportActionText(action, undefined, accountIDToName);
    }
    return translate('workspaceActions.updatedWorkspaceFrequencyAction', oldFrequencyTranslation, newFrequencyTranslation);
}

/**
 * Builds the message for a category visibility change, e.g. "set Bob Sterling to only see the "Meals" and "Fuel" categories".
 * Lists that are too long to read inline show a count, and when shouldShowFullList is true (the action is shown at the top of its thread),
 * those lists are also listed in full below the message.
 * Pass personalDetails from a subscription so member names update when their details load or change.
 */
function getCategoryVisibilityUpdateMessage(
    translate: LocalizedTranslate,
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY>,
    shouldShowFullList: boolean,
    personalDetails?: OnyxEntry<PersonalDetailsList>,
): string | undefined {
    const {categoryNames, accountIDs, hadRestriction, reason} = getOriginalMessage(action) ?? {};
    if (!Array.isArray(categoryNames) || !Array.isArray(accountIDs)) {
        return undefined;
    }

    const normalizedCategoryNames = categoryNames.map(normalizeCategoryAuditName);
    if (!normalizedCategoryNames.every((name) => name !== undefined)) {
        return undefined;
    }

    const maxListedItems = CONST.POLICY.CATEGORY_VISIBILITY.MAX_LISTED_ITEMS;
    const getQuotedCategoryNames = () => normalizedCategoryNames.map((name) => translate('workspaceActions.quotedCategoryName', getDecodedCategoryName(name)));
    const getMemberNames = () => {
        const hiddenTranslation = translate('common.hidden');
        return accountIDs.map((accountID) => getDisplayNameForParticipant({accountID, personalDetailsData: personalDetails, formatPhoneNumber: legacyFormatPhoneNumber, hiddenTranslation}));
    };

    let members: string;
    if (accountIDs.length === 0) {
        members = translate('workspaceActions.everyone');
    } else if (accountIDs.length >= maxListedItems) {
        members = translate('workspaceActions.memberCount', {count: accountIDs.length});
    } else {
        members = formatList(getMemberNames());
    }

    let message: string;
    if (categoryNames.length === 0) {
        message = translate('workspaceActions.clearedCategoryVisibility', members);
    } else {
        let categories: string;
        if (categoryNames.length >= maxListedItems) {
            categories = translate('workspaceActions.categoryCount', {count: categoryNames.length});
        } else if (categoryNames.length === 1) {
            categories = translate('workspaceActions.oneCategory', getQuotedCategoryNames().at(0) ?? '');
        } else {
            categories = translate('workspaceActions.someCategories', formatList(getQuotedCategoryNames()));
        }
        message = hadRestriction ? translate('workspaceActions.changedCategoryVisibility', members, categories) : translate('workspaceActions.setCategoryVisibility', members, categories);
    }

    if (reason === CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DELETED) {
        message = `${message}${translate('workspaceActions.categoryVisibilityReasonDeleted')}`;
    } else if (reason === CONST.POLICY.CATEGORY_VISIBILITY.REASON.CATEGORIES_DISABLED) {
        message = `${message}${translate('workspaceActions.categoryVisibilityReasonDisabled')}`;
    }

    if (!shouldShowFullList) {
        return message;
    }

    // The top of the thread repeats the message, then lists in full whatever it only counted
    const lines = [message];
    if (categoryNames.length >= maxListedItems) {
        lines.push(translate('workspaceActions.categoryVisibilityCategoriesList', formatList(getQuotedCategoryNames())));
    }
    if (accountIDs.length >= maxListedItems) {
        lines.push(translate('workspaceActions.categoryVisibilityMembersList', formatList(getMemberNames())));
    }
    return lines.join('\n');
}

function getWorkspaceCategoryUpdateMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    policy?: OnyxEntry<Policy>,
    shouldShowFullList = false,
    personalDetails?: OnyxEntry<PersonalDetailsList>,
    accountIDToName?: Record<string, string>,
): string {
    const categoryOriginalMessage =
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME)
            ? getOriginalMessage(action)
            : undefined;
    const {categoryName, oldValue, newName, oldName, updatedField, newValue, currency} = categoryOriginalMessage ?? {};

    const normalizedCategoryName = normalizeCategoryAuditName(categoryName);
    const decodedOptionName = normalizedCategoryName ? getDecodedCategoryName(normalizedCategoryName) : '';

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CATEGORY && normalizedCategoryName) {
        return translate('workspaceActions.addCategory', decodedOptionName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CATEGORY && normalizedCategoryName) {
        return translate('workspaceActions.deleteCategory', decodedOptionName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY && normalizedCategoryName) {
        if (updatedField === 'commentHint') {
            // Description hints are stored as HTML, so they have to be converted back to plain text to read correctly in a message
            const newHint = typeof newValue === 'string' && newValue ? Parser.htmlToText(newValue, {accountIDToName}) : undefined;
            const oldHint = typeof oldValue === 'string' && oldValue ? Parser.htmlToText(oldValue, {accountIDToName}) : undefined;
            return translate('workspaceActions.updatedDescriptionHint', decodedOptionName, newHint, oldHint);
        }

        if (updatedField === 'enabled') {
            return translate('workspaceActions.updateCategory', decodedOptionName, !!oldValue);
        }

        if (updatedField === 'areCommentsRequired' && typeof oldValue === 'boolean') {
            return translate('workspaceActions.updateAreCommentsRequired', decodedOptionName, oldValue);
        }

        // oldValue is an empty string the first time attendees are required on a category, so key off newValue
        if (updatedField === 'areAttendeesRequired' && typeof newValue === 'boolean') {
            return translate('workspaceActions.updateAreAttendeesRequired', decodedOptionName, newValue);
        }

        if (updatedField === 'Payroll Code' && typeof oldValue === 'string' && typeof newValue === 'string') {
            return translate('workspaceActions.updateCategoryPayrollCode', decodedOptionName, newValue, oldValue);
        }

        if (updatedField === 'GL Code' && typeof oldValue === 'string' && typeof newValue === 'string') {
            return translate('workspaceActions.updateCategoryGLCode', decodedOptionName, newValue, oldValue);
        }

        if (updatedField === 'maxExpenseAmount' && (typeof oldValue === 'string' || typeof oldValue === 'number')) {
            return translate(
                'workspaceActions.updateCategoryMaxExpenseAmount',
                decodedOptionName,
                Number(newValue ?? 0) ? convertAmountToDisplayString(Number(newValue), currency) : undefined,
                Number(oldValue) ? convertAmountToDisplayString(Number(oldValue), currency) : undefined,
            );
        }

        if (
            updatedField === 'expenseLimitType' &&
            (newValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE || newValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY) &&
            (oldValue === '' || oldValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.EXPENSE || oldValue === CONST.POLICY.EXPENSE_LIMIT_TYPES.DAILY)
        ) {
            return translate(
                'workspaceActions.updateCategoryExpenseLimitType',
                decodedOptionName,
                translate(`workspace.rules.categoryRules.expenseLimitTypes.${newValue}`),
                oldValue ? translate(`workspace.rules.categoryRules.expenseLimitTypes.${oldValue}`) : undefined,
            );
        }

        if (updatedField === 'maxAmountNoReceipt' && typeof oldValue !== 'boolean' && typeof newValue !== 'boolean') {
            const maxExpenseAmountToDisplay = policy?.maxExpenseAmountNoReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE ? 0 : policy?.maxExpenseAmountNoReceipt;

            const formatAmount = () => convertToShortDisplayString(maxExpenseAmountToDisplay, policy?.outputCurrency ?? CONST.CURRENCY.USD);
            const getTranslation = (field: 'oldValue' | 'newValue') => {
                const value = categoryOriginalMessage?.[field];
                if (value === CONST.DISABLED_MAX_EXPENSE_VALUE) {
                    return translate('workspace.rules.categoryRules.requireReceiptsOverList.never');
                }
                if (value === 0 || value === undefined) {
                    return translate('workspace.rules.categoryRules.requireReceiptsOverList.always');
                }
                return translate('workspace.rules.categoryRules.requireReceiptsOverList.default', formatAmount());
            };
            return translate('workspaceActions.updateCategoryMaxAmountNoReceipt', decodedOptionName, getTranslation('newValue'), getTranslation('oldValue'));
        }

        if (updatedField === 'maxAmountNoItemizedReceipt' && typeof oldValue !== 'boolean' && typeof newValue !== 'boolean') {
            const maxExpenseAmountToDisplay = policy?.maxExpenseAmountNoItemizedReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE ? 0 : policy?.maxExpenseAmountNoItemizedReceipt;

            const formatAmount = () => convertToShortDisplayString(maxExpenseAmountToDisplay, policy?.outputCurrency ?? CONST.CURRENCY.USD);
            const getTranslation = (field: 'oldValue' | 'newValue') => {
                const value = categoryOriginalMessage?.[field];
                if (value === CONST.DISABLED_MAX_EXPENSE_VALUE) {
                    return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.never');
                }
                if (value === 0) {
                    return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.always');
                }
                return translate('workspace.rules.categoryRules.requireItemizedReceiptsOverList.default', formatAmount());
            };
            return translate('workspaceActions.updateCategoryMaxAmountNoItemizedReceipt', decodedOptionName, getTranslation('oldValue'), getTranslation('newValue'));
        }
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_NAME) {
        const normalizedOldName = normalizeCategoryAuditName(oldName);
        const normalizedNewName = normalizeCategoryAuditName(newName);
        if (normalizedOldName && normalizedNewName) {
            return translate('workspaceActions.setCategoryName', getDecodedCategoryName(normalizedOldName), getDecodedCategoryName(normalizedNewName));
        }
    }

    if (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_CATEGORY_VISIBILITY)) {
        const categoryVisibilityMessage = getCategoryVisibilityUpdateMessage(translate, action, shouldShowFullList, personalDetails);
        if (categoryVisibilityMessage) {
            return categoryVisibilityMessage;
        }
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCategoriesUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {count} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORIES) ? getOriginalMessage(action) : undefined) ?? {};
    const parsedCount = typeof count === 'number' ? count : Number(count);

    if (!Number.isNaN(parsedCount)) {
        return translate('workspaceActions.updateCategories', parsedCount);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceTaxUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const taxOriginalMessage =
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX)
            ? getOriginalMessage(action)
            : undefined;
    const {taxName, oldValue, newValue, updatedField} = taxOriginalMessage ?? {};
    const normalizeTaxValue = (value: unknown): string | number | boolean | undefined =>
        typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? value : undefined;

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAX && taxName) {
        return translate('workspaceActions.addTax', taxName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAX && taxName) {
        return translate('workspaceActions.deleteTax', taxName);
    }

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAX && taxName) {
        return translate('workspaceActions.updateTax', normalizeTaxValue(oldValue), taxName, updatedField, normalizeTaxValue(newValue));
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getCustomTaxNameUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldName = '', newName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_TAX_NAME) ? getOriginalMessage(action) : undefined) ?? {};

    if (newName) {
        return translate('workspaceActions.updateCustomTaxName', oldName, newName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getCurrencyDefaultTaxUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldName = '', newName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CURRENCY_DEFAULT_TAX) ? getOriginalMessage(action) : undefined) ?? {};

    if (newName) {
        return translate('workspaceActions.updateCurrencyDefaultTax', oldName, newName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getForeignCurrencyDefaultTaxUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldName = '', newName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX) ? getOriginalMessage(action) : undefined) ?? {};

    if (newName) {
        return translate('workspaceActions.updateForeignCurrencyDefaultTax', oldName, newName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceTagUpdateMessage(translate: LocalizedTranslate, action: ReportAction | undefined, accountIDToName?: Record<string, string>): string {
    const tagOriginalMessage =
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAG) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_MULTIPLE_TAGS) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_ENABLED) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_NAME) ||
        isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG)
            ? getOriginalMessage(action)
            : undefined;
    const {tagListName, tagName, enabled, newName, newValue, oldName, oldValue, updatedField, count} = tagOriginalMessage ?? {};

    if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_TAG && tagListName && tagName) {
        return translate('workspaceActions.addTag', tagListName, tagName);
    }

    if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_TAG && tagListName && tagName) {
        return translate('workspaceActions.deleteTag', tagListName, tagName);
    }

    if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_MULTIPLE_TAGS && count && tagListName) {
        const formattedCount = typeof count === 'number' ? count.toString() : count;
        return translate('workspaceActions.deleteMultipleTags', formattedCount, tagListName);
    }

    if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_ENABLED && tagListName && tagName) {
        return translate('workspaceActions.updateTagEnabled', tagListName, tagName, enabled);
    }

    if (action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_NAME && tagListName && newName && oldName) {
        return translate('workspaceActions.updateTagName', tagListName, newName, oldName);
    }

    if (
        action?.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG &&
        tagListName &&
        (typeof oldValue === 'string' || typeof oldValue === 'undefined') &&
        typeof newValue === 'string' &&
        tagName &&
        updatedField
    ) {
        return translate('workspaceActions.updateTag', tagListName, newValue, tagName, updatedField, oldValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getTagListNameUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldName, newName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_NAME) ? getOriginalMessage(action) : undefined) ?? {};
    if (newName && oldName) {
        return translate('workspaceActions.updateTagListName', oldName, newName);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getTagListUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {tagListName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST) ? getOriginalMessage(action) : undefined) ?? {};
    if (tagListName) {
        return translate('workspaceActions.updateTagList', tagListName);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getTagListUpdatedRequiredMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {tagListsName, isRequired} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TAG_LIST_REQUIRED) ? getOriginalMessage(action) : undefined) ?? {};
    if (tagListsName) {
        return translate('workspaceActions.updateTagListRequired', tagListsName, !!isRequired);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCustomUnitUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldValue, newValue, customUnitName, updatedField} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT) ? getOriginalMessage(action) : undefined) ?? {};

    if (customUnitName === 'Distance' && updatedField === 'taxEnabled' && typeof newValue === 'boolean') {
        return translate('workspaceActions.updateCustomUnitTaxEnabled', newValue);
    }

    if (customUnitName && typeof oldValue === 'string' && typeof newValue === 'string' && updatedField === 'defaultCategory') {
        return translate('workspaceActions.updateCustomUnitDefaultCategory', customUnitName, newValue, oldValue);
    }

    if (customUnitName && typeof oldValue === 'string' && typeof newValue === 'string' && updatedField) {
        return translate('workspaceActions.updateCustomUnit', customUnitName, newValue, oldValue, updatedField);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCustomUnitRateImportedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {customUnitName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.IMPORT_CUSTOM_UNIT_RATES) ? getOriginalMessage(action) : undefined) ?? {};

    if (customUnitName) {
        return translate('workspaceActions.importCustomUnitRates', customUnitName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCustomUnitRateAddedMessage(
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const {customUnitName, rateName, rate, currency, unit, startDate, endDate, taxClaimablePercentage, taxRateName} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CUSTOM_UNIT_RATE) ? getOriginalMessage(action) : undefined) ?? {};

    if (rateName && rate !== undefined && currency && unit) {
        const unitLabel = unit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES ? translate('common.mile') : translate('common.kilometer');
        const formattedRate = `${convertAmountToDisplayString(rate, currency)}/${unitLabel}`;
        const formattedStartDate = startDate ? DateUtils.formatToReadableString(startDate, dateFnsLocale) : undefined;
        const formattedEndDate = endDate ? DateUtils.formatToReadableString(endDate, dateFnsLocale) : undefined;
        const taxReclaimableSuffix =
            taxClaimablePercentage !== undefined && taxRateName
                ? translate('workspaceActions.addCustomUnitRateTaxReclaimableSuffix', `${convertAmountToDisplayString(rate * taxClaimablePercentage, currency)}/${unitLabel}`, taxRateName)
                : '';

        let addedRateMessage = translate('workspaceActions.addCustomUnitRateWithAmount', rateName, formattedRate);
        if (formattedStartDate && formattedEndDate) {
            addedRateMessage = translate('workspaceActions.addCustomUnitRateWithAmountAndDates', rateName, formattedRate, formattedStartDate, formattedEndDate);
        } else if (formattedStartDate) {
            addedRateMessage = translate('workspaceActions.addCustomUnitRateWithAmountAndStartDate', rateName, formattedRate, formattedStartDate);
        } else if (formattedEndDate) {
            addedRateMessage = translate('workspaceActions.addCustomUnitRateWithAmountAndEndDate', rateName, formattedRate, formattedEndDate);
        }
        return `${addedRateMessage}${taxReclaimableSuffix}`;
    }

    if (customUnitName && rateName) {
        return translate('workspaceActions.addCustomUnitRate', customUnitName, rateName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getCustomUnitRateDateRangeForMessage(translate: LocalizedTranslate, dateFnsLocale: DateFnsLocale | undefined, startDate?: string, endDate?: string): string {
    if (startDate && endDate) {
        return translate(
            'workspaceActions.customUnitRateDateRangeStartToEnd',
            DateUtils.formatToReadableString(startDate, dateFnsLocale),
            DateUtils.formatToReadableString(endDate, dateFnsLocale),
        );
    }
    if (startDate) {
        return translate('workspaceActions.customUnitRateDateRangeFrom', DateUtils.formatToReadableString(startDate, dateFnsLocale));
    }
    if (endDate) {
        return translate('workspaceActions.customUnitRateDateRangeUntilEnd', DateUtils.formatToReadableString(endDate, dateFnsLocale));
    }
    return translate('workspaceActions.customUnitRateDateRangeAllDates');
}

function getWorkspaceCustomUnitRateUpdatedMessage(
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const {
        customUnitName,
        customUnitRateName,
        updatedField,
        oldValue,
        newValue,
        oldRate,
        newRate,
        currency,
        newTaxPercentage,
        oldTaxPercentage,
        newTaxRateName,
        oldTaxRateName,
        newStartDate,
        newEndDate,
        oldStartDate,
        oldEndDate,
    } = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_RATE) ? getOriginalMessage(action) : undefined) ?? {};

    const {RATE_CHANGELOG_UPDATED_FIELD} = CONST.CUSTOM_UNITS;

    if (customUnitName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.NAME && typeof oldValue === 'string' && typeof newValue === 'string') {
        return translate('workspaceActions.updatedCustomUnitRateName', customUnitName, oldValue, newValue);
    }

    if (customUnitName && customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.RATE && typeof oldRate === 'number' && typeof newRate === 'number' && currency) {
        return translate(
            'workspaceActions.updatedCustomUnitRate',
            customUnitName,
            customUnitRateName,
            updatedField,
            convertAmountToDisplayString(newRate, currency),
            convertAmountToDisplayString(oldRate, currency),
        );
    }

    if (customUnitName && customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.RATE && typeof oldValue === 'string' && typeof newValue === 'string') {
        return translate('workspaceActions.updatedCustomUnitRate', customUnitName, customUnitRateName, updatedField, newValue, oldValue);
    }

    if (customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.TAX_RATE_EXTERNAL_ID && typeof newValue === 'string' && newTaxPercentage) {
        // The name is empty when the tax rate isn't in the workspace's tax rates (e.g. it was deleted) and missing from older logs, so show the tax code then
        const oldTaxRate = oldTaxPercentage && typeof oldValue === 'string' && oldValue ? formatTaxRateName(oldTaxRateName || oldValue, oldTaxPercentage) : undefined;
        return translate('workspaceActions.updatedCustomUnitTaxRateExternalID', customUnitRateName, formatTaxRateName(newTaxRateName || newValue, newTaxPercentage), oldTaxRate);
    }

    if (customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.TAX_CLAIMABLE_PERCENTAGE && typeof newValue === 'number' && customUnitRateName) {
        // The value is stored as a fraction of the rate, and the backend rounds the percentage to two decimal places, so match it here
        return translate(
            'workspaceActions.updatedCustomUnitTaxClaimablePercentage',
            customUnitRateName,
            parseFloat((newValue * 100).toFixed(2)),
            typeof oldValue === 'number' ? parseFloat((oldValue * 100).toFixed(2)) : undefined,
        );
    }

    if (customUnitName && customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.ENABLED && typeof oldValue === 'boolean' && typeof newValue === 'boolean') {
        return translate('workspaceActions.updatedCustomUnitRateEnabled', customUnitName, customUnitRateName, newValue);
    }

    if (customUnitRateName && updatedField === RATE_CHANGELOG_UPDATED_FIELD.DATE_RANGE) {
        const oldDateRange = getCustomUnitRateDateRangeForMessage(translate, dateFnsLocale, oldStartDate, oldEndDate);
        let newDateRange = getCustomUnitRateDateRangeForMessage(translate, dateFnsLocale, newStartDate, newEndDate);
        if (newStartDate && newEndDate) {
            newDateRange = translate('workspaceActions.customUnitRateDateRangeFrom', newDateRange);
        }
        return translate('workspaceActions.updatedCustomUnitRateDateRange', customUnitRateName, newDateRange, oldDateRange);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

/**
 * Builds the Concierge system message explaining that the distance rates of a report's expenses were re-selected automatically.
 */
function getConciergeAutoSelectDistanceRateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const policyName = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.CONCIERGE_AUTO_SELECT_DISTANCE_RATE) ? getOriginalMessage(action)?.policyName : undefined;

    if (!policyName) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    return translate('iou.conciergeAutoSelectedDistanceRates', {policyName});
}

function getWorkspaceCustomUnitRateDeletedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {customUnitName, rateName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_RATE) ? getOriginalMessage(action) : undefined) ?? {};
    if (customUnitName && rateName) {
        return translate('workspaceActions.deleteCustomUnitRate', customUnitName, rateName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCustomUnitSubRateUpdatedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {customUnitName, customUnitRateName, oldValue, newValue, updatedField, customUnitSubRateName} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CUSTOM_UNIT_SUB_RATE) ? getOriginalMessage(action) : undefined) ?? {};
    if (customUnitName && customUnitRateName && customUnitSubRateName && updatedField && typeof oldValue === 'string' && typeof newValue === 'string') {
        return translate('workspaceActions.updateCustomUnitSubRate', customUnitName, customUnitRateName, customUnitSubRateName, oldValue, newValue, updatedField);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceCustomUnitSubRateDeletedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {customUnitName, customUnitRateName, removedSubRateName} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CUSTOM_UNIT_SUB_RATE) ? getOriginalMessage(action) : undefined) ?? {};
    if (customUnitName && customUnitRateName && removedSubRateName) {
        return translate('workspaceActions.removedCustomUnitSubRate', customUnitName, customUnitRateName, removedSubRateName);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceReportFieldAddMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {fieldName, fieldType, defaultValue} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_REPORT_FIELD) ? getOriginalMessage(action) : undefined) ?? {};
    const reportFieldType = REPORT_FIELD_TYPE_VALUES.find((type) => type === fieldType);

    if (fieldName && reportFieldType) {
        return translate('workspaceActions.addedReportField', translate(getReportFieldTypeTranslationKey(reportFieldType)).toLowerCase(), fieldName, defaultValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceReportFieldUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {updateType, fieldName, defaultValue, optionName, allEnabled, optionEnabled, toggledOptionsCount} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REPORT_FIELD) ? getOriginalMessage(action) : undefined) ?? {};

    if (updateType === 'updatedDefaultValue' && fieldName && defaultValue) {
        return translate('workspaceActions.updateReportFieldDefaultValue', defaultValue, fieldName);
    }

    if (updateType === 'addedOption' && fieldName && optionName) {
        return translate('workspaceActions.addedReportFieldOption', fieldName, optionName);
    }

    if (updateType === 'changedOptionDisabled' && fieldName && optionName) {
        return translate('workspaceActions.updateReportFieldOptionDisabled', fieldName, optionName, !!optionEnabled);
    }

    if (updateType === 'updatedAllDisabled' && fieldName && optionName) {
        return translate('workspaceActions.updateReportFieldAllOptionsDisabled', fieldName, optionName, !!allEnabled, toggledOptionsCount);
    }

    if (updateType === 'removedOption' && fieldName && optionName) {
        return translate('workspaceActions.removedReportFieldOption', fieldName, optionName);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceReportFieldDeleteMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {fieldType, fieldName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_REPORT_FIELD) ? getOriginalMessage(action) : undefined) ?? {};
    const reportFieldType = REPORT_FIELD_TYPE_VALUES.find((type) => type === fieldType);

    if (reportFieldType && fieldName) {
        return translate('workspaceActions.deleteReportField', {
            fieldType: translate(getReportFieldTypeTranslationKey(reportFieldType)).toLowerCase(),
            fieldName,
        });
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceUpdateFieldMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {newValue, oldValue, updatedField} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FIELD) ? getOriginalMessage(action) : undefined) ?? {};

    const newValueTranslationKey =
        typeof newValue === 'string' && hasKey(CONST.POLICY.APPROVAL_MODE_TRANSLATION_KEYS, newValue) ? CONST.POLICY.APPROVAL_MODE_TRANSLATION_KEYS[newValue] : undefined;
    const oldValueTranslationKey =
        typeof oldValue === 'string' && hasKey(CONST.POLICY.APPROVAL_MODE_TRANSLATION_KEYS, oldValue) ? CONST.POLICY.APPROVAL_MODE_TRANSLATION_KEYS[oldValue] : undefined;

    if (updatedField && updatedField === CONST.POLICY.COLLECTION_KEYS.APPROVAL_MODE && oldValueTranslationKey && newValueTranslationKey) {
        return translate('workspaceActions.updateApprovalMode', translate(`workspaceApprovalModes.${newValueTranslationKey}`), translate(`workspaceApprovalModes.${oldValueTranslationKey}`));
    }

    if (updatedField && updatedField === CONST.POLICY.EXPENSE_REPORT_RULES.PREVENT_SELF_APPROVAL && typeof oldValue === 'string' && typeof newValue === 'string') {
        return translate('workspaceActions.preventSelfApproval', oldValue, newValue);
    }

    if (updatedField && updatedField === CONST.POLICY.EXPENSE_REPORT_RULES.PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS && typeof oldValue === 'string' && typeof newValue === 'string') {
        return translate('workspaceActions.preventPayoutNonReimbursableReports', oldValue, newValue);
    }

    if (
        updatedField &&
        updatedField === CONST.POLICY.EXPENSE_REPORT_RULES.MAX_EXPENSE_AGE &&
        ((typeof oldValue === 'string' && typeof newValue === 'string') || (typeof oldValue === 'number' && typeof newValue === 'number'))
    ) {
        const isDisabled = (value: string | number): boolean => {
            return value === String(CONST.POLICY.DISABLED_MAX_EXPENSE_AGE) || value === CONST.POLICY.DISABLED_MAX_EXPENSE_AGE || value === 'false';
        };
        const oldIsDisabled = isDisabled(oldValue);
        const newIsDisabled = isDisabled(newValue);
        const oldFormatted = oldIsDisabled ? '' : String(oldValue);
        const newFormatted = newIsDisabled ? '' : String(newValue);

        if (oldIsDisabled && !newIsDisabled) {
            return translate('workspaceActions.setMaxExpenseAge', newFormatted);
        }

        if (!oldIsDisabled && newIsDisabled) {
            return translate('workspaceActions.removedMaxExpenseAge', oldFormatted);
        }
        return translate('workspaceActions.changedMaxExpenseAge', oldFormatted, newFormatted);
    }
    if (
        updatedField &&
        (updatedField === CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET || updatedField === CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET_SECOND_SEMI_MONTHLY) &&
        (typeof oldValue === 'string' || typeof oldValue === 'number' || oldValue === undefined || oldValue === null) &&
        (typeof newValue === 'string' || typeof newValue === 'number')
    ) {
        const getAutoReportingOffsetToDisplay = (autoReportingOffset: string | number) =>
            getAutoReportingOffsetDisplayName(parseAutoReportingOffset(autoReportingOffset), translate, (day) => toLocaleOrdinal(IntlStore.getCurrentLocale(), day));
        const translationKey =
            updatedField === CONST.POLICY.COLLECTION_KEYS.AUTOREPORTING_OFFSET_SECOND_SEMI_MONTHLY
                ? 'workspaceActions.updateSecondSemiMonthlyOffset'
                : 'workspaceActions.updateMonthlyOffset';
        return translate(translationKey, getAutoReportingOffsetToDisplay(oldValue ?? ''), getAutoReportingOffsetToDisplay(newValue));
    }
    if (updatedField && updatedField === CONST.POLICY.COLLECTION_KEYS.TIME_ZONE && (typeof oldValue === 'string' || typeof oldValue === 'undefined') && typeof newValue === 'string') {
        return translate('workspaceActions.updateWorkspaceTimezone', oldValue ?? '', newValue);
    }
    return getReportActionText(action, undefined, accountIDToName);
}

type CompanyAddressOriginalMessage = {
    newAddress: {addressStreet?: string; addressStreet2?: string; city?: string; state?: string; zipCode?: string; country?: string};
    oldAddress?: {addressStreet?: string; addressStreet2?: string; city?: string; state?: string; zipCode?: string; country?: string} | null;
};

/**
 * Format address as "street1, street2 (if exists), city, state zipCode"
 */
function formatAddressToString(address: CompanyAddressOriginalMessage['newAddress'] | null | undefined): string {
    if (!address) {
        return '';
    }

    const {streetLineOne: street1, streetLineTwo: street2} = getWorkspaceAddressStreetLines(address.addressStreet, address.addressStreet2);
    const parts: string[] = [];

    if (street1) {
        parts.push(street1);
    }
    if (street2) {
        parts.push(street2);
    }
    if (address.city) {
        parts.push(address.city);
    }

    let stateZip = '';
    if (address.state) {
        stateZip = address.state;
        if (address.zipCode) {
            stateZip += ` ${address.zipCode}`;
        }
    } else if (address.zipCode) {
        stateZip = address.zipCode;
    }

    if (stateZip) {
        parts.push(stateZip);
    }

    return parts.join(', ');
}

function getCompanyAddressUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ADDRESS) ? getOriginalMessage(action) : undefined;

    if (!originalMessage) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const newAddressStr = formatAddressToString(originalMessage.newAddress);
    const oldAddressStr = formatAddressToString(originalMessage.oldAddress);

    return translate('workspaceActions.changedCompanyAddress', {
        newAddress: newAddressStr,
        previousAddress: oldAddressStr || undefined,
    });
}

function getWorkspaceFeatureEnabledMessage(translate: LocalizedTranslate, action: ReportAction): string {
    const {enabled, featureName} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FEATURE_ENABLED) ? getOriginalMessage(action) : undefined) ?? {};

    return translate('workspaceActions.updatedFeatureEnabled', {
        enabled: !!enabled,
        featureName: featureName ?? '',
    });
}

function getWorkspaceAttendeeTrackingUpdateMessage(translate: LocalizedTranslate, action: ReportAction): string {
    const {enabled} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_IS_ATTENDEE_TRACKING_ENABLED) ? getOriginalMessage(action) : undefined) ?? {};

    return translate('workspaceActions.updatedAttendeeTracking', {enabled: !!enabled});
}

function getAutoCategorizeNewExpensesMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const {enabled} = getOriginalMessage(action) ?? {};
    return translate('workspaceActions.updatedAutoCategorizeNewExpenses', {enabled: !!enabled});
}

function getRequiresCategoryMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_CATEGORY)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const {enabled} = getOriginalMessage(action) ?? {};
    return translate('workspaceActions.updatedRequiresCategory', {enabled: !!enabled});
}

function getRequiresTagMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRES_TAG)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const {enabled} = getOriginalMessage(action) ?? {};
    return translate('workspaceActions.updatedRequiresTag', {enabled: !!enabled});
}

function getRequireCompanyCardsEnabledMessage(translate: LocalizedTranslate, action: ReportAction): string {
    const {enabled} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REQUIRE_COMPANY_CARDS_ENABLED) ? getOriginalMessage(action) : undefined) ?? {};

    return translate('workspaceActions.updatedRequireCompanyCards', {enabled: !!enabled});
}

function getCurrencyConversionFeeMessage(translate: LocalizedTranslate, action: ReportAction): string {
    const preference = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE) ? getOriginalMessage(action)?.preference : undefined;

    // The employee pays until a company opts in, so an action without a preference means the employee pays.
    const preferenceLabel = translate(
        preference === CONST.POLICY.GLOBAL_REIMBURSEMENT_FX_PREFERENCE.COMPANY ? 'workflowsCurrencyConversionFeesPage.companyPays' : 'workflowsCurrencyConversionFeesPage.employeePays',
    );

    return translate('workspaceActions.updatedCurrencyConversionFee', {preferenceLabel});
}

function getAutoPayApprovedReportsEnabledMessage(translate: LocalizedTranslate, action: ReportAction): string {
    const {enabled} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED) ? getOriginalMessage(action) : undefined) ?? {};

    return translate('workspaceActions.updatedAutoPayApprovedReports', {enabled: !!enabled});
}

function formatTax(taxName?: string, taxPercentage?: string): string {
    if (!taxName) {
        return '';
    }
    return formatTaxRateName(taxName, taxPercentage);
}

function getCategoryTaxRateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {categoryName, oldTaxName, oldTaxPercentage, newTaxName, newTaxPercentage} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CATEGORY_TAX_RATE) ? getOriginalMessage(action) : undefined) ?? {};

    const normalizedCategoryName = normalizeCategoryAuditName(categoryName);
    if (!normalizedCategoryName || !newTaxName || !oldTaxName) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const oldTax = formatTax(oldTaxName, oldTaxPercentage);
    const newTax = formatTax(newTaxName, newTaxPercentage);

    return translate('workspaceActions.updatedCategoryTaxRate', {
        categoryName: getDecodedCategoryName(normalizedCategoryName),
        oldTax,
        newTax,
    });
}

function getAutoReimbursementMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    const {oldLimit, newLimit, currency} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_REIMBURSEMENT) ? getOriginalMessage(action) : undefined) ?? {};

    if ((oldLimit === undefined || oldLimit === null || oldLimit === 0) && typeof newLimit === 'number' && newLimit !== 0) {
        const newLimitFormatted = convertToDisplayString(newLimit, currency);
        return translate('workspaceActions.setAutoPayApprovedReportsLimit', {newLimit: newLimitFormatted});
    }

    if (newLimit === 0) {
        return translate('workspaceActions.removedAutoPayApprovedReportsLimit');
    }

    if (typeof oldLimit === 'number' && typeof newLimit === 'number') {
        const oldLimitFormatted = convertToDisplayString(oldLimit, currency);
        const newLimitFormatted = convertToDisplayString(newLimit, currency);
        return translate('workspaceActions.updatedAutoPayApprovedReportsLimit', {oldLimit: oldLimitFormatted, newLimit: newLimitFormatted});
    }
    return getReportActionText(action, undefined, accountIDToName);
}

function getMccGroupCategoryMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {mccGroupName, oldCategory, newCategory} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MCC_GROUP_CATEGORY) ? getOriginalMessage(action) : undefined) ?? {};

    if (!mccGroupName || !oldCategory || !newCategory) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    return translate('workspaceActions.updatedMccGroupCategory', {mccGroupName, oldCategory, newCategory});
}

function formatMemberListWithAnd(formatPhoneNumber: LocaleContextProps['formatPhoneNumber'], members: Array<{email: string; name: string}>): string {
    const emails = members.map((m) => formatPhoneNumber(m.email));

    if (emails.length === 1) {
        return emails.at(0) ?? '';
    }
    if (emails.length === 2) {
        return `${emails.at(0)} and ${emails.at(1)}`;
    }

    const allButLast = emails.slice(0, -1);
    const last = emails.at(-1);
    return `${allButLast.join(', ')}, and ${last}`;
}

function getDefaultApproverUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_APPROVER) ? getOriginalMessage(action) : undefined;

    if (!originalMessage) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const newApprover = formatPhoneNumber(originalMessage.approver?.email ?? '');
    const previousApprover = originalMessage.previousApprover ? formatPhoneNumber(originalMessage.previousApprover.email) : undefined;
    return translate('workspaceActions.changedDefaultApprover', {newApprover, previousApprover});
}

type SubmitsToMessageParams = {
    members: string;

    /** Formatted email of the new approver, empty when the reports go to the default approver without a known email */
    approver: string;
    previousApprover?: string;
    isDefaultApprover: boolean;
    wasDefaultApprover?: boolean;
};

function buildSubmitsToMessage(translate: LocalizedTranslate, {isDefaultApprover, ...params}: SubmitsToMessageParams): string {
    if (isDefaultApprover) {
        return translate('workspaceActions.changedSubmitsToDefault', params);
    }
    return translate('workspaceActions.changedSubmitsToApprover', params);
}

type ForwardsToMessageParams = {
    approver: string;

    /** Formatted email of the new forwardsTo approver, empty when it was removed */
    forwardsTo: string;
    previousForwardsTo?: string;
};

function buildForwardsToMessage(translate: LocalizedTranslate, {approver, forwardsTo, previousForwardsTo}: ForwardsToMessageParams): string {
    if (!forwardsTo) {
        return translate('workspaceActions.removedForwardsTo', {approver, previousForwardsTo});
    }
    return translate('workspaceActions.changedForwardsTo', {approver, forwardsTo, previousForwardsTo});
}

type ApprovalLimitMessageParams = {
    member: string;
    limit: number;
    previousLimit: number;
    currency: string;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

function buildApprovalLimitMessage(translate: LocalizedTranslate, {member, limit, previousLimit, currency, convertToDisplayString}: ApprovalLimitMessageParams): string {
    return translate('workspaceActions.changedApprovalLimit', {
        member,
        limit: convertToDisplayString(limit, currency),
        previousLimit: convertToDisplayString(previousLimit, currency),
    });
}

type OverLimitForwardsToMessageParams = {
    member: string;

    /** Formatted email of the new over-limit approver, empty when it was removed */
    approver: string;
    previousApprover?: string;
    limit?: number;
    previousLimit?: number;
    currency: string;
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'];
};

function buildOverLimitForwardsToMessage(
    translate: LocalizedTranslate,
    {member, approver, previousApprover, limit, previousLimit, currency, convertToDisplayString}: OverLimitForwardsToMessageParams,
): string {
    const formattedPreviousLimit = convertToDisplayString(previousLimit ?? 0, currency);

    if (!approver) {
        return translate('workspaceActions.removedOverLimitForwardsTo', {member, previousApprover, previousLimit: formattedPreviousLimit});
    }

    // Only mention the previous limit when it changed together with the approver
    const didLimitChange = !!previousApprover && typeof limit === 'number' && typeof previousLimit === 'number' && limit !== previousLimit;
    return translate('workspaceActions.changedOverLimitForwardsTo', {
        member,
        approver,
        limit: convertToDisplayString(limit ?? 0, currency),
        previousApprover,
        previousLimit: didLimitChange ? formattedPreviousLimit : undefined,
    });
}

function getSubmitsToUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_SUBMITS_TO) ? getOriginalMessage(action) : undefined;

    if (!originalMessage) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    return buildSubmitsToMessage(translate, {
        members: formatMemberListWithAnd(formatPhoneNumber, originalMessage.members ?? []),
        approver: originalMessage.approver ? formatPhoneNumber(originalMessage.approver.email) : '',
        previousApprover: originalMessage.previousApprover ? formatPhoneNumber(originalMessage.previousApprover.email) : undefined,
        isDefaultApprover: originalMessage.isDefaultApprover ?? false,
        wasDefaultApprover: originalMessage.wasDefaultApprover ?? false,
    });
}

function getForwardsToUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_FORWARDS_TO) ? getOriginalMessage(action) : undefined;

    if (!originalMessage) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    return buildForwardsToMessage(translate, {
        approver: formatMemberListWithAnd(formatPhoneNumber, originalMessage.approvers ?? []),
        forwardsTo: originalMessage.forwardsTo ? formatPhoneNumber(originalMessage.forwardsTo.email) : '',
        previousForwardsTo: originalMessage.previousForwardsTo ? formatPhoneNumber(originalMessage.previousForwardsTo.email) : undefined,
    });
}

function getOverLimitForwardsToUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OVER_LIMIT_FORWARDS_TO)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const originalMessage = getOriginalMessage(action) ?? {};
    return buildOverLimitForwardsToMessage(translate, {
        member: formatPhoneNumber(originalMessage.member?.email ?? ''),
        approver: originalMessage.overLimitForwardsTo ? formatPhoneNumber(originalMessage.overLimitForwardsTo.email) : '',
        previousApprover: originalMessage.previousOverLimitForwardsTo ? formatPhoneNumber(originalMessage.previousOverLimitForwardsTo.email) : undefined,
        limit: originalMessage.limit,
        previousLimit: originalMessage.previousLimit,
        currency: originalMessage.currency ?? CONST.CURRENCY.USD,
        convertToDisplayString,
    });
}

function getApprovalLimitUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVAL_LIMIT)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const originalMessage = getOriginalMessage(action) ?? {};

    if (typeof originalMessage.limit !== 'number' || typeof originalMessage.previousLimit !== 'number') {
        return getReportActionText(action, undefined, accountIDToName);
    }

    return buildApprovalLimitMessage(translate, {
        member: formatPhoneNumber(originalMessage.member?.email ?? ''),
        limit: originalMessage.limit,
        previousLimit: originalMessage.previousLimit,
        currency: originalMessage.currency ?? CONST.CURRENCY.USD,
        convertToDisplayString,
    });
}

function getInvoiceCompanyNameUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {newValue, oldValue} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_NAME) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof newValue === 'string') {
        return translate('workspaceActions.changedInvoiceCompanyName', {newValue, oldValue: typeof oldValue === 'string' ? oldValue : undefined});
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getInvoiceCompanyWebsiteUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {newValue, oldValue} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_INVOICE_COMPANY_WEBSITE) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof newValue === 'string') {
        return translate('workspaceActions.changedInvoiceCompanyWebsite', {newValue, oldValue: typeof oldValue === 'string' ? oldValue : undefined});
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getReimburserUpdateMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    action: ReportAction,
    accountIDToName?: Record<string, string>,
): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSER) ? getOriginalMessage(action) : undefined;

    if (originalMessage?.reimburser?.email && originalMessage?.previousReimburser?.email) {
        const newReimburser = formatPhoneNumber(originalMessage.reimburser.email);
        const previousReimburser = formatPhoneNumber(originalMessage.previousReimburser.email);

        return translate('workspaceActions.changedReimburser', newReimburser, previousReimburser);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getWorkspaceReimbursementUpdateMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {enabled} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED) ? getOriginalMessage(action) : undefined) ?? {};

    if (action.actionName === CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_ENABLED && typeof enabled === 'boolean') {
        return translate('workspaceActions.updateReimbursementEnabled', enabled);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

type UpdateACHAccountOriginalMessage = {
    bankAccountName?: string;
    maskedBankAccountNumber?: string;
    oldBankAccountName?: string;
    oldMaskedBankAccountNumber?: string;
};

function getUpdateACHAccountMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {bankAccountName, maskedBankAccountNumber, oldBankAccountName, oldMaskedBankAccountNumber} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_ACH_ACCOUNT) ? getOriginalMessage(action) : undefined) ?? {};

    if (!!maskedBankAccountNumber && !oldMaskedBankAccountNumber) {
        return translate('workspaceActions.setDefaultBankAccount', {bankAccountName: bankAccountName ?? '', maskedBankAccountNumber});
    }
    if (!maskedBankAccountNumber && oldMaskedBankAccountNumber) {
        return translate('workspaceActions.removedDefaultBankAccount', {bankAccountName: oldBankAccountName ?? '', maskedBankAccountNumber: oldMaskedBankAccountNumber});
    }

    if (!!maskedBankAccountNumber && !!oldMaskedBankAccountNumber) {
        return translate('workspaceActions.changedDefaultBankAccount', {
            bankAccountName: bankAccountName ?? '',
            maskedBankAccountNumber,
            oldBankAccountName: oldBankAccountName ?? '',
            oldMaskedBankAccountNumber,
        });
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogMaxExpenseAmountNoReceiptMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    const {oldMaxExpenseAmountNoReceipt, newMaxExpenseAmountNoReceipt, currency} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldMaxExpenseAmountNoReceipt === 'number' && typeof newMaxExpenseAmountNoReceipt === 'number') {
        const oldIsDisabled = oldMaxExpenseAmountNoReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const newIsDisabled = newMaxExpenseAmountNoReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const oldValue = oldIsDisabled ? '' : convertToDisplayString(oldMaxExpenseAmountNoReceipt, currency);
        const newValue = newIsDisabled ? '' : convertToDisplayString(newMaxExpenseAmountNoReceipt, currency);

        if (oldIsDisabled && !newIsDisabled) {
            return translate('workspaceActions.setReceiptRequiredAmount', newValue);
        }

        if (!oldIsDisabled && newIsDisabled) {
            return translate('workspaceActions.removedReceiptRequiredAmount', oldValue);
        }

        return translate('workspaceActions.changedReceiptRequiredAmount', oldValue, newValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    const {oldMaxExpenseAmountNoItemizedReceipt, newMaxExpenseAmountNoItemizedReceipt, currency} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldMaxExpenseAmountNoItemizedReceipt === 'number' && typeof newMaxExpenseAmountNoItemizedReceipt === 'number') {
        const isOldLimitDisabled = oldMaxExpenseAmountNoItemizedReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const isNewLimitDisabled = newMaxExpenseAmountNoItemizedReceipt === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const oldValue = isOldLimitDisabled ? '' : convertToDisplayString(oldMaxExpenseAmountNoItemizedReceipt, currency);
        const newValue = isNewLimitDisabled ? '' : convertToDisplayString(newMaxExpenseAmountNoItemizedReceipt, currency);

        if (isOldLimitDisabled && !isNewLimitDisabled) {
            return translate('workspaceActions.setItemizedReceiptRequiredAmount', newValue);
        }

        if (!isOldLimitDisabled && isNewLimitDisabled) {
            return translate('workspaceActions.removedItemizedReceiptRequiredAmount', oldValue);
        }

        return translate('workspaceActions.changedItemizedReceiptRequiredAmount', oldValue, newValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogMaxExpenseAmountMessage(
    translate: LocalizedTranslate,
    action: ReportAction,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
): string {
    const {oldMaxExpenseAmount, newMaxExpenseAmount, currency} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AMOUNT) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldMaxExpenseAmount === 'number' && typeof newMaxExpenseAmount === 'number') {
        const oldIsDisabled = oldMaxExpenseAmount === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const newIsDisabled = newMaxExpenseAmount === CONST.DISABLED_MAX_EXPENSE_VALUE;
        const oldValue = oldIsDisabled ? '' : convertToDisplayString(oldMaxExpenseAmount, currency);
        const newValue = newIsDisabled ? '' : convertToDisplayString(newMaxExpenseAmount, currency);

        if (oldIsDisabled && !newIsDisabled) {
            return translate('workspaceActions.setMaxExpenseAmount', newValue);
        }

        if (!oldIsDisabled && newIsDisabled) {
            return translate('workspaceActions.removedMaxExpenseAmount', oldValue);
        }

        return translate('workspaceActions.changedMaxExpenseAmount', oldValue, newValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogMaxExpenseAgeMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldMaxExpenseAge, newMaxExpenseAge} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MAX_EXPENSE_AGE) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldMaxExpenseAge === 'number' && typeof newMaxExpenseAge === 'number') {
        const oldIsDisabled = oldMaxExpenseAge === CONST.POLICY.DISABLED_MAX_EXPENSE_AGE;
        const newIsDisabled = newMaxExpenseAge === CONST.POLICY.DISABLED_MAX_EXPENSE_AGE;
        const oldValue = oldIsDisabled ? '' : String(oldMaxExpenseAge);
        const newValue = newIsDisabled ? '' : String(newMaxExpenseAge);

        if (oldIsDisabled && !newIsDisabled) {
            return translate('workspaceActions.setMaxExpenseAge', newValue);
        }

        if (!oldIsDisabled && newIsDisabled) {
            return translate('workspaceActions.removedMaxExpenseAge', oldValue);
        }

        return translate('workspaceActions.changedMaxExpenseAge', oldValue, newValue);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogDefaultBillableMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldDefaultBillable, newDefaultBillable} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_BILLABLE) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldDefaultBillable === 'string' && typeof newDefaultBillable === 'string') {
        return translate('workspaceActions.updateDefaultBillable', oldDefaultBillable, newDefaultBillable);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogDefaultReimbursableMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldDefaultReimbursable, newDefaultReimbursable} =
        (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_REIMBURSABLE) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldDefaultReimbursable === 'string' && typeof newDefaultReimbursable === 'string') {
        return translate('workspaceActions.updateDefaultReimbursable', oldDefaultReimbursable, newDefaultReimbursable);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogDefaultTitleMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {oldDefaultTitle, newDefaultTitle} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof oldDefaultTitle === 'string' && typeof newDefaultTitle === 'string') {
        return translate('workspaceActions.changedCustomReportNameFormula', oldDefaultTitle, newDefaultTitle);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogDefaultTitleEnforcedMessage(translate: LocalizedTranslate, action: ReportAction, accountIDToName?: Record<string, string>): string {
    const {value} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE_ENFORCED) ? getOriginalMessage(action) : undefined) ?? {};

    if (typeof value === 'boolean') {
        return translate('workspaceActions.updateDefaultTitleEnforced', value);
    }

    return getReportActionText(action, undefined, accountIDToName);
}

function getPolicyChangeLogDeleteMemberMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxInputOrEntry<ReportAction>,
): string {
    if (!isPolicyChangeLogDeleteMemberMessage(reportAction)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const email = formatPhoneNumber(originalMessage?.email ?? '');
    const role = translate('workspace.common.roleName', originalMessage?.role ?? '').toLowerCase();
    return translate('report.actions.type.removeMember', email, role);
}

function getAddedConnectionMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_INTEGRATION)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const connectionName = originalMessage?.connectionName;
    return connectionName ? translate('report.actions.type.addedConnection', connectionName) : '';
}

function getRemovedConnectionMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_INTEGRATION)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const connectionName = originalMessage?.connectionName;
    return connectionName ? translate('report.actions.type.removedConnection', connectionName) : '';
}

function getAddedCardFeedMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_CARD_FEED)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const feedName = originalMessage?.feedName;
    if (!feedName) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    if (originalMessage?.feedType === CONST.COMPANY_CARD.LINK_FEED_TYPE.EXPENSIFY_CARD) {
        return translate('workspaceActions.addedExpensifyCardFeed', feedName);
    }
    return translate('workspaceActions.addedCardFeed', feedName);
}

function getRemovedCardFeedMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_CARD_FEED)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const feedName = originalMessage?.feedName;
    return feedName ? translate('workspaceActions.removedCardFeed', feedName) : getReportActionText(reportAction, undefined, accountIDToName);
}

function getRenamedCardFeedMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.RENAME_CARD_FEED)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const oldName = originalMessage?.oldName;
    const newName = originalMessage?.newName;
    return oldName && newName ? translate('workspaceActions.renamedCardFeed', newName, oldName) : getReportActionText(reportAction, undefined, accountIDToName);
}

function getAssignedCompanyCardMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ASSIGN_COMPANY_CARD)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const cardLastFour = originalMessage?.cardLastFour;
    const email = originalMessage?.email;
    const feedName = originalMessage?.feedName ?? '';
    return cardLastFour && email ? translate('workspaceActions.assignedCompanyCard', email, feedName, cardLastFour) : getReportActionText(reportAction, undefined, accountIDToName);
}

function getUnassignedCompanyCardMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UNASSIGN_COMPANY_CARD)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const cardLastFour = originalMessage?.cardLastFour;
    const email = originalMessage?.email;
    const feedName = originalMessage?.feedName ?? '';
    return cardLastFour && email ? translate('workspaceActions.unassignedCompanyCard', email, feedName, cardLastFour) : getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedCardFeedLiabilityMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_LIABILITY)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const feedName = originalMessage?.feedName;
    const liabilityType = originalMessage?.liabilityType;
    const enabled = liabilityType === CONST.TRANSACTION.LIABILITY_TYPE.ALLOW;
    return feedName ? translate('workspaceActions.updatedCardFeedLiability', feedName, enabled) : getReportActionText(reportAction, undefined, accountIDToName);
}

function formatStatementPeriodEndDay(translate: LocalizedTranslate, value?: string): string | undefined {
    if (!value) {
        return undefined;
    }
    if (value === CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH) {
        return translate(`workspace.companyCards.statementCloseDate.${CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_DAY_OF_MONTH}`);
    }
    if (value === CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH) {
        return translate(`workspace.companyCards.statementCloseDate.${CONST.COMPANY_CARDS.STATEMENT_CLOSE_DATE.LAST_BUSINESS_DAY_OF_MONTH}`);
    }
    return value;
}

function getUpdatedCardFeedStatementPeriodMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_STATEMENT_PERIOD)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const feedName = originalMessage?.feedName;
    const newValue = formatStatementPeriodEndDay(translate, originalMessage?.statementPeriodEndDay);
    const previousValue = formatStatementPeriodEndDay(translate, originalMessage?.previousStatementPeriodEndDay) ?? '';

    if (feedName && newValue && previousValue) {
        return translate('workspaceActions.updatedCardFeedStatementPeriod', feedName, newValue, previousValue);
    }
    return getReportActionText(reportAction, undefined, accountIDToName);
}

function formatFeedReimbursable(translate: LocalizedTranslate, value?: string): string | undefined {
    if (!value) {
        return undefined;
    }
    const effectiveValue = getEffectiveFeedReimbursable(value);
    return effectiveValue ? translate(`workspace.companyCards.reimbursable.${effectiveValue}`) : undefined;
}

function getUpdatedCardFeedReimbursableMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_CARD_FEED_REIMBURSABLE)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const feedName = originalMessage?.feedName;
    const newValue = formatFeedReimbursable(translate, originalMessage?.forceReimbursable);
    const rawPreviousValue = originalMessage?.previousForceReimbursable;
    const previousValue = formatFeedReimbursable(translate, rawPreviousValue);

    // Keep server text when the available data cannot produce accurate localized labels.
    // A missing previous setting does not prevent localizing the new setting.
    if (feedName && newValue && (!rawPreviousValue || previousValue)) {
        return translate('workspaceActions.updatedCardFeedReimbursable', feedName, newValue, previousValue);
    }
    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getRenamedAction(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.RENAMED>>, isExpenseReport: boolean, actorName?: string) {
    const originalMessage = getOriginalMessage(reportAction);
    return translate('newRoomPage.renamedRoomAction', originalMessage?.oldName ?? '', originalMessage?.newName ?? '', isExpenseReport, actorName);
}

function getAddedApprovalRuleMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {name, approverAccountID, approverEmail, field, approverName} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_APPROVER_RULE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (name && approverAccountID && approverEmail && field && approverName) {
        return translate('workspaceActions.addApprovalRule', approverEmail, approverName, field, name);
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getDeletedApprovalRuleMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {name, approverAccountID, approverEmail, field, approverName} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_APPROVER_RULE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (name && approverAccountID && approverEmail && field && approverName) {
        return translate('workspaceActions.deleteApprovalRule', approverEmail, approverName, field, name);
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getActionableCardFraudAlertResolutionMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>) {
    const {maskedCardNumber, resolution} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT) ? getOriginalMessage(reportAction) : undefined) ?? {};
    if (resolution === CONST.CARD_FRAUD_ALERT_RESOLUTION.RECOGNIZED) {
        return translate('cardPage.cardFraudAlert.clearedMessage', {cardLastFour: maskedCardNumber?.slice(-4) ?? ''});
    }
    return translate('cardPage.cardFraudAlert.deactivatedMessage', {cardLastFour: maskedCardNumber?.slice(-4) ?? ''});
}

function getUpdatedApprovalRuleMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {field, oldApproverEmail, oldApproverName, newApproverEmail, newApproverName, name} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_APPROVER_RULE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (field && oldApproverEmail && newApproverEmail && name) {
        return translate('workspaceActions.updateApprovalRule', field, name, newApproverEmail, newApproverName, oldApproverEmail, oldApproverName);
    }
    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getRemovedFromApprovalChainMessage(translate: LocalizedTranslate, submittersNames: string[]) {
    return translate('workspaceActions.removedFromApprovalWorkflow', {submittersNames, count: submittersNames.length});
}

function getActionableCardFraudAlertMessage(
    translate: LocalizedTranslate,
    dateFnsLocale: DateFnsLocale | undefined,
    reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_ALERT>>,
    getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'],
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
) {
    const fraudMessage = getOriginalMessage(reportAction);
    const cardLastFour = fraudMessage?.maskedCardNumber?.slice(-4) ?? '';
    const merchant = fraudMessage?.triggerMerchant ?? '';
    const formattedAmount = convertToDisplayString(fraudMessage?.triggerAmount ?? 0, fraudMessage?.currency ?? CONST.CURRENCY.USD);
    const resolution = fraudMessage?.resolution;
    // `PPp` is date-fns' medium localized date and time, so each language keeps its own date order and clock. A
    // hand-written `MMM. d - h:mma` forced the US order and a 12-hour clock on every language.
    const formattedDate = reportAction?.created ? format(getLocalDateFromDatetime(reportAction?.created), CONST.DATE.LOCAL_DATE_TIME_FORMAT, {locale: dateFnsLocale}) : '';

    if (resolution === CONST.CARD_FRAUD_ALERT_RESOLUTION.RECOGNIZED) {
        return translate('cardPage.cardFraudAlert.clearedMessage', {cardLastFour});
    }

    if (resolution === CONST.CARD_FRAUD_ALERT_RESOLUTION.FRAUD) {
        return translate('cardPage.cardFraudAlert.deactivatedMessage', {cardLastFour});
    }
    return translate('cardPage.cardFraudAlert.alertMessage', {
        cardLastFour,
        amount: formattedAmount,
        merchant,
        date: formattedDate,
    });
}

function getDemotedFromWorkspaceMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DEMOTED_FROM_WORKSPACE>>) {
    const originalMessage = getOriginalMessage(reportAction);
    const policyName = originalMessage?.policyName ?? translate('workspace.common.workspace');
    const oldRole = translate('workspace.common.roleName', originalMessage?.oldRole).toLowerCase();
    const newRole = translate('workspace.common.roleName', originalMessage?.newRole).toLowerCase();
    return translate('workspaceActions.demotedFromWorkspace', policyName, oldRole, newRole);
}

/**
 * Joins the names of the reports a merge deleted into the comma-separated list the MERGED_REPORTS message shows.
 * The server stores each report's raw name, which is empty for an unnamed report, so that report shows as "New Report" like it does elsewhere.
 */
function getMergedReportNames(sourceReports: OriginalMessageMergedReports['sourceReports']) {
    return sourceReports.map((sourceReport) => sourceReport.reportName || CONST.REPORT.DEFAULT_EXPENSE_REPORT_NAME).join(', ');
}

/**
 * Builds the MERGED_REPORTS message. The merged report names are plain text because the merge deletes those reports.
 */
function getMergedReportsMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.MERGED_REPORTS>>) {
    const sourceReports = getOriginalMessage(reportAction)?.sourceReports ?? [];
    return translate('iou.mergedReports', {count: sourceReports.length, reportNames: getMergedReportNames(sourceReports)});
}

function getUpdatedAuditRateMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {oldAuditRate, newAuditRate} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUDIT_RATE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (typeof oldAuditRate !== 'number' || typeof newAuditRate !== 'number') {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    return translate('workspaceActions.updatedAuditRate', oldAuditRate, newAuditRate);
}

function getUpdatedManualApprovalThresholdMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
) {
    const {
        oldLimit,
        newLimit,
        currency = CONST.CURRENCY.USD,
    } = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MANUAL_APPROVAL_THRESHOLD) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (typeof oldLimit !== 'number' || typeof newLimit !== 'number') {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    return translate('workspaceActions.updatedManualApprovalThreshold', convertToDisplayString(oldLimit, currency), convertToDisplayString(newLimit, currency));
}

function getAddedBudgetMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, policy: OnyxEntry<Policy>, accountIDToName?: Record<string, string>) {
    const {newValue, categoryName, tagName, entityType} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_BUDGET) ? getOriginalMessage(reportAction) : undefined) ?? {};
    const entityName = entityType === 'tag' ? tagName : categoryName;
    const value = typeof newValue === 'object' ? newValue : undefined;

    if (newValue && value?.frequency && entityName && (entityType === 'category' || entityType === 'tag')) {
        const sharedAmount = convertAmountToDisplayString(value.shared, policy?.outputCurrency ?? CONST.CURRENCY.USD);
        const individualAmount = convertAmountToDisplayString(value.individual, policy?.outputCurrency ?? CONST.CURRENCY.USD);
        const frequency = translate(`workspace.common.budgetFrequency.${value.frequency}`);
        return translate(
            'workspaceActions.addBudget',
            frequency,
            entityName,
            translate(`workspace.common.budgetTypeForNotificationMessage.${entityType}`),
            typeof value.shared === 'number' ? sharedAmount : undefined,
            typeof value.individual === 'number' ? individualAmount : undefined,
            value.notificationThreshold,
        );
    }
    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedBudgetMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, policy: OnyxEntry<Policy>, accountIDToName?: Record<string, string>) {
    const {newValue, oldValue, categoryName, tagName, entityType} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_BUDGET) ? getOriginalMessage(reportAction) : undefined) ?? {};
    const entityName = entityType === 'tag' ? tagName : categoryName;
    const updated = typeof newValue === 'object' ? newValue : undefined;
    const previous = typeof oldValue === 'object' ? oldValue : undefined;

    if (!updated || !previous || !entityName || (entityType !== 'category' && entityType !== 'tag')) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;

    const oldFrequency = translate(`workspace.common.budgetFrequency.${previous.frequency}`);
    const newFrequency = translate(`workspace.common.budgetFrequency.${updated.frequency}`);
    const oldIndividual = convertAmountToDisplayString(previous.individual ?? 0, currency);
    const newIndividual = convertAmountToDisplayString(updated.individual ?? 0, currency);
    const oldShared = convertAmountToDisplayString(previous.shared ?? 0, currency);
    const newShared = convertAmountToDisplayString(updated.shared ?? 0, currency);
    const oldNotificationThreshold = previous.notificationThreshold ?? 100;
    const newNotificationThreshold = updated.notificationThreshold;

    return translate(
        'workspaceActions.updateBudget',
        translate(`workspace.common.budgetTypeForNotificationMessage.${entityType}`),
        entityName,
        oldFrequency,
        newFrequency,
        oldIndividual,
        newIndividual,
        oldShared,
        newShared,
        oldNotificationThreshold,
        newNotificationThreshold,
    );
}

function getDeletedBudgetMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, policy: OnyxEntry<Policy>, accountIDToName?: Record<string, string>) {
    const {oldValue, categoryName, entityType, tagName} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_BUDGET) ? getOriginalMessage(reportAction) : undefined) ?? {};
    const entityName = entityType === 'tag' ? tagName : categoryName;
    const previous = typeof oldValue === 'object' ? oldValue : undefined;

    if (!previous || !entityName || (entityType !== 'category' && entityType !== 'tag')) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const currency = policy?.outputCurrency ?? CONST.CURRENCY.USD;
    const frequency = previous.frequency ? translate(`workspace.common.budgetFrequency.${previous.frequency}`) : undefined;
    const individual = typeof previous.individual === 'number' ? convertAmountToDisplayString(previous.individual, currency) : undefined;
    const shared = typeof previous.shared === 'number' ? convertAmountToDisplayString(previous.shared, currency) : undefined;
    const notificationThreshold = previous.notificationThreshold;

    return translate(
        'workspaceActions.deleteBudget',
        translate(`workspace.common.budgetTypeForNotificationMessage.${entityType}`),
        entityName,
        frequency,
        individual,
        shared,
        notificationThreshold,
    );
}

function getUpdatedTimeEnabledMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {enabled} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_ENABLED) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (typeof enabled === 'boolean') {
        return translate('workspaceActions.updatedTimeEnabled', enabled);
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedTimeRateMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    accountIDToName?: Record<string, string>,
) {
    const {newRate, oldRate, currency} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_TIME_RATE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    const newRateText = newRate !== undefined ? convertToDisplayString(convertToBackendAmount(newRate), currency) : undefined;
    const oldRateText = oldRate !== undefined ? convertToDisplayString(convertToBackendAmount(oldRate), currency) : undefined;

    if (newRate !== undefined && oldRate !== undefined) {
        return translate('workspaceActions.updatedTimeRate', newRateText, oldRateText);
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedCommuterExclusionsMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_COMMUTER_EXCLUSIONS)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {newValue, unit, oldValue, oldUnit, updatedField} = getOriginalMessage(reportAction) ?? {};

    if (updatedField === CONST.POLICY.COMMUTER_EXCLUSION_TYPE.METHOD) {
        let previousMethod: string;
        if (oldValue === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
            previousMethod = translate('workspaceActions.commuterExclusions.previousMethod.homeAndOffice');
        } else if (oldValue === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE) {
            previousMethod = translate('workspaceActions.commuterExclusions.previousMethod.fixedDistance');
        } else {
            previousMethod = translate('workspaceActions.commuterExclusions.previousMethod.disabled');
        }

        if (newValue === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.FIXED_DISTANCE) {
            return translate('workspaceActions.commuterExclusions.changedToFixedDistance', {previousMethod});
        }

        if (newValue === CONST.POLICY.COMMUTER_EXCLUSION_METHOD.HOME_AND_OFFICE) {
            return translate('workspaceActions.commuterExclusions.changedToHomeAndOffice', {previousMethod});
        }
    }

    if (updatedField === CONST.POLICY.COMMUTER_EXCLUSION_TYPE.FIXED_DISTANCE) {
        const distanceUnit = unit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS ? CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS : CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
        const formattedDistance = getFormattedDistanceInUnits(Number(newValue ?? 0), distanceUnit, translate);

        if (oldValue == null) {
            return translate('workspaceActions.commuterExclusions.setFixedDistance', {formattedDistance});
        }

        const oldDistanceUnit = oldUnit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS || oldUnit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES ? oldUnit : distanceUnit;
        const formattedOldDistance = getFormattedDistanceInUnits(Number(oldValue ?? 0), oldDistanceUnit, translate);
        return translate('workspaceActions.commuterExclusions.changedFixedDistance', {formattedOldDistance, formattedNewDistance: formattedDistance});
    }

    if (updatedField === CONST.POLICY.COMMUTER_EXCLUSION_TYPE.DISABLED) {
        return translate('workspaceActions.commuterExclusions.disabled');
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getPolicyWorkArrangementMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_POLICY_WORK_ARRANGEMENT)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {newValue, oldValue} = getOriginalMessage(reportAction) ?? {};

    if (typeof newValue !== 'boolean') {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const arrangement = getWorkArrangementLabel(translate, newValue);

    if (typeof oldValue !== 'boolean') {
        return translate('workspaceActions.workArrangement.set', {arrangement});
    }

    const previousArrangement = getWorkArrangementLabel(translate, oldValue);
    return translate('workspaceActions.workArrangement.changed', {arrangement, previousArrangement});
}

function getUpdatedMemberWorkArrangementMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxEntry<ReportAction>,
    accountIDToName?: Record<string, string>,
): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_WORK_ARRANGEMENT)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {name, email, newValue, oldValue} = getOriginalMessage(reportAction) ?? {};

    if (typeof newValue !== 'boolean' || typeof oldValue !== 'boolean') {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const newArrangement = getWorkArrangementLabel(translate, newValue);
    const oldArrangement = getWorkArrangementLabel(translate, oldValue);

    // Change logs without a named member describe the workspace default arrangement.
    const displayName = name ?? (email ? formatPhoneNumber(email) : '');
    if (!displayName) {
        return translate('workspaceActions.updatedDefaultWorkArrangement', {newArrangement, oldArrangement});
    }
    return translate('workspaceActions.updatedMemberWorkArrangement', {displayName, newArrangement, oldArrangement});
}

function getUpdatedMemberTravelAccessMessage(translate: LocalizedTranslate, formatPhoneNumber: LocaleContextProps['formatPhoneNumber'], reportAction: OnyxEntry<ReportAction>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_MEMBER_TRAVEL_ACCESS)) {
        return getReportActionText(reportAction);
    }
    const {name, email, newValue} = getOriginalMessage(reportAction) ?? {};
    const formattedEmail = email ? formatPhoneNumber(email) : '';
    // An empty name falls back to the member's email so the log still names whose access changed.
    const displayName = name?.trim() ? name : formattedEmail;
    if (typeof newValue !== 'boolean' || !displayName) {
        return getReportActionText(reportAction);
    }
    return translate('workspaceActions.updatedMemberTravelAccess', {displayName, canUseTravel: newValue});
}

function getAddedOfficeLocationMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_OFFICE_LOCATION)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {name = '', address} = getOriginalMessage(reportAction) ?? {};
    return translate('workspaceActions.officeLocation.added', {name, address: formatAddressToString(address)});
}

function getAddedVendorMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.ADD_VENDOR)) {
        return getReportActionText(reportAction);
    }
    const vendorName = getOriginalMessage(reportAction)?.vendorName ?? '';
    return vendorName ? translate('workspaceActions.addVendor', vendorName) : getReportActionText(reportAction);
}

function getUpdatedOfficeLocationMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OFFICE_LOCATION)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {name = '', updatedField, newValue, oldValue, newAddress, oldAddress} = getOriginalMessage(reportAction) ?? {};

    if (updatedField === CONST.POLICY.OFFICE_LOCATION_FIELD.NAME) {
        return translate('workspaceActions.officeLocation.renamed', {
            oldName: typeof oldValue === 'string' ? oldValue : '',
            newName: typeof newValue === 'string' ? newValue : '',
        });
    }

    if (updatedField === CONST.POLICY.OFFICE_LOCATION_FIELD.ADDRESS) {
        return translate('workspaceActions.officeLocation.changedAddress', {name, newAddress: formatAddressToString(newAddress), oldAddress: formatAddressToString(oldAddress)});
    }

    if (updatedField === CONST.POLICY.OFFICE_LOCATION_FIELD.IS_DEFAULT) {
        // Unsetting the primary office makes the company address the primary one
        return newValue === false ? translate('workspaceActions.officeLocation.setCompanyAddressAsPrimary') : translate('workspaceActions.officeLocation.setAsPrimary', {name});
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getDeletedOfficeLocationMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.DELETE_OFFICE_LOCATION)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    return translate('workspaceActions.officeLocation.removed', {name: getOriginalMessage(reportAction)?.name ?? ''});
}

function getUpdatedEmployeeOfficeLocationMessage(
    translate: LocalizedTranslate,
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'],
    reportAction: OnyxEntry<ReportAction>,
    accountIDToName?: Record<string, string>,
): string {
    if (!isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_EMPLOYEE_OFFICE_LOCATION)) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    const {name, email, officeID, officeName, oldOfficeID, oldOfficeName} = getOriginalMessage(reportAction) ?? {};

    // An office logged without a name is the primary office, which a member follows when none is assigned to them or
    // the assigned one was removed
    const describeOfficeLocation = (loggedOfficeID: string | undefined, loggedOfficeName: string | undefined) => {
        if (loggedOfficeID === CONST.POLICY.COMPANY_ADDRESS_OFFICE_ID) {
            return translate('workspaceActions.officeLocation.companyAddress');
        }
        return loggedOfficeName ? translate('workspaceActions.officeLocation.quotedName', {name: loggedOfficeName}) : translate('workspaceActions.officeLocation.primaryOffice');
    };

    return translate('workspaceActions.officeLocation.changedMemberOfficeLocation', {
        displayName: name ?? (email ? formatPhoneNumber(email) : ''),
        officeLocation: describeOfficeLocation(officeID, officeName),
        previousOfficeLocation: describeOfficeLocation(oldOfficeID, oldOfficeName),
    });
}

function getUpdatedProhibitedExpensesMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {newProhibitedExpenses, oldProhibitedExpenses} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_PROHIBITED_EXPENSES) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (!newProhibitedExpenses || !oldProhibitedExpenses) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const keys = Object.values(CONST.POLICY.PROHIBITED_EXPENSES);
    const changedKey = keys.find((k) => newProhibitedExpenses?.[k] !== oldProhibitedExpenses?.[k]);

    if (!changedKey) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const wasAdded = newProhibitedExpenses?.[changedKey];
    const prohibitedExpense = translate(`workspace.rules.individualExpenseRules.${changedKey}`).toLowerCase();
    return translate(wasAdded ? 'workspaceActions.addedProhibitedExpense' : 'workspaceActions.removedProhibitedExpense', {prohibitedExpense});
}

function getUpdatedReimbursementChoiceMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {newChoice, oldChoice} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_REIMBURSEMENT_CHOICE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (!newChoice || !oldChoice) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    const newReimbursementChoice = translate(`workspace.common.reimbursementChoice.${newChoice}`);
    const oldReimbursementChoice = translate(`workspace.common.reimbursementChoice.${oldChoice}`);

    return translate('workspaceActions.updatedReimbursementChoice', newReimbursementChoice, oldReimbursementChoice);
}

function getSetAutoJoinMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {enabled} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SET_AUTO_JOIN) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (typeof enabled === 'boolean') {
        return translate('workspaceActions.setAutoJoin', {enabled});
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedDefaultTitleMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {newDefaultTitle, oldDefaultTitle} =
        (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_DEFAULT_TITLE) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (!newDefaultTitle || !oldDefaultTitle) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    return translate('workspaceActions.updatedDefaultTitle', newDefaultTitle, oldDefaultTitle);
}

function getUpdatedAutoHarvestingMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {value} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_AUTO_HARVESTING) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (typeof value === 'boolean') {
        return translate('workspaceActions.updatedAutoHarvesting', value);
    }

    return getReportActionText(reportAction, undefined, accountIDToName);
}

function getUpdatedIndividualBudgetNotificationMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {
        approvedReimbursedClosedSpend,
        awaitingApprovalSpend,
        budgetAmount,
        budgetFrequency,
        budgetName,
        budgetTypeForNotificationMessage,
        summaryLinkMessage,
        thresholdPercentage,
        totalSpend,
        unsubmittedSpend,
        userEmail,
    } = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INDIVIDUAL_BUDGET_NOTIFICATION) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (
        !budgetAmount ||
        !(budgetFrequency === 'monthly' || budgetFrequency === 'yearly') ||
        !budgetName ||
        !(budgetTypeForNotificationMessage === 'category' || budgetTypeForNotificationMessage === 'tag') ||
        thresholdPercentage === undefined ||
        totalSpend === undefined ||
        unsubmittedSpend === undefined ||
        !userEmail ||
        awaitingApprovalSpend === undefined ||
        approvedReimbursedClosedSpend === undefined
    ) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }
    let summaryLink: string | undefined;
    if (summaryLinkMessage) {
        summaryLink = extractLinksFromMessageHtmlString(summaryLinkMessage);
    }

    return translate(
        'workspaceActions.updatedIndividualBudgetNotification',
        budgetAmount,
        translate(`workspace.common.budgetFrequency.${budgetFrequency}`),
        budgetName,
        translate(`workspace.common.budgetTypeForNotificationMessage.${budgetTypeForNotificationMessage}`),
        thresholdPercentage,
        totalSpend,
        unsubmittedSpend,
        awaitingApprovalSpend,
        approvedReimbursedClosedSpend,
        summaryLink,
        userEmail,
    );
}

function getUpdatedSharedBudgetNotificationMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, accountIDToName?: Record<string, string>) {
    const {
        approvedReimbursedClosedSpend,
        awaitingApprovalSpend,
        budgetAmount,
        budgetFrequency,
        budgetName,
        budgetTypeForNotificationMessage,
        thresholdPercentage,
        totalSpend,
        unsubmittedSpend,
        summaryLinkMessage,
    } = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.SHARED_BUDGET_NOTIFICATION) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (
        !budgetAmount ||
        !(budgetFrequency === 'monthly' || budgetFrequency === 'yearly') ||
        !budgetName ||
        !(budgetTypeForNotificationMessage === 'category' || budgetTypeForNotificationMessage === 'tag') ||
        thresholdPercentage === undefined ||
        totalSpend === undefined ||
        unsubmittedSpend === undefined ||
        awaitingApprovalSpend === undefined ||
        approvedReimbursedClosedSpend === undefined
    ) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    let summaryLink: string | undefined;
    if (summaryLinkMessage) {
        summaryLink = extractLinksFromMessageHtmlString(summaryLinkMessage);
    }

    return translate(
        'workspaceActions.updatedSharedBudgetNotification',
        budgetAmount,
        translate(`workspace.common.budgetFrequency.${budgetFrequency}`),
        budgetName,
        translate(`workspace.common.budgetTypeForNotificationMessage.${budgetTypeForNotificationMessage}`),
        summaryLink,
        thresholdPercentage,
        totalSpend,
        unsubmittedSpend,
        awaitingApprovalSpend,
        approvedReimbursedClosedSpend,
    );
}

function getUpdatedOwnershipMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>, policy: OnyxEntry<Policy>, accountIDToName?: Record<string, string>) {
    const {oldOwnerEmail, oldOwnerName} = (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.UPDATE_OWNERSHIP) ? getOriginalMessage(reportAction) : undefined) ?? {};

    if (!oldOwnerEmail || !oldOwnerName) {
        return getReportActionText(reportAction, undefined, accountIDToName);
    }

    return translate('workspaceActions.updatedOwnership', oldOwnerEmail, oldOwnerName, policy?.name ?? '');
}

function getChangedApproverActionMessage(translate: LocalizedTranslate, reportAction: OnyxEntry<ReportAction>) {
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REASSIGN_APPROVER)) {
        const originalMessage = getOriginalMessage(reportAction);
        const newApproverID = originalMessage?.newApproverID;
        if (newApproverID) {
            return translate('iou.changeApprover.reassignedApproverMessage', newApproverID);
        }
        Log.warn('REASSIGN_APPROVER action missing newApproverID');
        return '';
    }

    const approverChangeOriginalMessage =
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.TAKE_CONTROL) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.REROUTE)
            ? getOriginalMessage(reportAction)
            : undefined;
    const {mentionedAccountIDs, isReassignment, previousApproverID, newApproverID, isFinalApprover} = approverChangeOriginalMessage ?? {};

    // A reassignment replaced the report's approver rather than adding one, so it names the approver it skipped
    const reassignedApproverID = newApproverID ?? mentionedAccountIDs?.at(0);
    if (isReassignment && reassignedApproverID) {
        return translate('iou.changeApprover.reassignedApprovalMessage', reassignedApproverID, previousApproverID);
    }

    const translationKey = isFinalApprover ? 'iou.changeApprover.changedFinalApproverMessage' : 'iou.changeApprover.changedApproverMessage';

    // If mentionedAccountIDs exists and has values, use the first one
    if (mentionedAccountIDs?.length) {
        return translate(translationKey, mentionedAccountIDs.at(0) ?? CONST.DEFAULT_NUMBER_ID);
    }

    // Fallback: If mentionedAccountIDs is missing (common with OldDot take control actions),
    // use the actorAccountID (who performed the take control action) as the new approver
    const actorAccountID = reportAction?.actorAccountID;
    if (!actorAccountID) {
        return '';
    }
    return translate(translationKey, actorAccountID);
}

function getDelegateSubmitMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTION_DELEGATE_SUBMIT>>,
    currentUserEmail: string | undefined,
): string {
    const originalMessage = getOriginalMessage(reportAction);
    const {originalManager, delegate, isOnPolicy = true} = originalMessage ?? {};

    if (!originalManager || !delegate) {
        Log.warn('ACTION_DELEGATE_SUBMIT action missing originalManager or delegate');
        return '';
    }

    const isWingman = currentUserEmail === delegate;
    const isOriginalManager = currentUserEmail === originalManager;

    if (!isOnPolicy) {
        if (isWingman) {
            return translate('iou.changeApprover.delegateSubmitNotOnPolicyForWingman', originalManager);
        }
        if (isOriginalManager) {
            return translate('iou.changeApprover.delegateSubmitNotOnPolicyAsOriginalManager', originalManager, delegate);
        }
        return translate('iou.changeApprover.delegateSubmitNotOnPolicy', originalManager, delegate);
    }

    if (isWingman) {
        return translate('iou.changeApprover.delegateSubmitCannotApproveOwnReportForWingman', originalManager);
    }
    if (isOriginalManager) {
        return translate('iou.changeApprover.delegateSubmitCannotApproveOwnReportAsOriginalManager', delegate);
    }
    return translate('iou.changeApprover.delegateSubmitCannotApproveOwnReport', originalManager, delegate);
}

function getHarvestCreatedExpenseReportMessage(reportID: string | undefined, reportName: string, translate: LocalizedTranslate) {
    const reportUrl = getReportURLForCurrentContext(reportID);
    const resolvedName = reportName || (reportID ? `#${reportID}` : '');
    return translate('reportAction.harvestCreatedExpenseReport', reportUrl, resolvedName);
}

/**
 * Check if the original report referenced by a report action is deleted.
 */
function isOriginalReportDeleted(action: OnyxEntry<ReportAction>, originalReport: OnyxEntry<Report>): boolean {
    // isOriginalReportDeleted is set to true when the original report is deleted from the backend. We can fall back to check if the report is optimistically deleted on the frontend side.
    return !!action?.isOriginalReportDeleted || originalReport?.pendingFields?.preview === CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE;
}

function getCreatedReportForUnapprovedTransactionsMessage(
    reportID: string | undefined,
    reportName: string,
    isReportDeleted: boolean,
    translate: LocalizedTranslate,
    isPartialApproval = false,
): string {
    if (reportID === undefined) {
        return '';
    }
    const reportUrl = getReportURLForCurrentContext(reportID);
    return translate(
        isPartialApproval ? 'reportAction.createdReportForPartialApproval' : 'reportAction.createdReportForUnapprovedTransactions',
        reportUrl,
        reportName,
        reportID,
        isReportDeleted,
    );
}

function getDynamicExternalWorkflowRoutedMessage(
    action: OnyxEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.DYNAMIC_EXTERNAL_WORKFLOW_ROUTED>>,
    translate: LocaleContextProps['translate'],
) {
    const originalMessage = getOriginalMessage(action);
    return translate('iou.routedDueToDEW', originalMessage?.to ?? '', originalMessage?.message ?? '');
}

function getSettlementAccountLockedMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string {
    const originalMessage = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.SETTLEMENT_ACCOUNT_LOCKED) ? getOriginalMessage(action) : undefined) ?? {
        maskedBankAccountNumber: '',
        policyID: '',
    };
    const workspaceSettingsURL = `${environmentURL}/${ROUTES.WORKSPACE_OVERVIEW.getRoute(originalMessage.policyID)}`;
    return translate('report.actions.type.settlementAccountLocked', originalMessage, workspaceSettingsURL);
}

function getAutoPayFeeDisclosureMessage(
    translate: LocalizedTranslate,
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.AUTO_PAY_FEE_DISCLOSURE>,
    adminDetails: OnyxEntry<PersonalDetails>,
): string {
    const {policyID = '', bankName = '', lastFour = ''} = getOriginalMessage(action) ?? {};
    const adminName = temporaryGetDisplayNameOrDefault({passedPersonalDetails: adminDetails, translate, formatPhoneNumber: legacyFormatPhoneNumber});
    const autoPaySettingsURL = `${environmentURL}/${ROUTES.RULES_AUTO_PAY_REPORTS_UNDER.getRoute(policyID)}`;
    return translate('report.actions.type.autoPayFeeDisclosure', Str.htmlEncode(adminName), Str.htmlEncode(bankName), lastFour, autoPaySettingsURL);
}

function isCardIssuedAction(
    reportAction: OnyxInputOrEntry<ReportAction>,
): reportAction is ReportAction<
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL
    | typeof CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED
> {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED)
    );
}

function shouldShowAddMissingDetails(actionName?: ReportActionName, privatePersonalDetail?: PrivatePersonalDetails, cardState?: ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>) {
    const missingDetails = arePersonalDetailsMissing(privatePersonalDetail);
    return actionName === CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS && (missingDetails || cardState === CONST.EXPENSIFY_CARD.STATE.STATE_NOT_ISSUED);
}

function shouldShowActivateCard(actionName?: ReportActionName, card?: Card, privatePersonalDetail?: PrivatePersonalDetails) {
    const missingDetails = arePersonalDetailsMissing(privatePersonalDetail);
    return (actionName === CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED || actionName === CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED) && isCardPendingActivate(card) && !missingDetails;
}

function getJoinRequestMessage(
    translate: LocalizedTranslate,
    policyName: string,
    reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_JOIN_REQUEST>,
    userDetail: OnyxEntry<PersonalDetails>,
) {
    const userName = userDetail?.firstName ? `${userDetail.displayName} (${userDetail.login})` : (userDetail?.login ?? getOriginalMessage(reportAction)?.email);
    return translate('workspace.inviteMessage.joinRequest', {user: userName ?? '', workspaceName: policyName});
}

function isCardActive(card?: Card): boolean {
    if (!card) {
        return false;
    }
    const closedStates = new Set<number>([CONST.EXPENSIFY_CARD.STATE.CLOSED, CONST.EXPENSIFY_CARD.STATE.STATE_DEACTIVATED, CONST.EXPENSIFY_CARD.STATE.STATE_SUSPENDED]);
    return !closedStates.has(card.state);
}

function getCardIssuedMessage({
    reportAction,
    shouldRenderHTML = false,
    shouldNavigateToCardDetails = false,
    policyID = '-1',
    buildDynamicRoute,
    expensifyCard,
    companyCard,
    translate,
    currentUserAccountID,
    accountIDToName,
}: {
    reportAction: OnyxEntry<ReportAction>;
    shouldRenderHTML?: boolean;
    shouldNavigateToCardDetails?: boolean;
    policyID?: string;
    buildDynamicRoute: (dynamicRouteSuffixWithParams: string) => Route;
    expensifyCard?: Card;
    companyCard?: Card;
    translate: LocaleContextProps['translate'];
    currentUserAccountID: number;

    /** Names for the users mentioned by accountID. The assignee mention is built here, not read from the action html, so a map scoped to the html mentions must still include the assignee */
    accountIDToName?: Record<string, string>;
}) {
    const cardIssuedActionOriginalMessage = isCardIssuedAction(reportAction) ? getOriginalMessage(reportAction) : undefined;

    const assigneeAccountID = cardIssuedActionOriginalMessage?.assigneeAccountID ?? CONST.DEFAULT_NUMBER_ID;
    const cardID = cardIssuedActionOriginalMessage?.cardID ?? CONST.DEFAULT_NUMBER_ID;
    const assignee = shouldRenderHTML ? `<mention-user accountID="${assigneeAccountID}"/>` : Parser.htmlToText(`<mention-user accountID="${assigneeAccountID}"/>`, {accountIDToName});

    const navigateRoute = shouldNavigateToCardDetails
        ? buildDynamicRoute(DYNAMIC_ROUTES.EXPENSIFY_CARD_DETAILS.getRoute(String(cardID), policyID))
        : ROUTES.SETTINGS_DOMAIN_CARD_DETAIL.getRoute(String(cardID));
    const isExpensifyCardActive = isCardActive(expensifyCard);
    const expensifyCardLink = (expensifyCardLinkText: string) =>
        shouldRenderHTML && isExpensifyCardActive ? `<a href='${environmentURL}/${navigateRoute}'>${expensifyCardLinkText}</a>` : expensifyCardLinkText;
    const isAssigneeCurrentUser = currentUserAccountID === assigneeAccountID;
    const companyCardLink =
        shouldRenderHTML && isAssigneeCurrentUser && companyCard
            ? `<a href='${environmentURL}/${ROUTES.SETTINGS_WALLET}'>${translate('workspace.companyCards.companyCard')}</a>`
            : translate('workspace.companyCards.companyCard');
    switch (reportAction?.actionName) {
        case CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED: {
            if (cardIssuedActionOriginalMessage?.hadMissingAddress) {
                return translate('workspace.expensifyCard.addedShippingDetails', assignee);
            }
            return translate('workspace.expensifyCard.issuedCard', assignee);
        }
        case CONST.REPORT.ACTIONS.TYPE.CARD_ISSUED_VIRTUAL:
            return translate('workspace.expensifyCard.issuedCardVirtual', assignee, expensifyCardLink(translate('workspace.expensifyCard.card')));
        case CONST.REPORT.ACTIONS.TYPE.CARD_ASSIGNED:
            return translate('workspace.companyCards.assignedCard', assignee, companyCardLink);
        case CONST.REPORT.ACTIONS.TYPE.CARD_MISSING_ADDRESS:
            return translate('workspace.expensifyCard.issuedCardNoShippingDetails', assignee);
        case CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED_VIRTUAL:
            return translate('workspace.expensifyCard.replacedVirtualCard', assignee, expensifyCardLink(translate('workspace.expensifyCard.replacementCard')));
        case CONST.REPORT.ACTIONS.TYPE.CARD_REPLACED:
            return translate('workspace.expensifyCard.replacedCard', assignee);
        default:
            return '';
    }
}

function getRoomChangeLogMessage(translate: LocalizedTranslate, reportAction: ReportAction) {
    if (!isInviteOrRemovedAction(reportAction)) {
        return '';
    }
    const originalMessage = getOriginalMessage(reportAction);
    const targetAccountIDs: number[] = originalMessage?.targetAccountIDs ?? [];
    const actionText =
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ROOM_CHANGE_LOG.INVITE_TO_ROOM) || isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.POLICY_CHANGE_LOG.INVITE_TO_ROOM)
            ? translate('workspace.invite.invited')
            : translate('workspace.invite.removed');
    const userText = (targetAccountIDs.length === 1 ? translate('common.member') : translate('common.members')).toLowerCase();
    return `${actionText} ${targetAccountIDs.length} ${userText}`;
}

type ActionableCardTransactionApprovalActionName =
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL
    | typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL;

type ActionableCardTransactionApprovalAction = ReportAction<ActionableCardTransactionApprovalActionName>;

/** Concierge messages asking the cardholder to review a card transaction, for 3DS or fraud */
function isActionableCardTransactionApprovalAction(reportAction: OnyxInputOrEntry<ReportAction>): reportAction is ActionableCardTransactionApprovalAction {
    return (
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL) ||
        isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL)
    );
}

// Renders content of ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL and ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL reportActions
function getActionableCardTransactionApprovalMessage(
    translate: LocalizedTranslate,
    reportAction: ReportAction<ActionableCardTransactionApprovalActionName>,
    convertToDisplayString: CurrencyListActionsContextType['convertToDisplayString'],
    convertToDisplayStringWithoutCurrency: CurrencyListActionsContextType['convertToDisplayStringWithoutCurrency'],
) {
    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage) {
        return undefined;
    }
    const {amount, currency, merchant} = originalMessage;
    let formattedAmount = '';
    if (amount) {
        // Show the amount without any currency symbol when the message carries no currency, rather than defaulting to USD.
        formattedAmount = currency ? convertToDisplayString(amount, currency) : convertToDisplayStringWithoutCurrency(amount);
    }
    if (isActionOfType(reportAction, CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL)) {
        return translate('report.actions.type.actionableCardFraudTransactionApproval', formattedAmount, merchant);
    }
    return translate('report.actions.type.actionableCard3DSTransactionApproval', formattedAmount, merchant);
}

function getTravelNudgeMessage(translate: LocalizedTranslate, reportAction: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_NUDGE>) {
    const originalMessage = getOriginalMessage(reportAction);
    if (!originalMessage) {
        return '';
    }
    const isCardCreated = originalMessage.origination === CONST.TRAVEL_NUDGE.ORIGINATION.CARD;
    switch (originalMessage.travelType) {
        case CONST.TRAVEL_NUDGE.TRAVEL_TYPE.FLIGHT:
            return translate(isCardCreated ? 'travel.nudge.airfareCard' : 'travel.nudge.airfareManual');
        case CONST.TRAVEL_NUDGE.TRAVEL_TYPE.HOTEL:
            return translate(isCardCreated ? 'travel.nudge.hotelCard' : 'travel.nudge.hotelManual');
        case CONST.TRAVEL_NUDGE.TRAVEL_TYPE.HOTEL_BLOCK:
            return translate(isCardCreated ? 'travel.nudge.hotelBlockCard' : 'travel.nudge.hotelBlockManual');
        case CONST.TRAVEL_NUDGE.TRAVEL_TYPE.CAR:
            return translate(isCardCreated ? 'travel.nudge.carCard' : 'travel.nudge.carManual');
        case CONST.TRAVEL_NUDGE.TRAVEL_TYPE.TRAIN:
            return translate(isCardCreated ? 'travel.nudge.railCard' : 'travel.nudge.railManual');
        default:
            return '';
    }
}

/**
 * @private
 */
function wasActionCreatedWhileOffline(
    action: ReportAction,
    isOffline: boolean,
    lastOfflineAt: Date | undefined,
    lastOnlineAt: Date | undefined,
    getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'],
): boolean {
    // The user has never gone offline or never come back online
    if (!lastOfflineAt || !lastOnlineAt) {
        return false;
    }

    const actionCreatedAt = getLocalDateFromDatetime(action.created);

    // The action was created before the user went offline.
    if (actionCreatedAt <= lastOfflineAt) {
        return false;
    }

    // The action was created while the user was offline.
    if (isOffline || actionCreatedAt < lastOnlineAt) {
        return true;
    }

    // The action was created after the user went back online.
    return false;
}

/**
 * Whether a message is NOT from the active user, and it was received while the user was offline.
 */
function wasMessageReceivedWhileOffline(
    action: ReportAction,
    isOffline: boolean,
    lastOfflineAt: Date | undefined,
    lastOnlineAt: Date | undefined,
    getLocalDateFromDatetime: LocaleContextProps['getLocalDateFromDatetime'],
    currentUserAccountID: number,
) {
    const wasByCurrentUser = wasActionTakenByCurrentUser(action, currentUserAccountID);
    const wasCreatedOffline = wasActionCreatedWhileOffline(action, isOffline, lastOfflineAt, lastOnlineAt, getLocalDateFromDatetime);

    return !wasByCurrentUser && wasCreatedOffline && !(action.pendingAction === CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD || action.isOptimisticAction);
}

function getIntegrationSyncFailedMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>, accessibleConnectionsPolicyID?: string, shouldShowOldDotLink = false): string {
    const {label, errorMessage, recurrenceCount} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.INTEGRATION_SYNC_FAILED) ? getOriginalMessage(action) : undefined) ?? {
        label: '',
        errorMessage: '',
    };

    let workspaceAccountingLink = '';
    if (accessibleConnectionsPolicyID) {
        workspaceAccountingLink = shouldShowOldDotLink
            ? `${oldDotEnvironmentURL}/policy?param=${encodeURIComponent(`{"policyID": "${accessibleConnectionsPolicyID}"}`)}#connections`
            : `${environmentURL}/${ROUTES.WORKSPACE_CONNECTIONS.getRoute(accessibleConnectionsPolicyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING)}`;
    }
    let message = translate('report.actions.type.integrationSyncFailed', label, errorMessage, workspaceAccountingLink);
    if (recurrenceCount && recurrenceCount > 1) {
        message += ` ${translate('report.actions.type.integrationSyncFailedRecurrence', {count: recurrenceCount})}`;
    }
    // Callers render HTML or decode it to plain text, so preserve the error's entities until then.
    return accessibleConnectionsPolicyID ? message : message.replaceAll(/<\/?a\b[^>]*>/g, '');
}

function getExportFailedMessage(translate: LocalizedTranslate, action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.EXPORT_FAILED>, accessibleConnectionsPolicyID?: string): string {
    const originalMessage = getOriginalMessage(action);
    const policyID = originalMessage?.policyID || accessibleConnectionsPolicyID;
    const workspaceAccountingLink =
        policyID && policyID === accessibleConnectionsPolicyID
            ? `${environmentURL}/${ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID, undefined, undefined, undefined, undefined, CONST.TAB.CONNECTIONS.ACCOUNTING)}`
            : '';
    const message = translate('report.actions.type.exportFailed', {count: originalMessage?.failedReportCount ?? 0, workspaceAccountingLink});
    return workspaceAccountingLink ? message : Parser.htmlToText(message);
}

/**
 * Returns the feed name the company cards page shows, so admins recognize the feed in the message.
 */
function getCompanyCardConnectionBrokenFeedName(translate: LocalizedTranslate, feedName: string, bank: CompanyCardFeedWithNumber | undefined): string {
    if (!bank) {
        return feedName;
    }

    // A feed with no custom name is saved with its bank as the feedName.
    const savedCustomFeedName = feedName === bank ? undefined : feedName;
    return getCustomOrFormattedFeedName(translate, bank, savedCustomFeedName, false) ?? feedName;
}

function getCompanyCardConnectionBrokenMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string {
    const {feedName, bank, policyID} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN) ? getOriginalMessage(action) : undefined) ?? {
        feedName: '',
        bank: undefined,
        policyID: '',
    };
    const workspaceCompanyCardRoute = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)}`;
    return translate('report.actions.type.companyCardConnectionBroken', {
        feedName: getCompanyCardConnectionBrokenFeedName(translate, feedName, bank),
        workspaceCompanyCardRoute,
    });
}

function getCompanyCardConnectionBroken30DaysMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONNECTION_BROKEN_30_DAYS) ? getOriginalMessage(action) : undefined;
    const {feedName, bank, policyID} = originalMessage ?? {feedName: '', bank: undefined, policyID: ''};
    const workspaceCompanyCardRoute = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)}`;
    const workspaceCompanyCardSettingsRoute = `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS_SETTINGS.getRoute(policyID)}`;
    return translate('report.actions.type.companyCardConnectionBroken30Days', {
        feedName: getCompanyCardConnectionBrokenFeedName(translate, feedName, bank),
        workspaceCompanyCardRoute,
        workspaceCompanyCardSettingsRoute,
    });
}

function getCompanyCardConsentExpiringMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string {
    const originalMessage = isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMPANY_CARD_CONSENT_EXPIRING) ? getOriginalMessage(action) : undefined;
    const {feedName = 'company', bank, policyID = '', warningDaysBeforeExpiry = 0, mentionedAccountIDs} = originalMessage ?? {};
    const workspaceCompanyCardRoute = policyID ? `${environmentURL}/${ROUTES.WORKSPACE_COMPANY_CARDS.getRoute(policyID)}` : '';
    return translate('report.actions.type.companyCardConsentExpiring', {
        feedName: getCompanyCardConnectionBrokenFeedName(translate, feedName, bank),
        warningDaysBeforeExpiry,
        workspaceCompanyCardRoute,
        mentionedAccountID: mentionedAccountIDs?.at(0),
    });
}

function getPlaidBalanceFailureMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): string {
    const {maskedAccountNumber} = (isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.PLAID_BALANCE_FAILURE) ? getOriginalMessage(action) : undefined) ?? {maskedAccountNumber: ''};
    const walletRoute = `${environmentURL}/${ROUTES.SETTINGS_WALLET}`;
    return translate('report.actions.type.plaidBalanceFailure', {
        maskedAccountNumber,
        walletRoute,
    });
}

function getCommuterExclusionMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>, policyID?: string, accountIDToName?: Record<string, string>): string {
    if (!isActionOfType(action, CONST.REPORT.ACTIONS.TYPE.COMMUTER_EXCLUSION)) {
        return getReportActionText(action, undefined, accountIDToName);
    }

    const {distance, unit} = getOriginalMessage(action) ?? {distance: '0', unit: CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES};
    const distanceValue = Number(distance ?? 0);
    const unitValue = unit === CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS ? CONST.CUSTOM_UNITS.DISTANCE_UNIT_KILOMETERS : CONST.CUSTOM_UNITS.DISTANCE_UNIT_MILES;
    const commuterDistance = distanceValue.toFixed(CONST.DISTANCE_DECIMAL_PLACES);
    const commuterUnit = translate(getUnitTranslationKey(unitValue));

    const workspaceDistanceSettingsLink = policyID ? `${environmentURL}/${ROUTES.WORKSPACE_DISTANCE_RATES_SETTINGS.getRoute(policyID)}` : '';

    return translate('distance.commuterExclusion.systemMessage', {
        distance: commuterDistance,
        unit: commuterUnit,
        workspaceDistanceSettingsLink,
    });
}

function getManagerOnVacation(action: OnyxEntry<ReportAction>): string | undefined {
    if (!isApprovedAction(action)) {
        return;
    }

    return getOriginalMessage(action)?.managerOnVacation;
}

function getVacationer(action: OnyxEntry<ReportAction>): string | undefined {
    if (!isSubmittedAction(action) && !isSubmittedAndClosedAction(action)) {
        return;
    }

    return getOriginalMessage(action)?.vacationer;
}

function getSubmittedTo(action: OnyxEntry<ReportAction>): string | undefined {
    if (!isSubmittedAction(action) && !isSubmittedAndClosedAction(action)) {
        return;
    }

    return getOriginalMessage(action)?.to;
}

function isSystemUserMentioned(action: OnyxInputOrEntry<ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.ACTIONABLE_MENTION_WHISPER>>): boolean {
    const mentionedUsers = getOriginalMessage(action)?.inviteeAccountIDs;
    const systemAccountIDs = new Set(Object.values(CONST.ACCOUNT_ID));
    return mentionedUsers?.some((accountID) => systemAccountIDs.has(accountID)) ?? false;
}

/**
 * Checks if an action has reasoning.
 */
function hasReasoning(action: OnyxInputOrEntry<ReportAction>): boolean {
    const originalMessage = getOriginalMessage(action);
    return !!originalMessage && typeof originalMessage === 'object' && 'reasoning' in originalMessage && !!originalMessage.reasoning;
}

const POLICY_COPY_REPORT_ACTION_NAMES = new Set<ReportActionName>([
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
]);

function isPolicyCopyReportAction(action: OnyxInputOrEntry<ReportAction>): action is ReportAction<PolicyChangeLogCopyReportActionNames> {
    return !!action && POLICY_COPY_REPORT_ACTION_NAMES.has(action.actionName);
}

export {
    doesReportHaveVisibleActions,
    formatLastMessageText,
    isReportActionUnread,
    getHtmlWithAttachmentID,
    getActionableMentionWhisperMessage,
    getAgentPromptUpdatedMessage,
    getAgentPromptUpdatedMessageHTML,
    getAllReportActions,
    getCombinedReportActions,
    getDismissedViolationMessageText,
    getFirstVisibleReportActionID,
    getLatestConciergeFeedbackActionID,
    getFeedbackPromptActionIDs,
    getLatestConciergeFeedbackActionIDFromReportActions,
    getIOUActionForReportID,
    getIOUActionForTransactionID,
    getIOUActionsByTransactionID,
    createIOUActionForReportIDLookup,
    getExpenseCreationIOUActionForTransactionID,
    getSentMoneyReportActionForTransactionID,
    getExpenseCreationTransactionID,
    getIOUReportIDFromReportActionPreview,
    getLastVisibleAction,
    getLastVisibleActionIncludingTransactionThread,
    getLastVisibleMessage,
    getLastVisibleMessageFailureData,
    getLatestReportActionFromOnyxData,
    getLinkedTransactionID,
    resolveTransactionThreadReport,
    getCrossBorderReimbursedMessage,
    getElsewherePaymentReportActionMessage,
    getElsewherePaymentReportActionMessageBG,
    getMarkedReimbursedMessage,
    getReimbursedMessage,
    getPaymentMessageWithExpectedDate,
    getMemberChangeMessageFragment,
    getUpdateRoomDescriptionFragment,
    getReportActionMessageFragments,
    getMessageOfOldDotReportAction,
    getMessageTextOfOldDotReportAction,
    getNumberOfMoneyRequests,
    canHaveOneTransactionThread,
    getOneTransactionThreadReportAction,
    getOneTransactionThreadReportID,
    getTransactionThreadReportIDFromAction,
    getOriginalMessage,
    getAddedApprovalRuleMessage,
    getDeletedApprovalRuleMessage,
    getUpdatedApprovalRuleMessage,
    getRemovedFromApprovalChainMessage,
    getDemotedFromWorkspaceMessage,
    getMergedReportNames,
    getMergedReportsMessage,
    getDynamicExternalWorkflowRoutedMessage,
    getConciergeAutoSelectDistanceRateMessage,
    getReportAction,
    getReportActionHtml,
    getReportActionMessage,
    getReportActionMessageText,
    getReportActionText,
    getSystemMessageDisplayState,
    getSortedReportActions,
    getSortedReportActionsForDisplay,
    getVisibleReportActionsForDisplay,
    replaceBaseURLInPolicyChangeLogAction,
    isCardBrokenConnectionAction,
    getCardConnectionBrokenMessage,
    getTextFromHtml,
    getTrackExpenseActionableWhisper,
    getWhisperedTo,
    hasReasoning,
    hasRequestFromCurrentAccount,
    isActionOfType,
    isActionableJoinRequest,
    isActionableJoinRequestPending,
    isActionableJoinRequestPendingReportAction,
    getActionableJoinRequestPendingReportAction,
    isActionableMentionWhisper,
    isActionableMentionInviteToSubmitExpenseConfirmWhisper,
    isActionableReportMentionWhisper,
    isActionableTrackExpense,
    isApprovalFlowAction,
    isConciergeCategoryOptions,
    isConciergeDescriptionOptions,
    isResolvedConciergeCategoryOptions,
    isResolvedConciergeDescriptionOptions,
    isAddCommentAction,
    isApprovedOrSubmittedReportAction,
    isIOURequestReportAction,
    isNewerReportAction,
    isOlderReportAction,
    isClosedAction,
    isConsecutiveActionMadeByPreviousActor,
    isExportedToIntegrationAction,
    hasNextActionMadeBySameActor,
    isCreatedAction,
    isCreatedTaskReportAction,
    isCreatedSupportTicketReportAction,
    isCurrentActionUnread,
    getReportActionBefore,
    isDeletedAction,
    isDeletedReportPreviewWithError,
    getVisibleReportActionErrors,
    isDeletedParentAction,
    isMemberChangeAction,
    isLeavePolicyAction,
    isExportIntegrationAction,
    isExportOutcomeAction,
    getLatestExportOutcomeCreated,
    isIntegrationMessageAction,
    isMessageDeleted,
    useTableReportViewActionRenderConditionals,
    isModifiedExpenseAction,
    isMovedTransactionAction,
    isMoneyRequestAction,
    isOldDotReportAction,
    isPayAction,
    isPaymentRecordedByReimbursedAction,
    shouldHidePayAction,
    isPendingRemove,
    getModerationFlagState,
    isReimbursementDeQueuedOrCanceledAction,
    isReimbursementQueuedAction,
    isRenamedAction,
    isReportActionAttachment,
    isReportPreviewAction,
    isReversedTransaction,
    isSentMoneyReportAction,
    isSimpleMessageAction,
    isSplitBillAction,
    isTaskAction,
    isMovedAction,
    isThreadParentMessage,
    isTrackExpenseAction,
    isTransactionThread,
    isTripPreview,
    isHoldAction,
    isWhisperAction,
    isSubmittedAction,
    isSubmittedAndClosedAction,
    isDynamicExternalWorkflowSubmitAction,
    isMarkAsClosedAction,
    isApprovedAction,
    isForwardedAction,
    isDynamicExternalWorkflowForwardedAction,
    isUnapprovedAction,
    isDynamicExternalWorkflowSubmitFailedAction,
    getMostRecentActiveDEWSubmitFailedAction,
    hasPendingDEWSubmit,
    isDynamicExternalWorkflowApproveFailedAction,
    getMostRecentActiveDEWApproveFailedAction,
    hasPendingDEWApprove,
    isWhisperActionTargetedToOthers,
    isPushScopedToOthers,
    isImportantForCurrentUser,
    isCategoryModificationAction,
    isTagModificationAction,
    isIOUActionMatchingTransactionList,
    isResolvedActionableWhisper,
    isReimbursementDirectionInformationRequiredAction,
    shouldHideNewMarker,
    canReportActionTriggerUnreadMarker,
    isActionVisibleForUnreadMark,
    shouldReportActionBeVisible,
    isReportActionVisible,
    isReportActionVisibleAsLastAction,
    wasActionTakenByCurrentUser,
    isReportActionFromCurrentUser,
    isInviteOrRemovedAction,
    isActionableAddPaymentCard,
    isActionableCardFraudAlert,
    isActionableWhisperRequiringWritePermission,
    getExportIntegrationActionFragments,
    getExportIntegrationLastMessageText,
    getExportIntegrationMessageHTML,
    getUpdateRoomDescriptionMessage,
    getRoomAvatarUpdatedMessage,
    didMessageMentionCurrentUser,
    getForwardedReportActionMessage,
    getPolicyChangeLogAddEmployeeMessage,
    getPolicyChangeLogUpdateEmployee,
    getPolicyChangeLogDeleteMemberMessage,
    getPolicyChangeLogEmployeeLeftMessage,
    getRenamedAction,
    isCardIssuedAction,
    isCollapsibleSystemMessageAction,
    getCardIssuedMessage,
    getRemovedConnectionMessage,
    getFilteredReportActionsForReportView,
    wasMessageReceivedWhileOffline,
    shouldShowAddMissingDetails,
    getActionableCardFraudAlertResolutionMessage,
    getJoinRequestMessage,
    getTravelBookingDecisionMessage,
    getTravelUpdateMessage,
    getWorkspaceCategoryUpdateMessage,
    getWorkspaceUpdateFieldMessage,
    getWorkspaceFeatureEnabledMessage,
    getWorkspaceAttendeeTrackingUpdateMessage,
    getRequireCompanyCardsEnabledMessage,
    getRequiresCategoryMessage,
    getRequiresTagMessage,
    getCurrencyConversionFeeMessage,
    getAutoCategorizeNewExpensesMessage,
    getAutoPayApprovedReportsEnabledMessage,
    getAutoReimbursementMessage,
    getCategoryTaxRateMessage,
    getMccGroupCategoryMessage,
    formatAddressToString,
    getCompanyAddressUpdateMessage,
    getDefaultApproverUpdateMessage,
    getSubmitsToUpdateMessage,
    getForwardsToUpdateMessage,
    getOverLimitForwardsToUpdateMessage,
    getApprovalLimitUpdateMessage,
    getInvoiceCompanyNameUpdateMessage,
    getInvoiceCompanyWebsiteUpdateMessage,
    getReimburserUpdateMessage,
    getWorkspaceReimbursementUpdateMessage,
    getUpdateACHAccountMessage,
    getWorkspaceCurrencyUpdateMessage,
    getWorkspaceTaxUpdateMessage,
    getCustomTaxNameUpdateMessage,
    getCurrencyDefaultTaxUpdateMessage,
    getForeignCurrencyDefaultTaxUpdateMessage,
    getWorkspaceFrequencyUpdateMessage,
    getPolicyChangeLogMaxExpenseAmountNoReceiptMessage,
    getPolicyChangeLogMaxExpenseAmountNoItemizedReceiptMessage,
    getPolicyChangeLogMaxExpenseAmountMessage,
    getPolicyChangeLogMaxExpenseAgeMessage,
    getPolicyChangeLogDefaultBillableMessage,
    getPolicyChangeLogDefaultTitleMessage,
    getPolicyChangeLogDefaultTitleEnforcedMessage,
    getWorkspaceDescriptionUpdatedMessage,
    getWorkspaceRulesDocumentUpdatedMessage,
    getWorkspaceReportFieldAddMessage,
    getWorkspaceCustomUnitSubRateDeletedMessage,
    getWorkspaceCustomUnitRateImportedMessage,
    getWorkspaceCustomUnitRateAddedMessage,
    getSendMoneyFlowAction,
    getUpdatedProhibitedExpensesMessage,
    getUpdatedCommuterExclusionsMessage,
    getPolicyWorkArrangementMessage,
    getUpdatedMemberWorkArrangementMessage,
    getUpdatedMemberTravelAccessMessage,
    getAddedOfficeLocationMessage,
    getAddedVendorMessage,
    getUpdatedOfficeLocationMessage,
    getDeletedOfficeLocationMessage,
    getUpdatedEmployeeOfficeLocationMessage,
    getWorkspaceTagUpdateMessage,
    getWorkspaceReportFieldUpdateMessage,
    getWorkspaceReportFieldDeleteMessage,
    getUpdatedAuditRateMessage,
    getUpdatedManualApprovalThresholdMessage,
    getDeletedBudgetMessage,
    getUpdatedTimeEnabledMessage,
    getUpdatedTimeRateMessage,
    getUpdatedBudgetMessage,
    getAddedBudgetMessage,
    getWorkspaceCustomUnitRateDeletedMessage,
    getWorkspaceCustomUnitSubRateUpdatedMessage,
    getAddedCardFeedMessage,
    getAddedConnectionMessage,
    getAssignedCompanyCardMessage,
    getRemovedCardFeedMessage,
    getRenamedCardFeedMessage,
    getUnassignedCompanyCardMessage,
    getUpdatedCardFeedLiabilityMessage,
    getUpdatedCardFeedStatementPeriodMessage,
    getUpdatedCardFeedReimbursableMessage,
    getWorkspaceCustomUnitRateUpdatedMessage,
    getTagListNameUpdatedMessage,
    getTagListUpdatedMessage,
    getTagListUpdatedRequiredMessage,
    getWorkspaceCustomUnitUpdatedMessage,
    getRoomChangeLogMessage,
    getActionableCardTransactionApprovalMessage,
    isActionableCardTransactionApprovalAction,
    getTravelNudgeMessage,
    shouldShowActivateCard,
    isRejectedAction,
    isReopenedAction,
    isRetractedAction,
    getIntegrationSyncFailedMessage,
    getExportFailedMessage,
    getCommuterExclusionMessage,
    getCompanyCardConnectionBrokenMessage,
    getCompanyCardConnectionBroken30DaysMessage,
    getCompanyCardConsentExpiringMessage,
    getPlaidBalanceFailureMessage,
    getPolicyChangeLogDefaultReimbursableMessage,
    getManagerOnVacation,
    getVacationer,
    getSubmittedTo,
    getChangedApproverActionMessage,
    getDelegateSubmitMessage,
    getUpdatedOwnershipMessage,
    getUpdatedDefaultTitleMessage,
    getUpdatedAutoHarvestingMessage,
    getUpdatedIndividualBudgetNotificationMessage,
    getUpdatedSharedBudgetNotificationMessage,
    getDelegateAccountIDFromReportAction,
    getSupportAccountIDFromReportAction,
    getHumanAgentAccountIDFromReportAction,
    getHumanAgentFirstName,
    filterOutDeprecatedReportActions,
    getActionableCardFraudAlertMessage,
    getUpdatedReimbursementChoiceMessage,
    getSetAutoJoinMessage,
    getWorkspaceCategoriesUpdatedMessage,
    getHarvestCreatedExpenseReportMessage,
    getCreatedReportForUnapprovedTransactionsMessage,
    isOriginalReportDeleted,
    isSystemMessageAction,
    isSystemUserMentioned,
    withDEWRoutedActionsArray,
    withDEWRoutedActionsObject,
    getReportActionActorAccountID,
    getSettlementAccountLockedMessage,
    getAutoPayFeeDisclosureMessage,
    stripFollowupListFromHtml,
    getDynamicExternalWorkflowSubmitFailedActionMessage,
    getDynamicExternalWorkflowApproveFailedActionMessage,
    isPolicyCopyReportAction,
};

export type {CompanyAddressOriginalMessage, LastVisibleMessage, SystemMessageRun, UpdateACHAccountOriginalMessage};
