import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type OnyxState from '@src/types/onyx/OnyxState';

import type {ValueOf} from 'type-fest';

import {Str} from 'expensify-common';

const MASKING_PATTERN = '***';

type ExportRule = {
    /** Fields to keep as-is */
    allowList: string[];
    /** Fields to replace with a random string of the same length */
    maskList: string[];
};

// ============================================================
// 1. KEYS TO REMOVE - dropped from the export entirely
// ============================================================
const onyxKeysToRemove = new Set<ValueOf<typeof ONYXKEYS> | ValueOf<typeof ONYXKEYS.DERIVED>>([
    ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID,
    ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID,
    ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING,
    ONYXKEYS.NVP_PRIVATE_BILLING_STATUS,
    ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN,
    ONYXKEYS.RAM_ONLY_MERGE_HR_LINK_TOKEN,
    ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK,
    ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK,
    ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED,
    ONYXKEYS.RAM_ONLY_TRIAL_REMINDER_FIRST_SESSION_ACCOUNT_IDS,
    // Holds SSNs and bank account numbers
    ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS,
    // Holds E.164 phone numbers as object keys, which maskFragileData does not redact
    ONYXKEYS.NVP_WHATSAPP_PHONES,
    ONYXKEYS.ONFIDO_TOKEN,
    ONYXKEYS.ONFIDO_APPLICANT_ID,
    // maskFragileData only runs when masking is on, and this secret must stay out of every export
    ONYXKEYS.MAPBOX_ACCESS_TOKEN,
    // All three hold the picked image itself in "uri", as a base64 data URL on web. Masking it would only
    // trade a copy of the user's photo for an equally large blob of random characters.
    ONYXKEYS.AVATAR_CROP_DRAFT,
    ONYXKEYS.AVATAR_CROP_RESULT,
    ONYXKEYS.AGENT_NEW_AVATAR_DRAFT,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- a copy of every transaction that the migration deletes, dropped like the derived values it was one of
    ONYXKEYS.LEGACY_REPORT_TRANSACTIONS_AND_VIOLATIONS,
    ...Object.values(ONYXKEYS.DERIVED),
    // Report attributes and the merged card list the app no longer stores, kept only until the migrations delete them
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- every key must sit in an export bucket, including this leftover
    ONYXKEYS.LEGACY_REPORT_ATTRIBUTES,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- every key must sit in an export bucket, including this leftover
    ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- every key must sit in an export bucket, including this leftover
    ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- every key must sit in an export bucket, including this leftover
    ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- same leftover as above, for the old spend data signature
    ONYXKEYS.LEGACY_SPEND_DATA_SIGNATURE,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- same leftover as above, for the old expense navigation list
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- same leftover as above, for the old expense navigation list
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- same leftover as above, for the old expense navigation list
    ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
]);

// Insights explanations cached by older app versions can contain private spending details.
const LEGACY_INSIGHTS_EXPLANATION_KEY_PREFIX = 'insightsExplanation_';

const collectionKeysToRemove = new Set<string>([
    ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH,
    ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_USER_FILTERS_STATE,
    LEGACY_INSIGHTS_EXPLANATION_KEY_PREFIX,
]);

// ============================================================
// 2. KEYS WITH EXPORT RULES - keep some fields, mask the rest
// ============================================================
const ONYX_KEY_EXPORT_RULES: Record<string, ExportRule> = {
    // Software names are free text and can contain private information.
    [ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]: {
        allowList: ['integration'],
        maskList: ['name'],
    },
    [ONYXKEYS.SESSION]: {
        allowList: ['email', 'accountID', 'loading', 'creationDate', 'errors'],
        maskList: [],
    },
    [ONYXKEYS.STASHED_SESSION]: {
        allowList: ['email', 'accountID', 'loading', 'creationDate', 'errors'],
        maskList: [],
    },
    // Holds a full Session (authToken, encryptedAuthToken, supportAuthToken) preserved across imported
    // state, so it must be masked exactly like SESSION - otherwise the tokens leak into the export.
    [ONYXKEYS.PRESERVED_USER_SESSION]: {
        allowList: ['email', 'accountID', 'loading', 'creationDate', 'errors'],
        maskList: [],
    },
    // delegateAccessData holds live OldDot credentials (auth tokens, an auto-generated login and its
    // password). A rule masks them in both toggle states; maskFragileData only runs when masking is on and
    // would let a credential field pass through unless its exact name is in keysToMask.
    [ONYXKEYS.HYBRID_APP]: {
        allowList: [
            'useNewDotSignInPage',
            'readyToShowAuthScreens',
            'isSingleNewDotEntry',
            'loggedOutFromOldDot',
            'shouldRemoveDelegatedAccess',
            'closingReactNativeApp',
            'shouldUseNewPartnerName',
            'signingInWithSAML',
            'pressedTryNewExpensify',
            'transitionStartTimestamp',
            'isDelegateAccess',
            'oldDotCurrentAccountID',
        ],
        maskList: ['oldDotCurrentUserEmail', 'oldDotCurrentAuthToken', 'oldDotCurrentEncryptedAuthToken', 'oldDotAutoGeneratedLogin', 'oldDotAutoGeneratedPassword'],
    },
    [ONYXKEYS.CREDENTIALS]: {
        allowList: ['login', 'accountID'],
        maskList: [],
    },
    [ONYXKEYS.STASHED_CREDENTIALS]: {
        allowList: ['login', 'accountID'],
        maskList: [],
    },
    [ONYXKEYS.ACCOUNT]: {
        allowList: ['validated', 'isFromPublicDomain', 'isUsingExpensifyCard'],
        maskList: ['primaryLogin'],
    },
    // Holds a full Account preserved across imported state, so it must be masked exactly like ACCOUNT.
    [ONYXKEYS.PRESERVED_ACCOUNT]: {
        allowList: ['validated', 'isFromPublicDomain', 'isUsingExpensifyCard'],
        maskList: ['primaryLogin'],
    },
    [ONYXKEYS.PERSONAL_DETAILS_LIST]: {
        allowList: ['accountID', 'timezone', 'status', 'pronouns'],
        maskList: ['firstName', 'lastName', 'displayName', 'avatar', 'login'],
    },
    [ONYXKEYS.COLLECTION.REPORT]: {
        allowList: [
            'reportID',
            'type',
            'chatType',
            'lastActorAccountID',
            'participants',
            'pendingFields',
            'ownerAccountID',
            'stateNum',
            'statusNum',
            'isOwnPolicyExpenseChat',
            'participantAccountIDs',
            'created',
            'lastReadTime',
            'lastVisibleActionCreated',
            'lastMentionedTime',
            'isPinned',
            'hasOutstandingChildRequest',
            'hasOutstandingChildTask',
            'parentReportID',
            'parentReportActionID',
            'lastReadSequenceNumber',
            'lastVisibleActionLastModified',
            'chatReportID',
            'iouReportID',
            'currency',
            'managerID',
            'policyID',
            'visibility',
            'writeCapability',
            'invoiceReceiver',
            'messageKey',
            'icon',
            'actorAccountID',
            'etaKey',
            'dateTime',
            'requiredDepositCurrency',
        ],
        maskList: ['reportName', 'description', 'ownerAccountID', 'managerID', 'lastMessageText', 'lastMessageHtml', 'actorEmail'],
    },
    [ONYXKEYS.COLLECTION.TRANSACTION]: {
        allowList: ['transactionID', 'reportID', 'created', 'category', 'tag', 'billable'],
        maskList: ['merchant', 'description', 'comment'],
    },
    [ONYXKEYS.COLLECTION.POLICY]: {
        allowList: ['id', 'type', 'role', 'outputCurrency', 'areCategoriesEnabled', 'areTagsEnabled'],
        maskList: ['name', 'avatar'],
    },
    // Vendor names can reveal a workspace's suppliers, so keep the collection structure but mask names in exports.
    [ONYXKEYS.COLLECTION.POLICY_VENDORS]: {
        allowList: ['externalID', 'enabled', 'origin'],
        maskList: ['name'],
    },
    // These are other members' bank details, so mask them in exports.
    [ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS]: {
        allowList: [],
        maskList: ['bankName', 'bankAccountLastFour'],
    },
    [ONYXKEYS.USER_WALLET]: {
        allowList: ['currentBalance', 'availableBalance', 'tierName'],
        maskList: [],
    },
    [ONYXKEYS.BANK_ACCOUNT_LIST]: {
        allowList: ['accountType', 'currency'],
        maskList: ['accountNumber', 'routingNumber', 'addressName'],
    },
    [ONYXKEYS.CARD_LIST]: {
        allowList: ['accountID', 'bank', 'isVirtual', 'cardID'],
        maskList: ['lastFourPAN', 'nameOnCard'],
    },
    // A parked edit holds the comment the author typed and the message it replaces. maskFragileData only blanks
    // `text` and `html` under a reportActions key, so without a rule both would be exported verbatim, and a rule
    // also covers the export taken with fragile-data masking turned off.
    [ONYXKEYS.DEFERRED_ATTACHMENT_EDITS]: {
        allowList: ['reportID', 'currentUserAccountID', 'isOriginalReportArchived'],
        maskList: ['textForNewComment', 'currentUserLogin'],
    },
};

// ============================================================
// 3. SAFE KEYS - exported as-is, no masking
//    Only add a key here once you're sure it holds no personal data.
// ============================================================
const safeOnyxKeys = new Set<string>([
    ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS,
    ONYXKEYS.ACCOUNT_MANAGER_REPORT_ID,
    ONYXKEYS.ACTIVE_CLIENTS,
    ONYXKEYS.ACTIVE_SERVER,
    ONYXKEYS.AGENT_RULE_SUGGESTIONS,
    ONYXKEYS.AGENT_TEMPLATES,
    ONYXKEYS.APP_DATA_REFRESH_ID,
    ONYXKEYS.APP_REVIEW_LAST_PROMPT,
    ONYXKEYS.ARE_AGENTS_LOADED,
    ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED,
    ONYXKEYS.BETAS,
    ONYXKEYS.BETA_CONFIGURATION,
    ONYXKEYS.BETA_OVERRIDES,
    ONYXKEYS.BILLING_TAKEOVER_POLICIES,
    ONYXKEYS.CACHED_PDF_PATHS,
    ONYXKEYS.CARD_SUPPORTED_COUNTRIES,
    ONYXKEYS.COLLECTION.CONCIERGE_PENDING_FOLLOWUP_LIST,
    ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS,
    ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS,
    ONYXKEYS.COLLECTION.DOWNLOAD,
    ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA,
    ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION,
    ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID,
    ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION,
    ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION,
    ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED,
    ONYXKEYS.COLLECTION.LAST_SELECTED_FEED,
    ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME,
    ONYXKEYS.COLLECTION.NVP_PREFERRED_REPORT_SUBMISSION_METHOD,
    ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT,
    ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED,
    ONYXKEYS.COLLECTION.POLICY_MERGE_ATS_INITIAL_SYNC_MODAL_SHOWN,
    ONYXKEYS.COLLECTION.POLICY_MERGE_HR_INITIAL_SYNC_MODAL_SHOWN,
    ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING,
    ONYXKEYS.COLLECTION.RAM_ONLY_CARD_WALLET_STATUS,
    ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT,
    ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS,
    ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES,
    ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_RECEIPT_PARTNERS,
    ONYXKEYS.COLLECTION.RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_RECEIPT_TRANSLATION_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE,
    ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS,
    ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_PAGINATION,
    ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES,
    ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE,
    ONYXKEYS.COLLECTION.REPORT_METADATA,
    ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE,
    ONYXKEYS.COLLECTION.REPORT_PRE_MOUNTED_DRAFT,
    ONYXKEYS.COLLECTION.REPORT_UPCOMING_STEPS,
    ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM,
    ONYXKEYS.COLLECTION.SELECTED_DISTANCE_REQUEST_TAB,
    ONYXKEYS.COLLECTION.SELECTED_TAB,
    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
    ONYXKEYS.COLLECTION.SKIP_CONFIRMATION,
    ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION,
    ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION,
    ONYXKEYS.COLLECTION.TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID,
    ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION,
    ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION,
    ONYXKEYS.CONCIERGE_REPORT_ID,
    ONYXKEYS.CONCIERGE_THINKING_KICKOFF,
    ONYXKEYS.COPY_POLICY_SETTINGS,
    ONYXKEYS.CURRENCY_LIST,
    ONYXKEYS.CURRENT_DATE,
    ONYXKEYS.DOMAIN_GROUP_CREATE_PREFERRED_POLICY_ID,
    ONYXKEYS.EARLY_RENEWAL_OFFER_ELIGIBILITY,
    ONYXKEYS.EXPENSIFY_CARD_STATEMENT,
    ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION,
    ONYXKEYS.FULLSCREEN_VISIBILITY,
    ONYXKEYS.GOVERNMENT_MILEAGE_RATES,
    ONYXKEYS.HAS_DENIED_CONTACT_IMPORT_PROMPT,
    ONYXKEYS.HAS_LOADED_APP,
    ONYXKEYS.HAS_MORE_OUTSTANDING_REPORTS_RESULTS,
    ONYXKEYS.HAS_MORE_UNREPORTED_TRANSACTIONS_RESULTS,
    ONYXKEYS.HAS_NON_PERSONAL_POLICY,
    ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE,
    ONYXKEYS.INPUT_FOCUSED,
    ONYXKEYS.IS_CHANGING_TO_NEW_BANK_ACCOUNT,
    ONYXKEYS.IS_COMING_FROM_GLOBAL_REIMBURSEMENTS_FLOW,
    ONYXKEYS.IS_DEBUG_MODE_ENABLED,
    ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN,
    ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS,
    ONYXKEYS.IS_LOADING_AGENT_TEMPLATES,
    ONYXKEYS.IS_LOADING_APP,
    ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE,
    ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE,
    ONYXKEYS.IS_LOADING_OUTSTANDING_REPORTS,
    ONYXKEYS.IS_LOADING_PAYMENT_METHODS,
    ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW,
    ONYXKEYS.IS_LOADING_REPORT_DATA,
    ONYXKEYS.IS_LOADING_REUSABLE_DISTANCE_ROUTES,
    ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS,
    ONYXKEYS.IS_LOADING_SUBSCRIPTION_DATA,
    ONYXKEYS.IS_LOADING_UNREPORTED_TRANSACTIONS,
    ONYXKEYS.IS_OPEN_APP_FAILURE_MODAL_OPEN,
    ONYXKEYS.IS_PENDING_UPDATE_PERSONAL_KARMA,
    ONYXKEYS.IS_PLAID_DISABLED,
    ONYXKEYS.IS_RECEIPT_ENHANCEMENT_ENABLED,
    ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED,
    ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED,
    ONYXKEYS.IS_SENTRY_DEBUG_ENABLED,
    ONYXKEYS.IS_SENTRY_SEND_ENABLED,
    ONYXKEYS.IS_SWITCHING_TO_DELEGATOR,
    ONYXKEYS.IS_USING_IMPORTED_STATE,
    ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID,
    ONYXKEYS.LAST_EXPORT_METHOD,
    ONYXKEYS.LAST_FULL_RECONNECT_TIME,
    ONYXKEYS.LAST_MEASURED_DATABASE_SIZE,
    ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID,
    ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS,
    ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS,
    ONYXKEYS.MAX_CANVAS_AREA,
    ONYXKEYS.MAX_CANVAS_HEIGHT,
    ONYXKEYS.MAX_CANVAS_WIDTH,
    ONYXKEYS.NETWORK,
    ONYXKEYS.NEW_AGENT_TEMPLATE,
    ONYXKEYS.NVP_ACCOUNTING_INTEGRATION_WAITLIST,
    ONYXKEYS.NVP_ACTIVE_POLICY_ID,
    ONYXKEYS.NVP_APP_REVIEW,
    ONYXKEYS.NVP_BLOCKED_FROM_CHAT,
    ONYXKEYS.NVP_BLOCKED_FROM_CONCIERGE,
    ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS,
    ONYXKEYS.NVP_CHRONOS_TIME_TRACKING,
    ONYXKEYS.NVP_DISMISSED_ASAP_SUBMIT_EXPLANATION,
    ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION,
    ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING,
    ONYXKEYS.NVP_DISMISSED_REFERRAL_BANNERS,
    ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION,
    ONYXKEYS.NVP_DISMISSED_TRIAL_PAYMENT_REMINDER,
    ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED,
    ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST,
    ONYXKEYS.NVP_GREENHOUSE_WAITLIST,
    ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH,
    ONYXKEYS.NVP_HAS_SEEN_FOR_YOU_TODO,
    ONYXKEYS.NVP_HAS_SEEN_TRACK_TRAINING,
    ONYXKEYS.NVP_HOME_SELECTED_INSIGHT,
    ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY,
    ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY,
    ONYXKEYS.NVP_LAST_ANDROID_LOGIN,
    ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW,
    ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE,
    ONYXKEYS.NVP_LAST_ECASH_ANDROID_LOGIN,
    ONYXKEYS.NVP_LAST_ECASH_IOS_LOGIN,
    ONYXKEYS.NVP_LAST_IPHONE_LOGIN,
    ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT,
    ONYXKEYS.NVP_MUTED_PLATFORMS,
    ONYXKEYS.NVP_ODOO_WAITLIST,
    ONYXKEYS.NVP_ONBOARDING,
    ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT,
    ONYXKEYS.NVP_PERSONAL_OFFSETS,
    ONYXKEYS.NVP_PREFERRED_LOCALE,
    ONYXKEYS.NVP_PRIORITY_MODE,
    ONYXKEYS.NVP_PRIVATE_GRANDFATHERED_FREE,
    ONYXKEYS.NVP_PRIVATE_LOCK_ACCOUNT_DETAILS,
    ONYXKEYS.NVP_PRIVATE_MANUAL_TEAM_2025_PRICING,
    ONYXKEYS.NVP_PRIVATE_TAX_EXEMPT,
    ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE,
    ONYXKEYS.NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE,
    ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS,
    ONYXKEYS.NVP_REPORT_LAYOUT_GROUP_BY,
    ONYXKEYS.NVP_SEARCH_SIDEBAR,
    ONYXKEYS.NVP_SEEN_NEW_USER_MODAL,
    ONYXKEYS.NVP_SIDE_PANEL,
    ONYXKEYS.NVP_SUBMIT_MIGRATION_MODAL_SHOWN,
    ONYXKEYS.NVP_TRY_FOCUS_MODE,
    ONYXKEYS.NVP_TRY_NEW_DOT,
    ONYXKEYS.ONBOARDING_ACCOUNTING_ENABLED,
    ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID,
    ONYXKEYS.ONBOARDING_COMPANY_SIZE,
    ONYXKEYS.ONBOARDING_CUSTOM_CHOICES,
    ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY,
    ONYXKEYS.ONBOARDING_INTERESTED_FEATURES_MAP,
    ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY,
    ONYXKEYS.ONBOARDING_POLICY_ID,
    ONYXKEYS.ONBOARDING_PURPOSE_SELECTED,
    ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION,
    ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING,
    ONYXKEYS.PERSONAL_POLICY_ID,
    ONYXKEYS.PLAID_CURRENT_EVENT,
    ONYXKEYS.POLICY_OWNERSHIP_CHANGE_CHECKS,
    ONYXKEYS.POLICY_ROOMS_METADATA,
    ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE,
    ONYXKEYS.PREFERRED_THEME,
    ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING,
    ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID,
    ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS,
    ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA,
    ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW,
    ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN,
    ONYXKEYS.RAM_ONLY_IS_CHECKING_PENDING_WALLET_APPROVAL,
    ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM,
    ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP,
    ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA,
    ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED,
    ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS,
    ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS,
    ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED,
    ONYXKEYS.RAM_ONLY_MEMBERS_NEED_CATEGORY_MODAL,
    ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION,
    ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE,
    ONYXKEYS.RAM_ONLY_MODAL,
    ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS,
    ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES,
    ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH,
    ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS,
    ONYXKEYS.RAM_ONLY_UPDATE_REQUIRED,
    ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS,
    ONYXKEYS.RAM_ONLY_WISE_INTRO_READ_BANK_ACCOUNT_ID,
    ONYXKEYS.RAM_ONLY_WISE_ONBOARDING_PENDING_SAVES,
    ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED,
    ONYXKEYS.REIMBURSEMENT_ACCOUNT_OPTION_PRESSED,
    ONYXKEYS.REIMBURSEMENT_ACCOUNT_WORKSPACE_ID,
    ONYXKEYS.REPORT_LAST_VISIT_TIMES,
    ONYXKEYS.RESET_REQUIRED,
    ONYXKEYS.ROOM_ID_HIGHLIGHT_ON_ROOMS_PAGE,
    ONYXKEYS.SEARCH_CONTEXT,
    ONYXKEYS.SEARCH_MERGE_REPORT_IDS,
    ONYXKEYS.SEARCH_SNAPSHOT_ACCESS,
    ONYXKEYS.SELF_DM_REPORT_ID,
    ONYXKEYS.SENTRY_DEBUG_HIGHLIGHTED_SPAN_OPS,
    ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING,
    ONYXKEYS.SHOULD_HIDE_ENVIRONMENT_BADGE,
    ONYXKEYS.SHOULD_MASK_ONYX_STATE,
    ONYXKEYS.SHOULD_SHOW_BRANCH_NAME_IN_TITLE,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key is still on device until the migration drains it, so it stays in the safe-to-export set
    ONYXKEYS.SHOULD_USE_STAGING_SERVER,
    ONYXKEYS.SIDE_PANEL_WIDTH,
    ONYXKEYS.SIGN_IN_HIGH_CONTRAST_INTENT,
    ONYXKEYS.SINGLE_RHP_WIDTH,
    ONYXKEYS.STATUS_DRAFT_CUSTOM_CLEAR_AFTER_DATE,
    ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED,
    ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_PENDING,
    ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL,
    ONYXKEYS.SUBSCRIPTION_VERIFY_SETUP_INTENT_PENDING,
    ONYXKEYS.TABLE_COLUMN_WIDTHS,
    ONYXKEYS.TRAVEL_BILLING_STATEMENT,
    ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE,
    ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES,
    ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT,
    ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_SOURCE,
    ONYXKEYS.VIEWING_PUBLIC_ROOM_REPORT_ID,
    ONYXKEYS.WISE_ONBOARDING_UNSAVED_PAGES,
]);

// ============================================================
// 4. KEYS HANDLED BY maskFragileData - the default treatment
//    Nothing reads this list at runtime. It exists so the coverage test can tell a key that
//    belongs here apart from one that nobody has categorized yet.
// ============================================================
const onyxKeysToMaskFragileData = new Set<string>([
    ONYXKEYS.ADD_NEW_COMPANY_CARD,
    ONYXKEYS.ADD_NEW_PERSONAL_CARD,
    ONYXKEYS.APPROVAL_WORKFLOW,
    ONYXKEYS.ASSIGN_CARD,
    ONYXKEYS.BILLING_RECEIPT_DETAILS,
    ONYXKEYS.BLOCKED_ROLE_CHANGE,
    ONYXKEYS.COLLECTION.AGENT,
    ONYXKEYS.COLLECTION.ATTACHMENT,
    ONYXKEYS.COLLECTION.BANK_ACCOUNT_SHARE_DETAILS,
    ONYXKEYS.COLLECTION.BULK_ACTION,
    ONYXKEYS.COLLECTION.DEPRECATED_POLICY_MEMBER_LIST,
    ONYXKEYS.COLLECTION.DOMAIN,
    ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUEST,
    ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW,
    ONYXKEYS.COLLECTION.DOMAIN_ERRORS,
    ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS,
    ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD,
    ONYXKEYS.COLLECTION.INSIGHTS,
    ONYXKEYS.COLLECTION.INSIGHTS_DETAILS,
    ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS,
    ONYXKEYS.COLLECTION.MERGE_TRANSACTION,
    ONYXKEYS.COLLECTION.NVP_EXPENSIFY_ON_CARD_WAITLIST,
    ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED,
    ONYXKEYS.COLLECTION.PASSKEY_CREDENTIALS,
    ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE,
    ONYXKEYS.COLLECTION.POLICY_CATEGORIES,
    ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT,
    ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS,
    ONYXKEYS.COLLECTION.POLICY_DRAFTS,
    ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER,
    ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES,
    ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS,
    ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS,
    ONYXKEYS.COLLECTION.POLICY_TAGS,
    ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS,
    ONYXKEYS.COLLECTION.PRIVATE_NOTES_DRAFT,
    ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD,
    ONYXKEYS.COLLECTION.RECEIPT_TRANSLATIONS,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS,
    ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS,
    ONYXKEYS.COLLECTION.REPORT_DRAFT,
    ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT,
    ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS,
    ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING,
    ONYXKEYS.COLLECTION.RULE,
    ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION,
    ONYXKEYS.COLLECTION.SAML_METADATA,
    ONYXKEYS.COLLECTION.SHARED_NVP_AGENT_PROMPT,
    ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER,
    ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP,
    ONYXKEYS.COLLECTION.SNAPSHOT,
    ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT,
    ONYXKEYS.COLLECTION.TRANSACTION_BACKUP,
    ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
    ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS,
    ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MESSAGE_DRAFT,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT,
    ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT,
    ONYXKEYS.CONCIERGE_PROMPT_DRAFT,
    ONYXKEYS.CORPAY_FIELDS,
    ONYXKEYS.CORPAY_ONBOARDING_FIELDS,
    ONYXKEYS.COUNTRY,
    ONYXKEYS.COUNTRY_CODE,
    ONYXKEYS.CUSTOM_STATUS_DRAFT,
    ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE,
    ONYXKEYS.DEVICE_ID,
    ONYXKEYS.DUPLICATE_WORKSPACE,
    // Holds the merchants and descriptions the user typed
    ONYXKEYS.EXPENSE_TABLE_EDIT,
    ONYXKEYS.FREQUENTLY_USED_EMOJIS,
    ONYXKEYS.FUND_LIST,
    ONYXKEYS.GENERATED_RULE,
    ONYXKEYS.GPS_DRAFT_DETAILS,
    ONYXKEYS.IMPORTED_SPREADSHEET,
    ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA,
    ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK,
    ONYXKEYS.JOINABLE_POLICIES,
    // Store a route, and React Navigation leaves "@" as-is in path params, so routes like
    // settings/security/delegate/:login keep a real email in the string
    ONYXKEYS.LAST_ROUTE,
    ONYXKEYS.LAST_VISITED_PATH,
    ONYXKEYS.LOGINS,
    ONYXKEYS.MARKETING_ATTRIBUTION,
    ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS,
    ONYXKEYS.NEW_GROUP_CHAT_DRAFT,
    ONYXKEYS.NVP_BILLING_FUND_ID,
    ONYXKEYS.NVP_CSV_EXPORT_LAYOUTS,
    ONYXKEYS.NVP_EXPENSE_RULES,
    ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES,
    ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL,
    ONYXKEYS.NVP_INBOX_TAB,
    ONYXKEYS.NVP_INTEGRATION_SERVER_EXPORT_TEMPLATES,
    ONYXKEYS.NVP_INTRO_SELECTED,
    ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL,
    ONYXKEYS.NVP_LAST_PAYMENT_METHOD,
    ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES,
    ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
    ONYXKEYS.NVP_PRIVATE_CANCELLATION_DETAILS,
    ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE,
    ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE,
    ONYXKEYS.NVP_PRIVATE_FREEBIE_CREDITS,
    // Holds the connected Gmail address
    ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS,
    ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
    ONYXKEYS.NVP_PRIVATE_OWNER_TRAVEL_BILLING_GRACE_PERIOD_END,
    ONYXKEYS.NVP_PRIVATE_PROMO_CODE,
    ONYXKEYS.NVP_PRIVATE_PROMO_CODE_VALID_BILLING_CYCLES,
    ONYXKEYS.NVP_PRIVATE_PROMO_DISCOUNT,
    ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION,
    ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE,
    ONYXKEYS.NVP_RECENT_ATTENDEES,
    ONYXKEYS.NVP_RECENT_WAYPOINTS,
    ONYXKEYS.NVP_REPORT_LAYOUT_OPTION,
    ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST,
    ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW,
    ONYXKEYS.NVP_TRAVEL_SETTINGS,
    ONYXKEYS.ODOMETER_DRAFT,
    // Same as LAST_VISITED_PATH above, just limited to onboarding routes
    ONYXKEYS.ONBOARDING_LAST_VISITED_PATH,
    ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL,
    ONYXKEYS.ONYX_UPDATES_FROM_SERVER,
    ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT,
    ONYXKEYS.PENDING_CONTACT_ACTION,
    ONYXKEYS.PENDING_SELF_COPILOT_REMOVAL,
    ONYXKEYS.PERSISTED_ONGOING_REQUESTS,
    ONYXKEYS.PERSISTED_REQUESTS,
    ONYXKEYS.PERSONAL_BANK_ACCOUNT,
    ONYXKEYS.PLAID_DATA,
    ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
    ONYXKEYS.PURCHASES,
    ONYXKEYS.PURCHASE_LIST,
    ONYXKEYS.QUEUE_FLUSHED_DATA,
    ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE,
    // Holds report names, which often include the submitter's name
    ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL,
    ONYXKEYS.RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER,
    ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA,
    ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA,
    ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA,
    // Holds a raw route, and a search route can carry an unencoded email in its "name" param
    ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL,
    ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS,
    ONYXKEYS.RAM_ONLY_WALLET_ONFIDO,
    ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT,
    ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT,
    ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE,
    ONYXKEYS.RECENTLY_USED_CURRENCIES,
    ONYXKEYS.RECENTLY_USED_REPORT_FIELDS,
    ONYXKEYS.RECENT_SEARCHES,
    ONYXKEYS.REIMBURSEMENT_ACCOUNT,
    ONYXKEYS.REIMBURSEMENT_ACCOUNT_BACKUP,
    ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY,
    ONYXKEYS.REQUESTS_KEPT_ON_SAML_SIGN_OUT,
    ONYXKEYS.REUSABLE_DISTANCE_ROUTES,
    ONYXKEYS.REVIEW_DUPLICATES,
    ONYXKEYS.ROOM_MEMBERS_USER_SEARCH_PHRASE,
    ONYXKEYS.SAVED_SEARCHES,
    ONYXKEYS.SCHEDULE_CALL_DRAFT,
    ONYXKEYS.SCREEN_SHARE_REQUEST,
    ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED,
    ONYXKEYS.SEARCH_FILTERS,
    ONYXKEYS.SEARCH_FOOTER_CONVERSION,
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key is still on device until the migration drains it
    ONYXKEYS.SEARCH_QUERY_BY_HASH,
    ONYXKEYS.SHARE_BANK_ACCOUNT,
    ONYXKEYS.SHARE_TEMP_FILE,
    ONYXKEYS.SHARE_UNKNOWN_USER_DETAILS,
    ONYXKEYS.SUPPORTAL_PERMISSION_DENIED,
    ONYXKEYS.TASK,
    ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW,
    ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW,
    ONYXKEYS.TRAVEL_PROVISIONING,
    ONYXKEYS.UNSHARE_BANK_ACCOUNT,
    ONYXKEYS.USER_LOCATION,
    ONYXKEYS.USER_METADATA,
    ONYXKEYS.VALIDATED_FILE_OBJECT,
    ONYXKEYS.VALIDATE_ACTION_CODE,
    ONYXKEYS.VERIFY_3DS_SUBSCRIPTION,
    ONYXKEYS.WALLET_ADDITIONAL_DETAILS,
    ONYXKEYS.WALLET_STATEMENT,
    ONYXKEYS.WALLET_TERMS,
    ONYXKEYS.WALLET_TRANSFER,
    ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS,
]);

// ============================================================
// Masking helpers
// ============================================================
const BENEFICIAL_OWNER_KEY_PREFIX = `${CONST.BANK_ACCOUNT.BENEFICIAL_OWNER_INFO_STEP.BENEFICIAL_OWNER_DATA.PREFIX}_`;

const keysToMask = new Set([
    'accessSecret',
    'accessToken',
    'accessTokenSecret',
    'access_token',
    'accountNumber',
    'addressCity',
    'addressName',
    'addressStreet',
    'addressZipCode',
    'apiKey',
    'apiSecret',
    'assetReportToken',
    'asset_report_token',
    'authToken',
    'avatar',
    'avatarURL',
    'bank',
    'cardCVV',
    'cardName',
    'cardNumber',
    'childReportName',
    'city',
    'clientSecret',
    'client_secret',
    'comment',
    'companyTaxID',
    'description',
    'displayName',
    'dob',
    'edits',
    'encryptedAuthToken',
    'firstName',
    'googleOpaquePaymentCard',
    'idToken',
    'intacctPassword',
    'lastMessageHtml',
    'lastMessageText',
    'lastName',
    'legalFirstName',
    'legalLastName',
    'merchant',
    'modifiedMerchant',
    'name',
    'nameOnAccount',
    'names',
    'netSuiteTokenID',
    'netSuiteTokenSecret',
    'oldAccessToken',
    'oldAssetReportToken',
    'oldPolicyName',
    'opaquePaymentCard',
    'owner',
    'password',
    'phoneNumber',
    'plaidAccessToken',
    'plaidAccountID',
    'plaidAssetReportToken',
    'plaidLinkToken',
    'policyAvatar',
    'policyName',
    'primaryLogin',
    'privateKey',
    'publicToken',
    'public_token',
    'refreshToken',
    'refresh_token',
    'reportName',
    'routingNumber',
    'secret',
    'secureKey',
    'securityCode',
    'serverSessionID',
    'source',
    'ssn',
    'ssnLast4',
    'state',
    'street',
    'supportAuthToken',
    'taxID',
    'taxIDEINNumber',
    'title',
    'token',
    'tokenID',
    'tokenSecret',
    'twoFactorAuthCode',
    'validateCode',
    'walletProvisioningToken',
    'zip',
    'zipCode',
]);

const amountKeysToRandomize = new Set(['amount', 'modifiedAmount', 'originalAmount', 'total', 'unheldTotal', 'unheldNonReimbursableTotal', 'nonReimbursableTotal']);

const nodesToFullyMask = new Set(['reservationList']);

const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

const getRandomLetter = () => String.fromCharCode(97 + Math.floor(Math.random() * 26));

function getRandomString(length: number): string {
    let result = '';
    for (let i = 0; i < length; i++) {
        result += getRandomLetter();
    }
    return result;
}

function maskValuePreservingLength(value: unknown) {
    if (typeof value !== 'string') {
        return MASKING_PATTERN;
    }

    return getRandomString(value.length);
}

function randomizeAmount(amount: number): number {
    if (!Number.isFinite(amount)) {
        return 0;
    }
    const randomizedValue = Math.floor(Math.random() * 999999) + 1;
    return amount < 0 ? -randomizedValue : randomizedValue;
}

function stringContainsEmail(text: string) {
    return emailRegex.test(text);
}

function extractEmail(text: string) {
    const match = text.match(emailRegex);
    return match ? match[0] : null; // Return the email if found, otherwise null
}

const randomizeEmail = (email: string): string => {
    const [localPart, domain] = email.split('@');
    const [domainName, tld] = domain.split('.');

    const randomizePart = (part: string) => [...part].map((c) => (/[a-zA-Z0-9]/.test(c) ? getRandomLetter() : c)).join('');
    const randomLocal = randomizePart(localPart);
    const randomDomain = randomizePart(domainName);

    return `${randomLocal}@${randomDomain}.${tld}`;
};

function replaceEmailInString(text: string, emailReplacement: string) {
    return text.replace(emailRegex, emailReplacement);
}

const isDateValue = (value: unknown): boolean => {
    if (typeof value !== 'string') {
        return false;
    }

    const datePatterns = [
        /^\d{4}-\d{2}-\d{2}/, // ISO date
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/, // ISO datetime
    ];
    return datePatterns.some((pattern) => pattern.test(value));
};

const getCurrentDate = (): string => {
    return new Date().toISOString();
};

const processOnyxKeyWithRule = (key: string, data: unknown, rule: ExportRule): unknown => {
    if (data === null || data === undefined) {
        return data;
    }

    if (Array.isArray(data)) {
        return data.map((item: unknown) => (typeof item === 'object' ? processOnyxKeyWithRule(key, item, rule) : item));
    }

    if (isRecord(data)) {
        const processedData: Record<string, unknown> = {};

        for (const fieldKey of Object.keys(data)) {
            const fieldValue = data[fieldKey];

            if (rule.maskList.includes(fieldKey)) {
                processedData[fieldKey] = maskValuePreservingLength(fieldValue);
            } else if (rule.allowList.includes(fieldKey)) {
                processedData[fieldKey] = fieldValue;
            } else if (typeof fieldValue === 'object' && fieldValue !== null) {
                // If it's an object and not in allowList/maskList, recursively process it
                processedData[fieldKey] = processOnyxKeyWithRule(key, fieldValue, rule);
            } else if (typeof fieldValue === 'number') {
                processedData[fieldKey] = randomizeAmount(fieldValue);
            } else if (typeof fieldValue === 'string' && isDateValue(fieldValue)) {
                processedData[fieldKey] = getCurrentDate();
            } else if (typeof fieldValue === 'string') {
                processedData[fieldKey] = maskValuePreservingLength(fieldValue);
            } else {
                // Default: redact to '***' for anything else
                processedData[fieldKey] = MASKING_PATTERN;
            }
        }

        return processedData;
    }

    return data;
};

const maskEmail = (email: string, emailMap: Map<string, string>) => {
    let maskedEmail = emailMap.get(email);
    if (maskedEmail === undefined) {
        maskedEmail = randomizeEmail(email);
        emailMap.set(email, maskedEmail);
    }
    return maskedEmail;
};

const isMaskableNode = (value: unknown): value is Record<string, unknown> | readonly unknown[] | null => value === null || Array.isArray(value) || isRecord(value);

/**
 * Queued requests carry copies of Onyx updates, so an update to a key we never export has to be dropped from them too.
 */
function isUpdateToRemovedKey(item: unknown): boolean {
    const removedKeys: ReadonlySet<unknown> = onyxKeysToRemove;
    return isRecord(item) && 'onyxMethod' in item && removedKeys.has(item.key);
}

/**
 * Beneficial owner form fields are stored as `beneficialOwner_<ownerID>_<fieldName>`, so they only match keysToMask by their field name.
 */
function getFieldNameToMask(key: string): string {
    if (!key.startsWith(BENEFICIAL_OWNER_KEY_PREFIX)) {
        return key;
    }
    return key.split('_').at(-1) ?? key;
}

function maskFragileData(data: Record<string, unknown>, emailMap: Map<string, string>, parentKey?: string): Record<string, unknown>;
function maskFragileData(data: Record<string, unknown> | readonly unknown[] | null, emailMap: Map<string, string>, parentKey?: string): Record<string, unknown> | unknown[] | null;
function maskFragileData(data: Record<string, unknown> | readonly unknown[] | null, emailMap: Map<string, string>, parentKey?: string): Record<string, unknown> | unknown[] | null {
    if (data === null) {
        return data;
    }

    if (!isRecord(data)) {
        return data
            .filter((item) => !isUpdateToRemovedKey(item))
            .map((item): unknown => {
                if (typeof item === 'string' && Str.isValidEmail(item)) {
                    return maskEmail(item, emailMap);
                }
                return isMaskableNode(item) ? maskFragileData(item, emailMap, parentKey) : item;
            });
    }

    const maskedData: OnyxState = {};

    for (const sourceKey of Object.keys(data)) {
        if (!Object.prototype.hasOwnProperty.call(data, sourceKey)) {
            continue;
        }

        // Read value from source using the original key
        const value = data[sourceKey];

        // Determine the destination key - mask it if it's an email
        // (e.g., in loginList where email addresses are used as object keys)
        const destinationKey = Str.isValidEmail(sourceKey) ? maskEmail(sourceKey, emailMap) : sourceKey;

        // Skip values that are already masked as MASKING_PATTERN
        if (value === MASKING_PATTERN) {
            maskedData[destinationKey] = value;
            continue;
        }

        // Handle collection nodes (reportActions, reports, transactions)
        if (sourceKey.startsWith(ONYXKEYS.COLLECTION.REPORT_ACTIONS) && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, sourceKey);
        } else if (sourceKey.startsWith(ONYXKEYS.COLLECTION.REPORT) && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, sourceKey);
        } else if (sourceKey.startsWith(ONYXKEYS.COLLECTION.TRANSACTION) && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, sourceKey);
        } else if (amountKeysToRandomize.has(sourceKey) && typeof value === 'number') {
            maskedData[destinationKey] = randomizeAmount(value);
            // Handle expensify_text_title masking
        } else if (parentKey === 'expensify_text_title' && sourceKey === 'value' && typeof value === 'string') {
            maskedData[destinationKey] = maskValuePreservingLength(value);
        } else if (sourceKey === 'expensify_text_title' && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, 'expensify_text_title');
            // Handle nodes that need full masking
        } else if (nodesToFullyMask.has(sourceKey) && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, sourceKey);
        } else if (parentKey && nodesToFullyMask.has(parentKey) && typeof value === 'string' && isDateValue(value)) {
            maskedData[destinationKey] = getCurrentDate();
        } else if (parentKey && nodesToFullyMask.has(parentKey) && typeof value === 'string') {
            maskedData[destinationKey] = maskValuePreservingLength(value);
        } else if (parentKey && nodesToFullyMask.has(parentKey) && isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, parentKey);
        } else if (keysToMask.has(getFieldNameToMask(sourceKey))) {
            if (Array.isArray(value)) {
                maskedData[destinationKey] = value.map(() => MASKING_PATTERN);
            } else if (value === null || isRecord(value)) {
                // If the value is an object, don't mask it as a string - recursively process it
                maskedData[destinationKey] = maskFragileData(value, emailMap, sourceKey);
            } else {
                maskedData[destinationKey] = maskValuePreservingLength(value);
            }
        } else if (typeof value === 'string' && Str.isValidEmail(value)) {
            maskedData[destinationKey] = maskEmail(value, emailMap);
        } else if (typeof value === 'string' && stringContainsEmail(value)) {
            maskedData[destinationKey] = replaceEmailInString(value, maskEmail(extractEmail(value) ?? '', emailMap));
        } else if (parentKey && parentKey.includes(ONYXKEYS.COLLECTION.REPORT_ACTIONS) && (destinationKey === 'text' || destinationKey === 'html')) {
            maskedData[destinationKey] = MASKING_PATTERN;
        } else if (isMaskableNode(value)) {
            maskedData[destinationKey] = maskFragileData(value, emailMap, destinationKey.includes(ONYXKEYS.COLLECTION.REPORT_ACTIONS) ? destinationKey : parentKey);
        } else {
            maskedData[destinationKey] = value;
        }
    }

    return maskedData;
}

const removePrivateOnyxKeys = (onyxState: OnyxState): OnyxState => {
    const newState: OnyxState = {};
    const privateOnyxKeys: ReadonlySet<unknown> = onyxKeysToRemove;

    for (const key of Object.keys(onyxState)) {
        if (privateOnyxKeys.has(key)) {
            continue;
        }
        let isCollectionKeyToRemove = false;
        for (const prefix of collectionKeysToRemove) {
            if (key.startsWith(prefix)) {
                isCollectionKeyToRemove = true;
                break;
            }
        }
        if (isCollectionKeyToRemove) {
            continue;
        }
        newState[key] = onyxState[key];
    }

    return newState;
};

const maskOnyxState = (data: OnyxState, isMaskingFragileDataEnabled?: boolean): OnyxState => {
    const emailMap = new Map<string, string>();

    try {
        let onyxState = {...data};

        onyxState = removePrivateOnyxKeys(onyxState);

        const keysWithRules = new Set<string>();

        for (const key of Object.keys(onyxState)) {
            let ruleKey = key;
            const collectionKey = Object.values(ONYXKEYS.COLLECTION).find((cKey) => key.startsWith(cKey));
            if (collectionKey) {
                ruleKey = collectionKey;
            }

            const rule = ONYX_KEY_EXPORT_RULES[ruleKey];

            if (rule) {
                onyxState[key] = processOnyxKeyWithRule(key, onyxState[key], rule);
                keysWithRules.add(key);
            } else if (safeOnyxKeys.has(ruleKey)) {
                // Safe keys pass through without any masking
                keysWithRules.add(key);
            }
        }

        if (isMaskingFragileDataEnabled) {
            // Mask whatever wasn't already handled by a rule or marked safe
            const maskedState: OnyxState = {};
            for (const key of Object.keys(onyxState)) {
                if (keysWithRules.has(key)) {
                    maskedState[key] = onyxState[key];
                } else {
                    const masked = maskFragileData({[key]: onyxState[key]}, emailMap);
                    maskedState[key] = masked[key];
                }
            }
            onyxState = maskedState;
        }

        return onyxState;
    } finally {
        // Always clear the email map, even if an error occurred
        emailMap.clear();
    }
};

export {maskOnyxState, emailRegex, ONYX_KEY_EXPORT_RULES, onyxKeysToRemove, collectionKeysToRemove, safeOnyxKeys, onyxKeysToMaskFragileData, keysToMask};
