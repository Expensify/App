import type {ValueOf} from 'type-fest';

import type CONST from './CONST';
import type {OnboardingAccounting} from './CONST';
import type {TranslationPaths} from './languages/types';
import type {OnboardingFeatureMapItem} from './libs/actions/Welcome/OnboardingFeatures';
import type {OnboardingCompanySize} from './libs/actions/Welcome/OnboardingFlow';
import type Platform from './libs/getPlatform/types';
import type {TransactionThreadNavigationDescriptor} from './libs/TransactionThreadNavigationUtils';
import type * as FormTypes from './types/form';
import type * as OnyxTypes from './types/onyx';
import type DefaultP2PMileageRate from './types/onyx/DefaultP2PMileageRate';
import type {Attendee, DistanceExpenseType, Participant} from './types/onyx/IOU';
import type Onboarding from './types/onyx/Onboarding';
import type OnboardingAccountingDraft from './types/onyx/OnboardingAccountingDraft';
import type {AnyOnyxUpdate} from './types/onyx/Request';
import type {SavedCSVColumnLayoutList} from './types/onyx/SavedCSVColumnLayout';
import type {SearchDataTypes} from './types/onyx/SearchResults';
import type AssertTypesEqual from './types/utils/AssertTypesEqual';
import type DeepValueOf from './types/utils/DeepValueOf';

/**
 * This is a file containing constants for all the top level keys in our store
 */
const ONYXKEYS = {
    /** Holds information about the users account that is logging in */
    ACCOUNT: 'account',

    /** Holds the reportID for the report between the user and their account manager */
    ACCOUNT_MANAGER_REPORT_ID: 'accountManagerReportID',

    /** Holds an array of client IDs which is used for multi-tabs on web in order to know
     * which tab is the leader, and which ones are the followers */
    ACTIVE_CLIENTS: 'activeClients',

    /** Contains the default rate and unit to use for P2P distance expenses, based on the user's personal policy outputCurrency (default / report currency). */
    DEFAULT_P2P_MILEAGE_RATE: 'defaultP2PMileageRate',

    /** Government-published reference mileage rates, returned by OpenPolicyDistanceRatesPage */
    GOVERNMENT_MILEAGE_RATES: 'governmentMileageRates',

    /** A unique ID for the device */
    DEVICE_ID: 'deviceID',

    /** Boolean flag set whenever the sidebar has loaded */
    RAM_ONLY_IS_SIDEBAR_LOADED: 'isSidebarLoaded',

    /** True from app start until the splash screen hides, so the report attributes are not computed while the app starts */
    RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED: 'isReportAttributesComputeDeferred',

    /** Whether a semantic modal is covering the product marketing window in this app instance */
    RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED: 'isProductMarketingWindowCovered',

    /** Accounts that went through onboarding in this app runtime, used to hide the trial reminder until the next session */
    RAM_ONLY_TRIAL_REMINDER_FIRST_SESSION_ACCOUNT_IDS: 'trialReminderFirstSessionAccountIDs',

    /** Whether the current user can claim or nudge a billing owner about the Early Renewal 2027 offer */
    EARLY_RENEWAL_OFFER_ELIGIBILITY: 'earlyRenewalOfferEligibility',

    /** Boolean flag set whenever we are searching for reports in the server */
    RAM_ONLY_IS_SEARCHING_FOR_REPORTS: 'isSearchingForReports',

    /** Whether a page of Concierge conversations is loading */
    RAM_ONLY_IS_LOADING_CONCIERGE_THREADS: 'isLoadingConciergeThreads',

    /** Whether the reimbursement countries needed by the collect deposit account flow are still loading */
    RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP: 'isLoadingDepositAccountSetup',

    /** The Wise onboarding page saves still running, by save ID. RAM-only, since a page with an SSN skips the queue, so its save ends when the app closes and must not keep the flow saving after a reload. */
    RAM_ONLY_WISE_ONBOARDING_PENDING_SAVES: 'wiseOnboardingPendingSaves',

    /**
     * The Wise onboarding pages that have not saved yet. They are kept apart from the reimbursement account, since the server replaces that key each time
     * the page reads it, which would drop the marks. They are kept on disk, like the draft they describe.
     */
    WISE_ONBOARDING_UNSAVED_PAGES: 'wiseOnboardingUnsavedPages',

    /**
     * The direct-debit authorizations the server has not recorded yet, by bank account ID. They are kept apart from the bank account list, since the Wallet replaces it
     * each time it loads, which would drop the error. They are kept on disk, since Wise names the instrument only once.
     */
    WISE_UNSAVED_PAYMENT_INSTRUMENTS: 'wiseUnsavedPaymentInstruments',

    /** The ID of the bank account whose business details the Wise intro page has started reading. RAM-only, since a reload ends the read. */
    RAM_ONLY_WISE_INTRO_READ_BANK_ACCOUNT_ID: 'wiseIntroReadBankAccountID',

    /** The reports a Home to-do row's `Begin` button pages through. RAM-only so each browser tab keeps its own review, and restored from session storage after a refresh. */
    RAM_ONLY_HOME_TODO_REVIEW: 'homeTodoReview',

    /** Ordered reportIDs from the latest SearchForReports response, used to display server search results in the tier order Auth returned. */
    RAM_ONLY_SEARCH_RESULT_REPORT_IDS: 'searchResultReportIDs',

    /** Transactions (and the reports they left) that successful user writes or server pushes changed, each with the ID of the write that last changed it (only recent writes are kept), so Search can refetch the snapshot that shows them */
    RAM_ONLY_SEARCH_TRANSACTION_WRITES: 'searchTransactionWrites',

    /** Monotonic counter incremented when a server or optimistic update writes a bill or invoice report, so unfocused Bills watchers scan once without watching unrelated report writes */
    RAM_ONLY_BILL_REPORT_WRITE_ID: 'billReportWriteID',
    /** Boolean flag set whenever we are searching for users in the server */
    RAM_ONLY_IS_SEARCHING_FOR_USERS: 'isSearchingForUsers',

    /** Boolean flag indicating a SignInWithShortLivedAuthToken request is in flight. RAM-only so an interrupted request never persists a stuck `true` to IndexedDB and blocks future reauth attempts. */
    RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN: 'isAuthenticatingWithShortLivedToken',

    /** Note: These are Persisted Requests - not all requests in the main queue as the key name might lead one to believe */
    PERSISTED_REQUESTS: 'networkRequestQueue',
    PERSISTED_ONGOING_REQUESTS: 'networkOngoingRequestQueue',

    /** Unsent requests set aside when SAML signs someone out, sent again if the same account signs back in */
    REQUESTS_KEPT_ON_SAML_SIGN_OUT: 'requestsKeptOnSAMLSignOut',

    /** Comment edits saved while their attachment was still uploading, replayed once it syncs */
    DEFERRED_ATTACHMENT_EDITS: 'deferredAttachmentEdits',

    /** Stores current date */
    CURRENT_DATE: 'currentDate',

    /** Credentials to authenticate the user */
    CREDENTIALS: 'credentials',
    STASHED_CREDENTIALS: 'stashedCredentials',

    /** Marketing attribution (UTM params and Google Ads click ID) captured from the landing URL */
    MARKETING_ATTRIBUTION: 'marketingAttribution',

    /** Keeps track if there is modal currently visible or not */
    RAM_ONLY_MODAL: 'modal',

    /** Keeps track if OpenApp failure modal is opened */
    IS_OPEN_APP_FAILURE_MODAL_OPEN: 'isOpenAppFailureModalOpen',

    /** Keeps track if 'GPS in progress' modal is opened */
    IS_GPS_IN_PROGRESS_MODAL_OPEN: 'isGpsInProgressModalOpen',

    /** Keeps track if there is a full screen currently visible or not */
    FULLSCREEN_VISIBILITY: 'fullscreenVisibility',

    /** Has information about the network status (offline/online) */
    NETWORK: 'network',

    // draft status
    CUSTOM_STATUS_DRAFT: 'customStatusDraft',

    // draft status in custom mode (date and time)
    STATUS_DRAFT_CUSTOM_CLEAR_AFTER_DATE: 'statusDraftCustomClearAfterDate',

    // keep edit message focus state
    INPUT_FOCUSED: 'inputFocused',

    /** Contains all the personalDetails the user has access to, keyed by accountID */
    PERSONAL_DETAILS_LIST: 'personalDetailsList',

    /** Contains all the private personal details of the user */
    PRIVATE_PERSONAL_DETAILS: 'private_personalDetails',

    /** GPS points stored for the GPS distance expense before they're accepted by the user */
    GPS_DRAFT_DETAILS: 'gpsDraftDetails',

    /** Odometer draft stored for the Save for later flow */
    ODOMETER_DRAFT: 'odometerDraft',

    /** Input image handed to the avatar crop screen */
    AVATAR_CROP_DRAFT: 'avatarCropDraft',

    /** Cropped image the avatar crop screen writes back for its opener */
    AVATAR_CROP_RESULT: 'avatarCropResult',

    /** Template picked in the "New agent" screen, consumed by the custom-agent builder to pre-fill its fields */
    NEW_AGENT_TEMPLATE: 'newAgentTemplate',

    /** Contains all the info for Tasks */
    TASK: 'task',

    /** Contains a list of all currencies available to the user - user can
     * select a currency based on the list */
    CURRENCY_LIST: 'currencyList',

    /** Indicates that a request to join a screen share with a GuidesPlus agent was received */
    SCREEN_SHARE_REQUEST: 'screenShareRequest',

    /** Saves the current country code which is displayed when the user types a phone number without
     *  an international code */
    COUNTRY_CODE: 'countryCode',

    /**  The 'country' field in this code represents the return country based on the user's IP address.
     * It is expected to provide a two-letter country code such as US for United States, and so on. */
    COUNTRY: 'country',

    /** Contains latitude and longitude of user's last known location */
    USER_LOCATION: 'userLocation',

    /** Contains metadata (partner, login, validation date) for all of the user's logins */
    LOGINS: 'logins',

    /** Object containing contact method that's going to be added */
    PENDING_CONTACT_ACTION: 'pendingContactAction',

    /** Reasons the backend refused an approve-only role change, shown to the requesting client in a modal */
    BLOCKED_ROLE_CHANGE: 'blockedRoleChange',

    /** Store the information of validateCode */
    VALIDATE_ACTION_CODE: 'validateActionCode',

    /** Stores 2FA code validation errors in domain 2FA settings */
    VALIDATE_DOMAIN_TWO_FACTOR_CODE: 'validateDomainTwoFactorCode',

    /** A list of policies that a user can join */
    JOINABLE_POLICIES: 'joinablePolicies',

    /* Contains meta data for the call to the API to get the joinable policies */
    VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES: 'validateUserAndGetAccessiblePolicies',

    /** Stores details relating to unsharing a given bank account */
    UNSHARE_BANK_ACCOUNT: 'unshareBankAccount',

    /** Information about the current session (authToken, accountID, email, loading, error) */
    SESSION: 'session',
    STASHED_SESSION: 'stashedSession',

    /** Delegator the acting copilot is removing themselves from, kept until the removal is queued so a kill can't lose it */
    PENDING_SELF_COPILOT_REMOVAL: 'pendingSelfCopilotRemoval',

    BETAS: 'betas',
    BETA_CONFIGURATION: 'betaConfiguration',

    /** Agent rule suggestions for the add-rule Suggestions tab */
    AGENT_RULE_SUGGESTIONS: 'agentRuleSuggestions',

    /** Agent templates for the add-agent Suggestions */
    AGENT_TEMPLATES: 'agentTemplates',

    /**
     * Accounting integration waitlist requests that are still pending or that failed, by workspace and integration.
     * NVP_ACCOUNTING_INTEGRATION_WAITLIST is an array the server replaces as a whole on every response, so pending and
     * error state is kept in this key instead, where one response can't wipe another workspace's pending request.
     */
    ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS: 'accountingIntegrationWaitlistRequests',

    /** Whether the user is a member of a policy other than their personal */
    HAS_NON_PERSONAL_POLICY: 'hasNonPersonalPolicy',

    /** Key under which personal policy id is stored. Returned by OpenApp */
    PERSONAL_POLICY_ID: 'personalPolicyID',

    /** NVP keys */

    /** UTC signup timestamp for the account's Exact Online waitlist membership */
    NVP_EXACT_ONLINE_WAITLIST: 'nvp_expensify_exactOnlineWaitlist',

    /** UTC signup timestamp for the account's Odoo waitlist membership */
    NVP_ODOO_WAITLIST: 'nvp_expensify_odooWaitlist',

    /** UTC signup timestamp for the account's Greenhouse (ATS) waitlist membership */
    NVP_GREENHOUSE_WAITLIST: 'nvp_expensify_greenhouseWaitlist',

    /** Accounting integrations the user is waiting for, one entry per integration and workspace */
    NVP_ACCOUNTING_INTEGRATION_WAITLIST: 'nvp_accountingIntegrationWaitlist',

    /** This NVP contains list of at most 5 recent attendees */
    NVP_RECENT_ATTENDEES: 'nvp_expensify_recentAttendees',

    /** This NVP contains information about whether the onboarding flow was completed or not */
    NVP_ONBOARDING: 'nvp_onboarding',

    /** This NVP contains data associated with HybridApp */
    NVP_TRY_NEW_DOT: 'nvp_tryNewDot',

    /** Contains the platforms for which the user muted the sounds */
    NVP_MUTED_PLATFORMS: 'nvp_mutedPlatforms',

    /** Contains the user preference for the LHN priority mode */
    NVP_PRIORITY_MODE: 'nvp_priorityMode',

    /** Contains the user preference for the active inbox tab filter */
    NVP_INBOX_TAB: 'nvp_inboxTab',

    /** What the Insights Details panel's Biggest changes section groups by on Spend */
    NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY: 'nvp_insightsBiggestChangesGroupBy',

    /** What the Insights Details panel's Biggest changes section groups by on Compliance */
    NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY: 'nvp_insightsComplianceBiggestChangesGroupBy',

    /** Contains the users's block expiration (if they have one) */
    NVP_BLOCKED_FROM_CONCIERGE: 'nvp_private_blockedFromConcierge',

    /** Whether the user is blocked from chat */
    NVP_BLOCKED_FROM_CHAT: 'nvp_private_blockedFromChat',

    /** A unique identifier that each user has that's used to send notifications */
    NVP_PRIVATE_PUSH_NOTIFICATION_ID: 'nvp_private_pushNotificationID',

    /** The NVP with the last payment method used per policy */
    NVP_LAST_PAYMENT_METHOD: 'nvp_private_lastPaymentMethod',

    /** Last date (yyyy-MM-dd HH:mm:ss) when the location permission prompt was shown. */
    NVP_LAST_LOCATION_PERMISSION_PROMPT: 'nvp_lastLocalPermissionPrompt',

    /** This NVP holds to most recent waypoints that a person has used when creating a distance expense */
    NVP_RECENT_WAYPOINTS: 'nvp_expensify_recentWaypoints',

    /** This NVP contains saved CSV column layouts for imported cards */
    NVP_SAVED_CSV_COLUMN_LAYOUT_LIST: 'nvp_expensify_savedCSVColumnLayoutList',

    /** This NVP contains the choice that the user made on the engagement modal */
    NVP_INTRO_SELECTED: 'nvp_introSelected',

    /** Tracks progress for bulk Copy Policy Settings */
    NVP_BULK_POLICY_COPY_SETTINGS: 'nvp_bulkPolicyCopySettings',

    /** This NVP contains the active policyID */
    NVP_ACTIVE_POLICY_ID: 'nvp_expensify_activePolicyID',

    /** The stable key of the most recent product marketing update dismissed by the user */
    NVP_LAST_DISMISSED_MARKETING_WINDOW: 'nvp_lastDismissedMarketingWindow',

    /** This NVP contains the referral banners the user dismissed */
    NVP_DISMISSED_REFERRAL_BANNERS: 'nvp_dismissedReferralBanners',

    /**
     * This NVP contains if user has ever seen the ASAP submit explanation modal and user intent to not show the ASAP submit explanation modal again
     * undefined : user has never seen the modal
     * false : user has seen the modal but has not chosen "do not show again"
     * true : user has seen the modal and does not want to see it again
     */
    NVP_DISMISSED_ASAP_SUBMIT_EXPLANATION: 'nvp_dismissedASAPSubmitExplanation',

    /** Whether the user dismissed the empty report confirmation dialog */
    NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED: 'nvp_emptyReportsConfirmationDismissed',

    /** This NVP contains the training modals the user denied showing again */
    NVP_HAS_SEEN_TRACK_TRAINING: 'nvp_hasSeenTrackTraining',

    /** Whether the "For You" section has ever shown an actionable to-do (keeps the section visible once seen) */
    NVP_HAS_SEEN_FOR_YOU_TODO: 'nvp_hasSeenForYouTodo',

    /** The insight the user last selected in the Home page insights card (defaults to Spend over time) */
    NVP_HOME_SELECTED_INSIGHT: 'nvp_homeSelectedInsight',

    /** Indicates which locale should be used */
    NVP_PREFERRED_LOCALE: 'nvp_preferredLocale',

    /** Whether the app is currently loading a translation */
    RAM_ONLY_ARE_TRANSLATIONS_LOADING: 'areTranslationsLoading',

    /** Whether the user has tried focus mode yet */
    NVP_TRY_FOCUS_MODE: 'nvp_tryFocusMode',

    /** Whether the user has dismissed the hold educational interstitial */
    NVP_DISMISSED_HOLD_USE_EXPLANATION: 'nvp_dismissedHoldUseExplanation',

    /** Whether the user has seen HybridApp explanation modal */
    NVP_SEEN_NEW_USER_MODAL: 'nvp_seen_new_user_modal',

    /** Store the state of the subscription */
    NVP_PRIVATE_SUBSCRIPTION: 'nvp_private_subscription',

    /** Third party accounts the user connected, such as Gmail for receipt sync, keyed by connection ID */
    NVP_PRIVATE_OAUTH_CONNECTIONS: 'nvp_private_oauthConnections',

    /** Store the state of Personal Karma donations */
    NVP_PERSONAL_OFFSETS: 'nvp_expensify_enablePersonalOffsets',

    /** Store the applied Expensify promo code */
    NVP_PRIVATE_PROMO_CODE: 'nvp_private_promoCode',

    /** Store the applied Expensify promo discount details */
    NVP_PRIVATE_PROMO_DISCOUNT: 'nvp_private_promoDiscount',

    /** Store the number of valid billing cycles for the applied promo code */
    NVP_PRIVATE_PROMO_CODE_VALID_BILLING_CYCLES: 'nvp_private_promoCodeValidBillingCycles',

    /** Store the state of the private tax-exempt */
    NVP_PRIVATE_TAX_EXEMPT: 'nvp_private_taxExempt',

    /** Store the stripe id status */
    NVP_PRIVATE_STRIPE_CUSTOMER_ID: 'nvp_private_stripeCustomerID',

    /** Store the billing dispute status */
    NVP_PRIVATE_BILLING_DISPUTE_PENDING: 'nvp_private_billingDisputePending',

    /** Store the billing status */
    NVP_PRIVATE_BILLING_STATUS: 'nvp_private_billingStatus',

    /** Store preferred skin tone for emoji */
    PREFERRED_EMOJI_SKIN_TONE: 'nvp_expensify_preferredEmojiSkinTone',

    /** Store frequently used emojis for this user */
    FREQUENTLY_USED_EMOJIS: 'nvp_expensify_frequentlyUsedEmojis',

    /** The NVP with the last distance rate used per policy */
    NVP_LAST_SELECTED_DISTANCE_RATES: 'nvp_expensify_lastSelectedDistanceRates',

    /** The NVP with the last action taken (for the Quick Action Button) */
    NVP_QUICK_ACTION_GLOBAL_CREATE: 'nvp_quickActionGlobalCreate',

    /** The NVP holding the state of the Chronos timer (the true source of whether a timer is running) */
    NVP_CHRONOS_TIME_TRACKING: 'nvp_expensify_chronosTimeTracking',

    /** The NVP containing all information necessary to connect with Spotnana */
    NVP_TRAVEL_SETTINGS: 'nvp_travelSettings',

    /** The start date (yyyy-MM-dd HH:mm:ss) of the workspace owner’s free trial period. */
    NVP_FIRST_DAY_FREE_TRIAL: 'nvp_private_firstDayFreeTrial',

    /** The end date (yyyy-MM-dd HH:mm:ss) of the workspace owner’s free trial period. */
    NVP_LAST_DAY_FREE_TRIAL: 'nvp_private_lastDayFreeTrial',

    /** ID associated with the payment card added by the user. */
    NVP_BILLING_FUND_ID: 'nvp_expensify_billingFundID',

    /** ISO timestamp of the last time the trial payment reminder was dismissed */
    NVP_DISMISSED_TRIAL_PAYMENT_REMINDER: 'nvp_dismissedTrialPaymentReminder',

    /** The user's freebie credits balance (in cents). */
    NVP_PRIVATE_FREEBIE_CREDITS: 'nvp_private_freebieCredits',

    /** The amount owed by the workspace’s owner. */
    NVP_PRIVATE_AMOUNT_OWED: 'nvp_private_amountOwed',

    /** The end date (epoch timestamp) of the workspace owner’s grace period after the free trial ends. */
    NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END: 'nvp_private_billingGracePeriodEnd',

    /** The end date (epoch timestamp) of the workspace owner’s grace period for an overdue Consolidated Travel Billing invoice. */
    NVP_PRIVATE_OWNER_TRAVEL_BILLING_GRACE_PERIOD_END: 'nvp_private_travelBillingGracePeriodEnd',

    /** Set while a deleted transaction's screen is navigating away, holds the route it goes back to. Not found guards stay quiet while it's set */
    RAM_ONLY_PENDING_TRANSACTION_DELETE_URL: 'pendingTransactionDeleteURL',

    /**
     * Cutoff time for a full reconnect. If this client's last full reconnect
     * (LAST_FULL_RECONNECT_TIME) is older than this value, the app fetches all of its data again.
     * The server sets this value; the client only reads it.
     */
    NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE: 'nvp_reconnectAppIfFullReconnectBefore',

    /** User's first policy creation date */
    NVP_PRIVATE_FIRST_POLICY_CREATED_DATE: 'nvp_private_firstPolicyCreatedDate',

    /** The user's first sign-in date, derived server-side from the earliest platform login NVP */
    NVP_PRIVATE_FIRST_SIGN_IN_DATE: 'nvp_private_firstSignInDate',

    /** If the user should see the team 2025 subscription pricing */
    NVP_PRIVATE_MANUAL_TEAM_2025_PRICING: 'nvp_private_manualTeam2025Pricing',

    /** If the approver dismissed the reject or hold explanation */
    NVP_DISMISSED_REJECT_USE_EXPLANATION: 'nvp_dismissedRejectUseExplanation',

    /** Whether the user is grandfathered into the free plan */
    NVP_PRIVATE_GRANDFATHERED_FREE: 'nvp_private_grandfatheredFree',

    /** Details on whether an account is locked or not */
    NVP_PRIVATE_LOCK_ACCOUNT_DETAILS: 'nvp_private_lockAccountDetails',

    /** The NVP containing the user's custom IS templates */
    NVP_INTEGRATION_SERVER_EXPORT_TEMPLATES: 'nvp_expensify_integrationServerExportTemplates',

    /** The NVP containing the user's account level in-app export templates */
    NVP_CSV_EXPORT_LAYOUTS: 'nvp_expensify_csvExportLayouts',

    /** This NVP contains personal expense rules */
    NVP_EXPENSE_RULES: 'nvp_expensify_expenseRules',

    /** Plaid data (access tokens, bank accounts ...) */
    PLAID_DATA: 'plaidData',

    /** If we disabled Plaid because of too many attempts */
    IS_PLAID_DISABLED: 'isPlaidDisabled',

    /** Token needed to initialize Plaid link */
    RAM_ONLY_PLAID_LINK_TOKEN: 'plaidLinkToken',

    /** Token needed to initialize the Merge Link SDK for HR integrations */
    RAM_ONLY_MERGE_HR_LINK_TOKEN: 'mergeHRLinkToken',

    /** Capture Plaid event  */
    PLAID_CURRENT_EVENT: 'plaidCurrentEvent',

    /** Token needed to initialize Onfido */
    ONFIDO_TOKEN: 'onfidoToken',
    ONFIDO_APPLICANT_ID: 'onfidoApplicantID',

    /** User's Expensify Wallet */
    USER_WALLET: 'userWallet',

    /** User's metadata that will be used to segmentation */
    USER_METADATA: 'userMetadata',

    /** Object containing Onfido SDK Token + applicantID */
    RAM_ONLY_WALLET_ONFIDO: 'walletOnfido',

    /** Stores information whether wallet data is stale */
    RAM_ONLY_HAS_FRESH_WALLET_DATA: 'hasFreshWalletData',

    /** Whether the latest OpenSearchPage request succeeded, since the app started or Onyx was cleared */
    RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA: 'hasFreshSearchPageData',

    /** Active card counts from Search, keyed by Feed filter value */
    SEARCH_ACTIVE_CARD_COUNTS_BY_FEED: 'searchActiveCardCountsByFeed',

    /** Whether a successful OpenApp or ReconnectApp has been applied since the app started or Onyx was cleared, in this tab or in the leader tab that processed it */
    RAM_ONLY_HAS_FRESH_APP_DATA: 'hasFreshAppData',

    /** Stores information about additional details form entry */
    WALLET_ADDITIONAL_DETAILS: 'walletAdditionalDetails',

    /** Object containing Wallet terms step state */
    WALLET_TERMS: 'walletTerms',

    /** The user's bank accounts */
    BANK_ACCOUNT_LIST: 'bankAccountList',

    /** The workspaces of one owner the user can take over billing for together */
    BILLING_TAKEOVER_POLICIES: 'billingTakeoverPolicies',

    /** The user's payment and P2P cards */
    FUND_LIST: 'fundList',

    /** Authoritative country codes where the Expensify Card is supported, keyed by settlement currency, sent by the backend */
    CARD_SUPPORTED_COUNTRIES: 'cardSupportedCountries',

    /** The user's cash card and imported cards (including the Expensify Card) */
    CARD_LIST: 'cardList',

    /** Stores information about the user's saved statements */
    WALLET_STATEMENT: 'walletStatement',

    /** Stores information about the user's travel billing statements */
    TRAVEL_BILLING_STATEMENT: 'travelInvoiceStatement',

    /** Stores information about the user's Expensify Card statements */
    EXPENSIFY_CARD_STATEMENT: 'expensifyCardStatement',

    /** Stores information about the user's purchases */
    PURCHASE_LIST: 'purchaseList',

    /** Stores the user's billing purchases, keyed by purchaseID */
    PURCHASES: 'purchases',

    /** Stores information about the active personal bank account being set up */
    PERSONAL_BANK_ACCOUNT: 'personalBankAccount',

    /** Stores information about the active reimbursement account being set up */
    REIMBURSEMENT_ACCOUNT: 'reimbursementAccount',

    /** Snapshot of the in-progress reimbursement account, captured before a "change bank account" flow clears the shared
     * data so it can be restored if the user backs out without confirming a new account */
    REIMBURSEMENT_ACCOUNT_BACKUP: 'reimbursementAccountBackup',

    /** Indicates whether the user started changing their business bank account to a fresh account */
    IS_CHANGING_TO_NEW_BANK_ACCOUNT: 'isChangingToNewBankAccount',

    /** Stores Workspace ID that will be tied to reimbursement account during setup */
    REIMBURSEMENT_ACCOUNT_WORKSPACE_ID: 'reimbursementAccountWorkspaceID',

    /** Stores the bank connection type user wants to set up before validation code modal */
    REIMBURSEMENT_ACCOUNT_OPTION_PRESSED: 'reimbursementAccountOptionPressed',

    /** Set when we are loading payment methods */
    IS_LOADING_PAYMENT_METHODS: 'isLoadingPaymentMethods',

    /** Stores information about the share bank account during setup */
    SHARE_BANK_ACCOUNT: 'shareBankAccount',

    IS_LOADING_REPORT_DATA: 'isLoadingReportData',

    /** Set when we are loading bank accounts for share page */
    IS_LOADING_SHARE_BANK_ACCOUNTS: 'isLoadingShareBankAccounts',

    /** Set when we are loading the bulk change approver page */
    IS_LOADING_BULK_CHANGE_APPROVER_PAGE: 'isLoadingBulkChangeApproverPage',

    IS_LOADING_APP: 'isLoadingApp',

    /** Set when we are switching to a delegator */
    IS_SWITCHING_TO_DELEGATOR: 'isSwitchingToDelegator',

    /** Is loading policy rules preview? */
    IS_LOADING_POLICY_CODING_RULES_PREVIEW: 'isLoadingPolicyCodingRulesPreview',

    /** Is loading agent rule suggestions for the add-rule Suggestions tab? */
    IS_LOADING_AGENT_RULE_SUGGESTIONS: 'isLoadingAgentRuleSuggestions',

    /** Is loading agent rule suggestions for the add-rule Suggestions tab? */
    IS_LOADING_AGENT_TEMPLATES: 'isLoadingAgentTemplates',

    /** The rule generated from an admin's description */
    GENERATED_RULE: 'generatedRule',

    /** Set when we are loading fresh subscription/billing data from the server */
    IS_LOADING_SUBSCRIPTION_DATA: 'isLoadingSubscriptionData',

    /** Set while UpdatePersonalKarma is in flight (optimistic UI for Save The World toggle) */
    IS_PENDING_UPDATE_PERSONAL_KARMA: 'isPendingUpdatePersonalKarma',

    /** Set whether we are loading the search filters card data */
    IS_SEARCH_FILTERS_CARD_DATA_LOADED: 'isSearchFiltersCardDataLoaded',

    /** Set whether the search filters category data has loaded */
    IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED: 'isSearchFiltersCategoryDataLoaded',

    /** Set while search filter card data is loading, so callers can wait instead of reading a partial list */
    RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA: 'isLoadingSearchFiltersCardData',

    /** Set while search filter category data is loading */
    RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA: 'isLoadingSearchFiltersCategoryData',

    HAS_LOADED_APP: 'hasLoadedApp',

    /** Changes each time OpenApp succeeds, so every tab can tell that fresh app data arrived */
    LAST_OPEN_APP_SUCCESS_ID: 'lastOpenAppSuccessID',

    /** Changes each time OpenApp or ReconnectApp succeeds. Persisted so tabs that did not process the response see it too */
    APP_DATA_REFRESH_ID: 'appDataRefreshID',

    /** Stores information about active wallet transfer amount, selectedAccountID, status, etc */
    WALLET_TRANSFER: 'walletTransfer',

    /** The policyID of the last workspace whose settings were accessed by the user */
    LAST_ACCESSED_WORKSPACE_POLICY_ID: 'lastAccessedWorkspacePolicyID',

    /** Is app in beta version */

    /** Whether we're checking if the room is public or not */
    RAM_ONLY_IS_CHECKING_PUBLIC_ROOM: 'isCheckingPublicRoom',

    /**
     * Whether we're checking if any Expensify Card has a digital wallet addition waiting to be confirmed. RAM only, so
     * undefined means nothing has asked yet this launch.
     */
    RAM_ONLY_IS_CHECKING_PENDING_WALLET_APPROVAL: 'isCheckingPendingWalletApproval',

    /** The report ID of the public room that the user is currently viewing */
    VIEWING_PUBLIC_ROOM_REPORT_ID: 'ViewingPublicRoomReportID',

    /** A map of the user's security group IDs they belong to in specific domains */
    MY_DOMAIN_SECURITY_GROUPS: 'myDomainSecurityGroups',

    /** Selected domain member account IDs for the move-to-group operation */
    RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE: 'domainMembersSelectedForMove',

    /** Account IDs of the workspace members selected for a bulk office location or work arrangement change */
    RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT: 'workspaceMembersSelectedForBulkEdit',
    /** The workspace members selected for the bulk role change, with the workspace they were selected on */
    RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE: 'workspaceMembersSelectedForRoleChange',
    /** The workspace categories selected for a bulk visibility change, with the workspace they were selected on */
    RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT: 'workspaceCategoriesSelectedForBulkEdit',

    // The theme setting set by the user in preferences.
    // This can be either "light", "dark", "system", "light-contrast", "dark-contrast" or "system-contrast"
    PREFERRED_THEME: 'nvp_preferredTheme',

    // Client-only flag set when a logged-out user enables high contrast on the sign-in page.
    // It is reconciled with the server's base theme right after sign-in, then cleared.
    SIGN_IN_HIGH_CONTRAST_INTENT: 'signInHighContrastIntent',

    // Information about the onyx updates IDs that were received from the server
    ONYX_UPDATES_FROM_SERVER: 'onyxUpdatesFromServer',

    // The last update ID that was applied to the client
    ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT: 'OnyxUpdatesLastUpdateIDAppliedToClient',

    // The access token to be used with the Mapbox library
    MAPBOX_ACCESS_TOKEN: 'mapboxAccessToken',

    // Max area supported for HTML <canvas> element
    MAX_CANVAS_AREA: 'maxCanvasArea',

    // Max height supported for HTML <canvas> element
    MAX_CANVAS_HEIGHT: 'maxCanvasHeight',

    /** Onboarding Purpose selected by the user during Onboarding flow */
    ONBOARDING_PURPOSE_SELECTED: 'onboardingPurposeSelected',

    /** Onboarding customized choices to display to the user based on their profile when signing up */
    ONBOARDING_CUSTOM_CHOICES: 'onboardingCustomChoices',

    /** Onboarding error message translation key to be displayed to the user */
    ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY: 'onboardingErrorMessageTranslationKey',
    ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY: 'onboardingMergeAccountBlockedTranslationKey',

    /** Onboarding policyID selected by the user during Onboarding flow */
    ONBOARDING_POLICY_ID: 'onboardingPolicyID',

    /** Onboarding company size selected by the user during Onboarding flow */
    ONBOARDING_COMPANY_SIZE: 'onboardingCompanySize',

    /** Onboarding personal track goal selected by the user during Onboarding flow */
    ONBOARDING_PERSONAL_TRACK_GOAL: 'onboardingPersonalTrackGoal',

    /** Client-side onboarding selection, including connector IDs independently of the canonical API answer. */
    ONBOARDING_USER_REPORTED_INTEGRATION: 'onboardingUserReportedIntegration',

    /** Complete accounting answer retained while navigating between onboarding steps. */
    ONBOARDING_ACCOUNTING_DRAFT: 'onboardingAccountingDraft',

    /** Whether the user kept Accounting enabled during Onboarding feature selection */
    ONBOARDING_ACCOUNTING_ENABLED: 'onboardingAccountingEnabled',

    /** Onboarding interested features persisted before navigating to the Accounting step */
    ONBOARDING_INTERESTED_FEATURES_MAP: 'onboardingInterestedFeaturesMap',

    /** Onboarding Purpose selected by the user during Onboarding flow */
    ONBOARDING_ADMINS_CHAT_REPORT_ID: 'onboardingAdminsChatReportID',

    // Stores onboarding last visited path
    ONBOARDING_LAST_VISITED_PATH: 'onboardingLastVisitedPath',

    // Object containing names/timestamps of dismissed product training elements (Modal, Tooltip, etc.)
    NVP_DISMISSED_PRODUCT_TRAINING: 'nvp_dismissedProductTraining',

    // Whether the user has seen the Submit plan migration in-product modal (shown once to existing "Get paid back" users)
    NVP_SUBMIT_MIGRATION_MODAL_SHOWN: 'nvp_submitMigrationModalShown',

    // Max width supported for HTML <canvas> element
    MAX_CANVAS_WIDTH: 'maxCanvasWidth',

    // Whether the MoveFilesOutOfDocuments migration has rewritten attachment record paths, so later launches skip the collection scan
    ATTACHMENT_RECORD_PATHS_MIGRATED: 'attachmentRecordPathsMigrated',

    /** Edit mode of the Spend expense table and its unsaved edits */
    EXPENSE_TABLE_EDIT: 'expenseTableEdit',

    // Stores last visited path
    LAST_VISITED_PATH: 'lastVisitedPath',

    /** Map of reportID → DB-formatted timestamp for when the user last visited each report.
     *  Only consumed by `findLastAccessedReport` / `getMostRecentlyVisitedReport` for navigation fallbacks. */
    REPORT_LAST_VISIT_TIMES: 'reportLastVisitTimes',

    // Stores the recently used report fields
    RECENTLY_USED_REPORT_FIELDS: 'recentlyUsedReportFields',

    /** Indicates whether an forced upgrade is required */
    RAM_ONLY_UPDATE_REQUIRED: 'updateRequired',

    /** Indicates a global supportal permission denial that should surface a modal */
    SUPPORTAL_PERMISSION_DENIED: 'supportalPermissionDenied',

    /** Indicates whether an forced reset is required. Used in emergency situations where we must completely erase the Onyx data in the client because it is in a bad state. This will clear Onyx data without signing the user out. */
    RESET_REQUIRED: 'resetRequired',

    /** Indicates whether we should mask fragile user data while exporting onyx state or not */
    SHOULD_MASK_ONYX_STATE: 'shouldMaskOnyxState',

    /** @deprecated Use ACTIVE_SERVER. */
    SHOULD_USE_STAGING_SERVER: 'shouldUseStagingServer',

    /** @deprecated The report transactions and violations are computed through useOnyxState now. Only read by the RemoveReportTransactionsAndViolationsDerivedValue migration. */
    LEGACY_REPORT_TRANSACTIONS_AND_VIOLATIONS: 'reportTransactionsAndViolations',
    /** @deprecated The report attributes are computed through useOnyxState now. Only read by the RemoveReportAttributesDerivedValue migration. */
    LEGACY_REPORT_ATTRIBUTES: 'reportAttributes',
    /** @deprecated The 1:1 chat reportID is looked up through useOnyxState now. Only read by the RemoveOneOnOneChatReportIDsDerivedValue migration. */
    LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS: 'oneOnOneChatReportIDs',

    /** @deprecated The visible report actions are computed through useOnyxState now. Only read by the RemoveVisibleReportActionsDerivedValue migration. */
    LEGACY_VISIBLE_REPORT_ACTIONS: 'visibleReportActions',

    /** @deprecated The personal and workspace card list is computed through useOnyxState now. Only read by the RemovePersonalAndWorkspaceCardListDerivedValue migration. */
    LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST: 'personalAndWorkspaceCardList',
    /** @deprecated The spend data signature is computed through useOnyxState now. Only read by the RemoveSpendDataSignatureDerivedValue migration. */
    LEGACY_SPEND_DATA_SIGNATURE: 'spendDataSignature',

    /** @deprecated The expense navigation list is kept in memory only now. These three are only read by the RemoveStoredTransactionThreadNavigation migration. */
    LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS: 'transactionThreadNavigationTransactionIDs',
    /** @deprecated See LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS. */
    LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH: 'transactionThreadNavigationSnapshotHash',
    /** @deprecated See LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS. */
    LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS: 'transactionThreadNavigationThreadReportIDs',

    /** Which server environment the app talks to */
    ACTIVE_SERVER: 'activeServer',

    /** Indicates whether the debug mode is currently enabled */
    IS_DEBUG_MODE_ENABLED: 'isDebugModeEnabled',

    /** Local overrides for beta feature flags, set from the Test Tool Menu on dev/staging. Takes precedence over the server-provided betas */
    BETA_OVERRIDES: 'betaOverrides',

    /** Indicates whether the git branch name should be shown in the browser tab title */
    SHOULD_SHOW_BRANCH_NAME_IN_TITLE: 'shouldShowBranchNameInTitle',

    /** Indicates whether the environment badge (DEV, STG, etc.) should be hidden, for example to take screenshots */
    SHOULD_HIDE_ENVIRONMENT_BADGE: 'shouldHideEnvironmentBadge',

    /** Indicates whether Sentry debug mode is enabled - logs Sentry requests to console */
    IS_SENTRY_DEBUG_ENABLED: 'isSentryDebugEnabled',

    /** Indicates whether debugTransport sends envelopes to Sentry */
    IS_SENTRY_SEND_ENABLED: 'isSentrySendEnabled',

    /** List of span operations to highlight in Sentry debug logs */
    SENTRY_DEBUG_HIGHLIGHTED_SPAN_OPS: 'sentryDebugHighlightedSpanOps',

    /** Stores new group chat draft */
    NEW_GROUP_CHAT_DRAFT: 'newGroupChatDraft',

    // Paths of PDF file that has been cached during one session
    CACHED_PDF_PATHS: 'cachedPDFPaths',

    /** Stores iframe link to verify 3DS flow for subscription */
    VERIFY_3DS_SUBSCRIPTION: 'verify3dsSubscription',

    /** Screen name that initiated the current 3DS verification, so only that screen reacts to the link by navigating */
    VERIFY_3DS_SUBSCRIPTION_SOURCE: 'verify3dsSubscriptionSource',

    /** Whether the current 3DS verification is for a retry payment, which authenticates a Payment Intent instead of a Setup Intent */
    VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT: 'verify3dsSubscriptionIsRetryPayment',

    /** Holds the checks used while transferring the ownership of the workspace */
    POLICY_OWNERSHIP_CHANGE_CHECKS: 'policyOwnershipChangeChecks',

    // These statuses below are in separate keys on purpose - it allows us to have different behaviors of the banner based on the status

    /** Indicates whether ClearOutstandingBalance failed */
    SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED: 'subscriptionRetryBillingStatusFailed',

    /** Indicates whether ClearOutstandingBalance was successful */
    SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL: 'subscriptionRetryBillingStatusSuccessful',

    /** Indicates whether ClearOutstandingBalance is pending */
    SUBSCRIPTION_RETRY_BILLING_STATUS_PENDING: 'subscriptionRetryBillingStatusPending',

    /** Indicates whether a VerifySetupIntent request is in flight (gates the Authenticate payment button) */
    SUBSCRIPTION_VERIFY_SETUP_INTENT_PENDING: 'subscriptionVerifySetupIntentPending',

    /** Stores info during review duplicates flow */
    REVIEW_DUPLICATES: 'reviewDuplicates',

    /** Stores the last export method for policy */
    LAST_EXPORT_METHOD: 'lastExportMethod',

    /** Stores the information about the state of adding a new company card */
    ADD_NEW_COMPANY_CARD: 'addNewCompanyCard',

    /** Stores the information about the state of adding a new personal card */
    ADD_NEW_PERSONAL_CARD: 'addNewPersonalCard',

    /** Stores the information about the state of assigning a company card */
    ASSIGN_CARD: 'assignCard',

    /** Stores the information if mobile selection mode is active */
    RAM_ONLY_MOBILE_SELECTION_MODE: 'mobileSelectionMode',

    /** Session-scoped flag: user dismissed the "enable notifications" banner in the Concierge chat */
    RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER: 'hasDismissedConciergeNotificationBanner',

    /** Session-scoped record of the latest expense edit that could become a merchant rule, driving the "Create a rule" callout */
    RAM_ONLY_MERCHANT_RULE_SUGGESTION: 'merchantRuleSuggestion',

    NVP_PRIVATE_CANCELLATION_DETAILS: 'nvp_private_cancellationDetails',

    /** Stores the information about duplicated workspace */
    DUPLICATE_WORKSPACE: 'duplicateWorkspace',

    /** Stores the state of the bulk Copy Policy Settings flow */
    COPY_POLICY_SETTINGS: 'copyPolicySettings',

    /** Stores the information about currently edited advanced approval workflow */
    APPROVAL_WORKFLOW: 'approvalWorkflow',

    /** Stores the user search value for persistence across the screens */
    ROOM_MEMBERS_USER_SEARCH_PHRASE: 'roomMembersUserSearchPhrase',

    /** Stores information about recently uploaded spreadsheet file */
    IMPORTED_SPREADSHEET: 'importedSpreadsheet',

    /** Stores the information about the members imported from the spreadsheet */
    IMPORTED_SPREADSHEET_MEMBER_DATA: 'importedSpreadsheetMemberData',

    /** Stores the role selected for members being imported from a spreadsheet */
    IMPORTED_SPREADSHEET_MEMBER_ROLE: 'importedSpreadsheetMemberRole',

    /** Stores the route to open after changing app permission from settings */
    LAST_ROUTE: 'lastRoute',

    /** Stores the last measured Onyx database size, so the next app start can attach it to telemetry spans right away */
    LAST_MEASURED_DATABASE_SIZE: 'lastMeasuredDatabaseSize',

    /** Stores the information if user loaded the Onyx state through Import feature  */
    IS_USING_IMPORTED_STATE: 'isUsingImportedState',

    /** Stores the information about the saved searches */
    SAVED_SEARCHES: 'nvp_savedSearches',

    /** Tracks whether the "My expenses" saved search has been seeded for this account */
    NVP_HAS_SEEDED_MY_EXPENSES_SEARCH: 'nvp_hasSeededMyExpensesSearch',

    /** Stores the information about the recent searches */
    RECENT_SEARCHES: 'nvp_recentSearches',

    /** Stores the last query for each suggested/saved search */
    SEARCH_FILTERS: 'nvp_searchFilters',

    /** Stores the current search page context (e.g., whether to show the search query) */
    SEARCH_CONTEXT: 'searchContext',

    /** When each cached Search snapshot was last used, by query hash, so the least recently used ones can be evicted */
    SEARCH_SNAPSHOT_ACCESS: 'searchSnapshotAccess',

    /** Stores report IDs selected for the Search Merge Reports flow so they survive app refreshes. */
    SEARCH_MERGE_REPORT_IDS: 'searchMergeReportIDs',

    /** Caches converted footer-total amounts (by transaction and by whole-search query, nested by currency) for the Search footer currency picker */
    SEARCH_FOOTER_CONVERSION: 'searchFooterConversion',

    /** @deprecated Use `search.inputQuery` on the snapshot. Only read by the MoveSearchQueryByHashToSnapshots migration. */
    SEARCH_QUERY_BY_HASH: 'searchQueryByHash',

    /** Stores recently used currencies */
    RECENTLY_USED_CURRENCIES: 'nvp_recentlyUsedCurrencies',

    NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES: 'nvp_expensify_ccCustomNames',

    /** Whether to kick off the "Concierge is thinking" indicator when AgentZeroStatusGate mounts */
    CONCIERGE_THINKING_KICKOFF: 'conciergeThinkingKickoff',

    /** The user's Concierge reportID */
    CONCIERGE_REPORT_ID: 'conciergeReportID',

    /** Where the next page of Concierge conversations starts. Undefined before the first page loads, and empty once every page has loaded. */
    CONCIERGE_THREADS_NEXT_CURSOR: 'conciergeThreadsNextCursor',

    /** Draft message typed into the Concierge prompt box on the home page */
    CONCIERGE_PROMPT_DRAFT: 'conciergePromptDraft',

    /** The user's Self DM reportID */
    SELF_DM_REPORT_ID: 'selfDMReportID',

    /** The details of unknown user while sharing a file - we don't know if they exist */
    SHARE_UNKNOWN_USER_DETAILS: 'shareUnknownUserDetails',

    /** Temporary file to be shared from outside the app */
    SHARE_TEMP_FILE: 'shareTempFile',

    VALIDATED_FILE_OBJECT: 'shareFileObject',

    /** Corpay fields to be used in the bank account creation setup */
    CORPAY_FIELDS: 'corpayFields',

    /** The employee bank-account form for one country and currency, as Wise defines it */
    RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS: 'wiseBankAccountFields',

    /** A fresh link to Wise's embedded KYC page */
    RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK: 'wiseKYCReviewEmbeddedLink',

    /** A fresh link to Wise's embedded page where the admin authorizes direct debit */
    RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK: 'wisePaymentInstrumentEmbeddedLink',

    /** The user's session that will be preserved when using imported state */
    PRESERVED_USER_SESSION: 'preservedUserSession',

    /** The user's account that will be preserved when using imported state */
    PRESERVED_ACCOUNT: 'preservedAccount',

    /** Corpay onboarding fields used in steps 3-5 in the global reimbursements */
    CORPAY_ONBOARDING_FIELDS: 'corpayOnboardingFields',

    /** Timestamp of when the last full reconnect was done on this client */
    LAST_FULL_RECONNECT_TIME: 'lastFullReconnectTime',

    /** Information about travel provisioning process */
    TRAVEL_PROVISIONING: 'travelProvisioning',

    /** Signals the UI to show the Enable Global Reimbursements modal when a pay attempt fails because the workspace USD VBBA is not set up on Corpay */
    RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL: 'enableGlobalReimbursementsModal',

    /** Signals the UI to show the Wise quote and pay again when a pay attempt without a quote fails because the payment converts currency */
    RAM_ONLY_WISE_QUOTE_REQUIRED: 'wiseQuoteRequired',

    /** Signals the UI to show the "Cannot disable category" modal when the backend rejects disabling categories some members can't do without */
    RAM_ONLY_MEMBERS_NEED_CATEGORY_MODAL: 'membersNeedCategoryModal',

    /** Answers to sensitive DynamicForm fields, such as SSNs, carried between the pages of one visit to the form instead of saved to its draft */
    RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS: 'dynamicFormSensitiveAnswers',

    /** Stores the information about the state of side panel */
    NVP_SIDE_PANEL: 'nvp_sidePanel',

    /** Stores the information about the state of the Search sidebar */
    NVP_SEARCH_SIDEBAR: 'nvp_searchSidebar',

    /** Stores the user's app review prompt state and response */
    NVP_APP_REVIEW: 'nvp_appReview',

    /** Device-local record of when this client last prompted for an app review. Never written by the server. */
    APP_REVIEW_LAST_PROMPT: 'appReviewLastPrompt',

    /** Stores the onboarding RHP variant for A/B/C testing */
    NVP_ONBOARDING_RHP_VARIANT: 'nvp_onboardingRHPVariant',

    /** Information about vacation delegate */
    NVP_PRIVATE_VACATION_DELEGATE: 'nvp_private_vacationDelegate',

    /** Stores draft information while user is scheduling the call. */
    SCHEDULE_CALL_DRAFT: 'scheduleCallDraft',

    /** Onyx updates that should be stored after sequential queue is flushed */
    QUEUE_FLUSHED_DATA: 'queueFlushedData',

    /** Set when we are loading bill when downgrade */
    IS_LOADING_BILL_WHEN_DOWNGRADE: 'isLoadingBillWhenDowngrade',

    /** Set when the agents page has finished loading for the first time */
    ARE_AGENTS_LOADED: 'areAgentsLoaded',

    /** Persisted draft for the new-agent avatar selection flow */
    AGENT_NEW_AVATAR_DRAFT: 'agentNewAvatarDraft',

    /** Pagination state of the workspace rooms page, keyed by policyID */
    POLICY_ROOMS_METADATA: 'policyRoomsMetadata',

    /** Retains agent optimistic-to-real accountID mappings for queued actions, other tabs, and late-opened settings screens */
    OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING: 'optimisticAgentAccountIDMapping',

    /**
     * Determines whether billing is required when the user downgrades their plan.
     * If true, the "Pay & Downgrade" RHP will be displayed to guide the user
     * through the payment process before downgrading.
     */
    SHOULD_BILL_WHEN_DOWNGRADING: 'shouldBillWhenDowngrading',

    BILLING_RECEIPT_DETAILS: 'billingReceiptDetails',

    /** Set this gets redirected from global reimbursements flow */
    IS_COMING_FROM_GLOBAL_REIMBURSEMENTS_FLOW: 'isComingFromGlobalReimbursementsFlow',

    /** Stores information for OpenUnreportedExpensesPage API call pagination */
    HAS_MORE_UNREPORTED_TRANSACTIONS_RESULTS: 'hasMoreUnreportedTransactionsResults',

    /** Stores information for GetOutstandingReports API call pagination */
    HAS_MORE_OUTSTANDING_REPORTS_RESULTS: 'hasMoreOutstandingReportsResults',

    /** Is the outstanding reports page loading */
    IS_LOADING_OUTSTANDING_REPORTS: 'isLoadingOutstandingReports',

    IS_LOADING_UNREPORTED_TRANSACTIONS: 'isLoadingUnreportedTransactions',

    /** Map distance expenses from the last 90 days, deduped to one entry per unique route */
    REUSABLE_DISTANCE_ROUTES: 'reusableDistanceRoutes',

    IS_LOADING_REUSABLE_DISTANCE_ROUTES: 'isLoadingReusableDistanceRoutes',

    /** Stores information for InitiateBankAccountUnlock API call */
    INITIATING_BANK_ACCOUNT_UNLOCK: 'initiatingBankAccountUnlock',

    /** List of transaction IDs used when navigating to prev/next transaction when viewing it in RHP. This and the two keys below are RAM-only and not synced, so each browser tab keeps its own list. */
    RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS: 'ramOnlyTransactionThreadNavigationTransactionIDs',

    /** Hash of the search snapshot that holds the transactions referenced by RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS.
     * Used to fall back to snapshot data when the live transaction collection hasn't loaded those transactions yet (e.g. opening an expense from the Spend page as an approver). */
    RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH: 'ramOnlyTransactionThreadNavigationSnapshotHash',

    /** Optional map of transactionID -> sibling descriptor for prev/next navigation in snapshot-backed flows (e.g. Home "Recently added"), where siblings may be absent from the main Onyx collections. When set, navigation resolves (and lazily creates) each sibling's thread on demand from its descriptor. */
    RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS: 'ramOnlyTransactionThreadNavigationThreadReportIDs',

    REPORT_NAVIGATION_LAST_SEARCH_QUERY: 'ReportNavigationLastSearchQuery',

    /** The search the user last had open in each flat nav section */
    FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION: 'flatNavLastSearchKeyBySection',

    /** Timestamp of the last login on iOS */
    NVP_LAST_ECASH_IOS_LOGIN: 'nvp_lastECashIOSLogin',
    NVP_LAST_IPHONE_LOGIN: 'nvp_lastiPhoneLogin',

    /** Timestamp of the last login on Android */
    NVP_LAST_ECASH_ANDROID_LOGIN: 'nvp_lastECashAndroidLogin',
    NVP_LAST_ANDROID_LOGIN: 'nvp_lastAndroidLogin',

    /** Stores the last created distance expense type (map or manual) */
    NVP_LAST_DISTANCE_EXPENSE_TYPE: 'nvp_lastDistanceExpenseType',

    /** Stores the user's report layout group-by preference */
    NVP_REPORT_LAYOUT_GROUP_BY: 'nvp_expensify_groupByOption',

    /** Stores the user's report layout option preference (detailed grouped view or flat matrix view) */
    NVP_REPORT_LAYOUT_OPTION: 'nvp_expensify_layoutOption',

    /** Stores the preferred view for eligible single-expense reports */
    NVP_SINGLE_EXPENSE_REPORT_VIEW: 'nvp_expensify_singleExpenseReportView',

    /** Stores the user's report details columns preference */
    NVP_REPORT_DETAILS_COLUMNS: 'nvp_reportDetailsColumns',

    /** Dragged table column widths, keyed by `columnResizingID` then column key. Per device, since ideal widths depend on window size. */
    TABLE_COLUMN_WIDTHS: 'tableColumnWidths',

    /** Width the user dragged the single RHP to. Per device, since the ideal width depends on window size. */
    SINGLE_RHP_WIDTH: 'singleRHPWidth',

    /** Width the user dragged the Concierge side panel to. Per device, since the ideal width depends on window size. */
    SIDE_PANEL_WIDTH: 'sidePanelWidth',

    /** Partial transaction data used for MFA authorize transaction preview */
    TRANSACTIONS_PENDING_3DS_REVIEW: 'transactionsPending3DSReview',

    /** List of transaction authorization challenges we have attempted to respond to */
    LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS: 'locallyProcessed3DSTransactionReviews',

    /** Declined transactions that the cardholder has to review as possible fraud */
    TRANSACTIONS_PENDING_FRAUD_REVIEW: 'transactionsPendingFraudReview',

    /** Fraud reviews answered on this device, so the device doesn't prompt for them again */
    LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS: 'locallyProcessedFraudTransactionReviews',

    /** Whether the user has denied the contact import permission prompt */
    HAS_DENIED_CONTACT_IMPORT_PROMPT: 'hasDeniedContactImportPrompt',

    IS_RECEIPT_ENHANCEMENT_ENABLED: 'isReceiptEnhancementEnabled',

    /** Maps each newly-added transaction ID to its search data type, flagging it for the "Expense added" growl */
    RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS: 'expenseAddedGrowlTransactionIDs',

    /** The report ID to be highlighted when returning to the workspace rooms page */
    ROOM_ID_HIGHLIGHT_ON_ROOMS_PAGE: 'roomIDHighlightOnRoomsPage',

    /** The preferred policy ID to be used when creating a group */
    DOMAIN_GROUP_CREATE_PREFERRED_POLICY_ID: 'domainGroupCreatePreferredPolicyID',

    /** Collection Keys */
    COLLECTION: {
        AGENT: 'agent_',
        ATTACHMENT: 'attachment_',
        DOMAIN: 'domain_',

        DOWNLOAD: 'download_',
        EXPORT_DOWNLOAD: 'nvp_exportDownload_',
        BULK_ACTION: 'nvp_bulkAction_',
        POLICY: 'policy_',
        POLICY_DRAFTS: 'policyDrafts_',
        POLICY_JOIN_MEMBER: 'policyJoinMember_',
        POLICY_CATEGORIES: 'policyCategories_',
        POLICY_CATEGORIES_DRAFT: 'policyCategoriesDraft_',
        POLICY_RECENTLY_USED_CATEGORIES: 'policyRecentlyUsedCategories_',
        POLICY_TAGS: 'policyTags_',
        POLICY_VENDORS: 'policyVendors_',
        POLICY_MEMBER_BANK_ACCOUNTS: 'policyMemberBankAccounts_',
        POLICY_RECENTLY_USED_TAGS: 'nvp_recentlyUsedTags_',
        POLICY_RECENTLY_USED_DESTINATIONS: 'nvp_recentlyUsedDestinations_',
        // Whether the policy's connection data was attempted to be fetched in
        // the current user session. As this state only exists client-side, it
        // should not be included as part of the policy object. The policy
        // object should mirror the data as it's stored in the database.
        POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED: 'policyHasConnectionsDataBeenFetched_',
        POLICY_CONNECTION_SYNC_PROGRESS: 'policyConnectionSyncProgress_',
        POLICY_MERGE_HR_INITIAL_SYNC_MODAL_SHOWN: 'policyMergeHRInitialSyncModalShown_',
        POLICY_MERGE_ATS_INITIAL_SYNC_MODAL_SHOWN: 'policyMergeATSInitialSyncModalShown_',

        /** The current user's own pending domain-controlled account merge request, keyed by requestID. */
        DOMAIN_ACCOUNT_MERGE_REQUEST: 'domainAccountMergeRequest_',
        /** Pending domain-controlled account merge requests the current user is authorized to review, keyed by the target domain's accountID. */
        DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW: 'domainAccountMergeRequestsToReview_',
        RULE: 'rules_',
        WORKSPACE_INVITE_MEMBERS_DRAFT: 'workspaceInviteMembersDraft_',
        WORKSPACE_INVITE_MESSAGE_DRAFT: 'workspaceInviteMessageDraft_',
        WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT: 'workspaceInviteWorkArrangementDraft_',
        WORKSPACE_INVITE_ROLE_DRAFT: 'workspaceInviteRoleDraft_',
        WORKSPACE_INVITE_APPROVER_DRAFT: 'workspaceInviteApproverDraft_',
        WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT: 'workspaceInviteCategoryVisibilityDraft_',
        REPORT: 'report_',
        REPORT_NAME_VALUE_PAIRS: 'reportNameValuePairs_',
        REPORT_DRAFT: 'reportDraft_',
        // Boolean marker (no report data) flagging that report_<id> is a speculative copy of reportDraft_<id>, written by
        // preMountDraftReport so a pre-mounted destination can render before submit. Must persist (not RAM-only): the
        // report_<id> row it points at lives in the persisted REPORT collection, and Onyx RAM-only applies per key or whole
        // collection, not per row, so that row survives an app kill (where no unmount cleanup runs). A RAM-only marker would
        // vanish while the row stays behind. The next launch uses this marker to find and delete it.
        REPORT_PRE_MOUNTED_DRAFT: 'reportPreMountedDraft_',
        // REPORT_METADATA holds report-level business state that is NOT the report itself
        // (optimistic flag, pending chat members, report-level errors, DEW pendingExpenseAction).
        // Loading flags / pagination cursors / last-visit timestamp live in dedicated
        // keys below (REPORT_LOADING_STATE, REPORT_PAGINATION_STATE, REPORT_LAST_VISIT_TIMES)
        // so they don't ripple to every subscriber of the report's business state.
        REPORT_METADATA: 'reportMetadata_',
        /** Persisted so a tab that isn't the leader learns when the leader finished its OpenReport for a linked message. Keyed by the request's result ID. */
        OPEN_REPORT_RESULT: 'openReportResult_',
        REPORT_UPCOMING_STEPS: 'reportUpcomingSteps_',
        /** Session-scoped loading/error flags for a report's action list.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_REPORT_LOADING_STATE: 'reportLoadingState_',
        /** Status of a workspace's GetRules fetch in this session, keyed by policyID. */
        RAM_ONLY_POLICY_RULES_FETCH_STATUS: 'policyRulesFetchStatus_',
        /** Set while `GetDuplicateTransactionDetails` is in flight, keyed by transactionID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS: 'isLoadingDuplicateTransactionDetails_',
        /** Whether a workspace's per diem rates are still being fetched, keyed by policy ID. */
        RAM_ONLY_IS_LOADING_PER_DIEM_RATES: 'isLoadingPerDiemRates_',
        /** Set while `OpenPolicyReceiptPartnersPage` is in flight, keyed by policyID. Kept off the policy so the request doesn't
         *  rewrite it and rerun everything that reads it. Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_IS_LOADING_RECEIPT_PARTNERS: 'isLoadingReceiptPartners_',
        /** Session-scoped loading flags for company card feeds and bulk updates, keyed by domain or workspace account ID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_COMPANY_CARDS_LOADING_STATE: 'companyCardsLoadingState_',
        /** Session-scoped loading flags for the Company Cards page, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE: 'companyCardsPageLoadingState_',

        /** Session-scoped results of a company-card full-number search, keyed by policyID.
         *  RAM-only so "this number is card X" is never written to disk. Registered in `setup/index.ts`. */
        RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH: 'companyCardNumberSearch_',

        /** Session-scoped translate state for a transaction's receipt.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_RECEIPT_TRANSLATION_STATE: 'receiptTranslationState_',
        /** Session-scoped loading flags for the Expensify Card page, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE: 'expensifyCardLoadingState_',
        /** Session-scoped loading flags for a user's public profile, keyed by accountID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE: 'personalDetailsLoadingState_',
        /** Whether a card is in the device wallet (Apple/Google Wallet), keyed by cardID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_CARD_WALLET_STATUS: 'cardWalletStatus_',
        /** Pagination state for tag filter search, keyed by policyIDs.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_SEARCH_TAG_FILTERS_PAGINATION: 'searchTagFiltersPagination_',
        /** Paginated tag search results, keyed by policyIDs.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS: 'searchTagFiltersResults_',
        /** Lookup state for user filter search, keyed by policyIDs.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_SEARCH_USER_FILTERS_STATE: 'searchUserFiltersState_',
        /** Whether a Search list row has keyboard focus, keyed by the row's keyForList, so only the rows whose focus flips re-render.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_SEARCH_ROW_FOCUS: 'searchRowFocus_',
        /** Session-scoped loading flags for a policy's on-demand categories read, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE: 'policyCategoriesLoadingState_',
        /** Session-scoped loading flags for a policy's on-demand tags read, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_POLICY_TAGS_LOADING_STATE: 'policyTagsLoadingState_',
        /** Session-scoped loading flags for a policy's on-demand vendors read, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_POLICY_VENDORS_LOADING_STATE: 'policyVendorsLoadingState_',
        /** Session-scoped loading flags for a policy's connection data read, keyed by policyID. Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE: 'policyConnectionsLoadingState_',
        /** Session-scoped flag for whether a policy's full member list has loaded, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`. */
        RAM_ONLY_POLICY_MEMBERS_LOADING_STATE: 'policyMembersLoadingState_',
        /** The policy lastModified of the last full policy snapshot OpenReport returned, keyed by policyID.
         *  Registered as RAM-only in `setup/index.ts`, so it never outlives the in-memory policy collections it vouches for. */
        RAM_ONLY_FULL_POLICY_SNAPSHOT: 'ramOnlyFullPolicySnapshot_',
        /** Pagination cursors for a report's action list. */
        REPORT_PAGINATION_STATE: 'reportPaginationState_',
        REPORT_ACTIONS: 'reportActions_',
        REPORT_ACTIONS_DRAFTS: 'reportActionsDrafts_',
        REPORT_ACTIONS_PAGES: 'reportActionsPages_',
        REPORT_ACTIONS_REACTIONS: 'reportActionsReactions_',
        REPORT_DRAFT_COMMENT: 'reportDraftComment_',
        REPORT_IS_COMPOSER_FULL_SIZE: 'reportIsComposerFullSize_',
        REPORT_USER_IS_TYPING: 'reportUserIsTyping_',
        PENDING_CONCIERGE_RESPONSE: 'pendingConciergeResponse_',
        CONCIERGE_PENDING_FOLLOWUP_LIST: 'conciergePendingFollowupList_',
        REPORT_USER_IS_LEAVING_ROOM: 'reportUserIsLeavingRoom_',
        TRANSACTION: 'transactions_',
        TRANSACTION_VIOLATIONS: 'transactionViolations_',
        TRANSACTION_DRAFT: 'transactionsDraft_',
        SKIP_CONFIRMATION: 'skipConfirmation_',
        TRANSACTION_BACKUP: 'transactionsBackup_',
        /** Receipt translations keyed by transactionID, then by the viewer's locale */
        RECEIPT_TRANSLATIONS: 'receiptTranslations_',
        SPLIT_TRANSACTION_DRAFT: 'splitTransactionDraft_',
        MERGE_TRANSACTION: 'mergeTransaction_',
        PRIVATE_NOTES_DRAFT: 'privateNotesDraft_',
        RULE_MATCHING_TRANSACTION: 'ruleMatchingTransactions_',
        // Manual expense tab selector
        SELECTED_TAB: 'selectedTab_',

        // Manual expense tab selector
        SELECTED_DISTANCE_REQUEST_TAB: 'selectedDistanceRequestTab_',

        /** This is deprecated, but needed for a migration, so we still need to include it here so that it will be initialized in Onyx.init */
        DEPRECATED_POLICY_MEMBER_LIST: 'policyMemberList_',

        /**
         * Auth's verdict on an expense's edits, keyed by expense then by field. A field reads true once the same value
         * has been given to the same merchant often enough for a merchant rule to be worth offering.
         */
        SUGGEST_NEW_RULE_CREATION: 'suggestNewRuleCreation_',

        // Search Page related
        SNAPSHOT: 'snapshot_',

        /** One entry per Insights dashboard and set of filters, keyed by dashboard ID and query hash, holding everything the backend returns for it */
        INSIGHTS: 'insights_',

        /** The latest successful GetInsights request for each Insights dashboard and set of filters, with the tag levels its response listed, keyed like the Insights collection.
         *  Only the latest request writes it, unlike the tag levels GetInsights stores on the dashboard entry, which a slower, older response can replace. */
        INSIGHTS_TAG_LEVELS: 'insightsTagLevels_',

        /** Data of the Insights Details panels, keyed by a hash of the graph, filters, period and item */
        INSIGHTS_DETAILS: 'insightsDetails_',

        // Shared NVPs
        /** Collection of agent prompts keyed by agent accountID, representing agents owned by the current user */
        /** Deprecated. Use agent_ instead */
        SHARED_NVP_AGENT_PROMPT: 'sharedNVP_agentPrompt_',

        /** Collection of objects where each object represents the owner of the workspace that is past due billing AND the user is a member of. */
        SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END: 'sharedNVP_private_billingGracePeriodEnd_',

        /** The collection of card feeds */
        SHARED_NVP_PRIVATE_DOMAIN_MEMBER: 'sharedNVP_private_domain_member_',

        /** Collection of domain security groups, keyed as <securityGroupID>_<domainAccountID> (the domain account owns the shared NVP) */
        SHARED_NVP_SECURITY_GROUP: 'sharedNVP_domain_securityGroup_',

        /**
         * Stores the card list for a given fundID and feed in the format: cards_<fundID>_<bankName>
         * So for example: cards_12345_Expensify Card
         */
        WORKSPACE_CARDS_LIST: 'cards_',

        PRIVATE_EXPENSIFY_CARD_SETTINGS: 'private_expensifyCardSettings_',

        /** Expensify cards bank account for a given workspace */
        EXPENSIFY_CARD_BANK_ACCOUNT_METADATA: 'expensifyCardBankAccountMetadata_',

        /** Expensify cards manual billing setting */
        PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING: 'private_expensifyCardManualBilling_',

        /** Stores which connection is set up to use Continuous Reconciliation */
        EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION: 'expensifyCard_continuousReconciliationConnection_',

        /** The value that indicates whether Continuous Reconciliation should be used on the domain */
        EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION: 'expensifyCard_useContinuousReconciliation_',

        /** Pending action for continuous reconciliation enabled status */
        EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION: 'expensifyCard_useContinuousReconciliationPendingAction_',

        /** The selected accounting integration bank account ID for card reconciliation */
        EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID: 'expensifyCard_bankAccount_',

        /** Stores which connection is set up to use Travel Billing Continuous Reconciliation */
        TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION: 'travelInvoicing_continuousReconciliationConnection_',

        /** The value that indicates whether Travel Billing Continuous Reconciliation should be used on the workspace */
        TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION: 'travelInvoicing_useContinuousReconciliation_',

        /** Pending action for Travel Billing Continuous Reconciliation enabled status */
        TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION: 'travelInvoicing_useContinuousReconciliationPendingAction_',

        /** The selected accounting integration bank account ID for Travel Billing reconciliation */
        TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID: 'travelInvoicing_reconciliationBankAccount_',

        /** Currently displaying feed */
        LAST_SELECTED_FEED: 'lastSelectedFeed_',

        /** Currently displaying Expensify Card feed */
        LAST_SELECTED_EXPENSIFY_CARD_FEED: 'lastSelectedExpensifyCardFeed_',

        /**  Whether the bank account chosen for Expensify Card in on verification waitlist */
        NVP_EXPENSIFY_ON_CARD_WAITLIST: 'nvp_expensify_onCardWaitlist_',

        NVP_EXPENSIFY_REPORT_PDF_FILENAME: 'nvp_expensify_report_PDFFilename_',

        /** Marker written when the user has already requested to unlock a locked business bank account */
        NVP_LOCKED_VBA_UNLOCK_REQUESTED: 'nvp_expensify_vbaUnlockRequested_',

        /** The last submission method (Submit / Submit via PDF) the user chose on a given workspace, so the Submit button can default to it. Keyed by policyID. */
        NVP_PREFERRED_REPORT_SUBMISSION_METHOD: 'preferredReportSubmissionMethod_',

        /** Stores the information about the state of issuing a new card */
        RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD: 'issueNewExpensifyCard_',

        /** Stored the user information with whom bank account is being shared */
        BANK_ACCOUNT_SHARE_DETAILS: 'expensify_bankAccountShare_',

        /** SAML login metadata for a domain */
        SAML_METADATA: 'saml_metadata_',

        DOMAIN_PENDING_ACTIONS: 'domainPendingActions_',

        /** Errors related to a domain */
        DOMAIN_ERRORS: 'domainErrors_',

        /** Newly added domain item identifiers pending a scroll-and-highlight animation */
        DOMAIN_HIGHLIGHT_ITEMS: 'domainHighlightItems_',

        /**
         * Local passkeys storage for WebAuthn/Passkeys authentication.
         * Stores passkey credentials registered on this specific browser/device.
         * Key format: passkey_${userId}
         */
        PASSKEY_CREDENTIALS: 'passkeyCredentials_',

        /** Holds information about device-specific biometrics which:
         * - does need to be persisted across logout (but not uninstallation)
         * - does not need to be kept in secure storage
         * Key format: deviceBiometrics_${accountID}
         */
        DEVICE_BIOMETRICS: 'deviceBiometrics_',
    },

    /** List of Form ids */
    FORMS: {
        CREATE_BILL_FORM: 'createBillForm',
        CREATE_BILL_FORM_DRAFT: 'createBillFormDraft',
        ADD_PAYMENT_CARD_FORM: 'addPaymentCardForm',
        ADD_PAYMENT_CARD_FORM_DRAFT: 'addPaymentCardFormDraft',
        WORKSPACE_SETTINGS_FORM: 'workspaceSettingsForm',
        WORKSPACE_CATEGORY_FORM: 'workspaceCategoryForm',
        WORKSPACE_VENDOR_FORM: 'workspaceVendorForm',
        WORKSPACE_CONFIRMATION_FORM: 'workspaceConfirmationForm',
        WORKSPACE_CONFIRMATION_FORM_DRAFT: 'workspaceConfirmationFormDraft',
        WORKSPACE_DUPLICATE_FORM: 'workspaceDuplicateForm',
        WORKSPACE_DUPLICATE_FORM_DRAFT: 'workspaceDuplicateFormDraft',
        WORKSPACE_CATEGORY_FORM_DRAFT: 'workspaceCategoryFormDraft',
        WORKSPACE_VENDOR_FORM_DRAFT: 'workspaceVendorFormDraft',
        WORKSPACE_CATEGORY_DESCRIPTION_HINT_FORM: 'workspaceCategoryDescriptionHintForm',
        WORKSPACE_CATEGORY_DESCRIPTION_HINT_FORM_DRAFT: 'workspaceCategoryDescriptionHintFormDraft',
        WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM: 'workspaceCategoryFlagAmountsOverForm',
        WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM_DRAFT: 'workspaceCategoryFlagAmountsOverFormDraft',
        WORKSPACE_TAG_FORM: 'workspaceTagForm',
        WORKSPACE_TAG_FORM_DRAFT: 'workspaceTagFormDraft',
        WORKSPACE_SETTINGS_FORM_DRAFT: 'workspaceSettingsFormDraft',
        WORKSPACE_DESCRIPTION_FORM: 'workspaceDescriptionForm',
        WORKSPACE_MEMBER_CUSTOM_FIELD_FORM: 'WorkspaceMemberCustomFieldForm',
        WORKSPACE_MEMBER_CUSTOM_FIELD_FORM_DRAFT: 'WorkspaceMemberCustomFieldFormDraft',
        WORKSPACE_MEMBER_DISPLAY_NAME_FORM: 'WorkspaceMemberDisplayNameForm',
        WORKSPACE_MEMBER_DISPLAY_NAME_FORM_DRAFT: 'WorkspaceMemberDisplayNameFormDraft',
        WORKSPACE_DESCRIPTION_FORM_DRAFT: 'workspaceDescriptionFormDraft',
        WORKSPACE_CLIENT_ID_FORM: 'workspaceClientIDForm',
        WORKSPACE_CLIENT_ID_FORM_DRAFT: 'workspaceClientIDFormDraft',
        WORKSPACE_TAX_CUSTOM_NAME: 'workspaceTaxCustomName',
        WORKSPACE_TAX_CUSTOM_NAME_DRAFT: 'workspaceTaxCustomNameDraft',
        WORKSPACE_COMPANY_CARD_FEED_NAME: 'workspaceCompanyCardFeedName',
        WORKSPACE_COMPANY_CARD_FEED_NAME_DRAFT: 'workspaceCompanyCardFeedNameDraft',
        EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM: 'editCompanyCardName',
        EDIT_WORKSPACE_COMPANY_CARD_NAME_DRAFT_FORM: 'editCompanyCardNameDraft',
        IMPORT_TRANSACTIONS_FORM: 'importTransactionsForm',
        IMPORT_TRANSACTIONS_FORM_DRAFT: 'importTransactionsFormDraft',
        EDIT_PERSONAL_CARD_NAME_FORM: 'editPersonalCardName',
        EDIT_PERSONAL_CARD_NAME_FORM_DRAFT: 'editPersonalCardNameDraft',
        EDIT_BANK_ACCOUNT_NICKNAME_FORM: 'editBankAccountNickname',
        EDIT_BANK_ACCOUNT_NICKNAME_FORM_DRAFT: 'editBankAccountNicknameDraft',
        WORKSPACE_REPORT_FIELDS_FORM: 'workspaceReportFieldForm',
        WORKSPACE_REPORT_FIELDS_FORM_DRAFT: 'workspaceReportFieldFormDraft',
        POLICY_CREATE_DISTANCE_RATE_FORM: 'policyCreateDistanceRateForm',
        POLICY_CREATE_DISTANCE_RATE_FORM_DRAFT: 'policyCreateDistanceRateFormDraft',
        POLICY_DISTANCE_RATE_EDIT_FORM: 'policyDistanceRateEditForm',
        POLICY_DISTANCE_RATE_NAME_EDIT_FORM: 'policyDistanceRateNameEditForm',
        POLICY_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT_FORM: 'policyDistanceRateTaxReclaimableOnEditForm',
        POLICY_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT_FORM_DRAFT: 'policyDistanceRateTaxReclaimableOnEditFormDraft',
        POLICY_DISTANCE_RATE_EDIT_FORM_DRAFT: 'policyDistanceRateEditFormDraft',
        POLICY_DISTANCE_RATE_NAME_EDIT_FORM_DRAFT: 'policyDistanceRateNameEditFormDraft',
        CLOSE_ACCOUNT_FORM: 'closeAccount',
        CLOSE_ACCOUNT_FORM_DRAFT: 'closeAccountDraft',
        DISPLAY_NAME_FORM: 'displayNameForm',
        DISPLAY_NAME_FORM_DRAFT: 'displayNameFormDraft',
        ONBOARDING_PERSONAL_DETAILS_FORM: 'onboardingPersonalDetailsForm',
        ONBOARDING_PERSONAL_DETAILS_FORM_DRAFT: 'onboardingPersonalDetailsFormDraft',
        ROOM_NAME_FORM: 'roomNameForm',
        ROOM_NAME_FORM_DRAFT: 'roomNameFormDraft',
        CHRONOS_SCHEDULE_OOO_FORM: 'chronosScheduleOOOForm',
        CHRONOS_SCHEDULE_OOO_FORM_DRAFT: 'chronosScheduleOOOFormDraft',
        REPORT_DESCRIPTION_FORM: 'reportDescriptionForm',
        REPORT_DESCRIPTION_FORM_DRAFT: 'reportDescriptionFormDraft',
        WORKSPACE_INVITE_MESSAGE_FORM: 'workspaceInviteMessageForm',
        WORKSPACE_INVITE_MESSAGE_FORM_DRAFT: 'workspaceInviteMessageFormDraft',
        HOME_ADDRESS_FORM: 'homeAddressForm',
        HOME_ADDRESS_FORM_DRAFT: 'homeAddressFormDraft',
        PERSONAL_DETAILS_FORM: 'personalDetailsForm',
        PERSONAL_DETAILS_FORM_DRAFT: 'personalDetailsFormDraft',
        COLLECT_DEPOSIT_ACCOUNT_FORM: 'collectDepositAccountForm',
        COLLECT_DEPOSIT_ACCOUNT_FORM_DRAFT: 'collectDepositAccountFormDraft',
        INTERNATIONAL_BANK_ACCOUNT_FORM: 'internationalBankAccountForm',
        INTERNATIONAL_BANK_ACCOUNT_FORM_DRAFT: 'internationalBankAccountFormDraft',
        DYNAMIC_FORM_LIST_ITEM_FORM: 'dynamicFormListItemForm',
        DYNAMIC_FORM_LIST_ITEM_FORM_DRAFT: 'dynamicFormListItemFormDraft',
        WISE_BUSINESS_ONBOARDING_FORM: 'wiseBusinessOnboardingForm',
        WISE_BUSINESS_ONBOARDING_FORM_DRAFT: 'wiseBusinessOnboardingFormDraft',
        NEW_ROOM_FORM: 'newRoomForm',
        NEW_ROOM_FORM_DRAFT: 'newRoomFormDraft',
        NEW_TASK_FORM: 'newTaskForm',
        NEW_TASK_FORM_DRAFT: 'newTaskFormDraft',
        EDIT_TASK_FORM: 'editTaskForm',
        EDIT_TASK_FORM_DRAFT: 'editTaskFormDraft',
        MONEY_REQUEST_DESCRIPTION_FORM: 'moneyRequestDescriptionForm',
        MONEY_REQUEST_DESCRIPTION_FORM_DRAFT: 'moneyRequestDescriptionFormDraft',
        MONEY_REQUEST_MERCHANT_FORM: 'moneyRequestMerchantForm',
        MONEY_REQUEST_MERCHANT_FORM_DRAFT: 'moneyRequestMerchantFormDraft',
        MONEY_REQUEST_DATE_FORM: 'moneyRequestCreatedForm',
        MONEY_REQUEST_DATE_FORM_DRAFT: 'moneyRequestCreatedFormDraft',
        MONEY_REQUEST_HOLD_FORM: 'moneyHoldReasonForm',
        MONEY_REQUEST_HOLD_FORM_DRAFT: 'moneyHoldReasonFormDraft',
        MONEY_REQUEST_REJECT_FORM: 'moneyRejectReasonForm',
        MONEY_REQUEST_REJECT_FORM_DRAFT: 'moneyRejectReasonFormDraft',
        REPORT_REJECT_FORM: 'reportRejectForm',
        REPORT_REJECT_FORM_DRAFT: 'reportRejectFormDraft',
        MONEY_REQUEST_COMPANY_INFO_FORM: 'moneyRequestCompanyInfoForm',
        MONEY_REQUEST_COMPANY_INFO_FORM_DRAFT: 'moneyRequestCompanyInfoFormDraft',
        MONEY_REQUEST_TIME_FORM: 'moneyRequestTimeForm',
        MONEY_REQUEST_TIME_FORM_DRAFT: 'moneyRequestTimeFormDraft',
        MONEY_REQUEST_SUBRATE_FORM: 'moneyRequestSubrateForm',
        MONEY_REQUEST_SUBRATE_FORM_DRAFT: 'moneyRequestSubrateFormDraft',
        NEW_CONTACT_METHOD_FORM: 'newContactMethodForm',
        NEW_CONTACT_METHOD_FORM_DRAFT: 'newContactMethodFormDraft',
        WAYPOINT_FORM: 'waypointForm',
        WAYPOINT_FORM_DRAFT: 'waypointFormDraft',
        SETTINGS_STATUS_SET_FORM: 'settingsStatusSetForm',
        SETTINGS_STATUS_SET_FORM_DRAFT: 'settingsStatusSetFormDraft',
        SETTINGS_STATUS_CLEAR_DATE_FORM: 'settingsStatusClearDateForm',
        SETTINGS_STATUS_CLEAR_DATE_FORM_DRAFT: 'settingsStatusClearDateFormDraft',
        VACATION_DELEGATE_FORM: 'vacationDelegateForm',
        VACATION_DELEGATE_FORM_DRAFT: 'vacationDelegateFormDraft',
        CHANGE_BILLING_CURRENCY_FORM: 'billingCurrencyForm',
        CHANGE_BILLING_CURRENCY_FORM_DRAFT: 'billingCurrencyFormDraft',
        PRIVATE_NOTES_FORM: 'privateNotesForm',
        PRIVATE_NOTES_FORM_DRAFT: 'privateNotesFormDraft',
        I_KNOW_A_TEACHER_FORM: 'iKnowTeacherForm',
        I_KNOW_A_TEACHER_FORM_DRAFT: 'iKnowTeacherFormDraft',
        INTRO_SCHOOL_PRINCIPAL_FORM: 'introSchoolPrincipalForm',
        INTRO_SCHOOL_PRINCIPAL_FORM_DRAFT: 'introSchoolPrincipalFormDraft',
        REPORT_PHYSICAL_CARD_FORM: 'requestPhysicalCardForm',
        REPORT_PHYSICAL_CARD_FORM_DRAFT: 'requestPhysicalCardFormDraft',
        REPORT_VIRTUAL_CARD_FRAUD: 'reportVirtualCardFraudForm',
        REPORT_VIRTUAL_CARD_FRAUD_DRAFT: 'reportVirtualCardFraudFormDraft',
        REPORT_FIELDS_EDIT_FORM: 'reportFieldsEditForm',
        REPORT_FIELDS_EDIT_FORM_DRAFT: 'reportFieldsEditFormDraft',
        REIMBURSEMENT_ACCOUNT_FORM: 'reimbursementAccount',
        REIMBURSEMENT_ACCOUNT_FORM_DRAFT: 'reimbursementAccountDraft',
        ENTER_SINGER_INFO_FORM: 'enterSignerInfoForm',
        ENTER_SINGER_INFO_FORM_DRAFT: 'enterSignerInfoFormDraft',
        PERSONAL_BANK_ACCOUNT_FORM: 'personalBankAccount',
        PERSONAL_BANK_ACCOUNT_FORM_DRAFT: 'personalBankAccountDraft',
        DISABLE_AUTO_RENEW_SURVEY_FORM: 'disableAutoRenewSurveyForm',
        DISABLE_AUTO_RENEW_SURVEY_FORM_DRAFT: 'disableAutoRenewSurveyFormDraft',
        CANCEL_SUBSCRIPTION_FORM: 'cancelSubscriptionForm',
        CANCEL_SUBSCRIPTION_FORM_DRAFT: 'cancelSubscriptionFormDraft',
        EXIT_SURVEY_RESPONSE_FORM: 'exitSurveyResponseForm',
        EXIT_SURVEY_RESPONSE_FORM_DRAFT: 'exitSurveyResponseFormDraft',
        WALLET_ADDITIONAL_DETAILS: 'walletAdditionalDetails',
        WALLET_ADDITIONAL_DETAILS_DRAFT: 'walletAdditionalDetailsDraft',
        POLICY_TAG_NAME_FORM: 'policyTagNameForm',
        POLICY_TAG_NAME_FORM_DRAFT: 'policyTagNameFormDraft',
        WORKSPACE_NEW_TAX_FORM: 'workspaceNewTaxForm',
        WORKSPACE_NEW_TAX_FORM_DRAFT: 'workspaceNewTaxFormDraft',
        WORKSPACE_SUBMISSION_FREQUENCY_FORM: 'workspaceSubmissionFrequencyForm',
        WORKSPACE_SUBMISSION_FREQUENCY_FORM_DRAFT: 'workspaceSubmissionFrequencyFormDraft',
        WORKSPACE_TAX_NAME_FORM: 'workspaceTaxNameForm',
        WORKSPACE_TAX_CODE_FORM: 'workspaceTaxCodeForm',
        WORKSPACE_TAX_CODE_FORM_DRAFT: 'workspaceTaxCodeFormDraft',
        WORKSPACE_TAX_NAME_FORM_DRAFT: 'workspaceTaxNameFormDraft',
        WORKSPACE_INVOICES_COMPANY_NAME_FORM: 'workspaceInvoicesCompanyNameForm',
        WORKSPACE_INVOICES_COMPANY_NAME_FORM_DRAFT: 'workspaceInvoicesCompanyNameFormDraft',
        WORKSPACE_INVOICES_COMPANY_WEBSITE_FORM: 'workspaceInvoicesCompanyWebsiteForm',
        WORKSPACE_INVOICES_COMPANY_WEBSITE_FORM_DRAFT: 'workspaceInvoicesCompanyWebsiteFormDraft',
        WORKSPACE_TIME_TRACKING_DEFAULT_RATE_FORM: 'workspaceTimeTrackingDefaultRateForm',
        WORKSPACE_TIME_TRACKING_DEFAULT_RATE_FORM_DRAFT: 'workspaceTimeTrackingDefaultRateFormDraft',
        NEW_CHAT_NAME_FORM: 'newChatNameForm',
        NEW_CHAT_NAME_FORM_DRAFT: 'newChatNameFormDraft',
        SUBSCRIPTION_SIZE_FORM: 'subscriptionSizeForm',
        SUBSCRIPTION_SIZE_FORM_DRAFT: 'subscriptionSizeFormDraft',
        SUBSCRIPTION_EXPENSIFY_CODE_FORM: 'subscriptionExpensifyCodeForm',
        SUBSCRIPTION_EXPENSIFY_CODE_FORM_DRAFT: 'subscriptionExpensifyCodeFormDraft',
        ISSUE_NEW_EXPENSIFY_CARD_FORM: 'issueNewExpensifyCard',
        ISSUE_NEW_EXPENSIFY_CARD_FORM_DRAFT: 'issueNewExpensifyCardDraft',
        ADD_NEW_CARD_FEED_FORM: 'addNewCardFeed',
        ADD_NEW_CARD_FEED_FORM_DRAFT: 'addNewCardFeedDraft',
        COMPANY_CARD_LAYOUT_NAME_FORM: 'companyCardLayoutNameForm',
        COMPANY_CARD_LAYOUT_NAME_FORM_DRAFT: 'companyCardLayoutNameFormDraft',
        EDIT_EXPENSIFY_CARD_NAME_FORM: 'editExpensifyCardName',
        EDIT_EXPENSIFY_CARD_NAME_DRAFT_FORM: 'editExpensifyCardNameDraft',
        EDIT_EXPENSIFY_CARD_LIMIT_FORM: 'editExpensifyCardLimit',
        EDIT_EXPENSIFY_CARD_LIMIT_DRAFT_FORM: 'editExpensifyCardLimitDraft',
        SETTLE_EXPENSIFY_CARD_BALANCE_FORM: 'settleExpensifyCardBalance',
        SETTLE_EXPENSIFY_CARD_BALANCE_DRAFT_FORM: 'settleExpensifyCardBalanceDraft',
        EDIT_TRAVEL_BILLING_MONTHLY_LIMIT_FORM: 'editTravelBillingMonthlyLimit',
        EDIT_TRAVEL_BILLING_MONTHLY_LIMIT_DRAFT_FORM: 'editTravelBillingMonthlyLimitDraft',
        TRAVEL_LEGAL_ENTITY_TAX_ID_FORM: 'travelLegalEntityTaxIDForm',
        TRAVEL_LEGAL_ENTITY_TAX_ID_DRAFT_FORM: 'travelLegalEntityTaxIDFormDraft',
        EDIT_EXPENSIFY_CARD_LIMIT_TYPE_FORM: 'editExpensifyCardLimitType',
        EDIT_EXPENSIFY_CARD_LIMIT_TYPE_DRAFT_FORM: 'editExpensifyCardLimitTypeDraft',
        SAGE_INTACCT_CREDENTIALS_FORM: 'sageIntacctCredentialsForm',
        SAGE_INTACCT_CREDENTIALS_FORM_DRAFT: 'sageIntacctCredentialsFormDraft',
        NETSUITE_CUSTOM_FIELD_FORM: 'netSuiteCustomFieldForm',
        NETSUITE_CUSTOM_FIELD_FORM_DRAFT: 'netSuiteCustomFieldFormDraft',
        NETSUITE_CUSTOM_SEGMENT_ADD_FORM: 'netSuiteCustomSegmentAddForm',
        NETSUITE_CUSTOM_SEGMENT_ADD_FORM_DRAFT: 'netSuiteCustomSegmentAddFormDraft',
        NETSUITE_CUSTOM_LIST_ADD_FORM: 'netSuiteCustomListAddForm',
        NETSUITE_CUSTOM_LIST_ADD_FORM_DRAFT: 'netSuiteCustomListAddFormDraft',
        NETSUITE_TOKEN_INPUT_FORM: 'netsuiteTokenInputForm',
        NETSUITE_TOKEN_INPUT_FORM_DRAFT: 'netsuiteTokenInputFormDraft',
        NETSUITE_CUSTOM_FORM_ID_FORM: 'netsuiteCustomFormIDForm',
        NETSUITE_CUSTOM_FORM_ID_FORM_DRAFT: 'netsuiteCustomFormIDFormDraft',
        SAGE_INTACCT_DIMENSION_TYPE_FORM: 'sageIntacctDimensionTypeForm',
        SAGE_INTACCT_DIMENSION_TYPE_FORM_DRAFT: 'sageIntacctDimensionTypeFormDraft',
        SEARCH_ADVANCED_FILTERS_FORM: 'searchAdvancedFiltersForm',
        SEARCH_ADVANCED_FILTERS_FORM_DRAFT: 'searchAdvancedFiltersFormDraft',
        SEARCH_SAVE_FORM: 'searchSaveForm',
        SEARCH_SAVE_FORM_DRAFT: 'searchSaveFormDraft',
        SEARCH_SAVED_SEARCH_RENAME_FORM: 'searchSavedSearchRenameForm',
        SEARCH_SAVED_SEARCH_RENAME_FORM_DRAFT: 'searchSavedSearchRenameFormDraft',
        TEXT_PICKER_MODAL_FORM: 'textPickerModalForm',
        TEXT_PICKER_MODAL_FORM_DRAFT: 'textPickerModalFormDraft',
        REPORTS_DEFAULT_TITLE_MODAL_FORM: 'ReportsDefaultTitleModalForm',
        REPORTS_DEFAULT_TITLE_MODAL_FORM_DRAFT: 'ReportsDefaultTitleModalFormDraft',
        RESET_DOMAIN_FORM: 'resetDomainForm',
        RESET_DOMAIN_FORM_DRAFT: 'resetDomainFormDraft',
        RULES_AUTO_APPROVE_REPORTS_UNDER_MODAL_FORM: 'rulesAutoApproveReportsUnderModalForm',
        RULES_AUTO_APPROVE_REPORTS_UNDER_MODAL_FORM_DRAFT: 'rulesAutoApproveReportsUnderModalFormDraft',
        RULES_RANDOM_REPORT_AUDIT_MODAL_FORM: 'rulesRandomReportAuditModalForm',
        RULES_RANDOM_REPORT_AUDIT_MODAL_FORM_DRAFT: 'rulesRandomReportAuditModalFormDraft',
        RULES_AUTO_PAY_REPORTS_UNDER_MODAL_FORM: 'rulesAutoPayReportsUnderModalForm',
        RULES_AUTO_PAY_REPORTS_UNDER_MODAL_FORM_DRAFT: 'rulesAutoPayReportsUnderModalFormDraft',
        RULES_REQUIRED_RECEIPT_AMOUNT_FORM: 'rulesRequiredReceiptAmountForm',
        RULES_REQUIRED_RECEIPT_AMOUNT_FORM_DRAFT: 'rulesRequiredReceiptAmountFormDraft',
        RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM: 'rulesRequiredItemizedReceiptAmountForm',
        RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM_DRAFT: 'rulesRequiredItemizedReceiptAmountFormDraft',
        RULES_REQUIRE_RECEIPTS_FORM: 'rulesRequireReceiptsForm',
        RULES_REQUIRE_RECEIPTS_FORM_DRAFT: 'rulesRequireReceiptsFormDraft',
        RULES_MAX_EXPENSE_AMOUNT_FORM: 'rulesMaxExpenseAmountForm',
        RULES_MAX_EXPENSE_AMOUNT_FORM_DRAFT: 'rulesMaxExpenseAmountFormDraft',
        RULES_MAX_EXPENSE_AGE_FORM: 'rulesMaxExpenseAgeForm',
        RULES_MAX_EXPENSE_AGE_FORM_DRAFT: 'rulesMaxExpenseAgeFormDraft',
        RULES_CUSTOM_FORM: 'rulesCustomForm',
        RULES_CUSTOM_FORM_DRAFT: 'rulesCustomFormDraft',
        DEBUG_DETAILS_FORM: 'debugDetailsForm',
        DEBUG_DETAILS_FORM_DRAFT: 'debugDetailsFormDraft',
        ONBOARDING_WORK_EMAIL_FORM: 'onboardingWorkEmailForm',
        ONBOARDING_WORK_EMAIL_FORM_DRAFT: 'onboardingWorkEmailFormDraft',
        MERGE_ACCOUNT_DETAILS_FORM: 'mergeAccountDetailsForm',
        MERGE_ACCOUNT_DETAILS_FORM_DRAFT: 'mergeAccountDetailsFormDraft',
        WORKSPACE_PER_DIEM_FORM: 'workspacePerDiemForm',
        WORKSPACE_PER_DIEM_FORM_DRAFT: 'workspacePerDiemFormDraft',
        ENABLE_GLOBAL_REIMBURSEMENTS: 'enableGlobalReimbursementsForm',
        ENABLE_GLOBAL_REIMBURSEMENTS_DRAFT: 'enableGlobalReimbursementsFormDraft',
        CREATE_DOMAIN_FORM: 'createDomainForm',
        CREATE_DOMAIN_FORM_DRAFT: 'createDomainFormDraft',
        SPLIT_EXPENSE_EDIT_DATES: 'splitExpenseEditDates',
        SPLIT_EXPENSE_EDIT_DATES_DRAFT: 'splitExpenseEditDatesDraft',
        EXPENSE_RULE_FORM: 'expenseRuleForm',
        EXPENSE_RULE_FORM_DRAFT: 'expenseRuleFormDraft',
        MERCHANT_RULE_FORM: 'merchantRuleForm',
        MERCHANT_RULE_FORM_DRAFT: 'merchantRuleFormDraft',
        REQUIRE_FIELDS_RULE_FORM: 'requireFieldsRuleForm',
        REQUIRE_FIELDS_RULE_FORM_DRAFT: 'requireFieldsRuleFormDraft',
        FLAG_FOR_REVIEW_RULE_FORM: 'flagForReviewRuleForm',
        FLAG_FOR_REVIEW_RULE_FORM_DRAFT: 'flagForReviewRuleFormDraft',
        MERCHANT_TYPE_RULE_FORM: 'merchantTypeRuleForm',
        MERCHANT_TYPE_RULE_FORM_DRAFT: 'merchantTypeRuleFormDraft',
        FLAG_FOR_REVIEW_RULE_MAX_AMOUNT_FORM: 'flagForReviewRuleMaxAmountForm',
        FLAG_FOR_REVIEW_RULE_MAX_AMOUNT_FORM_DRAFT: 'flagForReviewRuleMaxAmountFormDraft',
        SPEND_RULE_FORM: 'spendRuleForm',
        SPEND_RULE_FORM_DRAFT: 'spendRuleFormDraft',
        ADD_DOMAIN_MEMBER_FORM: 'addDomainMemberForm',
        ADD_DOMAIN_MEMBER_FORM_DRAFT: 'addDomainMemberFormDraft',
        EDIT_DOMAIN_GROUP_NAME_FORM: 'editDomainGroupNameForm',
        EDIT_DOMAIN_GROUP_NAME_FORM_DRAFT: 'editDomainGroupNameFormDraft',
        SPEND_RULE_MAX_AMOUNT_FORM: 'spendRuleMaxAmountForm',
        SPEND_RULE_MAX_AMOUNT_FORM_DRAFT: 'spendRuleMaxAmountFormDraft',
        SPEND_RULE_MERCHANT_EDIT_FORM: 'spendRuleMerchantEditForm',
        SPEND_RULE_MERCHANT_EDIT_FORM_DRAFT: 'spendRuleMerchantEditFormDraft',
        ADD_AGENT_FORM: 'addAgentForm',
        ADD_AGENT_FORM_DRAFT: 'addAgentFormDraft',
        CREATE_DOMAIN_GROUP_FORM: 'createDomainGroupForm',
        CREATE_DOMAIN_GROUP_FORM_DRAFT: 'createDomainGroupFormDraft',
        EDIT_AGENT_NAME_FORM: 'editAgentNameForm',
        EDIT_AGENT_NAME_FORM_DRAFT: 'editAgentNameFormDraft',
        EDIT_AGENT_PROMPT_FORM: 'editAgentPromptForm',
        EDIT_AGENT_PROMPT_FORM_DRAFT: 'editAgentPromptFormDraft',
        ADD_AGENT_RULE_FORM: 'addAgentRuleForm',
        ADD_AGENT_RULE_FORM_DRAFT: 'addAgentRuleFormDraft',
        NEW_RULE_PROMPT_FORM: 'newRulePromptForm',
        NEW_RULE_PROMPT_FORM_DRAFT: 'newRulePromptFormDraft',
        EDIT_AGENT_RULE_FORM: 'editAgentRuleForm',
        EDIT_AGENT_RULE_FORM_DRAFT: 'editAgentRuleFormDraft',
        WORKSPACE_OFFICE_LOCATION_FORM: 'workspaceOfficeLocationForm',
        WORKSPACE_OFFICE_LOCATION_FORM_DRAFT: 'workspaceOfficeLocationFormDraft',
        RILLET_CREDENTIALS_FORM: 'rilletCredentialsForm',
        RILLET_CREDENTIALS_FORM_DRAFT: 'rilletCredentialsFormDraft',
        DUALENTRY_CREDENTIALS_FORM: 'dualEntryCredentialsForm',
        DUALENTRY_CREDENTIALS_FORM_DRAFT: 'dualEntryCredentialsFormDraft',
        CAMPFIRE_CREDENTIALS_FORM: 'campfireCredentialsForm',
        CAMPFIRE_CREDENTIALS_FORM_DRAFT: 'campfireCredentialsFormDraft',
        BUSINESS_CENTRAL_CREDENTIALS_FORM: 'businessCentralCredentialsForm',
        BUSINESS_CENTRAL_CREDENTIALS_FORM_DRAFT: 'businessCentralCredentialsFormDraft',
        ODOO_CREDENTIALS_FORM: 'odooCredentialsForm',
        ODOO_CREDENTIALS_FORM_DRAFT: 'odooCredentialsFormDraft',
        ABA_WITHDRAWAL_ACCOUNT_FORM: 'abaWithdrawalAccountForm',
        ABA_WITHDRAWAL_ACCOUNT_FORM_DRAFT: 'abaWithdrawalAccountFormDraft',
        ABA_DEPOSIT_ACCOUNT_FORM: 'abaDepositAccountForm',
        ABA_DEPOSIT_ACCOUNT_FORM_DRAFT: 'abaDepositAccountFormDraft',
    },
    DERIVED: {
        HAS_SENT_INVOICE_REPORT: 'hasSentInvoiceReport',
        RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID: 'approvalRulesByPolicyID',
        RAM_ONLY_CONCIERGE_THREADS: 'conciergeThreads',
    },

    /** Stores HybridApp specific state required to interoperate with OldDot */
    HYBRID_APP: 'hybridApp',
} as const;

type AllOnyxKeys = DeepValueOf<typeof ONYXKEYS>;

type OnyxFormValuesMapping = {
    [ONYXKEYS.FORMS.CREATE_BILL_FORM]: FormTypes.CreateBillForm;
    [ONYXKEYS.FORMS.ADD_PAYMENT_CARD_FORM]: FormTypes.AddPaymentCardForm;
    [ONYXKEYS.FORMS.WORKSPACE_SETTINGS_FORM]: FormTypes.WorkspaceSettingsForm;
    [ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FORM]: FormTypes.WorkspaceCategoryForm;
    [ONYXKEYS.FORMS.WORKSPACE_VENDOR_FORM]: FormTypes.WorkspaceVendorForm;
    [ONYXKEYS.FORMS.WORKSPACE_CONFIRMATION_FORM]: FormTypes.WorkspaceConfirmationForm;
    [ONYXKEYS.FORMS.WORKSPACE_DUPLICATE_FORM]: FormTypes.WorkspaceDuplicateForm;
    [ONYXKEYS.FORMS.WORKSPACE_TAG_FORM]: FormTypes.WorkspaceTagForm;
    [ONYXKEYS.FORMS.WORKSPACE_TAX_CUSTOM_NAME]: FormTypes.WorkspaceTaxCustomName;
    [ONYXKEYS.FORMS.WORKSPACE_COMPANY_CARD_FEED_NAME]: FormTypes.WorkspaceCompanyCardFeedName;
    [ONYXKEYS.FORMS.EDIT_WORKSPACE_COMPANY_CARD_NAME_FORM]: FormTypes.WorkspaceCompanyCardEditName;
    [ONYXKEYS.FORMS.IMPORT_TRANSACTIONS_FORM]: FormTypes.ImportTransactionsForm;
    [ONYXKEYS.FORMS.EDIT_PERSONAL_CARD_NAME_FORM]: FormTypes.EditPersonalCardNameForm;
    [ONYXKEYS.FORMS.EDIT_BANK_ACCOUNT_NICKNAME_FORM]: FormTypes.EditBankAccountNicknameForm;
    [ONYXKEYS.FORMS.WORKSPACE_REPORT_FIELDS_FORM]: FormTypes.WorkspaceReportFieldForm;
    [ONYXKEYS.FORMS.WORKSPACE_CATEGORY_DESCRIPTION_HINT_FORM]: FormTypes.WorkspaceCategoryDescriptionHintForm;
    [ONYXKEYS.FORMS.WORKSPACE_CATEGORY_FLAG_AMOUNTS_OVER_FORM]: FormTypes.WorkspaceCategoryFlagAmountsOverForm;
    [ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM]: FormTypes.CloseAccountForm;
    [ONYXKEYS.FORMS.DISPLAY_NAME_FORM]: FormTypes.DisplayNameForm;
    [ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM]: FormTypes.DisplayNameForm;
    [ONYXKEYS.FORMS.ROOM_NAME_FORM]: FormTypes.RoomNameForm;
    [ONYXKEYS.FORMS.CHRONOS_SCHEDULE_OOO_FORM]: FormTypes.ChronosScheduleOOOForm;
    [ONYXKEYS.FORMS.REPORT_DESCRIPTION_FORM]: FormTypes.ReportDescriptionForm;
    [ONYXKEYS.FORMS.WORKSPACE_INVITE_MESSAGE_FORM]: FormTypes.WorkspaceInviteMessageForm;
    [ONYXKEYS.FORMS.HOME_ADDRESS_FORM]: FormTypes.HomeAddressForm;
    [ONYXKEYS.FORMS.PERSONAL_DETAILS_FORM]: FormTypes.PersonalDetailsForm;
    [ONYXKEYS.FORMS.NEW_ROOM_FORM]: FormTypes.NewRoomForm;
    [ONYXKEYS.FORMS.NEW_TASK_FORM]: FormTypes.NewTaskForm;
    [ONYXKEYS.FORMS.EDIT_TASK_FORM]: FormTypes.EditTaskForm;
    [ONYXKEYS.FORMS.DISABLE_AUTO_RENEW_SURVEY_FORM]: FormTypes.FeedbackSurveyForm;
    [ONYXKEYS.FORMS.CANCEL_SUBSCRIPTION_FORM]: FormTypes.FeedbackSurveyForm;
    [ONYXKEYS.FORMS.EXIT_SURVEY_RESPONSE_FORM]: FormTypes.ExitSurveyResponseForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_DESCRIPTION_FORM]: FormTypes.MoneyRequestDescriptionForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_MERCHANT_FORM]: FormTypes.MoneyRequestMerchantForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_DATE_FORM]: FormTypes.MoneyRequestDateForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_TIME_FORM]: FormTypes.MoneyRequestTimeForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_SUBRATE_FORM]: FormTypes.MoneyRequestSubrateForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_HOLD_FORM]: FormTypes.MoneyRequestHoldReasonForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_REJECT_FORM]: FormTypes.MoneyRequestRejectReasonForm;
    [ONYXKEYS.FORMS.REPORT_REJECT_FORM]: FormTypes.ReportRejectForm;
    [ONYXKEYS.FORMS.MONEY_REQUEST_COMPANY_INFO_FORM]: FormTypes.MoneyRequestCompanyInfoForm;
    [ONYXKEYS.FORMS.NEW_CONTACT_METHOD_FORM]: FormTypes.NewContactMethodForm;
    [ONYXKEYS.FORMS.WAYPOINT_FORM]: FormTypes.WaypointForm;
    [ONYXKEYS.FORMS.SETTINGS_STATUS_SET_FORM]: FormTypes.SettingsStatusSetForm;
    [ONYXKEYS.FORMS.SETTINGS_STATUS_CLEAR_DATE_FORM]: FormTypes.SettingsStatusClearDateForm;
    [ONYXKEYS.FORMS.VACATION_DELEGATE_FORM]: FormTypes.VacationDelegateForm;
    [ONYXKEYS.FORMS.CHANGE_BILLING_CURRENCY_FORM]: FormTypes.ChangeBillingCurrencyForm;
    [ONYXKEYS.FORMS.PRIVATE_NOTES_FORM]: FormTypes.PrivateNotesForm;
    [ONYXKEYS.FORMS.I_KNOW_A_TEACHER_FORM]: FormTypes.IKnowTeacherForm;
    [ONYXKEYS.FORMS.INTRO_SCHOOL_PRINCIPAL_FORM]: FormTypes.IntroSchoolPrincipalForm;
    [ONYXKEYS.FORMS.REPORT_VIRTUAL_CARD_FRAUD]: FormTypes.ReportVirtualCardFraudForm;
    [ONYXKEYS.FORMS.REPORT_PHYSICAL_CARD_FORM]: FormTypes.ReportPhysicalCardForm;
    [ONYXKEYS.FORMS.REPORT_FIELDS_EDIT_FORM]: FormTypes.ReportFieldsEditForm;
    [ONYXKEYS.FORMS.RESET_DOMAIN_FORM]: FormTypes.ResetDomainForm;
    [ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM]: FormTypes.ReimbursementAccountForm;
    [ONYXKEYS.FORMS.ENTER_SINGER_INFO_FORM]: FormTypes.EnterSignerInfoForm;
    [ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM]: FormTypes.PersonalBankAccountForm;
    [ONYXKEYS.FORMS.WORKSPACE_DESCRIPTION_FORM]: FormTypes.WorkspaceDescriptionForm;
    [ONYXKEYS.FORMS.WORKSPACE_CLIENT_ID_FORM]: FormTypes.WorkspaceClientIDForm;
    [ONYXKEYS.FORMS.WORKSPACE_MEMBER_CUSTOM_FIELD_FORM]: FormTypes.WorkspaceMemberCustomFieldsForm;
    [ONYXKEYS.FORMS.WORKSPACE_MEMBER_DISPLAY_NAME_FORM]: FormTypes.DisplayNameForm;
    [ONYXKEYS.FORMS.WALLET_ADDITIONAL_DETAILS]: FormTypes.AdditionalDetailStepForm;
    [ONYXKEYS.FORMS.POLICY_TAG_NAME_FORM]: FormTypes.PolicyTagNameForm;
    [ONYXKEYS.FORMS.WORKSPACE_NEW_TAX_FORM]: FormTypes.WorkspaceNewTaxForm;
    [ONYXKEYS.FORMS.WORKSPACE_SUBMISSION_FREQUENCY_FORM]: FormTypes.WorkspaceSubmissionFrequencyForm;
    [ONYXKEYS.FORMS.POLICY_CREATE_DISTANCE_RATE_FORM]: FormTypes.PolicyCreateDistanceRateForm;
    [ONYXKEYS.FORMS.POLICY_DISTANCE_RATE_EDIT_FORM]: FormTypes.PolicyDistanceRateEditForm;
    [ONYXKEYS.FORMS.POLICY_DISTANCE_RATE_NAME_EDIT_FORM]: FormTypes.PolicyDistanceRateNameEditForm;
    [ONYXKEYS.FORMS.POLICY_DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT_FORM]: FormTypes.PolicyDistanceRateTaxReclaimableOnEditForm;
    [ONYXKEYS.FORMS.WORKSPACE_TAX_NAME_FORM]: FormTypes.WorkspaceTaxNameForm;
    [ONYXKEYS.FORMS.WORKSPACE_TAX_CODE_FORM]: FormTypes.WorkspaceTaxCodeForm;
    [ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_NAME_FORM]: FormTypes.WorkspaceInvoicesCompanyNameForm;
    [ONYXKEYS.FORMS.WORKSPACE_INVOICES_COMPANY_WEBSITE_FORM]: FormTypes.WorkspaceInvoicesCompanyWebsiteForm;
    [ONYXKEYS.FORMS.WORKSPACE_TIME_TRACKING_DEFAULT_RATE_FORM]: FormTypes.WorkspaceTimeTrackingDefaultRateForm;
    [ONYXKEYS.FORMS.NEW_CHAT_NAME_FORM]: FormTypes.NewChatNameForm;
    [ONYXKEYS.FORMS.SUBSCRIPTION_SIZE_FORM]: FormTypes.SubscriptionSizeForm;
    [ONYXKEYS.FORMS.SUBSCRIPTION_EXPENSIFY_CODE_FORM]: FormTypes.SubscriptionExpensifyCodeForm;
    [ONYXKEYS.FORMS.ISSUE_NEW_EXPENSIFY_CARD_FORM]: FormTypes.IssueNewExpensifyCardForm;
    [ONYXKEYS.FORMS.ADD_NEW_CARD_FEED_FORM]: FormTypes.AddNewCardFeedForm;
    [ONYXKEYS.FORMS.COMPANY_CARD_LAYOUT_NAME_FORM]: FormTypes.CompanyCardLayoutNameForm;
    [ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_NAME_FORM]: FormTypes.EditExpensifyCardNameForm;
    [ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_FORM]: FormTypes.EditExpensifyCardLimitForm;
    [ONYXKEYS.FORMS.SETTLE_EXPENSIFY_CARD_BALANCE_FORM]: FormTypes.SettleExpensifyCardBalanceForm;
    [ONYXKEYS.FORMS.EDIT_TRAVEL_BILLING_MONTHLY_LIMIT_FORM]: FormTypes.EditTravelBillingMonthlyLimitForm;
    [ONYXKEYS.FORMS.TRAVEL_LEGAL_ENTITY_TAX_ID_FORM]: FormTypes.TravelLegalEntityTaxIDForm;
    [ONYXKEYS.FORMS.EDIT_EXPENSIFY_CARD_LIMIT_TYPE_FORM]: FormTypes.EditExpensifyCardLimitTypeForm;
    [ONYXKEYS.FORMS.SAGE_INTACCT_CREDENTIALS_FORM]: FormTypes.SageIntactCredentialsForm;
    [ONYXKEYS.FORMS.NETSUITE_CUSTOM_FIELD_FORM]: FormTypes.NetSuiteCustomFieldForm;
    [ONYXKEYS.FORMS.NETSUITE_CUSTOM_LIST_ADD_FORM]: FormTypes.NetSuiteCustomFieldForm;
    [ONYXKEYS.FORMS.NETSUITE_CUSTOM_SEGMENT_ADD_FORM]: FormTypes.NetSuiteCustomFieldForm;
    [ONYXKEYS.FORMS.NETSUITE_TOKEN_INPUT_FORM]: FormTypes.NetSuiteTokenInputForm;
    [ONYXKEYS.FORMS.NETSUITE_CUSTOM_FORM_ID_FORM]: FormTypes.NetSuiteCustomFormIDForm;
    [ONYXKEYS.FORMS.SAGE_INTACCT_DIMENSION_TYPE_FORM]: FormTypes.SageIntacctDimensionForm;
    [ONYXKEYS.FORMS.SEARCH_ADVANCED_FILTERS_FORM]: FormTypes.SearchAdvancedFiltersForm;
    [ONYXKEYS.FORMS.TEXT_PICKER_MODAL_FORM]: FormTypes.TextPickerModalForm;
    [ONYXKEYS.FORMS.REPORTS_DEFAULT_TITLE_MODAL_FORM]: FormTypes.ReportsDefaultTitleModalForm;
    [ONYXKEYS.FORMS.RULES_AUTO_APPROVE_REPORTS_UNDER_MODAL_FORM]: FormTypes.RulesAutoApproveReportsUnderModalForm;
    [ONYXKEYS.FORMS.RULES_RANDOM_REPORT_AUDIT_MODAL_FORM]: FormTypes.RulesRandomReportAuditModalForm;
    [ONYXKEYS.FORMS.RULES_AUTO_PAY_REPORTS_UNDER_MODAL_FORM]: FormTypes.RulesAutoPayReportsUnderModalForm;
    [ONYXKEYS.FORMS.RULES_REQUIRED_RECEIPT_AMOUNT_FORM]: FormTypes.RulesRequiredReceiptAmountForm;
    [ONYXKEYS.FORMS.RULES_REQUIRED_ITEMIZED_RECEIPT_AMOUNT_FORM]: FormTypes.RulesRequiredItemizedReceiptAmountForm;
    [ONYXKEYS.FORMS.RULES_REQUIRE_RECEIPTS_FORM]: FormTypes.RulesRequireReceiptsForm;
    [ONYXKEYS.FORMS.RULES_MAX_EXPENSE_AMOUNT_FORM]: FormTypes.RulesMaxExpenseAmountForm;
    [ONYXKEYS.FORMS.RULES_MAX_EXPENSE_AGE_FORM]: FormTypes.RulesMaxExpenseAgeForm;
    [ONYXKEYS.FORMS.RULES_CUSTOM_FORM]: FormTypes.RulesCustomForm;
    [ONYXKEYS.FORMS.SEARCH_SAVED_SEARCH_RENAME_FORM]: FormTypes.SearchSavedSearchRenameForm;
    [ONYXKEYS.FORMS.SEARCH_SAVE_FORM]: FormTypes.SearchSaveForm;
    [ONYXKEYS.FORMS.DEBUG_DETAILS_FORM]: FormTypes.DebugReportForm | FormTypes.DebugReportActionForm | FormTypes.DebugTransactionForm | FormTypes.DebugTransactionViolationForm;
    [ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM]: FormTypes.OnboardingWorkEmailForm;
    [ONYXKEYS.FORMS.MERGE_ACCOUNT_DETAILS_FORM]: FormTypes.MergeAccountDetailsForm;
    [ONYXKEYS.FORMS.COLLECT_DEPOSIT_ACCOUNT_FORM]: FormTypes.CollectDepositAccountForm;
    [ONYXKEYS.FORMS.INTERNATIONAL_BANK_ACCOUNT_FORM]: FormTypes.InternationalBankAccountForm;
    [ONYXKEYS.FORMS.DYNAMIC_FORM_LIST_ITEM_FORM]: FormTypes.DynamicFormListItemForm;
    [ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM]: FormTypes.WiseBusinessOnboardingForm;
    [ONYXKEYS.FORMS.WORKSPACE_PER_DIEM_FORM]: FormTypes.WorkspacePerDiemForm;
    [ONYXKEYS.FORMS.ENABLE_GLOBAL_REIMBURSEMENTS]: FormTypes.EnableGlobalReimbursementsForm;
    [ONYXKEYS.FORMS.CREATE_DOMAIN_FORM]: FormTypes.CreateDomainForm;
    [ONYXKEYS.FORMS.SPLIT_EXPENSE_EDIT_DATES]: FormTypes.SplitExpenseEditDateForm;
    [ONYXKEYS.FORMS.EXPENSE_RULE_FORM]: FormTypes.ExpenseRuleForm;
    [ONYXKEYS.FORMS.MERCHANT_RULE_FORM]: FormTypes.MerchantRuleForm;
    [ONYXKEYS.FORMS.REQUIRE_FIELDS_RULE_FORM]: FormTypes.RequireFieldsRuleForm;
    [ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_FORM]: FormTypes.FlagForReviewRuleForm;
    [ONYXKEYS.FORMS.MERCHANT_TYPE_RULE_FORM]: FormTypes.MerchantTypeRuleForm;
    [ONYXKEYS.FORMS.FLAG_FOR_REVIEW_RULE_MAX_AMOUNT_FORM]: FormTypes.FlagForReviewRuleMaxAmountForm;
    [ONYXKEYS.FORMS.SPEND_RULE_FORM]: FormTypes.SpendRuleForm;
    [ONYXKEYS.FORMS.ADD_DOMAIN_MEMBER_FORM]: FormTypes.AddDomainMemberForm;
    [ONYXKEYS.FORMS.EDIT_DOMAIN_GROUP_NAME_FORM]: FormTypes.DomainGroupEditNameForm;
    [ONYXKEYS.FORMS.SPEND_RULE_MAX_AMOUNT_FORM]: FormTypes.SpendRuleMaxAmountForm;
    [ONYXKEYS.FORMS.SPEND_RULE_MERCHANT_EDIT_FORM]: FormTypes.SpendRuleMerchantEditForm;
    [ONYXKEYS.FORMS.ADD_AGENT_FORM]: FormTypes.AddAgentForm;
    [ONYXKEYS.FORMS.CREATE_DOMAIN_GROUP_FORM]: FormTypes.DomainGroupCreateForm;
    [ONYXKEYS.FORMS.EDIT_AGENT_NAME_FORM]: FormTypes.EditAgentNameForm;
    [ONYXKEYS.FORMS.EDIT_AGENT_PROMPT_FORM]: FormTypes.EditAgentPromptForm;
    [ONYXKEYS.FORMS.ADD_AGENT_RULE_FORM]: FormTypes.AddAgentRuleForm;
    [ONYXKEYS.FORMS.NEW_RULE_PROMPT_FORM]: FormTypes.NewRulePromptForm;
    [ONYXKEYS.FORMS.EDIT_AGENT_RULE_FORM]: FormTypes.EditAgentRuleForm;
    [ONYXKEYS.FORMS.WORKSPACE_OFFICE_LOCATION_FORM]: FormTypes.WorkspaceOfficeLocationForm;
    [ONYXKEYS.FORMS.RILLET_CREDENTIALS_FORM]: FormTypes.RilletCredentialsForm;
    [ONYXKEYS.FORMS.DUALENTRY_CREDENTIALS_FORM]: FormTypes.DualEntryCredentialsForm;
    [ONYXKEYS.FORMS.CAMPFIRE_CREDENTIALS_FORM]: FormTypes.CampfireCredentialsForm;
    [ONYXKEYS.FORMS.BUSINESS_CENTRAL_CREDENTIALS_FORM]: FormTypes.BusinessCentralCredentialsForm;
    [ONYXKEYS.FORMS.ODOO_CREDENTIALS_FORM]: FormTypes.OdooCredentialsForm;
    [ONYXKEYS.FORMS.ABA_WITHDRAWAL_ACCOUNT_FORM]: FormTypes.ABAWithdrawalAccountForm;
    [ONYXKEYS.FORMS.ABA_DEPOSIT_ACCOUNT_FORM]: FormTypes.ABADepositAccountForm;
};

type OnyxFormDraftValuesMapping = {
    [K in keyof OnyxFormValuesMapping as `${K}Draft`]: OnyxFormValuesMapping[K];
};

type OnyxCollectionValuesMapping = {
    [ONYXKEYS.COLLECTION.AGENT]: OnyxTypes.Agent;
    [ONYXKEYS.COLLECTION.ATTACHMENT]: OnyxTypes.Attachment;
    [ONYXKEYS.COLLECTION.DOMAIN]: OnyxTypes.Domain;
    [ONYXKEYS.COLLECTION.DOWNLOAD]: OnyxTypes.Download;
    [ONYXKEYS.COLLECTION.EXPORT_DOWNLOAD]: OnyxTypes.ExportDownload;
    [ONYXKEYS.COLLECTION.BULK_ACTION]: OnyxTypes.BulkAction;
    [ONYXKEYS.COLLECTION.POLICY]: OnyxTypes.Policy;
    [ONYXKEYS.COLLECTION.POLICY_DRAFTS]: OnyxTypes.Policy;
    [ONYXKEYS.COLLECTION.RULE]: OnyxTypes.Rule;
    [ONYXKEYS.COLLECTION.POLICY_CATEGORIES]: OnyxTypes.PolicyCategories;
    [ONYXKEYS.COLLECTION.POLICY_CATEGORIES_DRAFT]: OnyxTypes.PolicyCategories;
    [ONYXKEYS.COLLECTION.POLICY_TAGS]: OnyxTypes.PolicyTagLists;
    [ONYXKEYS.COLLECTION.POLICY_VENDORS]: OnyxTypes.PolicyVendors;
    [ONYXKEYS.COLLECTION.POLICY_MEMBER_BANK_ACCOUNTS]: OnyxTypes.PolicyMemberBankAccounts;
    [ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_CATEGORIES]: OnyxTypes.RecentlyUsedCategories;
    [ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_DESTINATIONS]: OnyxTypes.RecentlyUsedCategories;
    [ONYXKEYS.COLLECTION.POLICY_HAS_CONNECTIONS_DATA_BEEN_FETCHED]: boolean;
    [ONYXKEYS.COLLECTION.DEPRECATED_POLICY_MEMBER_LIST]: OnyxTypes.PolicyEmployeeList;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MEMBERS_DRAFT]: OnyxTypes.InvitedEmailsToAccountIDs;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_MESSAGE_DRAFT]: string;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_WORK_ARRANGEMENT_DRAFT]: boolean;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_ROLE_DRAFT]: string;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_APPROVER_DRAFT]: string;
    [ONYXKEYS.COLLECTION.WORKSPACE_INVITE_CATEGORY_VISIBILITY_DRAFT]: string[];
    [ONYXKEYS.COLLECTION.REPORT]: OnyxTypes.Report;
    [ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS]: OnyxTypes.ReportNameValuePairs;
    [ONYXKEYS.COLLECTION.REPORT_DRAFT]: OnyxTypes.Report;
    [ONYXKEYS.COLLECTION.REPORT_PRE_MOUNTED_DRAFT]: boolean;
    [ONYXKEYS.COLLECTION.OPEN_REPORT_RESULT]: OnyxTypes.OpenReportResult;
    [ONYXKEYS.COLLECTION.REPORT_METADATA]: OnyxTypes.ReportMetadata;
    [ONYXKEYS.COLLECTION.REPORT_UPCOMING_STEPS]: OnyxTypes.ReportUpcomingSteps;
    [ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE]: OnyxTypes.ReportLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_RULES_FETCH_STATUS]: ValueOf<typeof CONST.RULES.FETCH_STATUS>;
    [ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_DUPLICATE_TRANSACTION_DETAILS]: boolean;
    [ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_PER_DIEM_RATES]: boolean;
    [ONYXKEYS.COLLECTION.RAM_ONLY_IS_LOADING_RECEIPT_PARTNERS]: boolean;
    [ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_LOADING_STATE]: OnyxTypes.CompanyCardsLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARDS_PAGE_LOADING_STATE]: OnyxTypes.CompanyCardsPageLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_PERSONAL_DETAILS_LOADING_STATE]: OnyxTypes.PersonalDetailsLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_COMPANY_CARD_NUMBER_SEARCH]: OnyxTypes.CompanyCardNumberSearch;
    [ONYXKEYS.COLLECTION.RAM_ONLY_RECEIPT_TRANSLATION_STATE]: OnyxTypes.ReceiptTranslationState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_EXPENSIFY_CARD_LOADING_STATE]: OnyxTypes.ExpensifyCardLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_CARD_WALLET_STATUS]: OnyxTypes.CardWalletStatus;
    [ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_PAGINATION]: OnyxTypes.SearchTagFiltersPaginationState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_TAG_FILTERS_RESULTS]: OnyxTypes.SearchTagFilterItem[];
    [ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_USER_FILTERS_STATE]: OnyxTypes.SearchUserFiltersState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_SEARCH_ROW_FOCUS]: boolean;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CATEGORIES_LOADING_STATE]: OnyxTypes.PolicyDataLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_TAGS_LOADING_STATE]: OnyxTypes.PolicyDataLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_VENDORS_LOADING_STATE]: OnyxTypes.PolicyDataLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_CONNECTIONS_LOADING_STATE]: OnyxTypes.PolicyDataLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_POLICY_MEMBERS_LOADING_STATE]: OnyxTypes.PolicyDataLoadingState;
    [ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT]: OnyxTypes.FullPolicySnapshot;
    [ONYXKEYS.COLLECTION.REPORT_PAGINATION_STATE]: OnyxTypes.ReportPaginationState;
    [ONYXKEYS.COLLECTION.REPORT_ACTIONS]: OnyxTypes.ReportActions;
    [ONYXKEYS.COLLECTION.REPORT_ACTIONS_DRAFTS]: OnyxTypes.ReportActionsDrafts;
    [ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES]: OnyxTypes.Pages;
    [ONYXKEYS.COLLECTION.REPORT_ACTIONS_REACTIONS]: OnyxTypes.ReportActionReactions;
    [ONYXKEYS.COLLECTION.BANK_ACCOUNT_SHARE_DETAILS]: OnyxTypes.BankAccountShareDetails;
    [ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT]: string;
    [ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE]: boolean;
    [ONYXKEYS.COLLECTION.REPORT_USER_IS_TYPING]: OnyxTypes.ReportUserIsTyping;
    [ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE]: OnyxTypes.PendingConciergeResponse;
    [ONYXKEYS.COLLECTION.CONCIERGE_PENDING_FOLLOWUP_LIST]: OnyxTypes.ConciergePendingFollowupList;
    [ONYXKEYS.COLLECTION.REPORT_USER_IS_LEAVING_ROOM]: boolean;
    [ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP]: OnyxTypes.SecurityGroup;
    [ONYXKEYS.COLLECTION.TRANSACTION]: OnyxTypes.Transaction;
    [ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]: OnyxTypes.Transaction;
    [ONYXKEYS.COLLECTION.SKIP_CONFIRMATION]: boolean;
    [ONYXKEYS.COLLECTION.TRANSACTION_BACKUP]: OnyxTypes.Transaction;
    [ONYXKEYS.COLLECTION.RECEIPT_TRANSLATIONS]: OnyxTypes.ReceiptTranslation;
    [ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS]: OnyxTypes.TransactionViolations;
    [ONYXKEYS.COLLECTION.SPLIT_TRANSACTION_DRAFT]: OnyxTypes.Transaction;
    [ONYXKEYS.COLLECTION.MERGE_TRANSACTION]: OnyxTypes.MergeTransaction;
    [ONYXKEYS.COLLECTION.POLICY_RECENTLY_USED_TAGS]: OnyxTypes.RecentlyUsedTags;
    [ONYXKEYS.COLLECTION.SELECTED_TAB]: OnyxTypes.SelectedTabRequest;
    [ONYXKEYS.COLLECTION.SELECTED_DISTANCE_REQUEST_TAB]: OnyxTypes.SelectedTabRequest;
    [ONYXKEYS.COLLECTION.PRIVATE_NOTES_DRAFT]: string;
    [ONYXKEYS.COLLECTION.NVP_EXPENSIFY_REPORT_PDF_FILENAME]: string;
    [ONYXKEYS.COLLECTION.NVP_LOCKED_VBA_UNLOCK_REQUESTED]: string;
    [ONYXKEYS.COLLECTION.NVP_PREFERRED_REPORT_SUBMISSION_METHOD]: ValueOf<typeof CONST.REPORT.SUBMISSION_METHOD>;
    [ONYXKEYS.COLLECTION.POLICY_JOIN_MEMBER]: OnyxTypes.PolicyJoinMember;
    [ONYXKEYS.COLLECTION.POLICY_CONNECTION_SYNC_PROGRESS]: OnyxTypes.PolicyConnectionSyncProgress;
    [ONYXKEYS.COLLECTION.POLICY_MERGE_HR_INITIAL_SYNC_MODAL_SHOWN]: boolean;
    [ONYXKEYS.COLLECTION.POLICY_MERGE_ATS_INITIAL_SYNC_MODAL_SHOWN]: boolean;
    [ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUEST]: OnyxTypes.DomainAccountMergeRequest;
    [ONYXKEYS.COLLECTION.DOMAIN_ACCOUNT_MERGE_REQUESTS_TO_REVIEW]: OnyxTypes.DomainAccountMergeRequestsToReview;
    [ONYXKEYS.COLLECTION.SNAPSHOT]: OnyxTypes.SearchResults;
    [ONYXKEYS.COLLECTION.INSIGHTS]: OnyxTypes.InsightsDashboard;
    [ONYXKEYS.COLLECTION.INSIGHTS_TAG_LEVELS]: OnyxTypes.InsightsResponseTagLevels;
    [ONYXKEYS.COLLECTION.INSIGHTS_DETAILS]: OnyxTypes.InsightsDetails;
    [ONYXKEYS.COLLECTION.SHARED_NVP_AGENT_PROMPT]: OnyxTypes.Agent;
    [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END]: OnyxTypes.BillingGraceEndPeriod;
    [ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER]: OnyxTypes.CardFeeds;
    [ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS]: OnyxTypes.ExpensifyCardSettings;
    [ONYXKEYS.COLLECTION.EXPENSIFY_CARD_BANK_ACCOUNT_METADATA]: OnyxTypes.ExpensifyCardBankAccountMetadata;
    [ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_MANUAL_BILLING]: OnyxTypes.ExpensifyCardManualBilling;
    [ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST]: OnyxTypes.WorkspaceCardsList;
    [ONYXKEYS.COLLECTION.EXPENSIFY_CARD_CONTINUOUS_RECONCILIATION_CONNECTION]: OnyxTypes.PolicyConnectionName;
    // Old accounts may still save this as "1" or "0".
    [ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION]: boolean | string;
    [ONYXKEYS.COLLECTION.EXPENSIFY_CARD_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION]: OnyxTypes.CardContinuousReconciliation;
    [ONYXKEYS.COLLECTION.EXPENSIFY_CARD_RECONCILIATION_BANK_ACCOUNT_ID]: string;
    [ONYXKEYS.COLLECTION.TRAVEL_BILLING_CONTINUOUS_RECONCILIATION_CONNECTION]: OnyxTypes.PolicyConnectionName;
    [ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION]: boolean;
    [ONYXKEYS.COLLECTION.TRAVEL_BILLING_USE_CONTINUOUS_RECONCILIATION_PENDING_ACTION]: OnyxTypes.CardContinuousReconciliation;
    [ONYXKEYS.COLLECTION.TRAVEL_BILLING_RECONCILIATION_BANK_ACCOUNT_ID]: string;
    [ONYXKEYS.COLLECTION.LAST_SELECTED_FEED]: OnyxTypes.CompanyCardFeedWithDomainID;
    [ONYXKEYS.COLLECTION.LAST_SELECTED_EXPENSIFY_CARD_FEED]: OnyxTypes.FundID;
    [ONYXKEYS.COLLECTION.NVP_EXPENSIFY_ON_CARD_WAITLIST]: OnyxTypes.CardOnWaitlist;
    [ONYXKEYS.COLLECTION.RAM_ONLY_ISSUE_NEW_EXPENSIFY_CARD]: OnyxTypes.IssueNewCard;
    [ONYXKEYS.COLLECTION.SAML_METADATA]: OnyxTypes.SamlMetadata;
    [ONYXKEYS.COLLECTION.DOMAIN_PENDING_ACTIONS]: OnyxTypes.DomainPendingActions;
    [ONYXKEYS.COLLECTION.DOMAIN_ERRORS]: OnyxTypes.DomainErrors;
    [ONYXKEYS.COLLECTION.DOMAIN_HIGHLIGHT_ITEMS]: OnyxTypes.DomainHighlightItems;
    [ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION]: OnyxTypes.RuleMatchingTransaction;
    [ONYXKEYS.COLLECTION.SUGGEST_NEW_RULE_CREATION]: OnyxTypes.MerchantRuleSuggestionConfirmation;
    [ONYXKEYS.COLLECTION.PASSKEY_CREDENTIALS]: OnyxTypes.LocalPasskeyCredentialsEntry;
    [ONYXKEYS.COLLECTION.DEVICE_BIOMETRICS]: OnyxTypes.DeviceBiometrics;
};

type OnyxValuesMapping = {
    [ONYXKEYS.ACCOUNT]: OnyxTypes.Account;
    [ONYXKEYS.ACCOUNT_MANAGER_REPORT_ID]: string;
    [ONYXKEYS.EARLY_RENEWAL_OFFER_ELIGIBILITY]: OnyxTypes.EarlyRenewalOfferEligibility;
    [ONYXKEYS.DEFAULT_P2P_MILEAGE_RATE]: DefaultP2PMileageRate;
    [ONYXKEYS.GOVERNMENT_MILEAGE_RATES]: OnyxTypes.GovernmentMileageRate[];

    [ONYXKEYS.NVP_ONBOARDING]: Onboarding;

    // ONYXKEYS.NVP_TRY_NEW_DOT is HybridApp onboarding data
    [ONYXKEYS.NVP_TRY_NEW_DOT]: OnyxTypes.TryNewDot;
    [ONYXKEYS.RECENT_SEARCHES]: Record<string, OnyxTypes.RecentSearchItem>;
    [ONYXKEYS.SAVED_SEARCHES]: OnyxTypes.SaveSearch;
    [ONYXKEYS.SEARCH_FILTERS]: OnyxTypes.SearchFilters;
    [ONYXKEYS.NVP_HAS_SEEDED_MY_EXPENSES_SEARCH]: boolean;
    [ONYXKEYS.SEARCH_CONTEXT]: OnyxTypes.SearchContext;
    [ONYXKEYS.SEARCH_SNAPSHOT_ACCESS]: OnyxTypes.SearchSnapshotAccess;
    [ONYXKEYS.SEARCH_MERGE_REPORT_IDS]: string[];
    [ONYXKEYS.SEARCH_FOOTER_CONVERSION]: OnyxTypes.SearchFooterConversion;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed while the migration still reads it
    [ONYXKEYS.SEARCH_QUERY_BY_HASH]: Record<string, string>;
    [ONYXKEYS.RECENTLY_USED_CURRENCIES]: string[];
    [ONYXKEYS.ACTIVE_CLIENTS]: string[];
    [ONYXKEYS.DEVICE_ID]: string;
    [ONYXKEYS.RAM_ONLY_IS_SIDEBAR_LOADED]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_PRODUCT_MARKETING_WINDOW_COVERED]: boolean;
    [ONYXKEYS.RAM_ONLY_TRIAL_REMINDER_FIRST_SESSION_ACCOUNT_IDS]: Record<number, boolean>;
    [ONYXKEYS.PERSISTED_REQUESTS]: OnyxTypes.AnyRequest[];
    [ONYXKEYS.PERSISTED_ONGOING_REQUESTS]: OnyxTypes.AnyRequest;
    [ONYXKEYS.REQUESTS_KEPT_ON_SAML_SIGN_OUT]: OnyxTypes.RequestsKeptOnSAMLSignOut;
    [ONYXKEYS.DEFERRED_ATTACHMENT_EDITS]: OnyxTypes.DeferredAttachmentEdits;
    [ONYXKEYS.CURRENT_DATE]: string;
    [ONYXKEYS.CREDENTIALS]: OnyxTypes.Credentials;
    [ONYXKEYS.STASHED_CREDENTIALS]: OnyxTypes.Credentials;
    [ONYXKEYS.MARKETING_ATTRIBUTION]: OnyxTypes.StoredMarketingAttribution;
    [ONYXKEYS.RAM_ONLY_MODAL]: OnyxTypes.Modal;
    [ONYXKEYS.IS_OPEN_APP_FAILURE_MODAL_OPEN]: boolean;
    [ONYXKEYS.IS_GPS_IN_PROGRESS_MODAL_OPEN]: boolean;
    [ONYXKEYS.GPS_DRAFT_DETAILS]: OnyxTypes.GpsDraftDetails;
    [ONYXKEYS.ODOMETER_DRAFT]: OnyxTypes.OdometerDraft;
    [ONYXKEYS.AVATAR_CROP_DRAFT]: OnyxTypes.AvatarCropDraft;
    [ONYXKEYS.AVATAR_CROP_RESULT]: OnyxTypes.AvatarCropResult;
    [ONYXKEYS.NEW_AGENT_TEMPLATE]: OnyxTypes.NewAgentTemplate;
    [ONYXKEYS.FULLSCREEN_VISIBILITY]: boolean;
    [ONYXKEYS.NETWORK]: OnyxTypes.Network;
    [ONYXKEYS.NEW_GROUP_CHAT_DRAFT]: OnyxTypes.NewGroupChatDraft;
    [ONYXKEYS.CUSTOM_STATUS_DRAFT]: OnyxTypes.CustomStatusDraft;
    [ONYXKEYS.STATUS_DRAFT_CUSTOM_CLEAR_AFTER_DATE]: string;
    [ONYXKEYS.INPUT_FOCUSED]: boolean;
    [ONYXKEYS.PERSONAL_DETAILS_LIST]: OnyxTypes.PersonalDetailsList;
    [ONYXKEYS.PRIVATE_PERSONAL_DETAILS]: OnyxTypes.PrivatePersonalDetails;
    [ONYXKEYS.TASK]: OnyxTypes.Task;
    [ONYXKEYS.CURRENCY_LIST]: OnyxTypes.CurrencyList;
    [ONYXKEYS.SCREEN_SHARE_REQUEST]: OnyxTypes.ScreenShareRequest;
    [ONYXKEYS.COUNTRY_CODE]: number;
    [ONYXKEYS.COUNTRY]: string;
    [ONYXKEYS.USER_LOCATION]: OnyxTypes.UserLocation;
    [ONYXKEYS.LOGINS]: OnyxTypes.Logins;
    [ONYXKEYS.PENDING_CONTACT_ACTION]: OnyxTypes.PendingContactAction;
    [ONYXKEYS.VALIDATE_ACTION_CODE]: OnyxTypes.VerifyValidateCodeAction;
    [ONYXKEYS.VALIDATE_DOMAIN_TWO_FACTOR_CODE]: OnyxTypes.ValidateDomainTwoFactorCode;
    [ONYXKEYS.JOINABLE_POLICIES]: OnyxTypes.JoinablePolicies;
    [ONYXKEYS.VALIDATE_USER_AND_GET_ACCESSIBLE_POLICIES]: OnyxTypes.ValidateUserAndGetAccessiblePolicies;
    [ONYXKEYS.SESSION]: OnyxTypes.Session;
    [ONYXKEYS.USER_METADATA]: OnyxTypes.UserMetadata;
    [ONYXKEYS.STASHED_SESSION]: OnyxTypes.Session;
    [ONYXKEYS.PENDING_SELF_COPILOT_REMOVAL]: string;
    [ONYXKEYS.BETAS]: OnyxTypes.Beta[];
    [ONYXKEYS.AGENT_RULE_SUGGESTIONS]: OnyxTypes.SuggestedAgentRule[];
    [ONYXKEYS.AGENT_TEMPLATES]: OnyxTypes.SuggestedAgent[];
    [ONYXKEYS.BETA_CONFIGURATION]: OnyxTypes.BetaConfiguration;
    [ONYXKEYS.NVP_MUTED_PLATFORMS]: Partial<Record<Platform, true>>;
    [ONYXKEYS.NVP_PRIORITY_MODE]: ValueOf<typeof CONST.PRIORITY_MODE>;
    [ONYXKEYS.NVP_INBOX_TAB]: ValueOf<typeof CONST.INBOX_TAB>;
    [ONYXKEYS.NVP_INSIGHTS_BIGGEST_CHANGES_GROUP_BY]: OnyxTypes.InsightsBiggestChangesGroupBy;
    [ONYXKEYS.NVP_INSIGHTS_COMPLIANCE_BIGGEST_CHANGES_GROUP_BY]: OnyxTypes.InsightsBiggestChangesGroupBy;
    [ONYXKEYS.NVP_BLOCKED_FROM_CONCIERGE]: OnyxTypes.BlockedFromConcierge;
    [ONYXKEYS.QUEUE_FLUSHED_DATA]: AnyOnyxUpdate[];
    [ONYXKEYS.TRANSACTIONS_PENDING_3DS_REVIEW]: OnyxTypes.TransactionsPending3DSReview;
    [ONYXKEYS.LOCALLY_PROCESSED_3DS_TRANSACTION_REVIEWS]: OnyxTypes.LocallyProcessed3DSChallengeReviews;
    [ONYXKEYS.TRANSACTIONS_PENDING_FRAUD_REVIEW]: OnyxTypes.TransactionsPendingFraudReview;
    [ONYXKEYS.LOCALLY_PROCESSED_FRAUD_TRANSACTION_REVIEWS]: OnyxTypes.LocallyProcessedFraudTransactionReviews;

    // The value of this nvp is a string representation of the date when the block expires, or an empty string if the user is not blocked
    [ONYXKEYS.NVP_BLOCKED_FROM_CHAT]: string;
    [ONYXKEYS.NVP_PRIVATE_PUSH_NOTIFICATION_ID]: string;
    [ONYXKEYS.NVP_EXACT_ONLINE_WAITLIST]: string;
    [ONYXKEYS.NVP_ODOO_WAITLIST]: string;
    [ONYXKEYS.NVP_GREENHOUSE_WAITLIST]: string;
    [ONYXKEYS.NVP_ACCOUNTING_INTEGRATION_WAITLIST]: OnyxTypes.AccountingIntegrationWaitlist;
    [ONYXKEYS.ACCOUNTING_INTEGRATION_WAITLIST_REQUESTS]: OnyxTypes.AccountingIntegrationWaitlistRequests;
    [ONYXKEYS.NVP_RECENT_ATTENDEES]: Attendee[];
    [ONYXKEYS.NVP_TRY_FOCUS_MODE]: boolean;
    [ONYXKEYS.NVP_DISMISSED_HOLD_USE_EXPLANATION]: boolean;
    [ONYXKEYS.NVP_DISMISSED_ASAP_SUBMIT_EXPLANATION]: boolean;
    [ONYXKEYS.NVP_EMPTY_REPORTS_CONFIRMATION_DISMISSED]: boolean;
    [ONYXKEYS.NVP_LAST_PAYMENT_METHOD]: OnyxTypes.LastPaymentMethod;
    [ONYXKEYS.NVP_LAST_LOCATION_PERMISSION_PROMPT]: string;
    [ONYXKEYS.LAST_EXPORT_METHOD]: OnyxTypes.LastExportMethod;
    [ONYXKEYS.NVP_RECENT_WAYPOINTS]: OnyxTypes.RecentWaypoint[];
    [ONYXKEYS.NVP_SAVED_CSV_COLUMN_LAYOUT_LIST]: SavedCSVColumnLayoutList;
    [ONYXKEYS.NVP_INTRO_SELECTED]: OnyxTypes.IntroSelected;
    [ONYXKEYS.NVP_BULK_POLICY_COPY_SETTINGS]: OnyxTypes.CopyPolicySettingsNVP;
    [ONYXKEYS.HAS_NON_PERSONAL_POLICY]: boolean;
    [ONYXKEYS.NVP_LAST_SELECTED_DISTANCE_RATES]: OnyxTypes.LastSelectedDistanceRates;
    [ONYXKEYS.NVP_SEEN_NEW_USER_MODAL]: boolean;
    [ONYXKEYS.PLAID_DATA]: OnyxTypes.PlaidData;
    [ONYXKEYS.IS_PLAID_DISABLED]: boolean;
    [ONYXKEYS.RAM_ONLY_PLAID_LINK_TOKEN]: string;
    [ONYXKEYS.RAM_ONLY_MERGE_HR_LINK_TOKEN]: string;
    [ONYXKEYS.ONFIDO_TOKEN]: string;
    [ONYXKEYS.ONFIDO_APPLICANT_ID]: string;
    [ONYXKEYS.NVP_PREFERRED_LOCALE]: OnyxTypes.Locale;
    [ONYXKEYS.RAM_ONLY_ARE_TRANSLATIONS_LOADING]: boolean;
    [ONYXKEYS.NVP_ACTIVE_POLICY_ID]: string;
    [ONYXKEYS.NVP_LAST_DISMISSED_MARKETING_WINDOW]: string;
    [ONYXKEYS.NVP_DISMISSED_REFERRAL_BANNERS]: OnyxTypes.DismissedReferralBanners;
    [ONYXKEYS.NVP_HAS_SEEN_TRACK_TRAINING]: boolean;
    [ONYXKEYS.NVP_PRIVATE_SUBSCRIPTION]: OnyxTypes.PrivateSubscription;
    [ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS]: OnyxTypes.OAuthConnections;
    [ONYXKEYS.NVP_PERSONAL_OFFSETS]: boolean;
    [ONYXKEYS.NVP_PRIVATE_PROMO_CODE]: string | null;
    [ONYXKEYS.NVP_PRIVATE_PROMO_DISCOUNT]: OnyxTypes.PrivatePromoDiscount | null;
    [ONYXKEYS.NVP_PRIVATE_PROMO_CODE_VALID_BILLING_CYCLES]: number | null;
    [ONYXKEYS.NVP_PRIVATE_STRIPE_CUSTOMER_ID]: OnyxTypes.StripeCustomerID;
    [ONYXKEYS.NVP_PRIVATE_BILLING_DISPUTE_PENDING]: number;
    [ONYXKEYS.NVP_PRIVATE_BILLING_STATUS]: OnyxTypes.BillingStatus;
    [ONYXKEYS.USER_WALLET]: OnyxTypes.UserWallet;
    [ONYXKEYS.RAM_ONLY_WALLET_ONFIDO]: OnyxTypes.WalletOnfido;
    [ONYXKEYS.RAM_ONLY_HAS_FRESH_WALLET_DATA]: boolean;
    [ONYXKEYS.RAM_ONLY_HAS_FRESH_SEARCH_PAGE_DATA]: boolean;
    [ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED]: Record<string, number>;
    [ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA]: boolean;
    [ONYXKEYS.WALLET_ADDITIONAL_DETAILS]: OnyxTypes.WalletAdditionalDetails;
    [ONYXKEYS.WALLET_TERMS]: OnyxTypes.WalletTerms;
    [ONYXKEYS.BANK_ACCOUNT_LIST]: OnyxTypes.BankAccountList;
    [ONYXKEYS.BILLING_TAKEOVER_POLICIES]: OnyxTypes.BillingTakeoverPolicies;
    [ONYXKEYS.FUND_LIST]: OnyxTypes.FundList;
    [ONYXKEYS.CARD_SUPPORTED_COUNTRIES]: Record<string, string[]>;
    [ONYXKEYS.CARD_LIST]: OnyxTypes.CardList;
    [ONYXKEYS.WALLET_STATEMENT]: OnyxTypes.WalletStatement;
    [ONYXKEYS.TRAVEL_BILLING_STATEMENT]: OnyxTypes.TravelBillingStatement;
    [ONYXKEYS.EXPENSIFY_CARD_STATEMENT]: OnyxTypes.ExpensifyCardStatement;
    [ONYXKEYS.PURCHASE_LIST]: OnyxTypes.PurchaseList;
    [ONYXKEYS.PURCHASES]: OnyxTypes.Purchases;
    [ONYXKEYS.PERSONAL_BANK_ACCOUNT]: OnyxTypes.PersonalBankAccount;
    [ONYXKEYS.SHARE_BANK_ACCOUNT]: OnyxTypes.ShareBankAccount;
    [ONYXKEYS.UNSHARE_BANK_ACCOUNT]: OnyxTypes.UnshareBankAccount;
    [ONYXKEYS.REIMBURSEMENT_ACCOUNT]: OnyxTypes.ReimbursementAccount;
    [ONYXKEYS.REIMBURSEMENT_ACCOUNT_BACKUP]: OnyxTypes.ReimbursementAccount;
    [ONYXKEYS.IS_CHANGING_TO_NEW_BANK_ACCOUNT]: boolean;
    [ONYXKEYS.REIMBURSEMENT_ACCOUNT_OPTION_PRESSED]: ValueOf<typeof CONST.BANK_ACCOUNT.SETUP_TYPE>;
    [ONYXKEYS.PREFERRED_EMOJI_SKIN_TONE]: number;
    [ONYXKEYS.FREQUENTLY_USED_EMOJIS]: OnyxTypes.FrequentlyUsedEmoji[];
    [ONYXKEYS.REIMBURSEMENT_ACCOUNT_WORKSPACE_ID]: string;
    [ONYXKEYS.IS_LOADING_PAYMENT_METHODS]: boolean;
    [ONYXKEYS.IS_LOADING_SHARE_BANK_ACCOUNTS]: boolean;
    [ONYXKEYS.IS_LOADING_BULK_CHANGE_APPROVER_PAGE]: boolean;
    [ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW]: boolean;
    [ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS]: boolean;
    [ONYXKEYS.GENERATED_RULE]: OnyxTypes.GeneratedRule;
    [ONYXKEYS.IS_LOADING_AGENT_TEMPLATES]: boolean;
    [ONYXKEYS.IS_LOADING_REPORT_DATA]: boolean;
    [ONYXKEYS.IS_SEARCH_FILTERS_CARD_DATA_LOADED]: boolean;
    [ONYXKEYS.IS_SEARCH_FILTERS_CATEGORY_DATA_LOADED]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CARD_DATA]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_LOADING_SEARCH_FILTERS_CATEGORY_DATA]: boolean;
    [ONYXKEYS.IS_LOADING_SUBSCRIPTION_DATA]: boolean;
    [ONYXKEYS.IS_PENDING_UPDATE_PERSONAL_KARMA]: boolean;
    [ONYXKEYS.IS_LOADING_APP]: boolean;
    [ONYXKEYS.IS_SWITCHING_TO_DELEGATOR]: boolean;
    [ONYXKEYS.ARE_AGENTS_LOADED]: boolean;
    [ONYXKEYS.AGENT_NEW_AVATAR_DRAFT]: OnyxTypes.AgentNewAvatarDraft;
    [ONYXKEYS.POLICY_ROOMS_METADATA]: Record<string, OnyxTypes.PolicyRoomsMetadata>;
    [ONYXKEYS.OPTIMISTIC_AGENT_ACCOUNT_ID_MAPPING]: Record<string, number>;
    [ONYXKEYS.HAS_LOADED_APP]: boolean;
    [ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID]: string;
    [ONYXKEYS.APP_DATA_REFRESH_ID]: string;
    [ONYXKEYS.NVP_HAS_SEEN_FOR_YOU_TODO]: boolean;
    [ONYXKEYS.NVP_HOME_SELECTED_INSIGHT]:
        | typeof CONST.SEARCH.SEARCH_KEYS.SPEND_OVER_TIME
        | typeof CONST.SEARCH.SEARCH_KEYS.TOP_SPENDERS
        | typeof CONST.SEARCH.SEARCH_KEYS.TOP_CATEGORIES
        | typeof CONST.SEARCH.SEARCH_KEYS.TOP_MERCHANTS;
    [ONYXKEYS.WALLET_TRANSFER]: OnyxTypes.WalletTransfer;
    [ONYXKEYS.LAST_ACCESSED_WORKSPACE_POLICY_ID]: string;
    [ONYXKEYS.RAM_ONLY_IS_CHECKING_PUBLIC_ROOM]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_CHECKING_PENDING_WALLET_APPROVAL]: boolean;
    [ONYXKEYS.VIEWING_PUBLIC_ROOM_REPORT_ID]: string;
    [ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS]: Record<string, OnyxTypes.DomainSecurityGroupMembership>;
    [ONYXKEYS.RAM_ONLY_DOMAIN_MEMBERS_SELECTED_FOR_MOVE]: string[];
    [ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_BULK_EDIT]: OnyxTypes.WorkspaceMembersSelectedForBulkEdit;
    [ONYXKEYS.RAM_ONLY_WORKSPACE_MEMBERS_SELECTED_FOR_ROLE_CHANGE]: OnyxTypes.WorkspaceMembersSelectedForRoleChange;
    [ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT]: OnyxTypes.WorkspaceCategoriesSelectedForBulkEdit;
    [ONYXKEYS.VERIFY_3DS_SUBSCRIPTION]: string;
    [ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_SOURCE]: string;
    [ONYXKEYS.VERIFY_3DS_SUBSCRIPTION_IS_RETRY_PAYMENT]: boolean;
    [ONYXKEYS.PREFERRED_THEME]: ValueOf<typeof CONST.THEME>;
    [ONYXKEYS.SIGN_IN_HIGH_CONTRAST_INTENT]: boolean;
    [ONYXKEYS.MAPBOX_ACCESS_TOKEN]: OnyxTypes.MapboxAccessToken;
    [ONYXKEYS.ONYX_UPDATES_FROM_SERVER]: OnyxTypes.AnyOnyxUpdatesFromServer;
    [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: number;
    [ONYXKEYS.MAX_CANVAS_AREA]: number;
    [ONYXKEYS.MAX_CANVAS_HEIGHT]: number;
    [ONYXKEYS.MAX_CANVAS_WIDTH]: number;
    [ONYXKEYS.ONBOARDING_PURPOSE_SELECTED]: OnyxTypes.OnboardingPurpose;
    [ONYXKEYS.ONBOARDING_COMPANY_SIZE]: OnboardingCompanySize;
    [ONYXKEYS.ONBOARDING_PERSONAL_TRACK_GOAL]: string;
    [ONYXKEYS.ONBOARDING_CUSTOM_CHOICES]: OnyxTypes.OnboardingPurpose[] | [];
    [ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY]: TranslationPaths;
    [ONYXKEYS.ONBOARDING_MERGE_ACCOUNT_BLOCKED_TRANSLATION_KEY]: TranslationPaths;
    [ONYXKEYS.ONBOARDING_POLICY_ID]: string;
    [ONYXKEYS.ONBOARDING_ADMINS_CHAT_REPORT_ID]: string;
    [ONYXKEYS.ONBOARDING_LAST_VISITED_PATH]: string;
    [ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_REPORTS]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_LOADING_CONCIERGE_THREADS]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP]: boolean;
    [ONYXKEYS.RAM_ONLY_WISE_ONBOARDING_PENDING_SAVES]: Record<string, boolean>;
    [ONYXKEYS.WISE_ONBOARDING_UNSAVED_PAGES]: OnyxTypes.WiseOnboardingUnsavedPages;
    [ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS]: Record<string, OnyxTypes.WiseUnsavedPaymentInstrument>;
    [ONYXKEYS.RAM_ONLY_WISE_INTRO_READ_BANK_ACCOUNT_ID]: number;
    [ONYXKEYS.RAM_ONLY_SEARCH_RESULT_REPORT_IDS]: string[] | null;
    [ONYXKEYS.RAM_ONLY_HOME_TODO_REVIEW]: OnyxTypes.HomeTodoReview | null;
    [ONYXKEYS.RAM_ONLY_SEARCH_TRANSACTION_WRITES]: {writeID: number; oldestWriteID: number; transactionIDs: Record<string, number>; reportIDs: Record<string, number>};
    [ONYXKEYS.RAM_ONLY_BILL_REPORT_WRITE_ID]: number;
    [ONYXKEYS.RAM_ONLY_IS_SEARCHING_FOR_USERS]: boolean;
    [ONYXKEYS.RAM_ONLY_IS_AUTHENTICATING_WITH_SHORT_LIVED_TOKEN]: boolean;
    [ONYXKEYS.EXPENSE_TABLE_EDIT]: OnyxTypes.ExpenseTableEdit;
    [ONYXKEYS.LAST_VISITED_PATH]: string | undefined;
    [ONYXKEYS.REPORT_LAST_VISIT_TIMES]: OnyxTypes.ReportLastVisitTimes;
    [ONYXKEYS.RECENTLY_USED_REPORT_FIELDS]: OnyxTypes.RecentlyUsedReportFields;
    [ONYXKEYS.RAM_ONLY_UPDATE_REQUIRED]: boolean;
    [ONYXKEYS.SUPPORTAL_PERMISSION_DENIED]: OnyxTypes.SupportalPermissionDenied | null;
    [ONYXKEYS.BLOCKED_ROLE_CHANGE]: OnyxTypes.BlockedRoleChange | null;
    [ONYXKEYS.RESET_REQUIRED]: boolean;
    [ONYXKEYS.PLAID_CURRENT_EVENT]: string;
    [ONYXKEYS.NVP_PRIVATE_TAX_EXEMPT]: boolean;
    [ONYXKEYS.SHOULD_MASK_ONYX_STATE]: boolean;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed while it is still read
    [ONYXKEYS.SHOULD_USE_STAGING_SERVER]: boolean;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_REPORT_TRANSACTIONS_AND_VIOLATIONS]: OnyxTypes.ReportTransactionsAndViolationsByReportID;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_REPORT_ATTRIBUTES]: OnyxTypes.ReportAttributesDerivedValue;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_ONE_ON_ONE_CHAT_REPORT_IDS]: {reportIDs: Record<string, string>; accountID?: number};
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_VISIBLE_REPORT_ACTIONS]: OnyxTypes.VisibleReportActions;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_PERSONAL_AND_WORKSPACE_CARD_LIST]: OnyxTypes.CardList;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_SPEND_DATA_SIGNATURE]: OnyxTypes.SpendDataSignatureDerivedValue;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS]: string[];
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH]: number;
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the key stays typed until the migration has removed it everywhere
    [ONYXKEYS.LEGACY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS]: Record<string, TransactionThreadNavigationDescriptor>;
    [ONYXKEYS.ACTIVE_SERVER]: ValueOf<typeof CONST.SERVER>;
    [ONYXKEYS.IS_DEBUG_MODE_ENABLED]: boolean;
    [ONYXKEYS.BETA_OVERRIDES]: OnyxTypes.BetaOverrides;
    [ONYXKEYS.SHOULD_SHOW_BRANCH_NAME_IN_TITLE]: boolean;
    [ONYXKEYS.SHOULD_HIDE_ENVIRONMENT_BADGE]: boolean;
    [ONYXKEYS.IS_SENTRY_DEBUG_ENABLED]: boolean;
    [ONYXKEYS.IS_SENTRY_SEND_ENABLED]: boolean;
    [ONYXKEYS.SENTRY_DEBUG_HIGHLIGHTED_SPAN_OPS]: string[];
    [ONYXKEYS.CACHED_PDF_PATHS]: Record<string, string>;
    [ONYXKEYS.POLICY_OWNERSHIP_CHANGE_CHECKS]: Record<string, OnyxTypes.PolicyOwnershipChangeChecks>;
    [ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE]: OnyxTypes.QuickAction;
    [ONYXKEYS.NVP_CHRONOS_TIME_TRACKING]: OnyxTypes.ChronosTimeTracking;
    [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_FAILED]: boolean;
    [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_SUCCESSFUL]: boolean;
    [ONYXKEYS.SUBSCRIPTION_RETRY_BILLING_STATUS_PENDING]: boolean;
    [ONYXKEYS.SUBSCRIPTION_VERIFY_SETUP_INTENT_PENDING]: boolean;
    [ONYXKEYS.NVP_TRAVEL_SETTINGS]: OnyxTypes.TravelSettings;
    [ONYXKEYS.REVIEW_DUPLICATES]: OnyxTypes.ReviewDuplicates;
    [ONYXKEYS.ADD_NEW_COMPANY_CARD]: OnyxTypes.AddNewCompanyCardFeed;
    [ONYXKEYS.ADD_NEW_PERSONAL_CARD]: OnyxTypes.AddNewPersonalCard;
    [ONYXKEYS.ASSIGN_CARD]: OnyxTypes.AssignCard;
    [ONYXKEYS.RAM_ONLY_MOBILE_SELECTION_MODE]: boolean;
    [ONYXKEYS.RAM_ONLY_HAS_DISMISSED_CONCIERGE_NOTIFICATION_BANNER]: boolean;
    [ONYXKEYS.RAM_ONLY_MERCHANT_RULE_SUGGESTION]: OnyxTypes.MerchantRuleSuggestion;
    [ONYXKEYS.DUPLICATE_WORKSPACE]: OnyxTypes.DuplicateWorkspace;
    [ONYXKEYS.COPY_POLICY_SETTINGS]: OnyxTypes.CopyPolicySettings;
    [ONYXKEYS.NVP_FIRST_DAY_FREE_TRIAL]: string;
    [ONYXKEYS.NVP_LAST_DAY_FREE_TRIAL]: string;
    [ONYXKEYS.NVP_BILLING_FUND_ID]: number;
    [ONYXKEYS.NVP_DISMISSED_TRIAL_PAYMENT_REMINDER]: string;
    [ONYXKEYS.NVP_PRIVATE_FREEBIE_CREDITS]: number;
    [ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED]: number;
    [ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END]: number;
    [ONYXKEYS.NVP_PRIVATE_OWNER_TRAVEL_BILLING_GRACE_PERIOD_END]: number;
    [ONYXKEYS.RAM_ONLY_PENDING_TRANSACTION_DELETE_URL]: string | undefined;
    [ONYXKEYS.NVP_RECONNECT_APP_IF_FULL_RECONNECT_BEFORE]: string;
    [ONYXKEYS.NVP_PRIVATE_FIRST_POLICY_CREATED_DATE]: string;
    [ONYXKEYS.NVP_PRIVATE_FIRST_SIGN_IN_DATE]: string;
    [ONYXKEYS.NVP_PRIVATE_MANUAL_TEAM_2025_PRICING]: string;
    [ONYXKEYS.NVP_PRIVATE_GRANDFATHERED_FREE]: boolean;
    [ONYXKEYS.NVP_PRIVATE_LOCK_ACCOUNT_DETAILS]: OnyxTypes.LockAccountDetails;
    [ONYXKEYS.NVP_PRIVATE_CANCELLATION_DETAILS]: OnyxTypes.CancellationDetails[];
    [ONYXKEYS.ROOM_MEMBERS_USER_SEARCH_PHRASE]: string;
    [ONYXKEYS.APPROVAL_WORKFLOW]: OnyxTypes.ApprovalWorkflowOnyx;
    [ONYXKEYS.IMPORTED_SPREADSHEET]: OnyxTypes.ImportedSpreadsheet;
    [ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_DATA]: OnyxTypes.ImportedSpreadsheetMemberData[];
    [ONYXKEYS.IMPORTED_SPREADSHEET_MEMBER_ROLE]: ValueOf<typeof CONST.POLICY.ROLE>;
    [ONYXKEYS.LAST_ROUTE]: string;
    [ONYXKEYS.LAST_MEASURED_DATABASE_SIZE]: OnyxTypes.DatabaseSizeMeasurement;
    [ONYXKEYS.IS_USING_IMPORTED_STATE]: boolean;
    [ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES]: Record<string, string>;
    [ONYXKEYS.CONCIERGE_THINKING_KICKOFF]: boolean;
    [ONYXKEYS.CONCIERGE_REPORT_ID]: string;
    [ONYXKEYS.CONCIERGE_THREADS_NEXT_CURSOR]: string;
    [ONYXKEYS.CONCIERGE_PROMPT_DRAFT]: string;
    [ONYXKEYS.SELF_DM_REPORT_ID]: string;
    [ONYXKEYS.SHARE_UNKNOWN_USER_DETAILS]: Participant;
    [ONYXKEYS.SHARE_TEMP_FILE]: OnyxTypes.ShareTempFile;
    [ONYXKEYS.VALIDATED_FILE_OBJECT]: OnyxTypes.FileObject | undefined;
    [ONYXKEYS.CORPAY_FIELDS]: OnyxTypes.CorpayFields;
    [ONYXKEYS.RAM_ONLY_WISE_BANK_ACCOUNT_FIELDS]: OnyxTypes.WiseBankAccountFields;
    [ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK]: OnyxTypes.WiseEmbeddedLink;
    [ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK]: OnyxTypes.WiseEmbeddedLink;
    [ONYXKEYS.PRESERVED_USER_SESSION]: OnyxTypes.Session;
    [ONYXKEYS.PRESERVED_ACCOUNT]: OnyxTypes.Account;
    [ONYXKEYS.NVP_DISMISSED_PRODUCT_TRAINING]: OnyxTypes.DismissedProductTraining;
    [ONYXKEYS.NVP_SUBMIT_MIGRATION_MODAL_SHOWN]: boolean;
    [ONYXKEYS.ATTACHMENT_RECORD_PATHS_MIGRATED]: boolean;
    [ONYXKEYS.CORPAY_ONBOARDING_FIELDS]: OnyxTypes.CorpayOnboardingFields;
    [ONYXKEYS.LAST_FULL_RECONNECT_TIME]: string;
    [ONYXKEYS.TRAVEL_PROVISIONING]: OnyxTypes.TravelProvisioning;
    [ONYXKEYS.RAM_ONLY_ENABLE_GLOBAL_REIMBURSEMENTS_MODAL]: OnyxTypes.EnableGlobalReimbursementsModal;
    [ONYXKEYS.RAM_ONLY_WISE_QUOTE_REQUIRED]: OnyxTypes.WiseQuoteRequired;
    [ONYXKEYS.RAM_ONLY_MEMBERS_NEED_CATEGORY_MODAL]: OnyxTypes.MembersNeedCategoryModal;
    [ONYXKEYS.RAM_ONLY_DYNAMIC_FORM_SENSITIVE_ANSWERS]: OnyxTypes.DynamicFormSensitiveAnswers;
    [ONYXKEYS.IS_LOADING_BILL_WHEN_DOWNGRADE]: boolean | undefined;
    [ONYXKEYS.SHOULD_BILL_WHEN_DOWNGRADING]: boolean | undefined;
    [ONYXKEYS.BILLING_RECEIPT_DETAILS]: OnyxTypes.BillingReceiptDetails;
    [ONYXKEYS.NVP_SIDE_PANEL]: OnyxTypes.SidePanel;
    [ONYXKEYS.NVP_SEARCH_SIDEBAR]: OnyxTypes.SearchSidebar;
    [ONYXKEYS.NVP_APP_REVIEW]: OnyxTypes.AppReview;
    [ONYXKEYS.APP_REVIEW_LAST_PROMPT]: OnyxTypes.AppReviewLastPrompt;
    [ONYXKEYS.NVP_ONBOARDING_RHP_VARIANT]: OnyxTypes.OnboardingRHPVariant;
    [ONYXKEYS.NVP_DISMISSED_REJECT_USE_EXPLANATION]: boolean;
    [ONYXKEYS.NVP_PRIVATE_VACATION_DELEGATE]: OnyxTypes.VacationDelegate;
    [ONYXKEYS.SCHEDULE_CALL_DRAFT]: OnyxTypes.ScheduleCallDraft;
    [ONYXKEYS.IS_COMING_FROM_GLOBAL_REIMBURSEMENTS_FLOW]: boolean | undefined;
    [ONYXKEYS.HAS_MORE_UNREPORTED_TRANSACTIONS_RESULTS]: boolean | undefined;
    [ONYXKEYS.HAS_MORE_OUTSTANDING_REPORTS_RESULTS]: boolean | undefined;
    [ONYXKEYS.IS_LOADING_OUTSTANDING_REPORTS]: boolean | undefined;
    [ONYXKEYS.IS_LOADING_UNREPORTED_TRANSACTIONS]: boolean | undefined;
    [ONYXKEYS.REUSABLE_DISTANCE_ROUTES]: OnyxTypes.ReusableDistanceRoute[];
    [ONYXKEYS.IS_LOADING_REUSABLE_DISTANCE_ROUTES]: boolean | undefined;
    [ONYXKEYS.INITIATING_BANK_ACCOUNT_UNLOCK]: OnyxTypes.InitiatingBankAccountUnlock;
    [ONYXKEYS.NVP_LAST_ECASH_IOS_LOGIN]: string;
    [ONYXKEYS.NVP_LAST_ECASH_ANDROID_LOGIN]: string;
    [ONYXKEYS.NVP_LAST_IPHONE_LOGIN]: string;
    [ONYXKEYS.REPORT_NAVIGATION_LAST_SEARCH_QUERY]: OnyxTypes.LastSearchParams;
    [ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION]: OnyxTypes.FlatNavLastSearchKeyBySection;
    [ONYXKEYS.NVP_LAST_ANDROID_LOGIN]: string;
    [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_TRANSACTION_IDS]: string[];
    [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_SNAPSHOT_HASH]: number;
    [ONYXKEYS.RAM_ONLY_TRANSACTION_THREAD_NAVIGATION_THREAD_REPORT_IDS]: Record<string, TransactionThreadNavigationDescriptor>;
    [ONYXKEYS.NVP_INTEGRATION_SERVER_EXPORT_TEMPLATES]: OnyxTypes.ExportTemplate[];
    [ONYXKEYS.ONBOARDING_USER_REPORTED_INTEGRATION]: OnboardingAccounting;
    [ONYXKEYS.ONBOARDING_ACCOUNTING_DRAFT]: OnboardingAccountingDraft;
    [ONYXKEYS.ONBOARDING_ACCOUNTING_ENABLED]: boolean;
    [ONYXKEYS.ONBOARDING_INTERESTED_FEATURES_MAP]: OnboardingFeatureMapItem[];
    [ONYXKEYS.HYBRID_APP]: OnyxTypes.HybridApp;
    [ONYXKEYS.NVP_CSV_EXPORT_LAYOUTS]: Record<string, OnyxTypes.ExportTemplate>;
    [ONYXKEYS.NVP_EXPENSE_RULES]: OnyxTypes.ExpenseRule[];
    [ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE]: DistanceExpenseType;
    [ONYXKEYS.NVP_REPORT_LAYOUT_GROUP_BY]: string;
    [ONYXKEYS.NVP_REPORT_LAYOUT_OPTION]: string;
    [ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW]: string;
    [ONYXKEYS.NVP_REPORT_DETAILS_COLUMNS]: string[];
    [ONYXKEYS.TABLE_COLUMN_WIDTHS]: OnyxTypes.TableColumnWidths;
    [ONYXKEYS.SINGLE_RHP_WIDTH]: number;
    [ONYXKEYS.SIDE_PANEL_WIDTH]: number;
    [ONYXKEYS.HAS_DENIED_CONTACT_IMPORT_PROMPT]: boolean | undefined;
    [ONYXKEYS.IS_RECEIPT_ENHANCEMENT_ENABLED]: boolean | undefined;
    [ONYXKEYS.PERSONAL_POLICY_ID]: string;
    [ONYXKEYS.RAM_ONLY_EXPENSE_ADDED_GROWL_TRANSACTION_IDS]: Record<string, SearchDataTypes>;
    [ONYXKEYS.ROOM_ID_HIGHLIGHT_ON_ROOMS_PAGE]: string | null;
    [ONYXKEYS.DOMAIN_GROUP_CREATE_PREFERRED_POLICY_ID]: string | undefined;
};

type OnyxDerivedValuesMapping = {
    [ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID]: OnyxTypes.ApprovalRulesByPolicyIDDerivedValue;
    [ONYXKEYS.DERIVED.RAM_ONLY_CONCIERGE_THREADS]: OnyxTypes.ConciergeThreadsDerivedValue;
    [ONYXKEYS.DERIVED.HAS_SENT_INVOICE_REPORT]: boolean;
};

type OnyxValues = OnyxValuesMapping & OnyxCollectionValuesMapping & OnyxFormValuesMapping & OnyxFormDraftValuesMapping & OnyxDerivedValuesMapping;

type OnyxCollectionKey = keyof OnyxCollectionValuesMapping;
type OnyxFormKey = keyof OnyxFormValuesMapping;
type OnyxFormDraftKey = keyof OnyxFormDraftValuesMapping;
type OnyxValueKey = keyof OnyxValuesMapping;
type OnyxDerivedKey = keyof OnyxDerivedValuesMapping;

type OnyxKey = OnyxValueKey | OnyxCollectionKey | OnyxFormKey | OnyxFormDraftKey | OnyxDerivedKey;
type OnyxPagesKey = typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES;

type MissingOnyxKeysError = `Error: Types don't match, OnyxKey type is missing: ${Exclude<AllOnyxKeys, OnyxKey>}`;
/** If this type errors, it means that the `OnyxKey` type is missing some keys. */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type AssertOnyxKeys = AssertTypesEqual<AllOnyxKeys, OnyxKey, MissingOnyxKeysError>;

export default ONYXKEYS;
export type {
    OnyxCollectionKey,
    OnyxCollectionValuesMapping,
    OnyxFormDraftKey,
    OnyxFormKey,
    OnyxFormValuesMapping,
    OnyxKey,
    OnyxPagesKey,
    OnyxValueKey,
    OnyxValues,
    OnyxDerivedKey,
    OnyxDerivedValuesMapping,
};
