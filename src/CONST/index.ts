import type ResponsiveLayoutResult from '@hooks/useResponsiveLayout/types';

import {
    ANIMATED_TRANSITION as ANIMATION_TIMING_ANIMATED_TRANSITION,
    DEFAULT_IN as ANIMATION_TIMING_DEFAULT_IN,
    DEFAULT_OUT as ANIMATION_TIMING_DEFAULT_OUT,
    DEFAULT_RIGHT_DOCKED_IOS_IN as ANIMATION_TIMING_DEFAULT_RIGHT_DOCKED_IOS_IN,
    DEFAULT_RIGHT_DOCKED_IOS_OUT as ANIMATION_TIMING_DEFAULT_RIGHT_DOCKED_IOS_OUT,
    FAB_IN as ANIMATION_TIMING_FAB_IN,
    FAB_OUT as ANIMATION_TIMING_FAB_OUT,
    MENU_ANIMATION_DURATION as ANIMATION_TIMING_MENU_ANIMATION_DURATION,
} from '@libs/Animation/animationTiming';
import EXPERIENCE_COOKIE from '@libs/ExperienceCookie/EXPERIENCE_COOKIE';
import MULTIFACTOR_AUTHENTICATION_VALUES from '@libs/MultifactorAuthentication/VALUES';

import type {TranslationPaths} from '@src/languages/types';
import type PlaidBankAccount from '@src/types/onyx/PlaidBankAccount';

import type {TupleToUnion, ValueOf} from 'type-fest';

/* eslint-disable hosted/naming-convention */
import {add as dateAdd} from 'date-fns';
import {sub as dateSubtract} from 'date-fns/sub';

import CI from './CI';
import {LOCALES} from './LOCALES';
// Isolate runtime-specific dependencies so Bun can import CONST through the platformless fallback.
import CONST_RUNTIME from './runtime';
import SENTRY_LABEL from './SENTRY_LABEL';

type DefaultPolicyTagLists = Record<
    string,
    {
        name: string;
        orderWeight: number;
        required: boolean;
        tags: Record<string, never>;
    }
>;

const EMOJIS_REGEX =
    /[\p{Extended_Pictographic}\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}](\u200D[\p{Extended_Pictographic}\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]|[\u{1F3FB}-\u{1F3FF}]|[\u{E0020}-\u{E007F}]|\uFE0F|\u20E3)*|[\u{1F1E6}-\u{1F1FF}]{2}|[#*0-9]\uFE0F?\u20E3/du;

// Creating a default array and object this way because objects ({}) and arrays ([]) are not stable types.
// Freezing the array ensures that it cannot be unintentionally modified.
const EMPTY_ARRAY: never[] = [];
Object.freeze(EMPTY_ARRAY);
const EMPTY_OBJECT = Object.freeze({});
// Shared immutable map used in hot paths that only read from the instance.
const EMPTY_MAP = new Map<string, string>();

// Using 28 days to align with OldDot and because all months are guaranteed to be at least 28 days.
const MONTH_DAYS = Object.freeze([...Array(28).keys()].map((i) => i + 1));

const DEFAULT_NUMBER_ID = 0;
const DEFAULT_MISSING_ID = -1;
const DEFAULT_COUNTRY_CODE = 1;
const DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE: ResponsiveLayoutResult = {
    shouldUseNarrowLayout: true,
    isSmallScreenWidth: true,
    isInNarrowPaneModal: false,
    isExtraSmallScreenHeight: false,
    isMediumScreenWidth: false,
    isLargeScreenWidth: false,
    isExtraLargeScreenWidth: false,
    isExtraSmallScreenWidth: false,
    isSmallScreen: false,
    onboardingIsMediumOrLargerScreenWidth: false,
    isInLandscapeMode: false,
};
const CLOUDFRONT_DOMAIN = 'cloudfront.net';
const CLOUDFRONT_URL = `https://d2k5nsl2zxldvw.${CLOUDFRONT_DOMAIN}`;
const ACTIVE_EXPENSIFY_URL = CONST_RUNTIME.NEW_EXPENSIFY_URL;
const USE_EXPENSIFY_URL = 'https://use.expensify.com';
const EXPENSIFY_MOBILE_URL = 'https://expensify.com/mobile';
const EXPENSIFY_URL = 'https://www.expensify.com';
const UBER_CONNECT_URL = 'https://business-integrations.uber.com/connect';
const UBER_REVOKE_URL = 'https://business.uber.com/revoke';
const CHATGPT_CONNECT_URL = 'https://chatgpt.com/plugins/plugin_asdk_app_6a56a498be548191bdf3743878810456?q=expensify';
const MCP_HELP_URL = 'https://help.expensify.com/articles/new-expensify/connections/connect-ai-assistants/Use-the-Expensify-MCP-Server-With-AI-Assistants';
const CLAUDE_CONNECT_URL = 'https://claude.ai/directory/connectors/expensify';
const CLAUDE_MCP_HELP_URL = 'https://help.expensify.com/articles/new-expensify/connections/connect-ai-assistants/Connect-Claude-to-Expensify-Using-MCP';
const CURSOR_MCP_HELP_URL = 'https://help.expensify.com/articles/new-expensify/connections/connect-ai-assistants/Connect-Cursor-to-Expensify-Using-MCP';
const GROK_CONNECT_URL = 'https://grok.com/connectors';
const DISTANCE_EXPENSES_FREQUENT_TRIPS_HELP_URL = 'https://help.expensify.com/articles/new-expensify/reports-and-expenses/Distance-Expenses#how-to-reuse-a-route-from-a-frequent-trip';
const DISTANCE_RATES_AUTO_UPDATE_HELP_URL =
    'https://help.expensify.com/articles/new-expensify/workspaces/Set-distance-rates#how-to-automatically-update-distance-rates-when-government-rates-change';
const XERO_PARTNER_LINK = 'https://referrals.xero.com/uzfjy4uegog2-v0pj1v';
const UBER_TERMS_LINK = 'https://www.uber.com/us/en/business/sign-up/terms/expense-partners/';
const PLATFORM_OS_MACOS = 'Mac OS';
const PLATFORM_IOS = 'iOS';
const ANDROID_PACKAGE_NAME = 'org.me.mobiexpensifyg';
const CURRENT_YEAR = new Date().getFullYear();
const MAX_DATE = dateAdd(new Date(), {years: 1});
const MIN_DATE = dateSubtract(new Date(), {years: 20});
const EXPENSIFY_POLICY_DOMAIN = 'expensify-policy';
const EXPENSIFY_POLICY_DOMAIN_EXTENSION = '.exfy';

const {
    keyModifierControl,
    keyModifierCommand,
    keyModifierShift,
    keyModifierShiftControl,
    keyModifierShiftCommand,
    keyInputEscape,
    keyInputEnter,
    keyInputUpArrow,
    keyInputDownArrow,
    keyInputLeftArrow,
    keyInputRightArrow,
} = CONST_RUNTIME.KEY_COMMANDS;
const keyInputSpace = ' ';

// describes if a shortcut key can cause navigation
const KEYBOARD_SHORTCUT_NAVIGATION_TYPE = 'NAVIGATION_SHORTCUT';

const chatTypes = {
    POLICY_ANNOUNCE: 'policyAnnounce',
    POLICY_ADMINS: 'policyAdmins',
    TRIP_ROOM: 'tripRoom',
    GROUP: 'group',
    DOMAIN_ALL: 'domainAll',
    POLICY_ROOM: 'policyRoom',
    POLICY_EXPENSE_CHAT: 'policyExpenseChat',
    SELF_DM: 'selfDM',
    INVOICE: 'invoice',
    SYSTEM: 'system',
} as const;

// Canonical onboarding answer values. Additional catalog products report interest using Other and a software name.
const ONBOARDING_ACCOUNTING_MAPPING = {
    quickbooksOnline: 'QuickBooks Online',
    intuitEnterpriseSuite: 'Intuit Enterprise Suite',
    quickbooksDesktop: 'QuickBooks Desktop',
    xero: 'Xero',
    netsuite: 'NetSuite',
    intacct: 'Sage Intacct',
    financialforce: 'Certinia',
    rillet: 'Rillet',
    sap: 'SAP',
    oracle: 'Oracle',
    microsoftDynamics: 'Microsoft Dynamics',
    other: 'accounting software',
};

type OnboardingAccountingOption = keyof typeof ONBOARDING_ACCOUNTING_MAPPING;

// Explicit type annotation is required
const cardActiveStates: number[] = [2, 3, 4, 7];

const brokenConnectionScrapeStatuses: number[] = [200, 434, 531, 530, 500, 666];

const reauthScrapeStatuses: number[] = [438];

// Statuses we do not prompt about, but which still mean the user has to do something. 434 is the bank changing the
// account number, so the card's status has to show it even though the broken-connection check ignores it.
const actionableIgnoredScrapeStatuses: number[] = [434];

// Hide not issued or not activated cards (states 2, 4) from card filter options in search, as no transactions can be made on cards in these states
const cardHiddenFromSearchStates: number[] = [2, 4];

const selectableOnboardingChoices = {
    JOIN_WORKSPACE: 'newDotJoinWorkspace',
    MANAGE_TEAM: 'newDotManageTeam',
    EMPLOYER: 'newDotEmployer',
    TRACK_BUSINESS: 'newDotTrackWorkspace',
    TRACK_PERSONAL: 'newDotTrackPersonalWorkspace',
    LOOKING_AROUND: 'newDotLookingAround',
} as const;

const backendOnboardingChoices = {
    ADMIN: 'newDotAdmin',
    SUBMIT: 'newDotSubmit',
    TRACK_WORKSPACE: 'newDotTrackWorkspace',
    PERSONAL_SPEND: 'newDotPersonalSpend',
    CHAT_SPLIT: 'newDotSplitChat',
    TEST_DRIVE_RECEIVER: 'testDriveReceiver',
} as const;

const onboardingChoices = {
    ...selectableOnboardingChoices,
    ...backendOnboardingChoices,
} as const;

const createExpenseOnboardingChoices = {
    PERSONAL_SPEND: backendOnboardingChoices.PERSONAL_SPEND,
    EMPLOYER: selectableOnboardingChoices.EMPLOYER,
    SUBMIT: backendOnboardingChoices.SUBMIT,
} as const;

// Values accepted by the `intent` param on the onboarding deeplink. Deliberately not the internal onboarding choice
// strings (`newDotEmployer`), so renaming those can't break links already sitting in someone's inbox.
const onboardingIntents = {
    SUBMIT: 'submit',
} as const;

const signupQualifiers = {
    INDIVIDUAL: 'individual',
    VSB: 'vsb',
    SMB: 'smb',
} as const;

type OnboardingAccounting = keyof typeof CONST.POLICY.CONNECTIONS.NAME_USER_FRIENDLY | (string & Record<never, never>) | null;

const onboardingInviteTypes = {
    IOU: 'iou',
    INVOICE: 'invoice',
    CHAT: 'chat',
    WORKSPACE: 'workspace',
} as const;

const onboardingCompanySize = {
    MICRO_SMALL: '1-4',
    MICRO_MEDIUM: '5-9',
    SMALL: '10-50',
    MEDIUM_SMALL: '51-100',
    MEDIUM: '101-1000',
    LARGE: '1001+',

    // These ranges are deprecated, but the constants are kept to compare against saved data for backwards compatibility.
    LEGACY_MICRO_MEDIUM: '5-10',
    LEGACY_MICRO: '1-10',
    LEGACY_SMALL: '11-50',
} as const;

const onboardingPersonalTrackGoals = {
    INVESTMENT_TRACKING: 'InvestmentTracking',
    HOUSEHOLD_TRACKING: 'HouseholdTracking',
    SIDEPROJECT_TRACKING: 'SideprojectTracking',
    SOMETHING_ELSE: 'SomethingElse',
} as const;

type OnboardingInvite = ValueOf<typeof onboardingInviteTypes>;

const EMAIL_WITH_OPTIONAL_DOMAIN =
    /(?=((?=[\w'#%+-]+(?:\.[\w'#%+-]+)*@?)[\w.'#%+-]{1,64}(?:@(?:(?=[a-z\d]+(?:-+[a-z\d]+)*\.)(?:[a-z\d-]{1,63}\.)+[a-z]{2,63}))?(?= |_|\b))(?<end>.*))\S{3,254}(?=\k<end>$)/;

const RESERVATION_TYPE = {
    CAR: 'car',
    HOTEL: 'hotel',
    FLIGHT: 'flight',
    TRAIN: 'train',
} as const;

/** Every event that can fire a rule, across all rule kinds. Hoisted so `RULES` can list subsets of it. */
const RULE_TRIGGERS = {
    REPORT_SUBMIT: 'ReportSubmit',
    REPORT_APPROVE: 'ReportApprove',
    CREATE_TRANSACTION: 'CreateTransaction',
    UPDATE_TRANSACTION: 'UpdateTransaction',
} as const;

const EMAIL = {
    ACCOUNTING: 'accounting@expensify.com',
    ACCOUNTS_PAYABLE: 'accountspayable@expensify.com',
    ADMIN: 'admin@expensify.com',
    BILLS: 'bills@expensify.com',
    CHRONOS: 'chronos@expensify.com',
    CONCIERGE: 'concierge@expensify.com',
    CONTRIBUTORS: 'contributors@expensify.com',
    FIRST_RESPONDER: 'firstresponders@expensify.com',
    GUIDES_DOMAIN: 'team.expensify.com',
    QA_DOMAIN: 'applause.expensifail.com',
    HELP: 'help@expensify.com',
    INTEGRATION_TESTING_CREDS: 'integrationtestingcreds@expensify.com',
    NOTIFICATIONS: 'notifications@expensify.com',
    PAYROLL: 'payroll@expensify.com',
    QA: 'qa@expensify.com',
    QA_TRAVIS: 'qa+travisreceipts@expensify.com',
    RECEIPTS: 'receipts@expensify.com',
    STUDENT_AMBASSADOR: 'studentambassadors@expensify.com',
    SVFG: 'svfg@expensify.com',
    EXPENSIFY_EMAIL_DOMAIN: '@expensify.com',
    EXPENSIFY_TEAM_EMAIL_DOMAIN: '@team.expensify.com',
    EXPENSIFY_CASH_EMAIL_DOMAIN: '@expensify.cash',
    TEAM: 'team@expensify.com',
    QA_GUIDE: 'qa.guide@team.expensify.com',
};

// Declared above CONST so subsets can be built from its members instead of repeating the strings. Spliced in below
// as `EDIT_REQUEST_FIELD`.
const editRequestFields = {
    AMOUNT: 'amount',
    CURRENCY: 'currency',
    DATE: 'date',
    DESCRIPTION: 'description',
    MERCHANT: 'merchant',
    CATEGORY: 'category',
    RECEIPT: 'receipt',
    DISTANCE: 'distance',
    DISTANCE_RATE: 'distanceRate',
    TAG: 'tag',
    TAX_RATE: 'taxRate',
    TAX_AMOUNT: 'taxAmount',
    REIMBURSABLE: 'reimbursable',
    ATTENDEES: 'attendees',
    BILLABLE: 'billable',
    REPORT: 'report',
} as const;

const CONST = {
    /**
     * Credential and secret keys that must be redacted before any user data leaves the running app.
     * Every place where data can leave redacts them, such as the request and response logs
     * (`sanitizeLogParams`), the thrown parameter errors (`requireParameters`), and the XState
     * inspector stream (`XStateInspector/maskSensitive`). Keeping the keys in this single list is
     * what stops those sites from drifting apart, so always add a new key here rather than at each
     * call site.
     */
    SENSITIVE_AUTH_KEYS: [
        'authToken',
        'encryptedAuthToken',
        'password',
        'partnerUserSecret',
        'partnerPassword',
        'twoFactorAuthCode',
        'idToken',
        'token',
        'validateCode',
        'autoGeneratedPassword',
        'autoGeneratedLogin',
        'oldDotCurrentAuthToken',
        'oldDotCurrentEncryptedAuthToken',
        'oldDotAutoGeneratedPassword',
        'pin',
        'pan',
        'cvv',
        'expiration',
        'expirationDate',
        'otp',
        'secret',
        'keyInfo',
        'registrationKeyInfo',
        'challenge',
        'signedChallenge',
        'registrationChallenge',
        'authorizationChallenge',
        'apiKey',
        'currentAuthToken',
        'samlCode',
        'code_verifier',
        'clientSecret',
        'cardNumber',
        'cardCVV',
        'nonce',
        'nonceSignature',
        'certificates',
        'encryptedPassData',
        'activationData',
        'ephemeralPublicKey',
        'opaquePaymentCard',
        'googleOpaquePaymentCard',
        'serverSessionID',
        'walletProvisioningToken',
        'ssn',
        'ssnLast4',
        'accountNumber',
        'routingNumber',
        'plaidAccessToken',
        'publicToken',
        'intacctPassword',
        'netSuiteTokenID',
        'netSuiteTokenSecret',
        // UpdatePrivatePersonalDetails sends the user's legal name, date of birth, phone number and address under these names.
        'legalFirstName',
        'legalLastName',
        'dob',
        'phoneNumber',
        'addressStreet',
        'addressStreet2',
        'addressCity',
        'addressState',
        'addressProvince',
        'addressZip',
        'addressCountry',
        // These are sent as JSON strings, so key matching can't see the SSN and bank fields inside them.
        'inputs',
        'beneficialOwners',
        'additionalData',
    ],
    HEIC_SIGNATURES: [
        '6674797068656963', // 'ftypheic' - Indicates standard HEIC file
        '6674797068656978', // 'ftypheix' - Indicates a variation of HEIC
        '6674797068657631', // 'ftyphevc' - Typically for HEVC encoded media (common in HEIF)
        '667479706d696631', // 'ftypmif1' - Multi-Image Format part of HEIF, broader usage
    ],
    // HEIC signatures sit inside the 'ftyp' box, which starts after the 4-byte box size.
    HEIC_SIGNATURE_OFFSET: 4,
    // TIFF header, which is also what a DNG (Adobe Digital Negative, e.g. iPhone ProRAW) starts with.
    TIFF_SIGNATURES: [
        '49492a00', // 'II*\0' - little-endian TIFF/DNG
        '4d4d002a', // 'MM\0*' - big-endian TIFF/DNG
    ],
    TIFF_SIGNATURE_OFFSET: 0,
    // How a TIFF/DNG is labelled when the picker does know what it is (Android's gallery and the document picker on both
    // platforms). iOS gallery picks don't carry these and are recognized from TIFF_SIGNATURES instead. Only DNGs
    // (DNG_EXTENSION / DNG_MIME_TYPE) are transcoded. Plain TIFFs are an accepted receipt format and are uploaded as-is.
    TIFF_EXTENSIONS: ['dng', 'tif', 'tiff'],
    TIFF_MIME_TYPES: ['image/x-adobe-dng', 'image/tiff', 'image/tif'],
    DNG_EXTENSION: 'dng',
    DNG_MIME_TYPE: 'image/x-adobe-dng',
    RECENT_WAYPOINTS_NUMBER: 20,
    EXTERNAL_ATTENDEE_LOGIN_PREFIX: 'external-attendee:',
    // Validate-code action errorFields key the missing-personal-details ship-card flow writes its incorrect-magic-code
    // error under, and the ValidateCodeForm reads it back from, so the action and the page stay in sync.
    MISSING_PERSONAL_DETAILS_VALIDATE_CODE_FIELD: 'personalDetails',
    DEFAULT_DB_NAME: 'OnyxDB',
    DEFAULT_ONYX_DUMP_FILE_NAME: 'onyx-state.txt',
    DEFAULT_POLICY_ROOM_CHAT_TYPES: [chatTypes.POLICY_ADMINS, chatTypes.POLICY_ANNOUNCE, chatTypes.DOMAIN_ALL],
    DEFAULT_IMAGE_FILE_NAME: 'image',
    DISABLED_MAX_EXPENSE_VALUE: 10000000000,
    POLICY_BILLABLE_MODES: {
        BILLABLE: 'billable',
        NON_BILLABLE: 'nonBillable',
    },
    TASK_TITLE_DISABLED_RULES: ['image'],
    // Note: Group and Self-DM excluded as these are not tied to a Workspace
    WORKSPACE_ROOM_TYPES: [chatTypes.POLICY_ADMINS, chatTypes.POLICY_ANNOUNCE, chatTypes.DOMAIN_ALL, chatTypes.POLICY_ROOM, chatTypes.POLICY_EXPENSE_CHAT, chatTypes.INVOICE],
    CUSTOM_FIELD_KEYS: {
        customField1: 'employeeUserID',
        customField2: 'employeePayrollID',
    },
    POLICY_CHANGE_LOG_EMPLOYEE_FIELDS: {
        ROLE: 'role',
        SUBMITS_TO: 'submitsTo',
        FORWARDS_TO: 'forwardsTo',
        OVER_LIMIT_FORWARDS_TO: 'overLimitForwardsTo',
        APPROVAL_LIMIT: 'approvalLimit',
    },
    WORKSPACE_ENABLE_FEATURE_REDIRECT_DELAY: 100,
    ANIMATED_HIGHLIGHT_ENTRY_DELAY: 50,
    ANIMATED_HIGHLIGHT_ENTRY_DURATION: 300,
    ANIMATED_HIGHLIGHT_START_DELAY: 10,
    ANIMATED_HIGHLIGHT_START_DURATION: 300,
    ANIMATED_HIGHLIGHT_WORKSPACE_FEATURE_ITEM_END_DELAY: 7000,
    ANIMATED_HIGHLIGHT_WORKSPACE_FEATURE_ITEM_END_DURATION: 3000,
    ANIMATED_HIGHLIGHT_END_DELAY: 800,
    ANIMATED_HIGHLIGHT_END_DURATION: 2000,
    ANIMATED_TRANSITION: ANIMATION_TIMING_ANIMATED_TRANSITION,
    MENU_ANIMATION_DURATION: ANIMATION_TIMING_MENU_ANIMATION_DURATION,
    KEYBOARD_RESTORATION_FLAG_RESET_DELAY: 100,
    SIDE_PANEL_ANIMATED_TRANSITION: 300,
    ANIMATED_PROGRESS_BAR_DELAY: 300,
    ANIMATED_PROGRESS_BAR_OPACITY_DURATION: 300,
    ANIMATED_PROGRESS_BAR_DURATION: 750,
    PULSE_ANIMATION: {
        FADE_OUT_DURATION: 400,
        FADE_IN_DURATION: 350,
        PAUSE_DURATION: 250,
        RECOVERY_DURATION: 150,
    },
    MARQUEE_ANIMATION: {
        MS_PER_PIXEL: 25,
        MIN_DURATION: 600,
        HOLD_DURATION: 2000,
    },
    FLAT_NAV_ROW_ACTION_ANIMATION: {
        DURATION: 150,
        HIDDEN_OFFSET: 8,
    },
    ANIMATION_IN_TIMING: 100,
    COMPOSER_FOCUS_DELAY: 150,
    MAX_TRANSITION_DURATION_MS: 1000,
    MAX_TRANSITION_START_WAIT_MS: 1000,
    NAVIGATION_PREDICTION_WINDOW_MS: 150,
    EXPENSE_REPORT_DELETE_DELAY_MS: 300,
    ELEMENT_NAME: {
        INPUT: 'INPUT',
        TEXTAREA: 'TEXTAREA',
    },
    /** Where the account switcher menu opens before its button is measured. Horizontal counts from the navigation bar's right edge. */
    POPOVER_ACCOUNT_SWITCHER_POSITION: {
        horizontal: 12,
        vertical: 72,
    },
    POPOVER_DROPDOWN_WIDTH: 334,
    POPOVER_DROPDOWN_MIN_HEIGHT: 0,
    POPOVER_DROPDOWN_MAX_HEIGHT: 416,

    /** Smallest height a dropdown popover shrinks to before it stops being usable */
    POPOVER_DROPDOWN_MIN_USABLE_HEIGHT: 200,
    POPOVER_REPORT_SUBMIT_TO_CONTENT_HEIGHT: 416,
    POPOVER_MENU_MAX_HEIGHT: 496,
    POPOVER_MENU_MAX_HEIGHT_MOBILE: 432,
    POPOVER_DATE_WIDTH: 338,
    POPOVER_DATE_RANGE_WIDTH: 672,
    POPOVER_DATE_MAX_HEIGHT: 366,
    POPOVER_DATE_MIN_HEIGHT: 322,
    ADVANCED_FILTERS_POPOVER_HEIGHT: 520,
    ADVANCED_FILTERS_POPOVER_WIDTH: 582,
    ADVANCED_FILTERS_CONTENT_WIDTH: 331,

    // The "Is" and "Is not" buttons of a filter carry this data attribute, so moving into the filter skips past them
    ADVANCED_FILTERS_NEGATION_TOGGLE_ELEMENT: 'advanced-filters-negation-toggle',

    // Rows built from buttons, like "Custom range", sit inside an element with this data attribute, so the arrow keys move through them too
    ADVANCED_FILTERS_ARROW_ROWS_ELEMENT: 'advanced-filters-arrow-rows',
    TOOLTIP_ANIMATION_DURATION: 500,
    DROPDOWN_SCROLL_THRESHOLD: 5,
    // Multiplier for gyroscope animation in order to make it a bit more subtle
    ANIMATION_GYROSCOPE_VALUE: 0.4,
    ANIMATION_PAID_DURATION: 200,
    ANIMATION_SUBMIT_DURATION: 200,
    ANIMATION_SUBMIT_LOADING_STATE_DURATION: 1000,
    ANIMATION_SUBMIT_SUBMITTED_STATE_VISIBLE_DURATION: 1500,
    ANIMATION_PAID_CHECKMARK_DELAY: 300,
    ANIMATION_THUMBS_UP_DURATION: 250,
    ANIMATION_SUBMITTED_DURATION: 250,
    ANIMATION_THUMBS_UP_DELAY: 200,
    ANIMATION_PAID_BUTTON_HIDE_DELAY: 300,
    BACKGROUND_IMAGE_TRANSITION_DURATION: 1000,
    SCREEN_TRANSITION_END_TIMEOUT: 1000,
    PENDING_TRANSACTION_DELETION_DELAY: 4000,
    PENDING_TRANSACTION_FRESHNESS_WINDOW: 60000,
    PENDING_RHP_WIDTH_WINDOW: 2000,
    PENDING_TRANSACTION_SCROLL_DELAY: 1000,

    // Delay before pre-inserting the Search fullscreen route under the RHP on the confirmation screen.
    // Chosen to be long enough for the RHP entrance animation to complete (~250ms) and avoid jank
    // from concurrent navigation state mutations, but short enough to finish well before most users
    // tap submit. If the user submits before this fires, the fallback (non-pre-insert) path is used.
    PRE_INSERT_FULLSCREEN_DELAY: 300,
    /**
     * Controls when the fullscreen submit destination of an open RHP is mounted. Narrow layout puts it under the RHP, wide
     * layout mounts it hidden inside the tab navigator.
     */
    DESTINATION_STRATEGY: {
        /** Mount the destination before submit, so closing the RHP shows an already-rendered screen. */
        PRE_INSERT: 'preInsert',

        /** Wait until submit to put the destination in place, avoiding early navigation changes. */
        REVEAL: 'reveal',
    },
    LIMIT_TIMEOUT: 2147483647,
    ARROW_HIDE_DELAY: 3000,

    // Maximum pixel count (width × height) for processing images. Prevents memory crashes with extremely large images.
    MAX_IMAGE_PIXEL_COUNT: 50000000,
    CHUNK_LOAD_ERROR: 'ChunkLoadError',

    CHRONOS: {
        TIMER_COMMAND: {
            START: 'start',
            STOP: 'stop',
        },
        OOO_DURATION_UNITS: {
            HOUR: 'hours',
            DAY: 'days',
            WEEK: 'weeks',
            MONTH: 'months',
        },
        OOO_LEAVE_TYPES: {
            NORMAL: 'normalOOO',
            PARENTAL: 'parental leave',
            MATERNITY: 'maternity leave',
            PATERNITY: 'paternity leave',
            MEDICAL: 'medical leave',
            CAREGIVER: 'caregiver leave',
            QUALIFIED: 'qualified leave',
            BEREAVEMENT: 'bereavement leave',
            JURY_DUTY: 'jury duty',
        },
    },

    RECEIPT_CAMERA: {
        PHOTO_WIDTH: 2880,
        PHOTO_HEIGHT: 2160,
        PHOTO_ASPECT_RATIO: 4 / 3,
    },

    API_ATTACHMENT_VALIDATIONS: {
        // 24 megabytes in bytes, this is limit set on servers, do not update without wider internal discussion
        MAX_SIZE: 25165824,

        // An arbitrary size, but the same minimum as in the PHP layer
        MIN_SIZE: 240,

        // Allowed extensions for receipts
        ALLOWED_RECEIPT_EXTENSIONS: ['heif', 'heic', 'jpg', 'jpeg', 'gif', 'png', 'pdf', 'htm', 'html', 'text', 'rtf', 'doc', 'tif', 'tiff', 'msword', 'zip', 'xml', 'message', 'webp'],

        MAX_FILE_LIMIT: 30,
    },

    // Allowed extensions for spreadsheets import
    ALLOWED_SPREADSHEET_EXTENSIONS: ['xls', 'xlsx', 'csv', 'txt'],

    // Allowed extensions for multilevel tag spreadsheets
    MULTILEVEL_TAG_ALLOWED_SPREADSHEET_EXTENSIONS: ['csv', 'tsv'],

    // Allowed extensions for text files that are used as spreadsheets
    TEXT_SPREADSHEET_EXTENSIONS: ['txt', 'csv'],

    // Bank statement extensions, parsed by the backend instead of the spreadsheet library
    OFX_STATEMENT_EXTENSIONS: ['ofx', 'qfx'],

    DEFAULT_IMPORTED_CARD_NAME: 'Imported Card',

    // This is limit set on servers, do not update without wider internal discussion
    API_TRANSACTION_CATEGORY_MAX_LENGTH: 255,

    API_TRANSACTION_TAG_MAX_LENGTH: 255,

    TRANSACTION_TAG_AND_CATEGORY_PICKER_MAX_TITLE_LINES: 5,

    AUTO_AUTH_STATE: {
        NOT_STARTED: 'not-started',
        SIGNING_IN: 'signing-in',
        JUST_SIGNED_IN: 'just-signed-in',
        FAILED: 'failed',
    },

    /** Google Ads only accepts click ID conversions for 90 days, so stored marketing attribution older than this is ignored */
    MARKETING_ATTRIBUTION_MAX_AGE_MS: 90 * 24 * 60 * 60 * 1000,

    AUTH_TOKEN_TYPES: {
        ANONYMOUS: 'anonymousAccount',
        SUPPORT: 'support',
        DELEGATE: 'delegate',
    },

    AUTH_METHOD: {
        SAML: 'saml',
        SHORT_LIVED_AUTH_TOKEN: 'shortLivedAuthToken',
        INFINITE_SESSION: 'infiniteSession',
    },

    AVATAR_MAX_ATTACHMENT_SIZE: 6291456,

    AVATAR_ALLOWED_EXTENSIONS: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg'],

    // Minimum width and height size in px for a selected image
    AVATAR_MIN_WIDTH_PX: 80,
    AVATAR_MIN_HEIGHT_PX: 80,

    REPORT_ACTION_AVATARS: {
        TYPE: {
            MULTIPLE: 'multiple',
            MULTIPLE_DIAGONAL: 'multipleDiagonal',
            MULTIPLE_HORIZONTAL: 'multipleHorizontal',
            SUBSCRIPT: 'subscript',
            SUBSCRIPT_CARD_FEED: 'subscriptCardFeed',
            SINGLE: 'single',
        },
        SORT_BY: {
            ID: 'id',
            NAME: 'name',
            REVERSE: 'reverse',
        },
    },

    // Report kinds the ReportAvatar dispatcher routes on. Each kind maps to a report-type avatar wrapper.
    REPORT_AVATAR_KIND: {
        EXPENSE: 'expense',
        IOU: 'iou',
        TASK: 'task',
        INVOICE: 'invoice',
        CHAT_THREAD: 'chatThread',
        GROUP_CHAT: 'groupChat',
        POLICY_EXPENSE_CHAT: 'policyExpenseChat',
        ROOM: 'room',
        TRIP_ROOM: 'tripRoom',
        DEFAULT: 'default',
    },

    // Used to track the editing state of report action messages in the ReportActionEditMessageContext provider.
    REPORT_ACTION_EDIT_MESSAGE_STATE: {
        OFF: 'off',
        EDITING: 'editing',
        SUBMITTED: 'submitted',
    },

    // Maximum width and height size in px for a selected image
    AVATAR_MAX_WIDTH_PX: 4096,
    AVATAR_MAX_HEIGHT_PX: 4096,

    LOGO_MAX_SCALE: 1.5,

    MAX_IMAGE_DIMENSION: 2400,

    BREADCRUMB_TYPE: {
        ROOT: 'root',
        STRONG: 'strong',
        NORMAL: 'normal',
    },

    DEFAULT_GROUP_AVATAR_COUNT: 18,
    DEFAULT_AVATAR_COUNT: 24,

    GENERATED_LETTER_AVATAR_PATH: '/images/avatars/generated/letter/',

    DISPLAY_NAME: {
        // This value is consistent with the BE display name max length limit.
        MAX_LENGTH: 100,
        RESERVED_NAMES: ['Expensify', 'Concierge'],
        EXPENSIFY_CONCIERGE: 'Expensify Concierge',
    },

    GPS: {
        // It's OK to get a cached location that is up to an hour old because the only accuracy needed is the country the user is in

        // 15 seconds, don't wait too long because the server can always fall back to using the IP address
        TIMEOUT: 15000,

        // 3 seconds, the longest a submit waits for a position before going out without one
        SUBMIT_WAIT_TIMEOUT: 3000,
    },

    LEGAL_NAME: {
        MAX_LENGTH: 40,
    },

    NAME: {
        MAX_LENGTH: 50,
    },

    REPORT_DESCRIPTION: {
        MAX_LENGTH: 1000,
    },

    PULL_REQUEST_NUMBER: CI.PULL_REQUEST_NUMBER,

    // Regex to get link in href prop inside of <a/> component
    REGEX_LINK_IN_ANCHOR: /<a\s+(?:[^>]*?\s+)?href="([^"]*)"/gi,

    // Validates phone numbers with digits, '+', '-', '()', '.', and spaces
    ACCEPTED_PHONE_CHARACTER_REGEX: /^[0-9+\-().\s]+$/,

    // Prevents consecutive special characters or spaces like '--', '..', '((', '))', or '  '.
    REPEATED_SPECIAL_CHAR_PATTERN: /([-\s().])\1+/,

    MERCHANT_NAME_MAX_BYTES: 255,

    /**
     * The fields a merchant rule can govern, whose edit shows the "Create a rule" callout.
     *
     * Named the way the server names them in its `suggestNewRuleCreation` verdict, since that verdict is read by
     * these keys. A description is `comment` there and a tax rate is `tax`, so the names cannot be taken from
     * EDIT_REQUEST_FIELD.
     */
    MERCHANT_RULE_SUGGESTION_FIELDS: {
        CATEGORY: 'category',
        TAG: 'tag',
        TAX: 'tax',
        DESCRIPTION: 'comment',
        BILLABLE: 'billable',
        REIMBURSABLE: 'reimbursable',
    },

    /** The kind of rule an edit can be offered as */
    MERCHANT_RULE_SUGGESTION_TARGET: {
        WORKSPACE: 'workspace',
        PERSONAL: 'personal',
    },

    MASKED_PAN_PREFIX: 'XXXXXXXXXXXX',

    REQUEST_PREVIEW: {
        MAX_LENGTH: 83,
    },

    GENERATED_RULE: {
        PROMPT_MAX_LENGTH: 6000,

        // The slowest answers in the eval take about 13 seconds. After this time, the agent rule saves without an answer.
        AGENT_RULE_CHECK_TIMEOUT_MS: 20000,
        STATE: {
            RULE: 'rule',
            UNSUPPORTED: 'unsupported',
            MULTIPLE_RULES: 'multipleRules',
            UNINTELLIGIBLE: 'unintelligible',
            AGENT_RULE: 'agentRule',
            IMPOSSIBLE: 'impossible',
            FAILED: 'failed',
        },
        IMPOSSIBLE_REASON: {
            NO_TRIGGER: 'noTrigger',
            NO_CAPABILITY: 'noCapability',
            MISSING_DATA: 'missingData',
            RETROACTIVE: 'retroactive',
            HISTORY_LIMIT: 'historyLimit',
        },
        RULE_TYPE: {
            REQUIRE_FIELDS: 'requireFields',
            FLAG_FOR_REVIEW: 'flagForReview',
            RESTRICT_CARD_SPEND: 'restrictCardSpend',
            EXPENSE_DEFAULTS: 'expenseDefaults',
            CATEGORY_TAX_RATE: 'categoryTaxRate',
        },
        DRAFT_ERROR: {
            CATEGORY_HAS_RULE: 'categoryHasRule',
        },
    },

    EXPORT_DOWNLOAD: {
        STATE: {
            PREPARING: 'preparing',
            READY: 'ready',
            FAILED: 'failed',
        },
        TYPE: {
            CSV: 'csv',
            PDF: 'pdf',
            RECEIPTS: 'receipts',
            ABA: 'aba',
        },
        FAILURE_REASON: {
            REPORTS_ON_DIFFERENT_WORKSPACES: 'reportsOnDifferentWorkspaces',
            MISSING_DEPOSIT_ACCOUNT: 'missingDepositAccount',
            NOTHING_TO_PAY: 'nothingToPay',
        },
    },
    EXPORT_MODE: {
        EXPENSIFY_CARD_SETTLEMENTS: 'expensifyCardSettlements',
    },
    BULK_ACTION: {
        STATE: {
            RUNNING: 'running',
            DONE: 'done',
            FAILED: 'failed',
        },
        DELETE_EXPENSES: 'deleteExpenses',

        /** Why a bulk bank payment left a report unpaid, as the backend groups the skipped reports */
        SKIP_REASON: {
            NOTHING_TO_PAY: 'nothingToPay',
            NEEDS_GLOBAL_REIMBURSEMENTS: 'needsGlobalReimbursements',
            DEPOSIT_ACCOUNT_NEEDS_GLOBAL_REIMBURSEMENTS: 'depositAccountNeedsGlobalReimbursements',
            NEEDS_QUOTE: 'needsQuote',
        },
    },

    SECURE_DOWNLOAD_TYPE: {
        CSV_EXPORT: 'csvexport',
        PDF_REPORT: 'pdfreport',
        ABA_FILE: 'abaFile',
    },

    EXPORT_LABELS: {
        NETSUITE: 'NetSuite',
        NETSUITE_QUICKSTART: 'NetSuite QuickStart',
        SAGE_ACCOUNTING: 'Sage Accounting',
        INTUIT_ENTERPRISE_SUITE: 'Intuit Enterprise Suite',
        QBO: 'QuickBooks Online',
        QBD: 'QuickBooks Desktop',
        XERO: 'Xero',
        INTACCT: 'Intacct',
        SAGE_INTACCT: 'Sage Intacct',
        CERTINIA: 'FinancialForce',
        RILLET: 'Rillet',
        BILLCOM: 'Bill.com',
        ZENEFITS: 'Zenefits',
        DUALENTRY: 'DualEntry',
        CAMPFIRE: 'Campfire',
        DIGITS: 'Digits',
        ZOHO_BOOKS: 'Zoho Books',
        BUSINESS_CENTRAL: 'Dynamics 365 Business Central',
        ODOO: 'Odoo',
        COUNT: 'COUNT',
    },

    REVERSED_TRANSACTION_ATTRIBUTE: 'is-reversed-transaction',
    HIDDEN_MESSAGE_ATTRIBUTE: 'is-hidden-message',

    CALENDAR_PICKER: {
        // Numbers were arbitrarily picked.
        MIN_YEAR: CURRENT_YEAR - 100,
        MAX_YEAR: CURRENT_YEAR + 100,
        MAX_DATE,
        MIN_DATE,
    },

    DATE_BIRTH: {
        MIN_AGE_FOR_PAYMENT: 18,
        MAX_AGE: 150,
    },

    MULTIFACTOR_AUTHENTICATION: MULTIFACTOR_AUTHENTICATION_VALUES,

    /**
     * COSE algorithm identifiers used in WebAuthn credential registration.
     * @see https://www.iana.org/assignments/cose/cose.xhtml#algorithms
     */
    COSE_ALGORITHM: {
        /** EdDSA (ED25519) */
        /** ES256 (ECDSA w/ SHA-256, P-256 curve) */
        ES256: -7,
        /** RS256 (RSASSA-PKCS1-v1_5 w/ SHA-256) */
    },

    /** WebAuthn/Passkey credential type */
    PASSKEY_CREDENTIAL_TYPE: 'public-key',

    /**
     * WebAuthn AuthenticatorTransport values.
     * Describes how the client communicates with a particular authenticator
     * to perform a WebAuthn credential registration or authentication ceremony.
     * @see https://www.w3.org/TR/webauthn-3/#enum-transport
     */
    PASSKEY_TRANSPORT: {
        /** Authenticator can be contacted over removable USB */
        USB: 'usb',
        /** Authenticator can be contacted over Near Field Communication (NFC) */
        NFC: 'nfc',
        /** Authenticator can be contacted over Bluetooth Low Energy (BLE) */
        BLE: 'ble',
        /** Authenticator can be contacted over ISO/IEC 7816 smart card with contacts */
        SMART_CARD: 'smart-card',
        /** Authenticator can be contacted using a combination of data-transport and proximity mechanisms (e.g. desktop auth via smartphone) */
        HYBRID: 'hybrid',
        /** Authenticator is a platform authenticator contacted via client device-specific transport (not removable) */
        INTERNAL: 'internal',
    },

    // This is used to enable a rotation/transform style to any component.
    DIRECTION: {
        LEFT: 'left',
        RIGHT: 'right',
    },

    ASSIGN_CARD_BUTTON_TEST_ID: 'assignCardButtonTestID',
    ASSIGN_CARD_CARDHOLDER_ROW_TEST_ID: 'assignCardCardholderRowTestID',
    // Sizes needed for report empty state background image handling
    EMPTY_STATE_BACKGROUND: {
        ASPECT_RATIO: 3.3,
        OVERLAP: 60,
        SMALL_SCREEN: {
            IMAGE_HEIGHT: 300,
        },
        WIDE_SCREEN: {
            IMAGE_HEIGHT: 450,
        },
    },

    NEW_EXPENSIFY_URL: ACTIVE_EXPENSIFY_URL,
    UBER_CONNECT_URL,
    UBER_REVOKE_URL,
    CHATGPT_CONNECT_URL,
    MCP_HELP_URL,
    CLAUDE_CONNECT_URL,
    CLAUDE_MCP_HELP_URL,
    CURSOR_MCP_HELP_URL,
    GROK_CONNECT_URL,
    DISTANCE_EXPENSES_FREQUENT_TRIPS_HELP_URL,
    DISTANCE_RATES_AUTO_UPDATE_HELP_URL,
    XERO_PARTNER_LINK,
    UBER_TERMS_LINK,
    APP_DOWNLOAD_LINKS: {
        ANDROID: `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE_NAME}`,
        IOS: 'https://apps.apple.com/us/app/expensify-travel-expense/id471713959',
        OLD_DOT_ANDROID: 'https://play.google.com/store/apps/details?id=org.me.mobiexpensifyg&hl=en_US&pli=1',
        OLD_DOT_IOS: 'https://apps.apple.com/us/app/expensify-expense-tracker/id471713959',
    },
    COMPANY_WEBSITE_DEFAULT_SCHEME: 'http',
    DATE: {
        FNS_FORMAT_STRING: 'yyyy-MM-dd',
        FNS_DATE_TIME_FORMAT_STRING: 'yyyy-MM-dd HH:mm:ss',
        // `p` is date-fns' localized time: it resolves each locale's own clock convention rather than fixing the
        // US 12-hour one. Ten of the eleven shipped locales use a 24-hour clock, so `h:mm a` was wrong for them
        // and the translated AM/PM marker only made a wrong convention read as deliberate. Greek keeps its
        // 12-hour clock and its own `μ.μ.` marker. `p` is a date-fns extension, and still needs `{locale}`.
        LOCAL_TIME_FORMAT: 'p',
        LOCAL_DATE_TIME_FORMAT: 'PPp',
        YEAR_MONTH_FORMAT: 'yyyyMM',
        // `LLLL` is the standalone month, not `MMMM`. Greek and Polish inflect the month name when it accompanies
        // a day, so `stycznia` means "of January". A month shown on its own, like a picker list or a statement
        // heading, needs the nominative `styczeń` instead. Both uses of this constant are a month standing alone.
        MONTH_FORMAT: 'LLLL',
        WEEKDAY_TIME_FORMAT: 'eeee',
        // `PP` is date-fns' medium localized date. It matches `MMM d, yyyy` in en-US, so English output is unchanged,
        // while other languages stop being forced into the US component order.
        MONTH_DAY_YEAR_ABBR_FORMAT: 'PP',
        FNS_TIMEZONE_FORMAT_STRING: "yyyy-MM-dd'T'HH:mm:ssXXX",
        FNS_DB_FORMAT_STRING: 'yyyy-MM-dd HH:mm:ss.SSS',
        ORDINAL_DAY_OF_MONTH: 'do',
        // `PPP` is date-fns' long localized date. In en-US it already carries the ordinal day this constant is named
        // for, so English output is unchanged, while other languages stop being forced into the US component order.
        MONTH_DAY_YEAR_ORDINAL_FORMAT: 'PPP',
        SECONDS_PER_MINUTE: 60,
        SECONDS_PER_HOUR: 60 * 60,
        SECONDS_PER_DAY: 24 * 60 * 60,
        MONTH_DAYS,
    },
    SMS: {
        DOMAIN: '@expensify.sms',
        RECEIPTS_PHONE_NUMBER: '47777',
    },
    DOCUSIGN_POWERFORM_LINK: {
        US: 'https://powerforms.docusign.net/ddc56dcb-9cc7-4b36-997c-fea9327f570e?env=na1&acct=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde&accountId=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde',
        CA: 'https://powerforms.docusign.net/efc57fcc-0d5d-43c3-a175-1687ad456242?env=na1&acct=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde&accountId=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde',
        AU: 'https://powerforms.docusign.net/2ff347bb-172a-4138-b1cd-4001a7c319b5?env=na1&acct=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde&accountId=cf4cc39a-1c3e-4c19-bbf9-71844e1bcbde',
    },
    // This allows us to know if we are on an older version of the app that does not support
    // a new marketing window. Do not remove keys from this list, only add new ones
    MARKETING_WINDOW_UPDATE_KEYS: {
        PRODUCT_UPDATE_JULY_2026: 'productUpdateJuly2026',
        PRODUCT_UPDATE_AUGUST_2026: 'productUpdateAugust2026',
        PRODUCT_UPDATE_SEPTEMBER_2026: 'productUpdateSeptember2026',
        PRODUCT_UPDATE_OCTOBER_2026: 'productUpdateOctober2026',
        PRODUCT_UPDATE_DECEMBER_2026_INSIGHTS: 'productUpdateDecember2026Insights',
    },
    BANK_ACCOUNT: {
        PLAID_WRONG_ACCOUNT_ERROR_FIELD: 'plaidWrongAccount',
        BENEFICIAL_OWNER_INFO_STEP: {
            BENEFICIAL_OWNER_DATA: {
                BENEFICIAL_OWNER_KEYS: 'beneficialOwnerKeys',
                PREFIX: 'beneficialOwner',
                FIRST_NAME: 'firstName',
                LAST_NAME: 'lastName',
                DOB: 'dob',
                SSN_LAST_4: 'ssnLast4',
                STREET: 'street',
                CITY: 'city',
                STATE: 'state',
                ZIP_CODE: 'zipCode',
            },
        },
        PLAID: {
            EVENTS_NAME: {
                OPEN: 'OPEN',
                EXIT: 'EXIT',
            },
        },
        FIELDS_TYPE: {
            LOCAL: 'local',
            INTERNATIONAL: 'international',
        },
        STEP: {
            // In the order they appear in the VBA flow
            COUNTRY: 'CountryStep',
            BANK_ACCOUNT: 'BankAccountStep',
            REQUESTOR: 'RequestorStep',
            COMPANY: 'CompanyStep',
            BENEFICIAL_OWNERS: 'BeneficialOwnersStep',
            ACH_CONTRACT: 'ACHContractStep',
            VALIDATION: 'ValidationStep',
            ENABLE: 'EnableStep',
            KYB_DOCS: 'UploadKYBDocs',
        },
        PAGE_NAMES: {
            COUNTRY: 'currency-and-country',
            BANK_ACCOUNT: 'bank-info',
            REQUESTOR: 'personal-info',
            VERIFY_IDENTITY: 'verify-identity',
            COMPANY: 'company',
            BENEFICIAL_OWNERS: 'business-owner',
            ACH_CONTRACT: 'ach-contract',
            VALIDATION: 'validation',
            ENABLE: 'enable',
            KYB_DOCS: 'upload-kyb-documents',
        },
        STEP_NAMES: ['1', '2', '3', '4', '5', '6'],
        BANK_INFO_STEP: {
            SUB_PAGE_NAMES: {
                MANUAL: 'manual',
                PLAID: 'plaid',
            },
        },
        PERSONAL_INFO_STEP: {
            SUB_PAGE_NAMES: {
                FULL_NAME: 'full-name',
                DATE_OF_BIRTH: 'date-of-birth',
                SSN: 'ssn',
                ADDRESS: 'address',
                CONFIRMATION: 'confirmation',
            },
        },
        BUSINESS_INFO_STEP: {
            SUB_PAGE_NAMES: {
                NAME: 'name',
                TAX_ID: 'tax-id',
                WEBSITE: 'website',
                PHONE: 'phone',
                ADDRESS: 'address',
                TYPE: 'type',
                INCORPORATION_DATE: 'start-date',
                INCORPORATION_STATE: 'incorporation-state',
                INCORPORATION_CODE: 'code',
                CONFIRMATION: 'confirmation',
            },
        },
        BENEFICIAL_OWNERS_STEP: {
            SUB_PAGE_NAMES: {
                IS_USER_UBO: 'is-user-ubo',
                IS_ANYONE_ELSE_UBO: 'is-anyone-else-ubo',
                ARE_THERE_MORE_UBOS: 'are-there-more-ubos',
                UBOS_LIST: 'ubos-list',
                LEGAL_NAME: 'legal-name',
                DATE_OF_BIRTH: 'date-of-birth',
                SSN_LAST_4: 'ssn',
                ADDRESS: 'address',
                CONFIRMATION: 'confirmation',
            },
        },
        COMPLETE_VERIFICATION_STEP: {
            SUB_PAGE_NAMES: {
                CONFIRM_AGREEMENTS: 'confirm-agreements',
            },
        },
        SUBSTEP: {
            MANUAL: 'manual',
            PLAID: 'plaid',
        },
        STEPS_HEADER_HEIGHT: 40,
        SETUP_TYPE: {
            MANUAL: 'manual',
            PLAID: 'plaid',
            NONE: '',
        },
        CONNECT_EXISTING_SOURCE: {
            CHANGE_BANK_ACCOUNT: 'changeBankAccount',
        },
        REGEX: {
            US_ACCOUNT_NUMBER: /^[0-9]{4,17}$/,

            // The back-end is always returning account number with 4 last digits and mask the rest with X
            MASKED_US_ACCOUNT_NUMBER: /^[X]{0,13}[0-9]{4}$/,
            SWIFT_BIC: /^[A-Za-z0-9]{8,11}$/,
            AU_BSB_NUMBER: /^[0-9]{3}-?[0-9]{3}$/,
            AU_ACCOUNT_NUMBER: /^[0-9]{5,9}$/,
            AU_BANK_USER_IDENTIFICATION_NUMBER: /^[0-9]{1,6}$/,
        },
        STATE: {
            VERIFYING: 'VERIFYING',
            VALIDATING: 'VALIDATING',
            SETUP: 'SETUP',
            PENDING: 'PENDING',
            OPEN: 'OPEN',
            DELETED: 'DELETED',
            LOCKED: 'LOCKED',
            VALIDATION_FAILED: 'VALIDATION_FAILED',
        },
        MAX_LENGTH: {
            FULL_SSN: 9,
            SSN: 4,
            ZIP_CODE: 10,
        },
        TYPE: {
            BUSINESS: 'BUSINESS',
            PERSONAL: 'PERSONAL',
        },
        KYB_STATUS: {
            PASS: 'pass',
        },
        KYB_REQUESTOR_IDENTITY_ERROR: {
            ADDRESS: [
                'resultcode.address.does.not.match',
                'resultcode.street.name.does.not.match',
                'resultcode.street.number.does.not.match',
                'resultcode.zip.does.not.match',
                'resultcode.state.does.not.match',
                'resultcode.alternate.address.alert',
                'resultcode.input.address.is.po.box',
                'resultcode.located.address.is.po.box',
                'resultcode.warm.address.alert',
            ],
            DOB: [
                'resultcode.coppa.alert',
                'resultcode.age.below.minimum',
                'resultcode.dob.does.not.match',
                'resultcode.yob.does.not.match',
                'resultcode.yob.within.one.year',
                'resultcode.mob.does.not.match',
                'resultcode.no.mob.available',
                'resultcode.no.dob.available',
                'resultcode.ssn.issued.prior.to.dob',
            ],
        },
        NOC_CODE: {
            INSUFFICIENT_FUNDS: ['R01', 'R09'] as string[],
            DEBIT_BLOCKED: ['R05', 'R06', 'R07', 'R08', 'R10', 'R11', 'R16', 'R23', 'R29'] as string[],
        },
    },
    CORPAY_DOCUMENT: {
        ALLOWED_FILE_TYPES: ['pdf', 'jpg', 'jpeg', 'png'],
        FILE_LIMIT: 1,
        MAX_FILE_SIZE: 2097152,
    },
    DYNAMIC_FORM_DOCUMENT: {
        ALLOWED_FILE_TYPES: ['pdf', 'jpg', 'jpeg', 'png'],
        FILE_LIMIT: 1,
    },
    DYNAMIC_FORM: {
        /** A select with more options than this opens a searchable list, so it sits on its own page */
        LARGE_SELECT_MIN_OPTIONS: 10,

        /** Most questions sharing a page when pages are built from a flat list of fields */
        MAX_FIELDS_PER_PAGE: 4,

        /** Pages from which the flow shows a step indicator on its own */
        STEP_INDICATOR_MIN_PAGES: 3,

        /** Route segment of the confirmation page, which no page may take */
        CONFIRMATION_PAGE_KEY: 'confirm',

        /** Links a schema may show: https only, on expensify.com or one of its subdomains, since a link opens outside the form */
        ALLOWED_LINK_URL: /^https:\/\/([a-z0-9-]+\.)*expensify\.com(\/|$)/i,
    },
    GLOBAL_REIMBURSEMENT_PROVIDER: {
        WISE: 'WISE',
        CORPAY: 'CORPAY',
    },
    WISE: {
        /** Wise's legal pages, linked from the terms page of the onboarding */
        TERMS_URL: 'https://wise.com/en/legal/terms-and-conditions',
        ELECTRONIC_COMMUNICATIONS_POLICY_URL: 'https://wise.com/electronic-communications-policy',
        PRIVACY_URL: 'https://wise.com/gb/legal/global-privacy-policy-en',

        /** Brazil's Central Bank requires payments to or from this currency to show the VET, the exchange rate after all fees and taxes */
        VET_CURRENCY: 'BRL',

        /** The query param Wise adds to the redirect URL when its hosted KYC form ends, saying how it ended */
        KYC_REVIEW_REDIRECT_STATUS_PARAM: 'status',

        /** The value of that param when the user finished the form */
        KYC_REVIEW_REDIRECT_STATUS_SUCCESS: 'success',

        /** The value of that param when the form failed on Wise's side, so the user needs a new session of the form */
        KYC_REVIEW_REDIRECT_STATUS_ERROR: 'error',

        /**
         * The query param Wise adds to the redirect URL when the admin authorizes direct debit on its hosted page, holding the ID of the payment instrument it created.
         * Routes can't import this constant, so the status route's query params and its param list spell it out too.
         */
        PAYMENT_INSTRUMENT_REDIRECT_ID_PARAM: 'paymentInstrumentId',

        /**
         * The query param the server adds to the KYC form's redirect URL when the bank account still needs a direct-debit authorization, so the status page opens Wise's
         * direct-debit page next. Routes can't import this constant, so the status route's query params and its param list spell it out too.
         */
        KYC_REVIEW_REDIRECT_DIRECT_DEBIT_PARAM: 'continueToDirectDebit',

        /** How long, in ms, the screen that takes the admin from the KYC form to the direct-debit page stays up at least, so it doesn't flash before Wise's page */
        DIRECT_DEBIT_REDIRECT_MIN_DURATION: 2000,

        /** The bank account's field for the authorization being recorded, which marks it pending until the server answers and holds its error when the authorization fails */
        PAYMENT_INSTRUMENT_FIELD: 'wisePaymentInstrument',

        /** Countries missing from Wise's supported list, so the bank account picker leaves them out */
        EXCLUDED_BANK_ACCOUNT_COUNTRIES: [
            'AC',
            'AF',
            'AQ',
            'BI',
            'BL',
            'BY',
            'CD',
            'CF',
            'CG',
            'CU',
            'EH',
            'ER',
            'GS',
            'IO',
            'IQ',
            'IR',
            'KM',
            'KP',
            'LY',
            'MF',
            'MM',
            'PN',
            'PS',
            'RU',
            'SD',
            'SO',
            'SS',
            'SY',
            'TA',
            'TD',
            'TF',
            'TK',
            'TM',
            'VE',
            'YE',
            'ZW',
        ] as string[],

        /** Why Wise refused to price a payment, sent by GetWiseQuote in `wiseQuoteError.code` */
        QUOTE_ERROR_CODE: {
            MAX_AMOUNT: 'maxAmount',
            MIN_AMOUNT: 'minAmount',
            UNAVAILABLE: 'unavailable',
            RECIPIENT_MAX_AMOUNT: 'recipientMaxAmount',
            REPORT_LIMIT: 'reportLimit',
        },

        /** Server-derived state of the Wise onboarding */
        ONBOARDING_STATUS: {
            IN_REVIEW: 'IN_REVIEW',
            ACTION_REQUIRED: 'ACTION_REQUIRED',
            APPROVED: 'APPROVED',
            NOT_APPROVED: 'NOT_APPROVED',
            /** Wise's review passed or is processing without needing the admin's answers, and Wise waits for the admin to authorize it to debit the bank account on its hosted page */
            DIRECT_DEBIT_REQUIRED: 'DIRECT_DEBIT_REQUIRED',
        },
        /** How long the terms page waits after Submit for Wise to decide whether it needs more info */
        ONBOARDING_STATUS_WAIT_AFTER_SUBMIT_MS: 8000,
        /** The steps UpdateWiseOnboardingAdditionalData accepts: our intake pages, and the EDD pages keyed by Wise's KYC requirement key. The server answers any other step with 400 Invalid step. */
        ONBOARDING_STEP: {
            BUSINESS: 'business',
            REPRESENTATIVE: 'representative',
            BUSINESS_SOURCE_OF_WEALTH_INFO: 'BUSINESS_SOURCE_OF_WEALTH_INFO',
            BUSINESS_SOURCE_OF_WEALTH_PROOF: 'BUSINESS_SOURCE_OF_WEALTH_PROOF',
        },
        /** Wise's state for one KYC requirement */
        KYC_REQUIREMENT_STATE: {
            NOT_PROVIDED: 'NOT_PROVIDED',
            IN_REVIEW: 'IN_REVIEW',
            VERIFIED: 'VERIFIED',
        },
        /** Who asked for the requirement: us before Submit, Wise after */
        KYC_REQUIREMENT_REQUESTED_BY: {
            EXPENSIFY: 'EXPENSIFY',
            WISE: 'WISE',
        },
        /** Wise's KYC requirement types we collect */
        KYC_REQUIREMENT: {
            ID_DOCUMENT: 'ID_DOCUMENT',
            BUSINESS_SOURCE_OF_WEALTH_INFO: 'BUSINESS_SOURCE_OF_WEALTH_INFO',
            BUSINESS_SOURCE_OF_WEALTH_PROOF: 'BUSINESS_SOURCE_OF_WEALTH_PROOF',
        },
        /** The source of funds page's answer key, which is Wise's field */
        SOURCE_OF_WEALTH_INFO_KEY: 'businessSourceOfWealthInfo',
        /** The key Wise takes the picked sources under, one `{businessSourceOfWealthInfo, isSourceOfFund}` entry per source */
        SOURCE_OF_WEALTH_LIST_KEY: 'sourceOfWealthList',
        /** The daily operations page's answer key: the picked sources that fund the business's daily operations, saved as each entry's `isSourceOfFund` */
        SOURCE_OF_FUNDS_KEY: 'sourceOfFunds',
        /** Drafted as true while a newly picked source waits for the daily operations page, since the new source can fund daily operations too */
        SOURCE_OF_FUNDS_REVIEW_KEY: 'shouldReviewSourceOfFunds',
        /** The server takes up to this many files in one save and drops the rest without an error */
        MAX_NEW_FILES_PER_SAVE: 20,
        /** Wise's businessSourceOfWealthInfo values, in Wise's order */
        SOURCE_OF_WEALTH: {
            REVENUE: 'REVENUE',
            PERSONAL_FUNDING: 'PERSONAL_FUNDING',
            BUSINESS_LOAN: 'BUSINESS_LOAN',
            FUNDING_AND_SHAREHOLDER_INVESTMENTS: 'FUNDING_AND_SHAREHOLDER_INVESTMENTS',
            INVESTMENT_INCOME: 'INVESTMENT_INCOME',
            DONATIONS: 'DONATIONS',
            GRANTS: 'GRANTS',
            LEGAL: 'LEGAL',
        },
        /** Wise's documentType values for a BUSINESS_SOURCE_OF_WEALTH_PROOF document */
        SOURCE_OF_WEALTH_DOCUMENT_TYPE: {
            TAX_DOCUMENTS: 'TAX_DOCUMENTS',
            AUDITED_FINANCIAL_STATEMENTS: 'AUDITED_FINANCIAL_STATEMENTS',
            BANK_STATEMENT: 'BANK_STATEMENT',
            E_COMMERCE_STATEMENTS: 'E_COMMERCE_STATEMENTS',
            INVOICES: 'INVOICES',
            CONTRACTS: 'CONTRACTS',
            PERSONAL_TAX_DECLARATION: 'PERSONAL_TAX_DECLARATION',
            SAVINGS_STATEMENT: 'SAVINGS_STATEMENT',
            PAYSLIP: 'PAYSLIP',
            PERSONAL_LOAN_AGREEMENT: 'PERSONAL_LOAN_AGREEMENT',
            PERSONAL_INVESTMENT: 'PERSONAL_INVESTMENT',
            ASSET_SALE_AGREEMENT: 'ASSET_SALE_AGREEMENT',
            LOAN_AGREEMENT: 'LOAN_AGREEMENT',
            EQUITY_AGREEMENT: 'EQUITY_AGREEMENT',
            SUBSCRIPTION_AGREEMENT: 'SUBSCRIPTION_AGREEMENT',
            SHARE_SALE_CERTIFICATE: 'SHARE_SALE_CERTIFICATE',
            DONATION_RECEIPTS: 'DONATION_RECEIPTS',
            WRITTEN_CONFIRMATION: 'WRITTEN_CONFIRMATION',
            GRANT_APPROVAL_LETTER: 'GRANT_APPROVAL_LETTER',
        },
        /** Wise's companyRole values */
        COMPANY_ROLE: {
            OWNER: 'OWNER',
            DIRECTOR: 'DIRECTOR',
            OTHER: 'OTHER',
        },
        /** Wise's industryCategories values, keys only */
        INDUSTRY_CATEGORIES: [
            'GROWING_OF_CROPS_AGRICULTURE',
            'GROWING_OF_TOBACCO_SPICES_MEDICINAL_PLANTS',
            'LIVESTOCK_FARMING_ANIMAL_PRODUCTION',
            'FORESTRY_LOGGING',
            'COMMERCIAL_FISHING_AQUACULTURE_SERVICES',
            'EXTRACTION_OF_FOSSIL_FUELS',
            'EXTRACTION_OF_METALS_GOLD_SILVER',
            'QUARRYING_OF_CONSTRUCTION_INDUSTRIAL_MINERALS',
            'EXTRACTION_OF_PRECIOUS_STONES_SPECIALISED_MINERALS',
            'MANUFACTURE_OF_FOOD_PRODUCTS_PREPARED_MEALS',
            'MANUFACTURE_OF_ALCOHOLIC_BEVERAGES_MALT',
            'MANUFACTURE_OF_SOFT_DRINKS_BOTTLED_WATERS',
            'MANUFACTURE_OF_TOBACCO_PRODUCTS',
            'MANUFACTURE_OF_TEXTILES_APPAREL_FOOTWEAR',
            'MANUFACTURE_OF_FUR_LEATHER_GOODS',
            'MANUFACTURE_OF_WOOD_WOOD_BASED_PRODUCTS',
            'MANUFACTURE_OF_PAPER_PAPER_PRODUCTS',
            'PRINTING_MEDIA_REPRODUCTION_SERVICES',
            'MANUFACTURE_OF_CHEMICALS_PETROLEUM_REFINED_PRODUCTS',
            'MANUFACTURE_OF_COATINGS_INKS_PIGMENTS',
            'MANUFACTURE_OF_PLASTIC_RUBBER_PRODUCTS',
            'HOUSEHOLD_BEAUTY_AGRICULTURAL_CHEMICALS',
            'MANUFACTURE_OF_PHARMACEUTICALS_MEDICINES',
            'MANUFACTURE_PROCESSING_OF_GLASS_PRODUCTS',
            'MANUFACTURE_OF_CERAMICS_CLAY_PRODUCTS',
            'MANUFACTURE_OF_CEMENT_CONCRETE_STONE_PRODUCTS',
            'MANUFACTURE_OF_BASIC_IRON_STEEL_NON_FERROUS_METALS',
            'PRODUCTION_OF_PRECIOUS_METALS',
            'PROCESSING_OF_NUCLEAR_FUEL',
            'CASTING_OF_METALS_FOUNDRY_SERVICES',
            'MANUFACTURE_OF_STRUCTURAL_METAL_PRODUCTS',
            'MANUFACTURE_OF_METAL_TANKS_BOILERS_STEAM_GENERATORS',
            'MANUFACTURE_OF_WEAPONS_AMMUNITION_MILITARY_VEHICLES',
            'METAL_TREATMENT_PRECISION_MACHINING',
            'MANUFACTURE_OF_TOOLS_HARDWARE_METAL_PACKAGING',
            'MANUFACTURE_OF_COMPUTERS_ELECTRONICS_MEDICAL_OPTICAL_INSTRUMENTS',
            'MANUFACTURE_OF_JEWELLERY_WATCHES',
            'MANUFACTURE_OF_ELECTRICAL_EQUIPMENT_DOMESTIC_APPLIANCES',
            'GENERAL_PURPOSE_MACHINERY_MECHANICAL_POWER',
            'SPECIAL_PURPOSE_INDUSTRIAL_PROCESS_MACHINERY',
            'MANUFACTURE_OF_MOTOR_VEHICLES_TRAILERS_LIGHT_TRANSPORT',
            'MANUFACTURE_OF_MARINE_RAIL_AEROSPACE_EQUIPMENT',
            'MANUFACTURE_OF_FURNITURE_MATTRESSES_CLEANING_TOOLS',
            'MANUFACTURE_OF_MUSICAL_SPORTS_LEISURE_MISCELLANEOUS_GOODS',
            'MANUFACTURE_OF_MEDICAL_DENTAL_INSTRUMENTS_AND_SUPPLIES',
            'REPAIR_INSTALLATION_OF_INDUSTRIAL_EQUIPMENT',
            'ELECTRIC_POWER_GENERATION_TRANSMISSION_SUPPLY',
            'MANUFACTURE_DISTRIBUTION_TRADE_OF_GAS',
            'STEAM_AIR_CONDITIONING_SUPPLY',
            'WATER_SUPPLY_SEWERAGE_WASTE_MANAGEMENT',
            'DEVELOPMENT_CONSTRUCTION_OF_BUILDINGS',
            'CIVIL_ENGINEERING_INFRASTRUCTURE_CONSTRUCTION',
            'ELECTRICAL_PLUMBING_SPECIALISED_BUILDING_INSTALLATION',
            'BUILDING_COMPLETION_FINISHING_TRADES',
            'ROOFING_SCAFFOLDING_ROOFING_OTHER_SPECIALISED_CONSTRUCTION_ACTIVITIES',
            'AUTOMOTIVE_SALES_PARTS_SERVICES',
            'WHOLESALE_OF_PHARMACEUTICALS_MEDICAL_SUPPLIES',
            'WHOLESALE_OF_WATCHES_AND_JEWELLERY',
            'WHOLESALE_OF_INDUSTRIAL_FUELS_CHEMICALS',
            'WHOLESALE_OF_METALS_METAL_ORES',
            'COMMISSION_AGENTS_GENERAL_TRADE_INTERMEDIARIES',
            'WHOLESALE_OF_FRESH_PERISHABLE_FOODS',
            'WHOLESALE_OF_CROPS_SEEDS_FLOWERS',
            'WHOLESALE_OF_LIVESTOCK_ANIMAL_BY_PRODUCTS',
            'WHOLESALE_OF_TEXTILES_CLOTHING',
            'WHOLESALE_OF_JUICES_TEA_COFFEE_SPICES',
            'WHOLESALE_OF_ALCOHOL',
            'GENERAL_FOOD_BEVERAGE_TOBACCO_WHOLESALE',
            'WHOLESALE_OF_ELECTRONICS_HOUSEHOLD_GOODS',
            'WHOLESALE_OF_HEAVY_INDUSTRIAL_AGRICULTURAL_MACHINERY',
            'WHOLESALE_OF_BUILDING_PLUMBING_TRADE_SUPPLIES',
            'GENERALIST_MISCELLANEOUS_INDUSTRIAL_WHOLESALE',
            'GROCERY_SUPERMARKETS_SPECIALIST_FOOD_RETAIL',
            'ALCOHOL_TOBACCO_RETAIL',
            'RETAIL_SALE_OF_WATCHES_AND_JEWELLERY',
            'RETAIL_OF_ART_ANTIQUES_SPECIALISED_GOODS',
            'PHARMACIES_HEALTH_BEAUTY_RETAIL',
            'AUTOMOTIVE_FUEL_RETAIL',
            'RETAIL_OF_ELECTRONICS_DIGITAL_EQUIPMENT',
            'RETAIL_OF_HOME_GARDEN_DIY',
            'BOOKS_SPORTS_RECREATIONAL_GOODS_RETAIL',
            'RETAIL_OF_CLOTHING_FOOTWEAR',
            'E_COMMERCE_DIRECT_TO_CONSUMER_RETAIL',
            'PUBLIC_MASS_TRANSIT_SCHEDULED',
            'PRIVATE_AVIATION_CHARTER_SERVICES',
            'TAXIS_PRIVATE_HIRE_VEHICLES',
            'FREIGHT_TRANSPORT_LOGISTICS_LAND_WATER_AIR_PIPELINE',
            'SPACE_TRANSPORT_SATELLITE_LAUNCH_SERVICES',
            'WAREHOUSING_CARGO_HANDLING_TRANSPORT_SUPPORT',
            'POSTAL_COURIER_SERVICES',
            'HOTELS_SHORT_STAY_ACCOMMODATION',
            'RESTAURANTS_CATERING_BEVERAGE_SERVICES',
            'MEDIA_CONTENT_PUBLISHING',
            'SOFTWARE_DEVELOPMENT_PUBLISHING',
            'FILM_RADIO_TV_MUSIC_PRODUCTION',
            'TELECOMMUNICATIONS_NETWORKS_SERVICES',
            'IT_CONSULTANCY_TECHNICAL_SUPPORT_SERVICES',
            'DATA_HOSTING_WEB_PORTALS',
            'NEWS_AGENCIES_SPECIALISED_INFORMATION_SERVICES',
            'BANKING_CREDIT_FINANCIAL_INTERMEDIATION',
            'HOLDING_COMPANIES',
            'INVESTMENT_FUNDS_BROKERAGE_ASSET_MANAGEMENT',
            'INSURANCE_REINSURANCE',
            'PENSION_FUNDING_RETIREMENT_SERVICES',
            'REAL_ESTATE_OWNERSHIP_LETTING',
            'REAL_ESTATE_AGENCIES',
            'PROPERTY_FACILITIES_MANAGEMENT_SERVICES',
            'LEGAL_ACCOUNTING_MANAGEMENT_CONSULTANCY',
            'ARCHITECTURE_ENGINEERING_TECHNICAL_CONSULTING',
            'BUSINESS_STRATEGY_MANAGEMENT',
            'MARKET_RESEARCH_PR_MEDIA_REPRESENTATION',
            'ADVERTISING_DESIGN_PHOTOGRAPHY',
            'SCIENTIFIC_RESEARCH_EXPERIMENTAL_DEVELOPMENT',
            'TRANSLATION_INTERPRETATION_SERVICES',
            'VETERINARY_SERVICES',
            'VEHICLE_TRANSPORT_EQUIPMENT_LEASING',
            'LEASING_OF_INTELLECTUAL_PROPERTY_IP',
            'INDUSTRIAL_CONSTRUCTION_OFFICE_EQUIPMENT_LEASING',
            'CONSUMER_LEISURE_HOUSEHOLD_GOODS_RENTAL',
            'EMPLOYMENT_RECRUITMENT_HR_PROVISION',
            'SECURITY_INVESTIGATION_SURVEILLANCE_SERVICES',
            'BUSINESS_PROCESS_ADMINISTRATIVE_SUPPORT',
            'CALL_CENTRES_DEBT_RECOVERY_SERVICES',
            'CONFERENCES_EXHIBITIONS_TRADE_SHOWS',
            'TRAVEL_AGENCIES_TOUR_OPERATORS_TOURIST_SERVICES',
            'FACILITIES_MANAGEMENT_CLEANING',
            'PUBLIC_ADMINISTRATION_REGULATION_DEFENCE',
            'JUSTICE_PUBLIC_SAFETY_SOCIAL_SECURITY',
            'SCHOOLS_COLLEGES_HIGHER_EDUCATION',
            'SPECIALISED_TRAINING_EDUCATIONAL_SUPPORT',
            'CLINICAL_HEALTHCARE_HOSPITALS_MEDICAL_PRACTICES',
            'RESIDENTIAL_CARE_NURSING_FACILITIES',
            'SOCIAL_WORK_CHILDCARE_COMMUNITY_SERVICES',
            'GAMBLING_AND_BETTING_ACTIVITIES',
            'ARTISTIC_CREATION_VENUES',
            'PERFORMING_ARTS',
            'HERITAGE_MUSEUMS_NATURE_PRESERVATION',
            'THEME_PARKS_LEISURE_ATTRACTIONS',
            'PROFESSIONAL_SPORTS_TEAMS_ATHLETES',
            'SPORTS_FACILITIES_FITNESS_CENTRES',
            'BUSINESS_PROFESSIONAL_LABOUR_ASSOCIATIONS',
            'RELIGIOUS_ORGANISATIONS_SPIRITUAL_ACTIVITIES',
            'POLITICAL_ORGANISATIONS_ADVOCACY',
            'REPAIR_OF_COMPUTERS_ELECTRONICS_PERSONAL_GOODS',
            'FUNERAL_CARE_RELATED_ACTIVITIES',
            'WELLBEING_PERSONAL_SERVICES',
            'HAIRDRESSING_BEAUTY_TREATMENT',
            'LAUNDRY_DRY_CLEANING_SERVICES',
            'REPAIR_OF_WATCHES_CLOCKS_JEWELLERY',
            'DOMESTIC_EMPLOYERS_HOUSEHOLD_STAFF',
            'RESIDENTS_PROPERTY_MANAGEMENT',
            'DIPLOMATIC_BODIES',
        ],

        /**
         * Maps Wise's payout `failure_reason_code` values to the translation key of the reason we show on a failed deposit.
         * Codes not listed here, including `REASON_NOT_SPECIFIED` and ones Wise adds later, show the generic reason.
         * https://docs.wise.com/guides/product/send-money/tracking/payout-failures#failure-reason-codes
         */
        PAYOUT_FAILURE_REASON: {
            WRONG_ACCOUNT_NUMBER: 'wrongAccountNumber',
            WRONG_ACCOUNT_DETAILS: 'wrongAccountDetails',
            WRONG_BANK_CODE: 'wrongBankCode',
            WRONG_BRANCH_CODE: 'wrongBranchCode',
            WRONG_ACCOUNT_TYPE: 'wrongAccountType',
            WRONG_CARD_NUMBER: 'wrongCardNumber',
            WRONG_CARD_TYPE: 'wrongCardType',
            WRONG_NAME: 'wrongName',
            WRONG_PHONE_NUMBER: 'wrongPhoneNumber',
            WRONG_ID_NUMBER: 'wrongIdNumber',
            WRONG_RUT_NUMBER: 'wrongRutNumber',
            TAX_ID_NOT_MATCHING: 'taxIdNotMatching',
            WRONG_CURRENCY: 'wrongCurrency',
            ACCOUNT_DOES_NOT_EXIST: 'accountDoesNotExist',
            EXTERNAL_IDENTIFIER_DETAILS_HAVE_CHANGED: 'externalIdentifierDetailsHaveChanged',
            ACCOUNT_CLOSED: 'accountClosed',
            ACCOUNT_FROZEN: 'accountFrozen',
            ACCOUNT_BLOCKED: 'accountBlocked',
            ACCOUNT_LIMIT_REACHED: 'accountLimitReached',
            TAX_ID_SUSPENDED: 'taxIdSuspended',
            CANNOT_ACCEPT_FROM_3RD_PARTY: 'cannotAcceptFrom3rdParty',
            CREDITING_ACCOUNT_FORBIDDEN: 'creditingAccountForbidden',
            BUSINESS_PAYMENTS_FORBIDDEN: 'businessPaymentsForbidden',
            RETURN_REQUESTED_BY_RECIPIENT: 'returnRequestedByRecipient',
            FUNDS_NOT_EXPECTED_RETURNED: 'fundsNotExpectedReturned',
            DUPLICATE_ENTRY: 'duplicateEntry',
            MANDATE_NOT_FILLED_IN: 'mandateNotFilledIn',
            REQUEST_FOR_INFORMATION_EXPIRED: 'requestForInformationExpired',
            WRONG_REFERENCE: 'wrongReference',
            WRONG_PAYMENT_PURPOSE: 'wrongPaymentPurpose',
            SENDER_REQUESTED_TO_CANCEL: 'senderRequestedToCancel',
            TECHNICAL_ISSUE: 'technicalIssue',
            TECHNICAL_ISSUE_RETRYABLE: 'technicalIssueRetryable',
        },
    },
    ABA_WITHDRAWAL_ACCOUNT: {
        SUB_PAGE_NAMES: {
            SUCCESS: 'success',
        },
    },
    NON_USD_BANK_ACCOUNT: {
        PURPOSE_OF_TRANSACTION_ID: 'Intercompany_Payment',
        CURRENT_USER_KEY: 'currentUser',
        CORPAY_UNDEFINED_OPTION_VALUE: 'Undefined',
        STEP: {
            COUNTRY: 'CountryStep',
            BANK_INFO: 'BankInfoStep',
            BUSINESS_INFO: 'BusinessInfoStep',
            BENEFICIAL_OWNER_INFO: 'BeneficialOwnerInfoStep',
            SIGNER_INFO: 'SignerInfoStep',
            AGREEMENTS: 'AgreementsStep',
            DOCUSIGN: 'DocusignStep',
            FINISH: 'FinishStep',
        },
        PAGE_NAME: {
            CURRENCY_AND_COUNTRY: 'currency-and-country',
            REIMBURSEMENT_INTENT: 'reimbursement-intent',
            BANK_INFO: 'bank-info',
            BUSINESS_INFO: 'business-info',
            BENEFICIAL_OWNER_INFO: 'beneficial-owner-info',
            SIGNER_INFO: 'signer-info',
            AGREEMENTS: 'agreements',
            DOCUSIGN: 'docusign',
            FINISH: 'finish',
        },
        BANK_INFO_STEP_ACH_DATA_INPUT_IDS: {
            ACCOUNT_HOLDER_NAME: 'addressName',
            ACCOUNT_HOLDER_REGION: 'addressState',
            ACCOUNT_HOLDER_CITY: 'addressCity',
            ACCOUNT_HOLDER_ADDRESS: 'addressStreet',
            ACCOUNT_HOLDER_POSTAL_CODE: 'addressZipCode',
            ROUTING_CODE: 'routingNumber',
        },
        BANK_INFO_STEP: {
            SUB_PAGE_NAMES: {
                BANK_ACCOUNT_DETAILS: 'bank-account-details',
                ACCOUNT_HOLDER_DETAILS: 'account-holder-details',
                CONFIRMATION: 'confirmation',
            },
        },
        BUSINESS_INFO_STEP: {
            SUB_PAGE_NAMES: {
                NAME: 'name',
                WEBSITE: 'website',
                ADDRESS: 'address',
                CONTACT_INFORMATION: 'contact-information',
                REGISTRATION_NUMBER: 'registration-number',
                TAX_ID_EIN_NUMBER: 'tax-id-ein-number',
                INCORPORATION_LOCATION: 'incorporation-location',
                BUSINESS_TYPE: 'business-type',
                PAYMENT_VOLUME: 'payment-volume',
                AVERAGE_REIMBURSEMENT: 'average-reimbursement',
                CONFIRMATION: 'confirmation',
            },
            PICKLIST: {
                ANNUAL_VOLUME_RANGE: 'AnnualVolumeRange',
                APPLICANT_TYPE: 'ApplicantType',
                NATURE_OF_BUSINESS: 'NatureOfBusiness',
                PURPOSE_OF_TRANSACTION: 'PurposeOfTransaction',
                TRADE_VOLUME_RANGE: 'TradeVolumeRange',
                BUSINESS_TYPE: 'BusinessType',
            },
        },
        BENEFICIAL_OWNER_INFO_STEP: {
            SUB_PAGE_NAMES: {
                IS_USER_BENEFICIAL_OWNER: 'is-user-beneficial-owner',
                IS_ANYONE_ELSE_BENEFICIAL_OWNER: 'is-anyone-else-beneficial-owner',
                ARE_THERE_MORE_BENEFICIAL_OWNERS: 'are-there-more-beneficial-owners',
                BENEFICIAL_OWNERS_LIST: 'beneficial-owners-list',
                NAME: 'name',
                NATIONALITY: 'nationality',
                OWNERSHIP_PERCENTAGE: 'ownership-percentage',
                DATE_OF_BIRTH: 'date-of-birth',
                ADDRESS: 'address',
                SSN: 'ssn',
                DOCUMENTS: 'documents',
                CONFIRMATION: 'confirmation',
            },
            SUBSTEP: {
                IS_USER_BENEFICIAL_OWNER: 1,
                IS_ANYONE_ELSE_BENEFICIAL_OWNER: 2,
                BENEFICIAL_OWNER_DETAILS_FORM: 3,
                ARE_THERE_MORE_BENEFICIAL_OWNERS: 4,
                BENEFICIAL_OWNERS_LIST: 5,
            },
            BENEFICIAL_OWNER_DATA: {
                BENEFICIAL_OWNER_KEYS: 'beneficialOwnerKeys',
                PREFIX: 'beneficialOwner',
                FIRST_NAME: 'firstName',
                LAST_NAME: 'lastName',
                NATIONALITY: 'nationality',
                OWNERSHIP_PERCENTAGE: 'ownershipPercentage',
                DOB: 'dob',
                SSN: 'ssn',
                STREET: 'street',
                CITY: 'city',
                STATE: 'state',
                ZIP_CODE: 'zipCode',
                COUNTRY: 'country',
                PROOF_OF_OWNERSHIP: 'proofOfBeneficialOwner',
                COPY_OF_ID: 'copyOfIDForBeneficialOwner',
                ADDRESS_PROOF: 'addressProofForBeneficialOwner',
                CODICE_FISCALE: 'codiceFiscaleTaxID',
                FULL_NAME: 'fullName',
                RESIDENTIAL_ADDRESS: 'residentialAddress',
            },
        },
        STEP_NAMES: ['1', '2', '3', '4', '5', '6'],
        DOCUSIGN_REQUIRED_STEP_NAMES: ['1', '2', '3', '4', '5', '6', '7'],
        STEP_HEADER_HEIGHT: 40,
        SIGNER_INFO_STEP: {
            SUB_PAGE_NAMES: {
                IS_DIRECTOR: 'is-director',
                NAME: 'name',
                JOB_TITLE: 'job-title',
                DATE_OF_BIRTH: 'date-of-birth',
                ADDRESS: 'address',
                UPLOAD_DOCUMENTS: 'upload-documents',
                CONFIRMATION: 'confirmation',
                ENTER_EMAIL: 'enter-email',
                HANG_TIGHT: 'hang-tight',
            },
            SUBSTEP: {
                IS_DIRECTOR: 1,
                ENTER_EMAIL: 2,
                SIGNER_DETAILS_FORM: 3,
                DIRECTOR_DETAILS_FORM: 4,
                HANG_TIGHT: 5,
            },
            SIGNER_INFO_DATA: {
                SIGNER_PREFIX: 'signer',
                FULL_NAME: 'signerFullName',
                DATE_OF_BIRTH: 'signerDateOfBirth',
                JOB_TITLE: 'signerJobTitle',
                EMAIL: 'signerEmail',
                ADDRESS: 'signerCompleteResidentialAddress',
                STREET: 'signer_street',
                CITY: 'signer_city',
                STATE: 'signer_state',
                ZIP_CODE: 'signer_zipCode',
                COUNTRY: 'signer_nationality',
                PROOF_OF_DIRECTORS: 'proofOfDirectors',
                COPY_OF_ID: 'signerCopyOfID',
                ADDRESS_PROOF: 'signerAddressProof',
                CODICE_FISCALE: 'signerCodiceFiscaleTaxID',
                DOWNLOADED_PDS_AND_FSG: 'downloadedPDSandFSG',
            },
        },
        BANK_INFO_STEP_ACCOUNT_HOLDER_KEY_PREFIX: 'accountHolder',
        STATE: {
            VERIFYING: 'VERIFYING',
            VALIDATING: 'VALIDATING',
            SETUP: 'SETUP',
            PENDING: 'PENDING',
            OPEN: 'OPEN',
            DELETED: 'DELETED',
            LOCKED: 'LOCKED',
            VALIDATION_FAILED: 'VALIDATION_FAILED',
        },
    },
    ENABLE_GLOBAL_REIMBURSEMENTS: {
        STEP_INDEX_LIST: ['1', '2', '3'],
        PAGE_NAME: {
            BUSINESS_INFO: {
                REGISTRATION_NUMBER: 'registration-number',
                TYPE: 'type',
                PAYMENT_VOLUME: 'payment-volume',
                AVERAGE_REIMBURSEMENT: 'average-reimbursement',
                CONFIRM: 'confirm',
            },
        },
    },
    ENTER_SIGNER_INFO: {
        ALLOWED_FILE_TYPES: ['pdf', 'jpg', 'jpeg', 'png'],
        SUB_PAGE_NAMES: {
            NAME: 'name',
            JOB_TITLE: 'job-title',
            DATE_OF_BIRTH: 'date-of-birth',
            ADDRESS: 'address',
            UPLOAD_DOCUMENTS: 'upload-documents',
            CONFIRMATION: 'confirmation',
        },
    },
    INCORPORATION_TYPES: {
        LLC: 'LLC',
        CORPORATION: 'Corp',
        PARTNERSHIP: 'Partnership',
        COOPERATIVE: 'Cooperative',
        SOLE_PROPRIETORSHIP: 'Sole Proprietorship',
        OTHER: 'Other',
    },
    BETAS: {
        ALL: 'all',
        ASAP_SUBMIT: 'asapSubmit',
        SINGLE_EXPENSE_TABLE_VIEW: 'singleExpenseTableView',
        DEFAULT_ROOMS: 'defaultRooms',
        PREVENT_SPOTNANA_TRAVEL: 'preventSpotnanaTravel',
        TRAVEL_MEMBER_ACCESS: 'travelMemberAccess',
        REPORT_FIELDS_FEATURE: 'reportFieldsFeature',
        NETSUITE_USA_TAX: 'netsuiteUsaTax',
        IS_TRAVEL_VERIFIED: 'isTravelVerified',
        EUR_BILLING: 'eurBilling',
        PAY_INVOICE_VIA_EXPENSIFY: 'payInvoiceViaExpensify',
        PAY_VIA_ABA: 'payViaABA',
        SUGGESTED_FOLLOWUPS: 'suggestedFollowups',
        BULK_EDIT: 'bulkEdit',
        BULK_SUBMIT_APPROVE_PAY: 'bulkSubmitApprovePay',
        VENDOR_MATCHING: 'vendorMatching',
        INDIRECT_TAG_UPLOADS: 'indirectTagUploads',
        BUSINESS_CENTRAL: 'businessCentral',
        EXACT_ONLINE: 'exactOnline2026',
        ODOO: 'odoo2026',
        COUNT: 'count',
        SAGE_ACCOUNTING: 'sageAccounting',
        COMMUTER_EXCLUSIONS: 'commuterExclusions',
        COMMUTER_EXCLUSIONS_ARRANGEMENTS: 'commuterExclusionsArrangements',
        MULTIPLE_APPROVERS: 'multipleApprovers',
        GLOBAL_REIMBURSEMENTS: 'globalReimbursements',
        WISE_REIMBURSEMENTS: 'wiseReimbursements',
        MISMATCHED_REIMBURSEMENT_CURRENCY: 'mismatchedReimbursementCurrency',
        DEFAULT_LETTER_AVATARS: 'defaultLetterAvatars',
        ARCHIVE_POLICIES: 'archivePolicies',
        MERGE_ATS: 'mergeATSConnections',
        MERGE_ATS_LEVER: 'mergeATSLever',
        MERGE_ATS_WORKABLE: 'mergeATSWorkable',
        NL_FILTERS: 'nlFilters',
        SUPPORT_TICKET: 'supportTicket',
        PINNABLE_TABLE_COLUMNS: 'pinnableTableColumns',
        TRAVEL_APPROVAL: 'travelApproval',
        FLAT_NAV: 'flatNav',
        ACCOUNTING_WORKFLOWS: 'accountingWorkflows',
        RECEIPT_ENHANCEMENT: 'receiptEnhancement',
        MULTI_PAGE_RECEIPTS: 'multiPageReceipts',
        NEW_DOT_BILL_PAY: 'newDotBillPay',
        HYBRID_WEB: 'hybridWeb',
        MILEAGE_UI: 'mileageUI',
        TIERED_DISTANCE_RATES: 'tieredDistanceRates',
        MERGE_DOMAIN_ACCOUNTS: 'mergeDomainAccounts',
        RECEIPT_SYNC: 'receiptSync',
        US_GOOGLE_WALLET_UPP: 'usGoogleWalletUPP',
        UK_GOOGLE_WALLET_UPP: 'ukGoogleWalletUPP',
        SMS_CARD_ALERTS: 'smsCardAlerts',
        AGENT_SCRIPTS: 'agentScripts',
        TABLE_EDIT_MODE: 'tableEditMode',
        TAG_VISIBILITY: 'tagVisibility',
        VIOLATIONS_FIXER: 'violationsFixer',
    },
    OAUTH_CONNECTIONS: {
        PROVIDER: {
            GMAIL: 'gmail',
        },
        ERROR: {
            /** Google revoked the token, so the user can fix it by reconnecting */
            INVALID_GRANT: 'invalid_grant',

            /** The user's Google Workspace admin blocks the app, so reconnecting won't help */
            ADMIN_RESTRICTED: 'admin_restricted',
        },
    },
    BUTTON_STATES: {
        DEFAULT: 'default',
        ACTIVE: 'active',
        PRESSED: 'pressed',
        COMPLETE: 'complete',
        DISABLED: 'disabled',
    },
    BANK_ACCOUNT_TYPES: {
        WALLET: 'WALLET',
    },
    TEST_BANK_ACCOUNT_TYPE: {
        BUSINESS: 'business',
        PERSONAL: 'personal',
    },
    TEST_BANK_ACCOUNT_STAGING_EMAIL_DOMAIN: 'expensifail.com',
    COUNTRY: {
        AS: 'AS',
        AU: 'AU',
        BE: 'BE',
        BR: 'BR',
        CA: 'CA',
        FI: 'FI',
        FR: 'FR',
        GB: 'GB',
        GI: 'GI',
        GU: 'GU',
        IE: 'IE',
        IL: 'IL',
        IS: 'IS',
        IT: 'IT',
        MP: 'MP',
        MX: 'MX',
        PR: 'PR',
        SE: 'SE',
        US: 'US',
        VI: 'VI',
    },
    SWIPE_DIRECTION: {
        DOWN: 'down',
        LEFT: 'left',
        RIGHT: 'right',
        UP: 'up',
    },
    TAX_RATES: {
        CUSTOM_NAME_MAX_LENGTH: 8,
        NAME_MAX_LENGTH: 50,
    },
    PLATFORM: {
        IOS: 'ios',
        ANDROID: 'android',
        WEB: 'web',
        MOBILE_WEB: 'mobileweb',
    },
    PLATFORM_SPECIFIC_KEYS: {
        CTRL: {
            DEFAULT: 'control',
            [PLATFORM_OS_MACOS]: 'meta',
            [PLATFORM_IOS]: 'meta',
        },
        SHIFT: {
            DEFAULT: 'shift',
        },
        ENTER: {
            DEFAULT: 'enter',
        },
    },
    KEYBOARD_SHORTCUTS: {
        MARK_ALL_MESSAGES_AS_READ: {
            descriptionKey: 'markAllMessagesAsRead',
            shortcutKey: 'Escape',
            modifiers: ['SHIFT'],
            trigger: {
                DEFAULT: {input: keyInputEscape, modifierFlags: keyModifierShift},
            },
        },
        SEARCH: {
            descriptionKey: 'search',
            shortcutKey: 'K',
            modifiers: ['CTRL'],
            trigger: {
                DEFAULT: {input: 'k', modifierFlags: keyModifierControl},
                [PLATFORM_OS_MACOS]: {input: 'k', modifierFlags: keyModifierCommand},
                [PLATFORM_IOS]: {input: 'k', modifierFlags: keyModifierCommand},
            },
            type: KEYBOARD_SHORTCUT_NAVIGATION_TYPE,
        },
        NEW_CHAT: {
            descriptionKey: 'newChat',
            shortcutKey: 'K',
            modifiers: ['CTRL', 'SHIFT'],
            trigger: {
                DEFAULT: {input: 'k', modifierFlags: keyModifierShiftControl},
                [PLATFORM_OS_MACOS]: {
                    input: 'k',
                    modifierFlags: keyModifierShiftCommand,
                },
                [PLATFORM_IOS]: {input: 'k', modifierFlags: keyModifierShiftCommand},
            },
            type: KEYBOARD_SHORTCUT_NAVIGATION_TYPE,
        },
        SHORTCUTS: {
            descriptionKey: 'openShortcutDialog',
            shortcutKey: 'J',
            modifiers: ['CTRL'],
            trigger: {
                DEFAULT: {input: 'j', modifierFlags: keyModifierControl},
                [PLATFORM_OS_MACOS]: {input: 'j', modifierFlags: keyModifierCommand},
                [PLATFORM_IOS]: {input: 'j', modifierFlags: keyModifierCommand},
            },
        },
        ESCAPE: {
            descriptionKey: 'escape',
            shortcutKey: 'Escape',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputEscape},
                [PLATFORM_OS_MACOS]: {input: keyInputEscape},
                [PLATFORM_IOS]: {input: keyInputEscape},
            },
        },
        ENTER: {
            descriptionKey: null,
            shortcutKey: 'Enter',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputEnter},
                [PLATFORM_OS_MACOS]: {input: keyInputEnter},
                [PLATFORM_IOS]: {input: keyInputEnter},
            },
        },
        CTRL_ENTER: {
            descriptionKey: null,
            shortcutKey: 'Enter',
            modifiers: ['CTRL'],
            trigger: {
                DEFAULT: {input: keyInputEnter, modifierFlags: keyModifierControl},
                [PLATFORM_OS_MACOS]: {
                    input: keyInputEnter,
                    modifierFlags: keyModifierCommand,
                },
                [PLATFORM_IOS]: {
                    input: keyInputEnter,
                    modifierFlags: keyModifierCommand,
                },
            },
        },
        COPY: {
            descriptionKey: 'copy',
            shortcutKey: 'C',
            modifiers: ['CTRL'],
            trigger: {
                DEFAULT: {input: 'c', modifierFlags: keyModifierControl},
                [PLATFORM_OS_MACOS]: {input: 'c', modifierFlags: keyModifierCommand},
                [PLATFORM_IOS]: {input: 'c', modifierFlags: keyModifierCommand},
            },
        },
        ARROW_UP: {
            descriptionKey: null,
            shortcutKey: 'ArrowUp',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputUpArrow},
                [PLATFORM_OS_MACOS]: {input: keyInputUpArrow},
                [PLATFORM_IOS]: {input: keyInputUpArrow},
            },
        },
        ARROW_DOWN: {
            descriptionKey: null,
            shortcutKey: 'ArrowDown',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputDownArrow},
                [PLATFORM_OS_MACOS]: {input: keyInputDownArrow},
                [PLATFORM_IOS]: {input: keyInputDownArrow},
            },
        },
        ARROW_LEFT: {
            descriptionKey: null,
            shortcutKey: 'ArrowLeft',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputLeftArrow},
                [PLATFORM_OS_MACOS]: {input: keyInputLeftArrow},
                [PLATFORM_IOS]: {input: keyInputLeftArrow},
            },
        },
        ARROW_RIGHT: {
            descriptionKey: null,
            shortcutKey: 'ArrowRight',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputRightArrow},
                [PLATFORM_OS_MACOS]: {input: keyInputRightArrow},
                [PLATFORM_IOS]: {input: keyInputRightArrow},
            },
        },
        TAB: {
            descriptionKey: null,
            shortcutKey: 'Tab',
            modifiers: [],
        },
        DEBUG: {
            descriptionKey: 'openDebug',
            shortcutKey: 'D',
            modifiers: ['CTRL'],
            trigger: {
                DEFAULT: {input: 'd', modifierFlags: keyModifierControl},
                [PLATFORM_OS_MACOS]: {input: 'd', modifierFlags: keyModifierCommand},
                [PLATFORM_IOS]: {input: 'd', modifierFlags: keyModifierCommand},
            },
        },
        BACKSPACE: {
            descriptionKey: null,
            shortcutKey: 'Backspace',
            modifiers: [],
        },
        SPACE: {
            descriptionKey: null,
            shortcutKey: 'Space',
            modifiers: [],
            trigger: {
                DEFAULT: {input: keyInputSpace},
            },
        },
        EXPENSE_REPORT_SEARCH: {
            descriptionKey: 'expenseReportSearch',
            shortcutKey: 'G',
            modifiers: ['CTRL', 'SHIFT'],
            trigger: {
                DEFAULT: {input: 'g', modifierFlags: keyModifierShiftControl},
                [PLATFORM_OS_MACOS]: {
                    input: 'g',
                    modifierFlags: keyModifierShiftCommand,
                },
                [PLATFORM_IOS]: {input: 'g', modifierFlags: keyModifierShiftCommand},
            },
            type: KEYBOARD_SHORTCUT_NAVIGATION_TYPE,
        },
        GO_TO_WORKSPACE: {
            descriptionKey: 'goToWorkspace',
            shortcutKey: 'P',
            modifiers: ['CTRL', 'SHIFT'],
            trigger: {
                DEFAULT: {input: 'p', modifierFlags: keyModifierShiftControl},
                [PLATFORM_OS_MACOS]: {
                    input: 'p',
                    modifierFlags: keyModifierShiftCommand,
                },
                [PLATFORM_IOS]: {input: 'p', modifierFlags: keyModifierShiftCommand},
            },
            type: KEYBOARD_SHORTCUT_NAVIGATION_TYPE,
        },
    },
    KEYBOARD_SHORTCUTS_TYPES: {
        NAVIGATION_SHORTCUT: KEYBOARD_SHORTCUT_NAVIGATION_TYPE,
    },
    KEYBOARD_SHORTCUT_KEY_DISPLAY_NAME: {
        CONTROL: 'CTRL',
        ESCAPE: 'ESC',
        META: 'CMD',
        SHIFT: 'Shift',
    },
    CURRENCY: {
        USD: 'USD',
        AUD: 'AUD',
        CAD: 'CAD',
        GBP: 'GBP',
        NZD: 'NZD',
        EUR: 'EUR',
        SGD: 'SGD',
    },
    DEFAULT_CURRENCY_DECIMALS: 2,
    // Number of decimals an exchange rate is rounded and padded to for display, matching Expensify Classic.
    EXCHANGE_RATE_DISPLAY_DECIMALS: 4,
    SCA_CURRENCIES: new Set(['GBP', 'EUR']),
    get DIRECT_REIMBURSEMENT_CURRENCIES() {
        return [this.CURRENCY.USD, this.CURRENCY.AUD, this.CURRENCY.CAD, this.CURRENCY.GBP, this.CURRENCY.EUR];
    },
    // The server only lets a workspace with Direct reimbursement switch to these currencies. The list copies the server's own
    // direct reimbursement list, which also includes SGD, so it is kept apart from DIRECT_REIMBURSEMENT_CURRENCIES above.
    get CURRENCIES_ALLOWED_ON_DIRECT_WORKSPACE_CHANGE() {
        return [this.CURRENCY.AUD, this.CURRENCY.CAD, this.CURRENCY.EUR, this.CURRENCY.GBP, this.CURRENCY.USD, this.CURRENCY.SGD];
    },
    TRIAL_DURATION_DAYS: 8,
    EXAMPLE_PHONE_NUMBER: '+15005550006',
    FORMATTED_EXAMPLE_PHONE_NUMBER: '+1-(201)-867-5309',
    CONCIERGE_CHAT_NAME: 'Concierge',
    CLOUDFRONT_URL,
    EMPTY_ARRAY,
    EMPTY_OBJECT,
    EMPTY_MAP,
    DEFAULT_NUMBER_ID,
    DEFAULT_MISSING_ID,
    DEFAULT_COUNTRY_CODE,
    FAKE_REPORT_ID: 'FAKE_REPORT_ID',
    EXPENSIFY_URL,
    EXPENSIFY_MOBILE_URL,
    GOOGLE_DOC_IMAGE_LINK_MATCH: 'googleusercontent.com',
    GOOGLE_SEARCH_URL: 'https://www.google.com/search?q=',
    IMAGE_BASE64_MATCH: 'base64',
    DEEPLINK_BASE_URL: 'new-expensify://',
    SAML_REDIRECT_URL: 'expensify://open',
    NATIVE_SAML_CALLBACK_PATH: '/saml/native-callback',
    CLOUDFRONT_DOMAIN_REGEX: /^https:\/\/\w+\.cloudfront\.net/i,
    CONCIERGE_ICON_URL_2021: `${CLOUDFRONT_URL}/images/icons/concierge_2021.png`,
    CONCIERGE_ICON_URL: `${CLOUDFRONT_URL}/images/icons/concierge_2022.png`,
    NOTIFICATIONS_ICON_URL: `${CLOUDFRONT_URL}/images/expensify__favicon.png`,
    COMPANY_CARD_PLAID: `${CLOUDFRONT_URL}/images/plaid/`,
    // The version below must stay in sync with the `@lottiefiles/dotlottie-web` version pinned in package-lock.json.
    DOTLOTTIE_WASM_URL: 'https://cdn.expensify.com/cdn.jsdelivr.net/npm/@lottiefiles/dotlottie-web@0.82.1/dist/dotlottie-player.wasm',
    UPWORK_URL: 'https://github.com/Expensify/App/issues?q=is%3Aopen+is%3Aissue+label%3A%22Help+Wanted%22',
    DEEP_DIVE_EXPENSIFY_CARD: 'https://community.expensify.com/discussion/4848/deep-dive-expensify-card-and-quickbooks-online-auto-reconciliation-how-it-works',
    DEEP_DIVE_ERECEIPTS: 'https://community.expensify.com/discussion/5542/deep-dive-what-are-ereceipts/',
    DEEP_DIVE_PER_DIEM: 'https://community.expensify.com/discussion/4772/how-to-add-a-single-rate-per-diem',
    SET_NOTIFICATION_LINK: 'https://community.expensify.com/discussion/5651/deep-dive-best-practices-when-youre-running-into-trouble-receiving-emails-from-expensify',
    GITHUB_URL: 'https://github.com/Expensify/App',
    HELP_LINK_URL: `${USE_EXPENSIFY_URL}/usa-patriot-act`,
    REGISTRATION_NUMBER_HELP_URL: {
        AU: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Global-Reimbursement-Australia',
        CA: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Global-Reimbursement-Canada',
        EU: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Global-Reimbursement-Europe',
        UK: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Global-Reimbursement-United-Kingdom',
        US: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Global-Reimbursement-United-States',
    },
    ELECTRONIC_DISCLOSURES_URL: `${USE_EXPENSIFY_URL}/esignagreement`,

    // Package name of the Google Play Store app. Android reports it as the installer of every app Play installed.
    PLAY_STORE_INSTALLER_PACKAGE_NAME: 'com.android.vending',
    FEES_URL: `${EXPENSIFY_URL}/fees`,
    SAVE_WITH_EXPENSIFY_URL: `${USE_EXPENSIFY_URL}/savings-calculator`,
    CFPB_PREPAID_URL: 'https://cfpb.gov/prepaid',
    STAGING_NEW_EXPENSIFY_URL: 'https://staging.new.expensify.com',
    QA_NEW_EXPENSIFY_URL: 'https://new.qa.exops.io',
    ADHOC_NEW_EXPENSIFY_URL: `https://${CI.PULL_REQUEST_NUMBER}.adhoc.expensify.com`,
    NEWHELP_URL: 'https://help.expensify.com',
    CHASE_ACCOUNT_NUMBER_HELP_URL: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Connect-a-Personal-Bank-Account',
    WHATS_NEW_URL: `${USE_EXPENSIFY_URL}/blog?category=Product%20Updates`,
    INTERNAL_DEV_EXPENSIFY_URL: 'https://www.expensify.com.dev',
    IMPORT_TAGS_EXPENSIFY_URL: 'https://help.expensify.com/articles/expensify-classic/workspaces/Create-tags#import-a-spreadsheet-1',
    IMPORT_TAGS_EXPENSIFY_URL_DEPENDENT_TAGS: 'https://help.expensify.com/articles/expensify-classic/workspaces/Create-tags#multi-level-tags',
    STAGING_EXPENSIFY_URL: 'https://staging.expensify.com',
    QA_EXPENSIFY_URL: 'https://qa.exops.io',
    DENIED_CAMERA_ACCESS_INSTRUCTIONS_URL:
        'https://help.expensify.com/articles/new-expensify/reports-and-expenses/Create-an-Expense#how-do-i-enable-camera-access-for-mobile-browsers-so-i-can-take-photos-of-my-receipts',
    BANK_ACCOUNT_PERSONAL_DOCUMENTATION_INFO_URL:
        'https://community.expensify.com/discussion/6983/faq-why-do-i-need-to-provide-personal-documentation-when-setting-up-updating-my-bank-account',
    PERSONAL_DATA_PROTECTION_INFO_URL: 'https://community.expensify.com/discussion/5677/deep-dive-security-how-expensify-protects-your-information',
    ONFIDO_FACIAL_SCAN_POLICY_URL: 'https://onfido.com/facial-scan-policy-and-release/',
    ONFIDO_PRIVACY_POLICY_URL: 'https://onfido.com/privacy/',
    ONFIDO_TERMS_OF_SERVICE_URL: 'https://onfido.com/terms-of-service/',
    LIST_OF_RESTRICTED_BUSINESSES:
        'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Connect-a-Business-Bank-Account#which-industries-does-expensify-not-support-for-direct-payments',
    TRAVEL_TERMS_URL: `${EXPENSIFY_URL}/travelterms`,
    EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT: 'https://www.expensify.com/tools/integrations/downloadPackage',
    EXPENSIFY_PACKAGE_FOR_SAGE_INTACCT_FILE_NAME: 'ExpensifyPackageForSageIntacct',
    SAGE_INTACCT_INSTRUCTIONS: 'https://help.expensify.com/articles/expensify-classic/integrations/accounting-integrations/Sage-Intacct',
    HOW_TO_CONNECT_TO_SAGE_INTACCT: 'https://help.expensify.com/articles/expensify-classic/integrations/accounting-integrations/Sage-Intacct#how-to-connect-to-sage-intacct',
    BUSINESS_CENTRAL_HELP_URL: 'https://help.expensify.com/new-expensify/hubs/connections/business-central',
    RECEIPT_INTEGRATION_HELP_URLS: {
        LYFT: 'https://help.expensify.com/articles/new-expensify/connections/Lyft',
        INSTACART: 'https://help.expensify.com/articles/new-expensify/connections/Instacart',
        DOORDASH: 'https://help.expensify.com/articles/new-expensify/connections/DoorDash',
        AMERICAN_AIRLINES: 'https://help.expensify.com/articles/new-expensify/connections/American-Airlines',
        UNITED: 'https://help.expensify.com/articles/new-expensify/connections/United-Airlines',
        DELTA: 'https://help.expensify.com/articles/new-expensify/connections/Travel-receipt-integrations#delta-for-business',
        KAYAK: 'https://help.expensify.com/articles/new-expensify/connections/Travel-receipt-integrations#kayak-for-business',
    },
    PRICING: `https://www.expensify.com/pricing`,
    COMPANY_CARDS_MASTERCARD_COMMERCIAL_CARDS:
        'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-a-mastercard-commercial-card-feed-cdf',
    COMPANY_CARDS_DELIVERY_FILE_HELP: {
        cdf: 'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-a-mastercard-commercial-card-feed-cdf',
        vcf: 'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-a-visa-commercial-card-feed-vcf',
        gl1025: 'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-an-american-express-commercial-card-feed-gl1025',
    },
    COMPANY_CARDS_VISA_COMMERCIAL_CARD_HELP:
        'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-a-visa-commercial-card-feed-vcf',
    COMPANY_CARDS_AMEX_COMMERCIAL_CARD_HELP:
        'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Set-up-a-Commercial-Feed-for-Company-Cards#how-to-enable-an-american-express-commercial-card-feed-gl1025',
    COMPANY_CARDS_STRIPE_HELP: 'https://dashboard.stripe.com/login?redirect=%2Fexpenses%2Fsettings',
    COMPANY_CARDS_CONNECT_CREDIT_CARDS_HELP_URL: 'https://help.expensify.com/new-expensify/hubs/connect-credit-cards/',
    COMPANY_CARDS_CREATE_FILE_FEED_HELP_URL:
        'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-company-cards/Import-Company-Card-Transactions-From-a-Spreadsheet',
    CUSTOM_REPORT_NAME_HELP_URL: 'https://help.expensify.com/articles/expensify-classic/spending-insights/Export-Expenses-And-Reports#formulas',
    CONFIGURE_EXPENSE_REPORT_RULES_HELP_URL: 'https://help.expensify.com/articles/new-expensify/workspaces/Set-up-rules#configure-expense-report-rules',
    CONFIGURE_APPROVAL_WORKFLOWS_HELP_URL: 'https://help.expensify.com/articles/new-expensify/workspaces/Add-Approvals#configure-approval-workflows',
    SELECT_WORKFLOWS_HELP_URL: 'https://help.expensify.com/articles/new-expensify/workspaces/Set-up-workflows#select-workflows',
    COPILOT_HELP_URL: 'https://help.expensify.com/articles/new-expensify/settings/Add-or-Act-As-a-Copilot',
    CUSTOM_AGENTS_HELP_URL: 'https://help.expensify.com/articles/new-expensify/ai-agents/Create-and-Use-Custom-Agents',
    BULK_UPLOAD_HELP_URL: 'https://help.expensify.com/articles/new-expensify/reports-and-expenses/Create-an-Expense#option-4-bulk-upload-receipts-desktop-only',
    ENCRYPTION_AND_SECURITY_HELP_URL: 'https://help.expensify.com/articles/new-expensify/settings/Encryption-and-Data-Security',
    PLAN_TYPES_AND_PRICING_HELP_URL: 'https://help.expensify.com/articles/new-expensify/billing-and-subscriptions/Plan-types-and-pricing',
    PERSONAL_AND_CORPORATE_KARMA_HELP_URL: 'https://help.expensify.com/articles/expensify-classic/expensify-billing/Personal-and-Corporate-Karma',
    COLLECT_UPGRADE_HELP_URL: 'https://help.expensify.com/Hidden/collect-upgrade',
    MERGE_ACCOUNT_HELP_URL: 'https://help.expensify.com/articles/new-expensify/settings/Merge-Accounts',
    ENABLE_GLOBAL_REIMBURSEMENT_HELP_URL: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Enable-Global-Reimbursement',
    DOMAIN_VERIFICATION_HELP_URL: 'https://help.expensify.com/articles/new-expensify/workspaces/Claim-and-Verify-a-Domain',
    SAML_HELP_URL: 'https://help.expensify.com/articles/expensify-classic/domains/Set-Up-SAML-SSO',
    TRAVEL_BILLING_HELP_URL: 'https://help.expensify.com/articles/travel/consolidated-travel-billing/Enable-Consolidated-Travel-Billing-in-a-Workspace',
    REGISTER_FOR_WEBINAR_URL: 'https://events.zoom.us/eo/Aif1I8qCi1GZ7KnLnd1vwGPmeukSRoPjFpyFAZ2udQWn0-B86e1Z~AggLXsr32QYFjq8BlYLZ5I06Dg',
    UNLOCK_BANK_ACCOUNT_HELP_URL: 'https://help.expensify.com/articles/new-expensify/wallet-and-payments/Unlock-a-Business-Bank-Account',
    // Use Environment.getEnvironmentURL to get the complete URL with port number
    DEV_NEW_EXPENSIFY_URL: 'https://dev.new.expensify.com:',
    STORYLANE: {
        ADMIN_TOUR: 'https://expensify.storylane.io/share/nfrgmfpppolt',
        ADMIN_TOUR_MOBILE: 'https://expensify.storylane.io/share/7t9urrrcqk5k',
        ADMIN_MIGRATED: 'https://app.storylane.io/share/qlgnexxbsdtp',
        ADMIN_MIGRATED_MOBILE: 'https://app.storylane.io/share/fgireksbt2oh',
        TRACK_WORKSPACE_TOUR: 'https://expensify.storylane.io/share/rbncowjn0nav?embed=inline',
        TRACK_WORKSPACE_TOUR_MOBILE: 'https://expensify.storylane.io/share/em54uaq7wbgk?embed=inline',
        EMPLOYEE_TOUR: 'https://expensify.storylane.io/share/ohsppww6qi71',
        EMPLOYEE_TOUR_MOBILE: 'https://expensify.storylane.io/share/v8uwkznocw0g',
        EMPLOYEE_MIGRATED: 'https://app.storylane.io/share/qlgnexxbsdtp',
        EMPLOYEE_MIGRATED_MOBILE: 'https://app.storylane.io/share/qbbob6zvapqo',
        IFRAME_SANDBOX: 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
    },
    OLD_DOT_PUBLIC_URLS: {
        TERMS_URL: `${EXPENSIFY_URL}/terms`,
        PRIVACY_URL: `${EXPENSIFY_URL}/privacy`,
        LICENSES_URL: `${USE_EXPENSIFY_URL}/licenses`,
        ACH_TERMS_URL: `${EXPENSIFY_URL}/achterms`,
        WALLET_AGREEMENT_URL: `${EXPENSIFY_URL}/expensify-payments-wallet-terms-of-service`,
        BANCORP_WALLET_AGREEMENT_URL: `${EXPENSIFY_URL}/bancorp-bank-wallet-terms-of-service`,
        EXPENSIFY_APPROVED_PROGRAM_URL: `${USE_EXPENSIFY_URL}/accountants-program`,
        TRAVEL_TERMS_URL: `${EXPENSIFY_URL}/travelterms`,
        FEES_URL: `${EXPENSIFY_URL}/fees`,
    },
    OLDDOT_URLS: {
        INBOX: 'inbox',
        POLICY_CONNECTIONS_URL: (policyID: string) => `policy?param={"policyID":"${policyID}"}#connections`,
        POLICY_CONNECTIONS_URL_ENCODED: (policyID: string) => `policy?param=%7B%22policyID%22%3A%22${policyID}%22%7D#connections`,
        PRINTABLE_REPORT: (reportID: string) => `printablereport.php?promptPrint=true&reportID=${reportID}`,
        SIGN_IN: 'signin',
        SIGN_OUT: 'signout',
        SUPPORTAL_RESTORE_STASHED_LOGIN: '_support/index?action=restoreStashedLogin',
        SUPPORTAL_LOGIN_NEWDOT: (supportEmail: string, reason: string) =>
            `_support/supportLoginNewDot?supportEmail=${encodeURIComponent(supportEmail)}&comment=${encodeURIComponent(reason)}`,
        AGENT_ZERO_TRACER: (agentZeroRequestID: string, shouldLoadFromLocalLogs: boolean) =>
            `_devportal/tools/tracer/?agentZeroRequestID=${encodeURIComponent(agentZeroRequestID)}${shouldLoadFromLocalLogs ? '&mode=locallogs' : ''}`,
    },

    EXPENSIFY_POLICY_DOMAIN,
    EXPENSIFY_POLICY_DOMAIN_EXTENSION,

    SIGN_IN_FORM_WIDTH: 300,

    REQUEST_CODE_DELAY: 30,

    SIGN_IN_METHOD: {
        APPLE: 'Apple',
        GOOGLE: 'Google',
    },

    QUICK_ACTIONS: {
        REQUEST_MANUAL: 'requestManual',
        REQUEST_SCAN: 'requestScan',
        REQUEST_DISTANCE: 'requestDistance',
        REQUEST_TIME: 'requestTime',
        PER_DIEM: 'perDiem',
        SPLIT_MANUAL: 'splitManual',
        SPLIT_SCAN: 'splitScan',
        SPLIT_DISTANCE: 'splitDistance',
        TRACK_MANUAL: 'trackManual',
        TRACK_SCAN: 'trackScan',
        TRACK_PER_DIEM: 'trackPerDiem',
        TRACK_DISTANCE: 'trackDistance',
        ASSIGN_TASK: 'assignTask',
        SEND_MONEY: 'sendMoney',
    },

    RECEIPT: {
        ICON_SIZE: 164,
        HAND_ICON_HEIGHT: 152,
        HAND_ICON_WIDTH: 200,
        SHUTTER_SIZE: 90,
        FLASH_DELAY_MS: 2000,
        // Maximum magnification applied while hover-zooming a receipt (see ReceiptHoverZoom).
        // Remote PDFs are rendered at this multiple of their on-screen size so the magnified
        // view shows real pixels instead of an upscaled low-resolution raster.
        HOVER_ZOOM_SCALE: 2.5,

        // react-fast-pdf pads each page by this much. The single-page PDF layer matches it to stay framed the same.
        PDF_PAGE_BORDER: 9,

        // PDF page numbers are 1-indexed. This is the page a receipt opens on, and the page the static badge always shows.
        FIRST_PDF_PAGE: 1,

        // A receipt built from camera photos is sent as one PDF, so it stops taking pages here.
        MAX_PAGES: 10,

        // The in-app camera mode a receipt was taken in. A receipt picked from files has none, so it can't get more pages.
        CAMERA_MODE: {
            MANUAL: 'manual',
            ENHANCEMENT: 'enhancement',
        },

        // Elements with this data attribute pause the hover zoom while the pointer is over them
        HOVER_ZOOM_EXCLUDED_ELEMENT: 'receipt-hover-zoom-excluded',

        TRANSLATION_SCAN_DURATION: 1000,
        TRANSLATION_SCAN_LINE_HEIGHT: 8,
        TRANSLATION_SCAN_TINT_OPACITY: 0.2,
        TRANSLATION_ROW_TYPE: {
            HEADING: 'heading',
            TEXT: 'text',
            LABEL_VALUE: 'labelValue',
            ITEM: 'item',
            TOTAL: 'total',
            DIVIDER: 'divider',
        },
        TRANSLATION_ROW_ALIGN: {
            LEFT: 'left',
            CENTER: 'center',
        },
        TRANSLATION_STATE: {
            TRANSLATED: 'translated',
            UNREADABLE: 'unreadable',
            ALREADY_IN_LANGUAGE: 'alreadyInLanguage',
        },
        TRANSLATION_REQUEST_STATE: {
            LOADING: 'loading',
            LOADED: 'loaded',
        },
    },
    RECEIPT_PREVIEW_TOP_BOTTOM_MARGIN: 120,
    REPORT: {
        ROLE: {
            ADMIN: 'admin',
            MEMBER: 'member',
        },
        UPCOMING_STEP_ACTION: {
            SUBMIT: 'submit',
            APPROVE: 'approve',
            PAY: 'pay',
        },
        MAX_COUNT_BEFORE_FOCUS_UPDATE: 30,
        MIN_INITIAL_REPORT_ACTION_COUNT: 15,
        // The backend rejects moving an expense into a report that already holds this many transactions, so the App
        // blocks the move up front with a warning instead of letting it fail silently.
        MAX_TRANSACTIONS: 500,
        // The server accepts up to 50 source reports per merge, plus the report that is kept.
        MAX_REPORTS_TO_MERGE: 51,
        UNREPORTED_REPORT_ID: '0',
        TRASH_REPORT_ID: '-1',
        SPLIT_REPORT_ID: '-2',
        // "Auto report" destination: the backend picks each expense's report (its owner's latest draft, or a new one).
        AUTOMATIC_REPORT_ID: '-3',
        SECONDARY_ACTIONS: {
            TOGGLE_SINGLE_EXPENSE_VIEW: 'toggleSingleExpenseView',
            SUBMIT: 'submit',
            APPROVE: 'approve',
            RECEIVED_PAYMENT: 'receivedPayment',
            REMOVE_HOLD: 'removeHold',
            UNAPPROVE: 'unapprove',
            CANCEL_PAYMENT: 'cancelPayment',
            HOLD: 'hold',
            DOWNLOAD_PDF: 'downloadPDF',
            DOWNLOAD_RECEIPTS: 'downloadReceipts',
            SHARE: 'share',
            PRINT: 'print',
            CHANGE_WORKSPACE: 'changeWorkspace',
            CHANGE_APPROVER: 'changeApprover',
            VIEW_DETAILS: 'viewDetails',
            DELETE: 'delete',
            RETRACT: 'retract',
            ADD_EXPENSE: 'addExpense',
            REJECT: 'reject',
            SPLIT: 'split',
            REOPEN: 'reopen',
            EXPORT: 'export',
            PAY: 'pay',
            MERGE: 'merge',
            DUPLICATE_EXPENSE: 'duplicateExpense',
            DUPLICATE_REPORT: 'duplicateReport',
            MOVE_EXPENSE: 'moveExpense',
            REPORT_HISTORY: 'reportHistory',
        },
        PRIMARY_ACTIONS: {
            SUBMIT: 'submit',
            APPROVE: 'approve',
            PAY: 'pay',
            EXPORT_TO_ACCOUNTING: 'exportToAccounting',
            REMOVE_HOLD: 'removeHold',
            REVIEW_DUPLICATES: 'reviewDuplicates',
            MARK_AS_CASH: 'markAsCash',
            MARK_AS_RESOLVED: 'markAsResolved',
        },
        // The way a Submit-workspace report can be submitted. Persisted per-user so the report-view button
        // can default to the last-used method.
        SUBMISSION_METHOD: {
            SUBMIT: 'submit',
            SUBMIT_VIA_PDF: 'submitViaPDF',
        },
        // Reasons Submit is blocked. The check runs before any API call so every Submit entry point shows the same modal.
        SUBMIT_BLOCK_REASON: {
            PENDING_CARD: 'pendingCard',
            ALL_HELD: 'allHeld',
            HELD_CORPORATE_CARD_ON_STATEMENT: 'heldCorporateCardOnStatement',
            PENDING_CORPORATE_CARD_ON_STATEMENT: 'pendingCorporateCardOnStatement',
        },
        TRANSACTION_PRIMARY_ACTIONS: {
            REMOVE_HOLD: 'removeHold',
            REVIEW_DUPLICATES: 'reviewDuplicates',
            KEEP_THIS_ONE: 'keepThisOne',
            MARK_AS_CASH: 'markAsCash',
            MARK_AS_RESOLVED: 'markAsResolved',
        },
        STATUS_BAR_TYPE: {
            MARK_AS_RESOLVED: 'markAsResolved',
            BOOKING_PENDING: 'bookingPending',
            BOOKING_ARCHIVED: 'bookingArchived',
            ON_HOLD: 'onHold',
            DUPLICATES: 'duplicates',
            BROKEN_CONNECTION: 'brokenConnection',
            PENDING_RTER: 'pendingRTER',
            PENDING_TRANSACTIONS: 'pendingTransactions',
            SCANNING_RECEIPT: 'scanningReceipt',
        },
        REPORT_PREVIEW_ACTIONS: {
            VIEW: 'view',
            ADD_EXPENSE: 'addExpense',
            SUBMIT: 'submit',
            APPROVE: 'approve',
            APPROVE_WITH_VIOLATIONS: 'approveWithViolations',
            PAY: 'pay',
            EXPORT_TO_ACCOUNTING: 'exportToAccounting',
        },
        TRANSACTION_SECONDARY_ACTIONS: {
            HOLD: 'hold',
            REMOVE_HOLD: 'removeHold',
            SPLIT: 'split',
            VIEW_DETAILS: 'viewDetails',
            DELETE: 'delete',
            REJECT: 'reject',
            REJECT_BULK: 'rejectBulk',
            REJECT_REPORT: 'rejectReport',
            MERGE: 'merge',
            DUPLICATE: 'duplicate',
            MOVE_EXPENSE: 'moveExpense',
            SEND_TO_SOMEONE: 'sendToSomeone',
            SEND_TO_EMPLOYER: 'sendToEmployer',
        },
        SELECTED_TRANSACTIONS_BULK_ACTION_TYPES: {
            HOLD: 'hold',
            UNHOLD: 'unhold',
            MOVE: 'move',
            MERGE: 'merge',
            SPLIT: 'split',
            DUPLICATE: 'duplicate',
        },
        ADD_EXPENSE_OPTIONS: {
            CREATE_NEW_EXPENSE: 'createNewExpense',
            ADD_EXISTING_EXPENSE: 'addExistingExpense',
            TRACK_DISTANCE_EXPENSE: 'trackDistanceExpense',
        },
        ACTION_BADGE: {
            SUBMIT: 'submit',
            APPROVE: 'approve',
            PAY: 'pay',
            FIX: 'fix',
            TASK: 'task',
            ADD: 'add',
        },
        ACTION_TYPES_FOR_ASSIGNEE_TO_COMPLETE: {
            EXPENSE: 'expense',
            TASK: 'task',
        },
        ACTIONS: {
            // OldDot Actions render getMessage from Web-Expensify/lib/Report/Action PHP files via getMessageOfOldDotReportAction in ReportActionsUtils.ts
            TYPE: {
                ACTIONABLE_ADD_PAYMENT_CARD: 'ACTIONABLEADDPAYMENTCARD',
                // Concierge message informing the user of a 3DS challenge - custom reportAction type because we want to translate it
                ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL: 'ACTIONABLE_CARD_3DS_TRANSACTION_APPROVAL',
                // Concierge message telling the user a suspicious transaction was declined and needs their review
                ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL: 'ACTIONABLE_CARD_FRAUD_TRANSACTION_APPROVAL',
                ACTIONABLE_CARD_FRAUD_ALERT: 'ACTIONABLECARDFRAUDALERT',
                ACTIONABLE_JOIN_REQUEST: 'ACTIONABLEJOINREQUEST',
                ACTIONABLE_MENTION_WHISPER: 'ACTIONABLEMENTIONWHISPER',
                ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER: 'ACTIONABLEMENTIONINVITETOSUBMITEXPENSECONFIRMWHISPER',
                ACTIONABLE_REPORT_MENTION_WHISPER: 'ACTIONABLEREPORTMENTIONWHISPER',
                ACTIONABLE_TRACK_EXPENSE_WHISPER: 'ACTIONABLETRACKEXPENSEWHISPER',
                AGENT_PROMPT_UPDATED: 'AGENTPROMPTUPDATED',
                POLICY_EXPENSE_CHAT_WELCOME_WHISPER: 'POLICYEXPENSECHATWELCOMEWHISPER',
                ADD_COMMENT: 'ADDCOMMENT',

                // Hidden action that only carries the violations snapshot of an expense added to a report that was already awaiting its first approval
                ADD_EXPENSE_ON_SUBMITTED: 'ADDEXPENSEONSUBMITTED',
                APPROVED: 'APPROVED',
                AUTO_PAY_FEE_DISCLOSURE: 'AUTOPAYFEEDISCLOSURE',
                CARD_MISSING_ADDRESS: 'CARDMISSINGADDRESS',
                CARD_ISSUED: 'CARDISSUED',
                CARD_ISSUED_VIRTUAL: 'CARDISSUEDVIRTUAL',
                CARD_REPLACED_VIRTUAL: 'CARDREPLACEDVIRTUAL',
                CARD_REPLACED: 'CARDREPLACED',
                CARD_ASSIGNED: 'CARDASSIGNED',
                CARD_FROZEN: 'CARDFROZEN',
                CARD_UNFROZEN: 'CARDUNFROZEN',
                CARD_DEACTIVATED: 'CARDDEACTIVATED',
                PERSONAL_CARD_CONNECTION_BROKEN: 'PERSONALCARDCONNECTIONBROKEN',
                PERSONAL_CARD_CONNECTION_BROKEN_30_DAYS: 'PERSONALCARDCONNECTIONBROKEN30DAYS',
                CHANGE_FIELD: 'CHANGEFIELD', // OldDot Action
                CHANGE_POLICY: 'CHANGEPOLICY',
                CREATED_REPORT_FOR_UNAPPROVED_TRANSACTIONS: 'CREATEDREPORTFORUNAPPROVEDTRANSACTIONS',
                CHANGE_TYPE: 'CHANGETYPE', // OldDot Action
                CHRONOS_OOO_LIST: 'CHRONOSOOOLIST',
                CLOSED: 'CLOSED',
                CREATED: 'CREATED',
                DELETED_ACCOUNT: 'DELETEDACCOUNT', // Deprecated OldDot Action
                DELETED_TRANSACTION: 'DELETEDTRANSACTION',
                DEW_SUBMIT_FAILED: 'DEWSUBMITFAILED',
                DEW_APPROVE_FAILED: 'DEWAPPROVEFAILED',
                DISMISSED_VIOLATION: 'DISMISSEDVIOLATION',
                DONATION: 'DONATION', // Deprecated OldDot Action
                DYNAMIC_EXTERNAL_WORKFLOW_ROUTED: 'DYNAMICEXTERNALWORKFLOWROUTED',
                EXPENSIFY_CARD_SYSTEM_MESSAGE: 'EXPENSIFYCARDSYSTEMMESSAGE',
                EXPORT_FAILED: 'EXPORTFAILED',
                EXPORTED_TO_CSV: 'EXPORTCSV', // OldDot Action
                EXPORTED_TO_INTEGRATION: 'EXPORTINTEGRATION', // OldDot Action
                EXPORTED_TO_QUICK_BOOKS: 'EXPORTED', // Deprecated OldDot Action
                FIX_VIOLATION: 'FIXVIOLATION',
                FORWARDED: 'FORWARDED', // OldDot Action
                HOLD: 'HOLD',
                HOLD_COMMENT: 'HOLDCOMMENT',
                INTEGRATION_SYNC_FAILED: 'INTEGRATIONSYNCFAILED',
                COMPANY_CARD_CONNECTION_BROKEN: 'COMPANYCARDCONNECTIONBROKEN',
                COMPANY_CARD_CONNECTION_BROKEN_30_DAYS: 'COMPANYCARDCONNECTIONBROKEN30DAYS',
                COMPANY_CARD_CONSENT_EXPIRING: 'COMPANYCARDCONSENTEXPIRING',
                COMMUTER_EXCLUSION: 'COMMUTEREXCLUSION',
                PLAID_BALANCE_FAILURE: 'PLAIDBALANCEFAILURE',
                IOU: 'IOU',
                INTEGRATIONS_MESSAGE: 'INTEGRATIONSMESSAGE', // OldDot Action
                MANAGER_ATTACH_RECEIPT: 'MANAGERATTACHRECEIPT', // OldDot Action
                MANAGER_DETACH_RECEIPT: 'MANAGERDETACHRECEIPT', // OldDot Action
                MARKED_REDEEMED: 'MARKEDREDEEMED', // OldDot Action
                MARKED_REIMBURSED: 'MARKEDREIMBURSED', // OldDot Action
                MARK_REIMBURSED_FROM_INTEGRATION: 'ACTIONMARKEDREIMBURSEDFROMINTEGRATION', // OldDot Action
                MERGED_WITH_CASH_TRANSACTION: 'MERGEDWITHCASHTRANSACTION',
                MERGED_EXPENSE_DELETED: 'MERGEDEXPENSEDELETED',
                MERGED_REPORTS: 'MERGEDREPORTS',
                MODIFIED_EXPENSE: 'MODIFIEDEXPENSE',
                CONCIERGE_AUTO_MATCH_VENDOR: 'CONCIERGEAUTOMATCHVENDOR',
                CONCIERGE_AUTO_SELECT_DISTANCE_RATE: 'CONCIERGEAUTOSELECTDISTANCERATE',
                MOVED: 'MOVED',
                MOVED_TRANSACTION: 'MOVEDTRANSACTION',
                UNREPORTED_TRANSACTION: 'UNREPORTEDTRANSACTION',
                UNDELETED_TRANSACTION: 'UNDELETEDTRANSACTION',
                OUTDATED_BANK_ACCOUNT: 'OUTDATEDBANKACCOUNT', // OldDot Action
                QUEUED_FOR_EXPORT: 'QUEUEDFOREXPORT',
                REIMBURSED: 'REIMBURSED',
                REIMBURSEMENT_ACH_BOUNCE: 'REIMBURSEMENTACHBOUNCE', // OldDot Action
                REIMBURSEMENT_ACH_CANCELED: 'REIMBURSEMENTACHCANCELED', // OldDot Action
                REIMBURSEMENT_ACCOUNT_CHANGED: 'REIMBURSEMENTACCOUNTCHANGED', // OldDot Action
                REIMBURSEMENT_DELAYED: 'REIMBURSEMENTDELAYED', // OldDot Action
                // OldDot sends these four actions when a Wise reimbursement fails, is held, is refunded, or is released
                REIMBURSEMENT_DEPOSIT_FAILED: 'REIMBURSEMENTDEPOSITFAILED',
                REIMBURSEMENT_HELD: 'REIMBURSEMENTHELD',
                REIMBURSEMENT_REFUNDED: 'REIMBURSEMENTREFUNDED',
                REIMBURSEMENT_RELEASED: 'REIMBURSEMENTRELEASED',
                REIMBURSEMENT_QUEUED: 'REIMBURSEMENTQUEUED',
                REIMBURSEMENT_DEQUEUED: 'REIMBURSEMENTDEQUEUED',
                REIMBURSEMENT_REQUESTED: 'REIMBURSEMENTREQUESTED', // Deprecated OldDot Action
                REIMBURSEMENT_SETUP: 'REIMBURSEMENTSETUP', // Deprecated OldDot Action
                REIMBURSEMENT_SETUP_REQUESTED: 'REIMBURSEMENTSETUPREQUESTED', // Deprecated OldDot Action
                REIMBURSEMENT_DIRECTOR_INFORMATION_REQUIRED: 'DIRECTORINFORMATIONREQUIRED',
                HOME_ADDRESS_REQUIRED: 'HOMEADDRESSREQUIRED',
                REJECTED: 'REJECTED',
                REJECTED_TO_SUBMITTER: 'REJECTEDTOSUBMITTER',
                REMOVED_FROM_APPROVAL_CHAIN: 'REMOVEDFROMAPPROVALCHAIN',
                DEMOTED_FROM_WORKSPACE: 'DEMOTEDFROMWORKSPACE',
                RENAMED: 'RENAMED',
                RETRACTED: 'RETRACTED',
                REOPENED: 'REOPENED',
                REPORT_PREVIEW: 'REPORTPREVIEW',
                REASSIGN_APPROVER: 'REASSIGNAPPROVER',
                REROUTE: 'REROUTE',
                SELECTED_FOR_RANDOM_AUDIT: 'SELECTEDFORRANDOMAUDIT', // OldDot Action
                SETTLEMENT_ACCOUNT_LOCKED: 'SETTLEMENTACCOUNTLOCKED',
                SHARE: 'SHARE', // OldDot Action
                STRIPE_PAID: 'STRIPEPAID', // OldDot Action
                SUBMITTED: 'SUBMITTED',
                SUBMITTED_AND_CLOSED: 'SUBMITTEDCLOSED',
                SUPPORT_SURVEY: 'SUPPORT_SURVEY',
                ACTION_DELEGATE_SUBMIT: 'DELEGATESUBMIT',
                TAKE_CONTROL: 'TAKECONTROL', // OldDot Action
                TASK_CANCELLED: 'TASKCANCELLED',
                TASK_COMPLETED: 'TASKCOMPLETED',
                TASK_EDITED: 'TASKEDITED',
                TASK_REOPENED: 'TASKREOPENED',
                TRAVEL_NUDGE: 'TRAVELNUDGE',
                TRAVEL_UPDATE: 'TRAVEL_TRIP_ROOM_UPDATE',
                TRAVEL_BOOKING_DECISION: 'TRAVEL_BOOKING_DECISION',
                TRIP_PREVIEW: 'TRIPPREVIEW',
                UNAPPROVED: 'UNAPPROVED',
                UNHOLD: 'UNHOLD',
                UNSHARE: 'UNSHARE', // OldDot Action
                UPDATE_GROUP_CHAT_MEMBER_ROLE: 'UPDATEGROUPCHATMEMBERROLE',
                CONCIERGE_CATEGORY_OPTIONS: 'CONCIERGECATEGORYOPTIONS',
                CONCIERGE_DESCRIPTION_OPTIONS: 'CONCIERGEDESCRIPTIONOPTIONS',
                CONCIERGE_AUTO_MAP_MCC_GROUPS: 'CONCIERGEAUTOMAPMCCGROUPS',
                POLICY_CHANGE_LOG: {
                    ADD_APPROVER_RULE: 'POLICYCHANGELOG_ADD_APPROVER_RULE',
                    ADD_BUDGET: 'POLICYCHANGELOG_ADD_BUDGET',
                    ADD_CATEGORY: 'POLICYCHANGELOG_ADD_CATEGORY',
                    ADD_CUSTOM_UNIT: 'POLICYCHANGELOG_ADD_CUSTOM_UNIT',
                    ADD_CUSTOM_UNIT_RATE: 'POLICYCHANGELOG_ADD_CUSTOM_UNIT_RATE',
                    ADD_EMPLOYEE: 'POLICYCHANGELOG_ADD_EMPLOYEE',
                    ADD_CARD_FEED: 'POLICYCHANGELOG_ADD_CARD_FEED',
                    ADD_EXPENSIFY_CARD_RULE: 'POLICYCHANGELOG_ADD_EXPENSIFY_CARD_RULE',
                    ADD_AGENT_RULE: 'POLICYCHANGELOG_ADD_AGENT_RULE',
                    UPDATE_AGENT_RULE: 'POLICYCHANGELOG_UPDATE_AGENT_RULE',
                    DELETE_AGENT_RULE: 'POLICYCHANGELOG_DELETE_AGENT_RULE',
                    ADD_OFFICE_LOCATION: 'POLICYCHANGELOG_ADD_OFFICE_LOCATION',
                    UPDATE_OFFICE_LOCATION: 'POLICYCHANGELOG_UPDATE_OFFICE_LOCATION',
                    DELETE_OFFICE_LOCATION: 'POLICYCHANGELOG_DELETE_OFFICE_LOCATION',
                    UPDATE_EMPLOYEE_OFFICE_LOCATION: 'POLICYCHANGELOG_UPDATE_EMPLOYEE_OFFICE_LOCATION',
                    ADD_RULE: 'POLICYCHANGELOG_ADD_RULE',
                    UPDATE_RULE: 'POLICYCHANGELOG_UPDATE_RULE',
                    REMOVE_RULE: 'POLICYCHANGELOG_REMOVE_RULE',
                    ADD_INTEGRATION: 'POLICYCHANGELOG_ADD_INTEGRATION',
                    ADD_REPORT_FIELD: 'POLICYCHANGELOG_ADD_REPORT_FIELD',
                    ADD_TAG: 'POLICYCHANGELOG_ADD_TAG',
                    ADD_TAX: 'POLICYCHANGELOG_ADD_TAX',
                    ADD_VENDOR: 'POLICYCHANGELOG_ADD_VENDOR',
                    DELETE_TAX: 'POLICYCHANGELOG_DELETE_TAX',
                    UPDATE_TAX: 'POLICYCHANGELOG_UPDATE_TAX',
                    DELETE_ALL_TAGS: 'POLICYCHANGELOG_DELETE_ALL_TAGS',
                    DELETE_APPROVER_RULE: 'POLICYCHANGELOG_DELETE_APPROVER_RULE',
                    DELETE_BUDGET: 'POLICYCHANGELOG_DELETE_BUDGET',
                    DELETE_CATEGORY: 'POLICYCHANGELOG_DELETE_CATEGORY',
                    DELETE_CATEGORIES: 'POLICYCHANGELOG_DELETE_CATEGORIES',
                    DELETE_CUSTOM_UNIT: 'POLICYCHANGELOG_DELETE_CUSTOM_UNIT',
                    DELETE_CUSTOM_UNIT_RATE: 'POLICYCHANGELOG_DELETE_CUSTOM_UNIT_RATE',
                    DELETE_CUSTOM_UNIT_SUB_RATE: 'POLICYCHANGELOG_DELETE_CUSTOM_UNIT_SUB_RATE',
                    DELETE_EMPLOYEE: 'POLICYCHANGELOG_DELETE_EMPLOYEE',
                    DELETE_CARD_FEED: 'POLICYCHANGELOG_DELETE_CARD_FEED',
                    DELETE_INTEGRATION: 'POLICYCHANGELOG_DELETE_INTEGRATION',
                    DELETE_REPORT_FIELD: 'POLICYCHANGELOG_DELETE_REPORT_FIELD',
                    DELETE_TAG: 'POLICYCHANGELOG_DELETE_TAG',
                    DELETE_MULTIPLE_TAGS: 'POLICYCHANGELOG_DELETE_MULTIPLE_TAGS',
                    IMPORT_CUSTOM_UNIT_RATES: 'POLICYCHANGELOG_IMPORT_CUSTOM_UNIT_RATES',
                    IMPORT_TAGS: 'POLICYCHANGELOG_IMPORT_TAGS',
                    INDIVIDUAL_BUDGET_NOTIFICATION: 'POLICYCHANGELOG_INDIVIDUAL_BUDGET_NOTIFICATION',
                    INVITE_TO_ROOM: 'POLICYCHANGELOG_INVITETOROOM',
                    REMOVE_FROM_ROOM: 'POLICYCHANGELOG_REMOVEFROMROOM',
                    REMOVE_EXPENSIFY_CARD_RULE: 'POLICYCHANGELOG_REMOVE_EXPENSIFY_CARD_RULE',
                    LEAVE_ROOM: 'POLICYCHANGELOG_LEAVEROOM',
                    REPLACE_CATEGORIES: 'POLICYCHANGELOG_REPLACE_CATEGORIES',
                    SET_AUTO_REIMBURSEMENT: 'POLICYCHANGELOG_SET_AUTOREIMBURSEMENT',
                    SET_AUTO_JOIN: 'POLICYCHANGELOG_SET_AUTO_JOIN',
                    SET_CATEGORY_NAME: 'POLICYCHANGELOG_SET_CATEGORY_NAME',
                    SET_CATEGORY_VISIBILITY: 'POLICYCHANGELOG_SET_CATEGORY_VISIBILITY',
                    SHARED_BUDGET_NOTIFICATION: 'POLICYCHANGELOG_SHARED_BUDGET_NOTIFICATION',
                    UPDATE_ACH_ACCOUNT: 'POLICYCHANGELOG_UPDATE_ACH_ACCOUNT',
                    UPDATE_APPROVER_RULE: 'POLICYCHANGELOG_UPDATE_APPROVER_RULE',
                    UPDATE_AUDIT_RATE: 'POLICYCHANGELOG_UPDATE_AUDIT_RATE',
                    UPDATE_AUTO_HARVESTING: 'POLICYCHANGELOG_UPDATE_AUTOHARVESTING',
                    UPDATE_AUTO_REIMBURSEMENT: 'POLICYCHANGELOG_UPDATE_AUTOREIMBURSEMENT',
                    UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED: 'POLICYCHANGELOG_UPDATE_AUTO_PAY_APPROVED_REPORTS_ENABLED',
                    UPDATE_MCC_GROUP_CATEGORY: 'POLICYCHANGELOG_UPDATE_MCC_GROUP_CATEGORY',
                    UPDATE_AUTO_REPORTING_FREQUENCY: 'POLICYCHANGELOG_UPDATE_AUTOREPORTING_FREQUENCY',
                    UPDATE_BUDGET: 'POLICYCHANGELOG_UPDATE_BUDGET',
                    UPDATE_CATEGORY: 'POLICYCHANGELOG_UPDATE_CATEGORY',
                    UPDATE_CATEGORY_TAX_RATE: 'POLICYCHANGELOG_UPDATE_CATEGORY_TAX_RATE',
                    UPDATE_CATEGORIES: 'POLICYCHANGELOG_UPDATE_CATEGORIES',
                    UPDATE_CURRENCY: 'POLICYCHANGELOG_UPDATE_CURRENCY',
                    UPDATE_CUSTOM_UNIT: 'POLICYCHANGELOG_UPDATE_CUSTOM_UNIT',
                    UPDATE_CUSTOM_UNIT_RATE: 'POLICYCHANGELOG_UPDATE_CUSTOM_UNIT_RATE',
                    UPDATE_CUSTOM_UNIT_SUB_RATE: 'POLICYCHANGELOG_UPDATE_CUSTOM_UNIT_SUB_RATE',
                    UPDATE_DEFAULT_BILLABLE: 'POLICYCHANGELOG_UPDATE_DEFAULT_BILLABLE',
                    UPDATE_DEFAULT_REIMBURSABLE: 'POLICYCHANGELOG_UPDATE_DEFAULT_REIMBURSABLE',
                    UPDATE_DEFAULT_TITLE: 'POLICYCHANGELOG_UPDATE_DEFAULT_TITLE',
                    UPDATE_DEFAULT_TITLE_ENFORCED: 'POLICYCHANGELOG_UPDATE_DEFAULT_TITLE_ENFORCED',
                    UPDATE_DISABLED_FIELDS: 'POLICYCHANGELOG_UPDATE_DISABLED_FIELDS',
                    UPDATE_EMPLOYEE: 'POLICYCHANGELOG_UPDATE_EMPLOYEE',
                    UPDATE_EMPLOYEE_DISPLAY_NAME: 'POLICYCHANGELOG_UPDATE_EMPLOYEE_DISPLAY_NAME',
                    UPDATE_EXPENSIFY_CARD_RULE: 'POLICYCHANGELOG_UPDATE_EXPENSIFY_CARD_RULE',
                    UPDATE_FIELD: 'POLICYCHANGELOG_UPDATE_FIELD',
                    UPDATE_ADDRESS: 'POLICYCHANGELOG_UPDATE_ADDRESS',
                    UPDATE_FEATURE_ENABLED: 'POLICYCHANGELOG_UPDATE_FEATURE_ENABLED',
                    UPDATE_IS_ATTENDEE_TRACKING_ENABLED: 'POLICYCHANGELOG_UPDATE_IS_ATTENDEE_TRACKING_ENABLED',
                    UPDATE_REQUIRE_COMPANY_CARDS_ENABLED: 'POLICYCHANGELOG_UPDATE_REQUIRE_COMPANY_CARDS_ENABLED',
                    UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES: 'POLICYCHANGELOG_UPDATE_AUTO_CATEGORIZE_NEW_EXPENSES',
                    UPDATE_REQUIRES_CATEGORY: 'POLICYCHANGELOG_UPDATE_REQUIRES_CATEGORY',
                    UPDATE_REQUIRES_TAG: 'POLICYCHANGELOG_UPDATE_REQUIRES_TAG',
                    UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE: 'POLICYCHANGELOG_UPDATE_GLOBAL_REIMBURSEMENTS_FX_PREFERENCE',
                    UPDATE_DEFAULT_APPROVER: 'POLICYCHANGELOG_UPDATE_DEFAULT_APPROVER',
                    UPDATE_SUBMITS_TO: 'POLICYCHANGELOG_UPDATE_SUBMITS_TO',
                    UPDATE_FORWARDS_TO: 'POLICYCHANGELOG_UPDATE_FORWARDS_TO',
                    UPDATE_OVER_LIMIT_FORWARDS_TO: 'POLICYCHANGELOG_UPDATE_OVER_LIMIT_FORWARDS_TO',
                    UPDATE_APPROVAL_LIMIT: 'POLICYCHANGELOG_UPDATE_APPROVAL_LIMIT',
                    UPDATE_CUSTOM_TAX_NAME: 'POLICYCHANGELOG_UPDATE_CUSTOM_TAX_NAME',
                    UPDATE_CURRENCY_DEFAULT_TAX: 'POLICYCHANGELOG_UPDATE_CURRENCY_DEFAULT_TAX',
                    UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX: 'POLICYCHANGELOG_UPDATE_FOREIGN_CURRENCY_DEFAULT_TAX',
                    UPDATE_INVOICE_COMPANY_NAME: 'POLICYCHANGELOG_UPDATE_INVOICE_COMPANY_NAME',
                    UPDATE_INVOICE_COMPANY_WEBSITE: 'POLICYCHANGELOG_UPDATE_INVOICE_COMPANY_WEBSITE',
                    UPDATE_MANUAL_APPROVAL_THRESHOLD: 'POLICYCHANGELOG_UPDATE_MANUAL_APPROVAL_THRESHOLD',
                    UPDATE_MAX_EXPENSE_AMOUNT: 'POLICYCHANGELOG_UPDATE_MAX_EXPENSE_AMOUNT',
                    UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT: 'POLICYCHANGELOG_UPDATE_MAX_EXPENSE_AMOUNT_NO_RECEIPT',
                    UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT: 'POLICYCHANGELOG_UPDATE_MAX_EXPENSE_AMOUNT_NO_ITEMIZED_RECEIPT',
                    UPDATE_MAX_EXPENSE_AGE: 'POLICYCHANGELOG_UPDATE_MAX_EXPENSE_AGE',
                    UPDATE_MULTIPLE_TAGS_APPROVER_RULES: 'POLICYCHANGELOG_UPDATE_MULTIPLE_TAGS_APPROVER_RULES',
                    UPDATE_NAME: 'POLICYCHANGELOG_UPDATE_NAME',
                    UPDATE_DESCRIPTION: 'POLICYCHANGELOG_UPDATE_DESCRIPTION',
                    UPDATE_RULES_DOCUMENT: 'POLICYCHANGELOG_UPDATE_RULES_DOCUMENT',
                    UPDATE_OWNERSHIP: 'POLICYCHANGELOG_UPDATE_OWNERSHIP',
                    UPDATE_REIMBURSER: 'POLICYCHANGELOG_UPDATE_REIMBURSER',
                    UPDATE_PROHIBITED_EXPENSES: 'POLICYCHANGELOG_UPDATE_PROHIBITED_EXPENSES',
                    UPDATE_COMMUTER_EXCLUSIONS: 'POLICYCHANGELOG_UPDATE_COMMUTER_EXCLUSIONS',
                    UPDATE_POLICY_WORK_ARRANGEMENT: 'POLICYCHANGELOG_UPDATE_POLICY_WORK_ARRANGEMENT',
                    UPDATE_MEMBER_WORK_ARRANGEMENT: 'POLICYCHANGELOG_UPDATE_MEMBER_WORK_ARRANGEMENT',
                    UPDATE_MEMBER_TRAVEL_ACCESS: 'POLICYCHANGELOG_UPDATE_MEMBER_TRAVEL_ACCESS',
                    UPDATE_REIMBURSEMENT_CHOICE: 'POLICYCHANGELOG_UPDATE_REIMBURSEMENT_CHOICE',
                    UPDATE_REIMBURSEMENT_ENABLED: 'POLICYCHANGELOG_UPDATE_REIMBURSEMENT_ENABLED',
                    UPDATE_REPORT_FIELD: 'POLICYCHANGELOG_UPDATE_REPORT_FIELD',
                    UPDATE_TAG: 'POLICYCHANGELOG_UPDATE_TAG',
                    UPDATE_TAG_ENABLED: 'POLICYCHANGELOG_UPDATE_TAG_ENABLED',
                    UPDATE_TAG_LIST: 'POLICYCHANGELOG_UPDATE_TAG_LIST',
                    UPDATE_TAG_LIST_NAME: 'POLICYCHANGELOG_UPDATE_TAG_LIST_NAME',
                    UPDATE_TAG_LIST_REQUIRED: 'POLICYCHANGELOG_UPDATE_TAG_LIST_REQUIRED',
                    UPDATE_TAG_NAME: 'POLICYCHANGELOG_UPDATE_TAG_NAME',
                    UPDATE_TIME_ENABLED: 'POLICYCHANGELOG_UPDATE_TIME_ENABLED',
                    UPDATE_TIME_RATE: 'POLICYCHANGELOG_UPDATE_TIME_RATE',
                    RENAME_CARD_FEED: 'POLICYCHANGELOG_RENAME_CARD_FEED',
                    ASSIGN_COMPANY_CARD: 'POLICYCHANGELOG_ASSIGN_COMPANY_CARD',
                    UNASSIGN_COMPANY_CARD: 'POLICYCHANGELOG_UNASSIGN_COMPANY_CARD',
                    UPDATE_CARD_FEED_LIABILITY: 'POLICYCHANGELOG_UPDATE_CARD_FEED_LIABILITY',
                    UPDATE_CARD_FEED_STATEMENT_PERIOD: 'POLICYCHANGELOG_UPDATE_CARD_FEED_STATEMENT_PERIOD',
                    UPDATE_CARD_FEED_REIMBURSABLE: 'POLICYCHANGELOG_UPDATE_CARD_FEED_REIMBURSABLE',
                    LEAVE_POLICY: 'POLICYCHANGELOG_LEAVE_POLICY',
                    ARCHIVE_POLICY: 'POLICYCHANGELOG_ARCHIVE_POLICY',
                    UNARCHIVE_POLICY: 'POLICYCHANGELOG_UNARCHIVE_POLICY',
                    CORPORATE_UPGRADE: 'POLICYCHANGELOG_CORPORATE_UPGRADE',
                    CORPORATE_FORCE_UPGRADE: 'POLICYCHANGELOG_CORPORATE_FORCE_UPGRADE',
                    TEAM_DOWNGRADE: 'POLICYCHANGELOG_TEAM_DOWNGRADE',
                    COPY_OVERVIEW: 'POLICYCHANGELOG_COPY_OVERVIEW',
                    COPY_CURRENCY: 'POLICYCHANGELOG_COPY_CURRENCY',
                    COPY_EMPLOYEES: 'POLICYCHANGELOG_COPY_EMPLOYEES',
                    COPY_REPORT_FIELDS: 'POLICYCHANGELOG_COPY_REPORT_FIELDS',
                    COPY_ACCOUNTING: 'POLICYCHANGELOG_COPY_ACCOUNTING',
                    COPY_RECEIPT_PARTNERS: 'POLICYCHANGELOG_COPY_RECEIPT_PARTNERS',
                    COPY_HR: 'POLICYCHANGELOG_COPY_HR',
                    COPY_CATEGORIES: 'POLICYCHANGELOG_COPY_CATEGORIES',
                    COPY_TAGS: 'POLICYCHANGELOG_COPY_TAGS',
                    COPY_TAXES: 'POLICYCHANGELOG_COPY_TAXES',
                    COPY_TIME_TRACKING: 'POLICYCHANGELOG_COPY_TIME_TRACKING',
                    COPY_WORKFLOWS: 'POLICYCHANGELOG_COPY_WORKFLOWS',
                    COPY_RULES: 'POLICYCHANGELOG_COPY_RULES',
                    COPY_CODING_RULES: 'POLICYCHANGELOG_COPY_CODING_RULES',
                    COPY_DISTANCE: 'POLICYCHANGELOG_COPY_DISTANCE',
                    COPY_PER_DIEM: 'POLICYCHANGELOG_COPY_PER_DIEM',
                    COPY_INVOICES: 'POLICYCHANGELOG_COPY_INVOICES',
                    COPY_TRAVEL: 'POLICYCHANGELOG_COPY_TRAVEL',
                },
                RECEIPT_SCAN_FAILED: 'RECEIPTSCANFAILED',
                RESOLVED_DUPLICATES: 'RESOLVEDDUPLICATES',
                ROOM_CHANGE_LOG: {
                    INVITE_TO_ROOM: 'INVITETOROOM',
                    REMOVE_FROM_ROOM: 'REMOVEFROMROOM',
                    LEAVE_ROOM: 'LEAVEROOM',
                    UPDATE_ROOM_DESCRIPTION: 'UPDATEROOMDESCRIPTION',
                    UPDATE_ROOM_AVATAR: 'UPDATEROOMAVATAR',
                },
                REJECTEDTRANSACTION_THREAD: 'REJECTEDTRANSACTION_THREAD',
                REJECTED_TRANSACTION_MARKASRESOLVED: 'REJECTEDTRANSACTIONMARKASRESOLVED',
            },
            THREAD_DISABLED: ['CREATED'],
            ACTION_VISIBLE_THRESHOLD: 250,
            AUTOSCROLL_TO_TOP_THRESHOLD: 250,
            LINKED_MESSAGE_OFFSET: 40,
            MAX_GROUPING_TIME: 300000,
            MAX_SYSTEM_MESSAGE_COLLAPSE_TIME: 24 * 60 * 60 * 1000,
        },
        // Matches the backend's WORKFLOW_ACTIONS list
        get WORKFLOW_ACTIONS() {
            return [
                this.ACTIONS.TYPE.SUBMITTED,
                this.ACTIONS.TYPE.SUBMITTED_AND_CLOSED,
                this.ACTIONS.TYPE.APPROVED,
                this.ACTIONS.TYPE.UNAPPROVED,
                this.ACTIONS.TYPE.REJECTED,
                this.ACTIONS.TYPE.REJECTED_TO_SUBMITTER,
                this.ACTIONS.TYPE.RETRACTED,
                this.ACTIONS.TYPE.CLOSED,
                this.ACTIONS.TYPE.REOPENED,
                this.ACTIONS.TYPE.FORWARDED,
                this.ACTIONS.TYPE.TAKE_CONTROL,
                this.ACTIONS.TYPE.REROUTE,
                this.ACTIONS.TYPE.REASSIGN_APPROVER,
            ] as const;
        },
        CANCEL_PAYMENT_REASONS: {
            ADMIN: 'CANCEL_REASON_ADMIN',
            USER: 'CANCEL_REASON_USER',
            PAYMENT_FAILED: 'CANCEL_REASON_PAYMENT_FAILED',
        },
        ACTIONABLE_MENTION_WHISPER_RESOLUTION: {
            INVITE: 'invited',
            INVITE_TO_SUBMIT_EXPENSE: 'inviteToSubmitExpense',
            NOTHING: 'nothing',
        },
        ACTIONABLE_MENTION_INVITE_TO_SUBMIT_EXPENSE_CONFIRM_WHISPER: {
            DONE: 'done',
        },
        ACTIONABLE_TRACK_EXPENSE_WHISPER_RESOLUTION: {
            NOTHING: 'nothing',
        },
        ACTIONABLE_REPORT_MENTION_WHISPER_RESOLUTION: {
            CREATE: 'created',
            NOTHING: 'nothing',
        },
        ACTIONABLE_MENTION_JOIN_WORKSPACE_RESOLUTION: {
            ACCEPT: 'accept',
            DECLINE: 'decline',
        },
        ARCHIVE_REASON: {
            DEFAULT: 'default',
            ACCOUNT_CLOSED: 'accountClosed',
            ACCOUNT_MERGED: 'accountMerged',
            REMOVED_FROM_POLICY: 'removedFromPolicy',
            POLICY_DELETED: 'policyDeleted',
            POLICY_ARCHIVED: 'policyArchived',
            INVOICE_RECEIVER_POLICY_DELETED: 'invoiceReceiverPolicyDeleted',
            BOOKING_END_DATE_HAS_PASSED: 'bookingEndDateHasPassed',
        },
        MESSAGE: {
            TYPE: {
                COMMENT: 'COMMENT',
                TEXT: 'TEXT',
            },
        },
        TYPE: {
            CHAT: 'chat',
            EXPENSE: 'expense',
            BILL: 'bill',
            IOU: 'iou',
            TASK: 'task',
            SUPPORT_TICKET: 'supportTicket',
            INVOICE: 'invoice',
        },
        UNSUPPORTED_TYPE: {
            PAYCHECK: 'paycheck',
        },
        CHAT_TYPE: chatTypes,
        WORKSPACE_CHAT_ROOMS: {
            ANNOUNCE: '#announce',
            ADMINS: '#admins',
        },
        STATE_NUM: {
            OPEN: 0,
            SUBMITTED: 1,
            APPROVED: 2,
            BILLING: 3,
            AUTOREIMBURSED: 6,
        },
        STATUS_NUM: {
            OPEN: 0,
            SUBMITTED: 1,
            CLOSED: 2,
            APPROVED: 3,
            REIMBURSED: 4,
        },
        NOTIFICATION_PREFERENCE: {
            MUTE: 'mute',
            DAILY: 'daily',
            ALWAYS: 'always',
            HIDDEN: 'hidden',
        },
        // Options for which room members can post
        WRITE_CAPABILITIES: {
            ALL: 'all',
            ADMINS: 'admins',
        },
        VISIBILITY: {
            PUBLIC: 'public',
            PUBLIC_ANNOUNCE: 'public_announce',
            PRIVATE: 'private',
            RESTRICTED: 'restricted',
        },
        RESERVED_ROOM_NAMES: ['#admins', '#announce'],
        MAX_PREVIEW_AVATARS: 4,
        TRANSACTION_PREVIEW: {
            CAROUSEL: {
                MIN_WIDE_WIDTH: 303,
                WIDE_HEIGHT: 269,
                MIN_NARROW_WIDTH: 256,
            },
        },
        CAROUSEL_MAX_WIDTH_WIDE: 680,
        LAST_MESSAGE_TEXT_MAX_LENGTH: 200,
        MIN_LENGTH_LAST_MESSAGE_WITH_ELLIPSIS: 20,
        OWNER_EMAIL_FAKE: '__FAKE__',
        OWNER_ACCOUNT_ID_FAKE: 0,
        DEFAULT_REPORT_NAME: 'Chat Report',
        // Not translated because default report names are not translated on the backend (matches Expensify Classic behavior)
        DEFAULT_EXPENSE_REPORT_NAME: 'New Report',
        // Auth names a new invoice with this prefix and its short reportID, so the optimistic name matches the server
        DEFAULT_INVOICE_REPORT_NAME_PREFIX: 'Invoice #',
        PERMISSIONS: {
            READ: 'read',
            COMMENT: 'comment',
            WRITE: 'write',
            SHARE: 'share',
            OWN: 'own',
            AUDITOR: 'auditor',
        },
        INVOICE_RECEIVER_TYPE: {
            INDIVIDUAL: 'individual',
            BUSINESS: 'policy',
        },
        EXPORT_OPTIONS: {
            EXPORT_TO_INTEGRATION: 'exportToIntegration',
            MARK_AS_EXPORTED: 'markAsExported',
            DOWNLOAD_CSV: 'downloadCSV',
            REPORT_LEVEL_EXPORT: 'report_level_export',
            EXPENSE_LEVEL_EXPORT: 'detailed_export',
            MULTIPLE_TAX_EXPORT: 'multiple_tax_export',
            RECONCILIATION_ALL_EXPENSES: 'reconciliation_all_expenses',
        },
        EXPORT_OPTION_LABELS: {
            REPORT_LEVEL_EXPORT: 'All Data - Report Level Export',
            EXPENSE_LEVEL_EXPORT: 'All Data - Expense Level Export',
            MULTIPLE_TAX_EXPORT: 'Canadian Multiple Tax Export',
            RECONCILIATION_ALL_EXPENSES: 'Reconciliation - All Expenses',
            DEFAULT_CSV: 'Default CSV',
        },
        ROOM_MEMBERS_BULK_ACTION_TYPES: {
            REMOVE: 'remove',
        },
        MOVE_TYPE: {
            FROM: 'from',
            TO: 'to',
        },
    },
    EXPORT_TEMPLATE_TYPES: {
        INTEGRATIONS: 'integrations',
        IN_APP: 'in-app',
    },
    EXPORT_TEMPLATE: 'exportTemplate',
    NEXT_STEP: {
        MESSAGE_KEY: {
            WAITING_TO_ADD_TRANSACTIONS: 'waitingToAddTransactions',
            WAITING_TO_SUBMIT: 'waitingToSubmit',
            WAITING_TO_MARK_AS_DONE: 'waitingToMarkAsDone',
            NO_FURTHER_ACTION: 'noFurtherAction',
            WAITING_FOR_SUBMITTER_ACCOUNT: 'waitingForSubmitterAccount',
            WAITING_FOR_AUTOMATIC_SUBMIT: 'waitingForAutomaticSubmit',
            WAITING_TO_FIX_ISSUES: 'waitingToFixIssues',
            WAITING_TO_APPROVE: 'waitingToApprove',
            WAITING_TO_PAY: 'waitingToPay',
            WAITING_FOR_PAYMENT: 'waitingForPayment',
            WAITING_FOR_CANCELLED_REIMBURSEMENT: 'waitingForCancelledReimbursement',
            WAITING_FOR_PAYMENT_REVIEW: 'waitingForPaymentReview',
            WAITING_TO_EXPORT: 'waitingToExport',
            SUBMITTING_TO_SELF: 'submittingToSelf',
            REJECTED_REPORT: 'rejectedReport',
            CHANGE_WORKSPACE: 'changeWorkspace',
            APPROVE_ONLY_SUBMIT_BLOCKED: 'approveOnlySubmitBlocked',
            STRICT_POLICY_RULE_VIOLATIONS: 'strictPolicyRuleViolations',
            DYNAMIC_EXTERNAL_WORKFLOW_SUBMIT_ERROR: 'dynamicExternalWorkflowSubmitError',
            DYNAMIC_EXTERNAL_WORKFLOW_APPROVE_ERROR: 'dynamicExternalWorkflowApproveError',
            DYNAMIC_EXTERNAL_WORKFLOW_OFFLINE: 'dynamicExternalWorkflowOffline',
        },
        AUTO_EXPORT_MESSAGE_KEY: {
            EXPORTS_AFTER_FINAL_APPROVAL: 'exportsAfterFinalApproval',
            REIMBURSABLE_EXPORTS_WHEN_PAID: 'outOfPocketExportsWhenPaid',
        },
        ICONS: {
            HOURGLASS: 'hourglass',
            CHECKMARK: 'checkmark',
            STOPWATCH: 'stopwatch',
            BOX: 'box',
            DOT_INDICATOR: 'dotIndicator',
        },

        ETA_KEY: {
            SHORTLY: 'shortly',
            TODAY: 'today',
            END_OF_WEEK: 'endOfWeek',
            SEMI_MONTHLY: 'semiMonthly',
            LAST_BUSINESS_DAY_OF_MONTH: 'lastBusinessDayOfMonth',
            LAST_DAY_OF_MONTH: 'lastDayOfMonth',
            END_OF_TRIP: 'endOfTrip',
        },
        ETA_TYPE: {
            KEY: 'key',
            DATE_TIME: 'dateTime',
        },
        ACTOR_TYPE: {
            CURRENT_USER: 'currentUser',
            OTHER_USER: 'otherUser',
            UNSPECIFIED_ADMIN: 'unspecifiedAdmin',
        },
    },
    REPORT_LAYOUT: {
        SINGLE_EXPENSE_VIEW: {
            EXPENSE: 'expense',
            TABLE: 'table',
        },
        GROUP_BY: {
            CATEGORY: 'mcc',
            TAG: 'tag',
        },
        LAYOUT_OPTION: {
            DETAILED: 'detailed',
            MATRIX: 'matrix',
        },
    } as const,
    UNREPORTED_EXPENSES_PAGE_SIZE: 50,
    OUTSTANDING_REPORTS_PAGE_SIZE: 50,
    COMPOSER: {
        NATIVE_ID: 'composer',
        MAX_LINES: 16,
        MAX_LINES_SMALL_SCREEN: 6,
        MAX_LINES_LANDSCAPE_MODE: 2,
        // The minimum height needed to enable the full screen composer
        FULL_COMPOSER_MIN_HEIGHT: 60,
        // Max number of animation frames to wait for the composer's clearWorklet ref to re-attach before giving up.
        // The composer lives on an RNSScreen that react-native-screens freezes while another screen (e.g. the
        // attachment preview) is on top, so its imperative handle can be briefly missing right after navigating back.
        CLEAR_WORKLET_MAX_RETRIES: 60,
        /**
         * TestIDs for the main report composer vs inline message editor (E2E / integration tests only).
         * See tests/ui/ReportActionMessageEditLayoutTest.tsx
         */
        TEST_ID: {
            REPORT_ACTION_COMPOSE: 'reportActionCompose',
            DRAFT_MESSAGE_ACTION_ROW: 'reportActionCompose_draftMessageActionRow',
            EDITING_MESSAGE_ACTION_ROW: 'reportActionCompose_editingMessageActionRow',
            REPORT_ACTION_ITEM_MESSAGE_EDIT: 'reportActionItemMessageEdit',
            MESSAGE_EDIT_CANCEL_MAIN_COMPOSER: 'messageEditCancel_mainComposer',
            MESSAGE_EDIT_CANCEL_INLINE: 'messageEditCancel_inlineMessageEdit',
        },
    },
    MODAL: {
        MODAL_TYPE: {
            CONFIRM: 'confirm',
            CENTERED: 'centered',
            CENTERED_SWIPEABLE_TO_RIGHT: 'centered_swipable_to_right',
            CENTERED_UNSWIPEABLE: 'centered_unswipeable',
            CENTERED_SMALL: 'centered_small',
            BOTTOM_DOCKED: 'bottom_docked',
            POPOVER: 'popover',
            RIGHT_DOCKED: 'right_docked',
            FULLSCREEN: 'fullscreen',
        },
        ANCHOR_ORIGIN_VERTICAL: {
            TOP: 'top',
            CENTER: 'center',
            BOTTOM: 'bottom',
        },
        ANCHOR_ORIGIN_HORIZONTAL: {
            LEFT: 'left',
            CENTER: 'center',
            RIGHT: 'right',
        },
        POPOVER_MENU_PADDING: 8,
        RESTORE_FOCUS_TYPE: {
            DEFAULT: 'default',
            DELETE: 'delete',
            PRESERVE: 'preserve',
        },
        ANIMATION_TIMING: {
            DEFAULT_IN: ANIMATION_TIMING_DEFAULT_IN,
            DEFAULT_OUT: ANIMATION_TIMING_DEFAULT_OUT,
            DEFAULT_RIGHT_DOCKED_IOS_IN: ANIMATION_TIMING_DEFAULT_RIGHT_DOCKED_IOS_IN,
            DEFAULT_RIGHT_DOCKED_IOS_OUT: ANIMATION_TIMING_DEFAULT_RIGHT_DOCKED_IOS_OUT,
            FAB_IN: ANIMATION_TIMING_FAB_IN,
            FAB_OUT: ANIMATION_TIMING_FAB_OUT,
            RHP_DURATION_IN_WEB: 150,
            RHP_DURATION_OUT_WEB: 100,
            CENTERED_DURATION_IN_WEB: 120,
            CENTERED_DURATION_OUT_WEB: 80,
            NARROW_SLIDE_DURATION_IN_WEB: 300,
            NARROW_SLIDE_DURATION_OUT_WEB: 200,
        },
        RHP_ENTER_OFFSET_PX_WEB: 60,
    },
    FAB_MENU_ITEM_IDS: {
        QUICK_ACTION: 'quick-action',
        EXPENSE: 'expense',
        TRACK_DISTANCE: 'track-distance',
        CREATE_REPORT: 'create-report',
        CREATE_BILL: 'create-bill',
        NEW_CHAT: 'new-chat',
        INVOICE: 'invoice',
        TRAVEL: 'travel',
        NEW_WORKSPACE: 'new-workspace',
    },
    TIMING: {
        SHOW_LOADING_SPINNER_DEBOUNCE_TIME: 250,
        TODO_COUNTS_SETTLE_WAIT: 150,
        TODO_COUNTS_SETTLE_MAX_WAIT: 1000,
        STALE_PENDING_CREATION_ROUTE_TIMEOUT: 15000,
        TEST_TOOLS_MODAL_THROTTLE_TIME: 800,
        TOOLTIP_SENSE: 1000,
        COMMENT_LENGTH_DEBOUNCE_TIME: 1500,
        DRAFT_SAVE_DEBOUNCE_TIME: 1000,
        SEARCH_OPTION_LIST_DEBOUNCE_TIME: 300,
        ACCESSIBILITY_ANNOUNCEMENT_DEBOUNCE_TIME: 1000,
        SUGGESTION_DEBOUNCE_TIME: 100,
        /** How long the cursor has to rest on an advanced filter row before its content may derive the contact list */
        SEARCH_FILTER_HOVER_INTENT_DELAY: 30,
        RESIZE_DEBOUNCE_TIME: 100,
        /** Native rotation animations can finish laying out safe-area insets and lists after the initial resize debounce */
        ORIENTATION_SETTLE_DELAY_MS: 400,
        UNREAD_UPDATE_DEBOUNCE_TIME: 300,
        USE_DEBOUNCED_STATE_DELAY: 300,
        LIST_SCROLLING_DEBOUNCE_TIME: 200,
        LOCATION_UPDATE_INTERVAL: 5000,
        PLAY_SOUND_MESSAGE_DEBOUNCE_TIME: 500,
        NOTIFY_NEW_ACTION_DELAY: 700,
        SKELETON_ANIMATION_SPEED: 3,
        SHOW_HOVER_PREVIEW_DELAY: 270,
        SHOW_HOVER_PREVIEW_ANIMATION_DURATION: 250,
        ACTIVITY_INDICATOR_TIMEOUT: 10000,
        /** A load that started but has sent no progress event for this long is stalled (see useImageLoadStall) */
        IMAGE_LOAD_STALL_TIMEOUT: 15000,
        /** Budget for a load with no progress events at all (web <img>, no Content-Length): a ceiling, not a failure claim */
        IMAGE_LOAD_CEILING_TIMEOUT: 10000,
        GET_INITIAL_URL_TIMEOUT: 10000,
        MIN_SMOOTH_SCROLL_EVENT_THROTTLE: 16,
    },
    TELEMETRY: {
        CONTEXT_FULLSTORY: 'Fullstory',
        CONTEXT_MEMORY: 'Memory',
        CONTEXT_POLICIES: 'Policies',
        CONTEXT_NEWDOT_SCREEN: 'NewDot Screen',
        FRAME_DROPS: {
            // How often the recorded context timeline is matched against the native frame delay store. Both native stores keep
            // delayed frames for 5+ minutes (Android: 5 min / 3600 frames, iOS: 500 s), so this must stay well below that.
            FLUSH_INTERVAL_MS: 30_000,
            // A flush waits for the JS thread to be idle, but not longer than this.
            IDLE_FLUSH_TIMEOUT_MS: 5_000,
            // Share of app launches that measure frame drops. Sentry metrics are billed by volume, and a ranking of
            // interactions needs thousands of sessions, not all of them. Starts low and goes up once the real volume is known.
            SESSION_SAMPLE_RATE: 0.05,
            // Frame metrics reach the native store asynchronously, so the newest part of the timeline is left for the next flush.
            SETTLE_MS: 1_000,
            // Aggregates are sent this often, and whenever the app goes to the background.
            REPORT_INTERVAL_MS: 5 * 60_000,
            // How long after a press its frames are attributed to it (the same idle window Sentry uses for ui.action spans).
            PRESS_WINDOW_MS: 1_000,
            // Text changes less than this far apart count as one typing interaction, which ends this long after the last change.
            TYPING_WINDOW_MS: 1_000,
            // A list counts as scrolling until it sends no scroll event for this long (the same delay useScrollEventEmitter uses).
            SCROLL_END_DELAY_MS: 250,
            // Upper bound of native queries per flush. On iOS each one runs on the UI thread (a sub-millisecond lookup), so a
            // very busy window must not turn into a long burst of them. Delay that can't be split within the budget is
            // reported as unattributed. 20 resolved every press and scroll of a dense post-launch window on a simulator.
            MAX_QUERIES_PER_FLUSH: 20,
            // A native query that doesn't answer within this time counts as unmeasured, so a stuck query can't stall the monitor.
            QUERY_TIMEOUT_MS: 2_000,
            // Flushes wait while the user scrolls or presses, but not longer than this.
            MAX_FLUSH_DEFER_MS: 90_000,
            // After this many flushes in a row without native frame data, frame tracking isn't running and the monitor stops.
            MAX_UNMEASURED_FLUSHES: 3,
            // Upper bound of timeline events kept between flushes, so a runaway caller can't grow memory.
            MAX_EVENTS: 500,
            // Upper bound of distinct contexts per report. The rest is reported as "overflow".
            MAX_AGGREGATES: 100,
            // Delay left over after splitting below this is floating point error from deriving halves by subtraction,
            // not delay that went unresolved, so it doesn't create an "unattributed" entry.
            MIN_UNATTRIBUTED_DELAY_SECONDS: 0.001,
            // An interval that was never closed (a lost scroll end, a request that never settled) stops owning frames after this long.
            MAX_OPEN_INTERVAL_MS: 60_000,
            // A screen change is backdated to the navigation action that caused it, if the action was at most this long ago.
            MAX_NAVIGATION_START_AGE_MS: 2_000,
            MAX_LABEL_LENGTH: 64,
            // Operations listed in the concurrent_operations attribute, the rest are only counted as "+N".
            MAX_CONCURRENT_OPERATIONS: 5,
            // Requests that only carry telemetry, so they'd only hide the operation that is actually running.
            IGNORED_COMMANDS: ['Log'],
            NONE: 'none',
            UNATTRIBUTED: 'unattributed',
            OVERFLOW: 'overflow',
            MODAL: 'modal',
            STARTUP: 'startup',
            INTERACTION_SCROLL: 'scroll',
            INTERACTION_UNLABELED_PRESS: 'press',
            INTERACTION_TYPING: 'typing',
            OPERATION_API_PREFIX: 'api.',
            OPERATION_PUSHER: 'pusher',
            // Queued responses are applied together once the request queue is empty, so they aren't split by command.
            OPERATION_QUEUED_UPDATES: 'api.queued_updates',
            METRIC_ACTIVE_TIME: 'ui.frame_drops.active_time',
            METRIC_FRAME_DELAY: 'ui.frame_drops.frame_delay',
            METRIC_LONG_TASK_TIME: 'ui.frame_drops.long_task_time',
            METRIC_LONG_TASK_COUNT: 'ui.frame_drops.long_task_count',
            METRIC_INTERACTION_DELAY: 'ui.frame_drops.interaction_delay',
            ATTRIBUTE_SCREEN: 'screen',
            ATTRIBUTE_INTERACTION: 'interaction',
            ATTRIBUTE_OPERATION: 'operation',
            ATTRIBUTE_ACTIVE_SPAN: 'active_span',
            ATTRIBUTE_CONCURRENT_OPERATIONS: 'concurrent_operations',
            ATTRIBUTE_PLATFORM: 'platform',
            ATTRIBUTE_DEVICE_TIER: 'device_tier',
            // Total RAM thresholds of the device tier (see getDeviceTier). The OS reports less than the nominal size, so a 4 GB phone is
            // medium and a 6 GB phone is high.
            DEVICE_TIER_MEDIUM_MIN_MEMORY_BYTES: 3.5 * 1024 ** 3,
            DEVICE_TIER_HIGH_MIN_MEMORY_BYTES: 5.5 * 1024 ** 3,
            DEVICE_TIER: {
                LOW: 'low',
                MEDIUM: 'medium',
                HIGH: 'high',
                UNKNOWN: 'unknown',
            },
        },
        // Breadcrumb names
        BREADCRUMB_CATEGORY_MEMORY: 'system.memory',
        BREADCRUMB_CATEGORY_MFA: 'mfa',
        BREADCRUMB_CATEGORY_3DS_NAVIGATION: '3ds.navigation',
        BREADCRUMB_CATEGORY_3DS_AUTHORIZE: '3ds.authorize',
        BREADCRUMB_CATEGORY_FRAUD_REVIEW_NAVIGATION: 'fraudReview.navigation',
        BREADCRUMB_CATEGORY_FRAUD_REVIEW_SCREEN: 'fraudReview.screen',
        BREADCRUMB_CATEGORY_SAML_AUTH_SESSION: 'saml.auth_session',
        BREADCRUMB_CATEGORY_BOOTSPLASH_FLOW: 'bootsplash.flow',
        BREADCRUMB_CATEGORY_MODULE_INIT: 'module.init',
        BREADCRUMB_CATEGORY_SCRIPT_LOAD: 'script.load',
        BREADCRUMB_MEMORY_PERIODIC: 'Periodic memory check',
        BREADCRUMB_MEMORY_FOREGROUND: 'App foreground - memory check',
        TAGS: {
            APP_BLOCKING: 'app_blocking',
            ACTIVE_POLICY: 'active_policy_id',
            POLICIES_COUNT: 'policies_count',
            REPORTS_COUNT: 'reports_count',
            PERSONAL_DETAILS_COUNT: 'personal_details_count',
            TRANSACTIONS_COUNT: 'transactions_count',
            DB_SIZE: 'db_size',
            USER_ROLE: 'user_role',
            NUDGE_MIGRATION_COHORT: 'nudge_migration_cohort',
            AUTHENTICATION_FUNCTION: 'authentication_function',
            AUTHENTICATION_ERROR_TYPE: 'authentication_error_type',
            AUTHENTICATION_JSON_CODE: 'authentication_json_code',
            EXPENSE_ERROR_TYPE: 'expense_error_type',
            EXPENSE_ERROR_SOURCE: 'expense_error_source',
            EXPENSE_IS_REQUEST_PENDING: 'expense_is_request_pending',
            EXPENSE_HAS_RECEIPT: 'expense_has_receipt',
            EXPENSE_COMMAND: 'expense_command',
            EXPENSE_JSON_CODE: 'expense_json_code',
            EXPENSE_ERROR_UUID: 'expense_error_uuid',
            MFA_SCENARIO: 'mfa_scenario',
            MFA_ERROR_REASON: 'mfa_error_reason',
            MFA_RECOVERY_ATTEMPTS: 'mfa_recovery_attempts',
            BUILD_TYPE: 'build_type',
            /** Written by Sentry's `thirdPartyErrorFilterIntegration` on events whose every frame is foreign to our bundle, read by the noise filters. */
            THIRD_PARTY_CODE: 'third_party_code',
            TEST_CRASH: 'test_crash',
        },
        EXPENSE_ERROR_TYPE: {
            REPORT_CREATION_FAILED: 'report_creation_failed',
            TRANSACTION_MISSING: 'transaction_missing',
            API_ERROR: 'api_error',
            OPEN_REPORT_FAILED: 'open_report_failed',
        },
        EXPENSE_ERROR_SOURCE: {
            TRANSACTION: 'transaction',
            REPORT_ACTION: 'report_action',
            REPORT_CREATION: 'report_creation',
            API_RESPONSE: 'api_response',
        },
        DB_SIZE_SOURCE: {
            SQLITE: 'sqlite',
            INDEXED_DB: 'indexed_db',
            UNAVAILABLE: 'unavailable',
        },
        // Numeric prefix keeps Sentry's alphabetical sort in size order
        SIZE_TIER: {
            SMALL: '1-small',
            MEDIUM: '2-medium',
            LARGE: '3-large',
            XLARGE: '4-xlarge',
        },
        BUILD_TYPE_HYBRID_APP: 'hybrid_app',
        BUILD_TYPE_STANDALONE: 'standalone',
        // Span names
        SPAN_OPEN_REPORT: 'ManualOpenReport',
        SPAN_APP_STARTUP: 'ManualAppStartup',
        SPAN_APP_STARTUP_NETWORK_REQUEST: 'ManualAppStartupNetworkRequest',
        /** Phases of the OpenApp/ReconnectApp data load. */
        SPAN_STARTUP_DATA: {
            WAIT: 'StartupData.Wait',
            DOWNLOAD: 'StartupData.Download',
            APPLY: 'StartupData.Apply',
            RENDER: 'StartupData.Render',
        },
        /** Phases of the Search data load. Deliberately separate span names from SPAN_STARTUP_DATA so each metric keeps its own history in Sentry. */
        SPAN_SEARCH_DATA: {
            QUEUE: 'SearchData.Queue',
            WAIT: 'SearchData.Wait',
            DOWNLOAD: 'SearchData.Download',
            APPLY: 'SearchData.Apply',
        },
        SPAN_NAVIGATE_TO_REPORTS: 'ManualNavigateToReports',
        SPAN_NAVIGATE_TO_REPORTS_FIRST_PAINT: 'ManualNavigateToReportsFirstPaint',
        SPAN_NAVIGATE_TO_REPORTS_CONTENT_LOAD: 'ManualNavigateToReportsContentLoad',
        SPAN_NAVIGATE_TO_INBOX_TAB: 'ManualNavigateToInboxTab',
        /** From a tap on the Insights tab until the dashboard shows its charts or a confirmed empty state. */
        SPAN_NAVIGATE_TO_INSIGHTS_TAB: 'ManualNavigateToInsightsTab',
        /** From a dashboard or filter selection until the dashboard shows its charts or a confirmed empty state. */
        SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD: 'Insights.DashboardContentLoad',
        /** From the idle Spend tab preload until its first content is on screen, the background cost the preload adds. */
        SPAN_PRELOAD_SEARCH_TAB: 'ManualPreloadSearchTab',
        SPAN_OD_ND_TRANSITION: 'ManualOdNdTransition',
        SPAN_OD_ND_TRANSITION_LOGGED_OUT: 'ManualOdNdTransitionLoggedOut',
        SPAN_OPEN_SEARCH_ROUTER: 'ManualOpenSearchRouter',
        SPAN_SEARCH_ROUTER_MODAL_CLOSE_WAIT: 'SearchRouter.ModalCloseWait',
        SPAN_SEARCH_ROUTER_LIST_RENDER: 'SearchRouter.ListRender',
        SPAN_SEARCH_PAGE_VISIBLE: 'ManualOpenSearchRouterPageVisible',
        SPAN_SEARCH_ROUTER_QUERY: 'ManualSearchRouterQuery',
        SEARCH_ROUTER_QUERY_CANCEL_REASON: {
            SUPERSEDED: 'superseded',
            CLEARED: 'cleared',
            CLOSED: 'closed',
            UNMOUNTED: 'unmounted',
            LIST_MOUNT: 'list_mount',
            TIMED_OUT: 'timed_out',
            OPTIONS_NOT_READY: 'options_not_ready',
        },
        SEARCH_ROUTER_QUERY_LENGTH_BUCKET: {
            EMPTY: '0-empty',
            SHORT: '1-short',
            MEDIUM: '2-medium',
            LONG: '3-long',
            VERY_LONG: '4-very-long',
        },
        SEARCH_ROUTER_QUERY_AUTOCOMPLETE_KEY: {
            NONE: 'none',
        },
        SEARCH_ROUTER_MAX_MEASURED_QUERIES_PER_OPEN: 5,
        SEARCH_ROUTER_QUERY_MAX_DURATION_MS: 10_000,
        SPAN_OPEN_CREATE_EXPENSE: 'ManualOpenCreateExpense',
        SPAN_OPEN_MEMBER_CATEGORY_VISIBILITY: 'ManualOpenMemberCategoryVisibility',
        SPAN_OPEN_MEMBER_TAG_VISIBILITY: 'ManualOpenMemberTagVisibility',
        SPAN_OPEN_CATEGORY_VISIBLE_TO: 'ManualOpenCategoryVisibleTo',
        SPAN_OPEN_INVITE_CATEGORY_VISIBILITY: 'ManualOpenInviteCategoryVisibility',
        SPAN_OPEN_CATEGORY_PICKER: 'ManualOpenCategoryPicker',
        SPAN_SHARE_EXTENSION_OPEN_SUBMIT_FLOW: 'ShareExtensionOpenSubmitFlow',
        SPAN_CAMERA_INIT: 'ManualCameraInit',
        SPAN_ENTRY_TO_SCAN: 'ManualEntryToScan',
        SPAN_ENTRY_TO_SCAN_NAVIGATION: 'ManualEntryToScanNavigation',
        SPAN_ENTRY_TO_SCAN_READY: 'ManualEntryToScanReady',
        SPAN_SHUTTER_TO_CONFIRMATION: 'ManualShutterToConfirmation',
        SPAN_RECEIPT_CAPTURE: 'ManualReceiptCapture',
        SPAN_RECEIPT_AUTO_CAPTURE_PENDING: 'ManualReceiptAutoCapturePending',
        SPAN_RECEIPT_PREPARE: 'ManualReceiptPrepare',
        SPAN_RECEIPT_UPGRADE: 'ManualReceiptUpgrade',
        SPAN_RECEIPT_ENHANCE: 'ManualReceiptEnhance',
        SPAN_SCAN_PROCESS_AND_NAVIGATE: 'ManualScanProcessAndNavigate',
        SPAN_CONFIRMATION_MOUNT: 'ManualConfirmationMount',
        SPAN_CONFIRMATION_LIST_READY: 'ManualConfirmationListReady',
        SPAN_CONFIRMATION_RECEIPT_LOAD: 'ManualConfirmationReceiptLoad',
        SPAN_SUBMIT_EXPENSE: 'ManualCreateExpenseSubmit',
        SPAN_SUBMIT_TO_DESTINATION_VISIBLE: 'ManualSubmitToDestinationVisible',
        SPAN_EXPENSE_SERVER_RESPONSE: 'ManualCreateExpenseServerResponse',
        SPAN_RECONNECT_SERVER_RESPONSE: 'ManualReconnectServerResponse',
        SPAN_GEOLOCATION_WAIT: 'ManualGeolocationWait',
        SPAN_SEND_MESSAGE_VISIBLE: 'ManualSendMessageVisible',
        SPAN_SEND_MESSAGE_PHASE: {
            PROPAGATE: 'ManualSendMessagePropagate',
            POST_COMMIT: 'ManualSendMessagePostCommit',
        },
        SPAN_NOT_FOUND_PAGE: 'ManualNotFoundPage',
        SPAN_ODOMETER_TO_CONFIRMATION: 'ManualOdometerToConfirmation',
        SPAN_ODOMETER_IMAGE_STITCH: 'ManualOdometerImageStitch',
        SPAN_ODOMETER_IMAGE_CAPTURE: 'ManualOdometerImageCapture',
        SPAN_NAVIGATION_ROOT_READY: 'NavigationRootReady',
        SPAN_BOOTSPLASH: {
            ROOT: 'BootsplashVisible',
            ONYX: 'BootsplashVisibleOnyx',
            ONYX_MIGRATIONS: 'BootsplashVisibleOnyxMigrations',
            ONYX_READY: 'BootsplashVisibleOnyxReady',
            PUBLIC_ROOM_CHECK: 'BootsplashVisiblePublicRoomCheck',
            PUBLIC_ROOM_API: 'BootsplashVisiblePublicRoomAPI',
            NAVIGATION: 'BootsplashVisibleNavigation',
            LOCALE: 'BootsplashVisibleLocale',
            DEEP_LINK: 'BootsplashVisibleDeepLink',
            SPLASH_HIDER: 'BootsplashVisibleHider',
        },
        SPAN_LOCALE: {
            ROOT: 'BootsplashVisibleLocale',
            TRANSLATIONS_LOAD: 'LocaleTranslationsLoad',
            EMOJI_IMPORT: 'LocaleEmojiImport',
            EMOJI_TRIE_BUILD: 'LocaleEmojiTrieBuild',
        },
        SPAN_ONYX_DERIVED_COMPUTE: 'OnyxDerivedCompute',
        SPAN_STARTUP_NEW_DOT_JS_INIT: 'StartupNewDotJSInit',
        SPAN_NAVIGATION: {
            ROOT: 'BootsplashVisibleNavigation',
            PUSHER_INIT: 'NavigationPusherInit',
            APP_OPEN: 'NavigationAppOpen',
        },
        // Attribute names
        ATTRIBUTE_IOU_TYPE: 'iou_type',
        ATTRIBUTE_IS_ONE_TRANSACTION_REPORT: 'is_one_transaction_report',
        ATTRIBUTE_IS_TRANSACTION_THREAD: 'is_transaction_thread',
        ATTRIBUTE_REPORT_TYPE: 'report_type',
        ATTRIBUTE_CHAT_TYPE: 'chat_type',
        ATTRIBUTE_IOU_REQUEST_TYPE: 'iou_request_type',
        /** Whether the category picker only listed the categories the expense's owner can use */
        ATTRIBUTE_IS_FILTERED: 'is_filtered',
        ATTRIBUTE_REPORT_ID: 'report_id',
        ATTRIBUTE_MESSAGE_LENGTH: 'message_length',
        ATTRIBUTE_SEND_MESSAGE_SOURCE: 'send_message_source',
        ATTRIBUTE_REPORT_ACTION_COUNT: 'report_action_count',
        ATTRIBUTE_MONEY_REQUEST_PREVIEW_COUNT: 'money_request_preview_count',
        // Exact account-size counts attached to every span
        ATTRIBUTE_REPORTS_COUNT_RAW: 'reports_count_raw',
        ATTRIBUTE_PERSONAL_DETAILS_COUNT_RAW: 'personal_details_count_raw',
        ATTRIBUTE_POLICIES_COUNT_RAW: 'policies_count_raw',
        ATTRIBUTE_TRANSACTIONS_COUNT_RAW: 'transactions_count_raw',
        ATTRIBUTE_DB_SIZE_BYTES: 'db_size_bytes',
        ATTRIBUTE_DB_SIZE_SOURCE: 'db_size_source',
        ATTRIBUTE_CANCELED: 'canceled',
        ATTRIBUTE_CANCELED_BY_SKELETON: 'canceled_by_skeleton',
        ATTRIBUTE_ROUTE_FROM: 'route_from',
        ATTRIBUTE_ROUTE_TO: 'route_to',
        ATTRIBUTE_FINISHED_MANUALLY: 'finished_manually',
        ATTRIBUTE_FAILED: 'failed',
        ATTRIBUTE_IS_WARM: 'is_warm',
        ATTRIBUTE_QUERY_LENGTH_BUCKET: 'query_length_bucket',
        ATTRIBUTE_HAS_FILTER: 'has_filter',
        ATTRIBUTE_AUTOCOMPLETE_KEY: 'autocomplete_key',
        ATTRIBUTE_QUERY_ORDINAL: 'query_ordinal',
        ATTRIBUTE_LOCAL_RESULT_COUNT: 'local_result_count',
        ATTRIBUTE_OPTIONS_REBUILT: 'options_rebuilt',
        ATTRIBUTE_RENDER_DURATION_MS: 'render_duration_ms',
        ATTRIBUTE_CANCEL_REASON: 'cancel_reason',
        ATTRIBUTE_IS_STARTUP: 'is_startup',
        ATTRIBUTE_LAZY_TAB_FALLBACK_SHOWN: 'lazy_tab_fallback_shown',
        // Stamped on the navigate-to-inbox-tab span: wide-layout navigations mount the central report
        // pane in the same commit as the sidebar, so they measure a much bigger workload than narrow ones.
        ATTRIBUTE_WIDE_LAYOUT: 'wide_layout',
        // Stamped on the navigate-to-inbox-tab span when the app-loading skeleton was shown instead of the
        // report list, so durations that include the openApp wait can be excluded from render measurements.
        ATTRIBUTE_SKELETON_SHOWN: 'skeleton_shown',
        ATTRIBUTE_IS_PRELOADED: 'is_preloaded',
        // A preloaded Spend tab only saves work when the tap opens the search it was built with. This stays apart from
        // is_preloaded so that attribute keeps meaning a built tab, and a tap that opens another search is not grouped with taps on a
        // tab that was never preloaded.
        ATTRIBUTE_OPENS_PRELOADED_SEARCH: 'opens_preloaded_search',
        // Leaving a tab is paid inside the navigate-to-inbox-tab span, so the same tap costs more from some tabs.
        ATTRIBUTE_SOURCE_TAB: 'source_tab',
        ATTRIBUTE_MS_SINCE_PRELOAD: 'ms_since_preload',
        // `<Area>-<Action>` part of a `<Area>-<Action>-<Detail>` data-sentry-label, stamped on INP spans so the dashboard can group them.
        ATTRIBUTE_INP_CATEGORY: 'inp.category',
        // The tap also kicked off an OpenReport request, so exclude these from render-only comparisons.
        ATTRIBUTE_WAITED_ON_OPEN_REPORT: 'waited_on_open_report',
        ATTRIBUTE_WAS_LIST_EMPTY: 'was_list_empty',
        ATTRIBUTE_SCENARIO: 'scenario',
        // Start type stamped on the navigate-to-reports and navigate-to-insights-tab spans: cold, warm_first, or warm_subsequent.
        ATTRIBUTE_START_TYPE: 'start_type',
        // The Insights dashboard the span measured, so each dashboard keeps its own percentiles.
        ATTRIBUTE_DASHBOARD: 'dashboard',
        // Whether an Insights dashboard load rendered from data already in Onyx, since those loads are much faster than the ones that wait for the response.
        ATTRIBUTE_CACHE_STATE: 'cache_state',
        // Search query fields parsed from the route, stamped on the navigate-to-reports spans.
        ATTRIBUTE_SEARCH_TYPE: 'search_type',
        ATTRIBUTE_SEARCH_VIEW: 'search_view',
        ATTRIBUTE_SEARCH_GROUP_BY: 'search_group_by',
        ATTRIBUTE_HAS_RECEIPT: 'has_receipt',
        ATTRIBUTE_IS_FROM_GLOBAL_CREATE: 'is_from_global_create',
        /** Sentry span attribute: follow-up action taken after submit (e.g. dismiss_modal_and_open_report, navigate_to_search). */
        ATTRIBUTE_SUBMIT_FOLLOW_UP_ACTION: 'submit_follow_up_action',
        ATTRIBUTE_LOCATION_SOURCE: 'location_source',
        ATTRIBUTE_FAST_PATH_HANDLER: 'fast_path_handler',
        ATTRIBUTE_COMMAND: 'command',
        ATTRIBUTE_CONTENT_LENGTH: 'content_length',
        ATTRIBUTE_REQUEST_ID: 'request_id',
        ATTRIBUTE_SEARCH_SNAPSHOT_COUNT: 'search_snapshot_count',
        ATTRIBUTE_SEARCH_SNAPSHOT_ENTRIES: 'search_snapshot_entries',
        ATTRIBUTE_ATTEMPT: 'attempt',
        ATTRIBUTE_LONGEST_FRAME_MS: 'longest_frame_ms',
        ATTRIBUTE_TIMED_OUT: 'timed_out',
        ATTRIBUTE_JSON_CODE: 'json_code',
        ATTRIBUTE_UPDATE_ID_FROM: 'update_id_from',
        ATTRIBUTE_UPDATE_ID_TO: 'update_id_to',
        ATTRIBUTE_RESPONSE_ADVANCED: 'response_advanced',
        ATTRIBUTE_COLD_START: 'cold_start',
        ATTRIBUTE_TRIGGER: 'trigger',
        ATTRIBUTE_PLATFORM: 'platform',
        ATTRIBUTE_IS_MULTI_SCAN: 'is_multi_scan',
        ATTRIBUTE_CAPTURE_METHOD: 'capture_method',
        ATTRIBUTE_FLASH_USED: 'flash_used',
        ATTRIBUTE_CAPTURE_TRIGGER: 'capture_trigger',
        ATTRIBUTE_UPGRADE_ATTEMPTED: 'upgrade_attempted',
        ATTRIBUTE_UPGRADE_OUTCOME: 'upgrade_outcome',
        ATTRIBUTE_RECEIPT_ENHANCED: 'receipt_enhanced',
        ATTRIBUTE_ENHANCE_OUTCOME: 'enhance_outcome',
        ATTRIBUTE_DETECT_DURATION_MS: 'detect_duration_ms',
        ATTRIBUTE_WARP_DURATION_MS: 'warp_duration_ms',
        ATTRIBUTE_LIGHTING_DURATION_MS: 'lighting_duration_ms',
        ATTRIBUTE_LIGHTING_OUTCOME: 'lighting_outcome',
        ATTRIBUTE_TONES_DURATION_MS: 'tones_duration_ms',
        ATTRIBUTE_TONES_OUTCOME: 'tones_outcome',
        ATTRIBUTE_CAPTURED_RECEIPT_PREVIEW_MS: 'captured_receipt_preview_ms',
        ATTRIBUTE_BEFORE_RENDER_MS: 'before_render_ms',
        ATTRIBUTE_RENDER_MS: 'render_ms',
        ATTRIBUTE_AFTER_COMMIT_MS: 'after_commit_ms',
        ATTRIBUTE_PHOTO_WIDTH: 'photo_width',
        ATTRIBUTE_PHOTO_HEIGHT: 'photo_height',
        ATTRIBUTE_CAPTURE_DURATION_MS: 'capture_duration_ms',
        ATTRIBUTE_SAVE_DURATION_MS: 'save_duration_ms',
        ATTRIBUTE_SOURCE: 'source',
        ATTRIBUTE_SELECTED_FORMAT_AF_SYSTEM: 'selected_format_af_system',
        ATTRIBUTE_PHYSICAL_DEVICE_COUNT: 'physical_device_count',
        ATTRIBUTE_NEUTRAL_ZOOM: 'neutral_zoom',
        ATTRIBUTE_ODOMETER_IMAGE_TYPE: 'odometer_image_type',
        ATTRIBUTE_DURATION_SINCE_NATIVE_APP_STARTUP_MS: 'duration_since_native_app_startup_ms',
        ATTRIBUTE_DURATION_SINCE_JS_STARTUP_MS: 'duration_since_js_startup_ms',
        CAPTURE_METHOD: {
            PHOTO: 'photo',
            SNAPSHOT: 'snapshot',
        },
        CAPTURE_TRIGGER: {
            MANUAL: 'manual',
            AUTO: 'auto',
        },
        CAPTURE_CANCEL_REASON: {
            GO_BACK: 'go_back',
        },
        UPGRADE_OUTCOME: {
            UPGRADED: 'upgraded',
            CAPTURE_FAILED: 'capture_failed',
            CAPTURE_TIMED_OUT: 'capture_timed_out',
            ROTATE_TIMED_OUT: 'rotate_timed_out',
            ROTATE_FAILED: 'rotate_failed',
            CLAIMED_FOR_UPLOAD: 'claimed_for_upload',
            SWAP_FAILED: 'swap_failed',
            STACKED_CAPTURE_SKIPPED: 'stacked_capture_skipped',
            ENHANCE_FAILED: 'enhance_failed',
        },
        ENHANCE_OUTCOME: {
            CROPPED: 'cropped',
            NO_DOCUMENT: 'no_document',
            SKIPPED: 'skipped',
            FAILED: 'failed',
            TIMED_OUT: 'timed_out',
        },
        ENHANCE_STEP_OUTCOME: {
            APPLIED: 'applied',
            SKIPPED: 'skipped',
            FAILED: 'failed',
            TIMED_OUT: 'timed_out',
        },
        SPAN_PLATFORM: {
            NATIVE: 'native',
            WEB: 'web',
        },
        /** Which report-actions skeleton cancelled a send-message span (value of the canceled_by_skeleton attribute). */
        CANCELED_BY_SKELETON: {
            REPORT_ACTIONS_REPORT_DATA_LOADING: 'report_actions_report_data_loading',
            REPORT_ACTIONS_APP_LOAD: 'report_actions_app_load',
            SKELETON_GUARD_LOADING: 'skeleton_guard_loading',
            SKELETON_GUARD_DERIVED_TIMING: 'skeleton_guard_derived_timing',
            INBOX_TAB_DEFER: 'inbox_tab_defer',
        },
        /** Follow-up action after expense submit (action-based; used as submit_follow_up_action in span). */
        SUBMIT_FOLLOW_UP_ACTION: {
            DISMISS_MODAL_AND_OPEN_REPORT: 'dismiss_modal_and_open_report',
            NAVIGATE_TO_SEARCH: 'navigate_to_search',
            DISMISS_MODAL_ONLY: 'dismiss_modal_only',
        },
        FAST_PATH_HANDLER: {
            SEARCH_PRE_INSERT: 'search_pre_insert',
            REPORT_PRE_INSERT: 'report_pre_insert',
            DISMISS_MODAL: 'dismiss_modal',
            DISMISS_TO_REPORT: 'dismiss_to_report',
            REPORT_IN_RHP_DISMISS: 'report_in_rhp_dismiss',
            SEARCH_DISMISS: 'search_dismiss',
            DEFAULT: 'default',
        },
        SUBMIT_OPTIMIZATION: {
            PRE_INSERT: 'pre_insert',
            DISMISS_FIRST: 'dismiss_first',
            DEFERRED_WRITE: 'deferred_write',
        },
        /** Trigger for useSubmitToDestinationVisible: end span on focus vs on layout. */
        SUBMIT_TO_DESTINATION_VISIBLE_TRIGGER: {
            FOCUS: 'focus',
            LAYOUT: 'layout',
        },
        SUBMIT_EXPENSE_LOCATION_SOURCE: {
            CACHED: 'cached',
            WAITED: 'waited',
            TIMED_OUT: 'timed_out',
            NONE: 'none',
        },
        SUBMIT_EXPENSE_SCENARIO: {
            REQUEST_MONEY_MANUAL: 'request_money_manual',
            REQUEST_MONEY_SCAN: 'request_money_scan',
            DISTANCE: 'distance',
            TRACK_EXPENSE: 'track_expense',
            SPLIT: 'split',
            SPLIT_RECEIPT: 'split_receipt',
            SPLIT_GLOBAL: 'split_global',
            INVOICE: 'invoice',
            PER_DIEM: 'per_diem',
            SEND_MONEY: 'send_money',
        },
        SEND_MESSAGE_SOURCE: {
            CONCIERGE_SIDE_PANEL: 'concierge_side_panel',
            // Side Panel hosting the workspace admins chat (admin onboarding), not Concierge.
            SIDE_PANEL: 'side_panel',
            // Expense report, split single- vs multi-expense (only multi has a heavy transactions table). e/:id and
            // search/r/:id render the same component, so they share this base rather than owning a `_search` value.
            EXPENSE_REPORT_SINGLE: 'expense_report_single',
            EXPENSE_REPORT_MULTI: 'expense_report_multi',
            // Single-transaction expense thread (chat-type, expense parent).
            EXPENSE_TRANSACTION_THREAD: 'expense_transaction_thread',
            CONCIERGE: 'concierge',
            REPORT_THREAD: 'report_thread',
            INVOICE_ROOM: 'invoice_room',
            WORKSPACE_ROOM: 'workspace_room',
            POLICY_EXPENSE_CHAT: 'policy_expense_chat',
            TASK_REPORT: 'task_report',
            GROUP_CHAT: 'group_chat',
            DIRECT_MESSAGE: 'direct_message',
            SELF_DM: 'self_dm',
            SUPPORT_TICKET: 'support_ticket',
            OTHER_CHAT: 'other_chat',
        },
        // Tab prefix on every send_message_source value. OTHER = a tab that doesn't host these surfaces
        // (Workspaces) or an unresolved tab.
        SEND_MESSAGE_SOURCE_TAB: {
            HOME: 'home',
            INBOX: 'inbox',
            SPEND: 'spend',
            SETTINGS: 'settings',
            OTHER: 'other',
        },
        // Surface suffix, added for the RHP report routes (e/:id, search/r/:id, search/view/:id), e.g.
        // `inbox_report_thread_rhp`. Central pane has no suffix; the Side Panel lives in the base.
        SEND_MESSAGE_SOURCE_SURFACE: {
            RHP: 'rhp',
        },
        // Extra suffix (alongside `_rhp`) marking that the RHP screen was drilled into from its parent expense
        // report vs opened directly from a list, e.g. `spend_expense_transaction_thread_rhp_from_report`.
        SEND_MESSAGE_SOURCE_RHP_ORIGIN: {
            FROM_REPORT: 'from_report',
        },
        // Start type stamped on the navigate-to-reports spans: cold, warm on the first render (warm_first),
        // or warm on a cached re-visit (warm_subsequent). UNKNOWN is a fallback that signals a bug.
        NAVIGATE_TO_REPORTS_START_TYPE: {
            COLD: 'cold',
            WARM_FIRST: 'warm_first',
            WARM_SUBSEQUENT: 'warm_subsequent',
            UNKNOWN: 'unknown',
        },
        INSIGHTS_CACHE_STATE: {
            COLD: 'cold',
            WARM: 'warm',
        },
        CONFIG: {
            MEMORY_TRACKING_INTERVAL: 2 * 60 * 1000,

            // Web Memory Thresholds (% of jsHeapSizeLimit)
            MEMORY_THRESHOLD_WEB_CRITICAL: 85,
            MEMORY_THRESHOLD_WEB_WARNING: 70,

            // Android Memory Thresholds (% of device RAM - temporary solution)
            MEMORY_THRESHOLD_ANDROID_CRITICAL: 85, // > 85% of device RAM
            MEMORY_THRESHOLD_ANDROID_WARNING: 70, // > 70% of device RAM

            // iOS Memory Thresholds (absolute MB - no heap limit API available)
            MEMORY_THRESHOLD_IOS_CRITICAL_MB: 600, // > 600MB approaching jetsam on older devices
            MEMORY_THRESHOLD_IOS_WARNING_MB: 300, // > 300MB monitor closely
        },
    },
    PRIORITY_MODE: {
        GSD: 'gsd',
        DEFAULT: 'default',
    },
    INBOX_TAB: {
        ALL: 'all',
        TODO: 'todo',
        UNREAD: 'unread',
    },
    THEME: {
        DEFAULT: 'system',
        FALLBACK: 'dark',
        DARK: 'dark',
        LIGHT: 'light',
        SYSTEM: 'system',
        DARK_CONTRAST: 'dark-contrast',
        LIGHT_CONTRAST: 'light-contrast',
        SYSTEM_CONTRAST: 'system-contrast',
    },
    COLOR_SCHEME: {
        LIGHT: 'light',
        DARK: 'dark',
    },
    STATUS_BAR_STYLE: {
        LIGHT_CONTENT: 'light-content',
        DARK_CONTENT: 'dark-content',
    },
    NAVIGATION_BAR_BUTTONS_STYLE: {
        LIGHT: 'light',
        DARK: 'dark',
    },
    NAVIGATION_BAR_TYPE: {
        // We consider there to be no navigation bar in one of these cases:
        // 1. The device has physical navigation buttons
        // 2. The device uses gesture navigation without a gesture bar.
        // 3. The device uses hidden (auto-hiding) soft keys.
        NONE: 'none',
        SOFT_KEYS: 'soft-keys',
        GESTURE_BAR: 'gesture-bar',
    },
    TRANSACTION: {
        RESULTS_PAGE_SIZE: 20,
        DEFAULT_MERCHANT: 'Expense',
        DEFAULT_ROUTE_KEY: 'route0',
        ALTERNATE_ROUTE_KEY: 'route1',
        UNKNOWN_MERCHANT: 'Unknown Merchant',
        PARTIAL_TRANSACTION_MERCHANT: '(none)',
        TYPE: {
            CUSTOM_UNIT: 'customUnit',
            TIME: 'time',
        },
        STATUS: {
            PENDING: 'Pending',
            POSTED: 'Posted',
        },
        STATE: {
            CURRENT: 'current',
            DRAFT: 'draft',
            SPLIT_DRAFT: 'splitDraft',
            BACKUP: 'backup',
        },
        LIABILITY_TYPE: {
            RESTRICT: 'corporate',
            ALLOW: 'personal',
        },
    },
    TIME_TRACKING: {
        UNIT: {
            HOUR: 'h',
        },
    },
    MCC_GROUPS: {
        AIRLINES: 'Airlines',
        COMMUTER: 'Commuter',
        GAS: 'Gas',
        GOODS: 'Goods',
        GROCERIES: 'Groceries',
        HOTEL: 'Hotel',
        MAIL: 'Mail',
        MEALS: 'Meals',
        RENTAL: 'Rental',
        SERVICES: 'Services',
        TAXI: 'Taxi',
        MISCELLANEOUS: 'Miscellaneous',
        UTILITIES: 'Utilities',
    },
    JSON_CODE: {
        // Client-side placeholder, never sent by the server: the request failed without a usable response code
        NO_RESPONSE: 0,
        SUCCESS: 200,
        BAD_REQUEST: 400,
        INVALID_SEARCH_QUERY: 401,
        PAYMENT_REQUIRED: 402,
        NOT_AUTHENTICATED: 407,
        CONFLICT: 409,
        SUPPORT_NOT_AUTHORIZED: 411,
        EXP_ERROR: 666,
        UNABLE_TO_RETRY: 'unableToRetry',
        UPDATE_REQUIRED: 426,
        TOO_MANY_REQUESTS: 429,
        INCORRECT_VALIDATE_CODE: 451,
        ADMIN_REQUIRED: 460,
        SERVICE_UNAVAILABLE: 503,
        POLICY_DIFF_WARNING: 305,
    },
    HTTP_STATUS: {
        // Cloudflare Access rejects an expired bearer token at the HTTP layer, before any jsonCode body
        UNAUTHORIZED: 401,
        // When Cloudflare answers with a challenge page instead of the API
        FORBIDDEN: 403,
        PROXY_AUTHENTICATION_REQUIRED: 407,
        // When Cloudflare throttles
        TOO_MANY_REQUESTS: 429,
        INTERNAL_SERVER_ERROR: 500,
        BAD_GATEWAY: 502,
        GATEWAY_TIMEOUT: 504,
        UNKNOWN_ERROR: 520,
    },
    HTTP_HEADER_NAMES: {
        AUTH_TOKEN: 'authToken',
        AUTHORIZATION: 'Authorization',
    },
    ERROR: {
        XHR_FAILED: 'xhrFailed',
        THROTTLED: 'throttled',
        UNKNOWN_ERROR: 'Unknown error',
        REQUEST_CANCELLED: 'AbortError',
        FAILED_TO_FETCH: 'Failed to fetch',
        CRONET_DNS_FAILURE: 'net::ERR_NAME_NOT_RESOLVED',
        ENSURE_BUG_BOT: 'ENSURE_BUGBOT',
        PUSHER_ERROR: 'PusherError',
        WEB_SOCKET_ERROR: 'WebSocketError',
        NETWORK_REQUEST_FAILED: 'Network request failed',
        SAFARI_DOCUMENT_LOAD_ABORTED: 'cancelled',
        FIREFOX_DOCUMENT_LOAD_ABORTED: 'NetworkError when attempting to fetch resource.',
        IOS_NETWORK_CONNECTION_LOST: 'The network connection was lost.',
        IOS_NETWORK_CONNECTION_LOST_RUSSIAN: 'Сетевое соединение потеряно.',
        IOS_NETWORK_CONNECTION_LOST_SWEDISH: 'Nätverksanslutningen förlorades.',
        IOS_NETWORK_CONNECTION_LOST_SPANISH: 'La conexión a Internet parece estar desactivada.',
        IOS_LOAD_FAILED: 'Load failed',
        SAFARI_CANNOT_PARSE_RESPONSE: 'cannot parse response',
        GATEWAY_TIMEOUT: 'Gateway Timeout',
        EXPENSIFY_SERVICE_INTERRUPTED: 'Expensify service interrupted',
        DUPLICATE_RECORD: 'A record already exists with this ID',
        ALREADY_CREATED: 'AlreadyCreated',
        SERVICE_UNAVAILABLE: 'serviceUnavailable',
        REAUTH_REPLAY_REJECTED: 'reauthReplayRejected',

        // The "Upgrade" is intentional as the 426 HTTP code means "Upgrade Required" and sent by the API. We use the "Update" language everywhere else in the front end when this gets returned.
        UPDATE_REQUIRED: 'Upgrade Required',
        INTEGRATION_MESSAGE_INVALID_CREDENTIALS: 'Invalid credentials',

        BANK_ACCOUNT_SAME_DEPOSIT_AND_WITHDRAWAL_ERROR: 'The deposit and withdrawal accounts are the same.',

        // Sent when an employee being paid via ABA has no Australian bank account to pay into
        MISSING_ABA_DEPOSIT_ACCOUNT: 'Missing AU deposit account',
    },
    ERROR_TYPE: {
        SOCKET: 'Expensify\\Auth\\Error\\Socket',
        ACCOUNT_MISMATCH: 'Expensify\\Error\\Auth\\AccountMismatch',
    },
    ERROR_TITLE: {
        SOCKET: 'Issue connecting to database',
        DUPLICATE_RECORD: '400 Unique Constraints Violation',
        ALREADY_CREATED_TRANSACTION: 'Transaction already created.',
        ALREADY_PAID: 'The request has already been paid',
        SERVICE_UNAVAILABLE: 'Service unavailable',
    },
    SIGN_OUT_REASON: {
        USER_SIGN_OUT: 'userSignOut',
        REAUTH_FAILED: 'reauthFailed',
        REAUTH_HTTP_ERROR: 'reauthHttpError',
        SAML_REQUIRED: 'samlRequired',
        NO_CREDENTIALS: 'noCredentials',
        DEVICE_REVOKED: 'deviceRevoked',
        UNLINK_LOGIN: 'unlinkLogin',
        SUPPORTAL_LOGOUT: 'supportalLogout',
        SUPPORTAL_RESTORE: 'supportalRestore',
        STASHED_SESSION_RESTORE: 'stashedSessionRestore',
        HYBRID_APP_TRANSITION: 'hybridAppTransition',
        ACCOUNT_DELETED: 'accountDeleted',
        LOGIN_AS_NEW_USER: 'loginAsNewUser',
        SERVER_SWITCH: 'serverSwitch',
    },
    NETWORK: {
        METHOD: {
            POST: 'post',
        },
        MIN_RETRY_WAIT_TIME_MS: 10,
        MAX_RANDOM_RETRY_WAIT_TIME_MS: 100,
        MAX_RETRY_WAIT_TIME_MS: 10 * 1000,
        PROCESS_REQUEST_DELAY_MS: 1000,
        MAX_PENDING_TIME_MS: 10 * 1000,
        MAX_REQUEST_RETRIES: 10,
        MAX_OPEN_APP_REQUEST_RETRIES: 2,
        MAX_CONSECUTIVE_REAUTH_NETWORK_GIVE_UPS: 3,
        SUSTAINED_FAILURE_THRESHOLD_COUNT: 3,
        SUSTAINED_FAILURE_WINDOW_MS: 10 * 1000,
        RECONNECT_STAMPEDE_JITTER_MS: 5000,
        STALLED_UPDATES_FETCH_BACKOFF_TIME_MS: 60 * 1000,
        MAX_PAUSE_WATCHDOG_TIME_MS: 60 * 1000,
        MAX_PAUSE_WATCHDOG_ESCALATION_TIME_MS: 15 * 1000,
        // Hard ceiling on a single pause, measured from pause() and not extendable by progress. The re-arm signal
        // ("some update was applied") can keep firing while the gap that paused us stays open, so the per-window
        // timer alone doesn't actually bound how long the queue can sit paused.
        MAX_PAUSE_WATCHDOG_ABSOLUTE_TIME_MS: 2 * 60 * 1000,
    },
    // The number of milliseconds for an idle session to expire
    SESSION_EXPIRATION_TIME_MS: 2 * 3600 * 1000, // 2 hours
    WEEK_STARTS_ON: 1, // Monday
    DEFAULT_TIME_ZONE: {automatic: true, selected: 'America/Los_Angeles'},
    DEFAULT_ACCOUNT_DATA: {errors: null, success: '', isLoading: false},
    DEFAULT_CLOSE_ACCOUNT_DATA: {errors: null, success: '', isLoading: false},
    FORMS: {
        LOGIN_FORM: 'LoginForm',
        VALIDATE_CODE_FORM: 'ValidateCodeForm',
        VALIDATE_TFA_CODE_FORM: 'ValidateTfaCodeForm',
        RESEND_VALIDATION_FORM: 'ResendValidationForm',
        UNLINK_LOGIN_FORM: 'UnlinkLoginForm',
        RESEND_VALIDATE_CODE_FORM: 'ResendValidateCodeForm',
    },
    APP_STATE: {
        ACTIVE: 'active',
        BACKGROUND: 'background',
        INACTIVE: 'inactive',
    },

    // We allow either 6 digits for validated users or 9-character base26 for unvalidated users
    VALIDATE_CODE_REGEX_STRING: /^\d{6}$|^[A-Z]{9}$/,

    // 8 alphanumeric characters
    RECOVERY_CODE_REGEX_STRING: /^[a-zA-Z0-9]{8}$/,

    // The server has a WAF (Web Application Firewall) which will strip out HTML/XML tags.
    VALIDATE_FOR_HTML_TAG_REGEX: /<\/?\w*((\s+\w+(\s*=\s*(?:"(.|\n)*?"|'(.|\n)*?'|[^'">\s]+))?)+\s*|\s*)\/?>/g,

    // Matches any content enclosed in angle brackets, including non-standard or symbolic tags like <✓>, <123>, etc.
    // This is a stricter version of VALIDATE_FOR_HTML_TAG_REGEX, used to detect and block inputs that resemble HTML-like tags,
    // even if they are not valid HTML, to match backend validation behavior.
    STRICT_VALIDATE_FOR_HTML_TAG_REGEX: /<([^>\s]+)(?:[^>]*?)>/g,

    // The regex below is used to remove dots only from the local part of the user email (local-part@domain)
    // so when we are using search, we can match emails that have dots without explicitly writing the dots (e.g: fistlast@domain will match first.last@domain)
    // More info https://github.com/Expensify/App/issues/8007
    EMAIL_SEARCH_REGEX: /\.(?=[^\s@]*@)/g,

    VALIDATE_FOR_LEADING_SPACES_HTML_TAG_REGEX: /<([\s]+.+[\s]*)>/g,

    // Matches an opening or closing HTML tag that starts with a letter (e.g. <b>, </strong>, <br/>)
    HTML_TAG_REGEX: /<\/?[a-z][^>]*>/i,

    WHITELISTED_TAGS: [/<>/, /< >/, /<->/, /<-->/, /<br>/, /<br\/>/],

    PUSHER: {
        PRIVATE_USER_CHANNEL_PREFIX: 'private-encrypted-user-accountID-',
        PRIVATE_REPORT_CHANNEL_PREFIX: 'private-report-reportID-',
        ACTIVITY_TIMEOUT_MS: 30000,
        PONG_TIMEOUT_MS: 20000,
        STATE: {
            CONNECTED: 'CONNECTED',
            DISCONNECTED: 'DISCONNECTED',
        },
        CHANNEL_STATUS: {
            SUBSCRIBING: 'SUBSCRIBING',
            SUBSCRIBED: 'SUBSCRIBED',
        },
    },

    EMOJI_SPACER: 'SPACER',

    // This is the number of columns in each row of the picker.
    // Because of how flatList implements these rows, each row is an index rather than each element
    // For this reason to make headers work, we need to have the header be the only rendered element in its row
    // If this number is changed, emojis.js will need to be updated to have the proper number of spacer elements
    // around each header.
    EMOJI_NUM_PER_ROW: 8,

    EMOJI_DEFAULT_SKIN_TONE: -1,
    DISPLAY_PARTICIPANTS_LIMIT: 5,

    // Amount of emojis to render ahead at the end of the update cycle
    EMOJI_DRAW_AMOUNT: 100,

    CUSTOM_EMOJIS: {
        GLOBAL_CREATE: '\uE100',
    },

    INVISIBLE_CODEPOINTS: ['fe0f', '200d', '2066'],

    UNICODE: {
        LTR: '\u2066',
    },

    TOOLTIP_MAX_LINES: 3,

    VALIDATE_CODE_LENGTH: 6,
    VALIDATE_CODE_EMPTY_CHAR: ' ',

    KEYBOARD_TYPE: {
        VISIBLE_PASSWORD: 'visible-password',
        ASCII_CAPABLE: 'ascii-capable',
        PHONE_PAD: 'phone-pad',
        NUMBER_PAD: 'number-pad',
        DECIMAL_PAD: 'decimal-pad',
        NUMBERS_AND_PUNCTUATION: 'numbers-and-punctuation',
    },

    KEYBOARD_SUBMIT_BEHAVIOR: {
        DISMISS_THEN_SUBMIT: 'dismiss-then-submit',
        SUBMIT_AND_DISMISS: 'submit-and-dismiss',
        SUBMIT_ONLY: 'submit-only',
    },

    INPUT_MODE: {
        NONE: 'none',
        TEXT: 'text',
        DECIMAL: 'decimal',
        NUMERIC: 'numeric',
        TEL: 'tel',
        SEARCH: 'search',
        EMAIL: 'email',
        URL: 'url',
    },

    YOUR_LOCATION_TEXT: 'Your Location',

    ATTACHMENT_MESSAGE_TEXT: '[Attachment]',
    ATTACHMENT_SOURCE_ATTRIBUTE: 'data-expensify-source',
    ATTACHMENT_ID_ATTRIBUTE: 'data-attachment-id',
    ATTACHMENT_OPTIMISTIC_SOURCE_ATTRIBUTE: 'data-optimistic-src',
    ADDITIONAL_ATTACHMENT_FILE_KEY_REGEX: /^file_\d+$/,
    ATTACHMENT_PREVIEW_ATTRIBUTE: 'src',
    ATTACHMENT_ORIGINAL_FILENAME_ATTRIBUTE: 'data-name',
    ATTACHMENT_LOCAL_URL_PREFIX: ['blob:', 'file:'],
    ATTACHMENT_OR_RECEIPT_LOCAL_URL: /^https:\/\/(www\.)?([a-z0-9_-]+\.)*expensify\.com(:[0-9]+)?\/(chat-attachments\/[0-9]+|receipts)\/[^/?#]+\.[a-z0-9]+([?#]|$)/,
    ATTACHMENT_THUMBNAIL_URL_ATTRIBUTE: 'data-expensify-thumbnail-url',
    ATTACHMENT_THUMBNAIL_WIDTH_ATTRIBUTE: 'data-expensify-width',
    ATTACHMENT_THUMBNAIL_HEIGHT_ATTRIBUTE: 'data-expensify-height',
    ATTACHMENT_DURATION_ATTRIBUTE: 'data-expensify-duration',
    ATTACHMENT_IMAGE_DEFAULT_NAME: 'shared_image.png',
    ATTACHMENT_PICKER_TYPE: {
        FILE: 'file',
        IMAGE: 'image',
    },

    ATTACHMENT_FILE_TYPE: {
        FILE: 'file',
        IMAGE: 'image',
        VIDEO: 'video',
    },

    IMAGE_FILE_FORMAT: {
        PNG: 'image/png',
        WEBP: 'image/webp',
        JPEG: 'image/jpeg',
        JPG: 'image/jpg',
    },

    RECEIPT_ALLOWED_FILE_TYPES: {
        PNG: 'image/png',
        WEBP: 'image/webp',
        JPEG: 'image/jpeg',
        JPG: 'image/jpg',
        GIF: 'image/gif',
        TIF: 'image/tif',
        TIFF: 'image/tiff',
        IMG: 'image/*',
        HTML: 'text/html',
        XML: 'text/xml',
        RTF: 'application/rtf',
        PDF: 'application/pdf',
        OFFICE: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        MSWORD: 'application/msword',
        ZIP: 'application/zip',
        RFC822: 'message/rfc822',
        HEIC: 'image/heic',
        HEIF: 'image/heif',
    },

    IMAGE_CACHE_FILE_TYPES: {
        'image/webp': 'webp',
        'image/png': 'png',
        'image/apng': 'png',
        'image/avif': 'avif',
        'image/jpeg': 'jpg',
        'image/jpg': 'jpg',
        'image/gif': 'gif',
        'image/svg+xml': 'svg',
        'image/x-icon': 'ico',
        'image/vnd.microsoft.icon': 'ico',
        'image/heic': 'heic',
    },

    SHARE_FILE_MIMETYPE: {
        JPG: 'image/jpg',
        JPEG: 'image/jpeg',
        GIF: 'image/gif',
        PNG: 'image/png',
        WEBP: 'image/webp',
        TIF: 'image/tif',
        TIFF: 'image/tiff',
        HEIC: 'image/heic',
        HEIF: 'image/heif',
        IMG: 'image/*',
        PDF: 'application/pdf',
        MSWORD: 'application/msword',
        OFFICE: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        RTF: 'application/rtf',
        ZIP: 'application/zip',
        APP_TEXT: 'application/txt',
        RFC822: 'message/rfc822',
        TEXT: 'text/plain',
        HTML: 'text/html',
        XML: 'text/xml',
        MPEG: 'audio/mpeg',
        AAC: 'audio/aac',
        FLAC: 'audio/flac',
        WAV: 'audio/wav',
        XWAV: 'audio/x-wav',
        MP3: 'audio/mp3',
        VORBIS: 'audio/vorbis',
        XVORBIS: 'audio/x-vorbis',
        OPUS: 'audio/opus',
        MP4: 'video/mp4',
        MP2T: 'video/mp2t',
        WEBM: 'video/webm',
        VIDEO_MPEG: 'video/mpeg',
        AVC: 'video/avc',
        HEVC: 'video/hevc',
        XVND8: 'video/x-vnd.on2.vp8',
        XVND9: 'video/x-vnd.on2.vp9',
        AV01: 'video/av01',
        VIDEO: 'video/*',
        TXT: 'txt',
        CSV: 'text/csv',
    },

    MULTI_LEVEL_TAGS_FILE_NAME: 'MultiLevelTags.csv',

    DEFAULT_ATTACHMENT_FILENAME: 'chat_attachment',

    ATTACHMENT_TYPE: {
        REPORT: 'r',
        NOTE: 'n',
        SEARCH: 's',
        ONBOARDING: 'o',
    },

    IMAGE_OBJECT_POSITION: {
        TOP: 'top',
        INITIAL: 'initial',
    },

    IMAGE_LOADING_PRIORITY: {
        LOW: 'low',
        NORMAL: 'normal',
        HIGH: 'high',
    },

    FILE_TYPE_REGEX: {
        // Image MimeTypes allowed by iOS photos app.
        IMAGE: /\.(jpg|jpeg|png|webp|gif|tiff|bmp|heic|heif)$/,
        // Video MimeTypes allowed by iOS photos app.
        VIDEO: /\.(mov|mp4)$/,
    },

    FILE_VALIDATION_ERRORS: {
        FILE_INVALID: 'fileInvalid',
        WRONG_FILE_TYPE: 'wrongFileType',
        FILE_TOO_LARGE: 'fileTooLarge',
        FILE_TOO_SMALL: 'fileTooSmall',
        FILE_CORRUPTED: 'fileCorrupted',
        IMAGE_CONVERSION_FAILED: 'imageConversionFailed',
        PROTECTED_FILE: 'protectedFile',
        HEIC_OR_HEIF_IMAGE: 'heicOrHeifImage',
        DNG_IMAGE: 'dngImage',
        IMAGE_DIMENSIONS_TOO_LARGE: 'imageDimensionsTooLarge',
        FOLDER_NOT_ALLOWED: 'folderNotAllowed',
        MAX_FILE_LIMIT_EXCEEDED: 'maxFileLimitExceeded',
    },

    INPUT_VALIDATION_ERRORS: {
        REQUIRED: 'required',
        EXISTING: 'existing',
        INVALID: 'invalid',
        TOO_LONG: 'tooLong',
        NOT_INTEGER: 'notInteger',
        TOO_HIGH: 'tooHigh',
        TOO_LOW: 'tooLow',
    },

    IOS_CAMERA_ROLL_ACCESS_ERROR: 'Access to photo library was denied',
    EMOJI_PICKER_ITEM_TYPES: {
        HEADER: 'header',
        EMOJI: 'emoji',
        SPACER: 'spacer',
    },
    EMOJI_PICKER_SIZE: {
        WIDTH: 320,
        HEIGHT: 416,
    },
    CATEGORY_SHORTCUT_BAR_HEIGHT: 32,
    SMALL_EMOJI_PICKER_SIZE: {
        WIDTH: '100%',
    },
    MENU_POSITION_REPORT_ACTION_COMPOSE_BOTTOM: 83,
    NON_NATIVE_EMOJI_PICKER_LIST_HEIGHT: 300,
    EMOJI_PICKER_ITEM_HEIGHT: 32,
    EMOJI_PICKER_HEADER_HEIGHT: 32,
    AUTO_COMPLETE_SUGGESTER: {
        SUGGESTER_INNER_PADDING: 8,
        SUGGESTION_ROW_HEIGHT: 40,
        SMALL_CONTAINER_HEIGHT_FACTOR: 2.5,
        SMALL_CONTAINER_HEIGHT_FACTOR_LANDSCAPE_MODE: 1.5,
        MAX_AMOUNT_OF_SUGGESTIONS: 20,
        MAX_AMOUNT_OF_VISIBLE_SUGGESTIONS_IN_CONTAINER: 5,
        HERE_TEXT: '@here',
        SUGGESTION_BOX_MAX_SAFE_DISTANCE: 10,
        BIG_SCREEN_SUGGESTION_WIDTH: 300,

        /** Below this many locally found room suggestions, we also search the server for more rooms */
        MIN_ROOM_SUGGESTIONS_BEFORE_SERVER_SEARCH: 5,
    },
    COMPOSER_MAX_HEIGHT: 125,
    CHAT_FOOTER_SECONDARY_ROW_HEIGHT: 15,
    CHAT_FOOTER_SECONDARY_ROW_PADDING: 5,
    CHAT_FOOTER_MIN_HEIGHT: 65,
    CHAT_SKELETON_VIEW: {
        AVERAGE_ROW_HEIGHT: 80,
        HEIGHT_FOR_ROW_COUNT: {
            1: 60,
            2: 80,
            3: 100,
        },
    },
    CENTRAL_PANE_ANIMATION_HEIGHT: 200,
    LHN_SKELETON_VIEW_ITEM_HEIGHT: 64,
    EXPENSIFY_PARTNER_NAME: 'expensify.com',
    EXPENSIFY_MERCHANT: 'Expensify, Inc.',
    EMAIL,

    FULLSTORY: {
        CLASS: {
            MASK: 'fs-mask',
            UNMASK: 'fs-unmask',
            EXCLUDE: 'fs-exclude',
        },
        OPERATION: {
            TRACK_EVENT: 'trackEvent',
            OBSERVE: 'observe',
            RESTART: 'restart',
            SET_IDENTITY: 'setIdentity',
            SET_PROPERTIES: 'setProperties',
            SHUTDOWN: 'shutdown',
        },
        EVENT: {
            CONCIERGE_MESSAGE_SENT: 'Concierge_message_sent',
            MERGE_REPORTS_SUGGESTION: 'Merge_reports_suggestion',
        },
        MERGE_REPORTS_SUGGESTION_OUTCOME: {
            SHOWN: 'shown',
            MERGED: 'merged',
            MOVED_ANYWAY: 'moved_anyway',
            DISMISSED: 'dismissed',
            MERGE_BLOCKED: 'merge_blocked',
        },
    },

    CONCIERGE_DISPLAY_NAME: 'Concierge',

    INTEGRATION_ENTITY_MAP_TYPES: {
        DEFAULT: 'DEFAULT',
        NONE: 'NONE',
        TAG: 'TAG',
        REPORT_FIELD: 'REPORT_FIELD',
        NOT_IMPORTED: 'NOT_IMPORTED',
        IMPORTED: 'IMPORTED',
        NETSUITE_DEFAULT: 'NETSUITE_DEFAULT',
    },

    QUICKBOOKS_DESKTOP_CONFIG: {
        EXPORT_DATE: 'exportDate',
        EXPORTER: 'exporter',
        MARK_CHECKS_TO_BE_PRINTED: 'markChecksToBePrinted',
        REIMBURSABLE_ACCOUNT: 'reimbursableAccount',
        NON_REIMBURSABLE_ACCOUNT: 'nonReimbursableAccount',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        SHOULD_AUTO_CREATE_VENDOR: 'shouldAutoCreateVendor',
        NON_REIMBURSABLE_BILL_DEFAULT_VENDOR: 'nonReimbursableBillDefaultVendor',
        TRAVEL_BILLING_PAYABLE_ACCOUNT: 'travelInvoicingPayableAccountID',
        AUTO_SYNC: 'autoSync',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        MAPPINGS: {
            CLASSES: 'classes',
            CUSTOMERS: 'customers',
        },
        IMPORT_ITEMS: 'importItems',
        ACCOUNTING_METHOD: 'accountingMethod',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
        API_PROVIDER: {
            CODAT: 'codat',
        },
    },

    QUICKBOOKS_CONFIG: {
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_CLASSES: 'syncClasses',
        SYNC_CUSTOM_DIMENSIONS: 'syncCustomDimensions',
        SYNC_CUSTOMERS: 'syncCustomers',
        SYNC_LOCATIONS: 'syncLocations',
        SYNC_ITEMS: 'syncItems',
        SYNC_TAX: 'syncTax',
        EXPORT: 'export',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        NON_REIMBURSABLE_EXPENSES_ACCOUNT: 'nonReimbursableExpensesAccount',
        NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION: 'nonReimbursableExpensesExportDestination',
        REIMBURSABLE_EXPENSES_ACCOUNT: 'reimbursableExpensesAccount',
        REIMBURSABLE_EXPENSES_EXPORT_DESTINATION: 'reimbursableExpensesExportDestination',
        NON_REIMBURSABLE_BILL_DEFAULT_VENDOR: 'nonReimbursableBillDefaultVendor',
        NON_REIMBURSABLE_CREDIT_CARD_DEFAULT_VENDOR: 'nonReimbursableCreditCardDefaultVendor',
        NON_REIMBURSABLE_EXPENSE_EXPORT_DESTINATION: 'nonReimbursableExpensesExportDestination',
        NON_REIMBURSABLE_EXPENSE_ACCOUNT: 'nonReimbursableExpensesAccount',
        RECEIVABLE_ACCOUNT: 'receivableAccount',
        AUTO_SYNC: 'autoSync',
        ENABLED: 'enabled',
        SYNC_PEOPLE: 'syncPeople',
        AUTO_CREATE_VENDOR: 'autoCreateVendor',
        CAN_CREATE_VENDORS: 'canCreateVendors',
        REIMBURSEMENT_ACCOUNT_ID: 'reimbursementAccountID',
        COLLECTION_ACCOUNT_ID: 'collectionAccountID',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
        ACCOUNTING_METHOD: 'accountingMethod',
        TRAVEL_BILLING_VENDOR: 'travelInvoicingVendorID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT: 'travelInvoicingPayableAccountID',
    },

    XERO_CONFIG: {
        AUTO_SYNC: 'autoSync',
        ENABLED: 'enabled',
        REIMBURSEMENT_ACCOUNT_ID: 'reimbursementAccountID',
        INVOICE_COLLECTIONS_ACCOUNT_ID: 'invoiceCollectionsAccountID',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        EXPORTER: 'exporter',
        BILL_DATE: 'billDate',
        BILL_STATUS: 'billStatus',
        NON_REIMBURSABLE_ACCOUNT: 'nonReimbursableAccount',
        TENANT_ID: 'tenantID',
        IMPORT_CUSTOMERS: 'importCustomers',
        IMPORT_TAX_RATES: 'importTaxRates',
        INVOICE_STATUS: {
            DRAFT: 'DRAFT',
            AWAITING_APPROVAL: 'AWT_APPROVAL',
            AWAITING_PAYMENT: 'AWT_PAYMENT',
        },
        IMPORT_TRACKING_CATEGORIES: 'importTrackingCategories',
        MAPPINGS: 'mappings',
        TRACKING_CATEGORY_PREFIX: 'trackingCategory_',
        TRACKING_CATEGORY_OPTIONS: {
            DEFAULT: 'DEFAULT',
            TAG: 'TAG',
            REPORT_FIELD: 'REPORT_FIELD',
        },
        ACCOUNTING_METHOD: 'accountingMethod',
        TRAVEL_BILLING_PAYABLE_ACCOUNT: 'travelInvoicingPayableAccountID',
        DEFAULT_VENDOR: 'defaultVendor',
    },

    SAGE_INTACCT_MAPPING_VALUE: {
        NONE: 'NONE',
        DEFAULT: 'DEFAULT',
        TAG: 'TAG',
        REPORT_FIELD: 'REPORT_FIELD',
    },

    CERTINIA_PREREQUISITES: {
        PAGE_NAME: {
            INSTALL_BUNDLE: 'installBundle',
            SETUP_CONTACTS: 'setupContacts',
            OAUTH: 'oauth',
        },
        STEP_INDEX_LIST: ['1', '2', '3'],
    },

    /** Salesforce package install URLs for the Certinia Expensify bundles (see help: Connect to Certinia). */
    CERTINIA_PSA_BUNDLE_INSTALL_URL: {
        PRODUCTION: 'https://login.salesforce.com/packaging/installPackage.apexp?p0=04t2M000002J0BM',
        SANDBOX: 'https://test.salesforce.com/packaging/installPackage.apexp?p0=04t2M000002J0BH',
    },
    CERTINIA_FFA_BUNDLE_INSTALL_URL: {
        PRODUCTION: 'https://login.salesforce.com/packaging/installPackage.apexp?p0=04t4p000001UQVo',
        SANDBOX: 'https://test.salesforce.com/packaging/installPackage.apexp?p0=04t4p000001UQVo',
    },

    CERTINIA_PSA_BUNDLE_VERSION: '1.3',
    CERTINIA_FFA_BUNDLE_VERSION: '1.4',

    CERTINIA_CONFIG: {
        COMPANY_ID: 'companyID',
        EXPORTER: 'exporter',
        EXPORT_STATUS: 'exportStatus',
        EXPORT_DATE: 'exportDate',
        VENDOR_ACCOUNT: 'vendorAccount',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CODING_DIMENSION1: 'dimension1',
        CODING_DIMENSION2: 'dimension2',
        CODING_DIMENSION3: 'dimension3',
        CODING_DIMENSION4: 'dimension4',
        SYNC_TAX: 'syncTax',
        AUTO_SYNC_ENABLED: 'autoSyncEnabled',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        PARENT_TAG_MAPPING: 'parentTagMapping',
        SYNC_MILESTONES: 'syncMilestones',
        TAX_NON_BILLABLE: 'taxNonBillable',
        EXPORT_FOREIGN_CURRENCY: 'exportForeignCurrency',
        COMPANY: 'company',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
    },

    // These are the native values stored in the connection's export.exportStatus config, shared with
    // OldDot and pushed to Certinia at export time. COMPLETE/IN_PROGRESS apply to FFA, APPROVED/SUBMITTED to PSA.
    CERTINIA_EXPORT_STATUS: {
        COMPLETE: 'Complete',
        IN_PROGRESS: 'In Progress',
        APPROVED: 'Approved',
        SUBMITTED: 'Submitted',
    },

    CERTINIA_REPORT_EXPORT_STATUS: {
        APPROVED: 'Approved',
        SUBMITTED: 'Submitted',
    },

    CERTINIA_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
    },

    CERTINIA_MAPPING_VALUE: {
        DEFAULT: 'DEFAULT',
        TAG: 'TAG',
        REPORT_FIELD: 'REPORT_FIELD',
    },

    /** FFA vs PSA expense export destination */
    CERTINIA_EXPORT_DESTINATION: {
        PAYABLE_INVOICE: 'PAYABLE_INVOICE',
        EXPENSE_REPORT: 'EXPENSE_REPORT',
    },

    /** PSA parent tag mapping mode */
    CERTINIA_PARENT_TAG_MAPPING: {
        PARENT_TAG_PROJECTS_AND_ASSIGNMENTS: 'PROJECTS_AND_ASSIGNMENTS',
        PARENT_TAG_PROJECTS: 'PROJECTS',
        PARENT_TAG_ASSIGNMENTS: 'ASSIGNMENTS',
    },

    SAGE_INTACCT_CONFIG: {
        MAPPINGS: {
            DEPARTMENTS: 'departments',
            CLASSES: 'classes',
            LOCATIONS: 'locations',
            CUSTOMERS: 'customers',
            PROJECTS: 'projects',
        },
        SYNC_ITEMS: 'syncItems',
        TAX: 'tax',
        TAX_SOLUTION_ID: 'taxSolutionID',
        EXPORT_DATE: 'exportDate',
        NON_REIMBURSABLE_CREDIT_CARD_VENDOR: 'nonReimbursableCreditCardChargeDefaultVendor',
        NON_REIMBURSABLE_VENDOR: 'nonReimbursableVendor',
        REIMBURSABLE_VENDOR: 'reimbursableExpenseReportDefaultVendor',
        NON_REIMBURSABLE_ACCOUNT: 'nonReimbursableAccount',
        NON_REIMBURSABLE: 'nonReimbursable',
        EXPORTER: 'exporter',
        REIMBURSABLE: 'reimbursable',
        AUTO_SYNC: 'autoSync',
        AUTO_SYNC_ENABLED: 'enabled',
        IMPORT_EMPLOYEES: 'importEmployees',
        CAN_CREATE_VENDORS: 'canCreateVendors',
        APPROVAL_MODE: 'approvalMode',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        REIMBURSEMENT_ACCOUNT_ID: 'reimbursementAccountID',
        ENTITY: 'entity',
        DIMENSION_PREFIX: 'dimension_',
        ACCOUNTING_METHOD: 'accountingMethod',
        TRAVEL_BILLING_PAYABLE_ACCOUNT: 'travelInvoicingPayableAccountID',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
    },

    SAGE_INTACCT: {
        APPROVAL_MODE: {
            APPROVAL_MANUAL: 'APPROVAL_MANUAL',
        },
    },

    GUSTO: {
        APPROVAL_MODE: {
            BASIC: 'APPROVAL_SUBMIT_AND_APPROVE',
            MANAGER: 'APPROVAL_ADVANCED',
            CUSTOM: 'APPROVAL_MANUAL',
        },
    },

    ZENEFITS: {
        APPROVAL_MODE: {
            BASIC: 'APPROVAL_SUBMIT_AND_APPROVE',
            MANAGER: 'APPROVAL_ADVANCED',
            CUSTOM: 'APPROVAL_MANUAL',
        },
    },

    MERGE: {
        APPROVAL_MODE: {
            BASIC: 'basic',
            MANAGER: 'manager',
            ADVANCED: 'advanced',
            CUSTOM: 'custom',
        },
        ATS_APPROVER_FIELD: {
            RECRUITER: 'recruiter',
            HIRING_MANAGER: 'hiringManager',
            RECRUITING_COORDINATOR: 'coordinator',
        },
        ATS_FILTER_TYPE: {
            TAGS: 'tags',
            STAGES: 'stages',
            OFFICES: 'offices',
        },
        CATEGORY: {
            HRIS: 'hris',
            ATS: 'ats',
        },
        COOKIE_CLEAR_DELAY_MS: 500,
        SYNC_STATUS: {
            SYNCING: 'SYNCING',
            DONE: 'DONE',
            FAILED: 'FAILED',
            DISABLED: 'DISABLED',
        },
        SYNC_TYPE: {
            INITIAL: 'initial',
            MANUAL: 'manual',
            AUTO: 'auto',
            WEBHOOK: 'webhook',
        },

        /** Maximum number of manual syncs ("Sync now") allowed within the rolling window */
        MANUAL_SYNC_LIMIT: 2,

        /** Rolling window (in milliseconds) over which manual syncs are counted against MANUAL_SYNC_LIMIT (24 hours) */
        MANUAL_SYNC_WINDOW_MS: 24 * 60 * 60 * 1000,
    },

    QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE: {
        VENDOR_BILL: 'bill',
        CHECK: 'check',
        JOURNAL_ENTRY: 'journal_entry',
    },

    QUICKBOOKS_NON_REIMBURSABLE_ACCOUNT_TYPE: {
        CREDIT_CARD: 'credit_card',
        DEBIT_CARD: 'debit_card',
    },

    QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE: {
        VENDOR_BILL: 'VENDOR_BILL',
        CHECK: 'CHECK',
        JOURNAL_ENTRY: 'JOURNAL_ENTRY',
    },

    SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE: {
        EXPENSE_REPORT: 'EXPENSE_REPORT',
        VENDOR_BILL: 'VENDOR_BILL',
    },

    SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE: {
        CREDIT_CARD_CHARGE: 'CREDIT_CARD_CHARGE',
        VENDOR_BILL: 'VENDOR_BILL',
    },

    XERO_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    SAGE_INTACCT_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    NETSUITE_CONFIG: {
        SUBSIDIARY: 'subsidiary',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE_EXPENSES_EXPORT_DESTINATION: 'reimbursableExpensesExportDestination',
        NON_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION: 'nonreimbursableExpensesExportDestination',
        DEFAULT_VENDOR: 'defaultVendor',
        GUEST_EXPORT_POOL_EMPLOYEE: 'guestExportPoolEmployee',
        GUEST_EXPORT_POOL_VENDOR: 'guestExportPoolVendor',
        CREDIT_CARD_ACCOUNT: 'creditCardAccount',
        TRAVEL_BILLING_PAYABLE_ACCOUNT: 'travelInvoicingPayableAccountID',
        TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE: 'travelInvoicingJournalPostingPreference',
        REIMBURSABLE_PAYABLE_ACCOUNT: 'reimbursablePayableAccount',
        PAYABLE_ACCT: 'payableAcct',
        JOURNAL_POSTING_PREFERENCE: 'journalPostingPreference',
        RECEIVABLE_ACCOUNT: 'receivableAccount',
        INVOICE_ITEM_PREFERENCE: 'invoiceItemPreference',
        INVOICE_ITEM: 'invoiceItem',
        TAX_POSTING_ACCOUNT: 'taxPostingAccount',
        PROVINCIAL_TAX_POSTING_ACCOUNT: 'provincialTaxPostingAccount',
        ALLOW_FOREIGN_CURRENCY: 'allowForeignCurrency',
        EXPORT_TO_NEXT_OPEN_PERIOD: 'exportToNextOpenPeriod',
        SPLIT_EXPORTS_BY_POSTING_PERIOD: 'splitExportsByPostingPeriod',
        IMPORT_FIELDS: ['departments', 'classes', 'locations'],
        AUTO_SYNC: 'autoSync',
        ACCOUNTING_METHOD: 'accountingMethod',
        REIMBURSEMENT_ACCOUNT_ID: 'reimbursementAccountID',
        COLLECTION_ACCOUNT: 'collectionAccount',
        AUTO_CREATE_ENTITIES: 'autoCreateEntities',
        CAN_CREATE_VENDORS: 'canCreateVendors',
        APPROVAL_ACCOUNT: 'approvalAccount',
        FX_EXPENSE_ACCOUNT: 'fxExpenseAccount',
        CUSTOM_FORM_ID_OPTIONS: 'customFormIDOptions',
        TOKEN_INPUT: {
            STEP_INDEX_LIST: ['1', '2', '3', '4'],
            OAUTH_STEP_INDEX_LIST: ['1', '2', '3', '4'],
            PAGE_NAME: {
                INSTALL: 'install',
                AUTHENTICATION: 'authentication',
                SOAP: 'soap',
                ACCESS_TOKEN: 'access-token',
                CREDENTIALS: 'credentials',
                OAUTH: 'enable-oauth',
                REST: 'enable-rest',
            },
            AUTH_TYPE: {
                TBA: 'tba',
                OAUTH2: 'oauth2',
            },
            STEP_KEYS: {
                install: 'installBundle',
                authentication: 'enableTokenAuthentication',
                soap: 'enableSoapServices',
                'access-token': 'createAccessToken',
                credentials: 'enterCredentials',
                'enable-oauth': 'enableOAuth',
                'enable-rest': 'enableRestWebServices',
            },
        },
        AUTH_TYPE: {
            OAUTH2: 'oauth2',
        },
        IMPORT_CUSTOM_FIELDS: {
            CUSTOM_SEGMENTS: 'customSegments',
            CUSTOM_LISTS: 'customLists',
        },
        CUSTOM_SEGMENT_FIELDS: ['segmentName', 'internalID', 'scriptID', 'mapping'],
        CUSTOM_FORM_ID_ENABLED: 'enabled',
        CUSTOM_FORM_ID_TYPE: {
            REIMBURSABLE: 'reimbursable',
            NON_REIMBURSABLE: 'nonReimbursable',
        },
        SYNC_OPTIONS: {
            SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
            SYNC_PEOPLE: 'syncPeople',
            ENABLE_NEW_CATEGORIES: 'enableNewCategories',
            EXPORT_REPORTS_TO: 'exportReportsTo',
            EXPORT_VENDOR_BILLS_TO: 'exportVendorBillsTo',
            EXPORT_JOURNALS_TO: 'exportJournalsTo',
            SYNC_TAX: 'syncTax',
            CROSS_SUBSIDIARY_CUSTOMERS: 'crossSubsidiaryCustomers',
            CUSTOMER_MAPPINGS: {
                CUSTOMERS: 'customers',
                JOBS: 'jobs',
            },
        },
        NETSUITE_ADD_CUSTOM_SEGMENT: {
            STEP_INDEX_LIST: ['1', '2', '3', '4', '5', '6'],
            PAGE_NAME: {
                TYPE: 'type',
                NAME: 'name',
                INTERNAL_ID: 'internal-id',
                SCRIPT_ID: 'script-id',
                MAPPING_TITLE: 'mapping-title',
                CONFIRM: 'confirm',
            },
        },
        NETSUITE_ADD_CUSTOM_LIST: {
            STEP_INDEX_LIST: ['1', '2', '3', '4'],
            PAGE_NAME: {
                NAME: 'name',
                FIELD_ID: 'field-id',
                MAPPING_TITLE: 'mapping-title',
                CONFIRM: 'confirm',
            },
        },
    },

    NETSUITE_CUSTOM_FIELD_SUBSTEP_INDEXES: {
        CUSTOM_LISTS: {
            CUSTOM_LIST_PICKER: 0,
            TRANSACTION_FIELD_ID: 1,
            MAPPING: 2,
            CONFIRM: 3,
        },
        CUSTOM_SEGMENTS: {
            SEGMENT_TYPE: 0,
            SEGMENT_NAME: 1,
            INTERNAL_ID: 2,
            SCRIPT_ID: 3,
            MAPPING: 4,
            CONFIRM: 5,
        },
    },

    NETSUITE_CUSTOM_RECORD_TYPES: {
        CUSTOM_SEGMENT: 'customSegment',
        CUSTOM_RECORD: 'customRecord',
    },

    NETSUITE_FORM_STEPS_HEADER_HEIGHT: 40,

    NETSUITE_IMPORT: {
        HELP_LINKS: {
            CUSTOM_SEGMENTS: 'https://help.expensify.com/articles/expensify-classic/integrations/accounting-integrations/NetSuite#custom-segments',
            CUSTOM_LISTS: 'https://help.expensify.com/articles/expensify-classic/integrations/accounting-integrations/NetSuite#custom-lists',
        },
    },

    NETSUITE_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        EXPORTED: 'EXPORTED',
        SUBMITTED: 'SUBMITTED',
    },

    NETSUITE_EXPORT_DESTINATION: {
        CREDIT_CARD_CHARGE: 'CREDIT_CARD_CHARGE',
        EXPENSE_REPORT: 'EXPENSE_REPORT',
        VENDOR_BILL: 'VENDOR_BILL',
        JOURNAL_ENTRY: 'JOURNAL_ENTRY',
    },

    NETSUITE_MAP_EXPORT_DESTINATION: {
        CREDIT_CARD_CHARGE: 'creditCardCharge',
        EXPENSE_REPORT: 'expenseReport',
        VENDOR_BILL: 'vendorBill',
        JOURNAL_ENTRY: 'journalEntry',
    },

    NETSUITE_INVOICE_ITEM_PREFERENCE: {
        CREATE: 'create',
        SELECT: 'select',
    },

    NETSUITE_JOURNAL_POSTING_PREFERENCE: {
        JOURNALS_POSTING_INDIVIDUAL_LINE: 'JOURNALS_POSTING_INDIVIDUAL_LINE',
        JOURNALS_POSTING_TOTAL_LINE: 'JOURNALS_POSTING_TOTAL_LINE',
    },

    NETSUITE_EXPENSE_TYPE: {
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonreimbursable',
    },

    NETSUITE_REPORTS_APPROVAL_LEVEL: {
        REPORTS_APPROVED_NONE: 'REPORTS_APPROVED_NONE',
        REPORTS_SUPERVISOR_APPROVED: 'REPORTS_SUPERVISOR_APPROVED',
        REPORTS_ACCOUNTING_APPROVED: 'REPORTS_ACCOUNTING_APPROVED',
        REPORTS_APPROVED_BOTH: 'REPORTS_APPROVED_BOTH',
    },

    NETSUITE_VENDOR_BILLS_APPROVAL_LEVEL: {
        VENDOR_BILLS_APPROVED_NONE: 'VENDOR_BILLS_APPROVED_NONE',
        VENDOR_BILLS_APPROVAL_PENDING: 'VENDOR_BILLS_APPROVAL_PENDING',
        VENDOR_BILLS_APPROVED: 'VENDOR_BILLS_APPROVED',
    },

    NETSUITE_JOURNALS_APPROVAL_LEVEL: {
        JOURNALS_APPROVED_NONE: 'JOURNALS_APPROVED_NONE',
        JOURNALS_APPROVAL_PENDING: 'JOURNALS_APPROVAL_PENDING',
        JOURNALS_APPROVED: 'JOURNALS_APPROVED',
    },

    NETSUITE_ACCOUNT_TYPE: {
        ACCOUNTS_PAYABLE: '_accountsPayable',
        ACCOUNTS_RECEIVABLE: '_accountsReceivable',
        OTHER_CURRENT_LIABILITY: '_otherCurrentLiability',
        CREDIT_CARD: '_creditCard',
        BANK: '_bank',
        OTHER_CURRENT_ASSET: '_otherCurrentAsset',
        LONG_TERM_LIABILITY: '_longTermLiability',
        EXPENSE: '_expense',
    },

    NETSUITE_APPROVAL_ACCOUNT_DEFAULT: 'APPROVAL_ACCOUNT_DEFAULT',

    NETSUITE_PAYABLE_ACCOUNT_DEFAULT_VALUE: '',

    /**
     * Countries where tax setting is permitted (Strings are in the format of Netsuite's Country type/enum)
     *
     * Should mirror the list on the OldDot.
     */
    NETSUITE_TAX_COUNTRIES: [
        '_argentina',
        '_australia',
        '_austria',
        '_azerbaijan',
        '_belgium',
        '_brazil',
        '_bulgaria',
        '_canada',
        '_chile',
        '_china',
        '_colombia',
        '_costaRica',
        '_croatia',
        '_croatiaHrvatska',
        '_cyprus',
        '_czechRepublic',
        '_denmark',
        '_egypt',
        '_estonia',
        '_finland',
        '_france',
        '_georgia',
        '_germany',
        '_ghana',
        '_greece',
        '_hongKong',
        '_hungary',
        '_india',
        '_indonesia',
        '_iranIslamicRepublicOf',
        '_ireland',
        '_israel',
        '_italy',
        '_japan',
        '_jordan',
        '_kenya',
        '_koreaRepublicOf',
        '_koreaTheRepublicOf',
        '_kuwait',
        '_latvia',
        '_lebanon',
        '_lithuania',
        '_luxembourg',
        '_malaysia',
        '_malta',
        '_mexico',
        '_morocco',
        '_myanmar',
        '_netherlands',
        '_newZealand',
        '_nigeria',
        '_norway',
        '_pakistan',
        '_philippines',
        '_poland',
        '_portugal',
        '_romania',
        '_saudiArabia',
        '_serbia',
        '_singapore',
        '_slovakRepublic',
        '_slovakia',
        '_slovenia',
        '_southAfrica',
        '_spain',
        '_sriLanka',
        '_sweden',
        '_switzerland',
        '_taiwan',
        '_thailand',
        '_turkey',
        '_turkiye',
        '_ukraine',
        '_unitedArabEmirates',
        '_unitedKingdom',
        '_unitedKingdomGB',
        '_vietnam',
        '_vietNam',
    ] as string[],

    QUICKBOOKS_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE: {
        CREDIT_CARD: 'credit_card',
        DEBIT_CARD: 'debit_card',
        VENDOR_BILL: 'bill',
    },

    /** The rules file QuickBooks Online exports. Its codes are undocumented, so a code missing here is treated as unsupported */
    QUICKBOOKS_ONLINE_RULES_IMPORT: {
        /** Lower-cased headers of the columns the importer reads */
        COLUMN_HEADER: {
            CONDITIONS: 'rule conditions',
            OUTPUTS: 'rule outputs',
        },

        /** The `ruleType` of a condition in the `ruleConditions` list */
        RULE_TYPE: {
            AMOUNT_EQUALS: 2,
            AMOUNT_GREATER_THAN: 3,
            AMOUNT_LESS_THAN: 4,
            CONTAINS: 6,
            DOES_NOT_CONTAIN: 8,
            MONEY_DIRECTION: 10,
            IS_EXACTLY: 13,
        },

        /** The value of a `MONEY_DIRECTION` condition on a rule for withdrawals. Deposits are `1` */
        MONEY_OUT: '-1',

        /** The `actionType` of an output in the `ruleActions` list */
        ACTION_TYPE: {
            CATEGORY: 0,
            MEMO: 1,
            CLASS: 2,
            LOCATION: 3,
            PAYEE: 5,
            SPLIT: 6,
            TRANSACTION_TYPE: 7,
            AUTO_ADD: 8,
            MEMO_APPEND: 9,
            EXCLUDE: 12,
            CUSTOMER: 14,
            PRODUCT_SERVICE: 16,
        },

        /** The value of a `TRANSACTION_TYPE` output on a rule that records a check. A rule that records an expense, the default, has no such output */
        CHECK_TRANSACTION_TYPE: '3',

        /** The QuickBooks Online dimensions an output can set, which the connection imports as tags or report fields */
        DIMENSION: {
            CLASS: 'class',
            CUSTOMER: 'customer',
            LOCATION: 'location',
        },

        /** The names the QuickBooks Online sync gives the tag list of each dimension. Older companies call customers jobs */
        DIMENSION_TAG_LIST_NAMES: {
            class: ['Classes'],
            customer: ['Customers/Projects', 'Customers/Jobs'],
            location: ['Locations'],
        },
    },

    // The vendor-name portion for card expenses that don't match an existing vendor. It is untranslated on purpose
    // so the rendered helper text names the vendor record the admin sees in QuickBooks Online or Sage Intacct.
    // Translations own the sentence punctuation because the name can appear mid-sentence.
    NON_REIMBURSABLE_FALLBACK_VENDOR_NAME: {
        CREDIT_CARD: 'Credit Card Misc',
        DEBIT_CARD: 'Debit Card Misc',
    },

    QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE: {
        CREDIT_CARD: 'CREDIT_CARD_CHARGE',
        CHECK: 'CHECK',
        VENDOR_BILL: 'VENDOR_BILL',
    },

    QBD_CREDIT_CARD_DEFAULT_VENDOR_NAME: 'Credit Card Misc.',

    RILLET_CONFIG: {
        SUBSIDIARY_ID: 'subsidiaryID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        REIMBURSEMENT_ACCOUNT_CODE: 'reimbursementAccountCode',
        DEFAULT_VENDORID: 'defaultVendorID',
        CREDIT_CARD_ACCOUNTCODE: 'creditCardAccountCode',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_CREATE_VENDOR: 'autoCreateVendor',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_CODE: 'billPaymentAccountCode',
        FX_EXPENSE_ACCOUNT_CODE: 'fxExpenseAccountCode',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
        SETTLEMENT_STREAM_PREFIX: 'settlementStream_',
    },

    /**
     * The UK/EU Expensify Card program settles in GBP or EUR. The backend keeps the settings of each
     * currency under a key made of the card program and the currency.
     */
    RILLET_SETTLEMENT_STREAM: {
        GBP: 'GB:GBP',
        EUR: 'GB:EUR',
    },

    RILLET_SETTLEMENT_STREAM_SETTING: {
        ENABLED: 'enabled',
        BANK_ACCOUNT_ID: 'bankAccountID',
    },

    RILLET_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    RILLET_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
        REIMBURSEMENT: 'REIMBURSEMENT',
    },

    RILLET_EXPORT_NON_REIMBURSABLE: {
        CREDIT_CARD_CHARGE: 'CREDIT_CARD_CHARGE',
    },

    RILLET_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    RILLET_ACCOUNT_STATUS: {
        ACTIVE: 'ACTIVE',
        INACTIVE: 'INACTIVE',
    },

    RILLET_ACCOUNT_TYPE: {
        ASSET: 'ASSET',
        LIABILITY: 'LIABILITY',
        EQUITY: 'EQUITY',
        EXPENSE: 'EXPENSE',
        INCOME: 'INCOME',
    },

    RILLET_ACCOUNT_SUBTYPE: {
        CREDIT_CARD: 'Credit Card',
        ACCOUNTS_PAYABLE: 'Accounts Payable',
        OTHER_LONG_TERM_LIABILITY: 'Other Long Term Liability',
    },

    DUALENTRY_CONFIG: {
        SUBSIDIARY_ID: 'subsidiaryID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        DEFAULT_VENDORID: 'defaultVendorID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_CREATE_VENDOR: 'autoCreateVendor',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_ID: 'billPaymentAccountID',
        FX_EXPENSE_ACCOUNT_ID: 'fxExpenseAccountID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
    },

    /**
     * The UK/EU Expensify Card program settles in GBP or EUR. The backend keeps the settings of each
     * currency under a key made of the card program and the currency.
     */
    ACCOUNTING_SETTLEMENT_STREAM: {
        GBP: 'GB:GBP',
        EUR: 'GB:EUR',
    },

    ACCOUNTING_SETTLEMENT_STREAM_PREFIX: 'settlementStream_',

    ACCOUNTING_SETTLEMENT_STREAM_SETTING: {
        ENABLED: 'enabled',
        BANK_ACCOUNT_ID: 'bankAccountID',
        CARD_ACCOUNT_ID: 'cardAccountID',
    },

    DUALENTRY_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    DUALENTRY_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
    },

    DUALENTRY_EXPORT_NON_REIMBURSABLE: {
        DIRECT_EXPENSE: 'DIRECT_EXPENSE',
    },

    DUALENTRY_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    DUALENTRY_TAX_TYPE: {
        VAT: 'VAT',
        GST: 'GST',
    },

    DUALENTRY_ACCOUNT_TYPE: {
        EXPENSE: 'expense',
        CREDIT_CARD: 'credit_card',
        BANK: 'bank',
        ACCOUNTS_PAYABLE: 'accounts_payable',
        OTHER_CURRENT_LIABILITY: 'other_current_liability',
    },

    CAMPFIRE_CONFIG: {
        SUBSIDIARY_ID: 'subsidiaryID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        DEFAULT_VENDORID: 'defaultVendorID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_CREATE_VENDOR: 'autoCreateVendor',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_ID: 'billPaymentAccountID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
    },

    CAMPFIRE_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    CAMPFIRE_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
    },

    CAMPFIRE_EXPORT_NON_REIMBURSABLE: {
        JOURNAL_ENTRY: 'JOURNAL_ENTRY',
    },

    CAMPFIRE_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    CAMPFIRE_ACCOUNT_TYPE: {
        OPERATING_EXPENSES: 'OPERATING_EXPENSES',
        LIABILITY: 'LIABILITY',
        ASSET: 'ASSET',
    },

    CAMPFIRE_ACCOUNT_SUBTYPE: {
        EXPENSE: 'EXPENSE',
        LONG_TERM_LIABILITY: 'LONG_TERM_LIABILITY',
        CREDIT_CARD: 'CREDIT_CARD',
        BANK: 'BANK',
        OTHER_CURRENT_ASSET: 'OTHER_CURRENT_ASSET',
        OTHER_CURRENT_LIABILITY: 'OTHER_CURRENT_LIABILITY',
    },

    CAMPFIRE_VENDOR_TYPE: {
        VENDOR: 'vendor',
        CUSTOMER: 'customer',
        EMPLOYEE: 'employee',
    },

    DIGITS_CONFIG: {
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        DEFAULT_VENDORID: 'defaultVendorID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_ID: 'billPaymentAccountID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
    },

    // Digits dimensions that can import as tags. Departments are the only dimension the Digits API exposes so far.
    DIGITS_FIELD: {
        DEPARTMENTS: 'departments',
    },

    DIGITS_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    DIGITS_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
    },

    DIGITS_EXPORT_NON_REIMBURSABLE: {
        TRANSACTION: 'TRANSACTION',
    },

    DIGITS_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    // The Digits chart of accounts subtypes that account pickers filter on. Every other subtype only imports as a category.
    DIGITS_ACCOUNT_SUBTYPE: {
        BANK_ACCOUNTS: 'BankAccounts',
        CREDIT_CARDS: 'CreditCards',
        OTHER_CURRENT_LIABILITIES: 'OtherCurrentLiabilities',
    },

    ODOO_CONFIG: {
        SUBSIDIARY_ID: 'subsidiaryID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        DEFAULT_VENDOR_ID: 'defaultVendorID',
        AUTO_SYNC: 'autoSync',
        ACCOUNTING_METHOD: 'accountingMethod',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_JOURNAL_ID: 'billPaymentJournalID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_JOURNAL_ID: 'settlementsJournalID',
        SYNC_TRAVEL_INVOICING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_INVOICING_SETTLEMENTS_JOURNAL_ID: 'travelInvoicingSettlementsJournalID',
        TRAVEL_INVOICING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
    },

    ODOO_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    ODOO_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
    },

    ODOO_EXPORT_NON_REIMBURSABLE: {
        JOURNAL_ENTRY: 'JOURNAL_ENTRY',
    },

    ODOO_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    /** Odoo's own account type values, as the sync stores them on each account */
    ODOO_ACCOUNT_TYPE: {
        BANK_AND_CASH: 'asset_cash',
        CREDIT_CARD: 'liability_credit_card',
        CURRENT_LIABILITIES: 'liability_current',
    },

    /** Odoo journal types. Bill payments and settlements go through bank journals only. */
    ODOO_JOURNAL_TYPE: {
        BANK: 'bank',
    },

    COUNT_CONFIG: {
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        DEFAULT_VENDORID: 'defaultVendorID',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        CARD_HAS_FEED_PREFIX: 'cardHasFeed_',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_ID: 'billPaymentAccountID',
        BILL_PAYMENT_ACCOUNT_HAS_FEED: 'billPaymentAccountHasFeed',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
    },

    // The COUNT account classifications that the Advanced account pickers filter on
    COUNT_ACCOUNT_SUB_TYPE: {
        // COUNT's docs name the bank subtype `Bank` in one place and `Cash and Bank` in another, and the subtype list depends
        // on the workspace's country, so the bank pickers accept all three names
        CASH_AND_BANK: 'Cash & Bank',
        CASH_AND_BANK_IN_WORDS: 'Cash and Bank',
        BANK: 'Bank',
        CREDIT_CARDS: 'Credit Cards',
        CURRENT_LIABILITIES: 'Current Liabilities',
    },

    COUNT_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    COUNT_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    ZOHO_BOOKS_CONFIG: {
        SUBSIDIARY_ID: 'subsidiaryID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        CREDIT_CARD_ACCOUNT_ID: 'creditCardAccountID',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        DEFAULT_VENDORID: 'defaultVendorID',
        TRAVEL_BILLING_PAYABLE_ACCOUNT_ID: 'travelInvoicingPayableAccountID',
        ACCOUNTING_METHOD: 'accountingMethod',
        AUTO_CREATE_VENDOR: 'autoCreateVendor',
        AUTO_SYNC: 'autoSync',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        BILL_PAYMENT_ACCOUNT_ID: 'billPaymentAccountID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        SYNC_TRAVEL_BILLING_SETTLEMENTS: 'syncTravelInvoicingSettlements',
        TRAVEL_BILLING_SETTLEMENTS_BANK_ACCOUNT_ID: 'travelInvoicingSettlementsBankAccountID',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
    },

    ZOHO_BOOKS_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    ZOHO_BOOKS_EXPORT_REIMBURSABLE: {
        VENDOR_BILL: 'VENDOR_BILL',
    },

    ZOHO_BOOKS_EXPORT_NON_REIMBURSABLE: {
        EXPENSE: 'EXPENSE',
    },

    ZOHO_BOOKS_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    // Zoho Books accounts have one account_type. These are the lowercase values the API returns.
    ZOHO_BOOKS_ACCOUNT_TYPE: {
        BANK: 'bank',
        CASH: 'cash',
        CREDIT_CARD: 'credit_card',
        OTHER_CURRENT_LIABILITY: 'other_current_liability',
        EXPENSE: 'expense',
        COST_OF_GOODS_SOLD: 'cost_of_goods_sold',
        OTHER_EXPENSE: 'other_expense',
    },

    ZOHO_BOOKS_VENDOR_TYPE: {
        VENDOR: 'vendor',
        CUSTOMER: 'customer',
    },

    BUSINESS_CENTRAL_CONFIG: {
        COMPANY_ID: 'companyID',
        ENABLE_NEW_CATEGORIES: 'enableNewCategories',
        SYNC_TAX_RATES: 'syncTaxRates',
        SYNC_ITEMS: 'syncItems',
        FIELD_MAPPING_PREFIX: 'fieldMapping_',
        EXPORTER: 'exporter',
        EXPORT_DATE: 'exportDate',
        REIMBURSABLE: 'reimbursable',
        NON_REIMBURSABLE: 'nonReimbursable',
        REIMBURSABLE_ACCOUNT: 'reimbursableAccount',
        NON_REIMBURSABLE_ACCOUNT: 'nonReimbursableAccount',
        DEFAULT_VENDOR_ID: 'defaultVendorID',
        PAYMENT_METHOD_CODE: 'paymentMethodCode',
        EXPORT_TO_MULTIPLE_ACCOUNTS: 'exportToMultipleAccounts',
        CARD_PROGRAM_ACCOUNT_PREFIX: 'cardProgramAccount_',
        AUTO_SYNC: 'autoSync',
        ACCOUNTING_METHOD: 'accountingMethod',
        EXPORT_TO_NEXT_OPEN_PERIOD: 'exportToNextOpenPeriod',
        SYNC_REIMBURSED_REPORTS: 'syncReimbursedReports',
        REIMBURSEMENT_BANK_ACCOUNT_ID: 'reimbursementBankAccountID',
        SYNC_EXPENSIFY_CARD_SETTLEMENTS: 'syncExpensifyCardSettlements',
        SETTLEMENTS_BANK_ACCOUNT_ID: 'settlementsBankAccountID',
        POSTING_MODE: 'postingMode',
        AUTO_CREATE_ENTITIES: 'autoCreateEntities',
    },

    BUSINESS_CENTRAL_EXPORT_DATE: {
        LAST_EXPENSE: 'LAST_EXPENSE',
        REPORT_EXPORTED: 'REPORT_EXPORTED',
        REPORT_SUBMITTED: 'REPORT_SUBMITTED',
    },

    /** Business Central document an expense exports to */
    BUSINESS_CENTRAL_EXPORT_DESTINATION: {
        JOURNAL_ENTRY: 'JOURNAL_ENTRY',
        PURCHASE_INVOICE: 'PURCHASE_INVOICE',
    },

    /** Whether an exported Business Central document is only created or also posted */
    BUSINESS_CENTRAL_POSTING_MODE: {
        CREATE_ONLY: 'CREATE_ONLY',
        CREATE_AND_POST: 'CREATE_AND_POST',
    },

    BUSINESS_CENTRAL_MAPPING_VALUE: {
        NONE: 'NONE',
        TAG: 'TAG',
    },

    BUSINESS_CENTRAL_FIELD_MAPPING: {
        CUSTOMERS: 'customers',
        PROJECTS: 'projects',
    },

    /**
     * How far a Business Central vendor is blocked. `_x0020_` is the unblocked value Business Central
     * sends, `PAYMENT` still allows purchase invoices, and `ALL` forbids every transaction.
     */
    BUSINESS_CENTRAL_VENDOR_BLOCKED: {
        NONE: '_x0020_',
        PAYMENT: 'Payment',
        ALL: 'All',
    },

    UPDATE_PERSONAL_BANK_ACCOUNT: {
        PAGE_NAME: {
            LEGAL_NAME: 'legal-name',
            ADDRESS: 'address',
            PHONE_NUMBER: 'phone-number',
        },
    },

    ADD_PERSONAL_BANK_ACCOUNT: {
        SUB_PAGE_NAMES: {
            PLAID_BANK_ACCOUNT: 'plaid',
            MANUAL_BANK_ACCOUNT_DETAILS: 'manual',
            LEGAL_NAME: 'legal-name',
            ADDRESS: 'address',
            PHONE_NUMBER: 'phone-number',
            CONFIRMATION: 'confirmation',
            VALIDATE_CODE: 'validate-code',
            SUCCESS: 'success',
        },
    },

    MISSING_PERSONAL_DETAILS: {
        STEP_INDEX_LIST: ['1', '2', '3', '4'],
        STEP_INDEX_LIST_WITH_PIN: ['1', '2', '3', '4', '5'],
        PAGE_NAME: {
            LEGAL_NAME: 'legal-name',
            DATE_OF_BIRTH: 'date-of-birth',
            ADDRESS: 'address',
            PHONE_NUMBER: 'phone-number',
            PIN: 'pin',
            CONFIRM: 'confirm',
        },
    },

    SUBSCRIPTION_SIZE: {
        PAGE_NAME: {
            SIZE: 'size',
            CONFIRM: 'confirm',
        },
    },

    MISSING_PERSONAL_DETAILS_INDEXES: {
        MAPPING: {
            LEGAL_NAME: 0,
            DATE_OF_BIRTH: 1,
            ADDRESS: 2,
            PHONE_NUMBER: 3,
            CONFIRM: 4,
        },
        MAPPING_WITH_PIN: {
            LEGAL_NAME: 0,
            DATE_OF_BIRTH: 1,
            ADDRESS: 2,
            PHONE_NUMBER: 3,
            PIN: 4,
            CONFIRM: 5,
        },
    },

    ACCOUNT_ID: CONST_RUNTIME.EXPENSIFY_ACCOUNT_IDS,

    ENVIRONMENT: {
        DEV: 'development',
        STAGING: 'staging',
        QA: 'qa',
        PRODUCTION: 'production',
        ADHOC: 'adhoc',
    },

    SERVER: {
        PRODUCTION: 'production',
        STAGING: 'staging',
        QA: 'qa',
    },

    ENABLE_PAYMENTS: {
        PAGE_NAMES: {
            ADD_BANK_ACCOUNT: 'add-bank-account',
            PERSONAL_INFO: 'personal-info',
            VERIFY_IDENTITY: 'verify-identity',
            FEES_AND_TERMS: 'fees-and-terms',
        },
        ADD_BANK_ACCOUNT_STEP: {
            SUB_PAGE_NAMES: {
                PLAID: 'plaid',
                LEGAL_NAME: 'legal-name',
                ADDRESS: 'address',
                CONFIRMATION: 'confirmation',
            },
        },
        PERSONAL_INFO_STEP: {
            SUB_PAGE_NAMES: {
                LEGAL_NAME: 'legal-name',
                DATE_OF_BIRTH: 'date-of-birth',
                ADDRESS: 'address',
                PHONE_NUMBER: 'phone-number',
                SSN: 'ssn',
                CONFIRMATION: 'confirmation',
            },
        },
        FEES_AND_TERMS_STEP: {
            SUB_PAGE_NAMES: {
                FEES: 'fees',
                TERMS: 'terms',
            },
        },
    },

    WALLET: {
        TRANSFER_METHOD_TYPE: {
            INSTANT: 'instant',
            ACH: 'ach',
        },
        TRANSFER_METHOD_TYPE_FEE: {
            INSTANT: {
                RATE: 1.5,
                MINIMUM_FEE: 25,
            },
            ACH: {
                RATE: 0,
                MINIMUM_FEE: 0,
            },
        },
        // Error field used by the validateCode prompt shown when changing the phone number protected for card 3DS verification
        VALIDATE_CODE_ERROR_FIELD: 'walletPhoneNumber',
        ERROR: {
            // If these get updated, we need to update the codes on the Web side too
            SSN: 'ssnError',
            KBA: 'kbaNeeded',
            KYC: 'kycFailed',
            INCORRECT_VALIDATE_CODE: 'incorrectValidateCode',
            FULL_SSN_NOT_FOUND: 'Full SSN not found',
            MISSING_FIELD: 'Missing required additional details fields',
            WRONG_ANSWERS: 'Wrong answers',
            ONFIDO_FIXABLE_ERROR: 'Onfido returned a fixable error',
            ONFIDO_USER_CONSENT_DENIED: 'user_consent_denied',

            // KBA stands for Knowledge Based Answers (requiring us to show Idology questions)
            KBA_NEEDED: 'KBA needed',
            NO_ACCOUNT_TO_LINK: '405 No account to link to wallet',
            INVALID_WALLET: '405 Invalid wallet account',
            NOT_OWNER_OF_BANK_ACCOUNT: '401 User does not own bank account',
            INVALID_BANK_ACCOUNT: '405 Bank account is not eligible for wallet transfers',
            NOT_OWNER_OF_FUND: '401 User does not own fund',
            INVALID_FUND: '405 Fund is not eligible for wallet transfers',
        },
        STEP: {
            // In the order they appear in the Wallet flow
            ADD_BANK_ACCOUNT: 'AddBankAccountStep',
            ADDITIONAL_DETAILS: 'AdditionalDetailsStep',
            ADDITIONAL_DETAILS_KBA: 'AdditionalDetailsKBAStep',
            ONFIDO: 'OnfidoStep',
            TERMS: 'TermsStep',
            ACTIVATE: 'ActivateStep',
        },
        STEP_NAMES: ['1', '2', '3', '4'],
        SUBSTEP_INDEXES: {
            BANK_ACCOUNT: {
                ACCOUNT_NUMBERS: 0,
                LEGAL_NAME: 1,
                ADDRESS: 2,
            },
            PERSONAL_INFO: {
                LEGAL_NAME: 0,
                DATE_OF_BIRTH: 1,
                ADDRESS: 2,
                PHONE_NUMBER: 3,
                SSN: 4,
            },
        },
        TIER_NAME: {
            PLATINUM: 'PLATINUM',
            GOLD: 'GOLD',
            SILVER: 'SILVER',
            BRONZE: 'BRONZE',
        },
        WEB_MESSAGE_TYPE: {
            STATEMENT: 'STATEMENT_NAVIGATE',
            CONCIERGE: 'CONCIERGE_NAVIGATE',
        },
        BANCORP_WALLET_PROGRAM_ID: '660',
        PROGRAM_ISSUERS: {
            EXPENSIFY_PAYMENTS: 'Expensify Payments LLC',
            BANCORP_BANK: 'The Bancorp Bank, N.A.',
        },
        STATEMENT_ACTIONS: {
            SUBMIT_EXPENSE: 'start/submit/manual',
            PAY_SOMEONE: 'start/pay/manual',
            SPLIT_EXPENSE: 'start/split/manual',
        },
    },

    PLAID: {
        DEFAULT_DATA: {
            bankName: '',
            plaidAccessToken: '',
            bankAccounts: [] as PlaidBankAccount[],
            isLoading: false,
            errors: {},
        },
        // Redirect URI used by the native Plaid SDK on iOS. It is not a registered app route —
        // the SDK handles the OAuth callback itself, so deep-link handlers must ignore this path.
        OAUTH_REDIRECT_PATH_IOS: 'partners/plaid/oauth_ios',
    },

    CLOUDFLARE_ACCESS: {
        // Claimed as an iOS Universal Link in .well-known/apple-app-site-association. Web keeps its own
        // /oauth/callback so a browser-started sign-in is never handed to the app. No screen lives here.
        NATIVE_OAUTH_CALLBACK_PATH: '/oauth/native-callback',
    },

    CLOUDFLARE_CHALLENGE: {
        // Cloudflare attaches this header when a WAF rule answers the request with a challenge page instead of our API
        MITIGATED_HEADER: 'cf-mitigated',
        MITIGATED: {
            CHALLENGE: 'challenge',
        },
        TURNSTILE: {
            // Public sitekey of the widget with pre-clearance enabled. Passing the check makes Cloudflare set a cf_clearance
            // cookie that satisfies the managed-challenge rules on further requests
            // cspell:disable-next-line
            SITEKEY: '0x4AAAAAAFnSe7JVSGF7kNTA',
            SCRIPT_URL: 'https://challenges.cloudflare.com/turnstile/v0/api.js',
        },
    },

    ONFIDO: {
        CONTAINER_ID: 'onfido-mount',
        TYPE: {
            DOCUMENT: 'document',
            FACE: 'face',
        },
        VARIANT: {
            VIDEO: 'video',
        },
        // The backend picks the face report from this value: anything other than "standard" requests a video report, and a
        // missing value falls back to the photo report and fails the check. "VIDEO" is what the previous native SDK sent.
        NATIVE_FACE_VARIANT: {
            VIDEO: 'VIDEO',
        },
        NATIVE_DOCUMENT_SIDE: {
            FRONT: 'front',
            BACK: 'back',
        },
        // The native SDK doesn't export its error categories, so this mirrors the one it uses for camera and microphone errors
        NATIVE_ERROR_CATEGORY: {
            PERMISSIONS: 'Permissions',
        },
        // Lowercase, because iOS sends Swift case names (`cameraPermissionDenied`) while the SDK's types use `PermissionsUnavailable`
        NATIVE_PERMISSION_ERROR_TYPES: ['camerapermissiondenied', 'microphonepermissiondenied', 'permissionsunavailable'],
        DOCUMENT_COUNTRY_CODE: 'USA',
    },

    KYC_WALL_SOURCE: {
        REPORT: 'REPORT', // The user attempted to pay an expense
        ENABLE_WALLET: 'ENABLE_WALLET', // The user clicked on the `Enable wallet` button on the Wallet page
        TRANSFER_BALANCE: 'TRANSFER_BALANCE', // The user attempted to transfer their wallet balance to their bank account or debit card
    },

    OS: {
        WINDOWS: 'Windows',
        MAC_OS: PLATFORM_OS_MACOS,
        ANDROID: 'Android',
        IOS: PLATFORM_IOS,
        LINUX: 'Linux',
        NATIVE: 'Native',
    },

    BROWSER: {
        CHROME: 'chrome',
        SAFARI: 'safari',
        OTHER: 'other',
    },

    // Why PayViaABA left a report out of the ABA file
    ABA_SKIPPED_REPORT_REASON: {
        MISSING_DEPOSIT_ACCOUNT: 'missingDepositAccount',
        NOTHING_TO_PAY: 'nothingToPay',
    },

    PAYMENT_METHODS: {
        DEBIT_CARD: 'debitCard',
        PERSONAL_BANK_ACCOUNT: 'bankAccount',
        BUSINESS_BANK_ACCOUNT: 'businessBankAccount',
        ABA: 'ABA',
    },

    PAYMENT_SELECTED: {
        BBA: 'BBA',
        PBA: 'PBA',
    },

    PAYMENT_METHOD_ID_KEYS: {
        DEBIT_CARD: 'fundID',
        BANK_ACCOUNT: 'bankAccountID',
    },

    /** The payment method a payee still has to set up before a queued payment can settle */
    MISSING_PAYMENT_METHODS: {
        BANK_ACCOUNT: 'bankAccount',
        WALLET: 'wallet',
    },

    IOU: {
        MAX_RECENT_REPORTS_TO_SHOW: 5,
        MAX_RECENT_ATTENDEES: 40,

        // Tells a payment failure apart from other errors on a report preview. Numeric so a real error, which is
        // keyed on microseconds, still wins in getLatestErrorMessageField.
        PAY_FAILURE_PREVIEW_ERROR_KEY: 0,

        // This will guranatee that the quantity input will not exceed 9,007,199,254,740,991 (Number.MAX_SAFE_INTEGER).
        QUANTITY_MAX_LENGTH: 12,
        // This is the transactionID used when going through the create expense flow so that it mimics a real transaction (like the edit flow)
        OPTIMISTIC_TRANSACTION_ID: '1',
        // This is the transactionID used when bulk editing multiple expenses
        OPTIMISTIC_BULK_EDIT_TRANSACTION_ID: 'optimisticBulkEditTransactionID',
        // This is the transactionID used when going through the distance split expense flow so that it mimics a draft transaction
        OPTIMISTIC_DISTANCE_SPLIT_TRANSACTION_ID: '2',
        // Note: These payment types are used when building IOU reportAction message values in the server and should
        // not be changed.
        LOCATION_PERMISSION_PROMPT_THRESHOLD_DAYS: 7,
        // Maximum number of splits allowed for expenses
        SPLITS_LIMIT: 30,
        PAYMENT_TYPE: {
            ELSEWHERE: 'Elsewhere',
            EXPENSIFY: 'Expensify',
            VBBA: 'ACH',
        },
        ACTION: {
            EDIT: 'edit',
            CREATE: 'create',
            SUBMIT: 'submit',
            CATEGORIZE: 'categorize',
            SHARE: 'share',
        },
        // Destination chosen from the track-expense "Submit" whisper on the Submit (submit2026) plan.
        SUBMIT_DESTINATION: {
            FRIEND: 'friend',
            EMPLOYER: 'employer',
        },
        DEFAULT_AMOUNT: 0,
        TYPE: {
            SEND: 'send',
            PAY: 'pay',
            SPLIT: 'split',
            SPLIT_EXPENSE: 'split-expense',
            REQUEST: 'request',
            INVOICE: 'invoice',
            SUBMIT: 'submit',
            TRACK: 'track',
            CREATE: 'create',
        },
        REQUEST_TYPE: {
            DISTANCE: 'distance',
            MANUAL: 'manual',
            SCAN: 'scan',
            PER_DIEM: 'per-diem',
            DISTANCE_MAP: 'distance-map',
            DISTANCE_MANUAL: 'distance-manual',
            DISTANCE_GPS: 'distance-gps',
            DISTANCE_ODOMETER: 'distance-odometer',
            TIME: 'time',
        },
        ODOMETER_IMAGE_TYPE: {
            START: 'start',
            END: 'end',
        },

        REPORT_ACTION_TYPE: {
            PAY: 'pay',
            CREATE: 'create',
            SPLIT: 'split',
            REJECT: 'reject',
            CANCEL: 'cancel',
            DELETE: 'delete',
            APPROVE: 'approve',
            TRACK: 'track',
        },
        AMOUNT_MAX_LENGTH: 10,
        DISTANCE_REQUEST_AMOUNT_MAX_LENGTH: 14,
        ODOMETER_MAX_VALUE: 9999999.9,
        MAX_SAFE_AMOUNT: 999999999999,
        RECEIPT_STATE: {
            SCAN_READY: 'SCANREADY',
            OPEN: 'OPEN',
            SCANNING: 'SCANNING',
            SCAN_COMPLETE: 'SCANCOMPLETE',
            SCAN_FAILED: 'SCANFAILED',
        },
        FILE_TYPES: {
            HTML: 'html',
            DOC: 'doc',
            DOCX: 'docx',
            SVG: 'svg',
        },
        RECEIPT_ERROR: 'receiptError',
        SHARE: {
            ROLE: {
                ACCOUNTANT: 'accountant',
            },
        },
        ACCESS_VARIANTS: {
            CREATE: 'create',
        },
        PAGE_INDEX: {
            CONFIRM: 'confirm',
        },
        PAYMENT_SELECTED: {
            BBA: 'BBA',
            PBA: 'PBA',
        },
        ACTION_PARAMS: {
            START_SPLIT_BILL: 'startSplitBill',
            TRACK_EXPENSE: 'trackExpense',
            MONEY_REQUEST: 'moneyRequest',
            REPLACE_RECEIPT: 'replaceReceipt',
        },
        COMPACT_RECEIPT: {
            MAX_WIDTH: CONST_RUNTIME.STYLE_VARIABLES.receiptPreviewMaxWidth,
            DEFAULT_ASPECT_RATIO: 16 / 9,
            MAX_HEIGHT_PIXEL_ADJUSTMENT: 5,
        },
    },

    CATEGORY_SOURCE: {
        AI: 'agentZero',
        MCC: 'mccMapping',
        MANUAL: 'manual',
    } as const,

    GROWL: {
        SUCCESS: 'success',
        ERROR: 'error',
        WARNING: 'warning',
        CELEBRATION: 'celebration',
        POSITION: {
            TOP: 'top',
            BOTTOM_RIGHT: 'bottomRight',
        },
        DURATION: 2000,
        DURATION_LONG: 3500,
        // Longer duration for growls with an actionable button (e.g. "View"), giving the user enough time to tap it.
        DURATION_WITH_ACTION: 6000,
        // Pixel distance used to park the growl fully offscreen before it slides in. It only needs to
        // exceed the growl's height + margins; the exact value isn't tied to a measured dimension.
        OFFSCREEN_OFFSET: 255,
        // The celebration growl is much taller, so it needs room for its height, the bottom inset, the native safe area and its shadow.
        CELEBRATION_OFFSCREEN_OFFSET: 360,
    },

    /**
     * Timings of a Home to-do review moving from one report to the next, in ms. RESULT_FALLBACK_DURATION must exceed
     * RESULT_HOLD_DURATION + EXIT_DURATION so the fallback only restores the action button when the review did not move on.
     */
    HOME_TODO_REVIEW_ANIMATION: {
        RESULT_HOLD_DURATION: 550,
        RESULT_FALLBACK_DURATION: 3000,
        EXIT_DURATION: 150,
        ENTER_DURATION: 250,

        /** Shows the panel again even if the screen never renders a new report ID, so it cannot stay out of view */
        ENTER_FALLBACK_DELAY: 1000,

        /** How far the panel moves while it fades, a short slide so it reads as the same panel leaving and coming back */
        PANEL_OFFSET: 24,
    },

    LOCALES,

    PRONOUNS_LIST: [
        'coCos',
        'eEyEmEir',
        'heHimHis',
        'heHimHisTheyThemTheirs',
        'sheHerHers',
        'sheHerHersTheyThemTheirs',
        'merMers',
        'neNirNirs',
        'neeNerNers',
        'perPers',
        'theyThemTheirs',
        'thonThons',
        'veVerVis',
        'viVir',
        'xeXemXyr',
        'zeZieZirHir',
        'zeHirHirs',
        'callMeByMyName',
    ],

    POLICY: {
        TYPE: {
            PERSONAL: 'personal',

            // Often referred to as "control" workspaces
            CORPORATE: 'corporate',

            // Often referred to as "collect" workspaces
            TEAM: 'team',

            // Often referred to as "submit" workspaces
            SUBMIT: 'submit2026',
        },
        RULE_CONDITIONS: {
            MATCHES: 'matches',
        },

        // Expensify Classic stores this in an employee's forwardsTo or overLimitForwardsTo when it sends reports to nobody
        EMPLOYEE_NO_ONE: 'no one',

        // Approval limit, in cents, up to which Expensify Classic admins mean every report to go to the over-limit approver
        EVERY_REPORT_OVER_LIMIT_APPROVAL_LIMIT: 100,
        FIELDS: {
            TAG: 'tag',
            CATEGORY: 'category',
            FIELD_LIST_TITLE: 'text_title',
            TAX: 'tax',
        },
        /** Subsections of the Rules > Expense defaults table, listed in the order they render. */
        EXPENSE_DEFAULTS_SECTION: {
            CATEGORIES: 'categories',
            TAGS: 'tags',
            MERCHANTS: 'merchants',
            MULTIPLE_CONDITIONS: 'multipleConditions',
            MERCHANT_TYPES: 'merchantTypes',
        },
        DEFAULT_REPORT_NAME_PATTERN: '{report:type} {report:startdate}',
        DEFAULT_FIELD_LIST_TYPE: 'formula',
        DEFAULT_FIELD_LIST_TARGET: 'expense',
        DEFAULT_FIELD_LIST_NAME: 'title',
        ROLE: {
            ADMIN: 'admin',
            AUDITOR: 'auditor',
            GUEST: 'guest',
            USER: 'user',
            EDITOR: 'editor',
            CARD_ADMIN: 'cardAdmin',
            PEOPLE_ADMIN: 'peopleAdmin',
            PAYMENTS_ADMIN: 'paymentsAdmin',
            INTEGRATION_ADMIN: 'integrationAdmin',
            APPROVE_ONLY: 'approveOnly',
        },
        APPROVE_ONLY_BLOCKED_REASONS: {
            HAS_CARD_ON_POLICY: 'hasCardOnPolicy',
            IS_RESTRICTED_BY_DOMAIN_GROUP: 'isRestrictedByDomainGroup',
            IS_DEFAULT_POLICY: 'isDefaultPolicy',
        },
        WORKSPACE_STATUS: {
            ACTIVE: 'active',
            ARCHIVED: 'archived',
        },
        WORKSPACES_BULK_ACTION_TYPES: {
            SET_AS_DEFAULT: 'setAsDefault',
            EXPORT_MEMBERS: 'exportMembers',
            TRANSFER_OWNER: 'transferOwner',
            COPY_SETTINGS: 'copySettings',
            DUPLICATE: 'duplicate',
            ARCHIVE: 'archive',
            DELETE: 'delete',
            UNARCHIVE: 'unarchive',
            LEAVE: 'leave',
        },
        LEAVE_WORKSPACE_WARNINGS: {
            MEMBER: 'member',
            AUDITOR: 'auditor',
            ADMIN: 'admin',
            APPROVER: 'approver',
            EXPORTER: 'exporter',
            TECHNICAL_CONTACT: 'technicalContact',
            PAYER: 'payer',
        },
        POLICY_FEATURE: {
            OVERVIEW: 'overview',
            MEMBERS: 'members',
            AGENTS: 'agents',
            ROOMS: 'rooms',
            ASSIGN_ELEVATED_ROLES: 'assignElevatedRoles',
            ALL_REPORTS: 'allReports',
            WORKFLOWS: 'workflows',
            WORKFLOWS_APPROVALS: 'workflowsApprovals',
            WORKFLOWS_PAYMENTS: 'workflowsPayments',
            EXPENSIFY_CARD: 'expensifyCard',
            COMPANY_CARDS: 'companyCards',
            CATEGORIES: 'categories',
            VENDORS: 'vendors',
            TAGS: 'tags',
            TAXES: 'taxes',
            RULES: 'rules',
            DISTANCE_RATES: 'distanceRates',
            PER_DIEM: 'perDiem',
            REPORT_FIELDS: 'reportFields',
            ACCOUNTING: 'accounting',
            MORE_FEATURES: 'moreFeatures',
            CREATE_EXPENSES: 'createExpenses',
        },
        POLICY_FEATURE_ACCESS: {
            READ: 'read',
            WRITE: 'write',
        },
        COPY_SETTINGS_MODAL_STEP: {
            LOADING: 'loading',
            COMPLETE: 'complete',
        },
        COPY_SETTINGS_NVP_STATE: {
            IN_PROGRESS: 'in-progress',
            COMPLETE: 'complete',
            FAILED: 'failed',
        },

        // Auto-reimbursement and auto-approval defaults are 0, but when enabled will use the suggested limit
        AUTO_REIMBURSEMENT_LIMIT_DEFAULT_CENTS: 0,
        AUTO_REIMBURSEMENT_LIMIT_SUGGESTED_CENTS: 10000,
        AUTO_APPROVE_REPORTS_UNDER_DEFAULT_CENTS: 0,
        AUTO_APPROVE_REPORTS_UNDER_SUGGESTED_CENTS: 10000,
        RANDOM_AUDIT_DEFAULT_PERCENTAGE: 0.0,
        RANDOM_AUDIT_SUGGESTED_PERCENTAGE: 0.05,

        AUTO_REPORTING_FREQUENCIES: {
            INSTANT: 'instant',
            IMMEDIATE: 'immediate',
            WEEKLY: 'weekly',
            SEMI_MONTHLY: 'semimonthly',
            MONTHLY: 'monthly',
            TRIP: 'trip',
            MANUAL: 'manual',
        },
        AUTO_REPORTING_OFFSET: {
            LAST_BUSINESS_DAY_OF_MONTH: 'lastBusinessDayOfMonth',
            LAST_DAY_OF_MONTH: 'lastDayOfMonth',
            LAST_MONDAY_OF_MONTH: 'lastMondayOfMonth',
            LAST_TUESDAY_OF_MONTH: 'lastTuesdayOfMonth',
            LAST_WEDNESDAY_OF_MONTH: 'lastWednesdayOfMonth',
            LAST_THURSDAY_OF_MONTH: 'lastThursdayOfMonth',
            LAST_FRIDAY_OF_MONTH: 'lastFridayOfMonth',
            LAST_SATURDAY_OF_MONTH: 'lastSaturdayOfMonth',
            LAST_SUNDAY_OF_MONTH: 'lastSundayOfMonth',
        },
        AUTO_REPORTING_WEEKDAYS: {
            MONDAY: 1,
            TUESDAY: 2,
            WEDNESDAY: 3,
            THURSDAY: 4,
            FRIDAY: 5,
            SATURDAY: 6,
            SUNDAY: 7,
        },
        AUTO_REPORTING_MAX_DAY_OF_MONTH: 28,
        AUTO_REPORTING_DEFAULT_SEMI_MONTHLY_OFFSET: 15,
        SEMI_MONTHLY_SUBMISSIONS: {
            FIRST: 'first',
            SECOND: 'second',
        },
        APPROVAL_MODE: {
            OPTIONAL: 'OPTIONAL',
            BASIC: 'BASIC',
            ADVANCED: 'ADVANCED',
            DYNAMICEXTERNAL: 'DYNAMIC_EXTERNAL',
            SMARTREPORT: 'SMARTREPORT',
            BILLCOM: 'BILLCOM',
        },
        APPROVAL_MODE_TRANSLATION_KEYS: {
            OPTIONAL: 'submitAndClose',
            BASIC: 'submitAndApprove',
            ADVANCED: 'advanced',
            DYNAMICEXTERNAL: 'dynamicExternal',
            SMARTREPORT: 'smartReport',
            BILLCOM: 'billcom',
        },
        ROOM_PREFIX: '#',
        CUSTOM_UNIT_RATE_BASE_OFFSET: 100,
        OWNER_EMAIL_FAKE: '_FAKE_',
        OWNER_ACCOUNT_ID_FAKE: 0,
        REIMBURSEMENT_CHOICES: {
            REIMBURSEMENT_YES: 'reimburseYes', // Direct
            REIMBURSEMENT_NO: 'reimburseNo', // None
            REIMBURSEMENT_MANUAL: 'reimburseManual', // Indirect
        },

        /** Some workspaces report these instead of the values above. They mean the same thing, so resolve them before comparing. */
        DEPRECATED_REIMBURSEMENT_CHOICES: {
            REIMBURSEMENT_NO: 'deprecated_reimburseNo', // None
            REIMBURSEMENT_MANUAL: 'deprecated_reimburseManual', // Indirect
        },
        GLOBAL_REIMBURSEMENT_FX_PREFERENCE: {
            COMPANY: 'company',
            EMPLOYEE: 'employee',
        },
        CASH_EXPENSE_REIMBURSEMENT_CHOICES: {
            REIMBURSABLE_DEFAULT: 'reimbursableDefault', // Reimbursable by default
            NON_REIMBURSABLE_DEFAULT: 'nonReimbursableDefault', // Non-reimbursable by default
            ALWAYS_REIMBURSABLE: 'alwaysReimbursable', // Always Reimbursable
            ALWAYS_NON_REIMBURSABLE: 'alwaysNonReimbursable', // Always Non Reimbursable
        },
        ID_FAKE: '_FAKE_',
        SECONDARY_ACTIONS: {
            IMPORT_SPREADSHEET: 'importSpreadsheet',
            IMPORT_QUICKBOOKS_ONLINE_RULES: 'importQuickbooksOnlineRules',
            APPEND_CUSTOM_TAG_LIST: 'appendCustomTagList',
            DOWNLOAD_CSV: 'downloadCSV',
            SETTINGS: 'settings',
            EXPORT: 'export',
            SYNC_WITH_HR: 'syncWithHR',
            ADD_APPROVAL_WORKFLOW: 'addApprovalWorkflow',
            LEAVE_WORKSPACE: 'leaveWorkspace',
        },
        MEMBERS_BULK_ACTION_TYPES: {
            REMOVE: 'remove',
            MAKE_MEMBER: 'makeMember',
            MAKE_ADMIN: 'makeAdmin',
            CHANGE_ROLE: 'changeRole',
            CHANGE_OFFICE_LOCATION: 'changeOfficeLocation',
            CHANGE_WORK_ARRANGEMENT: 'changeWorkArrangement',
            EDIT_CATEGORY_VISIBILITY: 'editCategoryVisibility',
        },
        BULK_ACTION_TYPES: {
            DELETE: 'delete',
            DISABLE: 'disable',
            ENABLE: 'enable',
            REQUIRE: 'require',
            NOT_REQUIRED: 'notRequired',
            EDIT_VISIBILITY: 'editVisibility',
        },
        MORE_FEATURES: {
            ARE_CATEGORIES_ENABLED: 'areCategoriesEnabled',
            ARE_TAGS_ENABLED: 'areTagsEnabled',
            ARE_DISTANCE_RATES_ENABLED: 'areDistanceRatesEnabled',
            ARE_WORKFLOWS_ENABLED: 'areWorkflowsEnabled',
            ARE_REPORT_FIELDS_ENABLED: 'areReportFieldsEnabled',
            ARE_INVOICE_FIELDS_ENABLED: 'areInvoiceFieldsEnabled',
            ARE_CONNECTIONS_ENABLED: 'areConnectionsEnabled',
            ARE_RECEIPT_PARTNERS_ENABLED: 'receiptPartners',
            ARE_COMPANY_CARDS_ENABLED: 'areCompanyCardsEnabled',
            ARE_EXPENSIFY_CARDS_ENABLED: 'areExpensifyCardsEnabled',
            ARE_INVOICES_ENABLED: 'areInvoicesEnabled',
            ARE_TAXES_ENABLED: 'tax',
            ARE_RULES_ENABLED: 'areRulesEnabled',
            ARE_PER_DIEM_RATES_ENABLED: 'arePerDiemRatesEnabled',
            IS_ATTENDEE_TRACKING_ENABLED: 'isAttendeeTrackingEnabled',
            IS_TRAVEL_ENABLED: 'isTravelEnabled',
            REQUIRE_COMPANY_CARDS_ENABLED: 'requireCompanyCardsEnabled',
            IS_TIME_TRACKING_ENABLED: 'isTimeTrackingEnabled',
            IS_HR_ENABLED: 'isHREnabled',
            IS_RECRUITING_ENABLED: 'isRecruitingEnabled',
            IS_MCP_ENABLED: 'isMCPEnabled',
        },
        CATEGORY_VISIBILITY: {
            // Change log lists with this many entries or more show a count instead, with the full list at the top of the thread
            MAX_LISTED_ITEMS: 10,
            REASON: {
                SET_BY_ADMIN: 'setByAdmin',
                CATEGORIES_DELETED: 'categoriesDeleted',
                CATEGORIES_DISABLED: 'categoriesDisabled',
            },
        },
        DEFAULT_CATEGORIES: {
            ADVERTISING: 'Advertising',
            BENEFITS: 'Benefits',
            CAR: 'Car',
            EQUIPMENT: 'Equipment',
            FEES: 'Fees',
            HOME_OFFICE: 'Home Office',
            INSURANCE: 'Insurance',
            INTEREST: 'Interest',
            LABOR: 'Labor',
            MAINTENANCE: 'Maintenance',
            MATERIALS: 'Materials',
            MEALS_AND_ENTERTAINMENT: 'Meals and Entertainment',
            OFFICE_SUPPLIES: 'Office Supplies',
            OTHER: 'Other',
            PROFESSIONAL_SERVICES: 'Professional Services',
            RENT: 'Rent',
            TAXES: 'Taxes',
            TRAVEL: 'Travel',
            UTILITIES: 'Utilities',
        },
        DEFAULT_MCC_GROUPS: {
            airlines: {
                category: 'Travel',
                groupID: 'airlines',
            },
            commuter: {
                category: 'Car',
                groupID: 'commuter',
            },
            gas: {
                category: 'Car',
                groupID: 'gas',
            },
            goods: {
                category: 'Materials',
                groupID: 'goods',
            },
            groceries: {
                category: 'Meals and Entertainment',
                groupID: 'groceries',
            },
            hotel: {
                category: 'Travel',
                groupID: 'hotel',
            },
            mail: {
                category: 'Office Supplies',
                groupID: 'mail',
            },
            meals: {
                category: 'Meals and Entertainment',
                groupID: 'meals',
            },
            rental: {
                category: 'Travel',
                groupID: 'rental',
            },
            services: {
                category: 'Professional Services',
                groupID: 'services',
            },
            taxi: {
                category: 'Travel',
                groupID: 'taxi',
            },
            uncategorized: {
                category: 'Other',
                groupID: 'uncategorized',
            },
            utilities: {
                category: 'Utilities',
                groupID: 'utilities',
            },
        },
        OWNERSHIP_ERRORS: {
            NO_BILLING_CARD: 'noBillingCard',
            AMOUNT_OWED: 'amountOwed',
            HAS_FAILED_SETTLEMENTS: 'hasFailedSettlements',
            OWNER_OWES_AMOUNT: 'ownerOwesAmount',
            SUBSCRIPTION: 'subscription',
            DUPLICATE_SUBSCRIPTION: 'duplicateSubscription',
            FAILED_TO_CLEAR_BALANCE: 'failedToClearBalance',
        },
        COLLECTION_KEYS: {
            DESCRIPTION: 'description',
            REIMBURSER: 'reimburser',
            REIMBURSEMENT_CHOICE: 'reimbursementChoice',
            APPROVAL_MODE: 'approvalMode',
            AUTOREPORTING: 'autoReporting',
            AUTOREPORTING_FREQUENCY: 'autoReportingFrequency',
            AUTOREPORTING_OFFSET: 'autoReportingOffset',
            AUTOREPORTING_OFFSET_SECOND_SEMI_MONTHLY: 'autoReportingOffsetSecondSemiMonthly',
            GLOBAL_REIMBURSEMENT_FX_PREFER_COMPANY: 'globalReimbursementFXPreferCompany',
            IS_COLLECT_DEPOSIT_ACCOUNTS_ENABLED: 'isCollectDepositAccountsEnabled',
            REIMBURSEMENT_COUNTRIES: 'reimbursementCountries',
            TIME_ZONE: 'timeZone',
        },
        EXPENSE_REPORT_RULES: {
            PREVENT_SELF_APPROVAL: 'preventSelfApproval',
            PREVENT_PAYOUT_NON_REIMBURSABLE_REPORTS: 'preventPayoutNonReimbursableReports',
            MAX_EXPENSE_AGE: 'maxExpenseAge',
        },
        PROHIBITED_EXPENSES: {
            ALCOHOL: 'alcohol',
            HOTEL_INCIDENTALS: 'hotelIncidentals',
            GAMBLING: 'gambling',
            TOBACCO: 'tobacco',
            ADULT_ENTERTAINMENT: 'adultEntertainment',
            GIFT_CARD: 'giftCard',
            HANDWRITTEN_RECEIPT: 'handwrittenReceipt',
        },
        COMMUTER_EXCLUSION_METHOD: {
            FIXED_DISTANCE: 'fixedDistance',
            HOME_AND_OFFICE: 'homeAndOffice',
        },
        // Upper bound for the commuter exclusion fixed distance. Matches the length of the longest road in the world
        COMMUTER_EXCLUSION_MAX_DISTANCE: 19000,
        COMMUTER_EXCLUSION_TYPE: {
            METHOD: 'method',
            FIXED_DISTANCE: 'fixedDistance',
            DISABLED: 'disabled',
        },
        OFFICE_LOCATION_FIELD: {
            NAME: 'name',
            ADDRESS: 'address',
            IS_DEFAULT: 'isDefault',
        },
        // The officeID that assigns a member to the company address, which isn't keyed in the workspace's officeLocations
        COMPANY_ADDRESS_OFFICE_ID: '1',
        WORK_ARRANGEMENT: {
            OFFICE_BASED: 'officeBased',
            NO_REGULAR_WORKPLACE: 'noRegularWorkplace',
        },
        RECEIPT_PARTNERS: {
            NAME: {UBER: 'uber'},
            NAME_USER_FRIENDLY: {
                uber: 'Uber for Business',
            },
            UBER_EMPLOYEE_STATUS: {
                CREATED: 'CREATED',
                INVITED: 'INVITED',
                LINKED_PENDING_APPROVAL: 'LINKED_PENDING_APPROVAL',
                LINKED: 'LINKED',
                SUSPENDED: 'SUSPENDED',
                DELETED: 'DELETED',
                NONE: 'NONE',
            },
        },
        CONNECTIONS: {
            ACCOUNTING_INTEGRATION_ALIASES: {
                INTUIT_ENTERPRISE_SUITE: 'intuitEnterpriseSuite',
            },
            INTUIT_ENTERPRISE_SUITE_SCOPE: 'app-foundations.custom-dimensions.read',
            NAME: {
                // Here we will add other connections names when we add support for them
                QBO: 'quickbooksOnline',
                QBD: 'quickbooksDesktop',
                XERO: 'xero',
                NETSUITE: 'netsuite',
                SAGE_INTACCT: 'intacct',
                CERTINIA: 'financialforce',
                RILLET: 'rillet',
                DUALENTRY: 'dualEntry',
                CAMPFIRE: 'campfire',
                DIGITS: 'digits',
                ZOHO_BOOKS: 'zohoBooks',
                BUSINESS_CENTRAL: 'businessCentral',
                EXACT_ONLINE: 'exactOnline',
                ODOO: 'odoo',
                COUNT: 'count',
                SAGE_ACCOUNTING: 'sageAccounting',
                ACUMATICA: 'acumatica',
                GUSTO: 'gusto',
                ZENEFITS: 'zenefits',
                MERGE_HR: 'merge_hris',
                MERGE_ATS: 'merge_ats',
            },
            SUPPORTED_ONLY_ON_OLDDOT: {},
            UNSUPPORTED_NAMES: {
                GENERIC_INDIRECT_CONNECTION: 'generic_indirect_connection',
            },
            ROUTE: {
                QBO: 'quickbooks-online',
                XERO: 'xero',
                NETSUITE: 'netsuite',
                SAGE_INTACCT: 'sage-intacct',
                QBD: 'quickbooks-desktop',
                CERTINIA: 'certinia',
                RILLET: 'rillet',
                DUALENTRY: 'dualentry',
                CAMPFIRE: 'campfire',
                DIGITS: 'digits',
                ZOHO_BOOKS: 'zoho-books',
                BUSINESS_CENTRAL: 'business-central',
                ODOO: 'odoo',
                COUNT: 'count',
                GUSTO: 'gusto',
                ZENEFITS: 'zenefits',
                MERGE_HR: 'merge-hr',
                MERGE_ATS: 'merge-ats',
            },
            NAME_USER_FRIENDLY: {
                netsuite: 'NetSuite',
                quickbooksOnline: 'QuickBooks Online',
                quickbooksDesktop: 'QuickBooks Desktop',
                xero: 'Xero',
                intacct: 'Sage Intacct',
                financialforce: 'Certinia',
                rillet: 'Rillet',
                dualEntry: 'DualEntry',
                campfire: 'Campfire',
                digits: 'Digits',
                zohoBooks: 'Zoho Books',
                businessCentral: 'Dynamics 365 Business Central',
                exactOnline: 'Exact Online',
                odoo: 'Odoo',
                count: 'COUNT',
                sageAccounting: 'Sage Accounting',
                acumatica: 'Acumatica',
                gusto: 'Gusto',
                billCom: 'Bill.com',
                zenefits: 'TriNet',
                merge_hris: 'Merge HR',
                merge_ats: 'Merge ATS',
                sap: 'SAP',
                oracle: 'Oracle',
                microsoftDynamics: 'Microsoft Dynamics',
                other: 'Other',
            },
            CATEGORY: {
                HR: 'hr',
                RECRUITING: 'recruiting',
            },
            get ACCOUNTING_CONNECTION_NAMES() {
                return [
                    this.NAME.QBO,
                    this.NAME.QBD,
                    this.NAME.XERO,
                    this.NAME.NETSUITE,
                    this.NAME.SAGE_INTACCT,
                    this.NAME.ODOO,
                    this.NAME.CERTINIA,
                    this.NAME.RILLET,
                    this.NAME.DUALENTRY,
                    this.NAME.DIGITS,
                    this.NAME.CAMPFIRE,
                    this.NAME.ZOHO_BOOKS,
                    this.NAME.BUSINESS_CENTRAL,
                    this.NAME.COUNT,
                ] as const;
            },
            // Integrations that aren't available yet, so the Connections page offers their waitlist instead of connecting
            get WAITLIST_CONNECTION_NAMES() {
                return [this.NAME.SAGE_ACCOUNTING, this.NAME.ACUMATICA] as const;
            },
            // Integrations whose connect flow leaves the app or opens a menu, so the Connections page opens a connect page for them first
            get CONNECT_PAGE_CONNECTION_NAMES() {
                return [this.NAME.QBO, this.NAME.XERO, this.NAME.CERTINIA] as const;
            },
            // The `origin` the backend stamps on a report field imported by an accounting integration. These values
            // differ from the connection names above (e.g. `quickbooksOnline` is stamped as `qbo`), so map them here.
            get REPORT_FIELD_ORIGIN() {
                return {
                    [this.NAME.QBO]: 'qbo',
                    [this.NAME.QBD]: 'qbd',
                    [this.NAME.XERO]: 'xero',
                    [this.NAME.NETSUITE]: 'netsuite',
                    [this.NAME.SAGE_INTACCT]: 'intacct',
                    [this.NAME.CERTINIA]: 'financialforce',
                    [this.NAME.RILLET]: 'rillet',
                    [this.NAME.DUALENTRY]: 'dualentry',
                    [this.NAME.CAMPFIRE]: 'campfire',
                    [this.NAME.DIGITS]: 'digits',
                    [this.NAME.ZOHO_BOOKS]: 'zohoBooks',
                    [this.NAME.BUSINESS_CENTRAL]: 'businessCentral',
                    // Odoo doesn't import report fields, so nothing is stamped with this origin yet
                    [this.NAME.ODOO]: 'odoo',
                    // COUNT doesn't import report fields either
                    [this.NAME.COUNT]: 'count',
                } as const;
            },
            get HR_CONNECTION_NAMES() {
                return [this.NAME.GUSTO, this.NAME.ZENEFITS, this.NAME.MERGE_HR] as const;
            },
            get RECRUITING_CONNECTION_NAMES() {
                return [this.NAME.MERGE_ATS] as const;
            },
            get EXPORTED_TO_INTEGRATION_DISPLAY_NAMES(): string[] {
                return this.ACCOUNTING_CONNECTION_NAMES.map((name) => this.NAME_USER_FRIENDLY[name as keyof typeof this.NAME_USER_FRIENDLY]);
            },
            // Onboarding accounting choices that create a Control workspace, since their integrations need Control to connect.
            CORPORATE: ['quickbooksDesktop', 'intuitEnterpriseSuite', 'netsuite', 'intacct', 'financialforce', 'rillet', 'oracle', 'sap', 'microsoftDynamics', 'other'],
            AUTH_HELP_LINKS: {
                intacct:
                    "https://help.expensify.com/articles/expensify-classic/connections/sage-intacct/Sage-Intacct-Troubleshooting#:~:text=First%20make%20sure%20that%20you,your%20company's%20Web%20Services%20authorizations.",
                netsuite:
                    'https://help.expensify.com/articles/expensify-classic/connections/netsuite/Netsuite-Troubleshooting#expensierror-ns0109-failed-to-login-to-netsuite-please-verify-your-credentials',
                businessCentral: 'https://help.expensify.com/new-expensify/hubs/connections/',
                digits: 'https://help.expensify.com/new-expensify/hubs/connections/',
                odoo: 'https://help.expensify.com/new-expensify/hubs/connections/',
                count: 'https://help.expensify.com/new-expensify/hubs/connections/',
            },
            SYNC_STAGE_NAME: {
                STARTING_IMPORT_QBO: 'startingImportQBO',
                STARTING_IMPORT_XERO: 'startingImportXero',
                STARTING_IMPORT_QBD: 'startingImportQBD',
                QBO_IMPORT_MAIN: 'quickbooksOnlineImportMain',
                QBO_IMPORT_CUSTOMERS: 'quickbooksOnlineImportCustomers',
                QBO_IMPORT_EMPLOYEES: 'quickbooksOnlineImportEmployees',
                QBO_IMPORT_ACCOUNTS: 'quickbooksOnlineImportAccounts',
                QBO_IMPORT_CLASSES: 'quickbooksOnlineImportClasses',
                QBO_IMPORT_LOCATIONS: 'quickbooksOnlineImportLocations',
                QBO_IMPORT_PROCESSING: 'quickbooksOnlineImportProcessing',
                QBO_SYNC_PAYMENTS: 'quickbooksOnlineSyncBillPayments',
                QBO_IMPORT_TAX_CODES: 'quickbooksOnlineSyncTaxCodes',
                QBO_CHECK_CONNECTION: 'quickbooksOnlineCheckConnection',
                QBO_SYNC_TITLE: 'quickbooksOnlineSyncTitle',
                QBO_SYNC_LOAD_DATA: 'quickbooksOnlineSyncLoadData',
                QBO_SYNC_APPLY_CATEGORIES: 'quickbooksOnlineSyncApplyCategories',
                QBO_SYNC_APPLY_CUSTOMERS: 'quickbooksOnlineSyncApplyCustomers',
                QBO_SYNC_APPLY_PEOPLE: 'quickbooksOnlineSyncApplyEmployees',
                QBO_SYNC_APPLY_CLASSES_LOCATIONS: 'quickbooksOnlineSyncApplyClassesLocations',
                QBD_IMPORT_TITLE: 'quickbooksDesktopImportTitle',
                QBD_IMPORT_ACCOUNTS: 'quickbooksDesktopImportAccounts',
                QBD_IMPORT_APPROVE_CERTIFICATE: 'quickbooksDesktopImportApproveCertificate',
                QBD_IMPORT_DIMENSIONS: 'quickbooksDesktopImportDimensions',
                QBD_IMPORT_CLASSES: 'quickbooksDesktopImportClasses',
                QBD_IMPORT_CUSTOMERS: 'quickbooksDesktopImportCustomers',
                QBD_IMPORT_VENDORS: 'quickbooksDesktopImportVendors',
                QBD_IMPORT_EMPLOYEES: 'quickbooksDesktopImportEmployees',
                QBD_IMPORT_MORE: 'quickbooksDesktopImportMore',
                QBD_IMPORT_GENERIC: 'quickbooksDesktopImportSavePolicy',
                QBD_WEB_CONNECTOR_REMINDER: 'quickbooksDesktopWebConnectorReminder',
                JOB_DONE: 'jobDone',
                XERO_SYNC_STEP: 'xeroSyncStep',
                XERO_SYNC_XERO_REIMBURSED_REPORTS: 'xeroSyncXeroReimbursedReports',
                XERO_SYNC_EXPENSIFY_REIMBURSED_REPORTS: 'xeroSyncExpensifyReimbursedReports',
                XERO_SYNC_IMPORT_CHART_OF_ACCOUNTS: 'xeroSyncImportChartOfAccounts',
                XERO_SYNC_IMPORT_CATEGORIES: 'xeroSyncImportCategories',
                XERO_SYNC_IMPORT_TRACKING_CATEGORIES: 'xeroSyncImportTrackingCategories',
                XERO_SYNC_IMPORT_CUSTOMERS: 'xeroSyncImportCustomers',
                XERO_SYNC_IMPORT_BANK_ACCOUNTS: 'xeroSyncImportBankAccounts',
                XERO_SYNC_IMPORT_TAX_RATES: 'xeroSyncImportTaxRates',
                XERO_CHECK_CONNECTION: 'xeroCheckConnection',
                XERO_SYNC_TITLE: 'xeroSyncTitle',
                NETSUITE_SYNC_CONNECTION: 'netSuiteSyncConnection',
                NETSUITE_SYNC_CUSTOMERS: 'netSuiteSyncCustomers',
                NETSUITE_SYNC_INIT_DATA: 'netSuiteSyncInitData',
                NETSUITE_SYNC_IMPORT_TAXES: 'netSuiteSyncImportTaxes',
                NETSUITE_SYNC_IMPORT_ITEMS: 'netSuiteSyncImportItems',
                NETSUITE_SYNC_DATA: 'netSuiteSyncData',
                NETSUITE_SYNC_ACCOUNTS: 'netSuiteSyncAccounts',
                NETSUITE_SYNC_CURRENCIES: 'netSuiteSyncCurrencies',
                NETSUITE_SYNC_CATEGORIES: 'netSuiteSyncCategories',
                NETSUITE_SYNC_IMPORT_CUSTOM_LISTS: 'netSuiteSyncImportCustomLists',
                NETSUITE_SYNC_IMPORT_EMPLOYEES: 'netSuiteSyncImportEmployees',
                NETSUITE_SYNC_IMPORT_SUBSIDIARIES: 'netSuiteSyncImportSubsidiaries',
                NETSUITE_SYNC_IMPORT_VENDORS: 'netSuiteSyncImportVendors',
                NETSUITE_SYNC_REPORT_FIELDS: 'netSuiteSyncReportFields',
                NETSUITE_SYNC_TAGS: 'netSuiteSyncTags',
                NETSUITE_SYNC_UPDATE_DATA: 'netSuiteSyncUpdateConnectionData',
                NETSUITE_SYNC_NETSUITE_REIMBURSED_REPORTS: 'netSuiteSyncNetSuiteReimbursedReports',
                NETSUITE_SYNC_EXPENSIFY_REIMBURSED_REPORTS: 'netSuiteSyncExpensifyReimbursedReports',
                NETSUITE_SYNC_IMPORT_VENDORS_TITLE: 'netSuiteImportVendorsTitle',
                NETSUITE_SYNC_IMPORT_CUSTOM_LISTS_TITLE: 'netSuiteImportCustomListsTitle',
                SAGE_INTACCT_SYNC_CHECK_CONNECTION: 'intacctCheckConnection',
                SAGE_INTACCT_SYNC_IMPORT_TITLE: 'intacctImportTitle',
                SAGE_INTACCT_SYNC_IMPORT_DATA: 'intacctImportData',
                SAGE_INTACCT_SYNC_IMPORT_EMPLOYEES: 'intacctImportEmployees',
                SAGE_INTACCT_SYNC_IMPORT_DIMENSIONS: 'intacctImportDimensions',
                SAGE_INTACCT_SYNC_IMPORT_SYNC_REIMBURSED_REPORTS: 'intacctImportSyncBillPayments',
                GUSTO_SYNC_TITLE: 'gustoSyncTitle',
                GUSTO_SYNC_LOAD_DATA: 'gustoSyncLoadData',
                GUSTO_SYNC_PROVISIONING: 'gustoSyncProvisioning',
                ZENEFITS_SYNC_TITLE: 'zenefitsSyncTitle',
                ZENEFITS_SYNC_LOAD_DATA: 'zenefitsSyncLoadData',
                ZENEFITS_SYNC_PROVISIONING: 'zenefitsSyncProvisioning',
                FINANCIAL_FORCE_SYNC_TITLE: 'financialForceSyncTitle',
                FINANCIAL_FORCE_SYNC_STEP: 'financialForceSyncStep',
                FINANCIAL_FORCE_SYNC_CATEGORIES: 'financialForceSyncCategories',
                FINANCIAL_FORCE_SYNC_TAGS: 'financialForceSyncTags',
                FINANCIAL_FORCE_SYNC_VENDORS: 'financialForceSyncVendors',
                FINANCIAL_FORCE_SYNC_CONTACTS: 'financialForceSyncContacts',
                FINANCIAL_FORCE_SYNC_COMPANIES: 'financialForceSyncCompanies',
                FINANCIAL_FORCE_SYNC_USERS: 'financialForceSyncUsers',
                FINANCIAL_FORCE_SYNC_DIMENSIONS: 'financialForceSyncDimensions',
                FINANCIAL_FORCE_SYNC_MARK_REIMBURSED: 'financialForceMarkAsReimbursed',
                RILLET_SYNC_TITLE: 'rilletSyncTitle',
                RILLET_SYNC_CONNECTION: 'rilletSyncConnection',
                RILLET_SYNC_IMPORT_DATA: 'rilletSyncImportData',
                DUALENTRY_SYNC_TITLE: 'dualEntrySyncTitle',
                DUALENTRY_SYNC_CONNECTION: 'dualEntrySyncConnection',
                DUALENTRY_SYNC_IMPORT_DATA: 'dualEntrySyncImportData',
                DUALENTRY_SYNC_PAYMENTS: 'dualEntrySyncPayments',
                DUALENTRY_SYNC_CARD_SETTLEMENTS: 'dualEntrySyncCardSettlements',
                DUALENTRY_SYNC_TRAVEL_SETTLEMENTS: 'dualEntrySyncTravelSettlements',
                CAMPFIRE_SYNC_TITLE: 'campfireSyncTitle',
                CAMPFIRE_SYNC_CONNECTION: 'campfireSyncConnection',
                CAMPFIRE_SYNC_IMPORT_DATA: 'campfireSyncImportData',
                CAMPFIRE_SYNC_PAYMENTS: 'campfireSyncPayments',
                CAMPFIRE_SYNC_CARD_SETTLEMENTS: 'campfireSyncCardSettlements',
                CAMPFIRE_SYNC_TRAVEL_SETTLEMENTS: 'campfireSyncTravelSettlements',
                DIGITS_SYNC_TITLE: 'digitsSyncTitle',
                DIGITS_SYNC_CONNECTION: 'digitsSyncConnection',
                DIGITS_SYNC_IMPORT_DATA: 'digitsSyncImportData',
                DIGITS_SYNC_PAYMENTS: 'digitsSyncPayments',
                DIGITS_SYNC_CARD_SETTLEMENTS: 'digitsSyncCardSettlements',
                DIGITS_SYNC_TRAVEL_SETTLEMENTS: 'digitsSyncTravelSettlements',
                ZOHO_BOOKS_SYNC_TITLE: 'zohoBooksSyncTitle',
                ZOHO_BOOKS_SYNC_CONNECTION: 'zohoBooksSyncConnection',
                BUSINESS_CENTRAL_SYNC_TITLE: 'businessCentralSyncTitle',
                BUSINESS_CENTRAL_SYNC_CONNECTION: 'businessCentralSyncConnection',
                BUSINESS_CENTRAL_SYNC_IMPORT_DATA: 'businessCentralSyncImportData',
                ODOO_SYNC_SUBSIDIARIES: 'odooSyncSubsidiaries',
                ODOO_SYNC_ACCOUNTS: 'odooSyncAccounts',
                ODOO_SYNC_ANALYTIC_PLANS: 'odooSyncAnalyticPlans',
                ODOO_SYNC_TAX_RATES: 'odooSyncTaxRates',
                ODOO_SYNC_VENDORS: 'odooSyncVendors',
                ODOO_SYNC_JOURNALS: 'odooSyncJournals',
                ODOO_SYNC_PAYMENTS: 'odooSyncPayments',
                ODOO_SYNC_CARD_SETTLEMENTS: 'odooSyncCardSettlements',
                ODOO_SYNC_TRAVEL_SETTLEMENTS: 'odooSyncTravelSettlements',
                ODOO_SYNC_CONNECTION: 'odooSyncConnection',
                COUNT_SYNC_TITLE: 'countSyncTitle',
                COUNT_SYNC_CONNECTION: 'countSyncConnection',
                COUNT_SYNC_IMPORT_DATA: 'countSyncImportData',
                COUNT_SYNC_PAYMENTS: 'countSyncPayments',
            },
            SYNC_STAGE_TIMEOUT_MINUTES: 20,
            /** How many days before a QuickBooks Online refresh token expires the workspace starts warning admins to reconnect */
            QBO_REFRESH_TOKEN_EXPIRY_WARNING_DAYS: 7,
            QBO_REFRESH_TOKEN_EXPIRY_STATUS: {
                EXPIRING_SOON: 'expiringSoon',
                EXPIRED: 'expired',
            },
        },
        ACCESS_VARIANTS: {
            PAID: 'paid',
            ADMIN: 'admin',
            CONTROL: 'control',
        },
        DEFAULT_MAX_EXPENSE_AGE: 90,
        DISABLED_MAX_EXPENSE_AGE: 10000000000,
        DEFAULT_MAX_EXPENSE_AMOUNT: 200000,
        DEFAULT_MAX_AMOUNT_NO_RECEIPT: 2500,
        DEFAULT_MAX_AMOUNT_NO_ITEMIZED_RECEIPT: 7500,
        DEFAULT_PROHIBITED_EXPENSES: {
            alcohol: false,
            hotelIncidentals: false,
            gambling: true,
            tobacco: false,
            adultEntertainment: true,
            giftCard: false,
            handwrittenReceipt: false,
        },
        DEFAULT_TAG_LIST: {
            Tag: {
                name: 'Tag',
                orderWeight: 0,
                required: false,
                tags: {},
            },
        } as DefaultPolicyTagLists,
        DEFAULT_TAG_NAME: 'Tag',
        REQUIRE_RECEIPTS_OVER_OPTIONS: {
            DEFAULT: 'default',
            NEVER: 'never',
            ALWAYS: 'always',
        },
        EXPENSE_LIMIT_TYPES: {
            EXPENSE: 'expense',
            DAILY: 'daily',
        },
    },

    HELP_DOC_LINKS: {
        'Intuit Enterprise Suite': 'https://help.expensify.com/articles/new-expensify/connections/quickbooks-online/Configure-Quickbooks-Online',
        'QuickBooks Online': 'https://help.expensify.com/articles/new-expensify/connections/quickbooks-online/Configure-Quickbooks-Online',
        'QuickBooks Desktop': '',
        quickbooks: 'https://help.expensify.com/articles/new-expensify/connections/quickbooks-online/Configure-Quickbooks-Online',
        NetSuite: 'https://help.expensify.com/articles/new-expensify/connections/netsuite/Configure-Netsuite',
        Xero: 'https://help.expensify.com/articles/new-expensify/connections/xero/Configure-Xero',
        Intacct: 'https://help.expensify.com/articles/new-expensify/connections/sage-intacct/Configure-Sage-Intacct',
        FinancialForce: 'https://help.expensify.com/articles/expensify-classic/connections/certinia/Connect-To-Certinia',
        'Sage Intacct': 'https://help.expensify.com/articles/new-expensify/connections/sage-intacct/Configure-Sage-Intacct',
        Certinia: 'https://help.expensify.com/articles/expensify-classic/connections/certinia/Connect-To-Certinia',
        MERGE_EXPENSES: 'https://help.expensify.com/articles/new-expensify/reports-and-expenses/Merging-expenses',
        WORKSPACE_ROLES_AND_PERMISSIONS: 'https://help.expensify.com/articles/new-expensify/workspaces/Understand-Workspace-Roles-and-Permissions',
        ALERT_CONTACT_METHOD: 'https://help.expensify.com/articles/new-expensify/settings/Choose-Where-Alerts-Are-Sent',
    },

    CUSTOM_UNITS: {
        NAME_DISTANCE: 'Distance',
        NAME_PER_DIEM_INTERNATIONAL: 'Per Diem International',
        DISTANCE_UNIT_MILES: 'mi',
        DISTANCE_UNIT_KILOMETERS: 'km',
        // The optimistic default rate of a new workspace. The server gives every new workspace Web-Expensify's MILEAGE_IRS_RATE in the
        // workspace's currency, so keep this equal to it, or the rate jumps when the server responds. Update both when the IRS rate changes.
        MILEAGE_IRS_RATE: 0.76,
        // The first created rate is called "Default rate", others are called "New Rate `i`"
        DEFAULT_RATE: 'Default Rate',
        NEW_RATE: 'New Rate',
        RATE_DECIMALS: 3,
        // Rate amounts are stored as `Number(value) * 100` cents, which can introduce tiny floating-point errors. Meaningful
        // amounts differ by at least 0.01 cents, so this tolerance safely absorbs the float noise when matching government rates.
        GOVERNMENT_RATE_MATCH_TOLERANCE: 0.001,
        // Currencies we can auto-update government mileage rates for, mapped to the publishing country
        GOVERNMENT_RATE_CURRENCY_TO_COUNTRY: {
            USD: 'US',
            CAD: 'CA',
            GBP: 'GB',
            AUD: 'AU',
            NOK: 'NO',
            SEK: 'SE',
            ZAR: 'ZA',
            CHF: 'CH',
            DKK: 'DK',
            PLN: 'PL',
        },
        // The country that publishes fuel-band rates, which replace its standard rate on workspaces tracking distance tax
        GOVERNMENT_RATE_FUEL_BAND_COUNTRY: 'GB',
        // The VAT rate on fuel, which the fuel-band rates and UK custom rates reclaim tax at
        UK_FUEL_VAT_PERCENTAGE: 20,
        // Named the same as the tax rate the backend adds for fuel-band rates, so both flows leave the workspace with one
        UK_FUEL_VAT_TAX_RATE_NAME: 'Standard VAT (20%)',
        // EUR is shared by several supported countries, so an EUR workspace picks the country itself
        GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES: ['AT', 'BE', 'FI', 'DE', 'NL', 'PT', 'ES'] as const,
        // Every country that uses the euro, offered when an EUR workspace picks the country a new distance rate is for
        DISTANCE_RATE_EURO_COUNTRIES: ['AT', 'BE', 'BG', 'HR', 'CY', 'EE', 'FI', 'FR', 'DE', 'GR', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PT', 'SK', 'SI', 'ES'] as const,
        DISTANCE_RATE_DEFAULT_EURO_COUNTRY: 'AT',
        // Countries without a government rate whose reason is explained on the Add rate page
        DISTANCE_RATE_COUNTRIES_WITH_NO_GOVERNMENT_RATE_NOTE: ['FR', 'IT', 'GR', 'BG', 'SK', 'CZ', 'HU', 'RO', 'SG', 'HK'] as const,
        // Countries whose government rate summary on the Add rate page has a fixed note
        DISTANCE_RATE_COUNTRIES_WITH_GOVERNMENT_RATE_NOTE: ['AU', 'AT', 'NL', 'NO', 'DK', 'PL'] as const,
        KILOMETERS_PER_SWEDISH_MIL: 10,
        DISTANCE_RATE_KIND: {
            GOVERNMENT: 'government',
            CUSTOM: 'custom',
        },
        // Unit each country publishes its rates in
        GOVERNMENT_RATE_COUNTRY_TO_UNIT: {
            US: 'mi',
            GB: 'mi',
            CA: 'km',
            AU: 'km',
            AT: 'km',
            BE: 'km',
            FI: 'km',
            DE: 'km',
            NL: 'km',
            PT: 'km',
            ES: 'km',
            NO: 'km',
            SE: 'km',
            ZA: 'km',
            CH: 'km',
            DK: 'km',
            PL: 'km',
        },
        FAKE_P2P_ID: '_FAKE_P2P_ID_',
        UNSET_DISTANCE_RATE_ID: '-1',
        MILES_TO_KILOMETERS: 1.609344,
        KILOMETERS_TO_MILES: 0.621371,
        RATE_STATUS: {
            ACTIVE: 'active',
            FUTURE: 'future',
            EXPIRED: 'expired',
            INACTIVE: 'inactive',
        },
        RATE_FIELD: {
            START_DATE: 'startDate',
            END_DATE: 'endDate',
        },
        RATE_CHANGELOG_UPDATED_FIELD: {
            NAME: 'name',
            RATE: 'rate',
            TAX_RATE_EXTERNAL_ID: 'taxRateExternalID',
            TAX_CLAIMABLE_PERCENTAGE: 'taxClaimablePercentage',
            ENABLED: 'enabled',
            DATE_RANGE: 'dateRange',
        },
    },

    TERMS: {
        CFPB_PREPAID: 'cfpb.gov/prepaid',
        CFPB_COMPLAINT: 'cfpb.gov/complaint',
        FDIC_PREPAID: 'fdic.gov/deposit/deposits/prepaid.html',
    },

    ICON_TYPE_ICON: 'icon',
    ICON_TYPE_AVATAR: 'avatar',
    ICON_TYPE_WORKSPACE: 'workspace',
    ICON_TYPE_PLAID: 'plaid',

    ACTIVITY_INDICATOR_SIZE: {
        LARGE: 'large',
        SMALL: 'small',
    },

    QR_CODE_SIZE: {
        APP_DOWNLOAD_LINKS: 172,
    },

    AVATAR_SIZE: {
        XXXX_SMALL: 'xxxx-small',
        XXX_SMALL: 'xxx-small',
        XX_SMALL: 'xx-small',
        X_SMALL: 'x-small',
        SMALL: 'small',
        MID_SMALL: 'mid-small',
        // The default avatar size, mapping to the medium avatar dimensions (variables.avatarSizeMedium)
        DEFAULT: 'medium',
        LARGE: 'large',
        X_LARGE: 'x-large',
        XX_LARGE: 'xx-large',
        XXX_LARGE: 'xxx-large',
        XXXX_LARGE: 'xxxx-large',
    },

    AVATAR_SHAPE: {
        // Fully round, used for user avatars
        CIRCLE: 'circle',
        // Corner radius scaled to the avatar size, used for workspace avatars
        ROUNDED_SQUARE: 'rounded-square',
    },
    CASH_CARD_NAME: '__CASH__',
    COMPANY_CARD: {
        // Mostly used for feed details
        FEED_BANK_NAME: {
            MASTER_CARD: 'cdf',
            VISA: 'vcf',
            VCF_MOCK: 'vcfmock',
            AMEX: 'gl1025',
            AMEX_1205: 'gl1205',
            STRIPE: 'stripe',
            CITIBANK: 'oauth.citibank.com',
            CAPITAL_ONE: 'oauth.capitalone.com',
            BANK_OF_AMERICA: 'oauth.bankofamerica.com',
            CHASE: 'oauth.chase.com',
            BREX: 'oauth.brex.com',
            PEX: 'admin.pexcard.com',
            WELLS_FARGO: 'oauth.wellsfargo.com',
            AMEX_DIRECT: 'oauth.americanexpressfdx.com',
            AMEX_FILE_DOWNLOAD: 'americanexpressfd.us',
            CSV: 'ccupload',
            CSV_CLASSIC: 'csv',
            MOCK_BANK: 'oauth.mockbank.com',
            UPLOAD: 'upload',
        },
        LINK_FEED_TYPE: {
            COMPANY_CARD: 'CompanyCard',
            EXPENSIFY_CARD: 'ExpensifyCard',
        },
        CARD_LIST: 'cardList',
        FEED_KEY_SEPARATOR: '#',
        CARD_NUMBER_MASK_CHAR: 'X',
        STEP_NAMES: ['1', '2', '3', '4'],
        STEP: {
            BANK_CONNECTION: 'BankConnection',
            PLAID_CONNECTION: 'PlaidConnection',
            ASSIGNEE: 'Assignee',
            CARD: 'Card',
            CARD_NAME: 'CardName',
            TRANSACTION_START_DATE: 'TransactionStartDate',
            CONFIRMATION: 'Confirmation',
            INVITE_NEW_MEMBER: 'InviteNewMember',
        },
        TRANSACTION_START_DATE_OPTIONS: {
            FROM_BEGINNING: 'fromBeginning',
            CUSTOM: 'custom',
        },
    },
    EXPENSIFY_CARD: {
        NAME: 'expensifyCard',
        BANK: 'Expensify Card',
        ROUTE: 'expensify-card',
        // Countries where the most terminals are "offline," so users must
        // change their PIN at an ATM rather than via the in-app online flow.
        // - Offline-only: GB, IE
        // - Mostly offline: FR
        // - Many offline terminals: FI, IL, IS
        OFFLINE_PIN_MARKETS: ['GB', 'IE', 'FR', 'FI', 'IL', 'IS'] as string[],
        CARD_PROGRAM: {
            CURRENT: 'CURRENT',
        },
        SETTLEMENT_TYPE: {
            FULL: 'full',
            PARTIAL: 'partial',
        },
        FRAUD_TYPES: {
            DOMAIN: 'domain',
            INDIVIDUAL: 'individual',
            NONE: 'none',
        },
        WALLET_PROVIDER: {
            APPLE_PAY: 'APPLE_PAY',
            ANDROID_PAY: 'ANDROID_PAY',
        },
        APPROVE_DIGITAL_WALLET_VALIDATE_CODE_REASON: 'approve_digital_wallet',
        ACTIVATE_CARD_VALIDATE_CODE_REASON: 'activate_card',
        VERIFICATION_STATE: {
            LOADING: 'loading',
            VERIFIED: 'verified',
            ON_WAITLIST: 'onWaitlist',
        },
        STATE: {
            STATE_NOT_ISSUED: 2,
            OPEN: 3,
            NOT_ACTIVATED: 4,
            STATE_DEACTIVATED: 5,
            CLOSED: 6,
            STATE_SUSPENDED: 7,
        },
        ACTIVE_STATES: cardActiveStates,
        HIDDEN_FROM_SEARCH_STATES: cardHiddenFromSearchStates,
        LIMIT_TYPES: {
            SMART: 'smart',
            MONTHLY: 'monthly',
            FIXED: 'fixed',
            SINGLE_USE: 'singleUse',
        },
        LIMIT_VALUE: 21474836,
        STEP_NAMES: ['1', '2', '3', '4', '5'],
        ASSIGNEE_EXCLUDED_STEP_NAMES: ['1', '2', '3', '4'],
        STEP: {
            ASSIGNEE: 'Assignee',
            CARD_TYPE: 'CardType',
            LIMIT_TYPE: 'LimitType',
            CARD_NAME: 'CardName',
            SHIPPING_ADDRESS: 'ShippingAddress',
            PHONE_NUMBER: 'PhoneNumber',
            CONFIRMATION: 'Confirmation',
            INVITE_NEW_MEMBER: 'InviteNewMember',
            SPEND_RULES: 'SpendRules',
        },
        SHIPPING_ADDRESS_OPTION: {
            PROMPT_CARDHOLDER: 'promptCardholder',
            ENTER_ADDRESS: 'enterAddress',
        },
        CARD_TYPE: {
            PHYSICAL: 'physical',
            VIRTUAL: 'virtual',
        },
        FREQUENCY_SETTING: {
            DAILY: 'daily',
            MONTHLY: 'monthly',
        },
        TERMINATION_REASON: {
            LOST: 'lost',
            STOLEN: 'stolen',
            DAMAGED: 'damaged',
        },
        SPEND_RULE_OPTION: {
            COPY_EXISTING: 'copy',
            CREATE_NEW: 'create',
        },
        MANAGE_EXPENSIFY_CARDS_ARTICLE_LINK: 'https://help.expensify.com/articles/new-expensify/expensify-card/Set-Up-and-Manage-the-Expensify-Card-US',
        PIN: {
            LENGTH: 4,
            INVALID_PINS: [
                '0000',
                '1111',
                '2222',
                '3333',
                '4444',
                '5555',
                '6666',
                '7777',
                '8888',
                '9999',
                '1234',
                '2345',
                '3456',
                '4567',
                '5678',
                '6789',
                '7890',
                '0123',
                '0987',
                '9876',
                '8765',
                '7654',
                '6543',
                '5432',
                '4321',
                '3210',
                '1212',
                '1004',
                '6969',
                '2000',
                '2015',
            ],
        },
        BULK_ACTIONS: {
            EXPORT_CSV: 'exportCSV',
        },
    },
    PERSONAL_CARDS: {
        // These persisted names keep the same numbering sequence across languages.
        DEFAULT_UPLOAD_NAME_PREFIX: 'Personal Card Upload',
        STEP: {
            SELECT_BANK: 'SelectBank',
            BANK_CONNECTION: 'BankConnection',
            SELECT_COUNTRY: 'SelectCountry',
            PLAID_CONNECTION: 'PlaidConnection',
            SUCCESS: 'Success',
        },
        // Mostly used for get bank details
        BANKS: {
            AMEX: 'American Express',
            BANK_OF_AMERICA: 'Bank of America',
            CAPITAL_ONE: 'Capital One',
            CHASE: 'Chase',
            CITI_BANK: 'Citibank',
            WELLS_FARGO: 'Wells Fargo',
            MOCK_BANK: 'Mock Bank',
            OTHER: 'Other',
        },
        // Mostly used for API calls
        BANK_CONNECTIONS: {
            WELLS_FARGO: 'wellsfargo',
            BANK_OF_AMERICA: 'bankofamerica',
            CHASE: 'chase',
            CAPITAL_ONE: 'capitalone',
            CITI_BANK: 'citibank',
            AMEX: 'americanexpressfdx',
            MOCK_BANK: 'mockbank',
        },
        // Mostly used for feed details
        BANK_NAME: {
            CITIBANK: 'oauth.citibank.com',
            CAPITAL_ONE: 'oauth.capitalone.com',
            BANK_OF_AMERICA: 'oauth.bankofamerica.com',
            CHASE: 'oauth.chase.com',
            WELLS_FARGO: 'oauth.wellsfargo.com',
            AMEX_DIRECT: 'oauth.americanexpressfdx.com',
            AMEX_FILE_DOWNLOAD: 'americanexpressfd.us',
            CSV: 'upload',
        },
    },
    COMPANY_CARDS: {
        // These persisted names keep the same numbering sequence across languages.
        DEFAULT_UPLOAD_NAME_PREFIX: 'Company Card Upload',
        CONSENT_EXPIRY_WARNING_DAYS: {
            ONE_MONTH: 30,
            TWO_WEEKS: 14,
            ONE_WEEK: 7,
        },
        BROKEN_CONNECTION_IGNORED_STATUSES: brokenConnectionScrapeStatuses,

        // Ignored scrape result codes that still need the user to act, so they belong in the card's status
        ACTIONABLE_IGNORED_SCRAPE_STATUSES: actionableIgnoredScrapeStatuses,

        // Scrape result codes where the connection is broken because the user needs to re-authenticate with their bank
        REAUTH_SCRAPE_STATUSES: reauthScrapeStatuses,

        // After a card connection has been broken and unresolved for this many days, stop actively
        // prompting the user: the time-sensitive home task and the RBR are removed (the error itself is kept).
        BROKEN_CONNECTION_DISMISS_AFTER_DAYS: 90,
        WORKSPACE_FEEDS_LOAD_ERROR: 'workspaceFeedsLoadError',
        FEED_LOAD_ERROR: 'feedLoadError',
        STEP: {
            SELECT_BANK: 'SelectBank',
            SELECT_FEED_TYPE: 'SelectFeedType',
            CARD_TYPE: 'CardType',
            CARD_INSTRUCTIONS: 'CardInstructions',
            CARD_NAME: 'CardName',
            CARD_DETAILS: 'CardDetails',
            BANK_CONNECTION: 'BankConnection',
            AMEX_CUSTOM_FEED: 'AmexCustomFeed',
            SELECT_COUNTRY: 'SelectCountry',
            PLAID_CONNECTION: 'PlaidConnection',
            IMPORT_FROM_FILE: 'ImportFromFile',
        },
        CARD_TYPE: {
            VISA: 'visa',
            CSV: 'CSV',
        },
        CARD_TYPE_NAMES: {
            AMEX: 'American Express',
            VISA: 'Visa',
            MASTERCARD: 'Mastercard',
            MOCK_COMMERCIAL: 'Mock Commercial Feed',
            STRIPE: 'Stripe',
            CSV: 'CSV',
        },
        FEED_TYPE: {
            CUSTOM: 'customFeed',
            DIRECT: 'directFeed',
            FILE_IMPORT: 'fileImport',
        },
        // Mostly used for get bank details
        BANKS: {
            AMEX: 'American Express',
            BANK_OF_AMERICA: 'Bank of America',
            BREX: 'Brex',
            CAPITAL_ONE: 'Capital One',
            CHASE: 'Chase',
            CITI_BANK: 'Citibank',
            STRIPE: 'Stripe',
            WELLS_FARGO: 'Wells Fargo',
            MOCK_BANK: 'Mock Bank',
            OTHER: 'Other',
            FILE_IMPORT: 'Import transactions from file',
        },
        NON_CONNECTABLE_BANKS: {
            PEX: 'PEX',
        },
        // Mostly used for API calls
        BANK_CONNECTIONS: {
            WELLS_FARGO: 'wellsfargo',
            BANK_OF_AMERICA: 'bankofamerica',
            CHASE: 'chase',
            BREX: 'brex',
            CAPITAL_ONE: 'capitalone',
            CITI_BANK: 'citibank',
            AMEX: 'americanexpressfdx',
            MOCK_BANK: 'mockbank',
        },
        AMEX_CUSTOM_FEED: {
            CORPORATE: 'American Express Corporate Cards',
            BUSINESS: 'American Express Business Cards',
            PERSONAL: 'American Express Personal Cards',
        },
        DELETE_TRANSACTIONS: {
            RESTRICT: 'corporate',
            ALLOW: 'personal',
        },
        STATEMENT_CLOSE_DATE: {
            LAST_DAY_OF_MONTH: 'LAST_DAY_OF_MONTH',
            LAST_BUSINESS_DAY_OF_MONTH: 'LAST_BUSINESS_DAY_OF_MONTH',
            CUSTOM_DAY_OF_MONTH: 'CUSTOM_DAY_OF_MONTH',
        },
        FEED_REIMBURSABLE: {
            FORCE_YES: 'force_yes',
            FORCE_NO: 'force_no',
            DEFAULT_YES: 'default_yes',
            DEFAULT_NO: 'default_no',
        },
        FEED_REIMBURSABLE_LEGACY_NONE: 'none',
        CARD_NAME: {
            CASH: '__CASH__',
        },
        CARD_LIST_THRESHOLD: 8,
        DEFAULT_EXPORT_TYPE: 'default',

        /**
         * How a card's export account is resolved. Most integrations point a card's NVP at one entry in a flat account
         * list, while Rillet and DualEntry resolve it through a program account that each card feed can override.
         */
        EXPORT_RESOLVER: {
            SINGLE_ACCOUNT: 'singleAccount',
            PROGRAM_ACCOUNT: 'programAccount',
        },
        EXPORT_CARD_TYPES: {
            /**
             * Name of Card NVP for QBO custom export accounts
             */
            NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT: 'quickbooks_online_export_account',
            NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT_DEBIT: 'quickbooks_online_export_account_debit',

            /**
             * Name of Card NVP for NetSuite custom export accounts
             */
            NVP_NETSUITE_EXPORT_ACCOUNT: 'netsuite_export_payable_account',

            /**
             * Name of Card NVP for NetSuite custom credit card charge export accounts
             */
            NVP_NETSUITE_EXPORT_CREDIT_CARD_ACCOUNT: 'netsuite_export_credit_card_account',

            /**
             * Name of Card NVP for NetSuite custom vendors
             */
            NVP_NETSUITE_EXPORT_VENDOR: 'netsuite_export_vendor',

            /**
             * Name of Card NVP for Xero custom export accounts
             */
            NVP_XERO_EXPORT_BANK_ACCOUNT: 'xero_export_bank_account',

            /**
             * Name of Card NVP for Intacct custom export accounts
             */
            NVP_INTACCT_EXPORT_CHARGE_CARD: 'intacct_export_charge_card',

            /**
             * Name of card NVP for Intacct custom vendors
             */
            NVP_INTACCT_EXPORT_VENDOR: 'intacct_export_vendor',

            /**
             * Name of Card NVP for QuickBooks Desktop custom export accounts
             */
            NVP_QUICKBOOKS_DESKTOP_EXPORT_ACCOUNT_CREDIT: 'quickbooks_desktop_export_account_credit',

            /**
             * Name of Card NVP for Certinia custom export vendors
             */
            NVP_FINANCIALFORCE_EXPORT_VENDOR: 'financialforce_export_vendor',

            /**
             * Name of Card NVP for Rillet custom export accounts
             */
            NVP_RILLET_EXPORT_ACCOUNT: 'rillet_export_account',

            /**
             * Name of Card NVP for DualEntry custom export accounts
             */
            NVP_DUALENTRY_EXPORT_ACCOUNT: 'dualentry_export_account',

            /**
             * Name of Card NVP for Campfire custom export accounts
             */
            NVP_CAMPFIRE_EXPORT_ACCOUNT: 'campfire_export_account',

            /**
             * Name of Card NVP for Digits custom export accounts
             */
            NVP_DIGITS_EXPORT_ACCOUNT: 'digits_export_account',

            /**
             * Name of Card NVP for Zoho Books custom export accounts
             */
            NVP_ZOHO_BOOKS_EXPORT_ACCOUNT: 'zohobooks_export_account',

            /**
             * Name of Card NVP for Business Central custom vendors
             */
            NVP_BUSINESS_CENTRAL_EXPORT_VENDOR: 'business_central_export_vendor',

            /**
             * Name of Card NVP for Business Central custom export accounts
             */
            NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT: 'business_central_export_account',
        },
        EXPORT_CARD_POLICY_TYPES: {
            /**
             * Name of Card NVP for QBO custom export accounts
             */
            NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT_POLICY_ID: 'quickbooks_online_export_account_policy_id',
            NVP_QUICKBOOKS_ONLINE_EXPORT_ACCOUNT_DEBIT_POLICY_ID: 'quickbooks_online_export_account_debit_policy_id',

            /**
             * Name of Card NVP for NetSuite custom export accounts
             */
            NVP_NETSUITE_EXPORT_ACCOUNT_POLICY_ID: 'netsuite_export_payable_account_policy_id',

            /**
             * Name of Card NVP for NetSuite custom credit card charge export accounts
             */
            NVP_NETSUITE_EXPORT_CREDIT_CARD_ACCOUNT_POLICY_ID: 'netsuite_export_credit_card_account_policy_id',

            /**
             * Name of Card NVP for NetSuite custom vendors
             */
            NVP_NETSUITE_EXPORT_VENDOR_POLICY_ID: 'netsuite_export_vendor_policy_id',

            /**
             * Name of Card NVP for Xero custom export accounts
             */
            NVP_XERO_EXPORT_BANK_ACCOUNT_POLICY_ID: 'xero_export_bank_account_policy_id',

            /**
             * Name of Card NVP for Intacct custom export accounts
             */
            NVP_INTACCT_EXPORT_CHARGE_CARD_POLICY_ID: 'intacct_export_charge_card_policy_id',

            /**
             * Name of card NVP for Intacct custom vendors
             */
            NVP_INTACCT_EXPORT_VENDOR_POLICY_ID: 'intacct_export_vendor_policy_id',

            /**
             * Name of Card NVP for QuickBooks Desktop custom export accounts
             */
            NVP_QUICKBOOKS_DESKTOP_EXPORT_ACCOUNT_CREDIT_POLICY_ID: 'quickbooks_desktop_export_account_credit_policy_id',

            /**
             * Name of Card NVP for Certinia custom export vendors
             */
            NVP_FINANCIALFORCE_EXPORT_VENDOR_POLICY_ID: 'financialforce_export_vendor_policy_id',

            /**
             * Name of Card NVP for Rillet custom export accounts
             */
            NVP_RILLET_EXPORT_ACCOUNT_POLICY_ID: 'rillet_export_account_policy_id',

            /**
             * Name of Card NVP for DualEntry custom export accounts
             */
            NVP_DUALENTRY_EXPORT_ACCOUNT_POLICY_ID: 'dualentry_export_account_policy_id',

            /**
             * Name of Card NVP for Campfire custom export accounts
             */
            NVP_CAMPFIRE_EXPORT_ACCOUNT_POLICY_ID: 'campfire_export_account_policy_id',

            /**
             * Name of Card NVP for Digits custom export accounts
             */
            NVP_DIGITS_EXPORT_ACCOUNT_POLICY_ID: 'digits_export_account_policy_id',

            /**
             * Name of Card NVP for Zoho Books custom export accounts
             */
            NVP_ZOHO_BOOKS_EXPORT_ACCOUNT_POLICY_ID: 'zohobooks_export_account_policy_id',

            /**
             * Name of Card NVP for Business Central custom vendors
             */
            NVP_BUSINESS_CENTRAL_EXPORT_VENDOR_POLICY_ID: 'business_central_export_vendor_policy_id',

            /**
             * Name of Card NVP for Business Central custom export accounts
             */
            NVP_BUSINESS_CENTRAL_EXPORT_ACCOUNT_POLICY_ID: 'business_central_export_account_policy_id',
        },
    },
    AVATAR_ROW_SIZE: {
        DEFAULT: 4,
        LARGE_SCREEN: 8,
    },
    OPTION_MODE: {
        COMPACT: 'compact',
        DEFAULT: 'default',
    },
    SUBSCRIPTION: {
        /** Href marker for the #admins room link inside subscription tooltip copy */
        ADMINS_ROOM_LINK: 'adminsRoom',
        TEAM_2025_PRICING_START_DATE: new Date(2025, 3, 1),
        PRICING_TYPE_2025: 'team2025Pricing',
        EARLY_RENEWAL: {
            NON_INCENTIVIZED_START: '2026-10-01T00:00:00Z',
            INCENTIVIZED_START: '2026-10-15T00:00:00Z',
            CAMPAIGN_END: '2027-01-01T00:00:00Z',
            OFFER_ID: {
                NON_INCENTIVIZED_ONE_YEAR: 'nonIncentivizedOneYear',
                INCENTIVIZED_ONE_YEAR: 'incentivizedOneYear',
                INCENTIVIZED_TWO_YEARS: 'incentivizedTwoYears',
            },
        },
        TYPE: {
            ANNUAL: 'yearly2018',
            PAY_PER_USE: 'monthly2018',
            INVOICING: 'invoicing2018',
        },
        PLAN_CARD: {
            CODE_MENU: {
                ADD: 'add',
                HIDDEN: 'hidden',
            },
            TYPE_LABEL: {
                ANNUAL: 'annual',
                PAY_PER_USE: 'payPerUse',
            },
            AUTO_RENEW_ACTION: {
                DELEGATE: 'delegate',
                ENABLE: 'enable',
                SURVEY: 'survey',
                DISABLE: 'disable',
            },
        },
    },
    EXPENSE_RULES: {
        BULK_ACTION_TYPES: {
            EDIT: 'edit',
            DELETE: 'delete',
        },
    },
    REQUIRE_FIELDS_RULE_TYPES: {
        REQUIRE_DESCRIPTION: 'requireDescription',
        REQUIRE_ATTENDEES: 'requireAttendees',
        REQUIRE_RECEIPTS_OVER: 'requireReceiptsOver',
        REQUIRE_ITEMIZED_RECEIPTS_OVER: 'requireItemizedReceiptsOver',
    },
    FIELD_REQUIREMENTS_DIRECTION: {
        REQUIRE: 'require',
        DO_NOT_REQUIRE: 'doNotRequire',
    },
    SPEND_RULES: {
        BADGE_VARIANTS: {
            SUCCESS: 'success',
            ERROR: 'error',
            NEUTRAL: 'neutral',
        },
        CATEGORIES: {
            AIRLINES: 'airlines',
            ALCOHOL_AND_BARS: 'alcoholAndBars',
            AMAZON_AND_BOOKSTORES: 'amazonAndBookstores',
            AUTOMOTIVE: 'automotive',
            CAR_RENTALS: 'carRentals',
            DINING: 'dining',
            FUEL_AND_GAS: 'fuelAndGas',
            GOVERNMENT_AND_NON_PROFITS: 'governmentAndNonProfits',
            GROCERIES: 'groceries',
            GYMS_AND_FITNESS: 'gymsAndFitness',
            HEALTHCARE: 'healthcare',
            HOTELS: 'hotels',
            INTERNET_AND_PHONE: 'internetAndPhone',
            OFFICE_SUPPLIES: 'officeSupplies',
            PARKING_AND_TOLLS: 'parkingAndTolls',
            PROFESSIONAL_SERVICES: 'professionalServices',
            RETAIL: 'retail',
            SHIPPING_AND_DELIVERY: 'shippingAndDelivery',
            SOFTWARE: 'software',
            TRANSIT_AND_RIDESHARE: 'transitAndRideshare',
            TRAVEL_AGENCIES: 'travelAgencies',
        },
        ACTION: {
            ALLOW: 'allow',
            BLOCK: 'block',
        },
        NOUN: {
            CURRENCY: 'currency',
            MERCHANT: 'merchant',
            SPEND_CATEGORY: 'spendCategory',
        },
    },
    get SUBSCRIPTION_PRICES() {
        return {
            [this.PAYMENT_CARD_CURRENCY.USD]: {
                [this.POLICY.TYPE.CORPORATE]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 900,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1800,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
                [this.POLICY.TYPE.TEAM]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 500,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1000,
                    [this.SUBSCRIPTION.PRICING_TYPE_2025]: 500,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
            },
            [this.PAYMENT_CARD_CURRENCY.AUD]: {
                [this.POLICY.TYPE.CORPORATE]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 1500,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 3000,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
                [this.POLICY.TYPE.TEAM]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 700,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1400,
                    [this.SUBSCRIPTION.PRICING_TYPE_2025]: 800,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
            },
            [this.PAYMENT_CARD_CURRENCY.GBP]: {
                [this.POLICY.TYPE.CORPORATE]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 700,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1400,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
                [this.POLICY.TYPE.TEAM]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 400,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 800,
                    [this.SUBSCRIPTION.PRICING_TYPE_2025]: 500,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
            },
            [this.PAYMENT_CARD_CURRENCY.NZD]: {
                [this.POLICY.TYPE.CORPORATE]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 1600,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 3200,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
                [this.POLICY.TYPE.TEAM]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 800,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1600,
                    [this.SUBSCRIPTION.PRICING_TYPE_2025]: 900,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
            },
            [this.PAYMENT_CARD_CURRENCY.EUR]: {
                [this.POLICY.TYPE.CORPORATE]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 800,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1600,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
                [this.POLICY.TYPE.TEAM]: {
                    [this.SUBSCRIPTION.TYPE.ANNUAL]: 500,
                    [this.SUBSCRIPTION.TYPE.PAY_PER_USE]: 1000,
                    [this.SUBSCRIPTION.PRICING_TYPE_2025]: 500,
                    [this.SUBSCRIPTION.TYPE.INVOICING]: 0,
                },
            },
        };
    },
    REGEX: {
        SPECIAL_CHARS_WITHOUT_NEWLINE: /((?!\n)[()-\s\t])/g,
        DIGITS_AND_PLUS: /^\+?[0-9]*$/,
        // Matches complete tags like <script> or <123a>; lone < or > are allowed.
        NAME_ON_CARD_INVALID_CHARS: /<[^>]*>/,
        NON_ALPHABETIC_AND_NON_LATIN_CHARS: /[^\p{Script=Latin}]/gu,
        PO_BOX: /\b[P|p]?(OST|ost)?\.?\s*[O|o|0]?(ffice|FFICE)?\.?\s*[B|b][O|o|0]?[X|x]?\.?\s+[#]?(\d+)\b/,
        PMB: /\b(?:p\.?\s*m\.?\s*b|private\s*mail\s*?box)\.?\s*#?\s*(\d+)\b/i,
        ANY_VALUE: /^.+$/,
        ZIP_CODE: /^[0-9]{5}(?:[- ][0-9]{4})?$/,
        INDUSTRY_CODE: /^[0-9]{6}$/,
        SSN_LAST_FOUR: /^(?!0000)[0-9]{4}$/,
        SSN_FULL_NINE: /^(?!0000)[0-9]{9}$/,
        NUMBER: /^[0-9]+$/,
        PHONE_NUMBER: /^\+?[0-9]{4,17}$/,
        CARD_NUMBER: /^[0-9]{15,16}$/,
        CARD_SECURITY_CODE: /^[0-9]{3,4}$/,
        CARD_EXPIRATION_DATE: /^(0[1-9]|1[0-2])([^0-9])?([0-9]{4}|([0-9]{2}))$/,
        ROOM_NAME: /^#[\p{Ll}0-9-]{1,100}$/u,
        ROOM_NAME_WITHOUT_LIMIT: /^#[\p{Ll}0-9-]+$/u,
        ODOO_ONLINE_URL: /^https:\/\/[a-z0-9-]+\.odoo\.com\/?$/i,
        DOMAIN_BASE: '^(?:https?:\\/\\/)?(?:www\\.)?([^\\/]+)',
        ALPHANUMERIC_WITH_SPACE_AND_HYPHEN: /^[A-Za-z0-9 -]+$/,
        ISO_8601_UTC_OFFSET_SUFFIX: /([+-]\d{2}:\d{2})$/,

        // eslint-disable-next-line no-misleading-character-class
        EMOJI: /[\p{Extended_Pictographic}\u200d\u{1f1e6}-\u{1f1ff}\u{1f3fb}-\u{1f3ff}\u{e0020}-\u{e007f}\u20E3\uFE0F]|[#*0-9]\uFE0F?\u20E3/gu,

        EMOJIS: EMOJIS_REGEX,

        // Every EMOJIS match contains one of these code points, so text without them has no emoji
        // eslint-disable-next-line no-misleading-character-class -- \u20E3 is listed alone on purpose, it marks keycap emojis
        EMOJI_CODE_POINT: /[\p{Extended_Pictographic}\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}\u{1F1E6}-\u{1F1FF}\u20E3]/u,

        EMOJI_SKIN_TONES: /[\u{1f3fb}-\u{1f3ff}]/gu,

        // useHtmlPaste checks these URLs when pasted images have no recognized emoji metadata.
        // This lets it replace emoji images without treating every pasted image as an emoji.
        EMOJI_IMAGE_SOURCE: {
            // Identifies standard emoji images copied from Facebook, Messenger, and Instagram.
            META: /^https:\/\/(?:static\.xx\.fbcdn\.net|static\.cdninstagram\.com)\/images\/emoji\.php\/v\d+\/[a-z\d]+\/\d+(?:\.\d+)?\/\d+\/[a-f\d]+(?:_[a-f\d]+)*\.png(?:\?[^\s#]*)?$/i,
            // Identifies standard emoji images from YouTube comments without matching channel custom emojis.
            YOUTUBE: /^https:\/\/www\.youtube\.com\/s\/gaming\/emoji\/[a-f\d]+\/emoji_u[a-f\d]+(?:_[a-f\d]+)*\.png(?:\?[^\s#]*)?$/i,
            // Identifies Teams message emojis, including skin tones, by their asset URL alone.
            TEAMS: /^https:\/\/(?:tflteams\.public\.onecdn\.static\.microsoft|statics\.teams\.cdn\.office\.net)\/evergreen-assets\/personal-expressions\/v\d+\/assets\/emoticons\/[a-z\d_]+\/default\/\d+_f(?:_s[2-6])?\.png(?:\?[^\s#]*)?$/i,
        },

        PRIVATE_USER_AREA: /[\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]/u,

        ONLY_PRIVATE_USER_AREA: /^[\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]+$/u,

        // Regex pattern to match a digit (#, *, or 0-9) followed by an emoji (used for Safari FE0E insertion to prevent keycap corruption)
        DIGIT_OR_SYMBOL_FOLLOWED_BY_EMOJI: /([\d#*])([\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F9FF}\u2600-\u27BF])/gu,
        // Regex pattern to match a corrupted keycap sequence followed by an emoji
        CORRUPTED_KEYCAP_FOLLOWED_BY_EMOJI: /([\d#*])\uFE0F?\u20E3([\u{1F300}-\u{1FAFF}\u{1F000}-\u{1F9FF}\u2600-\u27BF])/gu,

        TAX_ID: /^\d{9}$/,
        NON_NUMERIC: /\D/g,
        ANY_SPACE: /\s/g,
        NON_BREAKING_SPACE: /\u00A0/g,

        EMOJI_NAME: /(?<=^|[\s\S]):[\p{L}0-9_+-]+:/gu,
        EMOJI_SUGGESTIONS: /(?<=^|[\s\S]):[\p{L}0-9_+-]{1,40}$/u,
        LINE_BREAK: /\r\n|\r|\n|\u2028/g,
        CODE_2FA: /^\d{6}$/,

        ATTACHMENT: {
            // Match any attachment tag inside the markdown text i.e only: <img or <video
            ATTACHMENT_REGEX: /<video |<img /g,
            // Extract all attachments including all atributes and values from markdown text
            ATTACHMENT: /<(img|video)[^>]*>/gi,
            // Retrieve the attachment id value from data-attachment-id attribute
            ATTACHMENT_ID: /data-attachment-id=(["'])(.*?)\1/,
            // Retrive attachment source id from attachment source url link
            ATTACHMENT_SOURCE_ID: /chat-attachments\/(\d+)/,
            // Retrieve the action ID and the file name from an attachment source url link, which together identify one attachment
            ATTACHMENT_DOWNLOAD_ID: /chat-attachments\/(\d+)\/([^/?#]+)/,
            // Retrieve attachment source either local or remote
            ATTACHMENT_SOURCE: /(src|data-expensify-source|data-optimistic-src)="([^"]+)"/i,
        },

        HAS_COLON_ONLY_AT_THE_BEGINNING: /^:[^:]+$/,
        HAS_AT_MOST_TWO_AT_SIGNS: /^@[^@]*@?[^@]*$/,
        EMPTY_COMMENT: /^(\s)*$/,
        SPECIAL_CHAR_MENTION_BREAKER: /[,/?"{}[\]()&^%;`$=<>!*]/g,
        SPECIAL_CHAR: /[,/?"{}[\]()&^%;`$=#<>!*]/g,
        TRAILING_DOTS: /\.$/,
        STARTS_WITH_PUNCTUATION: /^[.,!?]/,

        get SPECIAL_CHAR_OR_EMOJI() {
            return new RegExp(`[~\\n\\s]|(_\\b(?!$))|${this.SPECIAL_CHAR.source}|${this.EMOJI.source}`, 'gu');
        },

        get SPACE_OR_EMOJI() {
            return new RegExp(`(\\s+|(?:${this.EMOJI.source})+)`, 'gu');
        },

        // Define the regular expression pattern to find a potential end of a mention suggestion:
        // It might be a space, a newline character, an emoji, or a special character (excluding underscores & tildes, which might be used in usernames)
        get MENTION_BREAKER() {
            // currently breaks on newline **or** whitespace **or** punctuation/emojis
            return new RegExp(`[\\n\\s]|${this.SPECIAL_CHAR_MENTION_BREAKER.source}|${this.EMOJI.source}`, 'gu');
        },

        // Shared instance with the g flag: use it only with String.match, matchAll or replace. RegExp.test and exec keep lastIndex between calls.
        ALL_EMOJIS: new RegExp(EMOJIS_REGEX, `${EMOJIS_REGEX.flags}g`),

        MERGED_ACCOUNT_PREFIX: /^(MERGED_\d+@)/g,
        ROUTES: {
            VALIDATE_LOGIN: /\/v($|(\/\/*))/,
            REDUNDANT_SLASHES: /(\/{2,})|(\/$)/g,
        },
        TIME_STARTS_01: /^01:\d{2} [AP]M$/,
        TIME_FORMAT: /^\d{2}:\d{2} [AP]M$/,
        DATE_TIME_FORMAT: /^\d{2}-\d{2} \d{2}:\d{2} [AP]M$/,
        ILLEGAL_FILENAME_CHARACTERS: /\/|<|>|\*|"|:|#|\?|\\|\|/g,
        INVISIBLE_CHARACTERS_GROUPS: /[\p{C}\p{Z}]/gu,
        OTHER_INVISIBLE_CHARACTERS: /[\u3164\u115f\u1160\uffa0\u2800]/g,
        SHORT_MENTION_HTML: /<mention-short>(.*?)<\/mention-short>/g,
        REPORT_ID_FROM_PATH: /(?<!\/search)\/r\/(\d+)/,
        // The distance and the rate can carry a group separator (the backend formats them with one, e.g. "1,234.56 mi")
        // or a locale decimal separator (e.g. "€0,67"), so both numbers accept "," as well as ".".
        DISTANCE_MERCHANT: /^[0-9.,]+ \w+ @ (-|-\()?[^0-9.,\s]{1,3} ?[0-9.,]+\)? \/ \w+$/,
        WHITESPACE: /\s+/g,

        get EXPENSIFY_POLICY_DOMAIN_NAME() {
            return new RegExp(`${EXPENSIFY_POLICY_DOMAIN}([a-zA-Z0-9]+)\\${EXPENSIFY_POLICY_DOMAIN_EXTENSION}`);
        },

        /**
         * Matching task rule by group
         * Group 1: Start task rule with []
         * Group 2: Optional email group between \s+....\s* start rule with @+valid email or short mention
         * Group 3: Title is remaining characters
         */
        TASK_TITLE_WITH_OPTIONAL_SHORT_MENTION: `^\\[\\]\\s+(?:@(?:${EMAIL_WITH_OPTIONAL_DOMAIN.source}))?\\s*([\\s\\S]*)`,
    },

    PRONOUNS: {
        PREFIX: '__predefined_',
    },

    EXPENSIFY_EMAILS_OBJECT: Object.entries(EMAIL).reduce(
        (prev, [, email]) => {
            // eslint-disable-next-line no-param-reassign
            prev[email] = true;
            return prev;
        },
        {} as Record<string, boolean>,
    ),
    EXPENSIFY_EMAILS: [
        EMAIL.ACCOUNTING,
        EMAIL.ACCOUNTS_PAYABLE,
        EMAIL.ADMIN,
        EMAIL.BILLS,
        EMAIL.CHRONOS,
        EMAIL.CONCIERGE,
        EMAIL.CONTRIBUTORS,
        EMAIL.FIRST_RESPONDER,
        EMAIL.HELP,
        EMAIL.INTEGRATION_TESTING_CREDS,
        EMAIL.NOTIFICATIONS,
        EMAIL.PAYROLL,
        EMAIL.QA,
        EMAIL.QA_TRAVIS,
        EMAIL.RECEIPTS,
        EMAIL.STUDENT_AMBASSADOR,
        EMAIL.SVFG,
        EMAIL.TEAM,
        EMAIL.QA_GUIDE,
    ] as string[],
    get EXPENSIFY_ACCOUNT_IDS() {
        return [
            this.ACCOUNT_ID.ACCOUNTING,
            this.ACCOUNT_ID.ACCOUNTS_PAYABLE,
            this.ACCOUNT_ID.ADMIN,
            this.ACCOUNT_ID.BILLS,
            this.ACCOUNT_ID.CHRONOS,
            this.ACCOUNT_ID.CONCIERGE,
            this.ACCOUNT_ID.CONTRIBUTORS,
            this.ACCOUNT_ID.FIRST_RESPONDER,
            this.ACCOUNT_ID.HELP,
            this.ACCOUNT_ID.INTEGRATION_TESTING_CREDS,
            this.ACCOUNT_ID.PAYROLL,
            this.ACCOUNT_ID.QA,
            this.ACCOUNT_ID.QA_TRAVIS,
            this.ACCOUNT_ID.RECEIPTS,
            this.ACCOUNT_ID.REWARDS,
            this.ACCOUNT_ID.STUDENT_AMBASSADOR,
            this.ACCOUNT_ID.SVFG,
        ].filter((id) => id !== -1);
    },

    // Emails that profile view is prohibited
    get RESTRICTED_EMAILS(): readonly string[] {
        return [this.EMAIL.NOTIFICATIONS];
    },
    // Account IDs that profile view is prohibited
    get RESTRICTED_ACCOUNT_IDS() {
        return [this.ACCOUNT_ID.NOTIFICATIONS];
    },

    // Auth limit is 60k for the column but we store edits and other metadata along the html so let's use a lower limit to accommodate for it.
    MAX_COMMENT_LENGTH: 15000,

    // Use the same value as MAX_COMMENT_LENGTH to ensure the entire comment is parsed. Note that applying markup is very resource-consuming.
    MAX_MARKUP_LENGTH: 10000,

    // WebKit renders only the ellipsis when a single-line text with text-overflow: ellipsis is longer than 10,240 characters (https://bugs.webkit.org/show_bug.cgi?id=267226).
    // One line never shows this many characters, so we cut single-line texts to this length on WebKit browsers.
    MAX_SINGLE_LINE_TEXT_LENGTH: 1000,

    MAX_THREAD_REPLIES_PREVIEW: 99,

    // Character Limits
    FORM_CHARACTER_LIMIT: 50,
    STANDARD_LENGTH_LIMIT: 100,
    STANDARD_LIST_ITEM_LIMIT: 12,
    // The inline category/tag pickers in the expense table are small popovers, so they show the search input sooner than the full-page pickers.
    INLINE_EDIT_PICKER_SEARCH_INPUT_THRESHOLD: 8,
    SEARCH_BAR_THRESHOLD: 3,
    // Number of approval workflow cards rendered before the "Load more" affordance on Workspace → Workflows.
    WORKFLOW_APPROVALS_INITIAL_BATCH: 5,
    LOGIN_CHARACTER_LIMIT: 254,
    // Lives in our own CONST until the reason is added to expensify-common's VALIDATE_CODE_REASONS
    CHANGE_ALERT_LOGIN_VALIDATE_CODE_REASON: 'change_alert_login',
    CATEGORY_NAME_LIMIT: 256,
    WORKSPACE_REPORT_FIELD_POLICY_MAX_LENGTH: 256,
    REPORT_NAME_LIMIT: 100,
    TITLE_CHARACTER_LIMIT: 100,
    TASK_TITLE_CHARACTER_LIMIT: 10000,
    DESCRIPTION_LIMIT: 1000,
    SEARCH_QUERY_LIMIT: 1000,
    STATE_CHARACTER_LIMIT: 32,
    REPORT_TITLE_FORMULA_LIMIT: 500,
    AGENT_PROMPT_LIMIT: 300,
    AGENT_PROMPT_MAX_LENGTH: 60000,

    // Test receipt data
    TEST_RECEIPT: {
        AMOUNT: 1800,
        CURRENCY: 'USD',
        MERCHANT: "Taco Todd's",
        FILENAME: 'test_receipt',
        FILE_TYPE: 'image/png',
    },

    AVATAR_CROP_MODAL: {
        // The next two constants control what is min and max value of the image crop scale.
        // Values define in how many times the image can be bigger than its container.
        // Notice: that values less than 1 mean that the image won't cover the container fully.
        MAX_SCALE: 3, // 3x scale is used commonly in different apps.
        MIN_SCALE: 1, // 1x min scale means that the image covers the container completely

        // This const defines the initial container size, before layout measurement.
        // Since size cant be null, we have to define some initial value.
        INITIAL_SIZE: 1, // 1 was chosen because there is a very low probability that initialized component will have such size.

        // This constant sets a margin equal to the rotate button's height (medium-sized Button (40px)), which is the tallest element in the controls row.
        // It ensures the controls row isn't cropped if the browser height is reduced too much.
        CONTAINER_VERTICAL_MARGIN: CONST_RUNTIME.STYLE_VARIABLES.componentSizeNormal,
    },
    MICROSECONDS_PER_MS: 1000,
    MILLISECONDS_PER_SECOND: 1000,
    RED_BRICK_ROAD_PENDING_ACTION: {
        ADD: 'add',
        DELETE: 'delete',
        UPDATE: 'update',
    },
    EXPENSE_PENDING_ACTION: {
        SUBMIT: 'SUBMIT',
        SUBMIT_FAILED: 'SUBMIT_FAILED',
        APPROVE: 'APPROVE',
    },
    BRICK_ROAD_INDICATOR_STATUS: {
        ERROR: 'error',
        INFO: 'info',
    },
    FILE_DOWNLOAD_STATUS: {
        GENERATING: 'generating',
        READY: 'ready',
        FAILED: 'failed',
    },
    REPORT_DETAILS_MENU_ITEM: {
        GO_TO_ROOM: 'goToRoom',
        MEMBERS: 'member',
        INVITE: 'invite',
        SETTINGS: 'settings',
        LEAVE_ROOM: 'leaveRoom',
        PRIVATE_NOTES: 'privateNotes',
        DOWNLOAD_CSV: 'downloadCSV',
        DOWNLOAD_PDF: 'downloadPDF',
        EXPORT: 'export',
        DELETE: 'delete',
        MARK_AS_INCOMPLETE: 'markAsIncomplete',
        CANCEL_PAYMENT: 'cancelPayment',
        UNAPPROVE: 'unapprove',
        DEBUG: 'debug',
        GO_TO_WORKSPACE: 'goToWorkspace',
        ERROR: 'error',
        TRACK: {
            SUBMIT_TO_FRIEND: 'submitToFriend',
            SUBMIT_TO_EMPLOYER: 'submitToEmployer',
            CATEGORIZE: 'categorize',
            SHARE: 'share',
        },
    },
    EDIT_REQUEST_FIELD: editRequestFields,
    FOOTER: {
        EXPENSE_MANAGEMENT_URL: `${USE_EXPENSIFY_URL}/expense-management`,
        SPEND_MANAGEMENT_URL: `${USE_EXPENSIFY_URL}/spend-management`,
        EXPENSE_REPORTS_URL: `${USE_EXPENSIFY_URL}/expense-reports`,
        COMPANY_CARD_URL: `${USE_EXPENSIFY_URL}/company-credit-card`,
        RECEIPT_SCANNING_URL: `${USE_EXPENSIFY_URL}/receipt-scanning-app`,
        BILL_PAY_URL: `${USE_EXPENSIFY_URL}/bills`,
        INVOICES_URL: `${USE_EXPENSIFY_URL}/invoices`,
        PAYROLL_URL: `${USE_EXPENSIFY_URL}/payroll`,
        TRAVEL_URL: `${USE_EXPENSIFY_URL}/travel`,
        EXPENSIFY_APPROVED_URL: `${USE_EXPENSIFY_URL}/accountants`,
        PRESS_KIT_URL: 'https://we.are.expensify.com/press-kit',
        SUPPORT_URL: `${USE_EXPENSIFY_URL}/support`,
        TERMS_URL: `${EXPENSIFY_URL}/terms`,
        PRIVACY_URL: `${EXPENSIFY_URL}/privacy`,
        ABOUT_URL: 'https://we.are.expensify.com/how-we-got-here',
        BLOG_URL: 'https://blog.expensify.com/',
        JOBS_URL: 'https://we.are.expensify.com/apply',
        ORG_URL: 'https://expensify.org/',
        INVESTOR_RELATIONS_URL: 'https://ir.expensify.com/',
    },

    SOCIALS: {
        PODCAST: 'https://we.are.expensify.com/podcast',
        TWITTER: 'https://www.twitter.com/expensify',
        INSTAGRAM: 'https://www.instagram.com/expensify',
        FACEBOOK: 'https://www.facebook.com/expensify',
        LINKEDIN: 'https://www.linkedin.com/company/expensify',
    },

    INVALID_CATEGORY_NAME: '###',

    API_REQUEST_TYPE: {
        READ: 'read',
        WRITE: 'write',
        MAKE_REQUEST_WITH_SIDE_EFFECTS: 'makeRequestWithSideEffects',
    },

    ERECEIPT_COLORS: {
        YELLOW: 'Yellow',
        ICE: 'Ice',
        BLUE: 'Blue',
        GREEN: 'Green',
        TANGERINE: 'Tangerine',
        PINK: 'Pink',
    },

    MAP_MARKER_SIZES: {
        CURRENT_LOCATION: {width: 48, height: 48},
        START_WAYPOINT: {width: 48, height: 48},
        STOP_WAYPOINT: {width: 48, height: 53, xAxisLineHeight: 16},
        WAYPOINT: {width: 40, height: 40},
    },

    MAP_VIEW_COMPASS_SIZE: {width: 44, height: 44},

    QUICK_REACTIONS: [
        {
            name: '+1',
            code: '👍',
            hexcode: '1F44D',
            types: ['👍🏿', '👍🏾', '👍🏽', '👍🏼', '👍🏻'],
        },
        {
            name: 'heart',
            code: '❤️',
            hexcode: '2764',
        },
        {
            name: 'joy',
            code: '😂',
            hexcode: '1F602',
        },
        {
            name: 'fire',
            code: '🔥',
            hexcode: '1F525',
        },
    ],

    TFA_CODE_LENGTH: 6,
    CHAT_ATTACHMENT_TOKEN_KEY: 'X-Chat-Attachment-Token',

    SPACE_LENGTH: 1,

    ALL_COUNTRIES: {
        AF: 'Afghanistan',
        AX: 'Åland Islands',
        AL: 'Albania',
        DZ: 'Algeria',
        AS: 'American Samoa',
        AD: 'Andorra',
        AO: 'Angola',
        AI: 'Anguilla',
        AQ: 'Antarctica',
        AG: 'Antigua & Barbuda',
        AR: 'Argentina',
        AM: 'Armenia',
        AW: 'Aruba',
        AC: 'Ascension Island',
        AU: 'Australia',
        AT: 'Austria',
        AZ: 'Azerbaijan',
        BS: 'Bahamas',
        BH: 'Bahrain',
        BD: 'Bangladesh',
        BB: 'Barbados',
        BY: 'Belarus',
        BE: 'Belgium',
        BZ: 'Belize',
        BJ: 'Benin',
        BM: 'Bermuda',
        BT: 'Bhutan',
        BO: 'Bolivia',
        BA: 'Bosnia & Herzegovina',
        BW: 'Botswana',
        BR: 'Brazil',
        IO: 'British Indian Ocean Territory',
        VG: 'British Virgin Islands',
        BN: 'Brunei',
        BG: 'Bulgaria',
        BF: 'Burkina Faso',
        BI: 'Burundi',
        KH: 'Cambodia',
        CM: 'Cameroon',
        CA: 'Canada',
        CV: 'Cape Verde',
        BQ: 'Caribbean Netherlands',
        KY: 'Cayman Islands',
        CF: 'Central African Republic',
        TD: 'Chad',
        CL: 'Chile',
        CN: 'China',
        CX: 'Christmas Island',
        CC: 'Cocos (Keeling) Islands',
        CO: 'Colombia',
        KM: 'Comoros',
        CG: 'Congo - Brazzaville',
        CD: 'Congo - Kinshasa',
        CK: 'Cook Islands',
        CR: 'Costa Rica',
        CI: "Côte d'Ivoire",
        HR: 'Croatia',
        CU: 'Cuba',
        CW: 'Curaçao',
        CY: 'Cyprus',
        CZ: 'Czech Republic',
        DK: 'Denmark',
        DJ: 'Djibouti',
        DM: 'Dominica',
        DO: 'Dominican Republic',
        EC: 'Ecuador',
        EG: 'Egypt',
        SV: 'El Salvador',
        GQ: 'Equatorial Guinea',
        ER: 'Eritrea',
        EE: 'Estonia',
        ET: 'Ethiopia',
        FK: 'Falkland Islands',
        FO: 'Faroe Islands',
        FJ: 'Fiji',
        FI: 'Finland',
        FR: 'France',
        GF: 'French Guiana',
        PF: 'French Polynesia',
        TF: 'French Southern Territories',
        GA: 'Gabon',
        GM: 'Gambia',
        GE: 'Georgia',
        DE: 'Germany',
        GH: 'Ghana',
        GI: 'Gibraltar',
        GR: 'Greece',
        GL: 'Greenland',
        GD: 'Grenada',
        GP: 'Guadeloupe',
        GU: 'Guam',
        GT: 'Guatemala',
        GG: 'Guernsey',
        GN: 'Guinea',
        GW: 'Guinea-Bissau',
        GY: 'Guyana',
        HT: 'Haiti',
        HN: 'Honduras',
        HK: 'Hong Kong',
        HU: 'Hungary',
        IS: 'Iceland',
        IN: 'India',
        ID: 'Indonesia',
        IR: 'Iran',
        IQ: 'Iraq',
        IE: 'Ireland',
        IM: 'Isle of Man',
        IL: 'Israel',
        IT: 'Italy',
        JM: 'Jamaica',
        JP: 'Japan',
        JE: 'Jersey',
        JO: 'Jordan',
        KZ: 'Kazakhstan',
        KE: 'Kenya',
        KI: 'Kiribati',
        XK: 'Kosovo',
        KW: 'Kuwait',
        KG: 'Kyrgyzstan',
        LA: 'Laos',
        LV: 'Latvia',
        LB: 'Lebanon',
        LS: 'Lesotho',
        LR: 'Liberia',
        LY: 'Libya',
        LI: 'Liechtenstein',
        LT: 'Lithuania',
        LU: 'Luxembourg',
        MO: 'Macau',
        MK: 'Macedonia',
        MG: 'Madagascar',
        MW: 'Malawi',
        MY: 'Malaysia',
        MV: 'Maldives',
        ML: 'Mali',
        MT: 'Malta',
        MH: 'Marshall Islands',
        MQ: 'Martinique',
        MR: 'Mauritania',
        MU: 'Mauritius',
        YT: 'Mayotte',
        MX: 'Mexico',
        FM: 'Micronesia',
        MD: 'Moldova',
        MC: 'Monaco',
        MN: 'Mongolia',
        ME: 'Montenegro',
        MS: 'Montserrat',
        MA: 'Morocco',
        MZ: 'Mozambique',
        MM: 'Myanmar (Burma)',
        NA: 'Namibia',
        NR: 'Nauru',
        NP: 'Nepal',
        NL: 'Netherlands',
        NC: 'New Caledonia',
        NZ: 'New Zealand',
        NI: 'Nicaragua',
        NE: 'Niger',
        NG: 'Nigeria',
        NU: 'Niue',
        NF: 'Norfolk Island',
        KP: 'North Korea',
        MP: 'Northern Mariana Islands',
        NO: 'Norway',
        OM: 'Oman',
        PK: 'Pakistan',
        PW: 'Palau',
        PS: 'Palestinian Territories',
        PA: 'Panama',
        PG: 'Papua New Guinea',
        PY: 'Paraguay',
        PE: 'Peru',
        PH: 'Philippines',
        PN: 'Pitcairn Islands',
        PL: 'Poland',
        PT: 'Portugal',
        PR: 'Puerto Rico',
        QA: 'Qatar',
        RE: 'Réunion',
        RO: 'Romania',
        RU: 'Russia',
        RW: 'Rwanda',
        BL: 'Saint Barthélemy',
        WS: 'Samoa',
        SM: 'San Marino',
        ST: 'São Tomé & Príncipe',
        SA: 'Saudi Arabia',
        SN: 'Senegal',
        RS: 'Serbia',
        SC: 'Seychelles',
        SL: 'Sierra Leone',
        SG: 'Singapore',
        SX: 'Sint Maarten',
        SK: 'Slovakia',
        SI: 'Slovenia',
        SB: 'Solomon Islands',
        SO: 'Somalia',
        ZA: 'South Africa',
        GS: 'South Georgia & South Sandwich Islands',
        KR: 'South Korea',
        SS: 'South Sudan',
        ES: 'Spain',
        LK: 'Sri Lanka',
        SH: 'St. Helena',
        KN: 'St. Kitts & Nevis',
        LC: 'St. Lucia',
        MF: 'St. Martin',
        PM: 'St. Pierre & Miquelon',
        VC: 'St. Vincent & Grenadines',
        SD: 'Sudan',
        SR: 'Suriname',
        SJ: 'Svalbard & Jan Mayen',
        SZ: 'Swaziland',
        SE: 'Sweden',
        CH: 'Switzerland',
        SY: 'Syria',
        TW: 'Taiwan',
        TJ: 'Tajikistan',
        TZ: 'Tanzania',
        TH: 'Thailand',
        TL: 'Timor-Leste',
        TG: 'Togo',
        TK: 'Tokelau',
        TO: 'Tonga',
        TT: 'Trinidad & Tobago',
        TA: 'Tristan da Cunha',
        TN: 'Tunisia',
        TR: 'Turkey',
        TM: 'Turkmenistan',
        TC: 'Turks & Caicos Islands',
        TV: 'Tuvalu',
        UM: 'U.S. Outlying Islands',
        VI: 'U.S. Virgin Islands',
        UG: 'Uganda',
        UA: 'Ukraine',
        AE: 'United Arab Emirates',
        GB: 'United Kingdom',
        US: 'United States',
        UY: 'Uruguay',
        UZ: 'Uzbekistan',
        VU: 'Vanuatu',
        VA: 'Vatican City',
        VE: 'Venezuela',
        VN: 'Vietnam',
        WF: 'Wallis & Futuna',
        EH: 'Western Sahara',
        YE: 'Yemen',
        ZM: 'Zambia',
        ZW: 'Zimbabwe',
    },

    ALL_EUROPEAN_UNION_COUNTRIES: {
        AT: 'Austria',
        BE: 'Belgium',
        BG: 'Bulgaria',
        HR: 'Croatia',
        CY: 'Cyprus',
        CZ: 'Czech Republic',
        DK: 'Denmark',
        EE: 'Estonia',
        FI: 'Finland',
        FR: 'France',
        DE: 'Germany',
        GR: 'Greece',
        HU: 'Hungary',
        IE: 'Ireland',
        IT: 'Italy',
        LT: 'Lithuania',
        LU: 'Luxembourg',
        LV: 'Latvia',
        MT: 'Malta',
        NL: 'Netherlands',
        PL: 'Poland',
        PT: 'Portugal',
        RO: 'Romania',
        SK: 'Slovakia',
        SI: 'Slovenia',
        ES: 'Spain',
        SE: 'Sweden',
    },
    EUROPEAN_UNION_COUNTRIES_WITH_GB: {
        AT: 'Austria',
        BE: 'Belgium',
        BG: 'Bulgaria',
        HR: 'Croatia',
        CY: 'Cyprus',
        CZ: 'Czech Republic',
        DK: 'Denmark',
        EE: 'Estonia',
        FI: 'Finland',
        FR: 'France',
        DE: 'Germany',
        GB: 'United Kingdom',
        GI: 'Gibraltar',
        GR: 'Greece',
        HU: 'Hungary',
        IE: 'Ireland',
        IT: 'Italy',
        LT: 'Lithuania',
        LU: 'Luxembourg',
        LV: 'Latvia',
        MT: 'Malta',
        NL: 'Netherlands',
        PL: 'Poland',
        PT: 'Portugal',
        RO: 'Romania',
        SK: 'Slovakia',
        SI: 'Slovenia',
        ES: 'Spain',
        SE: 'Sweden',
    },

    // Hard-coded fallback for the Expensify Card supported countries keyed by settlement currency
    EXPENSIFY_CARD_SUPPORTED_COUNTRIES_BY_CURRENCY: {
        GBP: ['GB', 'GI'],
        EUR: ['BE', 'DK', 'ES', 'FI', 'IE', 'LT', 'LU', 'LV', 'NL', 'PL', 'SE'],
    },

    EU_REGISTRATION_NUMBER_REGEX: {
        AT: /^FN\d{6}[a-z]?$/i,
        BE: /^0\d{3}\.\d{3}\.\d{3}$/,
        BG: /^\d{9}|\d{13}$/,
        HR: /^\d{11}$/,
        CY: /^HE\d{1,6}$/,
        CZ: /^\d{8}$/,
        DK: /^\d{8}$/,
        EE: /^\d{7,8}$/,
        FI: /^\d{7}-\d$/,
        FR: /^(\d{9}|\d{14})$/,
        DE: /^(HRB|HRA)\s?\d+$/,
        GR: /^\d{12}$/,
        HU: /^\d{2}-\d{6,7}$/,
        IE: /^([A-Z]?\d{1,6})$/,
        IT: /^(MI-\d+|R\d+|\d{11})$/,
        LV: /^\d{11}$/,
        LT: /^\d{7}|\d{9}$/,
        LU: /^B\d{1,6}$/,
        MT: /^C\d+$/,
        NL: /^\d{8}$/,
        PL: /^\d{10}$/,
        PT: /^\d{9}$/,
        RO: /^J\d{2}\/\d{4}\/\d+$/,
        SK: /^\d{8}$/,
        SI: /^\d{8}$/,
        ES: /^[A-Z]\d{8}$/,
        SE: /^\d{10}$/,
    },

    PLAID_EXCLUDED_COUNTRIES: ['IR', 'CU', 'SY', 'UA', 'KP'] as string[],
    PLAID_SUPPORT_COUNTRIES: ['AT', 'BE', 'CA', 'DE', 'DK', 'EE', 'ES', 'FI', 'FR', 'GB', 'IE', 'IT', 'LT', 'LV', 'NL', 'NO', 'PL', 'PT', 'SE', 'US'] as string[],

    BBA_SUPPORTED_COUNTRIES: [
        'AT',
        'AU',
        'BE',
        'BG',
        'CA',
        'CY',
        'CZ',
        'DE',
        'DK',
        'EE',
        'ES',
        'FI',
        'FR',
        'GR',
        'HR',
        'HU',
        'IE',
        'IT',
        'LT',
        'LU',
        'LV',
        'MT',
        'NL',
        'PL',
        'PT',
        'RO',
        'SE',
        'SI',
        'SK',
        'GB',
        'US',
    ] as string[],

    BBA_COUNTRY_CURRENCY_MAP: {
        AT: 'EUR',
        AU: 'AUD',
        BE: 'EUR',
        BG: 'EUR',
        CA: 'CAD',
        CY: 'EUR',
        CZ: 'EUR',
        DE: 'EUR',
        DK: 'EUR',
        EE: 'EUR',
        ES: 'EUR',
        FI: 'EUR',
        FR: 'EUR',
        GR: 'EUR',
        HR: 'EUR',
        HU: 'EUR',
        IE: 'EUR',
        IT: 'EUR',
        LT: 'EUR',
        LU: 'EUR',
        LV: 'EUR',
        MT: 'EUR',
        NL: 'EUR',
        PL: 'EUR',
        PT: 'EUR',
        RO: 'EUR',
        SE: 'EUR',
        SI: 'EUR',
        SK: 'EUR',
        GB: 'GBP',
        US: 'USD',
    } as Record<string, string>,

    // Maps actual local currencies to their respective countries (not BBA currencies)
    // Used to determine country selection based on personal policy outputCurrency
    // Only includes currencies used by a single country (EUR excluded as it's used by multiple countries)
    BBA_EU_ORIGINAL_CURRENCY_COUNTRY_MAP: {
        BGN: 'BG',
        CZK: 'CZ',
        DKK: 'DK',
        GBP: 'GB',
        HUF: 'HU',
        PLN: 'PL',
        RON: 'RO',
        SEK: 'SE',
    } as Record<string, string>,

    // Values for checking if polyfill is required on a platform
    POLYFILL_TEST: {
        STYLE: 'currency',
        CURRENCY: 'XAF',
        FORMAT: 'symbol',
        SAMPLE_INPUT: '123456.789',
        EXPECTED_OUTPUT: 'FCFA 123,457',
    },

    PATHS_TO_TREAT_AS_EXTERNAL: ['NewExpensify.dmg', 'docs/index.html'],

    // Test tool menu parameters
    TEST_TOOL: {
        // Number of concurrent taps to open then the Test modal menu
        NUMBER_OF_TAPS: 4,
    },

    BOOK_TRAVEL_DEMO_URL: 'https://calendly.com/d/ck2z-xsh-q97/expensify-travel-demo-travel-page',
    TRAVEL_DOT_URL: 'https://travel.expensify.com',
    STAGING_TRAVEL_DOT_URL: 'https://staging.travel.expensify.com',
    TRIP_ID_PATH: (tripID?: string) => (tripID ? `trips/${tripID}` : undefined),
    TRIP_SUPPORT: '/support',
    SPOTNANA_TMC_ID: '8e8e7258-1cf3-48c0-9cd1-fe78a6e31eed',
    STAGING_SPOTNANA_TMC_ID: '7a290c6e-5328-4107-aff6-e48765845b81',
    SCREEN_READER_STATES: {
        ALL: 'all',
        ACTIVE: 'active',
        DISABLED: 'disabled',
    },
    SPACE_CHARACTER_WIDTH: 4,
    CHARACTER_WIDTH: 8,

    // The attribute used in the SelectionScraper.js helper to query all the DOM elements
    // that should be removed from the copied contents in the getHTMLOfSelection() method
    SELECTION_SCRAPER_HIDDEN_ELEMENT: 'selection-scrapper-hidden-element',
    INNER_BOX_SHADOW_ELEMENT: 'inner-box-shadow-element',
    TAB_BAR_LABEL_BOLD_PLACEHOLDER: 'tab-bar-label-bold-placeholder',
    COPYABLE_TEXT_ELEMENT: 'copyable-text',
    COPYABLE_ROW_ELEMENT: 'copyable-row',
    COPYABLE_ROW_CONTINUATION_ELEMENT: 'copyable-row-continuation',
    SELECTION_SCRAPER_LIST_ITEM_ELEMENT: 'selection-scraper-list-item',
    MODERATION: {
        MODERATOR_DECISION_PENDING: 'pending',
        MODERATOR_DECISION_PENDING_HIDE: 'pendingHide',
        MODERATOR_DECISION_PENDING_REMOVE: 'pendingRemove',
        MODERATOR_DECISION_APPROVED: 'approved',
        MODERATOR_DECISION_HIDDEN: 'hidden',
        FLAG_SEVERITY_SPAM: 'spam',
        FLAG_SEVERITY_INCONSIDERATE: 'inconsiderate',
        FLAG_SEVERITY_INTIMIDATION: 'intimidation',
        FLAG_SEVERITY_BULLYING: 'bullying',
        FLAG_SEVERITY_HARASSMENT: 'harassment',
        FLAG_SEVERITY_ASSAULT: 'assault',
    },
    EMOJI_PICKER_TEXT_INPUT_SIZES: 152,
    EMOJI_PICKER_SKIN_TONE_LIST_HEIGHT: 56,
    /** @deprecated Position symbol declaratively via JSX order in KeypadAmountEditor or prefixCharacter in AmountFormField.Input. See contributingGuides/NUMBER_WITH_SYMBOL_FORM_MIGRATION.md. */
    TEXT_INPUT_SYMBOL_POSITION: {
        PREFIX: 'prefix',
        SUFFIX: 'suffix',
    },
    QR: {
        DEFAULT_LOGO_SIZE: 120,
        DEFAULT_LOGO_SIZE_RATIO: 0.25,
        DEFAULT_LOGO_MARGIN_RATIO: 0.02,
        EXPENSIFY_LOGO_SIZE_RATIO: 0.22,
        EXPENSIFY_LOGO_MARGIN_RATIO: 0.03,
    },

    /**
     * Acceptable values for the `role` attribute on react native components.
     *
     * **IMPORTANT:** Not for use with the `accessibilityRole` prop, as it accepts different values, and new components
     * should use the `role` prop instead.
     */
    ROLE: {
        /** Use for elements with important, time-sensitive information. */
        ALERT: 'alert',
        /** Use for elements with advisory information that should be announced without interrupting the user. */
        STATUS: 'status',
        /** Use for elements that act as buttons. */
        BUTTON: 'button',
        /** Use for elements representing checkboxes. */
        CHECKBOX: 'checkbox',
        /** Use for elements that allow a choice from multiple options. */
        COMBOBOX: 'combobox',
        /** Use with scrollable lists to represent a grid layout. */
        GRID: 'grid',
        /** Use for section headers or titles. */
        HEADING: 'heading',
        /** Use for elements that serve as a page or section header (e.g. top bar title). */
        HEADER: 'header',
        /** Use for image elements. */
        IMG: 'img',
        /** Use for elements that navigate to other pages or content. */
        LINK: 'link',
        /** Use to identify a list of items. */
        LIST: 'list',
        /** Use for a list of selectable options (single or multi-select). */
        LISTBOX: 'listbox',
        /** Use for individual items within a list. */
        LISTITEM: 'listitem',
        /** Use for a list of choices or options. */
        MENU: 'menu',
        /** Use for a container of multiple menus. */
        MENUBAR: 'menubar',
        /** Use for items within a menu. */
        MENUITEM: 'menuitem',
        /** Use for selectable options within a listbox. */
        OPTION: 'option',
        /** Use to group related elements together for assistive technology. */
        GROUP: 'group',
        /** Use when no specific role is needed. */
        NONE: 'none',
        /** Use for elements that don't require a specific role. */
        PRESENTATION: 'presentation',
        /** Use for elements showing progress of a task. */
        PROGRESSBAR: 'progressbar',
        /** Use for radio buttons. */
        RADIO: 'radio',
        /** Use for groups of radio buttons. */
        RADIOGROUP: 'radiogroup',
        /** Use for scrollbar elements. */
        SCROLLBAR: 'scrollbar',
        /** Use for text fields that are used for searching. */
        SEARCHBOX: 'searchbox',
        /** Use for dividers, including focusable ones that resize the areas on either side. */
        SEPARATOR: 'separator',
        /** Use for adjustable elements like sliders. */
        SLIDER: 'slider',
        /** Use for a button that opens a list of choices. */
        SPINBUTTON: 'spinbutton',
        /** Use for elements providing a summary of app conditions. */
        SUMMARY: 'summary',
        /** Use for on/off switch elements. */
        SWITCH: 'switch',
        /** Use for tab elements in a tab list. */
        TAB: 'tab',
        /** Use for a list of tabs. */
        TABLIST: 'tablist',
        /** Use for timer elements. */
        TIMER: 'timer',
        /** Use for toolbars containing action buttons or components. */
        TOOLBAR: 'toolbar',
        /** Use for navigation elements */
        NAVIGATION: 'navigation',
        TOOLTIP: 'tooltip',
        /** Use for dialog/modal elements */
        DIALOG: 'dialog',
        /** Use for data table containers. */
        TABLE: 'table',
        /** Use for table rows. */
        ROW: 'row',
        /** Use to group table rows together (e.g. thead/tbody). */
        ROWGROUP: 'rowgroup',
        /** Use for column header cells in a table. */
        COLUMNHEADER: 'columnheader',
        /** Use for data cells in a table row. */
        CELL: 'cell',
    },
    TRANSLATION_KEYS: {
        ATTACHMENT: 'common.attachment',
    },
    TEACHERS_UNITE: {
        PROD_PUBLIC_ROOM_ID: '7470147100835202',
        PROD_POLICY_ID: 'B795B6319125BDF2',
        TEST_PUBLIC_ROOM_ID: '207591744844000',
        TEST_POLICY_ID: 'ABD1345ED7293535',
        POLICY_NAME: 'Expensify.org / Teachers Unite!',
        PUBLIC_ROOM_NAME: '#teachers-unite',
    },
    CUSTOM_STATUS_TYPES: {
        NEVER: 'never',
        THIRTY_MINUTES: 'thirtyMinutes',
        ONE_HOUR: 'oneHour',
        AFTER_TODAY: 'afterToday',
        AFTER_WEEK: 'afterWeek',
        CUSTOM: 'custom',
    },
    TWO_FACTOR_AUTH_STEPS: {
        COPY_CODES: 'COPY_CODES',
        VERIFY: 'VERIFY',
        SUCCESS: 'SUCCESS',
        ENABLED: 'ENABLED',
        DISABLED: 'DISABLED',
        DISABLE: 'DISABLE',
        REPLACE_VERIFY_OLD: 'REPLACE_VERIFY_OLD',
        REPLACE_VERIFY_NEW: 'REPLACE_VERIFY_NEW',
    },
    MERGE_ACCOUNT_RESULTS: {
        SUCCESS: 'success',
        PENDING_DOMAIN_APPROVAL: 'pending_domain_approval',
        ERR_2FA: 'err_2fa',
        ERR_NO_EXIST: 'err_no_exist',
        ERR_SMART_SCANNER: 'err_smart_scanner',
        ERR_INVOICING: 'err_invoicing',
        ERR_SAML_PRIMARY_LOGIN: 'err_saml_primary_login',
        ERR_SAML_DOMAIN_CONTROL: 'err_saml_domain_control',
        ERR_SAML_NOT_SUPPORTED: 'err_saml_not_supported',
        ERR_ACCOUNT_LOCKED: 'err_account_locked',
        ERR_MERGE_SELF: 'err_merge_self',
        TOO_MANY_ATTEMPTS: 'too_many_attempts',
        ACCOUNT_UNVALIDATED: 'account_unvalidated',
    },
    DELEGATE_ROLE: {
        ALL: 'all',
        SUBMITTER: 'submitter',
    },
    DELEGATE: {
        DENIED_ACCESS_VARIANTS: {
            DELEGATE: 'delegate',
            SUBMITTER: 'submitter',
        },
    },
    DELEGATE_ROLE_HELP_DOT_ARTICLE_LINK: 'https://help.expensify.com/expensify-classic/hubs/copilots-and-delegates/',
    STRIPE_SCA_AUTH_STATUSES: {
        SUCCEEDED: 'succeeded',
        CARD_AUTHENTICATION_REQUIRED: 'authentication_required',
    },
    TAB: {
        DEBUG_TAB_ID: 'DebugTab',
        NEW_CHAT_TAB_ID: 'NewChatTab',
        NEW_CHAT: 'chat',
        NEW_ROOM: 'room',
        IOU_REQUEST_TYPE: 'iouRequestType',
        DISTANCE_REQUEST_TYPE: 'distanceRequestType',
        DISTANCE_CREATE_TYPE: 'distanceCreateType',
        DISTANCE_EDIT_TYPE: 'distanceEditType',
        SPLIT_EXPENSE_TAB_TYPE: 'splitExpenseTabType',
        RULES_TAB_TYPE: 'rulesTabType',
        RULES: {
            GENERAL: 'general',
            CARD_RESTRICTIONS: 'cardRestrictions',
            EXPENSE_DEFAULTS: 'expenseDefaults',
            REQUIRE_FIELDS: 'requireFields',
            FLAG_FOR_REVIEW: 'flagForReview',
            AGENTS: 'agents',
        },
        CONNECTIONS: {
            ALL: 'all',
            ACCOUNTING: 'accounting',
            PEOPLE: 'people',
            RECRUITING: 'recruiting',
            RECEIPTS: 'receipts',
            AI: 'ai',
        },
        WORKFLOWS_TAB_TYPE: 'workflowsTabType',
        WORKFLOWS: {
            SUBMISSIONS: 'submissions',
            APPROVALS: 'approvals',
            PAYMENTS: 'payments',
            ADVANCED: 'advanced',
        },
        AGENT_RULE: {
            SUGGESTIONS: 'suggestions',
            WRITE: 'write',
        },
        SPLIT: {
            AMOUNT: 'amount',
            PERCENTAGE: 'percentage',
            DATE: 'date',
        },
        SHARE: {
            NAVIGATOR_ID: 'ShareNavigatorID',
            SHARE: 'ShareTab',
            SUBMIT: 'SubmitTab',
        },
        RECEIPT_PARTNERS: {
            NAVIGATOR_ID: 'ReceiptPartnersID',
            ALL: 'ReceiptPartnersAllTab',
            LINKED: 'ReceiptPartnersLinkedTab',
            OUTSTANDING: 'ReceiptPartnersOutstandingTab',
        },
    },
    TAB_REQUEST: {
        MANUAL: 'manual',
        SCAN: 'scan',
        DISTANCE: 'distance',
        PER_DIEM: 'per-diem',
        DISTANCE_MAP: 'distance-map',
        DISTANCE_MANUAL: 'distance-manual',
        DISTANCE_GPS: 'distance-gps',
        DISTANCE_ODOMETER: 'distance-odometer',
        TIME: 'time',
    },

    STATUS_TEXT_MAX_LENGTH: 100,

    DROPDOWN_BUTTON_SIZE: {
        EXTRA_SMALL: 'extra-small',
        LARGE: 'large',
        MEDIUM: 'medium',
        SMALL: 'small',
    },

    BUTTON_SIZE: {
        LARGE: 'large',
        MEDIUM: 'medium',
        SMALL: 'small',
    },

    BUTTON_VARIANT: {
        SUCCESS: 'success',
        DANGER: 'danger',
    },

    BULK_ACTION_BAR: {
        /** How many of a selection's actions get a button of their own in the bar before the rest move behind "More". */
        MAX_INLINE_ACTIONS: 3,

        /** The same at the in-between widths, which do not have the room for a third button. */
        MAX_INLINE_ACTIONS_MEDIUM_SCREEN: 2,

        /**
         * Room left between the bar and the edges of the container it floats in. The bar sheds an action before it gets
         * this close to an edge, rather than only once it has already touched one.
         */
        EDGE_MARGIN: 24,

        /** How far the bar floats above the bottom of the container it is rendered in. */
        BOTTOM_OFFSET: 20,

        /** Breathing room left between the bar and the last row of the list it floats over. */
        LIST_GAP: 12,

        /** How far below its resting place the bar starts before it springs up into view. */
        SLIDE_IN_DISTANCE: 24,

        /**
         * Spring the bar settles into place with. Overdamped, matching the canvas gestures, so it arrives quickly and
         * without a bounce. The default spring wobbles noticeably over this short a travel.
         */
        SLIDE_IN_SPRING: {mass: 1, stiffness: 1000, damping: 500},
    },

    BUTTON_REMOVE_BORDER_RADIUS: {
        LEFT: 'left',
        RIGHT: 'right',
        ALL: 'all',
    },

    ICON_SIZE: {
        EXTRA_SMALL: 'extra-small',
        SMALL: 'small',
        MEDIUM: 'medium',
        LARGE: 'large',
    },

    NAVIGATION: {
        CUSTOM_HISTORY_ENTRY_SIDE_PANEL: 'CUSTOM_HISTORY-SIDE_PANEL',
        CUSTOM_HISTORY_ENTRY_MFA_MODAL_NAVIGATOR: 'CUSTOM_HISTORY-MFA_MODAL_NAVIGATOR',
        // Fake history entry used to keep browser Back behavior correct after revealing a route under an RHP.
        // addRootHistoryRouterExtension owns when this is added, carried forward, and removed.
        CUSTOM_HISTORY_ENTRY_REVEAL_PADDING: 'CUSTOM_HISTORY-REVEAL_PADDING',
        // Prefix for the back-guard history entry pushed by a `shouldHandleNavigationBack` Modal. Each
        // modal instance appends `${CUSTOM_HISTORY_ENTRY_MODAL}:${modalId}` to the root state.history so
        // browser Back closes the modal; the per-instance tag lets nested modals close one at a time.
        CUSTOM_HISTORY_ENTRY_MODAL: 'CUSTOM_HISTORY-MODAL',
        ACTION_TYPE: {
            REPLACE: 'REPLACE',
            PUSH: 'PUSH',
            NAVIGATE: 'NAVIGATE',
            JUMP_TO: 'JUMP_TO',
            SET_PARAMS: 'SET_PARAMS',
            PRELOAD: 'PRELOAD',
            POP: 'POP',
            POP_TO: 'POP_TO',
            GO_BACK: 'GO_BACK',
            RESET: 'RESET',

            /** These action types are custom for RootNavigator */
            DISMISS_MODAL: 'DISMISS_MODAL',
            REPLACE_FULLSCREEN_UNDER_RHP: 'REPLACE_FULLSCREEN_UNDER_RHP',
            REMOVE_FULLSCREEN_UNDER_RHP: 'REMOVE_FULLSCREEN_UNDER_RHP',
            PUSH_PARAMS: 'PUSH_PARAMS',
            REPLACE_PARAMS: 'REPLACE_PARAMS',
            TOGGLE_SIDE_PANEL_WITH_HISTORY: 'TOGGLE_SIDE_PANEL_WITH_HISTORY',
            TOGGLE_MFA_MODAL_NAVIGATOR_WITH_HISTORY: 'TOGGLE_MFA_MODAL_NAVIGATOR_WITH_HISTORY',
            TOGGLE_MODAL_WITH_HISTORY: 'TOGGLE_MODAL_WITH_HISTORY',
        },
    },
    TIME_PERIOD: {
        AM: 'AM',
        PM: 'PM',
    },
    INDENTS: '    ',
    PARENT_CHILD_SEPARATOR: ':',
    DISTANCE_MERCHANT_SEPARATOR: '@',
    COLON: ':',
    MAPBOX: {
        PADDING: 32,
        DEFAULT_ZOOM: 15,
        SINGLE_MARKER_ZOOM: 15,
        DEFAULT_COORDINATE: [-122.4021, 37.7911] as [number, number],
        STYLE_URL: 'mapbox://styles/expensify/cllcoiqds00cs01r80kp34tmq',
        ANIMATION_DURATION_DEFAULT: 1000,
        ANIMATION_DURATION_LONG: 1500,
        GPS_ROUTE_ANIMATION_DURATION_MS: 1000,
        CAMERA_ANIMATION_MODE: 'flyTo',
        FLY_TO_SPEED: 4,
    },
    ONYX_UPDATE_TYPES: {
        HTTPS: 'https',
        PUSHER: 'pusher',
        AIRSHIP: 'airship',
    },
    EVENTS: {
        SCROLLING: 'scrolling',
        TRANSITION_END_SCREEN_WRAPPER: 'transitionEndScreenWrapper',
        /** Emitted by markAllMessagesAsRead with a {reportID: readUpToTime} map, so open chats can clear their "New" line. */
        MARK_ALL_AS_READ: 'markAllAsRead',
    },
    SELECTION_BUTTON_POSITION: {
        LEFT: 'left',
        RIGHT: 'right',
    },
    SELECTION_LIST_WITH_MODAL_TEST_ID: 'selectionListWithModalMenuItem',

    ICON_TEST_ID: 'Icon',
    IMAGE_SVG_TEST_ID: 'ImageSVG',
    VIDEO_PLAYER_TEST_ID: 'VideoPlayer',
    LOTTIE_VIEW_TEST_ID: 'LottieView',

    DOT_INDICATOR_TEST_ID: 'DotIndicator',
    ANIMATED_COLLAPSIBLE_CONTENT_TEST_ID: 'animated-collapsible-content',
    SWITCH_LOCK_ICON_TEST_ID: 'SwitchLockIcon',

    HORIZONTAL_SPACER: {
        DEFAULT_BORDER_BOTTOM_WIDTH: 1,
        DEFAULT_MARGIN_VERTICAL: 8,
        HIDDEN_MARGIN_VERTICAL: 4,
        HIDDEN_BORDER_BOTTOM_WIDTH: 0,
    },

    /**
     * The count of characters we'll allow the user to type after reaching SEARCH_MAX_LENGTH in an input.
     */
    ADDITIONAL_ALLOWED_CHARACTERS: 20,

    VALIDATION_REIMBURSEMENT_INPUT_LIMIT: 20,

    REFERRAL_PROGRAM: {
        CONTENT_TYPES: {
            SUBMIT_EXPENSE: 'submitExpense',
            START_CHAT: 'startChat',
            REFER_FRIEND: 'referralFriend',
            SHARE_CODE: 'shareCode',
        },
        LEARN_MORE_LINK: 'https://help.expensify.com/articles/new-expensify/expenses/Referral-Program',
        LINK: 'https://join.my.expensify.com',
    },

    FEATURE_TRAINING: {
        CONTENT_TYPES: {
            TRACK_EXPENSE: 'track-expenses',
        },
        'track-expenses': {
            VIDEO_URL: `${CLOUDFRONT_URL}/videos/guided-setup-track-business-v2.mp4`,
            LEARN_MORE_LINK: `${USE_EXPENSIFY_URL}/track-expenses`,
        },
    },

    /** The form does not validate a field that loses focus to this button, so that no error flashes while a pane closes. */
    OVERLAY_BUTTON_NATIVE_ID: 'overlayButton',
    BACK_BUTTON_NATIVE_ID: 'backButton',
    EMOJI_PICKER_BUTTON_NATIVE_ID: 'emojiPickerButton',

    /**
     * The maximum count of items per page for SelectionList.
     * When paginate, it multiplies by page number.
     */
    MAX_SELECTION_LIST_PAGE_LENGTH: 50,

    /**
     * Bank account names
     */
    BANK_NAMES: {
        EXPENSIFY: 'expensify',
        AMERICAN_EXPRESS: 'americanexpress',
        BANK_OF_AMERICA: 'bank of america',
        BB_T: 'bbt',
        CAPITAL_ONE: 'capital one',
        CHASE: 'chase',
        CHARLES_SCHWAB: 'charles schwab',
        CITIBANK: 'citibank',
        CITIZENS_BANK: 'citizens bank',
        DISCOVER: 'discover',
        FIDELITY: 'fidelity',
        GENERIC_BANK: 'generic bank',
        HUNTINGTON_BANK: 'huntington bank',
        HUNTINGTON_NATIONAL: 'huntington national',
        NAVY_FEDERAL_CREDIT_UNION: 'navy federal credit union',
        PNC: 'pnc',
        REGIONS_BANK: 'regions bank',
        SUNTRUST: 'suntrust',
        TD_BANK: 'td bank',
        US_BANK: 'us bank',
        USAA: 'usaa',
    },

    /**
     * Bank account names (user friendly)
     */
    get BANK_NAMES_USER_FRIENDLY() {
        return {
            [this.BANK_NAMES.EXPENSIFY]: 'Expensify',
            [this.BANK_NAMES.AMERICAN_EXPRESS]: 'American Express',
            [this.BANK_NAMES.BANK_OF_AMERICA]: 'Bank of America',
            [this.BANK_NAMES.BB_T]: 'Truist',
            [this.BANK_NAMES.CAPITAL_ONE]: 'Capital One',
            [this.BANK_NAMES.CHASE]: 'Chase',
            [this.BANK_NAMES.CHARLES_SCHWAB]: 'Charles Schwab',
            [this.BANK_NAMES.CITIBANK]: 'Citibank',
            [this.BANK_NAMES.CITIZENS_BANK]: 'Citizens',
            [this.BANK_NAMES.DISCOVER]: 'Discover',
            [this.BANK_NAMES.FIDELITY]: 'Fidelity',
            [this.BANK_NAMES.GENERIC_BANK]: 'Bank',
            [this.BANK_NAMES.HUNTINGTON_BANK]: 'Huntington',
            [this.BANK_NAMES.HUNTINGTON_NATIONAL]: 'Huntington National',
            [this.BANK_NAMES.NAVY_FEDERAL_CREDIT_UNION]: 'Navy Federal Credit Union',
            [this.BANK_NAMES.PNC]: 'PNC',
            [this.BANK_NAMES.REGIONS_BANK]: 'Regions',
            [this.BANK_NAMES.SUNTRUST]: 'SunTrust',
            [this.BANK_NAMES.TD_BANK]: 'TD Bank',
            [this.BANK_NAMES.US_BANK]: 'U.S. Bank',
            [this.BANK_NAMES.USAA]: 'USAA',
        };
    },

    /**
     * Constants for maxToRenderPerBatch parameter that is used for FlatList. This controls the amount of items rendered per batch, which is the next chunk of items
     * rendered on every scroll.
     */
    MAX_TO_RENDER_PER_BATCH: {
        CAROUSEL: 3,
    },

    /**
     * Constants for types of violation.
     */
    VIOLATION_TYPES: {
        VIOLATION: 'violation',
        NOTICE: 'notice',
        WARNING: 'warning',
    },

    /**
     * Constant for prefix of violations.
     */
    VIOLATIONS_PREFIX: 'violations.',
    NONDEFAULT_VIOLATION_PREFIX: 'nonDefault',

    /**
     * Constants with different types for the modifiedAmount violation
     */
    MODIFIED_AMOUNT_VIOLATION_DATA: {
        DISTANCE: 'distance',
        CARD: 'card',
        SMARTSCAN: 'smartscan',
    },

    /**
     * Constants for types of violation names.
     * Defined here because they need to be referenced by the type system to generate the
     * ViolationNames type.
     */
    VIOLATIONS: {
        ALL_TAG_LEVELS_REQUIRED: 'allTagLevelsRequired',
        AUTO_REPORTED_REJECTED_EXPENSE: 'autoReportedRejectedExpense',
        BILLABLE_EXPENSE: 'billableExpense',
        CASH_EXPENSE_WITH_NO_RECEIPT: 'cashExpenseWithNoReceipt',
        CATEGORY_NOT_ALLOWED: 'categoryNotAllowed',
        CATEGORY_OUT_OF_POLICY: 'categoryOutOfPolicy',
        CONVERSION_SURCHARGE: 'conversionSurcharge',
        CUSTOM_UNIT_OUT_OF_POLICY: 'customUnitOutOfPolicy',
        CUSTOM_UNIT_RATE_OUT_OF_DATE_RANGE: 'customUnitRateOutOfDateRange',
        DUPLICATED_TRANSACTION: 'duplicatedTransaction',
        FIELD_REQUIRED: 'fieldRequired',
        FUTURE_DATE: 'futureDate',
        INVOICE_MARKUP: 'invoiceMarkup',
        MAX_AGE: 'maxAge',
        MISSING_CATEGORY: 'missingCategory',
        MISSING_COMMENT: 'missingComment',
        MISSING_TAG: 'missingTag',
        NONDEFAULT_AMOUNT: 'nonDefaultAmount',
        NONDEFAULT_BILLABLE: 'nonDefaultBillable',
        NONDEFAULT_CATEGORY: 'nonDefaultCategory',
        NONDEFAULT_COMMENT: 'nonDefaultComment',
        NONDEFAULT_MERCHANT: 'nonDefaultMerchant',
        NONDEFAULT_REIMBURSABLE: 'nonDefaultReimbursable',
        NONDEFAULT_TAG: 'nonDefaultTag',
        NONDEFAULT_TAX: 'nonDefaultTax',
        NONDEFAULT_VENDOR: 'nonDefaultVendor',
        MODIFIED_AMOUNT: 'modifiedAmount',
        MODIFIED_DATE: 'modifiedDate',
        INCREASED_DISTANCE: 'increasedDistance',
        INACTIVE_VENDOR: 'inactiveVendor',
        PROHIBITED_EXPENSE: 'prohibitedExpense',
        NON_EXPENSIWORKS_EXPENSE: 'nonExpensiworksExpense',
        OVER_AUTO_APPROVAL_LIMIT: 'overAutoApprovalLimit',
        OVER_CATEGORY_LIMIT: 'overCategoryLimit',
        OVER_LIMIT: 'overLimit',
        OVER_LIMIT_ATTENDEE: 'overLimitAttendee',
        PER_DAY_LIMIT: 'perDayLimit',
        RECEIPT_NOT_SMART_SCANNED: 'receiptNotSmartScanned',
        RECEIPT_REQUIRED: 'receiptRequired',
        ITEMIZED_RECEIPT_REQUIRED: 'itemizedReceiptRequired',
        CUSTOM_RULES: 'customRules',
        RULE_VIOLATION: 'ruleViolation',
        RTER: 'rter',
        SMARTSCAN_FAILED: 'smartscanFailed',
        SOME_TAG_LEVELS_REQUIRED: 'someTagLevelsRequired',
        TAG_OUT_OF_POLICY: 'tagOutOfPolicy',
        TAX_AMOUNT_CHANGED: 'taxAmountChanged',
        TAX_OUT_OF_POLICY: 'taxOutOfPolicy',
        TAX_RATE_CHANGED: 'taxRateChanged',
        TAX_REQUIRED: 'taxRequired',
        HOLD: 'hold',
        RECEIPT_GENERATED_WITH_AI: 'receiptGeneratedWithAI',
        OVER_TRIP_LIMIT: 'overTripLimit',
        COMPANY_CARD_REQUIRED: 'companyCardRequired',
        NO_ROUTE: 'noRoute',
        MISSING_ATTENDEES: 'missingAttendees',
    },
    RTER_VIOLATION_TYPES: {
        BROKEN_CARD_CONNECTION: 'brokenCardConnection',
        BROKEN_CARD_CONNECTION_530: 'brokenCardConnection530',
        BROKEN_CARD_CONNECTION_531: 'brokenCardConnection531',
        BROKEN_CARD_CONNECTION_REAUTH: 'brokenCardConnectionReauth',
        SEVEN_DAY_HOLD: 'sevenDayHold',
    },
    REVIEW_DUPLICATES_ORDER: ['merchant', 'category', 'tag', 'description', 'taxCode', 'billable', 'reimbursable'],

    REPORT_VIOLATIONS: {
        FIELD_REQUIRED: 'fieldRequired',
        RBR_MESSAGE_MAX_CHARACTERS_FOR_PREVIEW: 40,
    },

    CONTEXT_MENU_TYPES: {
        LINK: 'LINK',
        REPORT_ACTION: 'REPORT_ACTION',
        EMAIL: 'EMAIL',
        REPORT: 'REPORT',
        TEXT: 'TEXT',
    },

    PROMOTED_ACTIONS: {
        PIN: 'pin',
        SHARE: 'share',
        JOIN: 'join',
        MESSAGE: 'message',
    },

    THUMBNAIL_IMAGE: {
        SMALL_SCREEN: {
            SIZE: 250,
        },
        WIDE_SCREEN: {
            SIZE: 350,
        },
        NAN_ASPECT_RATIO: 1.5,
    },

    VIDEO_PLAYER: {
        PLAYBACK_SPEEDS: [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2],
        // Tolerance (in seconds) used when deciding whether a paused video is "at its end". `timeUpdate`
        // samples every ~0.1s and stops firing once the video pauses at the end, so `currentTime` can
        // freeze up to ~0.1s short of `duration`; comparing against `duration - this` absorbs that gap.
        REPLAY_END_THRESHOLD_SECONDS: 0.15,
        HIDE_TIME_TEXT_WIDTH: 250,
        MIN_WIDTH: 170,
        MIN_HEIGHT: 120,
        CONTROLS_STATUS: {
            SHOW: 'show',
            HIDE: 'hide',
            VOLUME_ONLY: 'volumeOnly',
        },
        CONTROLS_POSITION: {
            NATIVE: 32,
            NORMAL: 8,
        },
        OFFLINE_THRESHOLD: 7000,
    },

    INTRO_CHOICES: {
        SUBMIT: 'newDotSubmit',
        MANAGE_TEAM: 'newDotManageTeam',
    },

    MINI_CONTEXT_MENU_MAX_ITEMS: 4,

    EXPENSIFY_ICON_NAME: 'Expensify',

    ONBOARDING_CHOICES: {...onboardingChoices},
    ONBOARDING_INTENTS: {...onboardingIntents},
    SELECTABLE_ONBOARDING_CHOICES: {...selectableOnboardingChoices},
    CREATE_EXPENSE_ONBOARDING_CHOICES: {...createExpenseOnboardingChoices},
    ONBOARDING_SIGNUP_QUALIFIERS: {...signupQualifiers},
    ONBOARDING_INVITE_TYPES: {...onboardingInviteTypes},
    ONBOARDING_COMPANY_SIZE: {...onboardingCompanySize},
    ONBOARDING_PERSONAL_TRACK_GOALS: {...onboardingPersonalTrackGoals},
    ONBOARDING_RHP_VARIANT: {
        RHP_CONCIERGE_DM: 'rhpConciergeDm',
        RHP_ADMINS_ROOM: 'rhpAdminsRoom',
        RHP_HOME_PAGE: 'rhpHomePage',
        TRACK_EXPENSES_WITH_CONCIERGE: 'trackExpensesWithConcierge',
        INBOX_ADMINS_BESPOKE: 'inboxAdminsBespoke',
        HOME_PAGE_NO_RHP: 'homePageNoRHP',
    },
    ONBOARDING_JOINABLE_WORKSPACES_LIMIT: 5,
    ACTIONABLE_TRACK_EXPENSE_WHISPER_MESSAGE: 'What would you like to do with this expense?',
    TRIAL_REMINDER_VARIANT: {
        BASIC: 'basic',
        NEAR_END: 'nearEnd',
        COUNTDOWN: 'countdown',
    },
    ONBOARDING_ACCOUNTING_MAPPING,

    REPORT_FIELD_TITLE_FIELD_ID: 'text_title',

    /** How many report fields are shown side by side in the report view on a wide layout */
    REPORT_FIELDS_PER_ROW: 3,

    /** Below this many options, a report field list is short enough to scan without a search input */
    REPORT_FIELD_LIST_SEARCH_THRESHOLD: 8,

    MOBILE_PAGINATION_SIZE: 15,
    WEB_PAGINATION_SIZE: 30,

    /** Dimensions for illustration shown in Confirmation Modal */
    CONFIRM_CONTENT_SVG_SIZE: {
        HEIGHT: 220,
        WIDTH: 130,
    },

    /** The least height a scrolling prompt keeps in a Confirmation Modal on a window too short for the title and the buttons */
    CONFIRM_CONTENT_MIN_PROMPT_HEIGHT: 120,

    // We need to store this server side error in order to not show the blocking screen when the error is for invalid code
    MERGE_ACCOUNT_INVALID_CODE_ERROR: '401 Not authorized - Invalid validateCode',
    MERGE_ACCOUNT_2FA_ERROR: 'is a login for an Expensify account with Two-Factor Authentication (2FA) enabled',
    WORK_DOMAIN_REQUIRES_2FA_ERROR: '401 work domain requires 2FA',
    MERGE_ACCOUNT_SINGLE_SIGN_ON_ERROR: 'is a login for an Expensify account with Single Sign-On (SSO/SAML) enabled',

    // Returned when a user tries to add a work email tied to a closed work account, so we can show a specific error message instead of the generic blocking screen subtitle
    WORK_ACCOUNT_CLOSED_ERROR: '401 work account is closed',

    // Returned when a user tries to add a work email that is a domain-controlled login for an existing account, so we can show a specific error message instead of the generic blocking screen subtitle
    WORK_DOMAIN_CONTROLLED_ERROR: '401 work domain is controlled',

    // Returned when an already validated public-domain account tries to add a work email, so we can show a takeover-protection error message instead of the generic blocking screen subtitle
    WORK_EMAIL_VALIDATED_PUBLIC_DOMAIN_ERROR: '403 Forbidden',
    REIMBURSEMENT_ACCOUNT: {
        DEFAULT_DATA: {
            achData: {
                state: 'SETUP',
            },
            isLoading: false,
            errorFields: {},
            errors: {},
            maxAttemptsReached: false,
            shouldShowResetModal: false,
        },
        SUBSTEP_INDEX: {
            PERSONAL_INFO: {
                LEGAL_NAME: 0,
                DATE_OF_BIRTH: 1,
                SSN: 2,
                ADDRESS: 3,
            },
            BUSINESS_INFO: {
                BUSINESS_NAME: 0,
                TAX_ID_NUMBER: 1,
                COMPANY_WEBSITE: 2,
                PHONE_NUMBER: 3,
                COMPANY_ADDRESS: 4,
                COMPANY_TYPE: 5,
                INCORPORATION_DATE: 6,
                INCORPORATION_STATE: 7,
                INCORPORATION_CODE: 8,
            },
            UBO: {
                LEGAL_NAME: 0,
                DATE_OF_BIRTH: 1,
                SSN: 2,
                ADDRESS: 3,
            },
        },
    },

    EXIT_SURVEY: {
        REASONS: {
            FEATURE_NOT_AVAILABLE: 'featureNotAvailable',
            DONT_UNDERSTAND: 'dontUnderstand',
            PREFER_CLASSIC: 'preferClassic',
        },
        BENEFIT: {
            CHATTING_DIRECTLY: 'chattingDirectly',
            EVERYTHING_MOBILE: 'everythingMobile',
            TRAVEL_EXPENSE: 'travelExpense',
        },
        SWITCH_RESULT: {
            SAVED: 'saved',
            FAILED: 'failed',
        },
    },

    CACHE_API_KEYS: {
        ATTACHMENTS: 'attachments',
    },

    EXPERIENCE_COOKIE,

    SHARED_PRODUCT_HOST_REDIRECT: {
        // A tab that left for the shared host, or failed to get a token for it, is not moved again within this time.
        TAB_GUARD_DURATION_MS: 10 * 60 * 1000,

        // Startup waits at most this long for the request queue and the short-lived token before staying on this host
        TIMEOUT_MS: 10 * 1000,
    },

    SESSION_STORAGE_KEYS: {
        INITIAL_URL: 'INITIAL_URL',
        RETRY_LAZY_REFRESHED: 'RETRY_LAZY_REFRESHED',
        SHARED_PRODUCT_HOST_REDIRECT: 'SHARED_PRODUCT_HOST_REDIRECT',
        EXPERIENCE_COOKIE_REPAIR: 'EXPERIENCE_COOKIE_REPAIR',
        UPDATE_REQUIRED_RELOADED_VERSION: 'UPDATE_REQUIRED_RELOADED_VERSION',
        LAST_REFRESH_TIMESTAMP: 'LAST_REFRESH_TIMESTAMP',
        CLASSIC_SIGN_IN_OPENED_AT: 'CLASSIC_SIGN_IN_OPENED_AT',
        CLASSIC_SIGN_IN_DESTINATION: 'CLASSIC_SIGN_IN_DESTINATION',
        HOME_TODO_REVIEW: 'HOME_TODO_REVIEW',
        HOME_REVIEW_FLAGGED_TRANSACTION_IDS: 'HOME_REVIEW_FLAGGED_TRANSACTION_IDS',
        LAST_VISITED_PATH: {
            WORKSPACES_TAB: 'LAST_VISITED_PATH_WORKSPACES_TAB',
            SETTINGS_TAB: 'LAST_VISITED_PATH_SETTINGS_TAB',
        },
    },

    LOCAL_STORAGE_KEYS: {
        QA_AUTH_REDIRECT_FLOW_PREFIX: 'QA_AUTH_REDIRECT_FLOW:',
        QA_AUTH_SESSION: 'QA_AUTH_SESSION',
        CLASSIC_SIGN_OUT: 'CLASSIC_SIGN_OUT',
    },

    RESERVATION_TYPE,

    TRAVEL_NUDGE: {
        ORIGINATION: {
            CARD: 'card',
            MANUAL: 'manual',
        },
        // The travel-booking classifier's output. A superset of RESERVATION_TYPE. HOTEL_BLOCK has no counterpart in
        // an actual Spotnana reservation, since a hotel block is by definition never booked through Expensify Travel.
        TRAVEL_TYPE: {
            ...RESERVATION_TYPE,
            HOTEL_BLOCK: 'hotelBlock',
        },
    },

    PNR_STATUS: {
        CANCELLED: 'CANCELLED',
        CANCELLED_STATUS: 'CANCELLED_STATUS',
        VOIDED: 'VOIDED',
    },

    LEG_STATUS: {
        CANCELLED: 'CANCELLED_STATUS',
    },

    UPCOMING_TRAVEL_WINDOW_DAYS: 7,

    RESERVATION_ADDRESS_TEST_ID: 'ReservationAddress',

    FLIGHT_SEAT_TEST_ID: 'FlightSeat',

    CANCELLATION_POLICY: {
        UNKNOWN: 'UNKNOWN',
        NON_REFUNDABLE: 'NON_REFUNDABLE',
        FREE_CANCELLATION_UNTIL: 'FREE_CANCELLATION_UNTIL',
        PARTIALLY_REFUNDABLE: 'PARTIALLY_REFUNDABLE',
    },

    DOT_SEPARATOR: '•',

    DEFAULT_TAX: {
        defaultExternalID: 'id_TAX_EXEMPT',
        defaultValue: '0%',
        foreignTaxDefault: 'id_TAX_EXEMPT',
        name: 'Tax',
        taxes: {
            id_TAX_EXEMPT: {
                name: 'Tax exempt',
                value: '0%',
            },
            id_TAX_RATE_1: {
                name: 'Tax Rate 1',
                value: '5%',
            },
        },
    },

    MAX_TAX_RATE_INTEGER_PLACES: 4,
    MAX_TAX_RATE_DECIMAL_PLACES: 4,
    MIN_TAX_RATE_DECIMAL_PLACES: 2,
    DISTANCE_DECIMAL_PLACES: 2,
    HOURS_DECIMAL_PLACES: 2,

    RECEIPTS_UPLOAD_PATH: '/Receipts-Upload',

    SEARCH: {
        RESULTS_PAGE_SIZE: 50,
        /** How many snapshots of ordinary searches stay cached. Saved and suggested searches don't count toward it */
        MAX_CACHED_SNAPSHOTS: 25,
        /** How many snapshots of saved and suggested searches stay cached, so pins of edited or deleted saved searches age out */
        MAX_CACHED_PINNED_SNAPSHOTS: 25,
        // Keep in sync with FilterUtils::MAX_KEYWORD_TOKENS in Auth.
        MAX_KEYWORD_TOKENS: 50,
        // Matches Auth's FilterUtils::isShortReportIDKeyword. Keep in sync with SHORT_REPORT_REFERENCE_REGEX in searchParser.peggy.
        SHORT_REPORT_REFERENCE_REGEX: /^R00[0-9A-Za-z]{9}$/,
        // Decodes to reportID 0, which means unreported expenses, so the parser keeps it a keyword. Keep in sync with searchParser.peggy.
        UNREPORTED_SHORT_REPORT_REFERENCE: 'R00000000000',
        QUERY_ERROR_UUID: {
            TOO_MANY_KEYWORDS: '0e6765b2-f874-4750-b437-0a9b02ecf1d7',
            INVALID_REPORT_ID: '4a98efa5-a7f8-4413-9b52-8dbee6aaa651',
            UNSUPPORTED_FILTER: '59f73192-0ecc-4af4-8192-96fb2bb3d42a',
            UNSUPPORTED_FILTER_FOR_TYPE: 'c0f7a62d-f888-48ac-87a1-47e1787a219d',
        },
        TAG_FILTER_PAGE_SIZE: 200,
        USER_FILTER_PAGE_SIZE: 50,
        EXITING_ANIMATION_DURATION: 200,
        ME: 'me',
        // Null byte can't appear in a query, so it's safe to join query parts with it
        QUERY_PARAMS_SEPARATOR: '\x00',
        /** How far the cursor may wander from where it last counted as moving over the advanced filter list and still count as resting */
        HOVER_INTENT_REST_RADIUS_PX: 8,
        DATA_TYPES: {
            EXPENSE: 'expense',
            EXPENSE_REPORT: 'expense-report',
            BILL: 'bill',
            INVOICE: 'invoice',
            TASK: 'task',
            TRIP: 'trip',
            CHAT: 'chat',
        },
        // Lifecycle state of a search snapshot's most recent request. Written by the search action lifecycle
        // so the snapshot distinguishes an active request from one that has settled.
        SNAPSHOT_STATE: {
            LOADING: 'loading',
            LOADED: 'loaded',
        },
        FAILURE_KIND: {
            STALE: 'stale',
            INVALID_QUERY: 'invalidQuery',
            FAILED: 'failed',
        },
        ACTION_FILTERS: {
            SUBMIT: 'submit',
            APPROVE: 'approve',
            PAY: 'pay',
            EXPORT: 'export',
        },
        ACTION_TYPES: {
            VIEW: 'view',
            SUBMIT: 'submit',
            APPROVE: 'approve',
            CHANGE_APPROVER: 'changeApprover',
            PAY: 'pay',
            DONE: 'done',
            EXPORT_TO_ACCOUNTING: 'exportToAccounting',
            PAID: 'paid',
            UNDELETE: 'undelete',
            REVIEW: 'review',
        },
        HAS_VALUES: {
            RECEIPT: 'receipt',
            ATTACHMENT: 'attachment',
            LINK: 'link',
            CATEGORY: 'category',
            TAG: 'tag',
            SUBMITTED_VIOLATION: 'submitted-violation',
            APPROVED_VIOLATION: 'approved-violation',
        },
        BULK_ACTION_TYPES: {
            EDIT: 'edit',
            EXPORT: 'export',
            DOWNLOAD_PDF: 'downloadPDF',
            DOWNLOAD_RECEIPTS: 'downloadReceipts',
            DOWNLOAD_STATEMENT_PDF: 'downloadStatementPDF',
            APPROVE: 'approve',
            UNAPPROVE: 'unapprove',
            CHANGE_APPROVER: 'changeApprover',
            PAY: 'pay',
            SUBMIT: 'submit',
            HOLD: 'hold',
            MERGE: 'merge',
            MERGE_REPORTS: 'mergeReports',
            UNHOLD: 'unhold',
            DELETE: 'delete',
            REJECT: 'reject',
            CHANGE_REPORT: 'changeReport',
            SPLIT: 'split',
            DUPLICATE: 'duplicate',
            DUPLICATE_REPORT: 'duplicateReport',
            UNDELETE: 'undelete',
            CHANGE_WORKSPACE: 'changeWorkspace',
        },
        BULK_DUPLICATE_LIMIT: 50,
        TRANSACTION_TYPE: {
            CASH: 'cash',
            CARD: 'card',
            DISTANCE: 'distance',
            PER_DIEM: 'perDiem',
            TIME: 'time',
        },
        RECEIPT_TYPE: {
            ERECEIPT: 'ereceipt',
            ITEMIZED: 'itemized',
            HOTEL: 'hotel',
        },
        // The bookingType stored on travel expenses, in the order the filter lists them
        TRAVEL_TYPE: {
            FLIGHT: RESERVATION_TYPE.FLIGHT,
            HOTEL: RESERVATION_TYPE.HOTEL,
            CAR: RESERVATION_TYPE.CAR,
            TRAIN: RESERVATION_TYPE.TRAIN,
            HOTEL_BLOCK: 'hotelBlock',
        },
        TRAVEL_PLATFORM: {
            EXPENSIFY_TRAVEL: 'expensifyTravel',
            AMEX_GBT: 'amexGBT',
            CONCUR: 'concur',
            NAVAN: 'navan',
            FCM: 'fcm',
            FLIGHT_CENTRE: 'flightCentre',
            SERKO: 'serko',
            CTM: 'ctm',
            BCD_TRAVEL: 'bcdTravel',
            PERK: 'perk',
            OTHER: 'other',
        },
        TRANSACTION_STATUS: {
            PENDING: 'pending',
            POSTED: 'posted',
        },
        // Hotel needs historical receipts backfilled with isHotelReservation before it can return results
        SELECTABLE_RECEIPT_TYPES: ['ereceipt', 'itemized'],
        WITHDRAWAL_TYPE: {
            EXPENSIFY_CARD: 'expensify-card',
            REIMBURSEMENT: 'reimbursement',
            TRAVEL_BILLING: 'central-travel-billing',
        },
        SETTLEMENT_STATUS: {
            PENDING: 'pending',
            CLEARED: 'cleared',
            FAILED: 'failed',
            NEVER: 'never',
        },
        PAID_STATUS: {
            MARKED_AS_PAID: 'markedAsPaid',
            WITHDRAWING: 'withdrawing',
            CONFIRMED: 'confirmed',
        },
        APPROVAL_CHANGE: {
            BYPASS: 'bypass',
            ADD: 'add',
            REASSIGN: 'reassign',
            NONE: 'none',
        },
        IS_VALUES: {
            READ: 'read',
            UNREAD: 'unread',
            PINNED: 'pinned',
        },
        SORT_ORDER: {
            ASC: 'asc',
            DESC: 'desc',
        },
        SORT_BY_COLUMNS: {
            CATEGORY_GL_CODE: 'glcode',
            TAG_GL_CODE: 'tagglcode',
            AVERAGE_TIME: 'groupaverageduration',
        },
        FEED_COLUMN_TRANSLATION_KEY: 'search.filters.feed',
        GROUP_BY: {
            FROM: 'from',
            CARD: 'card',
            WITHDRAWAL_ID: 'withdrawal-id',
            CATEGORY: 'category',
            MERCHANT: 'merchant',
            TAG: 'tag',
            DAY: 'day',
            MONTH: 'month',
            WEEK: 'week',
            YEAR: 'year',
            QUARTER: 'quarter',
            APPROVER: 'approver',
            VIOLATION: 'violation',
            PAID_BY: 'paid-by',
            WORKFLOW_STAGE: 'workflow-stage',
            HANDLED_BY: 'handled-by',
        },
        WORKFLOW_STAGES: {
            CREATED_SUBMITTED: 'created-submitted',
            SUBMITTED_APPROVED: 'submitted-approved',
            APPROVED_PAID: 'approved-paid',
        },
        /**
         * Single source of truth for which transaction-level columns are available in each column-picker surface:
         * - `search`: the Spend/Search picker (`/search` → Display → Edit columns), read via `TYPE_CUSTOM_COLUMNS.EXPENSE`.
         * - `reportView`: the single-report picker (`r/:reportID/settings/columns`), read via `REPORT_DETAILS_CUSTOM_COLUMNS`.
         *
         * Both `TYPE_CUSTOM_COLUMNS.EXPENSE` and `REPORT_DETAILS_CUSTOM_COLUMNS` are derived from this map (preserving
         * this declaration order), so adding a new column forces a single, deliberate availability decision here instead
         * of silently drifting between two hand-maintained lists. A guard test (`tests/unit/Search/ColumnAvailabilityTest.ts`)
         * asserts every expense-relevant `TABLE_COLUMNS` value is classified here or explicitly owned by another surface.
         *
         * Rule of thumb for `reportView`: a column belongs in the single-report view only if its value can differ between
         * expenses within the same report. Report-level values (identical on every row) stay Search-only.
         */
        get COLUMN_AVAILABILITY() {
            return {
                RECEIPT: {
                    column: this.TABLE_COLUMNS.RECEIPT,
                    search: true,
                    reportView: true,
                },
                DATE: {
                    column: this.TABLE_COLUMNS.DATE,
                    search: true,
                    reportView: true,
                },
                STATUS: {
                    column: this.TABLE_COLUMNS.STATUS,
                    search: true,
                    reportView: false,
                },
                SUBMITTED: {
                    column: this.TABLE_COLUMNS.SUBMITTED,
                    search: true,
                    reportView: false,
                },
                APPROVED: {
                    column: this.TABLE_COLUMNS.APPROVED,
                    search: true,
                    reportView: false,
                },
                PAID: {
                    column: this.TABLE_COLUMNS.PAID,
                    search: true,
                    reportView: false,
                },
                POSTED: {
                    column: this.TABLE_COLUMNS.POSTED,
                    search: true,
                    reportView: true,
                },
                EXPORTED: {
                    column: this.TABLE_COLUMNS.EXPORTED,
                    search: true,
                    reportView: false,
                },
                EXPORT_FAILED: {
                    column: this.TABLE_COLUMNS.EXPORT_FAILED,
                    search: true,
                    reportView: false,
                },
                MERCHANT: {
                    column: this.TABLE_COLUMNS.MERCHANT,
                    search: true,
                    reportView: true,
                },
                VENDOR: {
                    column: this.TABLE_COLUMNS.VENDOR,
                    search: true,
                    reportView: true,
                },
                DESCRIPTION: {
                    column: this.TABLE_COLUMNS.DESCRIPTION,
                    search: true,
                    reportView: true,
                },
                FROM: {
                    column: this.TABLE_COLUMNS.FROM,
                    search: true,
                    reportView: false,
                },
                TO: {column: this.TABLE_COLUMNS.TO, search: true, reportView: false},
                POLICY_NAME: {
                    column: this.TABLE_COLUMNS.POLICY_NAME,
                    search: true,
                    reportView: false,
                },
                CARD: {
                    column: this.TABLE_COLUMNS.CARD,
                    search: true,
                    reportView: true,
                },
                FEED: {
                    column: this.TABLE_COLUMNS.FEED,
                    search: true,
                    reportView: false,
                },
                CATEGORY: {
                    column: this.TABLE_COLUMNS.CATEGORY,
                    search: true,
                    reportView: true,
                },
                CATEGORY_GL_CODE: {
                    column: this.TABLE_COLUMNS.CATEGORY_GL_CODE,
                    search: true,
                    reportView: true,
                },
                ATTENDEES: {
                    column: this.TABLE_COLUMNS.ATTENDEES,
                    search: true,
                    reportView: true,
                },
                TOTAL_PER_ATTENDEE: {
                    column: this.TABLE_COLUMNS.TOTAL_PER_ATTENDEE,
                    search: true,
                    reportView: true,
                },
                TAG: {column: this.TABLE_COLUMNS.TAG, search: true, reportView: true},
                VIOLATIONS: {
                    column: this.TABLE_COLUMNS.VIOLATIONS,
                    search: true,
                    reportView: false,
                },
                TAG_GL_CODE: {
                    column: this.TABLE_COLUMNS.TAG_GL_CODE,
                    search: true,
                    reportView: true,
                },
                EXCHANGE_RATE: {
                    column: this.TABLE_COLUMNS.EXCHANGE_RATE,
                    search: true,
                    reportView: true,
                },
                ORIGINAL_AMOUNT: {
                    column: this.TABLE_COLUMNS.ORIGINAL_AMOUNT,
                    search: true,
                    reportView: true,
                },
                // Search only, because the report view already shows each expense's converted amount in its Total column.
                CONVERTED_AMOUNT: {
                    column: this.TABLE_COLUMNS.CONVERTED_AMOUNT,
                    search: true,
                    reportView: false,
                },
                REPORT_ID: {
                    column: this.TABLE_COLUMNS.REPORT_ID,
                    search: true,
                    reportView: false,
                },
                BASE_62_REPORT_ID: {
                    column: this.TABLE_COLUMNS.BASE_62_REPORT_ID,
                    search: true,
                    reportView: false,
                },
                TRANSACTION_ID: {
                    column: this.TABLE_COLUMNS.TRANSACTION_ID,
                    search: true,
                    reportView: false,
                },
                REIMBURSABLE: {
                    column: this.TABLE_COLUMNS.REIMBURSABLE,
                    search: true,
                    reportView: true,
                },
                BILLABLE: {
                    column: this.TABLE_COLUMNS.BILLABLE,
                    search: true,
                    reportView: true,
                },
                HELD: {
                    column: this.TABLE_COLUMNS.HELD,
                    search: true,
                    reportView: true,
                },
                DECLINED: {
                    column: this.TABLE_COLUMNS.DECLINED,
                    search: true,
                    reportView: false,
                },
                MCC: {column: this.TABLE_COLUMNS.MCC, search: true, reportView: true},
                TAX_CODE: {
                    column: this.TABLE_COLUMNS.TAX_CODE,
                    search: true,
                    reportView: true,
                },
                TAX_RATE: {
                    column: this.TABLE_COLUMNS.TAX_RATE,
                    search: true,
                    reportView: true,
                },
                TAX_AMOUNT: {
                    column: this.TABLE_COLUMNS.TAX_AMOUNT,
                    search: true,
                    reportView: true,
                },
                TITLE: {
                    column: this.TABLE_COLUMNS.TITLE,
                    search: true,
                    reportView: false,
                },
                AMOUNT: {
                    column: this.TABLE_COLUMNS.TOTAL_AMOUNT,
                    search: true,
                    reportView: true,
                },
                TOTAL: {
                    column: this.TABLE_COLUMNS.TOTAL,
                    search: false,
                    reportView: true,
                },
                EXPORTED_TO: {
                    column: this.TABLE_COLUMNS.EXPORTED_TO,
                    search: true,
                    reportView: false,
                },
                ACTION: {
                    column: this.TABLE_COLUMNS.ACTION,
                    search: true,
                    reportView: false,
                },
                WITHDRAWAL_ID: {
                    column: this.TABLE_COLUMNS.WITHDRAWAL_ID,
                    search: true,
                    reportView: true,
                },
                SUBMITTER_USER_ID: {
                    column: this.TABLE_COLUMNS.SUBMITTER_USER_ID,
                    search: true,
                    reportView: true,
                },
                SUBMITTER_PAYROLL_ID: {
                    column: this.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
                    search: true,
                    reportView: true,
                },
                ORDER_DEAL_NUMBERS: {
                    column: this.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
                    search: true,
                    reportView: true,
                },
            };
        },
        get TYPE_CUSTOM_COLUMNS() {
            return {
                // Derived from COLUMN_AVAILABILITY: every column flagged `search`, in declaration order.
                EXPENSE: Object.fromEntries(
                    Object.entries(this.COLUMN_AVAILABILITY)
                        .filter(([, availability]) => availability.search)
                        .map(([key, availability]) => [key, availability.column] as const),
                ),
                EXPENSE_REPORT: {
                    AVATAR: this.TABLE_COLUMNS.AVATAR,
                    DATE: this.TABLE_COLUMNS.DATE,
                    SUBMITTED: this.TABLE_COLUMNS.SUBMITTED,
                    APPROVED: this.TABLE_COLUMNS.APPROVED,
                    FIRST_APPROVER: this.TABLE_COLUMNS.FIRST_APPROVER,
                    FIRST_APPROVED: this.TABLE_COLUMNS.FIRST_APPROVED,
                    PAID: this.TABLE_COLUMNS.PAID,
                    PAID_BY: this.TABLE_COLUMNS.PAID_BY,
                    EXPORTED: this.TABLE_COLUMNS.EXPORTED,
                    EXPORT_FAILED: this.TABLE_COLUMNS.EXPORT_FAILED,
                    STATUS: this.TABLE_COLUMNS.STATUS,
                    PAID_STATUS: this.TABLE_COLUMNS.PAID_STATUS,
                    DECLINED: this.TABLE_COLUMNS.DECLINED,
                    TITLE: this.TABLE_COLUMNS.TITLE,
                    FROM: this.TABLE_COLUMNS.FROM,
                    TO: this.TABLE_COLUMNS.TO,
                    APPROVAL_CHANGE: this.TABLE_COLUMNS.APPROVAL_CHANGE,
                    POLICY_NAME: this.TABLE_COLUMNS.POLICY_NAME,
                    REIMBURSABLE_TOTAL: this.TABLE_COLUMNS.REIMBURSABLE_TOTAL,
                    NON_REIMBURSABLE_TOTAL: this.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL,
                    REPORT_ID: this.TABLE_COLUMNS.REPORT_ID,
                    BASE_62_REPORT_ID: this.TABLE_COLUMNS.BASE_62_REPORT_ID,
                    AMOUNT: this.TABLE_COLUMNS.TOTAL,
                    SUBMITTER_USER_ID: this.TABLE_COLUMNS.SUBMITTER_USER_ID,
                    SUBMITTER_PAYROLL_ID: this.TABLE_COLUMNS.SUBMITTER_PAYROLL_ID,
                    ORDER_DEAL_NUMBERS: this.TABLE_COLUMNS.ORDER_DEAL_NUMBERS,
                    AMOUNT_DEBITED: this.TABLE_COLUMNS.AMOUNT_DEBITED,
                    AMOUNT_REIMBURSED: this.TABLE_COLUMNS.AMOUNT_REIMBURSED,
                    WITHDRAWAL_ID: this.TABLE_COLUMNS.WITHDRAWAL_ID,
                    EXPORTED_ICON: this.TABLE_COLUMNS.EXPORTED_TO,
                    ACTION: this.TABLE_COLUMNS.ACTION,
                },
                INVOICE: {},
                TASK: {},
                TRIP: {
                    START_DATE: this.TABLE_COLUMNS.START_DATE,
                    END_DATE: this.TABLE_COLUMNS.END_DATE,
                    STATUS: this.TABLE_COLUMNS.STATUS,
                    TRIP_NAME: this.TABLE_COLUMNS.TRIP_NAME,
                    TRAVELER: this.TABLE_COLUMNS.TRAVELER,
                    APPROVER: this.TABLE_COLUMNS.APPROVER,
                    TOTAL: this.TABLE_COLUMNS.TOTAL,
                    ACTION: this.TABLE_COLUMNS.ACTION,
                },
                CHAT: {},
            };
        },
        // Derived from COLUMN_AVAILABILITY: every column flagged `reportView`, in declaration order.
        get REPORT_DETAILS_CUSTOM_COLUMNS() {
            return Object.fromEntries(
                Object.entries(this.COLUMN_AVAILABILITY)
                    .filter(([, availability]) => availability.reportView)
                    .map(([key, availability]) => [key, availability.column] as const),
            );
        },
        get GROUP_CUSTOM_COLUMNS() {
            return {
                FROM: {
                    AVATAR: this.TABLE_COLUMNS.AVATAR,
                    FROM: this.TABLE_COLUMNS.GROUP_FROM,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                CARD: {
                    AVATAR: this.TABLE_COLUMNS.AVATAR,
                    CARD: this.TABLE_COLUMNS.GROUP_CARD,
                    FEED: this.TABLE_COLUMNS.GROUP_FEED,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                WITHDRAWAL_ID: {
                    AVATAR: this.TABLE_COLUMNS.AVATAR,
                    WITHDRAWN: this.TABLE_COLUMNS.GROUP_WITHDRAWN,
                    WITHDRAWAL_STATUS: this.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS,
                    BANK_ACCOUNT: this.TABLE_COLUMNS.GROUP_BANK_ACCOUNT,
                    WITHDRAWAL_ID: this.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    AMOUNT_DEBITED: this.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED,
                    AMOUNT_REIMBURSED: this.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                CATEGORY: {
                    CATEGORY: this.TABLE_COLUMNS.GROUP_CATEGORY,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                MERCHANT: {
                    MERCHANT: this.TABLE_COLUMNS.GROUP_MERCHANT,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                TAG: {
                    TAG: this.TABLE_COLUMNS.GROUP_TAG,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                DAY: {
                    DAY: this.TABLE_COLUMNS.GROUP_DAY,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                MONTH: {
                    MONTH: this.TABLE_COLUMNS.GROUP_MONTH,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                WEEK: {
                    WEEK: this.TABLE_COLUMNS.GROUP_WEEK,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                YEAR: {
                    YEAR: this.TABLE_COLUMNS.GROUP_YEAR,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                QUARTER: {
                    QUARTER: this.TABLE_COLUMNS.GROUP_QUARTER,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                APPROVER: {
                    AVATAR: this.TABLE_COLUMNS.AVATAR,
                    APPROVER: this.TABLE_COLUMNS.GROUP_APPROVER,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                VIOLATION: {
                    VIOLATION: this.TABLE_COLUMNS.GROUP_VIOLATION,
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                PAID_BY: {
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                WORKFLOW_STAGE: {
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
                HANDLED_BY: {
                    EXPENSES: this.TABLE_COLUMNS.GROUP_EXPENSES,
                    TOTAL: this.TABLE_COLUMNS.GROUP_TOTAL,
                },
            };
        },
        get TYPE_DEFAULT_COLUMNS() {
            return {
                EXPENSE: [
                    this.TABLE_COLUMNS.RECEIPT,
                    this.TABLE_COLUMNS.DATE,
                    this.TABLE_COLUMNS.STATUS,
                    this.TABLE_COLUMNS.MERCHANT,
                    this.TABLE_COLUMNS.FROM,
                    this.TABLE_COLUMNS.CATEGORY,
                    this.TABLE_COLUMNS.TAG,
                    this.TABLE_COLUMNS.TOTAL_AMOUNT,
                ],
                EXPENSE_REPORT: [
                    this.TABLE_COLUMNS.AVATAR,
                    this.TABLE_COLUMNS.DATE,
                    this.TABLE_COLUMNS.STATUS,
                    this.TABLE_COLUMNS.TITLE,
                    this.TABLE_COLUMNS.FROM,
                    this.TABLE_COLUMNS.TO,
                    this.TABLE_COLUMNS.TOTAL,
                    this.TABLE_COLUMNS.ACTION,
                ],
                INVOICE: [],
                TASK: [],
                TRIP: [
                    this.TABLE_COLUMNS.START_DATE,
                    this.TABLE_COLUMNS.END_DATE,
                    this.TABLE_COLUMNS.STATUS,
                    this.TABLE_COLUMNS.TRIP_NAME,
                    this.TABLE_COLUMNS.TRAVELER,
                    this.TABLE_COLUMNS.APPROVER,
                    this.TABLE_COLUMNS.TOTAL,
                    this.TABLE_COLUMNS.ACTION,
                ],
                CHAT: [],
            };
        },
        get GROUP_DEFAULT_COLUMNS() {
            return {
                FROM: [this.TABLE_COLUMNS.AVATAR, this.TABLE_COLUMNS.GROUP_FROM, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                CARD: [this.TABLE_COLUMNS.AVATAR, this.TABLE_COLUMNS.GROUP_CARD, this.TABLE_COLUMNS.GROUP_FEED, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                WITHDRAWAL_ID: [
                    this.TABLE_COLUMNS.AVATAR,
                    this.TABLE_COLUMNS.GROUP_WITHDRAWN,
                    this.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS,
                    this.TABLE_COLUMNS.GROUP_BANK_ACCOUNT,
                    this.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID,
                    this.TABLE_COLUMNS.GROUP_EXPENSES,
                    this.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED,
                    this.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED,
                    this.TABLE_COLUMNS.GROUP_TOTAL,
                ],
                CATEGORY: [this.TABLE_COLUMNS.GROUP_CATEGORY, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                MERCHANT: [this.TABLE_COLUMNS.GROUP_MERCHANT, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                TAG: [this.TABLE_COLUMNS.GROUP_TAG, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                DAY: [this.TABLE_COLUMNS.GROUP_DAY, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                MONTH: [this.TABLE_COLUMNS.GROUP_MONTH, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                WEEK: [this.TABLE_COLUMNS.GROUP_WEEK, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                YEAR: [this.TABLE_COLUMNS.GROUP_YEAR, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                QUARTER: [this.TABLE_COLUMNS.GROUP_QUARTER, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                APPROVER: [this.TABLE_COLUMNS.AVATAR, this.TABLE_COLUMNS.GROUP_APPROVER, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                VIOLATION: [this.TABLE_COLUMNS.GROUP_VIOLATION, this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                PAID_BY: [this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                WORKFLOW_STAGE: [this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
                HANDLED_BY: [this.TABLE_COLUMNS.GROUP_EXPENSES, this.TABLE_COLUMNS.GROUP_TOTAL],
            };
        },
        BOOLEAN: {
            YES: 'yes',
            NO: 'no',
        },
        TABLE_COLUMN_SIZES: {
            NORMAL: 'normal',
            WIDE: 'wide',
        },
        STATUS: {
            EXPENSE: {
                UNREPORTED: 'unreported',
                DRAFTS: 'drafts',
                OUTSTANDING: 'outstanding',
                APPROVED: 'approved',
                DONE: 'done',
                PAID: 'paid',
                DELETED: 'deleted',
            },
            EXPENSE_REPORT: {
                DRAFTS: 'drafts',
                OUTSTANDING: 'outstanding',
                APPROVED: 'approved',
                DONE: 'done',
                PAID: 'paid',
            },
            INVOICE: {
                OUTSTANDING: 'outstanding',
                PAID: 'paid',
            },
            TRIP: {
                CURRENT: 'current',
                PAST: 'past',
            },
            CHAT: {},
            TASK: {
                OUTSTANDING: 'outstanding',
                COMPLETED: 'completed',
            },
        },
        GROUP_COLUMN_PREFIX: 'group',
        // Status the backend works out for each trip row, from the trip's dates and Spotnana status
        TRIP_STATUS: {
            UPCOMING: 'upcoming',
            DONE: 'done',
            CANCELED: 'canceled',
            OUTSTANDING: 'outstanding',
            REJECTED: 'rejected',
        },
        get TRIP_FILTER_STATUSES() {
            return [this.TRIP_STATUS.UPCOMING, this.TRIP_STATUS.OUTSTANDING, this.TRIP_STATUS.REJECTED, this.TRIP_STATUS.DONE, this.TRIP_STATUS.CANCELED] as const;
        },
        TABLE_COLUMN_ALIGNMENT: {
            START: 'start',
            CENTER: 'center',
            END: 'end',
        },
        /** The edge of the Spend table a pinned column is moved to. */
        PINNED_COLUMN_SIDE: {
            LEFT: 'left',
            RIGHT: 'right',
        },
        /** Fixed-width children of a Search table row that aren't data columns, listed beside them so the table can be sized. */
        TABLE_ROW_SLOTS: {
            SELECTION: 'rowSelection',
            ARROW: 'rowArrow',
        },
        TABLE_COLUMNS: {
            RECEIPT: 'receipt',
            DATE: 'date',
            SUBMITTED: 'submitted',
            APPROVED: 'approved',
            FIRST_APPROVER: 'firstapprover',
            FIRST_APPROVED: 'firstapproved',
            PAID: 'paid',
            PAID_BY: 'paidBy',
            POSTED: 'posted',
            EXPORTED: 'exported',
            EXPORT_FAILED: 'exportFailed',
            MERCHANT: 'merchant',
            VENDOR: 'vendor',
            DESCRIPTION: 'description',
            FROM: 'from',
            TO: 'to',
            CATEGORY: 'category',
            TAG: 'tag',
            VIOLATIONS: 'violations',
            ORIGINAL_AMOUNT: 'originalamount',
            CONVERTED_AMOUNT: 'convertedAmount',
            REIMBURSABLE: 'reimbursable',
            BILLABLE: 'billable',
            HELD: 'held',
            DECLINED: 'declined',
            TAX_RATE: 'taxrate',
            TOTAL_AMOUNT: 'amount',
            ATTENDEES: 'attendees',
            TOTAL_PER_ATTENDEE: 'totalPerAttendee',
            TOTAL: 'total',
            TYPE: 'type',
            ACTION: 'action',
            TAX_AMOUNT: 'taxAmount',
            TITLE: 'title',
            ASSIGNEE: 'assignee',
            IN: 'in',
            COMMENTS: 'comments',
            CARD: 'card',
            POLICY_NAME: 'policyname',
            MCC: 'mcc',
            TAX_CODE: 'taxCode',
            CATEGORY_GL_CODE: 'categoryGLCode',
            TAG_GL_CODE: 'tagGLCode',
            WITHDRAWAL_ID: 'withdrawalID',
            SUBMITTER_USER_ID: 'submitterUserID',
            SUBMITTER_PAYROLL_ID: 'submitterPayrollID',
            ORDER_DEAL_NUMBERS: 'orderDealNumbers',
            APPROVAL_CHANGE: 'approvalChange',
            AMOUNT_DEBITED: 'amountDebited',
            AMOUNT_REIMBURSED: 'amountReimbursed',
            AVATAR: 'avatar',
            STATUS: 'status',
            PAID_STATUS: 'paidstatus',
            EXPENSES: 'expenses',
            FEED: 'feed',
            WITHDRAWN: 'withdrawn',
            BANK_ACCOUNT: 'bankAccount',
            REPORT_ID: 'reportID',
            BASE_62_REPORT_ID: 'base62ReportID',
            TRANSACTION_ID: 'transactionID',
            EXPORTED_TO: 'exportedto',
            EXCHANGE_RATE: 'exchangeRate',
            REIMBURSABLE_TOTAL: 'reimbursableTotal',
            NON_REIMBURSABLE_TOTAL: 'nonReimbursableTotal',
            GROUP_FROM: 'groupFrom',
            GROUP_EXPENSES: 'groupExpenses',
            GROUP_TOTAL: 'groupTotal',
            GROUP_CARD: 'groupCard',
            GROUP_FEED: 'groupFeed',
            GROUP_BANK_ACCOUNT: 'groupBankAccount',
            GROUP_WITHDRAWN: 'groupWithdrawn',
            GROUP_WITHDRAWAL_ID: 'groupWithdrawalID',
            GROUP_CATEGORY: 'groupCategory',
            GROUP_MERCHANT: 'groupMerchant',
            GROUP_TAG: 'groupTag',
            GROUP_DAY: 'groupday',
            GROUP_MONTH: 'groupmonth',
            GROUP_WEEK: 'groupweek',
            GROUP_YEAR: 'groupyear',
            GROUP_QUARTER: 'groupquarter',
            GROUP_WITHDRAWAL_STATUS: 'groupWithdrawalStatus',
            GROUP_AMOUNT_DEBITED: 'groupAmountDebited',
            GROUP_AMOUNT_REIMBURSED: 'groupAmountReimbursed',
            GROUP_APPROVER: 'groupApprover',
            GROUP_VIOLATION: 'groupViolation',
            START_DATE: 'startDate',
            END_DATE: 'endDate',
            TRIP_NAME: 'tripName',
            TRAVELER: 'traveler',
            APPROVER: 'approver',
        },
        EXPORT_CURRENCY_COLUMNS: {
            CURRENCY: 'currency',
            PURCHASE_CURRENCY: 'originalCurrency',
            CONVERTED_CURRENCY: 'convertedCurrency',
            TAX_CURRENCY: 'taxCurrency',
            TOTAL_PER_ATTENDEE_CURRENCY: 'totalPerAttendeeCurrency',
            REPORT_CURRENCY: 'reportCurrency',
            REIMBURSABLE_CURRENCY: 'reimbursableCurrency',
            NON_REIMBURSABLE_CURRENCY: 'nonReimbursableCurrency',
            DEBITED_CURRENCY: 'debitedCurrency',
            REIMBURSED_CURRENCY: 'reimbursedCurrency',
            GROUP_CURRENCY: 'groupCurrency',
            GROUP_DEBITED_CURRENCY: 'groupDebitedCurrency',
            GROUP_REIMBURSED_CURRENCY: 'groupReimbursedCurrency',
        },
        SYNTAX_OPERATORS: {
            AND: 'and',
            OR: 'or',
            EQUAL_TO: 'eq',
            CONTAINS: 'contains',
            NOT_CONTAINS: 'notContains',
            NOT_EQUAL_TO: 'neq',
            RANGE: 'range',
            GREATER_THAN: 'gt',
            GREATER_THAN_OR_EQUAL_TO: 'gte',
            LOWER_THAN: 'lt',
            LOWER_THAN_OR_EQUAL_TO: 'lte',
        },
        SYNTAX_ROOT_KEYS: {
            TYPE: 'type',
            SORT_BY: 'sortBy',
            SORT_ORDER: 'sortOrder',
            VIEW: 'view',
            GROUP_BY: 'groupBy',
            COLUMNS: 'columns',
            LEFT_PINNED_COLUMNS: 'leftPinnedColumns',
            RIGHT_PINNED_COLUMNS: 'rightPinnedColumns',
            LIMIT: 'limit',
            COMPARE: 'compare',
            TAG_LEVEL: 'tagLevel',
            TAG_PARENT: 'tagParent',
            EXCLUDED_VIOLATIONS: 'excludedViolations',
        },
        VIEW: {
            TABLE: 'table',
            BAR: 'bar',
            LINE: 'line',
            PIE: 'pie',
        },
        /** Which of the counts every search returns the Spend footer displays. Applied client-side, so it never retriggers a search. */
        FOOTER_COUNT: {
            EXPENSES: 'expenses',
            REPORTS: 'reports',
        },
        /** Which aggregate the Spend footer displays as its total. Changing it retriggers the search, since the backend computes the aggregate. */
        FOOTER_TOTAL: {
            TOTAL: 'total',
            REIMBURSABLE: 'reimbursable',
            NON_REIMBURSABLE: 'non-reimbursable',
            BILLABLE: 'billable',
            NON_BILLABLE: 'non-billable',
        },
        // Comparison modes for Insights queries, defined by the API.
        COMPARE: {
            PREVIOUS_PERIOD: 'previousPeriod',
            AVERAGE: 'average',
        },
        /** What a chart plots for each group: the money it totals, or how many expenses it holds */
        CHART_METRIC: {
            AMOUNT: 'amount',
            COUNT: 'count',
            DURATION: 'duration',
        },
        CHART_COUNT_DIMENSION: {
            EXPENSE: 'expense',
            REPORT: 'report',
        },
        SYNTAX_FILTER_KEYS: {
            TYPE: 'type',
            STATUS: 'status',
            DATE: 'date',
            AMOUNT: 'amount',
            EXPENSE_TYPE: 'expenseType',
            RECEIPT_TYPE: 'receiptType',
            TRAVEL_TYPE: 'travelType',
            TRAVEL_PLATFORM: 'travelPlatform',
            VIOLATION: 'violationName',
            TRANSACTION_STATUS: 'transactionStatus',
            CURRENCY: 'currency',
            GROUP_CURRENCY: 'groupCurrency',
            MERCHANT: 'merchant',
            DESCRIPTION: 'description',
            FROM: 'from',
            TO: 'to',
            PAYER: 'payer',
            PAID_BY: 'paidBy',
            EXPORTER: 'exporter',
            CATEGORY: 'category',
            TAG: 'tag',
            VENDOR: 'vendor',
            MCC: 'mcc',
            TAX_RATE: 'taxRate',
            CARD_ID: 'cardID',
            FEED: 'feed',
            BANK_ACCOUNT: 'bankAccount',
            REPORT_ID: 'reportID',
            TRANSACTION_ID: 'transactionID',
            KEYWORD: 'keyword',
            IN: 'in',
            SUBMITTED: 'submitted',
            APPROVED: 'approved',
            ANY_APPROVAL: 'anyApproval',
            ANY_SUBMISSION: 'anySubmission',
            PAID: 'paid',
            WORKFLOW_STAGE: 'workflowStage',
            EXPORTED: 'exported',
            EXPORT_FAILED: 'exportFailed',
            POSTED: 'posted',
            WITHDRAWAL_TYPE: 'withdrawalType',
            WITHDRAWAL_STATUS: 'withdrawalStatus',
            PAID_STATUS: 'paidStatus',
            APPROVAL_CHANGE: 'approvalChange',
            WITHDRAWN: 'withdrawn',
            TOTAL: 'total',
            AMOUNT_DEBITED: 'amountDebited',
            AMOUNT_REIMBURSED: 'amountReimbursed',
            TITLE: 'title',
            ASSIGNEE: 'assignee',
            REIMBURSABLE: 'reimbursable',
            BILLABLE: 'billable',
            DECLINED: 'declined',
            DECLINED_UNRESOLVED: 'declinedUnresolved',
            HELD: 'held',
            POLICY_ID: 'policyID',
            ACTION: 'action',
            HAS: 'has',
            CONVERTED_AMOUNT: 'convertedAmount',
            PURCHASE_AMOUNT: 'purchaseAmount',
            PURCHASE_CURRENCY: 'purchaseCurrency',
            WITHDRAWAL_ID: 'withdrawalID',
            ATTENDEE: 'attendee',
            IS: 'is',
            REPORT_FIELD: 'reportField',
            EXPORTED_TO: 'exportedTo',
            EXPORTED_TO_TEMPLATE: 'exportedToTemplate',
            SUBMITTER_USER_ID: 'submitterUserID',
            SUBMITTER_PAYROLL_ID: 'submitterPayrollID',
            ORDER_DEAL_NUMBERS: 'orderDealNumbers',
            APPROVER: 'approver',
            // The Spend footer's display selections. They travel as filters because that is where the backend reads
            // them from, but they never narrow the result set: only `footerTotal` changes the response, by swapping
            // which aggregate comes back as the search total.
            FOOTER_COUNT: 'footerCount',
            FOOTER_TOTAL: 'footerTotal',
            FOOTER_CURRENCY: 'footerCurrency',
        },
        REPORT_FIELD: {
            // All report fields start with this, so use this to check if a search key is a report field
            GLOBAL_PREFIX: 'reportField',
            DEFAULT_PREFIX: 'reportField-',
            NOT_PREFIX: 'reportFieldNot-',
            ON_PREFIX: 'reportFieldOn-',
            AFTER_PREFIX: 'reportFieldAfter-',
            BEFORE_PREFIX: 'reportFieldBefore-',
            RANGE_PREFIX: 'reportFieldRange-',
        },
        NONE_OPTION_KEY: '\x00__none__',
        TAG_EMPTY_VALUE: 'none',
        TAG_UNTAGGED_GROUP_VALUE: '(untagged)',
        CATEGORY_EMPTY_VALUE: 'none',
        CATEGORY_DEFAULT_VALUE: 'Uncategorized',
        VENDOR_EMPTY_VALUE: 'none',
        MERCHANT_EMPTY_VALUE: 'none',
        SEARCH_ROUTER_ITEM_TYPE: {
            CONTEXTUAL_SUGGESTION: 'contextualSuggestion',
            AUTOCOMPLETE_SUGGESTION: 'autocompleteSuggestion',
            SEARCH: 'searchItem',
            FIND_ITEM: 'findItem',
            ASK_CONCIERGE: 'askConcierge',
            NAVIGATE: 'navigate',
        },
        SEARCH_USER_FRIENDLY_KEYS: {
            TYPE: 'type',
            STATUS: 'status',
            SORT_BY: 'sort-by',
            SORT_ORDER: 'sort-order',
            POLICY_ID: 'workspace',
            GROUP_BY: 'group-by',
            VIEW: 'view',
            DATE: 'date',
            AMOUNT: 'amount',
            TOTAL: 'total',
            AMOUNT_DEBITED: 'amount-debited',
            AMOUNT_REIMBURSED: 'amount-reimbursed',
            EXPENSE_TYPE: 'expense-type',
            RECEIPT_TYPE: 'receipt-type',
            TRAVEL_TYPE: 'travel-type',
            TRAVEL_PLATFORM: 'travel-platform',
            VIOLATION: 'violation',
            TRANSACTION_STATUS: 'transaction-status',
            CURRENCY: 'currency',
            GROUP_CURRENCY: 'group-currency',
            MERCHANT: 'merchant',
            DESCRIPTION: 'description',
            FROM: 'from',
            TO: 'to',
            PAYER: 'payer',
            PAID_BY: 'paid-by',
            EXPORTER: 'exporter',
            CATEGORY: 'category',
            TAG: 'tag',
            VENDOR: 'vendor',
            TAX_RATE: 'tax-rate',
            CARD_ID: 'card',
            FEED: 'feed',
            BANK_ACCOUNT: 'bank-account',
            REPORT_ID: 'report-id',
            TRANSACTION_ID: 'transaction-id',
            KEYWORD: 'keyword',
            IN: 'in',
            SUBMITTED: 'submitted',
            APPROVED: 'approved',
            ANY_APPROVAL: 'any-approval',
            ANY_SUBMISSION: 'any-submission',
            PAID: 'paid',
            EXPORTED: 'exported',
            EXPORT_FAILED: 'export-failed',
            POSTED: 'posted',
            WITHDRAWAL_TYPE: 'withdrawal-type',
            WITHDRAWAL_STATUS: 'withdrawal-status',
            PAID_STATUS: 'paid-status',
            APPROVAL_CHANGE: 'approval-change',
            WITHDRAWN: 'withdrawn',
            TITLE: 'title',
            ASSIGNEE: 'assignee',
            REIMBURSABLE: 'reimbursable',
            BILLABLE: 'billable',
            DECLINED: 'declined',
            HELD: 'held',
            ACTION: 'action',
            HAS: 'has',
            CONVERTED_AMOUNT: 'converted-amount',
            PURCHASE_AMOUNT: 'purchase-amount',
            PURCHASE_CURRENCY: 'purchase-currency',
            WITHDRAWAL_ID: 'withdrawal-id',
            ATTENDEE: 'attendee',
            IS: 'is',
            REPORT_FIELD: 'report-field',
            EXPORTED_TO: 'exported-to',
            EXPORTED_TO_TEMPLATE: 'exported-to-template',
            SUBMITTER_USER_ID: 'submitter-user-id',
            SUBMITTER_PAYROLL_ID: 'submitter-payroll-id',
            ORDER_DEAL_NUMBERS: 'order-deal-numbers',
            APPROVER: 'approver',
            COLUMNS: 'columns',
            LEFT_PINNED_COLUMNS: 'left-pinned-columns',
            RIGHT_PINNED_COLUMNS: 'right-pinned-columns',
            LIMIT: 'limit',
            FOOTER_COUNT: 'footer-count',
            FOOTER_TOTAL: 'footer-total',
            FOOTER_CURRENCY: 'footer-currency',
            COMPARE: 'compare',
        },
        get SEARCH_USER_FRIENDLY_VALUES_MAP() {
            return {
                [this.TRANSACTION_TYPE.PER_DIEM]: 'per-diem',
                [this.STATUS.EXPENSE.DRAFTS]: 'draft',
                [this.TABLE_COLUMNS.RECEIPT]: 'receipt',
                [this.TABLE_COLUMNS.DATE]: 'date',
                [this.TABLE_COLUMNS.SUBMITTED]: 'submitted',
                [this.TABLE_COLUMNS.APPROVED]: 'approved',
                [this.TABLE_COLUMNS.POSTED]: 'posted',
                [this.TABLE_COLUMNS.EXPORTED]: 'exported',
                [this.TABLE_COLUMNS.EXPORT_FAILED]: 'export-failed',
                [this.TABLE_COLUMNS.MERCHANT]: 'merchant',
                [this.TABLE_COLUMNS.VENDOR]: 'vendor',
                [this.TABLE_COLUMNS.DESCRIPTION]: 'description',
                [this.TABLE_COLUMNS.FROM]: 'from',
                [this.TABLE_COLUMNS.TO]: 'to',
                [this.TABLE_COLUMNS.CATEGORY]: 'category',
                [this.TABLE_COLUMNS.TAG]: 'tag',
                [this.TABLE_COLUMNS.VIOLATIONS]: 'violations',
                [this.TABLE_COLUMNS.ORIGINAL_AMOUNT]: 'purchase-amount',
                [this.TABLE_COLUMNS.CONVERTED_AMOUNT]: 'converted-amount',
                [this.TABLE_COLUMNS.REIMBURSABLE]: 'reimbursable',
                [this.TABLE_COLUMNS.BILLABLE]: 'billable',
                [this.TABLE_COLUMNS.HELD]: 'held',
                [this.TABLE_COLUMNS.DECLINED]: 'declined',
                [this.TABLE_COLUMNS.TAX_RATE]: 'tax-rate',
                [this.TABLE_COLUMNS.TOTAL_AMOUNT]: 'amount',
                [this.TABLE_COLUMNS.TOTAL]: 'total',
                [this.TABLE_COLUMNS.TYPE]: 'type',
                [this.TABLE_COLUMNS.ACTION]: 'action',
                [this.TABLE_COLUMNS.TAX_AMOUNT]: 'tax',
                [this.TABLE_COLUMNS.TITLE]: 'title',
                [this.TABLE_COLUMNS.ASSIGNEE]: 'assignee',
                [this.TABLE_COLUMNS.IN]: 'in',
                [this.TABLE_COLUMNS.COMMENTS]: 'comments',
                [this.TABLE_COLUMNS.CARD]: 'card',
                [this.TABLE_COLUMNS.POLICY_NAME]: 'policy-name',
                [this.TABLE_COLUMNS.MCC]: 'mcc',
                [this.TABLE_COLUMNS.TAX_CODE]: 'tax-code',
                [this.TABLE_COLUMNS.CATEGORY_GL_CODE]: 'category-gl-code',
                [this.TABLE_COLUMNS.TAG_GL_CODE]: 'tag-gl-code',
                [this.TABLE_COLUMNS.WITHDRAWAL_ID]: 'withdrawal-id',
                [this.TABLE_COLUMNS.AVATAR]: 'avatar',
                [this.TABLE_COLUMNS.STATUS]: 'status',
                [this.TABLE_COLUMNS.EXPENSES]: 'expenses',
                [this.TABLE_COLUMNS.FEED]: 'feed',
                [this.TABLE_COLUMNS.WITHDRAWN]: 'withdrawn',
                [this.TABLE_COLUMNS.BANK_ACCOUNT]: 'bank-account',
                [this.TABLE_COLUMNS.REPORT_ID]: 'long-report-id',
                [this.TABLE_COLUMNS.BASE_62_REPORT_ID]: 'report-id',
                [this.TABLE_COLUMNS.TRANSACTION_ID]: 'transaction-id',
                [this.TABLE_COLUMNS.EXPORTED_TO]: 'exported-to',
                [this.TABLE_COLUMNS.EXCHANGE_RATE]: 'exchange-rate',
                [this.TABLE_COLUMNS.REIMBURSABLE_TOTAL]: 'reimbursable-total',
                [this.TABLE_COLUMNS.NON_REIMBURSABLE_TOTAL]: 'non-reimbursable-total',
                [this.TABLE_COLUMNS.GROUP_FROM]: 'group-from',
                [this.TABLE_COLUMNS.GROUP_EXPENSES]: 'group-expenses',
                [this.TABLE_COLUMNS.GROUP_TOTAL]: 'group-total',
                [this.TABLE_COLUMNS.GROUP_CARD]: 'group-card',
                [this.TABLE_COLUMNS.GROUP_FEED]: 'group-feed',
                [this.TABLE_COLUMNS.GROUP_BANK_ACCOUNT]: 'group-bank-account',
                [this.TABLE_COLUMNS.GROUP_WITHDRAWN]: 'group-withdrawn',
                [this.TABLE_COLUMNS.GROUP_WITHDRAWAL_ID]: 'group-withdrawal-id',
                [this.TABLE_COLUMNS.GROUP_CATEGORY]: 'group-category',
                [this.TABLE_COLUMNS.GROUP_MERCHANT]: 'group-merchant',
                [this.TABLE_COLUMNS.GROUP_TAG]: 'group-tag',
                [this.TABLE_COLUMNS.GROUP_DAY]: 'group-day',
                [this.TABLE_COLUMNS.GROUP_MONTH]: 'group-month',
                [this.TABLE_COLUMNS.GROUP_WEEK]: 'group-week',
                [this.TABLE_COLUMNS.GROUP_YEAR]: 'group-year',
                [this.TABLE_COLUMNS.GROUP_QUARTER]: 'group-quarter',
                [this.TABLE_COLUMNS.GROUP_WITHDRAWAL_STATUS]: 'group-withdrawal-status',
                [this.TABLE_COLUMNS.GROUP_AMOUNT_DEBITED]: 'group-amount-debited',
                [this.TABLE_COLUMNS.GROUP_AMOUNT_REIMBURSED]: 'group-amount-reimbursed',
                [this.TABLE_COLUMNS.GROUP_APPROVER]: 'group-approver',
                [this.TABLE_COLUMNS.GROUP_VIOLATION]: 'group-violation',
                [this.TABLE_COLUMNS.AMOUNT_DEBITED]: 'amount-debited',
                [this.TABLE_COLUMNS.AMOUNT_REIMBURSED]: 'amount-reimbursed',
            };
        },
        /** For each key, the backend values whose user-friendly spelling (from `SEARCH_USER_FRIENDLY_VALUES_MAP`) the parser reads back, so a merchant named `drafts` is not rewritten to `draft`. */
        get SEARCH_USER_FRIENDLY_VALUES_BY_KEY(): Readonly<Record<string, readonly string[]>> {
            const columns = Object.values(this.TABLE_COLUMNS);
            return {
                [this.SYNTAX_FILTER_KEYS.EXPENSE_TYPE]: [this.TRANSACTION_TYPE.PER_DIEM],
                [this.SYNTAX_FILTER_KEYS.STATUS]: [this.STATUS.EXPENSE.DRAFTS],
                [this.SYNTAX_ROOT_KEYS.COLUMNS]: columns,
                [this.SYNTAX_ROOT_KEYS.LEFT_PINNED_COLUMNS]: columns,
                [this.SYNTAX_ROOT_KEYS.RIGHT_PINNED_COLUMNS]: columns,
            };
        },
        NOT_PREFIX: '-',
        NOT_MODIFIER: 'Not',
        DATE_MODIFIERS: {
            ON: 'On',
            AFTER: 'After',
            BEFORE: 'Before',
            RANGE: 'Range',
        },
        get CUSTOM_DATE_MODIFIERS() {
            return [this.DATE_MODIFIERS.ON, this.DATE_MODIFIERS.BEFORE, this.DATE_MODIFIERS.AFTER] as const;
        },
        AMOUNT_MODIFIERS: {
            LESS_THAN: 'LessThan',
            LESS_THAN_OR_EQUAL_TO: 'LessThanOrEqualTo',
            GREATER_THAN: 'GreaterThan',
            GREATER_THAN_OR_EQUAL_TO: 'GreaterThanOrEqualTo',
            EQUAL_TO: 'EqualTo',
        },
        DATE_PRESETS: {
            NEVER: 'never',
            LAST_MONTH: 'last-month',
            THIS_MONTH: 'this-month',
            YEAR_TO_DATE: 'year-to-date',
            LAST_12_MONTHS: 'last-12-months',
            LAST_STATEMENT: 'last-statement',
            THIS_WEEK: 'this-week',
            LAST_WEEK: 'last-week',
            THIS_QUARTER: 'this-quarter',
            LAST_QUARTER: 'last-quarter',
            THIS_YEAR: 'this-year',
            LAST_YEAR: 'last-year',
            LAST_30_DAYS: 'last-30-days',
            LAST_90_DAYS: 'last-90-days',
            LAST_6_MONTHS: 'last-6-months',
        },
        SNAPSHOT_ONYX_KEYS: CONST_RUNTIME.SEARCH_SNAPSHOT_ONYX_KEYS,
        SEARCH_KEYS: {
            EXPENSES: 'expenses',
            MY_EXPENSES: 'myExpenses',
            REPORTS: 'reports',
            BILLS: 'bills',
            BILLS_APPROVE: 'billsApprove',
            BILLS_PAY: 'billsPay',
            MY_REPORTS: 'myReports',
            SUBMIT: 'submit',
            APPROVE: 'approve',
            PAY: 'pay',
            REJECTED: 'rejected',
            HELD: 'held',
            EXPORT: 'export',
            STATEMENTS: 'statements',
            UNAPPROVED_CASH: 'unapprovedCash',
            UNAPPROVED_CARD: 'unapprovedCard',
            RECONCILIATION: 'reconciliation',
            MISSING_RECEIPT: 'missingReceipt',
            MISSING_CODING: 'missingCoding',
            OUT_OF_POLICY: 'outOfPolicy',
            TOP_SPENDERS: 'topSpenders',
            TOP_CATEGORIES: 'topCategories',
            TOP_TAGS: 'topTags',
            TOP_MERCHANTS: 'topMerchants',
            SPEND_OVER_TIME: 'spendOverTime',
            VIOLATIONS_BY_SUBMITTER: 'violationsBySubmitter',
            TRIPS: 'trips',
            INVOICES: 'invoices',
        },
        SAVED_SEARCH_PREFIX: 'savedSearch_',
        GROUP_PREFIX: 'group_',
        ANIMATION: {
            FADE_DURATION: 150,

            // How long the results area may keep showing the previous query's results while a new query loads. Past
            // this, a slow query gives up the stale results and swaps to the skeleton so the wait is visible.
            MAX_STALE_HOLD_DURATION: 500,
        },
        TODO_BADGE_MAX_COUNT: 50,
        TOP_SEARCH_LIMIT: 5,
    },
    SEARCH_SELECTOR: {
        SELECTION_MODE_SINGLE: 'single',
        SELECTION_MODE_MULTI: 'multi',
        SEARCH_CONTEXT_GENERAL: 'general',
        SEARCH_CONTEXT_SEARCH: 'search',
        SEARCH_CONTEXT_SHARE_DESTINATION: 'shareDestination',
        SEARCH_CONTEXT_ATTENDEES: 'attendees',
    },
    EXPENSE: {
        TYPE: {
            CASH_CARD_NAME: 'Cash Expense',
        },
    },

    REFERRER: {
        NOTIFICATION: 'notification',
    },

    SUBSCRIPTION_SIZE_LIMIT: 20000,

    PAGINATION_START_ID: '-1',
    PAGINATION_END_ID: '-2',

    PAYMENT_CARD_CURRENCY: {
        USD: 'USD',
        AUD: 'AUD',
        GBP: 'GBP',
        NZD: 'NZD',
        EUR: 'EUR',
    },
    SCA_AUTHENTICATION_COMPLETE: '3DS-authentication-complete',

    SUBSCRIPTION_PRICE_FACTOR: 2,
    FEEDBACK_SURVEY_OPTIONS: {
        TOO_LIMITED: {
            ID: 'tooLimited',
            TRANSLATION_KEY: 'feedbackSurvey.tooLimited',
        },
        TOO_EXPENSIVE: {
            ID: 'tooExpensive',
            TRANSLATION_KEY: 'feedbackSurvey.tooExpensive',
        },
        INADEQUATE_SUPPORT: {
            ID: 'inadequateSupport',
            TRANSLATION_KEY: 'feedbackSurvey.inadequateSupport',
        },
        BUSINESS_CLOSING: {
            ID: 'businessClosing',
            TRANSLATION_KEY: 'feedbackSurvey.businessClosing',
        },
    },

    MAX_LENGTH_256: 256,
    WORKSPACE_CARDS_LIST_LABEL_TYPE: {
        CURRENT_BALANCE: 'currentBalance',
        REMAINING_LIMIT: 'remainingLimit',
        CASH_BACK: 'earnedCashback',
    },

    EXCLUDE_FROM_LAST_VISITED_PATH: CONST_RUNTIME.EXCLUDE_FROM_LAST_VISITED_PATH,

    CANCELLATION_TYPE: {
        MANUAL: 'manual',
        AUTOMATIC: 'automatic',
        NONE: 'none',
    },
    REPORT_FIELDS_FEATURE: {
        qbo: {
            classes: 'report-fields-qbo-classes',
            customers: 'report-fields-qbo-customers',
            locations: 'report-fields-qbo-locations',
        },
        xero: {
            mapping: 'report-fields-mapping',
        },
    },
    DEFAULT_REPORT_LOADING_STATE: {isLoadingInitialReportActions: true},
    UPGRADE_PATHS: {
        CATEGORIES: 'categories',
        REPORTS: 'reports',
        DISTANCE_RATES: 'distance-rates',
    },
    get UPGRADE_FEATURE_INTRO_MAPPING() {
        return {
            reportFields: {
                id: 'reportFields' as const,
                alias: 'report-fields',
                name: 'Report Fields',
                title: 'workspace.upgrade.reportFields.title' as const,
                description: 'workspace.upgrade.reportFields.description' as const,
                icon: 'Pencil',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            invoiceFields: {
                id: 'invoiceFields' as const,
                alias: 'invoice-fields',
                name: 'Invoice Fields',
                title: 'workspace.upgrade.invoiceFields.title' as const,
                description: 'workspace.upgrade.invoiceFields.description' as const,
                icon: 'Pencil',
            },
            policyPreventMemberChangingTitle: {
                id: 'policyPreventMemberChangingTitle' as const,
                alias: 'policy-prevent-member-changing-title',
                name: undefined,
                icon: undefined,
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            preventSelfApproval: {
                id: 'preventSelfApproval' as const,
                alias: 'prevent-self-approval',
                name: 'Advanced Approvals' as const,
                title: `workspace.upgrade.approvals.title` as const,
                description: `workspace.upgrade.approvals.description` as const,
                icon: 'AdvancedApprovalsSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            autoApproveCompliantReports: {
                id: 'autoApproveCompliantReports' as const,
                alias: 'auto-approve-compliant-reports',
                name: 'Advanced Approvals' as const,
                title: `workspace.upgrade.approvals.title` as const,
                description: `workspace.upgrade.approvals.description` as const,
                icon: 'AdvancedApprovalsSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            autoPayApprovedReports: {
                id: 'autoPayApprovedReports' as const,
                alias: 'auto-pay-approved-reports',
                name: 'Advanced Approvals' as const,
                title: `workspace.upgrade.approvals.title` as const,
                description: `workspace.upgrade.approvals.description` as const,
                icon: 'AdvancedApprovalsSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            categories: {
                id: 'categories' as const,
                alias: 'categories',
                name: 'Categories',
                title: 'workspace.upgrade.categories.title' as const,
                description: 'workspace.upgrade.categories.description' as const,
                icon: 'FolderOpen',
            },
            multiLevelTags: {
                id: 'multiLevelTags' as const,
                alias: 'multiLevelTags',
                name: 'Multi-level tags',
                title: 'workspace.upgrade.multiLevelTags.title' as const,
                description: 'workspace.upgrade.multiLevelTags.description' as const,
                icon: 'Tag',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },

            [this.POLICY.CONNECTIONS.NAME.NETSUITE]: {
                id: this.POLICY.CONNECTIONS.NAME.NETSUITE,
                alias: 'netsuite',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.netsuite,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.NETSUITE}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.NETSUITE}.description` as const,
                icon: 'NetSuiteSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: {
                id: this.POLICY.CONNECTIONS.NAME.SAGE_INTACCT,
                alias: 'sage-intacct',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.intacct,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.SAGE_INTACCT}.description` as const,
                icon: 'IntacctSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.QBD]: {
                id: this.POLICY.CONNECTIONS.NAME.QBD,
                alias: 'qbd',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.quickbooksDesktop,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.QBD}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.QBD}.description` as const,
                icon: 'QBDSquare',
            },
            [this.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE]: {
                id: this.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE,
                alias: 'intuit-enterprise-suite',
                name: 'Intuit Enterprise Suite',
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.ACCOUNTING_INTEGRATION_ALIASES.INTUIT_ENTERPRISE_SUITE}.description` as const,
                icon: 'IntuitSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            [this.POLICY.CONNECTIONS.NAME.CERTINIA]: {
                id: this.POLICY.CONNECTIONS.NAME.CERTINIA,
                alias: 'certinia',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.financialforce,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.CERTINIA}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.CERTINIA}.description` as const,
                icon: 'CertiniaSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.RILLET]: {
                id: this.POLICY.CONNECTIONS.NAME.RILLET,
                alias: 'rillet',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.rillet,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.RILLET}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.RILLET}.description` as const,
                icon: 'RilletSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.DUALENTRY]: {
                id: this.POLICY.CONNECTIONS.NAME.DUALENTRY,
                alias: 'dualentry',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.dualEntry,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.DUALENTRY}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.DUALENTRY}.description` as const,
                icon: 'DualEntrySquare',
            },
            [this.POLICY.CONNECTIONS.NAME.CAMPFIRE]: {
                id: this.POLICY.CONNECTIONS.NAME.CAMPFIRE,
                alias: 'campfire',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.campfire,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.CAMPFIRE}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.CAMPFIRE}.description` as const,
                icon: 'CampfireSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.DIGITS]: {
                id: this.POLICY.CONNECTIONS.NAME.DIGITS,
                alias: 'digits',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.digits,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.DIGITS}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.DIGITS}.description` as const,
                icon: 'DigitsSquare',
            },
            [this.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: {
                id: this.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL,
                alias: 'businessCentral',
                name: this.POLICY.CONNECTIONS.NAME_USER_FRIENDLY.businessCentral,
                title: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}.title` as const,
                description: `workspace.upgrade.${this.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL}.description` as const,
                icon: 'BusinessCentralSquare',
            },
            approvals: {
                id: 'approvals' as const,
                alias: 'approvals' as const,
                name: 'Advanced Approvals' as const,
                title: `workspace.upgrade.approvals.title` as const,
                description: `workspace.upgrade.approvals.description` as const,
                icon: 'AdvancedApprovalsSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            multiApprovalLevels: {
                id: 'multiApprovalLevels' as const,
                alias: 'multi-approval-levels' as const,
                name: 'Multiple approval levels' as const,
                title: `workspace.upgrade.multiApprovalLevels.title` as const,
                description: `workspace.upgrade.multiApprovalLevels.description` as const,
                icon: 'AdvancedApprovalsSquare',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            glCodes: {
                id: 'glCodes' as const,
                alias: 'gl-codes',
                name: 'GL codes',
                title: 'workspace.upgrade.glCodes.title' as const,
                description: 'workspace.upgrade.glCodes.description' as const,
                icon: 'Tag',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            glAndPayrollCodes: {
                id: 'glAndPayrollCodes' as const,
                alias: 'gl-and-payroll-codes',
                name: 'GL & Payroll codes',
                title: 'workspace.upgrade.glAndPayrollCodes.title' as const,
                description: 'workspace.upgrade.glAndPayrollCodes.description' as const,
                icon: 'FolderOpen',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            taxCodes: {
                id: 'taxCodes' as const,
                alias: 'tax-codes',
                name: 'Tax codes',
                title: 'workspace.upgrade.taxCodes.title' as const,
                description: 'workspace.upgrade.taxCodes.description' as const,
                icon: 'Coins',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            companyCards: {
                id: 'companyCards' as const,
                alias: 'company-cards',
                name: 'Company Cards',
                title: 'workspace.upgrade.companyCards.title' as const,
                description: 'workspace.upgrade.companyCards.description' as const,
                icon: 'CompanyCard',
            },
            rules: {
                id: 'rules' as const,
                alias: 'rules',
                name: 'Rules',
                title: 'workspace.upgrade.rules.title' as const,
                description: 'workspace.upgrade.rules.description' as const,
                icon: 'Rules',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            publicReceiptVisibility: {
                id: 'publicReceiptVisibility' as const,
                alias: 'public-receipt-visibility',
                name: 'Public receipt visibility',
                title: 'workspace.upgrade.publicReceiptVisibility.title' as const,
                description: 'workspace.upgrade.publicReceiptVisibility.description' as const,
                icon: 'ReportReceipt',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            governmentDistanceRates: {
                id: 'governmentDistanceRates' as const,
                alias: 'auto-update-government-rates',
                name: 'Auto-update government rates',
                title: 'workspace.upgrade.governmentDistanceRates.title' as const,
                description: 'workspace.upgrade.governmentDistanceRates.description' as const,
                icon: 'CarIce',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            perDiem: {
                id: 'perDiem' as const,
                alias: 'per-diem',
                name: 'Per diem',
                title: 'workspace.upgrade.perDiem.title' as const,
                description: 'workspace.upgrade.perDiem.description' as const,
                icon: 'PerDiem',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            hr: {
                id: 'hr' as const,
                alias: 'hr',
                name: 'HR',
                title: 'workspace.upgrade.hr.title' as const,
                description: 'workspace.upgrade.hr.description' as const,
                icon: 'Members',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            recruiting: {
                id: 'recruiting' as const,
                alias: 'recruiting',
                name: 'Recruiting',
                title: 'workspace.upgrade.recruiting.title' as const,
                description: 'workspace.upgrade.recruiting.description' as const,
                icon: 'NewUser',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            travel: {
                id: 'travel' as const,
                alias: 'travel',
                name: 'Travel',
                title: 'workspace.upgrade.travel.title' as const,
                description: 'workspace.upgrade.travel.description' as const,
                icon: 'Luggage',
            },
            distanceRates: {
                id: 'distanceRates' as const,
                alias: 'distance-rates',
                name: 'Distance Rates',
                title: 'workspace.upgrade.distanceRates.title' as const,
                description: 'workspace.upgrade.distanceRates.description' as const,
                icon: 'CarIce',
            },
            controlPolicyRoles: {
                id: 'controlPolicyRoles' as const,
                alias: 'control-policy-roles',
                name: 'Control policy roles',
                title: 'workspace.upgrade.controlPolicyRoles.title' as const,
                description: 'workspace.upgrade.controlPolicyRoles.description' as const,
                icon: 'BlueShield',
                requiredPlan: this.POLICY.TYPE.CORPORATE,
            },
            reports: {
                id: 'reports' as const,
                alias: 'reports',
                name: 'Reports',
                title: 'workspace.upgrade.reports.title' as const,
                description: 'workspace.upgrade.reports.description' as const,
                icon: 'ReportReceipt',
            },
            roles: {
                id: 'roles' as const,
                alias: 'roles',
                name: 'Roles',
                title: 'workspace.upgrade.roles.title' as const,
                description: 'workspace.upgrade.roles.description' as const,
                icon: 'BlueShield',
            },
            payments: {
                id: 'payments' as const,
                alias: 'payments',
                name: 'Payments',
                title: 'workspace.upgrade.payments.title' as const,
                description: 'workspace.upgrade.payments.description' as const,
                icon: 'Workflows',
            },
            accounting: {
                id: 'accounting' as const,
                alias: 'accounting',
                name: 'Accounting',
                title: 'workspace.upgrade.accounting.title' as const,
                description: 'workspace.upgrade.accounting.description' as const,
                icon: 'Accounting',
            },
            expensifyCard: {
                id: 'expensifyCard' as const,
                alias: 'expensify-card',
                name: 'Expensify Card',
                title: 'workspace.upgrade.expensifyCard.title' as const,
                description: 'workspace.upgrade.expensifyCard.description' as const,
                icon: 'HandCard',
            },
            invoicing: {
                id: 'invoicing' as const,
                alias: 'invoicing',
                name: 'Invoicing',
                title: 'workspace.upgrade.invoicing.title' as const,
                description: 'workspace.upgrade.invoicing.description' as const,
                icon: 'InvoiceBlue',
            },
            companyCardSubmit: {
                id: 'companyCardSubmit' as const,
                alias: 'company-card-submit',
                name: 'Company cards',
                title: 'workspace.upgrade.companyCardSubmit.title' as const,
                description: 'workspace.upgrade.companyCardSubmit.description' as const,
                icon: 'CompanyCard',
            },
            travelSubmit: {
                id: 'travelSubmit' as const,
                alias: 'travel-submit',
                name: 'Travel',
                title: 'workspace.upgrade.travelSubmit.title' as const,
                description: 'workspace.upgrade.travelSubmit.description' as const,
                icon: 'Luggage',
            },
            approvalSubmit: {
                id: 'approvalSubmit' as const,
                alias: 'approval-submit',
                name: 'Approvals',
                title: 'workspace.upgrade.approvalSubmit.title' as const,
                description: 'workspace.upgrade.approvalSubmit.description' as const,
                icon: 'AdvancedApprovalsSquare',
            },
            approvalSubmitReport: {
                id: 'approvalSubmitReport' as const,
                alias: 'approval-submit-report',
                name: 'Approve reports',
                title: 'workspace.upgrade.approvalSubmitReport.title' as const,
                description: 'workspace.upgrade.approvalSubmitReport.description' as const,
                icon: 'Approval',
            },
        };
    },
    REPORT_FIELD_TYPES: {
        TEXT: 'text',
        DATE: 'date',
        LIST: 'dropdown',
        FORMULA: 'formula',
    },
    REPORT_FIELD_TARGETS: {
        EXPENSE: 'expense',
        INVOICE: 'invoice',
    },

    NAVIGATION_ACTIONS: {
        RESET: 'RESET',
    },

    APPROVAL_WORKFLOW: {
        ACTION: {
            CREATE: 'create',
            EDIT: 'edit',
        },
        TYPE: {
            CREATE: 'create',
            UPDATE: 'update',
            REMOVE: 'remove',
        },
        /** Which reports an approver after the first one gets */
        APPROVER_CONDITION: {
            ALWAYS: 'always',
            OVER_AMOUNT: 'overAmount',
        },
    },

    RULES: {
        SCOPE: {
            POLICY: 'policy',
            ACCOUNT: 'account',
        },
        FETCH_STATUS: {
            LOADING: 'loading',
            LOADED: 'loaded',
            FAILED: 'failed',
        },
        TRIGGERS: RULE_TRIGGERS,
        /**
         * The vendorID a rule saves for "None". An empty vendorID means the rule doesn't set a vendor, so clearing it needs
         * its own value. The server saves it as an empty vendor, which keeps vendor auto-matching off the expense.
         */
        VENDOR_ID_NONE: '__none__',
        /** Every action a rule can perform, across all rule kinds. */
        ACTIONS: {
            FORWARD_TO: 'ForwardTo',
            APPROVE_REPORT: 'ApproveReport',
            SET: 'Set',
        },
        APPROVAL_WORKFLOW: {
            /** A rule firing only on these is an approval workflow rather than an expense default. */
            TRIGGERS: [RULE_TRIGGERS.REPORT_SUBMIT, RULE_TRIGGERS.REPORT_APPROVE],
        },
        /**
         * The merchant categories a rule can match on.
         *
         * These are the rules engine's own vocabulary, which is not the same as the `mccGroup` groups the
         * merchant type defaults use. The two taxonomies overlap only on `airlines` and `groceries`.
         */
        MERCHANT_TYPE: {
            AIRLINES: 'airlines',
            ALCOHOL_AND_BARS: 'alcoholAndBars',
            AMAZON_AND_BOOKSTORES: 'amazonAndBookstores',
            AUTOMOTIVE: 'automotive',
            CAR_RENTALS: 'carRentals',
            DINING: 'dining',
            FUEL_AND_GAS: 'fuelAndGas',
            GOVERNMENT_AND_NON_PROFITS: 'governmentAndNonProfits',
            GROCERIES: 'groceries',
            GYMS_AND_FITNESS: 'gymsAndFitness',
            HEALTHCARE: 'healthcare',
            HOTELS: 'hotels',
            INTERNET_AND_PHONE: 'internetAndPhone',
            OFFICE_SUPPLIES: 'officeSupplies',
            PARKING_AND_TOLLS: 'parkingAndTolls',
            PROFESSIONAL_SERVICES: 'professionalServices',
            RETAIL: 'retail',
            SHIPPING_AND_DELIVERY: 'shippingAndDelivery',
            SOFTWARE: 'software',
            TRANSIT_AND_RIDESHARE: 'transitAndRideshare',
            TRAVEL_AGENCIES: 'travelAgencies',
        },
        EXPENSE_DEFAULT: {
            /** Expense fields a `Set` action can write to */
            FIELD: {
                AMOUNT: 'amount',
                BILLABLE: 'billable',
                CATEGORY: 'category',
                COMMENT: 'comment',
                MERCHANT: 'merchant',
                REIMBURSABLE: 'reimbursable',
                TAG: 'tag',
                TAX: 'tax',
                VENDOR_ID: 'vendorID',
            },
            /** Every expense default rule is created with the same priority, per the rules engine spec */
            PRIORITY: 10000,
        },
    },

    BOOT_SPLASH_STATE: {
        VISIBLE: 'visible',
        READY_TO_BE_HIDDEN: 'readyToBeHidden',
        HIDDEN: `hidden`,
    },

    CSV_IMPORT_COLUMNS: {
        EMAIL: 'email',
        NAME: 'name',
        GL_CODE: 'glCode',
        SUBMIT_TO: 'submitTo',
        APPROVE_TO: 'approveTo',
        CUSTOM_FIELD_1: 'customField1',
        CUSTOM_FIELD_2: 'customField2',
        ROLE: 'role',
        REPORT_THRESHOLD: 'reportThreshold',
        APPROVE_TO_ALTERNATE: 'approveToAlternate',
        SUBRATE: 'subRate',
        AMOUNT: 'amount',
        CURRENCY: 'currency',
        RATE_ID: 'rateID',
        ENABLED: 'enabled',
        IGNORE: 'ignore',
        DESTINATION: 'destination',
        CATEGORY: 'category',
        DATE: 'date',
        MERCHANT: 'merchant',
        TRANSACTION_FIELDS: ['date', 'merchant', 'amount', 'category', 'tag'] as const,
        CARD_NUMBER: 'cardNumber',
        CARD_NAME: 'cardName',
        POSTED_DATE: 'postedDate',
        TAG: 'tag',
        COMMENT: 'comment',
        ORIGINAL_TRANSACTION_DATE: 'originalTransactionDate',
        ORIGINAL_AMOUNT: 'originalAmount',
        ORIGINAL_CURRENCY: 'originalCurrency',
        EXTERNAL_ID: 'externalID',
        MAX_AMOUNT_NO_RECEIPT: 'maxAmountNoReceipt',
        MAX_AMOUNT_NO_ITEMIZED_RECEIPT: 'maxAmountNoItemizedReceipt',
        PAYROLL_CODE: 'payrollCode',
        ARE_COMMENTS_REQUIRED: 'areCommentsRequired',
        COMMENT_HINT: 'commentHint',
        EXPENSE_LIMIT_TYPE: 'expenseLimitType',
        MAX_EXPENSE_AMOUNT: 'maxExpenseAmount',
        MERCHANT_IS: 'merchantIs',
        MERCHANT_CONTAINS: 'merchantContains',
        UPDATED_MERCHANT: 'updatedMerchant',
        REIMBURSABLE: 'reimbursable',
        BILLABLE: 'billable',
        VENDOR: 'vendor',

        // The members import has these columns for every approver of a member's workflow, so their roles end with the approver's position, like `approverLimit2`
        APPROVER: 'approver',
        APPROVER_APPROVAL_TYPE: 'approverApprovalType',
        APPROVER_LIMIT: 'approverLimit',
    },

    IMPORT_SPREADSHEET: {
        ICON_WIDTH: 180,
        ICON_HEIGHT: 160,

        CATEGORIES_ARTICLE_LINK: 'https://help.expensify.com/articles/expensify-classic/workspaces/Create-categories#import-custom-categories',
        MEMBERS_ARTICLE_LINK: 'https://help.expensify.com/articles/expensify-classic/workspaces/Invite-members-and-assign-roles#import-a-group-of-members',
        APPROVAL_WORKFLOWS_ARTICLE_LINK: 'https://help.expensify.com/articles/new-expensify/workspaces/Add-Approvals#how-to-import-approval-workflows-from-a-spreadsheet',
        TAGS_ARTICLE_LINK: 'https://help.expensify.com/articles/new-expensify/workspaces/Create-expense-tags',
        MULTI_LEVEL_TAGS_ARTICLE_LINK: 'https://help.expensify.com/articles/new-expensify/workspaces/Create-expense-tags#import-multi-level-tags-from-a-spreadsheet',
        IMPORT_TRANSACTIONS_ARTICLE_LINK:
            'https://help.expensify.com/articles/new-expensify/connect-credit-cards/connect-and-manage-personal-cards/Import-Personal-Card-Transactions-From-a-Spreadsheet',

        // How many approvers the members import reads for each member
        MAX_APPROVERS: 10,

        // Enough characters to fill the two preview lines on a large tablet, even with the narrowest letters
        COLUMN_PREVIEW_MAX_LENGTH: 1000,

        // What an approver's approval type column holds in the members import and export. Over limit approvers only get the
        // reports over their limit, and an empty approval type means Always.
        APPROVER_APPROVAL_TYPE: {
            ALWAYS: 'Always',
            OVER_LIMIT: 'Over limit',
        },
    },

    // The timeout duration (1 minute) (in milliseconds) before the window reloads due to an error.
    ERROR_WINDOW_RELOAD_TIMEOUT: 60000,

    INDICATOR_STATUS: {
        HAS_USER_WALLET_ERRORS: 'hasUserWalletErrors',
        HAS_PAYMENT_METHOD_ERROR: 'hasPaymentMethodError',
        HAS_POLICY_ERRORS: 'hasPolicyError',
        HAS_CUSTOM_UNITS_ERROR: 'hasCustomUnitsError',
        HAS_UK_FUEL_RATE_TAX_ERROR: 'hasUKFuelRateTaxError',
        HAS_EMPLOYEE_LIST_ERROR: 'hasEmployeeListError',
        HAS_REIMBURSEMENT_EXPORT_ERROR: 'hasReimbursementExportError',
        HAS_SYNC_ERRORS: 'hasSyncError',
        HAS_SUBSCRIPTION_ERRORS: 'hasSubscriptionError',
        HAS_REIMBURSEMENT_ACCOUNT_ERRORS: 'hasReimbursementAccountErrors',
        HAS_LOGIN_LIST_ERROR: 'hasLoginListError',
        HAS_WALLET_TERMS_ERRORS: 'hasWalletTermsErrors',
        HAS_LOGIN_LIST_INFO: 'hasLoginListInfo',
        HAS_HOME_ADDRESS_INFO: 'hasHomeAddressInfo',
        HAS_MISSING_DISPLAY_NAME_INFO: 'hasMissingDisplayNameInfo',
        HAS_SUBSCRIPTION_INFO: 'hasSubscriptionInfo',
        HAS_PHONE_NUMBER_ERROR: 'hasPhoneNumberError',
        HAS_PENDING_CARD_INFO: 'hasPendingCardInfo',
        HAS_UBER_CREDENTIALS_ERROR: 'hasUberCredentialsError',
        HAS_PARTIALLY_SETUP_BANK_ACCOUNT_INFO: 'hasPartiallySetupBankAccountInfo',
        HAS_WISE_MORE_INFO_NEEDED_INFO: 'hasWiseMoreInfoNeededInfo',
        HAS_EMPLOYEE_CARD_FEED_ERRORS: 'hasEmployeeCardFeedErrors',
        HAS_POLICY_ADMIN_CARD_FEED_ERRORS: 'hasPolicyAdminCardFeedErrors',
        HAS_DOMAIN_ERRORS: 'hasDomainErrors',
        HAS_PENDING_DOMAIN_ADMIN_REQUESTS: 'hasPendingDomainAdminRequests',
        HAS_PENDING_DOMAIN_ACCOUNT_MERGE_REQUESTS: 'hasPendingDomainAccountMergeRequests',
        HAS_LOCKED_BANK_ACCOUNT: 'hasLockedBankAccount',
        HAS_DEVICE_MANAGEMENT_ERROR: 'hasDeviceManagementError',
        HAS_MERGE_HR_SETUP_NEEDED: 'hasMergeHRSetupNeeded',
        HAS_HR_CONNECTION_ERROR: 'hasHRConnectionError',
        HAS_APPROVAL_WORKFLOW_NON_MEMBER_APPROVER: 'hasApprovalWorkflowNonMemberApprover',
        HAS_AGENT_ERRORS: 'hasAgentErrors',
        HAS_VALIDATION_FAILED_BANK_ACCOUNT: 'hasValidationFailedBankAccount',
        HAS_GMAIL_CONNECTION_ERRORS: 'hasGmailConnectionErrors',
    },

    DEBUG: {
        FORMS: {
            REPORT: 'report',
            REPORT_ACTION: 'reportAction',
            TRANSACTION: 'transaction',
            TRANSACTION_VIOLATION: 'transactionViolation',
        },
        DETAILS: 'details',
        JSON: 'json',
        REPORT_ACTIONS: 'actions',
        REPORT_ACTION_PREVIEW: 'preview',
        TRANSACTION_VIOLATIONS: 'violations',
    },

    REPORT_IN_LHN_REASONS: {
        HAS_DRAFT_COMMENT: 'hasDraftComment',
        HAS_GBR: 'hasGBR',
        PINNED_BY_USER: 'pinnedByUser',
        HAS_IOU_VIOLATIONS: 'hasIOUViolations',
        HAS_ADD_WORKSPACE_ROOM_ERRORS: 'hasAddWorkspaceRoomErrors',
        IS_UNREAD: 'isUnread',
        IS_ARCHIVED: 'isArchived',
        IS_SELF_DM: 'isSelfDM',
        IS_FOCUSED: 'isFocused',
        DEFAULT: 'default',
    },

    REQUIRES_ATTENTION_REASONS: {
        HAS_JOIN_REQUEST: 'hasJoinRequest',
        IS_UNREAD_WITH_MENTION: 'isUnreadWithMention',
        IS_WAITING_FOR_ASSIGNEE_TO_COMPLETE_ACTION: 'isWaitingForAssigneeToCompleteAction',
        HAS_CHILD_REPORT_AWAITING_ACTION: 'hasChildReportAwaitingAction',
        HAS_UNRESOLVED_CARD_FRAUD_ALERT: 'hasUnresolvedCardFraudAlert',
        HAS_DEW_APPROVE_FAILED: 'hasDEWApproveFailed',
    },

    CARD_FRAUD_ALERT_RESOLUTION: {
        RECOGNIZED: 'recognized',
        FRAUD: 'fraud',
    },

    RBR_REASONS: {
        HAS_ERRORS: 'hasErrors',
        HAS_VIOLATIONS: 'hasViolations',
        HAS_TRANSACTION_THREAD_VIOLATIONS: 'hasTransactionThreadViolations',
    },

    ANALYTICS: {
        EVENT: {
            SIGN_UP: {
                NAME: 'sign_up',
                META: 'CompleteRegistration',
            },
            // Fired for workspace creations that don't match the "sales-eligible" profile. Uses a custom Meta event
            // so the lower-value, higher-volume conversions don't dilute the standard "Lead" optimization below.
            WORKSPACE_CREATED: {
                NAME: 'workspace_created',
                META: 'workspace_created',
                IS_CUSTOM_PIXEL_EVENT: true,
            },
            // Fired for workspace creations that match the "sales-eligible" profile (see getWorkspaceCreatedAnalyticsEvent).
            // Uses the standard "Lead" event so Meta can optimize bids toward these higher-value leads.
            WORKSPACE_CREATED_SALES_ELIGIBLE: {
                NAME: 'workspace_created_sales_eligible',
                META: 'Lead',
            },
            PAID_ADOPTION: {
                NAME: 'paid_adoption',
                META: 'Purchase',
            },
        },
    },

    CORPAY_FIELDS: {
        STRICT_SWIFT_BIC_REGEX: '^[A-Za-z]{6}[A-Za-z0-9]{2}([A-Za-z0-9]{3})?$',
        EXCLUDED_COUNTRIES: ['IR', 'CU', 'SY', 'UA', 'KP', 'RU'] as string[],
        EXCLUDED_CURRENCIES: ['IRR', 'CUP', 'SYP', 'UAH', 'KPW', 'RUB'] as string[],
        ACCOUNT_TYPE_KEY: 'BeneficiaryAccountType',
        ACCOUNT_HOLDER_COUNTRY_KEY: 'accountHolderCountry',
        BANK_INFORMATION_FIELDS: ['bankName', 'bankAddressLine1', 'bankAddressLine2', 'bankCity', 'bankRegion', 'bankPostal', 'BeneficiaryBankBranchName'] as string[],
        ACCOUNT_HOLDER_FIELDS: [
            'accountHolderName',
            'accountHolderAddress1',
            'accountHolderAddress2',
            'accountHolderCity',
            'accountHolderRegion',
            'accountHolderCountry',
            'accountHolderPostal',
            'accountHolderPhoneNumber',
            'accountHolderEmail',
            'ContactName',
            'BeneficiaryCPF',
            'BeneficiaryRUT',
            'BeneficiaryCedulaID',
            'BeneficiaryTaxID',
        ] as string[],
        SPECIAL_LIST_REGION_KEYS: ['bankRegion', 'accountHolderRegion'] as string[],
        SPECIAL_LIST_ADDRESS_KEYS: ['bankAddressLine1', 'accountHolderAddress1'] as string[],
        PAGE_NAME: {
            COUNTRY: 'country',
            ACCOUNT_DETAILS: 'account-details',
            ACCOUNT_TYPE: 'account-type',
            BANK_INFORMATION: 'bank-information',
            ACCOUNT_HOLDER_DETAILS: 'account-holder-details',
            CONFIRM: 'confirm',
            SUCCESS: 'success',
        },
        INDEXES: {
            MAPPING: {
                COUNTRY_SELECTOR: 0,
                BANK_ACCOUNT_DETAILS: 1,
                ACCOUNT_TYPE: 2,
                BANK_INFORMATION: 3,
                ACCOUNT_HOLDER_INFORMATION: 4,
                CONFIRMATION: 5,
                SUCCESS: 6,
            },
        },
    },

    ABA_DEPOSIT_ACCOUNT: {
        SUB_PAGE_NAMES: {
            SUCCESS: 'success',
        },
    },

    COLLECT_DEPOSIT_ACCOUNT: {
        PAGE_NAME: {
            COUNTRY: 'country',
            BANK_ACCOUNT_DETAILS: 'bank-account-details',
            CONFIRM: 'confirm',
            SUCCESS: 'success',
        },
        INDEXES: {
            MAPPING: {
                COUNTRY_SELECTOR: 0,
                BANK_ACCOUNT_DETAILS: 1,
                CONFIRMATION: 2,
                SUCCESS: 3,
            },
        },
    },

    MIGRATED_USER_WELCOME_MODAL: 'migratedUserWelcomeModal',

    // Backend NVP name for the Submit migration modal. The Onyx key is prefixed with `nvp_`
    // (ONYXKEYS.NVP_SUBMIT_MIGRATION_MODAL_SHOWN), but the API expects the unprefixed name.
    SUBMIT_MIGRATION_MODAL_SHOWN_NVP_NAME: 'submitMigrationModalShown',

    BASE_LIST_ITEM_TEST_ID: 'base-list-item-',
    SELECTION_BUTTON_TEST_ID: 'selection-button-',
    PRODUCT_TRAINING_TOOLTIP_NAMES: {
        // TODO: CONCIERGE_LHN_GBR tooltip will be replaced by a tooltip in the #admins room
        // https://github.com/Expensify/App/issues/57045#issuecomment-2701455668
        CONCIERGE_LHN_GBR: 'conciergeLHNGBR',
        OUTSTANDING_FILTER: 'outstandingFilter',
        ACCOUNT_SWITCHER: 'accountSwitcher',
        SCAN_TEST_DRIVE_CONFIRMATION: 'scanTestDriveConfirmation',
        MULTI_SCAN_EDUCATIONAL_MODAL: 'multiScanEducationalModal',
        GPS_TOOLTIP: 'gpsTooltip',
        HAS_FILTER_NEGATION: 'hasFilterNegation',
        MILEAGE_RATE_AUTO_UPDATED: 'mileageRateAutoUpdated',
        MARK_ALL_AS_READ: 'markAllAsRead',
        CONNECTIONS_MOVED: 'connectionsMoved',
        REQUIRE_FIELDS_RULE_RECEIPT_COUPLING_TOOLTIP: 'requireFieldsRuleReceiptCouplingTooltip',
        REQUIRE_FIELDS_RULE_ITEMIZED_RECEIPT_COUPLING_TOOLTIP: 'requireFieldsRuleItemizedReceiptCouplingTooltip',
    },
    PRODUCT_TRAINING_TOOLTIP_REAPPEAR_WINDOW: {
        SEVEN_DAYS: 7 * 24 * 60 * 60 * 1000,
    },

    INBOX_TAB_STALE_UNREAD_MONTHS: 3,
    CHANGE_POLICY_TRAINING_MODAL: 'changePolicyModal',
    MERGE_REPORTS_SUGGESTION_TRAINING_MODAL: 'mergeReportsSuggestionModal',
    AGENTS_RULES_BANNER: 'agentsRulesBanner',
    NEW_WORKSPACE_ROLES_BANNER: 'newWorkspaceRolesBanner',
    WISE_GLOBAL_REIMBURSEMENTS_WALLET_BANNER: 'wiseGlobalReimbursementsWalletBanner',
    WISE_GLOBAL_REIMBURSEMENTS_WORKSPACE_BANNER: 'wiseGlobalReimbursementsWorkspaceBanner',
    SMART_BANNER_HEIGHT: 152,

    NAVIGATION_TESTS: {
        DEFAULT_PARENT_ROUTE: {key: 'parentRouteKey', name: 'ParentNavigator'},
        DEFAULT_USE_RESPONSIVE_LAYOUT_VALUE,
    },

    TRAVEL: {
        DEFAULT_DOMAIN: 'domain',
        STEPS: {
            GET_STARTED_TRAVEL: 'GetStartedTravel',
            BOOK_OR_MANAGE_YOUR_TRIP: 'BookOrManageYourTrip',
            REVIEWING_REQUEST: 'ReviewingRequest',
        },
        PROVISIONING: {
            ERROR_PERMISSION_DENIED: 'permissionDenied',
            ERROR_ADDITIONAL_VERIFICATION_REQUIRED: 'additionalVerificationRequired',
        },
        ENABLE_FLOW: {
            PAGE_NAME: {
                LEGAL_NAME: 'legal-name',
                VERIFY_ACCOUNT: 'verify-account',
                DOMAIN_SELECTOR: 'domain-selector',
                WORKSPACE_ADDRESS: 'workspace-address',
                LEGAL_ENTITY_TAX_ID: 'legal-entity-tax-id',
                TERMS: 'terms',
            },
        },
        UPDATE_OPERATION_TYPE: {
            BOOKING_CREATED: 'BOOKING_CREATED',
            BOOKING_TICKETED: 'BOOKING_TICKETED',
            TICKET_VOIDED: 'TICKET_VOIDED',
            TICKET_REFUNDED: 'TICKET_REFUNDED',
            FLIGHT_CANCELLED: 'FLIGHT_CANCELLED',
            FLIGHT_SCHEDULE_CHANGE_PENDING: 'FLIGHT_SCHEDULE_CHANGE_PENDING',
            FLIGHT_SCHEDULE_CHANGE_CLOSED: 'FLIGHT_SCHEDULE_CHANGE_CLOSED',
            FLIGHT_CHANGED: 'FLIGHT_CHANGED',
            FLIGHT_CABIN_CHANGED: 'FLIGHT_CABIN_CHANGED',
            FLIGHT_SEAT_CONFIRMED: 'FLIGHT_SEAT_CONFIRMED',
            FLIGHT_SEAT_CHANGED: 'FLIGHT_SEAT_CHANGED',
            FLIGHT_SEAT_CANCELLED: 'FLIGHT_SEAT_CANCELLED',
            PAYMENT_DECLINED: 'PAYMENT_DECLINED',
            BOOKING_CANCELED_BY_TRAVELER: 'BOOKING_CANCELED_BY_TRAVELER',
            BOOKING_CANCELED_BY_VENDOR: 'BOOKING_CANCELED_BY_VENDOR',
            BOOKING_REBOOKED: 'BOOKING_REBOOKED',
            BOOKING_UPDATED: 'BOOKING_UPDATED',
            TRIP_UPDATED: 'TRIP_UPDATED',
            BOOKING_OTHER_UPDATE: 'BOOKING_OTHER_UPDATE',
            REFUND: 'REFUND',
            EXCHANGE: 'EXCHANGE',
        },
        BOOKING_APPROVAL: {
            STATUS: {
                OUTSTANDING: 'outstanding',
                APPROVED: 'approved',
                REJECTED: 'rejected',
                CANCELED: 'canceled',
                NOT_REQUIRED: 'notRequired',
            },
            TYPE: {
                HARD: 'HARD_APPROVAL',
                SOFT: 'SOFT_APPROVAL',
                PASSIVE: 'PASSIVE_APPROVAL',
                PRE: 'PRE_APPROVAL',
            },
            DECISION: {
                APPROVED: 'approved',
                REJECTED: 'rejected',
                AUTO_APPROVED: 'autoApproved',
                CANCELED: 'canceled',
            },
            DEADLINE_REFRESH_INTERVAL_MS: 60 * 1000,
        },
        /**
         * The Travel Billing feed type constant.
         * This feed is used for Travel Billing cards which are separate from regular Expensify Cards.
         */
        PROGRAM_TRAVEL_US: 'TRAVEL_US',
        MONTHLY_SETTLEMENT_DATE: 'monthlySettlementDate',
    },
    LAST_PAYMENT_METHOD: {
        LAST_USED: 'lastUsed',
        IOU: 'iou',
        EXPENSE: 'expense',
        INVOICE: 'invoice',
    },
    SKIPPABLE_COLLECTION_MEMBER_IDS: [String(DEFAULT_NUMBER_ID), '-1', 'undefined', 'null', 'NaN'] as string[],
    // Fields copied from live Onyx updates into cached Search snapshots even when absent from the snapshot entry.
    SNAPSHOT_MERGE_KEYS: ['pendingAction', 'pendingFields', 'receipt'] as string[],
    ACCOUNT_EXECUTIVE_LOGIN: 'Account Executive',
    // Legacy fallback login kept so personal details persisted in Onyx before the "Setup Specialist" → "Account Executive" rename are still excluded after users upgrade
    ACCOUNT_EXECUTIVE_LEGACY_LOGIN: 'Setup Specialist',

    CALENDAR_PICKER_DAY_HEIGHT: 45,
    MAX_CALENDAR_PICKER_ROWS: 6,

    ILLUSTRATION_ASPECT_RATIO: 39 / 22,

    OFFLINE_INDICATOR_HEIGHT: 25,

    BILLING: {
        TYPE_FAILED: 'failed',
        TYPE_FAILED_2018: 'failed_2018',
        TYPE_FAILED_SMARTSCAN: 'failed_smartscan2018',
        TYPE_STRIPE_FAILED_AUTHENTICATION: 'failed_stripe_authentication',
        TYPE_CLEAR: 'clear',
        TYPE_REFUND: 'refund',
        TYPE_CC_REFUND: 'ccRefund',
        TYPE_DISPUTE: 'dispute',
        TYPE_TRANSFER: 'transfer',
        TYPE_TRANSFER_TO: 'transfer_to',
        TYPE_TRANSFER_FAILED: 'transfer_failed',
        TYPE_TRANSFER_OLD: 'transfer_old',
        TYPE_INVOICING: 'invoicing2018',
    },
    PAYMENT_HISTORY: {
        STATE: {
            PAID: 'paid',
            CLEARED: 'cleared',
            FAILED: 'failed',
            REFUNDED: 'refunded',
            DISPUTED: 'disputed',
            BALANCE_TRANSFER: 'balanceTransfer',
        },
    },

    ONBOARDING_HELP: {
        SCHEDULE_CALL: 'scheduleCall',
        EVENT_TIME: 'eventTime',
        RESCHEDULE: 'reschedule',
        CANCEL: 'cancel',
        REGISTER_FOR_WEBINAR: 'registerForWebinar',
    },

    SCHEDULE_CALL_STATUS: {
        CREATED: 'created',
        RESCHEDULED: 'rescheduled',
        CANCELLED: 'cancelled',
    },

    SIGNIN_ROUTE: '/signin',

    ONBOARDING_TASK_TYPE: {
        CREATE_REPORT: 'createReport',
        CREATE_WORKSPACE: 'createWorkspace',
        VIEW_TOUR: 'viewTour',
        SETUP_CATEGORIES: 'setupCategories',
        SUBMIT_EXPENSE: 'submitExpense',
        TRACK_EXPENSE: 'trackExpense',
        ADD_ACCOUNTING_INTEGRATION: 'addAccountingIntegration',
        CONNECT_CORPORATE_CARD: 'connectCorporateCard',
        INVITE_TEAM: 'inviteTeam',
        SETUP_CATEGORIES_AND_TAGS: 'setupCategoriesAndTags',
        SETUP_TAGS: 'setupTags',
        START_CHAT: 'startChat',
        SPLIT_EXPENSE: 'splitExpense',
        REVIEW_WORKSPACE_SETTINGS: 'reviewWorkspaceSettings',
        INVITE_ACCOUNTANT: 'inviteAccountant',
        ADD_EXPENSE_APPROVALS: 'addExpenseApprovals',
        ADD_WORK_EMAIL: 'addWorkEmail',
        VALIDATE_EMAIL: 'validateEmail',
        JOIN_WORKSPACE: 'joinWorkspace',
    },

    MODAL_EVENTS: {
        DISABLE_RHP_ANIMATION: 'disableRHPAnimation',
        RESTORE_RHP_ANIMATION: 'restoreRHPAnimation',
    },

    LIST_BEHAVIOR: {
        REGULAR: 'regular',
        INVERTED: 'inverted',
    },

    VIOLATION_DISMISSAL: {
        rter: {
            manual: 'marked this receipt as cash',
        },
        duplicatedTransaction: {
            manual: 'resolved the duplicate',
        },
    },

    /** A draggable edge that resizes a pane or a column horizontally. */
    RESIZE_HANDLE: {
        /** Width of the line drawn on a dragged edge, and of the grip shown while a table heading is hovered. */
        INDICATOR_WIDTH: 2,

        /** How long, in ms, the pointer rests on a handle before its line or grip fades in, so sweeping past an edge doesn't flash it. */
        HOVER_REVEAL_DELAY: 200,

        /** How long, in ms, a hovered pane's line takes to fade in after the delay. */
        HOVER_REVEAL_DURATION: 150,

        /** Pointer travel, in px, under which pressing a handle counts as a click rather than a drag. */
        DRAG_SLOP: 3,

        /** How far, in px, one arrow key press on a focused handle moves its edge. */
        KEYBOARD_STEP: 8,

        /** Width of the strip straddling a pane's edge that picks up a drag, as wide as the RHP floating card's gutter. */
        PANE_HIT_WIDTH: 12,

        /** How close, in px, a pane drag has to come to the default width to snap onto it. */
        PANE_SNAP_THRESHOLD: 20,

        /** Width of a pane's line while its edge is pressed or dragged. */
        PANE_ACTIVE_INDICATOR_WIDTH: 3,

        /** Width of a pane's line while a drag is held on the default width. */
        PANE_SNAPPED_INDICATOR_WIDTH: 5,
    },

    RHP_RESIZE: {
        /** Narrowest the single RHP can be dragged, in px. */
        MIN_WIDTH: 380,

        /** How much narrower, in px, the widest single RHP stays than a wide RHP, so a single RHP stacked on one never covers it. */
        WIDE_RHP_INSET: 40,

        /** Room, in px, the widest RHP still leaves for the content to its left. */
        CONTENT_RESERVE_WIDTH: 360,
    },

    TABLES: {
        FILTER_TYPE: {
            SINGLE_SELECT: 'singleSelect',
            MULTI_SELECT: 'multiSelect',
        },

        /** Where the column header is rendered. The placements are exclusive, so the table is always in exactly one of them. */
        COLUMN_HEADER_PLACEMENT: {
            /** The table has no column header anywhere. */
            NONE: 'none',
            /** A direct child of the table container, outside the list. Where every table without a page header keeps it. */
            OUTSIDE_LIST: 'outsideList',
            /** A synthetic list row, which FlashList paints as a sticky overlay outside the scroller. */
            STICKY_ROW: 'stickyRow',
            /** In flow inside the list header, so the scroller carries it sideways with the columns it labels. */
            LIST_HEADER: 'listHeader',
        },

        DYNAMIC_COLUMNS: {
            /** How many of the longest strings are measured per column, since character count only approximates rendered width. */
            MEASURED_CANDIDATES_PER_COLUMN: 5,

            /** How narrow a free-text column may be squeezed before the table scrolls instead. Around 17 characters, so a typical merchant name or full name still reads, and a column is never squeezed below its header regardless. */
            MIN_FREE_TEXT_COLUMN_WIDTH: 120,

            /** The width a free-text column is laid out at once the table scrolls, when horizontal room is no longer scarce. */
            SCROLLED_FREE_TEXT_COLUMN_WIDTH: 180,

            /** The cap a column opts into through `dynamicSizing.maxWidth`, so one unusually long value doesn't take room the columns after it need. */
            MAX_FREE_TEXT_COLUMN_WIDTH: 180,
        },

        /** Stored-width keys, one per column set rather than per screen, so tables with the same columns share widths. */
        COLUMN_RESIZING_IDS: {
            WORKSPACE_MEMBERS: 'workspaceMembers',
            WORKSPACE_TAXES: 'workspaceTaxes',
            WORKSPACE_EXPENSIFY_CARDS: 'workspaceExpensifyCards',
            WORKSPACE_COMPANY_CARDS: 'workspaceCompanyCards',
            WORKSPACE_CATEGORIES: 'workspaceCategories',
            WORKSPACE_FLAG_FOR_REVIEW: 'workspaceFlagForReview',
            WORKSPACE_REQUIRE_FIELDS: 'workspaceRequireFields',
            WORKSPACE_DISTANCE_RATES: 'workspaceDistanceRates',
            WORKSPACE_EXPENSE_DEFAULTS: 'workspaceExpenseDefaults',
            WORKSPACE_LIST: 'workspaceList',
            WORKSPACE_PER_DIEM: 'workspacePerDiem',
            WORKSPACE_ROOMS: 'workspaceRooms',
            WORKSPACE_SPEND_RULES: 'workspaceSpendRules',
            WORKSPACE_TAGS: 'workspaceTags',
            WORKSPACE_VENDORS: 'workspaceVendors',
            AGENTS: 'agents',
            WORKSPACE_AGENTS: 'workspaceAgents',
            DOMAIN_ADMINS: 'domainAdmins',
            DOMAIN_GROUPS: 'domainGroups',
            DOMAIN_LIST: 'domainList',
            DOMAIN_MEMBERS: 'domainMembers',
            PERSONAL_EXPENSE_RULES: 'personalExpenseRules',

            /** Every report's expense table, since which columns it shows is also saved account-wide rather than per report. */
            REPORT_TRANSACTIONS: 'reportTransactions',

            /** Prefix of the Search table IDs, one per search. See `getSearchColumnResizingID`. */
            SEARCH_PREFIX: 'search',
        },

        COLUMN_RESIZE: {
            /** Narrowest drag width. Low enough to hide most content, but wide enough to keep the column's edge reachable. */
            MIN_WIDTH: 48,

            /** Share of the heading's height the grip spans, centred vertically. The heading spans the header row, padding included. */
            GRIP_HEIGHT_RATIO: 0.4,

            /** Width of the strip centred on a column's edge that picks up a drag, the smallest comfortable desktop click target. */
            HIT_AREA_WIDTH: 24,

            /** How long, in ms, the grip takes to stretch into the line once its edge is dragged. */
            INDICATOR_MORPH_DURATION: 150,

            /** What a click on a column's edge sizes it to: `FIT` its content, or `RESET` it when it already fits. */
            WIDTH_TARGET: {
                FIT: 'fit',
                RESET: 'reset',
            },
        },
    },

    SENTRY_LABEL,

    /**
     * Stable test IDs rendered as `data-testid` on web, used both by tests and by analytics tooling
     * (e.g. Fullstory) that needs a selector which survives react-native-web's generated class names.
     */
    TEST_ID: {
        QUICK_CREATION_ACTIONS_BAR: {
            EXPENSE: 'QuickCreationActionsBar-Expense',
            REPORT: 'QuickCreationActionsBar-Report',
            DISTANCE: 'QuickCreationActionsBar-Distance',
            BOOK_TRAVEL: 'QuickCreationActionsBar-BookTravel',
        },
        REPORT_ACTIONS_LIST: 'report-actions-list',
        MONEY_REQUEST_REPORT_ACTIONS_LIST: 'money-request-report-actions-list',
        BASE_SIDEBAR_SCREEN: 'BaseSidebarScreen',
    },

    AGENTS: {
        OWNER_TYPE: {
            PERSON: 'person',
            WORKSPACE: 'workspace',
            DOMAIN: 'domain',
        },
        BULK_ACTION_TYPES: {
            DELETE: 'delete',
        },
    },

    DOMAIN: {
        /** Onyx prefix for domain admin account IDs */
        EXPENSIFY_ADMIN_ACCESS_PREFIX: 'expensify_adminPermissions_',
        /** Onyx prefix for domain security groups */
        DOMAIN_SECURITY_GROUP_PREFIX: 'domain_securityGroup_',
        /** Onyx prefix for vacation delegate */
        PRIVATE_VACATION_DELEGATE_PREFIX: 'private_vacationDelegate_',
        /** Onyx prefix for lock account IDs */
        PRIVATE_LOCKED_ACCOUNT_PREFIX: 'private_lockAccountDetails_',
        /** Local-only marker, cleared on sign-out, for members with a submitted unlock request */
        PRIVATE_UNLOCK_REQUESTED_PREFIX: 'private_unlockRequested_',

        REVOKE_MEMBER_SESSIONS_STATUS: {
            COMPLETED: 'completed',
        },

        MEMBERS: {
            SECONDARY_ACTIONS: {
                SETTINGS: 'settings',
                SAVE_TO_CSV: 'saveToCSV',
            },
            BULK_ACTION_TYPES: {
                CLOSE_ACCOUNT: 'closeAccount',
                MOVE_TO_GROUP: 'moveToGroup',
            },
            ROW_TYPE: {
                GROUP_HEADER: 'groupHeader',
                MERGE_REQUEST: 'mergeRequest',
                MEMBER: 'member',
            },
            GROUP_ORDER: {
                MERGE_REQUESTS: 0,
                MEMBERS: 1,
            },
        },

        ADMINS: {
            ROW_TYPE: {
                GROUP_HEADER: 'groupHeader',
                REQUEST: 'request',
                ADMIN: 'admin',
            },
            GROUP_ORDER: {
                REQUESTS: 0,
                ADMINS: 1,
            },
        },

        /** Which domain change the payment card page runs once the card is added */
        PAYMENT_CARD_FLOW: {
            PRIMARY_CONTACT: 'primaryContact',
            CONSOLIDATED_BILLING: 'consolidatedBilling',
        },
    },

    AUTO_COMPLETE_VARIANTS: {
        SMS_OTP: 'sms-otp',
        ONE_TIME_CODE: 'one-time-code',
        OFF: 'off',
    },

    HOME: {
        // Maximum number of items in TimeSensitiveSection and YourSpendSection. Any extra items are revealed via the expand toggle button.
        SECTION_VISIBLE_LIMIT: 5,

        // Cutoff for the "For You" new-vs-old segment: users whose free trial started on/after this date have the empty section hidden.
        FOR_YOU_NEW_USER_CUTOFF_DATE: '2026-06-26',
    },

    INSIGHTS: {
        DEFAULT_TAG_LEVEL: 1,
        DASHBOARD: {
            SPEND: 'spend',
            EFFICIENCY: 'efficiency',
            COMPLIANCE: 'compliance',
        },
        SEARCH_KEY: {
            SPEND: 'insightsSpend',
            EFFICIENCY: 'insightsEfficiency',
            COMPLIANCE: 'insightsCompliance',
        },
        NO_CHANGE_PLACEHOLDER: '—',
        GRAPH: {
            SPEND_OVER_TIME: 'spendOverTime',
            VIOLATIONS_OVER_TIME: 'violationsOverTime',
            TOP_MERCHANTS: 'topMerchants',
            TOP_CATEGORIES: 'topCategories',
            TOP_SPENDERS: 'topSpenders',
            TOP_TAGS: 'topTags',
            TOP_VIOLATIONS: 'topViolations',
            VIOLATIONS_BY_SUBMITTER: 'violationsBySubmitter',
            VIOLATIONS_BY_APPROVER: 'violationsByApprover',
            WORKFLOW_EFFICIENCY: 'workflowEfficiency',
            AVERAGE_PROCESSING_TIME: 'averageProcessingTime',
            LONGEST_TO_SUBMIT: 'longestToSubmit',
            SLOWEST_TO_APPROVE: 'slowestToApprove',
            MOST_TIME_TO_PAY: 'mostTimeToPay',
            HANDLED_BY: 'handledBy',
        },
        AI_INSIGHT: {
            SIGNAL: {
                SPIKE: 'spike',
                TREND: 'trend',
                RECORD: 'record',
                THRESHOLD: 'threshold',
                CONCENTRATION: 'concentration',
            },
            CHIP_TYPE: {
                CHANGE: 'change',
                NEUTRAL: 'neutral',
            },
            CHIP_DIRECTION: {
                INCREASE: 'increase',
                DECREASE: 'decrease',
            },
            CHIP_UNIT: {
                PERCENT: 'percent',
                AMOUNT: 'amount',
                COUNT: 'count',
                DURATION: 'duration',
            },
        },
        VIOLATION_STAGE: {
            SUBMITTED: 'submitted',
            APPROVED: 'approved',
        },
        HANDLED_BY_STAGE: {
            APPROVE: 'approve',
            SUBMIT: 'submit',
        },
        HANDLED_BY_SOURCE: {
            PEOPLE: 'people',
            AGENT: 'agent',
            RULES: 'rules',
        },

        /** Prefix of the saved filter keys that hold the items a user excluded from one graph, followed by the graph key */
        EXCLUSIONS_SEARCH_KEY_PREFIX: 'insightsExclusions_',

        /** Prefix of the saved filter keys that hold the violation stage a user picked for one graph, followed by the graph key */
        VIOLATION_STAGE_SEARCH_KEY_PREFIX: 'insightsViolationStage_',
        /** Prefix of the saved filter keys that hold the sort order a user picked on one graph, followed by the graph key */
        SORT_ORDER_SEARCH_KEY_PREFIX: 'insightsSortOrder_',

        /** What a ranking graph that offers Exclude ranks, naming its items in the Exclude panel and the Excluding line */
        RANKED_ITEMS: {
            SPENDERS: 'spenders',
            MERCHANTS: 'merchants',
            CATEGORIES: 'categories',
            TAGS: 'tags',
            SUBMITTERS: 'submitters',
            APPROVERS: 'approvers',
            PAYERS: 'payers',
            VIOLATION_TYPES: 'violationTypes',
        },

        DETAILS_SECTION: {
            SUMMARY: 'summary',
            RECENT_HISTORY: 'recentHistory',
            BREAKDOWN: 'breakdown',
            BIGGEST_CHANGES: 'biggestChanges',
            TOP_EXPENSES: 'topExpenses',
        },
        /** Most rows a Details panel list shows, in Biggest changes and Breakdown */
        DETAILS_ROW_LIMIT: 5,
        /** Changes from an average this large or larger are too big to read as a percentage, matching the AI insight cards */
        MAX_SHOWN_CHANGE_PERCENT: 1000,
        /** Minimum share of the headline total that future-dated spend needs for the future expenses note to show */
        FUTURE_EXPENSES_NOTE_MIN_SHARE: 0.05,
    },

    SECTION_LIST_ITEM_TYPE: {
        HEADER: 'header',
        ROW: 'row',
    },

    CACHE_NAME: {
        AUTH_IMAGES: 'auth-images',
    },

    MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO: 0.9,
    MODAL_MAX_HEIGHT_TO_WINDOW_HEIGHT_RATIO_LANDSCAPE_MODE: 0.75,

    MAP_VIEW_LAYERS: {
        USER_LOCATION: 'user-location',
        ROUTE_SOURCE: 'route-source',
        ROUTE_FILL: 'route-fill',
        ROUTE_BORDER: 'route-border',
        WAYPOINTS_SOURCE: 'waypoints-source',
        WAYPOINTS: 'waypoints',
        LAYER_ORDER_ANCHOR_SOURCE: 'layer-order-anchor-source',
        ROUTE_ANCHOR: 'route-anchor',
        WAYPOINTS_ANCHOR: 'waypoints-anchor',
    },

    ALTERNATE_DIRECTIONS_MAP_VIEW_LAYERS: {
        SOURCE: 'alternate-directions-route-source',
        UNSELECTED_FILL: 'alternate-directions-unselected-route-fill',
        UNSELECTED_BORDER: 'alternate-directions-unselected-route-border',
        SELECTED_FILL: 'alternate-directions-selected-route-fill',
        SELECTED_BORDER: 'alternate-directions-selected-route-border',
    },

    MAP_CURRENT_LOCATION_FILL_COLOR: '#0185FF',

    PARTNER_ID: {
        EXPENSIFY: 1,
        IPHONE: 14,
        ANDROID: 16,
        INTEGRATIONS: 53,
        NEWDOT: 83,
        OAUTH: 86,
    },

    /** Start of the partnerUserID Auth gives a login it issues to an Integration Server OAuth partner */
    INTEGRATION_SERVER_OAUTH_LOGIN_PREFIX: 'is-oauth-',
} as const;

const HAS_VALUE_TRANSLATION_KEYS: Readonly<Record<string, TranslationPaths | undefined>> & Record<ValueOf<typeof CONST.SEARCH.HAS_VALUES>, TranslationPaths> = {
    [CONST.SEARCH.HAS_VALUES.RECEIPT]: 'common.receipt',
    [CONST.SEARCH.HAS_VALUES.ATTACHMENT]: 'common.attachment',
    [CONST.SEARCH.HAS_VALUES.TAG]: 'common.tag',
    [CONST.SEARCH.HAS_VALUES.CATEGORY]: 'common.category',
    [CONST.SEARCH.HAS_VALUES.LINK]: 'common.link',
    [CONST.SEARCH.HAS_VALUES.SUBMITTED_VIOLATION]: 'search.filters.has.submittedViolation',
    [CONST.SEARCH.HAS_VALUES.APPROVED_VIOLATION]: 'search.filters.has.approvedViolation',
} as const satisfies Record<ValueOf<typeof CONST.SEARCH.HAS_VALUES>, TranslationPaths>;

/** Upgrade intro feature ids from UPGRADE_FEATURE_INTRO_MAPPING for Submit workspace */
const SUBMIT_FEATURE_IDS: ReadonlySet<string> = new Set([
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.companyCardSubmit.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.travelSubmit.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmit.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.approvalSubmitReport.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.roles.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.payments.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.accounting.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.expensifyCard.id,
    CONST.UPGRADE_FEATURE_INTRO_MAPPING.invoicing.id,
]);

type SignOutReason = ValueOf<typeof CONST.SIGN_OUT_REASON>;

const FRAUD_PROTECTION_EVENT = {
    START_SUPPORT_SESSION: 'StartSupportSession',
    STOP_SUPPORT_SESSION: 'StopSupportSession',
    START_COPILOT_SESSION: 'StartCopilotSession',
    STOP_COPILOT_SESSION: 'StopCopilotSession',
    ISSUE_EXPENSIFY_CARD: 'IssueExpensifyCard',
    EDIT_EXPENSIFY_CARD_LIMIT: 'EditExpensifyCardLimit',
    ISSUE_ADMIN_ISSUED_VIRTUAL_CARD: 'IssueAdminIssuedVirtualCard',
    EDIT_LIMIT_ADMIN_ISSUE_VIRTUAL_CARD: 'EditLimitAdminIssueVirtualCard',
    REQUEST_NEW_PHYSICAL_EXPENSIFY_CARD: 'RequestNewPhysicalExpensifyCard',
    REQUEST_NEW_VIRTUAL_EXPENSIFY_CARD: 'RequestNewVirtualExpensifyCard',
    MERGE_ACCOUNT: 'MergeAccount',
    TOGGLE_TWO_FACTOR_AUTH: 'ToggleTwoFactorAuth',
    DISABLE_TWO_FACTOR_AUTH: 'DisableTwoFactorAuth',
    REPLACE_TWO_FACTOR_DEVICE: 'ReplaceTwoFactorDevice',
    ADD_SECONDARY_LOGIN: 'AddSecondaryLogin',
    REMOVE_SECONDARY_LOGIN: 'RemoveSecondaryLogin',
    REMOVE_DEVICE: 'RemoveDevice',
    CHANGE_PRIMARY_LOGIN: 'ChangePrimaryLogin',
    REQUEST_VALIDATE_CODE: 'RequestValidateCode',
    USE_VALIDATE_CODE: 'UseValidateCode',
    ADD_DELEGATE: 'AddDelegate',
    REMOVE_DELEGATE: 'RemoveDelegate',
    RESOLVE_FRAUD_ALERT: 'ResolveFraudAlert',
    FREEZE_CARD: 'FreezeCard',
    UNFREEZE_CARD: 'UnfreezeCard',
    REVEAL_CARD_PIN: 'RevealCardPIN',
    CHANGE_CARD_PIN: 'ChangeCardPIN',
    ADD_POLICY_MEMBER: 'AddPolicyMember',
    ADD_POLICY_ADMIN: 'AddPolicyAdmin',
    ADD_DOMAIN_MEMBER: 'AddDomainMember',
    ADD_DOMAIN_ADMIN: 'AddDomainAdmin',
    ADD_BILLING_CARD: 'AddBillingCard',
    VIEW_VIRTUAL_CARD_PAN: 'ViewVirtualCardPAN',
    BUSINESS_BANK_ACCOUNT_SETUP: 'BusinessBankAccountSetup',
    PERSONAL_BANK_ACCOUNT_SETUP: 'PersonalBankAccountSetup',
    NEW_EMAILS_INVITED: 'NewEmailsInvited',
};

const COUNTRIES_US_BANK_FLOW: string[] = [CONST.COUNTRY.US, CONST.COUNTRY.PR, CONST.COUNTRY.GU, CONST.COUNTRY.VI];

type Country = keyof typeof CONST.ALL_COUNTRIES;

/** A country whose government mileage rates Expensify can auto-update */
type GovernmentRateCountry = ValueOf<typeof CONST.CUSTOM_UNITS.GOVERNMENT_RATE_CURRENCY_TO_COUNTRY> | TupleToUnion<typeof CONST.CUSTOM_UNITS.GOVERNMENT_RATE_SUPPORTED_EUR_COUNTRIES>;

type IOUType = ValueOf<typeof CONST.IOU.TYPE>;
type IOUAction = ValueOf<typeof CONST.IOU.ACTION>;
type IOURequestType = ValueOf<typeof CONST.IOU.REQUEST_TYPE>;
type OdometerImageType = ValueOf<typeof CONST.IOU.ODOMETER_IMAGE_TYPE>;
type FeedbackSurveyOptionID = ValueOf<Pick<ValueOf<typeof CONST.FEEDBACK_SURVEY_OPTIONS>, 'ID'>>;
type IOUActionParams = ValueOf<typeof CONST.IOU.ACTION_PARAMS>;

type SubscriptionType = ValueOf<typeof CONST.SUBSCRIPTION.TYPE>;
type CancellationType = ValueOf<typeof CONST.CANCELLATION_TYPE>;

/** Valid values for the `intent` param on the onboarding deeplink */
type OnboardingIntent = ValueOf<typeof CONST.ONBOARDING_INTENTS>;

/** Valid `page` values for the Enable Payments flow */
type EnablePaymentsPageType = ValueOf<typeof CONST.ENABLE_PAYMENTS.PAGE_NAMES>;

/** Valid `subPage` values for the Enable Payments flow */
type EnablePaymentsSubPageType =
    | ValueOf<typeof CONST.ENABLE_PAYMENTS.ADD_BANK_ACCOUNT_STEP.SUB_PAGE_NAMES>
    | ValueOf<typeof CONST.ENABLE_PAYMENTS.PERSONAL_INFO_STEP.SUB_PAGE_NAMES>
    | ValueOf<typeof CONST.ENABLE_PAYMENTS.FEES_AND_TERMS_STEP.SUB_PAGE_NAMES>;

export type {
    SignOutReason,
    Country,
    GovernmentRateCountry,
    IOUAction,
    IOUType,
    IOURequestType,
    OdometerImageType,
    SubscriptionType,
    FeedbackSurveyOptionID,
    CancellationType,
    OnboardingInvite,
    OnboardingAccounting,
    OnboardingAccountingOption,
    OnboardingIntent,
    IOUActionParams,
    EnablePaymentsPageType,
    EnablePaymentsSubPageType,
};

export {FRAUD_PROTECTION_EVENT, COUNTRIES_US_BANK_FLOW, HAS_VALUE_TRANSLATION_KEYS, SUBMIT_FEATURE_IDS};

export default CONST;
