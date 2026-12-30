import type CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import type * as OnyxCommon from './OnyxCommon';

/** Settings of one Expensify Card program, nested under its program key */
type ExpensifyCardSettingsBase = {
    /** Sum of all posted Expensify Card transactions */
    currentBalance?: number;

    /** Remaining limit for Expensify Cards on the workspace */
    remainingLimit?: number;

    /** The total amount of cash back earned thus far */
    earnedCashback?: number;

    /**
     * The day of the month Expensify Cards settle on (1-31), when the workspace settles monthly. Never a `Date` — it
     * cannot be handed to `new Date()`, which reads a small number as milliseconds since the epoch. Use
     * `toMonthlySettlementDate` to turn it into a date for display.
     */
    monthlySettlementDate?: number;

    /** Whether monthly option should appear in the settlement frequency settings */
    isMonthlySettlementAllowed?: boolean;

    /** The previous monthly settlement day of the month, used for reverting failed updates */
    previousMonthlySettlementDate?: number;

    /** The bank account chosen for the card settlement */
    paymentBankAccountID?: number;

    /** Whether the card program (e.g., Travel Billing) is enabled */
    isEnabled?: boolean;

    /** The previous bank account chosen for the card settlement, used for reverting failed updates */
    previousPaymentBankAccountID?: number;

    /** Whether we are loading the data via the API */
    isLoading?: boolean;

    /** Error message */
    errors?: OnyxCommon.Errors;

    /** Whether the request was successful */
    isSuccess?: boolean;

    /** The preferred policy for the domain card */
    preferredPolicy?: string;

    /** Policy IDs linked to this Expensify Card feed (when present, drives feed grouping in the admin selector) */
    linkedPolicyIDs?: string[];

    marqetaBusinessToken?: number;

    /** Name of the domain card was issued for */
    domainName?: string;

    /** Country code for the card program (e.g., "US") */
    country?: string;

    /** Name of the bank account used for the card settlement */
    paymentBankAccountAddressName?: string;

    /** Number of the bank account used for the card settlement */
    paymentBankAccountNumber?: string;

    /** Whether the bank account used for the card settlement is connected with Plaid */
    isPaymentBankAccountConnectedWithPlaid?: boolean;

    /** Whether Expensify Card cash back should be applied toward payment of the Expensify bill */
    shouldApplyCashbackToBill?: boolean;

    /** Collections of form field errors */
    errorFields?: OnyxCommon.ErrorFields;

    /** Credit limit for the card program */
    limit?: number;

    /** Per-user monthly spend limit for travel billing cards (in cents) */
    monthlySpendLimitPerUser?: number;

    /** Currency for the card program (e.g. USD, GBP, EUR) */
    currency?: string;

    /** Owner email for the card program */
    ownerEmail?: string;

    /** Amount (in cents) of in-flight settlement that has been billed but not yet settled at the bank */
    pendingSettlementAmount?: number;

    /** Amount (in cents) held on a sent Consolidated Travel Billing invoice that is awaiting payment by the customer */
    pendingInvoiceAmount?: number;

    /** Recipient of the travel settlement invoice; non-empty when the workspace pays by invoice instead of an ACH debit */
    invoiceTo?: string;

    /** Additional recipients who receive a copy of the travel settlement invoice */
    shareWith?: string[];
};

/** Spend rule filter condition */
type ExpensifyCardRuleFilter = {
    /** The left side of the filter condition (e.g., 'merchant') */
    left: ExpensifyCardRuleFilter | string;

    /** The operator for the filter, defined in CONST.SEARCH.SYNTAX_OPERATORS */
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The right side of the filter condition */
    right: ExpensifyCardRuleFilter | string[] | string;
};

/** Expensify card rule data model */
type ExpensifyCardRule = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Date the rule was created */
    created: string;

    /** Filter AST evaluated for the transaction */
    filters: ExpensifyCardRuleFilter;

    /** Action to take when the rule is matched */
    action: ValueOf<typeof CONST.SPEND_RULES.ACTION>;
}>;

/** Nested program settings with offline feedback support for optimistic updates */
type NestedExpensifyCardSettings = OnyxCommon.OnyxValueWithOfflineFeedback<ExpensifyCardSettingsBase>;

/**
 * Model of Expensify card settings for a workspace. Each program's settings are nested under its program key, and the
 * root only holds request state and what applies to every program of the feed. Its pendingFields can also track
 * updates to a program's fields.
 */
type ExpensifyCardSettings = OnyxCommon.OnyxValueWithOfflineFeedback<
    Pick<ExpensifyCardSettingsBase, 'isLoading' | 'isSuccess' | 'errors' | 'errorFields' | 'domainName' | 'preferredPolicy'> & {
        /** Nested Expensify Card settings keyed by feed country from backend */

        /**
         *
         */
        US?: NestedExpensifyCardSettings;
        /** Nested settings for pre-2024 US card program from backend */

        /**
         *
         */
        CURRENT?: NestedExpensifyCardSettings;
        /** Nested settings for UK/EU card program from backend */

        /**
         *
         */
        GB?: NestedExpensifyCardSettings;
        /** Nested Travel Billing settings from backend */

        /**
         *
         */
        TRAVEL_US?: NestedExpensifyCardSettings;

        /** Spend rules for the feed keyed by rule ID - stringified JSON of ExpensifyCardRule */
        cardRules?: Record<string, ExpensifyCardRule>;

        /** Whether the card settings has been loaded before */
        hasOnceLoaded?: boolean;
    },
    keyof ExpensifyCardSettingsBase
>;

export default ExpensifyCardSettings;
export type {ExpensifyCardSettingsBase, NestedExpensifyCardSettings, ExpensifyCardRule, ExpensifyCardRuleFilter};
