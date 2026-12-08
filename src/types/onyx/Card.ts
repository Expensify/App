import type CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {SpendRuleCategory} from '@src/types/form/SpendRuleForm';

import type {ValueOf} from 'type-fest';

import type {CardFeedWithNumber} from './CardFeeds';
import type {ErrorFields, Errors, OnyxValueWithOfflineFeedback, PendingAction} from './OnyxCommon';
import type PersonalDetails from './PersonalDetails';

/** Card identifier */
type CardID = number | string;

/** Model of Expensify card status changes */
type CardStatusChanges = {
    /** Card status change date */
    date: string;

    status: ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>;
};

/** A wallet addition waiting for the cardholder to confirm */
type PendingDigitalWalletApproval = {
    /** Wallet that requested the card, as the card provider names it */
    walletProvider?: ValueOf<typeof CONST.EXPENSIFY_CARD.WALLET_PROVIDER>;

    /** Last four digits the cardholder confirmed over the phone */
    cardLastFourDigits?: string;
};

/** Model of possible fraud data stored on a card */
type PossibleFraudData = {
    /** Fraud state of the card */
    state?: number;

    /** Date when fraud was detected */
    date?: string;

    /** Card ID that triggered the fraud detection (for domain-level fraud) */
    triggerCardID?: number;

    /** Amount that triggered the fraud detection (in cents) */
    triggerAmount?: number;

    /** Merchant name that triggered the fraud detection */
    triggerMerchant?: string;

    /** Currency of the transaction that triggered the fraud detection */
    currency?: string;

    /** Report ID for the fraud alert action (used for deeplink) */
    fraudAlertReportID?: number;

    /** Report action ID for the fraud alert (used for deeplink) */
    fraudAlertReportActionID?: number;
};

/** Model of Expensify card */
type Card = OnyxValueWithOfflineFeedback<{
    cardID: number;
    state: ValueOf<typeof CONST.EXPENSIFY_CARD.STATE>;
    bank: CardFeedWithNumber;

    /** Available amount to spend */
    availableSpend?: number;

    /** Spend that is unapproved on the card (comes as a negative number) */
    unapprovedSpend?: number;

    /** Total spend on the card (comes as a negative number) */
    totalSpend?: number;

    domainName: string;

    /** Transaction start date */
    startDate?: Date;

    /** The last time user checked the card for transactions */
    lastUpdated: string;

    /** Is checking for card transactions */
    isLoadingLastUpdated?: boolean;

    /** Last four Primary Account Number digits */
    lastFourPAN?: string;

    pin?: string;
    cardNumber?: string;
    encryptedCardNumber?: string;
    fraud: ValueOf<typeof CONST.EXPENSIFY_CARD.FRAUD_TYPES>;
    cardName?: string;

    /** Related policy account id */
    fundID?: string;

    /** Transaction start date */
    scrapeMinDate?: string;

    /** Last updated time */
    lastScrape?: string;

    /** Whether transactions from the card should be marked reimbursable by default */
    reimbursable?: boolean;

    lastScrapeResult?: number;
    lastImportAttempt?: string;

    /** Card related error messages */
    errors?: Errors;

    /** Collection of form field errors  */
    errorFields?: ErrorFields;

    /** Is card data loading */
    isLoading?: boolean;

    /** Cardholder account ID */
    accountID?: number;

    /** Card's primary account identifier token */
    token?: string;

    /** Whether the card is in an offline PIN market */
    isOfflinePINMarket?: boolean;

    /** Additional card data */
    nameValuePairs?: OnyxValueWithOfflineFeedback<{
        /** Type of card spending limits */
        limitType?: ValueOf<typeof CONST.EXPENSIFY_CARD.LIMIT_TYPES>;

        /** User-defined nickname for the card */
        cardTitle?: string;

        /** Account ID of user that issued the card */
        issuedBy?: number;

        /**
         * Whether the card has a custom unapproved expense limit.
         * When not set, the domain unapproved expense limit is used
         */
        hasCustomUnapprovedExpenseLimit?: boolean;

        /**
         * The maximum unapproved spend allowed on the card.
         * If it's $100 and you spend $100, you need to get the expenses approved for the card to continue working
         */
        unapprovedExpenseLimit?: number;

        /** Card product under which the card is provisioned */
        feedCountry?: string;

        /** Issued card country */
        country?: string;

        /** Program currency of the card (USD, GBP, or EUR) */
        currency?: string;

        isVirtual?: boolean;
        isTravelCard?: boolean;
        previousState?: number;
        expirationDate?: string;
        statusChanges?: CardStatusChanges[];
        terminationReason?: ValueOf<typeof CONST.EXPENSIFY_CARD.TERMINATION_REASON>;

        /** Card's primary account identifier */
        // eslint-disable-next-line @typescript-eslint/naming-convention
        expensifyCard_panReferenceID?: string;

        /** List of token reference ids */
        // eslint-disable-next-line @typescript-eslint/naming-convention
        expensifyCard_tokenReferenceIdList?: string[];

        /** Date when card becomes valid (YYYY-MM-DD format) */
        validFrom?: string;

        /** Date when card expires (YYYY-MM-DD format) */
        validThru?: string;

        /** Whether the card's PIN is currently blocked due to too many incorrect entries */
        isPINBlocked?: boolean;

        /** Where the admin who issued the card asked for it to be shipped */
        shippingAddress?: ShippingAddress;

        errors?: Errors;

        /** Collection of form field errors  */
        errorFields?: ErrorFields;

        /**
         * Metadata about when and by whom the card was frozen.
         * null/undefined if card is not frozen
         */
        frozen?: FrozenCardData | null;

        possibleFraud?: PossibleFraudData;

        /**
         * ID of the workspace that this card's transactions auto report to.
         * '0' means transactions are unreported; null means the employee default chain applies.
         */
        preferredPolicy?: string | null;

        /**
         * Where this card would route if card's `preferredPolicy` were unset.
         * It describes the fallback, not the effective destination.
         */
        employeeDefault?: CardEmployeeDefaultWorkspace | null;

        /**
         * Set while a digital wallet addition the cardholder verified over the phone is waiting for them to confirm or
         * deny it. Undefined once there is nothing to confirm.
         */
        pendingDigitalWalletApproval?: PendingDigitalWalletApproval | null;
    }> &
        OnyxValueWithOfflineFeedback<
            /** Type of export card */
            Partial<Record<ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_TYPES> | ValueOf<typeof CONST.COMPANY_CARDS.EXPORT_CARD_POLICY_TYPES>, string>>
        >;
}>;

/** Model of card just added to a wallet */
type ProvisioningCardData = {
    cardToken: string;
    displayName: string;

    /** Last 4 digits of the card */
    lastDigits: string;

    /** Name of a payment card network e.g. visa */
    network: string;

    /** Binary blob of information Google Pay receives from the issuer app that could be presented to TSP to receive a token */
    opaquePaymentCard: string;

    /** Service that enhances payment security by replacing a credit card number during transactions with a unique digital identifier - token. */
    tokenServiceProvider: string;

    /** Whether the request is being processed */
    isLoading?: boolean;

    /** Error message */
    errors?: Errors;

    /** User's address, required to add card to wallet */
    userAddress: {
        /** Name of card holder */
        name: string;

        /** Phone number of card holder */
        phone: string;

        /** First line of address */
        address1: string;

        /** Optionally second line of address */
        address2?: string;

        /** Card holder's city of living */
        city: string;

        /** Postal code of the city */
        // eslint-disable-next-line @typescript-eslint/naming-convention
        postal_code: string;

        /** Card holder's state of living */
        state: string;

        /** Card holder's country of living */
        country: string;
    };
};

/** Model of Expensify card details */
type ExpensifyCardDetails = {
    /** Card Primary Account Number */
    pan: string;

    /** Card expiration date */
    expiration: string;

    /** Card Verification Value number */
    cvv: string;
};

/**
 * Unified type for unassigned cards that normalizes the difference between
 * direct feeds (Plaid/OAuth) and commercial/custom feeds (Visa/Mastercard/Amex).
 *
 * For direct feeds: cardName === cardID (both are the card name string)
 * For commercial feeds: cardName is the masked card number, cardID is the encrypted value
 */
type UnassignedCard = {
    /** The masked card number displayed to users (e.g., "XXXX1234" or "VISA - 1234") */
    cardName: string;

    /** The identifier sent to backend - equals cardName for direct feeds, encrypted value for commercial feeds */
    cardID: string;
};

/** List of assignable cards */
type AssignableCardsList = Record<string, string>;

/** Record of Company or Expensify cards, indexed by cardID */
type CardList = Record<string, Card>;

/** Issue new card flow steps */
type IssueNewCardStep = ValueOf<typeof CONST.EXPENSIFY_CARD.STEP>;

/** Card spending limit type */
type CardLimitType = ValueOf<typeof CONST.EXPENSIFY_CARD.LIMIT_TYPES>;

/** Name and address the admin entered for shipping a physical card */
type ShippingAddress = {
    /** Cardholder's first name printed on the card */
    legalFirstName: string;

    /** Cardholder's last name printed on the card */
    legalLastName: string;

    /** Street, with the second address line after a new line */
    addressStreet: string;

    /** City */
    addressCity: string;

    /** State or province */
    addressState: string;

    /** Zip or postal code */
    addressZip: string;

    /** Country code */
    addressCountry: Country;

    /** Phone number for the shipping label, set when the cardholder has none */
    phoneNumber?: string;
};

/** Data required to be sent to issue a new card */
type IssueNewCardData = {
    /** The email address of the cardholder */
    assigneeEmail: string;

    /** The email address of the inviting member */
    invitingMemberEmail: string;

    invitingMemberAccountID: number;
    cardType: ValueOf<typeof CONST.EXPENSIFY_CARD.CARD_TYPE>;

    /** Card spending limit type */
    limitType: CardLimitType;

    /** Card spending limit */
    limit: number;

    cardTitle: string;
    currency: string;

    /** Optional start date for card validity (YYYY-MM-DD) */
    validFrom?: string;

    /** Optional end date for card validity (YYYY-MM-DD) */
    validThru?: string;

    /** Where the admin wants the physical card shipped, unset when the cardholder is prompted for it */
    shippingAddress?: ShippingAddress | null;

    /** Whether or not we are adding a spend rule to the card or not */
    spendRuleEnabled?: boolean;

    /** Whether or not we will use an existing spend rule, or create a new one */
    spendRuleOption?: ValueOf<typeof CONST.EXPENSIFY_CARD.SPEND_RULE_OPTION>;

    /** Optional card rule ID for card rule creation/duplicating */
    spendRuleID?: string;

    /** Optional card rule value for creating a new card rule */
    spendRuleValue?: {
        /** The type of restriction on the card */
        restrictionAction?: ValueOf<typeof CONST.SPEND_RULES.ACTION>;

        /** The merchant names for the spend rule, if applicable */
        merchantNames?: string[];

        /** The merchant match types for the spend rule, if applicable */
        merchantMatchTypes?: Array<ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>>;

        /** The categories for the spend rule, if applicable */
        categories?: SpendRuleCategory[];

        /** The maximum amount for the spend rule, if applicable (in cents) */
        maxAmount?: string;

        /** The currencies to limit the rule to */
        currencies?: string[];
    };
};

/** Model of Issue new card flow */
type IssueNewCard = {
    /** The current step of the flow */
    currentStep: IssueNewCardStep;

    /** Data required to be sent to issue a new card */
    data: IssueNewCardData;

    /** Whether the user is editing step */
    isEditing: boolean;

    /** Whether the changing assignee is disabled. E.g., The assignee is auto selected from workspace members page */
    isChangeAssigneeDisabled: boolean;

    /** Whether the request is being processed */
    isLoading?: boolean;

    /** Error message */
    errors?: Errors;

    /** Whether the request was successful */
    isSuccessful?: boolean;

    /** Whether the cardholder has a phone number for the shipping label, null while we're checking */
    hasAssigneePhoneNumber?: boolean | null;
};

/** List of Expensify cards */
type WorkspaceCardsList = CardList & {
    /** List of cards to assign */
    cardList?: Record<string, string>;
};

/**
 *
 */
type CardAssignmentData = {
    /**
     * The masked card number displayed to users (e.g., "XXXX1234" or "VISA - 1234").
     */
    cardName: string;

    /**
     * The card identifier sent to backend.
     * For direct feeds (Plaid/OAuth): equals cardName
     * For commercial feeds (Visa/Mastercard/Amex): encrypted value
     */
    encryptedCardNumber: string;

    /** User-defined name for the card (e.g., "John's card") */
    customCardName?: string;

    cardholder?: PersonalDetails | null;
    errors?: Errors;

    /**
     *
     */
    errorFields?: ErrorFields;

    pendingAction?: PendingAction;
};

/**
 * Where a card would route if it had no preferred workspace set.
 */
type CardEmployeeDefaultWorkspace = {
    policyID: string;
    name: string;
    autoReporting: boolean;

    /**
     * Whether the cardholder's domain security group enforces a restricted workspace.
     */
    isEnforcedByDomainGroup: boolean;
};

/**
 * Data for a frozen card
 */
type FrozenCardData = {
    /** Account ID of the user who froze the card */
    byAccountID: number;

    /** UTC datetime when card was frozen (ISO format: YYYY-MM-DD HH:MM:SS) */
    date: string;
};

export default Card;
export type {
    CardID,
    ExpensifyCardDetails,
    CardList,
    IssueNewCard,
    IssueNewCardStep,
    IssueNewCardData,
    WorkspaceCardsList,
    CardLimitType,
    ProvisioningCardData,
    AssignableCardsList,
    CardAssignmentData,
    UnassignedCard,
    PossibleFraudData,
    CardEmployeeDefaultWorkspace,
};
