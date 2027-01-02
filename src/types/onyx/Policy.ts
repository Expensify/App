/* eslint-disable max-lines -- Accounting connection types stay together in the policy type. */
import type MergeSyncResult from '@libs/API/MergeSyncResult';

import type CONST from '@src/CONST';
import type {Country} from '@src/CONST';
import type {MergeATSProviderSlug} from '@src/CONST/MERGE_ATS_PROVIDERS';
import type {MergeHRProviderSlug} from '@src/CONST/MERGE_HR_PROVIDERS';

import type {CONST as COMMON_CONST} from 'expensify-common';
import type {ValueOf} from 'type-fest';

import type * as OnyxTypes from '.';
import type {CardFeedWithNumber} from './CardFeeds';
import type * as OnyxCommon from './OnyxCommon';
import type {WorkspaceTravelSettings} from './TravelSettings';

/** Distance units */
type Unit = 'mi' | 'km';

/** Snapshot of the government-published values at the time a government rate was copied onto the policy */
type GovernmentRateSnapshot = {
    /** Deterministic ID of the source government rate, derived from country and start date (e.g. "US_2026-01-01") */
    sourceRateID?: string;

    /** Government-published rate amount at the time the rate was copied */
    rate?: number;

    /** Government-published start date (ISO 8601) at the time the rate was copied, omitted if the source rate has none */
    startDate?: string;

    /** Government-published end date (ISO 8601) at the time the rate was copied, omitted if the source rate has none */
    endDate?: string;

    /** Government-published tax reclaimable fraction at the time the rate was copied, omitted if the source rate has none */
    taxClaimablePercentage?: number;
};

/** General-purpose optional attributes of the policy distance rate */
type RateAttributes = {
    /** Percentage of the tax that can be reclaimable */
    taxClaimablePercentage?: number;

    taxRateExternalID?: string;

    /** Snapshot of the government-published rate this rate was copied from. Only set on rates copied from the government rate table */
    governmentRate?: GovernmentRateSnapshot;
};

/** Model of policy subrate */
type Subrate = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Generated ID to identify the subrate */
    id: string;

    /** Name of the subrate */
    name: string;

    /** Amount to be reimbursed per unit */
    rate: number;
}>;

/** Model of policy rate */
type Rate = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Name of the rate */
        name?: string;

        /** Amount to be reimbursed per unit */
        rate?: number;

        /** Currency used to pay the rate */
        currency?: string;

        /** Generated ID to identify the rate */
        customUnitRateID: string;

        /** Whether this rate is currently enabled */
        enabled?: boolean;

        /** Error messages to show in UI */
        errors?: OnyxCommon.Errors;

        /** Form fields that triggered the errors */
        errorFields?: OnyxCommon.ErrorFields;

        /** General-purpose optional attributes of the rate, such as VAT reclaim fields and government-rate metadata */
        attributes?: RateAttributes;

        /** Subrates of the given rate */
        subRates?: Subrate[];

        /** Sort order index for displaying rates */
        index?: number;

        /** ISO 8601 date string for when this rate becomes effective */
        startDate?: string | null;

        /** ISO 8601 date string for when this rate expires */
        endDate?: string | null;
    },
    keyof RateAttributes
>;

/** Custom unit attributes */
type Attributes = {
    /** Distance unit name */
    unit: Unit;

    taxEnabled?: boolean;

    /** Workspace-wide dismissal, including future UK advisory fuel rates. */
    isUKFuelRateTaxErrorDismissed?: boolean;
};

/** Policy custom unit */
type CustomUnit = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Custom unit name */
        name: string;

        /** ID that identifies this custom unit */
        customUnitID: string;

        /** Contains custom attributes like unit, for this custom unit */
        attributes?: Attributes;

        /** Distance rates using this custom unit */
        rates: Record<string, Rate>;

        /** The default category in which this custom unit is used */
        defaultCategory?: string;

        /** Whether this custom unit is enabled */
        enabled?: boolean;

        /** Error messages to show in UI */
        errors?: OnyxCommon.Errors;

        /** Form fields that triggered errors */
        errorFields?: OnyxCommon.ErrorFields;
    },
    keyof Attributes
>;

/** Policy company address data */
type CompanyAddress = {
    addressStreet: string;

    /** Street address line 2 */
    addressStreet2?: string;

    city: string;
    state: string;

    /** Zip post code */
    zipCode: string;

    /** Country code */
    country: Country | '';
};

/**
 * Uber Receipt Partner
 */
type UberReceiptPartner = {
    /**
     * form data for uber partner
     */
    connectFormData?: string;

    /** Query string for Uber's revoke page, without the organization. The client adds `organizationID` as `org_uuid` */
    revokeFormData?: string;

    /**
     * auto invite for uber connection
     */
    autoInvite?: boolean;
    /**
     * auto remove for uber connection
     */
    autoRemove?: boolean;
    /**
     * Whether uber is enabled for user
     */
    enabled?: boolean;
    /**
     * organization id for connected uber
     */
    organizationID?: string;
    /**
     * name of the organization in uber
     */
    organizationName?: string;
    /**
     * account to import the receipts to
     */
    centralBillingAccountEmail?: string;

    /**
     * Mapping of workspace member email to Uber employee status
     */
    employees?: Record<
        string,
        OnyxCommon.OnyxValueWithOfflineFeedback<{
            /**
             * status of the employee
             */
            status?: string;
            /** A list of errors keyed by microtime */
            errors?: OnyxCommon.Errors | null;
        }>
    >;
    /**
     * Whether credentials are invalid
     */
    error?: string;
    errors?: OnyxCommon.Errors;
    /**
     * Collection of form field errors
     */
    errorFields?: OnyxCommon.ErrorFields;
};

/** Receipt partner data keyed by partner name */
type ReceiptPartnerDataByName = {
    /** uber partner */
    [CONST.POLICY.RECEIPT_PARTNERS.NAME.UBER]: UberReceiptPartner;
};

/** Policy Receipt partners */
type ReceiptPartners = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Whether receipt partners are enabled */
        enabled?: boolean;
    } & {
        /** Per receipt partner integration data */
        [K in keyof ReceiptPartnerDataByName]?: OnyxCommon.OnyxValueWithOfflineFeedback<ReceiptPartnerDataByName[K]>;
    }
>;

/** Policy disabled fields */
type DisabledFields = {
    /** Whether the default billable field is disabled */
    defaultBillable?: boolean;

    /** Whether the reimbursable field is disabled */
    reimbursable?: boolean;
};

/** Policy tax rate */
type TaxRate = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Name of the tax rate. */
    name: string;

    /** The value of the tax rate. */
    value: string;

    /** The code associated with the tax rate. If a tax is created in old dot, code field is undefined */
    code?: string;

    /** This contains the tax name and tax value as one name */
    modifiedName?: string;

    /** Indicates if the tax rate is disabled. */
    isDisabled?: boolean;

    /** Indicates if the tax rate is selected. */
    isSelected?: boolean;

    /** The old tax code of the tax rate when we edit the tax code */
    previousTaxCode?: string;

    /** Every tax code this rate has previously used, oldest first, so expenses still referencing any old code can be resolved back to this rate */
    previousTaxCodes?: string[];

    /** The old tax code kept only while a tax code edit is in flight, used to resolve the rate from the old code; cleared once the API resolves */
    optimisticPreviousTaxCode?: string;

    /** An error message to display to the user */
    errors?: OnyxCommon.Errors;

    /** An error object keyed by field name containing errors keyed by microtime */
    errorFields?: OnyxCommon.ErrorFields;
}>;

/** Record of policy tax rates, indexed by id_{taxRateName} where taxRateName is the name of the tax rate in UPPER_SNAKE_CASE */
type TaxRates = Record<string, TaxRate>;

/** Policy tax rates with default tax rate */
type TaxRatesWithDefault = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Name of the tax */
    name: string;

    /** Default policy tax code */
    defaultExternalID: string;

    /** Default value of taxes */
    defaultValue: string;

    /** Default foreign policy tax code */
    foreignTaxDefault: string;

    /** List of tax names and values */
    taxes: TaxRates;

    /** An error message to display to the user */
    errors?: OnyxCommon.Errors;

    /** Error objects keyed by field name containing errors keyed by microtime */
    errorFields?: OnyxCommon.ErrorFields;
}>;

/** Connection sync source values */
type JobSourceValues = 'DIRECT' | 'EXPENSIFYWEB' | 'EXPENSIFYAPI' | 'NEWEXPENSIFY' | 'AUTOSYNC' | 'AUTOAPPROVE';

/** Connection last synchronization state */
type ConnectionLastSync = {
    /** Date when the connection's last successful sync occurred */
    successfulDate?: string;

    /** Date when the connection's last failed sync occurred */
    errorDate?: string;

    /** Error message when the connection's last sync failed */
    errorMessage?: string;

    /** If the connection's last sync failed due to authentication error */
    isAuthenticationError: boolean;

    /** Whether the connection's last sync was successful */
    isSuccessful: boolean;

    /** Where did the connection's last sync job come from */
    source: JobSourceValues;

    /**
     * Sometimes we'll have a connection that is not connected, but the connection object is still present, so we can
     * show an error message
     */
    isConnected?: boolean;
};

/** Last sync state specific to a Merge connections */
type MergeConnectionLastSync = ConnectionLastSync & {
    syncType?: ValueOf<typeof CONST.MERGE.SYNC_TYPE>;
    syncStatus?: ValueOf<typeof CONST.MERGE.SYNC_STATUS>;

    /** Timestamps of the last few manual ("Sync now") syncs, used for blocking manual syncs client-side once the daily limit is reached */
    manualSyncTimestamps?: string[];

    /** If the connection's last sync failed because of its own settings, so the admin fixes the settings rather than reconnecting */
    isConfigurationError?: boolean;
};

/**
 * Model of QBO credentials data.
 */
type QBOCredentials = {
    /**
     * The company ID that's connected from QBO.
     */
    companyID: string;

    /**
     * The company name that's connected from QBO.
     */
    companyName: string;

    /**
     * The current scope of QBO connection.
     */
    scope: string;

    /** Whether these credentials authorize an Intuit sandbox company. */
    isSandbox?: boolean;

    /** Absolute epoch time when the refresh token expires. */
    refreshTokenExpiresAt?: number;
};

/** An IES entity authorized for this workspace. */
type IntuitEnterpriseSuiteEntity = {
    /** Intuit company identifier. */
    realmId: string;

    /** Intuit company name. */
    companyName: string;

    /** OAuth credentials for this entity. */
    credentials: QBOCredentials;

    /** Whether selecting this entity must start OAuth again. */
    needsReconnect?: boolean;
};

/** Financial account (bank account, debit card, etc) */
type Account = {
    /** GL code assigned to the financial account */
    glCode?: string;

    /** Name of the financial account */
    name: string;

    /** Currency of the financial account */
    currency: string;

    /** ID assigned to the financial account */
    id: string;
};

/**
 * Model of QuickBooks Online employee data
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type Employee = {
    /** ID assigned to the employee */
    id: string;

    /** Employee's first name */
    firstName?: string;

    /** Employee's last name */
    lastName?: string;

    /** Employee's display name */
    name: string;

    /** Employee's e-mail */
    email: string;
};

/**
 * Model of QuickBooks Online vendor data
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type Vendor = {
    /** ID assigned to the vendor */
    id: string;

    /** Vendor's name */
    name: string;

    /** Vendor's currency */
    currency: string;

    /** Vendor's e-mail */
    email: string;
};

/**
 * Model of QuickBooks Online tax code data
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type TaxCode = {
    /** TODO: Will be handled in another issue */
    totalTaxRateVal: string;

    /** TODO: Will be handled in another issue */
    simpleName: string;

    /** TODO: Will be handled in another issue */
    taxCodeRef: string;

    /** TODO: Will be handled in another issue */
    taxRateRefs: Record<string, string>;

    /** TODO: Will be handled in another issue */
    /** Name of the tax code */
    name: string;
};

/**
 * Data imported from QuickBooks Online.
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type QBOConnectionData = {
    /** Custom dimensions available in the connected IES entity */
    customDimensions?: Array<{
        id: string;
        label: string;
        active: boolean;
    }>;

    /** Country code */
    country: ValueOf<typeof CONST.COUNTRY>;

    /** TODO: Will be handled in another issue */
    edition: string;

    /** TODO: Will be handled in another issue */
    homeCurrency: string;

    /** TODO: Will be handled in another issue */
    isMultiCurrencyEnabled: boolean;

    journalEntryAccounts: Account[];

    /** Profit and loss accounts, the only ones a currency conversion cost can be charged to */
    expenseAccounts: Account[];

    bankAccounts: Account[];
    creditCards: Account[];

    /** Collection of export destination accounts */
    accountsReceivable: Account[];

    /** TODO: Will be handled in another issue */
    accountPayable: Account[];

    /** TODO: Will be handled in another issue */
    otherCurrentAssetAccounts: Account[];

    /** TODO: Will be handled in another issue */
    taxCodes: TaxCode[];

    /** TODO: Will be handled in another issue */
    employees: Employee[];

    vendors: Vendor[];
};

/** Sync entity names */
type IntegrationEntityMap = ValueOf<typeof CONST.INTEGRATION_ENTITY_MAP_TYPES>;

/**
 * Non reimbursable account types exported from QuickBooks Online
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type QBONonReimbursableExportAccountType = ValueOf<typeof CONST.QUICKBOOKS_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE>;

/**
 * Reimbursable account types exported from QuickBooks Online
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type QBOReimbursableExportAccountType = ValueOf<typeof CONST.QUICKBOOKS_REIMBURSABLE_ACCOUNT_TYPE>;

/**
 * User configuration for the QuickBooks Online accounting integration.
 *
 * TODO: QBO remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type QBOConnectionConfig = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** TODO: Will be handled in another issue */
    realmId: string;

    /** TODO: Will be handled in another issue */
    companyName: string;

    /** Configuration of automatic synchronization from QuickBooks Online to the app */
    autoSync: {
        /** TODO: Will be handled in another issue */
        jobID: string;

        /** Whether changes made in QuickBooks Online should be reflected into the app automatically */
        enabled: boolean;
    };

    /** Whether employees can be invited */
    syncPeople: boolean;

    /** Whether QuickBooks Online items should be imported */
    syncItems: boolean;

    /** TODO: Will be handled in another issue */
    markChecksToBePrinted: boolean;

    reimbursableExpensesExportDestination: QBOReimbursableExportAccountType;
    nonReimbursableExpensesExportDestination: QBONonReimbursableExportAccountType;
    nonReimbursableBillDefaultVendor: string;

    /** Default vendor used as a fallback when a non-reimbursable Credit/Debit card expense has no vendor set on the expense itself. */
    nonReimbursableCreditCardDefaultVendor?: string;

    /** ID of the invoice collection account */
    collectionAccountID?: string;

    /** ID of the bill payment account */
    reimbursementAccountID?: string;

    /** ID of the account cross-border currency conversion costs are charged to. Unset means the cost is not exported. */
    fxExpenseAccount?: string;

    reimbursableExpensesAccount?: Account;
    nonReimbursableExpensesAccount?: Account;

    /** Account that receives the exported invoices */
    receivableAccount?: Account;

    /**
     * Whether a default vendor will be created and applied to all credit card
     * transactions upon import
     */
    autoCreateVendor: boolean;

    /** Whether workspace admins can create new QuickBooks Online vendors from Expensify. Distinct from autoCreateVendor, which auto-creates employee vendor records on export. */
    canCreateVendors?: boolean;

    /** Default vendor ID for travel expenses */
    travelInvoicingVendorID?: string;

    /** Account ID that receives the exported travel payable */
    travelInvoicingPayableAccountID?: string;

    /** TODO: Will be handled in another issue */
    hasChosenAutoSyncOption: boolean;

    /** Whether Quickbooks Online classes should be imported */
    syncClasses: IntegrationEntityMap;

    /** Import mappings keyed by the connected IES entity's custom dimension IDs */
    syncCustomDimensions?: Record<string, typeof CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG | typeof CONST.INTEGRATION_ENTITY_MAP_TYPES.NONE>;

    /** Whether Quickbooks Online customers should be imported */
    syncCustomers: IntegrationEntityMap;

    /** Whether Quickbooks Online locations should be imported */
    syncLocations: IntegrationEntityMap;

    /** TODO: Will be handled in another issue */
    lastConfigurationTime: number;

    syncTax: boolean;

    /** Whether new categories are enabled in chart of accounts */
    enableNewCategories: boolean;

    /** TODO: Will be handled in another issue */
    errors?: OnyxCommon.Errors;

    /** TODO: Will be handled in another issue */
    exportDate: ValueOf<typeof CONST.QUICKBOOKS_EXPORT_DATE>;

    /** Configuration of the export */
    export: {
        /** E-mail of the exporter */
        exporter?: string;
    };

    /** Collections of form field errors */
    errorFields?: OnyxCommon.ErrorFields;

    /** Credentials of the current QBO connection */
    credentials: QBOCredentials;

    /** IES entities authorized for this workspace, keyed by realm ID. */
    entities?: Record<string, IntuitEnterpriseSuiteEntity>;

    /** The accounting Method for NetSuite connection config */
    accountingMethod?: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;
}>;

/**
 * Reimbursable account types exported from QuickBooks Desktop
 */
type QBDReimbursableExportAccountType = ValueOf<typeof CONST.QUICKBOOKS_DESKTOP_REIMBURSABLE_ACCOUNT_TYPE>;

/**
 * Non reimbursable account types exported from QuickBooks Desktop
 */
type QBDNonReimbursableExportAccountType = ValueOf<typeof CONST.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_EXPORT_ACCOUNT_TYPE>;

/** Xero bill status values
 *
 * TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type BillStatusValues = 'DRAFT' | 'AWT_APPROVAL' | 'AWT_PAYMENT';

/** Xero expense status values
 *
 *  TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type ExpenseTypesValues = 'BILL' | 'BANK_TRANSACTION' | 'SALES_INVOICE' | 'NOTHING';

/** Xero bill date values
 *
 *  TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type BillDateValues = 'REPORT_SUBMITTED' | 'REPORT_EXPORTED' | 'LAST_EXPENSE';

/**
 * Model of an organization in Xero
 *
 * TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type Tenant = {
    /** ID of the organization */
    id: string;

    /** Name of the organization */
    name: string;

    /** TODO: Will be handled in another issue */
    value: string;
};

/** TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033) */
type XeroTrackingCategory = {
    /** TODO: Will be handled in another issue */
    id: string;

    /** TODO: Will be handled in another issue */
    name: string;
};

/** Xero supplier contact imported into the workspace. */
type XeroContact = {
    /** Contact ID assigned by Xero */
    id: string;

    /** Display name of the contact */
    name: string;

    /** Contact's email address */
    email: string;
};

/**
 * Data imported from Xero
 *
 * TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type XeroConnectionData = {
    bankAccounts: Account[];

    /** Profit and loss accounts, the only ones a currency conversion cost can be charged to. */
    expenseAccounts?: Account[];

    /** Supplier contacts keyed by their Xero contact ID. Undefined until Integration-Server has synced suppliers for the workspace. */
    contacts?: Record<string, XeroContact>;

    /** TODO: Will be handled in another issue */
    countryCode: string;

    /** TODO: Will be handled in another issue */
    organisationID: string;

    /** TODO: Will be handled in another issue */
    revenueAccounts: Array<{
        /** TODO: Will be handled in another issue */
        id: string;

        /** TODO: Will be handled in another issue */
        name: string;
    }>;

    /** Collection of organizations */
    tenants: Tenant[];

    /** TODO: Will be handled in another issue */
    trackingCategories: XeroTrackingCategory[];
};

/** TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033) */
type XeroMappingType = {
    /** TODO: Will be handled in another issue */
    customer: string;
} & Record<`trackingCategory_${string}`, string>;

/** Xero auto synchronization configs */
type XeroAutoSyncConfig = {
    /** Whether data should be automatically synched between the app and Xero */
    enabled: boolean;

    /** TODO: Will be handled in another issue */
    jobID: string;
};

/** Xero export configs */
type XeroExportConfig = {
    /** Current bill status */
    billDate: BillDateValues;

    /** TODO: Will be handled in another issue */
    billStatus: {
        purchase: BillStatusValues;
        sales: BillStatusValues;
    };

    /** TODO: Will be handled in another issue */
    billable: ExpenseTypesValues;

    /** The e-mail of the exporter */
    exporter?: string;

    /** TODO: Will be handled in another issue */
    nonReimbursable: ExpenseTypesValues;

    /** TODO: Will be handled in another issue */
    nonReimbursableAccount: string;

    /** TODO: Will be handled in another issue */
    reimbursable: ExpenseTypesValues;

    /** The accounting Method for Xero connection config */
    accountingMethod?: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Account ID that receives the exported travel payable */
    travelInvoicingPayableAccountID?: string;
};

/** TODO: Will be handled in another issue */
type XeroSyncConfig = {
    /** TODO: Will be handled in another issue */
    hasChosenAutoSyncOption: boolean;

    /** TODO: Will be handled in another issue */
    hasChosenSyncReimbursedReportsOption: boolean;

    /** ID of the bank account for Xero invoice collections */
    invoiceCollectionsAccountID: string;

    /** ID of the bank account for Xero bill payment account */
    reimbursementAccountID: string;

    syncReimbursedReports: boolean;
};

/**
 * User configuration for the Xero accounting integration.
 *
 * TODO: Xero remaining comments will be handled here (https://github.com/Expensify/App/issues/43033)
 */
type XeroConnectionConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        autoSync: XeroAutoSyncConfig;

        /** TODO: Will be handled in another issue */
        enableNewCategories: boolean;

        export: XeroExportConfig;

        /** Whether customers should be imported from Xero */
        importCustomers: boolean;

        /** Whether tax rates should be imported from Xero */
        importTaxRates: boolean;

        /** Whether tracking categories should be imported from Xero */
        importTrackingCategories: boolean;

        /** TODO: Will be handled in another issue */
        isConfigured: boolean;

        /** TODO: Will be handled in another issue */
        mappings: XeroMappingType;

        /** TODO: Will be handled in another issue */
        sync: XeroSyncConfig;

        /** ID of Xero organization */
        tenantID: string;

        /** Default supplier contact used as a fallback when a non-reimbursable card transaction has no contact set. */
        defaultVendor?: string;

        /** ID of the account cross-border currency conversion costs are charged to. Unset means the cost is not exported. */
        fxExpenseAccount?: string;

        /** TODO: Will be handled in another issue */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    keyof XeroAutoSyncConfig | keyof XeroExportConfig | keyof XeroSyncConfig | keyof XeroMappingType
>;

/** Data stored about subsidiaries from NetSuite  */
type NetSuiteSubsidiary = {
    /** ID of the subsidiary */
    internalID: string;

    /** Country where subsidiary is present */
    country: string;

    /** Whether the subsidiary is an elimination subsidiary (a special type used to handle intercompany transaction) */
    isElimination: boolean;

    /** Name of the subsidiary */
    name: string;
};

/** NetSuite bank account type values imported by Expensify */
type AccountTypeValues =
    | '_accountsPayable'
    | '_otherCurrentLiability'
    | '_creditCard'
    | '_bank'
    | '_otherCurrentAsset'
    | '_longTermLiability'
    | '_accountsReceivable'
    | '_expense'
    | '_otherExpense'
    | '_costOfGoodsSold';

/** NetSuite Financial account (bank account, debit card, etc) */
type NetSuiteAccount = {
    /** GL code assigned to the financial account */
    // eslint-disable-next-line hosted/naming-convention
    'GL Code'?: string;

    /** Name of the account */
    name: string;

    /** ID assigned to the financial account in NetSuite */
    id: string;

    /** Type of the financial account */
    type: AccountTypeValues;
};

/** NetSuite Tax account */
type NetSuiteTaxAccount = {
    /** Name of the tax account */
    name: string;

    /** ID assigned to the tax account in NetSuite */
    externalID: string;

    /** Country of the tax account */
    country: string;
};

/** NetSuite Vendor Model */
type NetSuiteVendor = {
    /** ID of the vendor in NetSuite */
    id: string;

    /** Name of the vendor */
    name: string;

    /** E-mail of the vendor */
    email: string;
};

/** NetSuite Employee Model */
type NetSuiteEmployee = {
    /** ID of the employee in NetSuite */
    id: string;

    /** Name of the employee */
    name: string;

    /** E-mail of the employee */
    email: string;
};

/** NetSuite Invoice Item Model */
type InvoiceItem = {
    /** ID of the invoice item in NetSuite */
    id: string;

    /** Name of the invoice item */
    name: string;
};

/**
 * NetSuite Custom List data modal
 */
type NetSuiteCustomListSource = {
    /** Internal ID of the custom list in NetSuite */
    id: string;

    name: string;
};

/** Data from the NetSuite accounting integration. */
type NetSuiteConnectionData = {
    /** Collection of the custom lists in the NetSuite account */
    customLists: NetSuiteCustomListSource[];

    /** Collection of the subsidiaries present in the NetSuite account */
    subsidiaryList: NetSuiteSubsidiary[];

    receivableList?: NetSuiteAccount[];
    vendors?: NetSuiteVendor[];
    employees?: NetSuiteEmployee[];
    items?: InvoiceItem[];
    payableList: NetSuiteAccount[];

    /** Expense accounts, the only ones a currency conversion cost can be charged to. */
    expenseAccounts?: NetSuiteAccount[];

    /** Collection of tax accounts */
    taxAccountsList?: NetSuiteTaxAccount[];
};

/** NetSuite mapping values */
type NetSuiteMappingValues = 'NETSUITE_DEFAULT' | 'REPORT_FIELD' | 'TAG';

/** NetSuite invoice item preference values */
type NetSuiteInvoiceItemPreferenceValues = 'create' | 'select';

/** NetSuite export destination values */
type NetSuiteExportDestinationValues = 'CREDIT_CARD_CHARGE' | 'EXPENSE_REPORT' | 'VENDOR_BILL' | 'JOURNAL_ENTRY';

/** NetSuite expense report approval level values */
type NetSuiteExpenseReportApprovalLevels = 'REPORTS_APPROVED_NONE' | 'REPORTS_SUPERVISOR_APPROVED' | 'REPORTS_ACCOUNTING_APPROVED' | 'REPORTS_APPROVED_BOTH';

/** NetSuite vendor bills approval level values */
type NetSuiteVendorBillApprovalLevels = 'VENDOR_BILLS_APPROVED_NONE' | 'VENDOR_BILLS_APPROVAL_PENDING' | 'VENDOR_BILLS_APPROVED';

/** NetSuite journal approval level values */
type NetSuiteJournalApprovalLevels = 'JOURNALS_APPROVED_NONE' | 'JOURNALS_APPROVAL_PENDING' | 'JOURNALS_APPROVED';

/** NetSuite export date values */
type NetSuiteExportDateOptions = 'SUBMITTED' | 'EXPORTED' | 'LAST_EXPENSE';

/** NetSuite journal posting preference values */
type NetSuiteJournalPostingPreferences = 'JOURNALS_POSTING_TOTAL_LINE' | 'JOURNALS_POSTING_INDIVIDUAL_LINE';

/** NetSuite custom segment/records and custom lists mapping values */
type NetSuiteCustomFieldMapping = 'TAG' | 'REPORT_FIELD' | '';

/** The custom form selection options for transactions (any one will be used at most) */
type NetSuiteCustomFormIDOptions = {
    expenseReport?: string;
    vendorBill?: string;
    journalEntry?: string;
    creditCardCharge?: string;
};

/** NetSuite custom list */
type NetSuiteCustomList = {
    /** The name of the custom list in NetSuite */
    listName: string;

    /** The internalID of the custom list in NetSuite */
    internalID: string;

    /** The ID of the transaction form field we'll code the list option onto during Export */
    transactionFieldID: string;

    /** Whether we import this list as a report field or tag */
    mapping: NetSuiteCustomFieldMapping;
};

/** NetSuite custom segments/records */
type NetSuiteCustomSegment = {
    segmentName: string;

    /** The ID of the custom segment in NetSuite */
    internalID: string;

    /** The ID of the transaction form field we'll code this segment onto during Export */
    scriptID: string;

    /** Whether we import this segment as a report field or tag */
    mapping: NetSuiteCustomFieldMapping;
};

/** The custom form ID object */
type NetSuiteCustomFormID = {
    /** The custom form selections for reimbursable transactions */
    reimbursable: NetSuiteCustomFormIDOptions;

    /** The custom form selections for non-reimbursable transactions */
    nonReimbursable: NetSuiteCustomFormIDOptions;

    /** Whether we'll use the custom form selections upon export to NetSuite */
    enabled: boolean;
};

/** Different NetSuite records that can be mapped to either Report Fields or Tags in Expensify */
type NetSuiteSyncOptionsMapping = {
    /** A general type of classification category in NetSuite */
    classes: NetSuiteMappingValues;

    /** A type of classification category in NetSuite linked to projects */
    jobs: NetSuiteMappingValues;

    /** A type of classification category in NetSuite linked to locations */
    locations: NetSuiteMappingValues;

    /** A type of classification category in NetSuite linked to customers */
    customers: NetSuiteMappingValues;

    /** A type of classification category in NetSuite linked to departments within the company */
    departments: NetSuiteMappingValues;
};

/** Configuration options pertaining to sync. This subset of configurations is a legacy object. New configurations should just go directly under the config */
type NetSuiteSyncOptions = {
    /** Different NetSuite records that can be mapped to either Report Fields or Tags in Expensify */
    mapping: NetSuiteSyncOptionsMapping;

    /** Whether we want to import customers into NetSuite from across all subsidiaries */
    crossSubsidiaryCustomers: boolean;

    /** Whether we'll import employee supervisors and set them as managers in the Expensify approval workflow */
    syncApprovalWorkflow: boolean;

    /** Whether we import custom lists from NetSuite */
    syncCustomLists?: boolean;

    /** The approval level we set for an Expense Report record created in NetSuite */
    exportReportsTo: NetSuiteExpenseReportApprovalLevels;

    /** The approval level we set for a Vendor Bill record created in NetSuite */
    exportVendorBillsTo: NetSuiteVendorBillApprovalLevels;

    /** Whether or not we need to set the final approver in this policy via sync */
    setFinalApprover: boolean;

    /** Whether we sync report reimbursement status between Expensify and NetSuite */
    syncReimbursedReports: boolean;

    /** The relevant details of the custom segments we import into Expensify and code onto expenses */
    customSegments?: NetSuiteCustomSegment[];

    /** Whether to import Employees from NetSuite into Expensify */
    syncPeople: boolean;

    /** Whether to enable a new Expense Category into Expensify */
    enableNewCategories?: boolean;

    /** A now unused configuration saying whether a customer had toggled AutoSync yet. */
    hasChosenAutoSyncOption: boolean;

    /** The final approver to be set in the Expensify approval workflow */
    finalApprover: string;

    /** Whether to import tax groups from NetSuite */
    syncTax?: boolean;

    /** Whether to import custom segments from NetSuite */
    syncCustomSegments?: boolean;

    /** The relevant details of the custom lists we import into Expensify and code onto expenses */
    customLists?: NetSuiteCustomList[];

    /** Whether we'll import Expense Categories into Expensify as categories */
    syncCategories: boolean;

    /** A now unused configuration saying whether a customer had toggled syncing reimbursement yet. */
    hasChosenSyncReimbursedReportsOption: boolean;

    /** The approval level we set for a Journal Entry record created in NetSuite */
    exportJournalsTo: NetSuiteJournalApprovalLevels;
};

/** User configuration for the NetSuite accounting integration. */
type NetSuiteConnectionConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        invoiceItemPreference?: NetSuiteInvoiceItemPreferenceValues;

        /** ID of the bank account for NetSuite invoice collections */
        receivableAccount?: string;

        /** ID of the bank account for NetSuite tax posting */
        taxPostingAccount?: string;

        /** Whether we should export to the most recent open period if the current one is closed  */
        exportToNextOpenPeriod: boolean;

        /** Whether non-reimbursable exports are split into one transaction per calendar month */
        splitExportsByPostingPeriod?: boolean;

        /** Whether we will include the original foreign amount of a transaction to NetSuite */
        allowForeignCurrency?: boolean;

        /** Where to export reimbursable expenses */
        reimbursableExpensesExportDestination: NetSuiteExportDestinationValues;

        /** The sub-entity within the NetSuite account for which this policy is connected */
        subsidiary: string;

        /** Configuration options pertaining to sync. This subset of configurations is a legacy object. New configurations should just go directly under the config */
        syncOptions: NetSuiteSyncOptions;

        /** Whether to automatically create employees and vendors upon export in NetSuite if they don't exist */
        autoCreateEntities: boolean;

        /** Whether workspace admins can create new NetSuite vendors from Expensify */
        canCreateVendors?: boolean;

        /** The account to run auto export */
        exporter?: string;

        /** The transaction date to set upon export */
        exportDate?: NetSuiteExportDateOptions;

        /** The type of transaction in NetSuite we export non-reimbursable transactions to */
        nonreimbursableExpensesExportDestination: NetSuiteExportDestinationValues;

        /** Credit account for reimbursable transactions */
        reimbursablePayableAccount: string;

        /** Whether we post Journals as individual separate entries or a single unified entry */
        journalPostingPreference?: NetSuiteJournalPostingPreferences;

        /** The Item record to associate with lines on an invoice created via Expensify */
        invoiceItem?: string;

        /** The internalID of the selected subsidiary in NetSuite */
        subsidiaryID?: string;

        /** The default vendor to use for Transactions in NetSuite */
        defaultVendor?: string;

        /** Pooled NetSuite employee ID used when exporting workspace Guest reports as expense reports or journal entries */
        guestExportPoolEmployee?: string | null;

        /** Pooled NetSuite vendor ID used when exporting workspace Guest reimbursable reports as vendor bills */
        guestExportPoolVendor?: string | null;

        /** Credit card account used when exporting company card expenses as credit card charges */
        creditCardAccount?: string;

        /** Authentication method used for this connection */
        authType?: 'tba' | 'oauth2';

        /** The payable account to use for Expensify Travel expenses when exporting to NetSuite */
        travelInvoicingPayableAccountID?: string;

        /** Whether Travel Billing JEs post as individual entries per expense or a single grouped entry */
        travelInvoicingJournalPostingPreference?: NetSuiteJournalPostingPreferences;

        /** The provincial tax account for tax line items in NetSuite (only for Canadian Subsidiaries) */
        provincialTaxPostingAccount?: string;

        /** The account used for reimbursement in NetSuite */
        reimbursementAccountID?: string;

        /** The account used for approvals in NetSuite */
        approvalAccount: string;

        /** ID of the account cross-border currency conversion costs are charged to. Unset means the cost is not exported. */
        fxExpenseAccount?: string;

        /** Credit account for Non-reimbursables (not applicable to expense report entry) */
        payableAcct: string;

        /** Configurations for customer to set custom forms for which reimbursable and non-reimbursable transactions will export to in NetSuite */
        customFormIDOptions?: NetSuiteCustomFormID;

        /** The account to use for Invoices export to NetSuite */
        collectionAccount?: string;

        /** Whether this account is using the newer version of tax in NetSuite, SuiteTax */
        suiteTaxEnabled?: boolean;

        /** The accounting Method for NetSuite connection config */
        accountingMethod?: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    keyof NetSuiteSyncOptions | keyof NetSuiteCustomFormID | keyof NetSuiteSyncOptionsMapping
>;

/** NetSuite connection model */
type NetSuiteConnection = {
    /** Account ID of the NetSuite Integration */
    accountID: string;

    /** Encrypted tokenID for authenticating to NetSuite */
    tokenID: string;

    /** Config and Data for the NetSuite connection */
    options: {
        /** Data imported from NetSuite */
        data: NetSuiteConnectionData;

        config: NetSuiteConnectionConfig;
    };

    /** Whether the sync connection has been successful */
    verified: boolean;

    /** Date when the connection's last successful sync occurred */
    lastSyncDate: string;

    /** Date when the connection's last failed sync occurred */
    lastErrorSyncDate: string;

    lastSync?: ConnectionLastSync;

    /** Config object used to store autosync settings and authentication type */
    config: OnyxCommon.OnyxValueWithOfflineFeedback<{
        /** NetSuite auto synchronization configs */
        autoSync: {
            /** Whether data should be automatically synched between the app and NetSuite */
            enabled: boolean;

            /** The bedrock job associated with the NetSuite Auto Sync job */
            jobID: string;
        };

        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;

        /** Authentication method used for this connection */
        authType?: 'tba' | 'oauth2';
    }>;

    /** Encrypted token secret for authenticating to NetSuite */
    tokenSecret: string;
};

/** One of the SageIntacctConnectionData object elements */
type SageIntacctDataElement = {
    id: string;
    name: string;
};

/** One of the SageIntacctConnectionData object elements with value */
type SageIntacctDataElementWithValue = SageIntacctDataElement & {
    value: string;
};

/**
 * Connection data for Sage Intacct
 */
type SageIntacctConnectionData = {
    creditCards: SageIntacctDataElement[];
    entities: SageIntacctDataElementWithValue[];
    bankAccounts: SageIntacctDataElement[];

    /** Expense accounts, the only ones a currency conversion cost can be charged to. */
    expenseAccounts?: SageIntacctDataElement[];

    /** Collection of vendors */
    vendors: SageIntacctDataElementWithValue[];
    journals: SageIntacctDataElementWithValue[];
    items: SageIntacctDataElement[];
    taxSolutionIDs: string[];
};

/** Mapping value for Sage Intacct */
type SageIntacctMappingValue = ValueOf<typeof CONST.SAGE_INTACCT_MAPPING_VALUE>;

/** Mapping names for Sage Intacct */
type SageIntacctMappingName = ValueOf<typeof CONST.SAGE_INTACCT_CONFIG.MAPPINGS>;

/**
 * Sage Intacct dimension type
 */
type SageIntacctDimension = {
    /** Name of user defined dimension */
    dimension: string;

    /** Mapping value for user defined dimension */
    mapping: typeof CONST.SAGE_INTACCT_MAPPING_VALUE.TAG | typeof CONST.SAGE_INTACCT_MAPPING_VALUE.REPORT_FIELD;
};

/** Mapping type for Sage Intacct */
type SageIntacctMappingType = {
    /** Whether should sync items for Sage Intacct */
    syncItems: boolean;

    departments: SageIntacctMappingValue;
    classes: SageIntacctMappingValue;
    locations: SageIntacctMappingValue;
    customers: SageIntacctMappingValue;
    projects: SageIntacctMappingValue;

    /** User defined dimension type for Sage Intacct */
    dimensions: SageIntacctDimension[];
};

/** Configuration of automatic synchronization from Sage Intacct to the app */
type SageIntacctAutoSyncConfig = {
    /** Whether changes made in Sage Intacct should be reflected into the app automatically */
    enabled: boolean;
};

/** Sage Intacct sync */
type SageIntacctSyncConfig = {
    /** ID of the bank account for Sage Intacct bill payment account */
    reimbursementAccountID?: string;

    syncReimbursedReports: boolean | string;
};

/** Sage Intacct export configs */
type SageIntacctExportConfig = {
    exportDate: ValueOf<typeof CONST.SAGE_INTACCT_EXPORT_DATE>;

    /** The e-mail of the exporter */
    exporter?: string;

    /** Defines how non-reimbursable expenses are exported */
    nonReimbursable: ValueOf<typeof CONST.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSE_TYPE>;

    /** Account that receives the non-reimbursable expenses */
    nonReimbursableAccount: string;

    /** Default vendor used for credit card transactions of non-reimbursable bill */
    nonReimbursableCreditCardChargeDefaultVendor: string;

    /** Default vendor of non-reimbursable bill */
    nonReimbursableVendor: string;

    /** Defines how reimbursable expenses are exported */
    reimbursable: ValueOf<typeof CONST.SAGE_INTACCT_REIMBURSABLE_EXPENSE_TYPE>;

    /** Default vendor of reimbursable bill */
    reimbursableExpenseReportDefaultVendor: string;

    /** Accounting method for Sage Intacct */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** The payable account to use for Expensify Travel expenses when exporting to Sage Intacct */
    travelInvoicingPayableAccountID?: string;
};

/**
 * Connection config for Sage Intacct
 */
type SageIntacctOfflineStateKeys = keyof SageIntacctMappingType | `dimension_${string}`;

/**
 * Connection config for Sage Intacct
 */
type SageIntacctConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Sage Intacct credentials */
        credentials: {
            /** Sage Intacct companyID */
            companyID: string;

            /** Sage Intacct password */
            password: string;

            /** Sage Intacct userID */
            userID: string;
        };

        mappings: SageIntacctMappingType;

        /** Sage Intacct tax */
        tax: {
            /** Sage Intacct tax solution ID */
            taxSolutionID: string;

            /** Whether should sync tax with Sage Intacct */
            syncTax: boolean;
        };

        export: SageIntacctExportConfig;

        /** Whether employees should be imported from Sage Intacct */
        importEmployees: boolean;

        /** Whether workspace admins can create Sage Intacct vendors from Expensify */
        canCreateVendors?: boolean;

        approvalMode: ValueOf<typeof CONST.SAGE_INTACCT.APPROVAL_MODE.APPROVAL_MANUAL> | null;

        /** Configuration of automatic synchronization from Sage Intacct to the app */
        autoSync: SageIntacctAutoSyncConfig;

        sync: SageIntacctSyncConfig;

        /** Sage Intacct entity */
        entity?: string;

        /** ID of the account cross-border currency conversion costs are charged to. Unset means the cost is not exported. */
        fxExpenseAccount?: string;

        /** Collection of Sage Intacct config errors */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    SageIntacctOfflineStateKeys | keyof SageIntacctSyncConfig | keyof SageIntacctAutoSyncConfig | keyof SageIntacctExportConfig
>;

/** Certinia (FinancialForce) export destination — FFA Payable Invoice vs PSA Expense Report */
type FinancialForceExportDestination = ValueOf<typeof CONST.CERTINIA_EXPORT_DESTINATION>;

/** Certinia export statuses that apply to FFA payable invoices */
type FinancialForceFFAExportStatus = typeof CONST.CERTINIA_EXPORT_STATUS.COMPLETE | typeof CONST.CERTINIA_EXPORT_STATUS.IN_PROGRESS;

/** Certinia export statuses that apply to PSA reports */
type FinancialForceReportExportStatus = ValueOf<typeof CONST.CERTINIA_REPORT_EXPORT_STATUS>;

/** Certinia PSA parent tag mapping mode */
type FinancialForceParentTagMappingMode = ValueOf<typeof CONST.CERTINIA_PARENT_TAG_MAPPING>;

/** Keys on {@link FinancialForceConnectionConfig} tracked for offline pending / error field state */
type FinancialForceOfflineStateKeys = ValueOf<typeof CONST.CERTINIA_CONFIG>;

/** Synced Certinia entity with display name and external ID */
type FinancialForceSyncedEntity = {
    /** Display name of the synced entity */
    name: string;

    /** External ID of the synced entity */
    id: string;
};

/** Data synced from Certinia (parent sync service); arrays may be empty until sync completes */
type FinancialForceConnectionData = {
    /** Salesforce Accounts used as Default Vendor options (FFA); undefined means the sync has not written the list yet */
    vendors?: FinancialForceSyncedEntity[];

    /** Certinia companies (c2g__codaCompany__c); FFA validates presence when applicable */
    companies: FinancialForceSyncedEntity[];

    /** PSA: projects synced for mapping (Release 2) */
    projects?: FinancialForceSyncedEntity[];

    /** PSA: assignments synced for mapping (Release 2) */
    assignments?: FinancialForceSyncedEntity[];

    /** FFA General Ledger expense accounts, offered as the account to book absorbed currency conversion costs to */
    expenseAccounts?: FinancialForceSyncedEntity[];
};

/** Certinia credentials (Salesforce / Certinia org); fields populate as OAuth / sync complete */
type FinancialForceCredentials = {
    /** Salesforce organization ID */
    companyID?: string;

    /** Salesforce enterprise / instance URL */
    enterpriseUrl?: string;

    /** Whether this is a sandbox connection */
    isSandbox?: boolean;
};

/** Certinia import / coding settings */
type FinancialForceCodingConfig = {
    /** Dimension 1 mapping */
    dimension1?: ValueOf<typeof CONST.CERTINIA_MAPPING_VALUE>;

    /** Dimension 2 mapping */
    dimension2?: ValueOf<typeof CONST.CERTINIA_MAPPING_VALUE>;

    /** Dimension 3 mapping */
    dimension3?: ValueOf<typeof CONST.CERTINIA_MAPPING_VALUE>;

    /** Dimension 4 mapping */
    dimension4?: ValueOf<typeof CONST.CERTINIA_MAPPING_VALUE>;

    syncTax?: boolean;

    /** PSA: how parent tags map to projects / assignments */
    parentTagMapping?: FinancialForceParentTagMappingMode;

    /** PSA: sync milestones */
    syncMilestones?: boolean;
};

/** Certinia export settings (FFA and PSA) */
type FinancialForceExportConfig = {
    /** FFA / PSA: reimbursable expenses destination */
    reimbursable?: FinancialForceExportDestination;

    /** FFA / PSA: non-reimbursable expenses destination */
    nonReimbursable?: FinancialForceExportDestination;

    /** Payable invoice / expense report export status. */
    exportStatus?: ValueOf<typeof CONST.CERTINIA_EXPORT_STATUS> | FinancialForceReportExportStatus;

    /** Date basis for export */
    exportDate?: ValueOf<typeof CONST.CERTINIA_EXPORT_DATE>;

    /** Preferred exporter email */
    exporter?: string;

    /** FFA: default vendor Salesforce Account ID */
    vendorAccount?: string;

    /** PSA / SRP: company ID for export */
    companyID?: string;
};

/** Certinia auto-sync */
type FinancialForceAutoSyncConfig = {
    /** Whether daily auto-sync is enabled */
    enabled: boolean;
};

/** Certinia advanced settings */
type FinancialForceAdvancedConfig = {
    /** When a Payable Invoice is paid in FFA, mark the Expensify report reimbursed */
    syncReimbursedReports: boolean;

    /** PSA: default whether tax is non-billable */
    taxNonBillable?: boolean;

    /** PSA: export in foreign currency */
    exportForeignCurrency?: boolean;
};

/** Certinia (FinancialForce) connection config */
type FinancialForceConnectionConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Certinia credentials */
        credentials: FinancialForceCredentials;

        /** True when only PSA is enabled (no FFA) */
        hasPSAOnly?: boolean;

        /** Whether the PSA module is active */
        hasPSA?: boolean;

        /** Whether the connection has been fully set up */
        isConfigured?: boolean;

        /** FFA Accounting Company ID */
        company?: string;

        /** FFA General Ledger Account the currency conversion costs the company absorbs are booked to */
        fxExpenseAccount?: string;

        /** Certinia import / coding settings */
        coding: FinancialForceCodingConfig;

        /** Certinia export settings */
        export: FinancialForceExportConfig;

        /** Certinia auto-sync settings */
        autoSync: FinancialForceAutoSyncConfig;

        /** Certinia advanced settings */
        advanced: FinancialForceAdvancedConfig;

        /** Collection of errors coming from the backend */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors */
        errorFields?: OnyxCommon.ErrorFields;
    },
    FinancialForceOfflineStateKeys
>;

/**
 * Supported subsidiary types in Rillet.
 */
type RilletSubsidiaryType = 'LEGAL_ENTITY';

/**
 * A subsidiary (legal entity) configured in Rillet.
 */
type RilletSubsidiary = {
    /** Unique identifier for the subsidiary. */
    id: string;

    /** Display or trade name of the subsidiary. */
    tradeName: string;

    /** Base accounting currency for the subsidiary (ISO currency code). */
    currency: string;

    /** Time zone used by the subsidiary. */
    timezone: string;

    type: RilletSubsidiaryType;
};

/**
 * Supported account statuses in Rillet.
 */
type RilletAccountStatus = ValueOf<typeof CONST.RILLET_ACCOUNT_STATUS>;

/**
 * Supported chart of account categories in Rillet.
 */
type RilletAccountType = ValueOf<typeof CONST.RILLET_ACCOUNT_TYPE>;

/**
 * A chart of accounts entry in Rillet.
 */
type RilletAccount = {
    /** Unique identifier for the account. */
    id: string;

    /** Account code used in the chart of accounts. */
    code: string;

    /** Human-readable account name. */
    name: string;

    /** High-level account classification. */
    type: RilletAccountType;

    /** More specific account classification defined in Rillet. */
    subtype: string;

    status: RilletAccountStatus;

    /** Whether the account is used for intercompany transactions. */
    intercompany: boolean;

    /** Timestamp of the most recent update. */
    updatedAt: string;
};

/**
 * A selectable value belonging to a custom field.
 */
type RilletFieldValue = {
    id: string;
    name: string;
    deactivated: boolean;
};

/**
 * A custom accounting field available in Rillet.
 */
type RilletField = {
    id: string;
    name: string;

    /** Available values that can be assigned to the field. */
    values: RilletFieldValue[];

    /** Timestamp of the most recent update. */
    updatedAt: string;
};

/**
 * A tax rate configured in Rillet.
 */
type RilletTaxRate = {
    /** Unique identifier for the tax rate. */
    id: string;

    /** Tax code used for accounting purposes. */
    code: string;

    /** Country where the tax rate applies. */
    country: string;

    /** Description of the tax rate. */
    description: string;

    /** Tax percentage represented as a string value. */
    percentage: string;
};

/**
 * A vendor or supplier configured in Rillet.
 */
type RilletVendor = {
    /** Unique identifier for the vendor. */
    id: string;

    /** Vendor display name. */
    name: string;

    /** Vendor contact email address. */
    email?: string;

    /** Associated accounts payable account code. */
    accountCode?: string;

    /** Timestamp of the most recent update. */
    updatedAt: string;
};

/**
 * Supported bank account statuses in Rillet.
 */
type RilletBankAccountStatus = 'ACTIVE' | 'INACTIVE';

/**
 * A bank account configured in Rillet.
 */
type RilletBankAccount = {
    /** Unique identifier for the bank account. */
    id: string;

    /** Display name of the bank account. */
    name: string;

    /** Currency of the bank account (ISO currency code). */
    currency: string;

    /** Name of the financial institution. */
    bankName: string;

    /** Identifier of the associated subsidiary, if applicable. */
    subsidiaryID?: string;

    /** Associated general ledger account code, if applicable. */
    accountCode?: string;

    status: RilletBankAccountStatus;
};

/**
 * Cached reference data retrieved from Rillet and used for configuration.
 */
type RilletConnectionData = {
    subsidiaries?: RilletSubsidiary[];
    accounts?: RilletAccount[];
    fields?: RilletField[];
    taxRates?: RilletTaxRate[];
    vendors?: RilletVendor[];
    bankAccounts?: RilletBankAccount[];
};

/**
 * Coding configuration used when exporting data to Rillet.
 */
type RilletCoding = {
    /**
     * Mapping of Rillet field IDs to their configured mapping behavior.
     */
    fieldMappings?: Record<string, ValueOf<typeof CONST.RILLET_MAPPING_VALUE>>;

    /** Whether tax rates should be synchronized from Rillet. */
    syncTaxRates: boolean;
};

/** Offline feedback key for field mapping */
type RilletCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.RILLET_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Offline feedback keys for `RilletCoding`
 */
type RilletCodingOfflineFeedbackKeys = keyof Omit<RilletCoding, 'fieldMappings'> | RilletCodingFieldMappingsOfflineFeedbackKey;

/**
 * Available dates that can be used as the export date.
 */
type RilletExportDate = ValueOf<typeof CONST.RILLET_EXPORT_DATE>;

/**
 * Export strategy for reimbursable expenses.
 */
type RilletExportReimbursable = ValueOf<typeof CONST.RILLET_EXPORT_REIMBURSABLE>;

/**
 * Export strategy for non-reimbursable expenses.
 */
type RilletExportNonReimbursable = ValueOf<typeof CONST.RILLET_EXPORT_NON_REIMBURSABLE>;

/**
 * Export configuration for sending accounting data to Rillet.
 */
type RilletExport = {
    /** Identifier of the export implementation to use. */
    exporter: string;

    /** Date source used when generating exported transactions. */
    exportDate: RilletExportDate;

    /** Export behavior for reimbursable expenses. */
    reimbursable: RilletExportReimbursable;

    /** Export behavior for non-reimbursable expenses. */
    nonReimbursable: RilletExportNonReimbursable;

    /** Account code where reimbursements land (applicable if `reimbursable` type is REIMBURSEMENT). */
    reimbursementAccountCode: string;

    /** Default vendor to associate with exported transactions. */
    defaultVendorID: string;

    /** Credit card liability account code. */
    creditCardAccountCode: string;

    /**
     * Whether card transactions should be exported to multiple
     * accounts based on card program mappings.
     */
    exportToMultipleAccounts: boolean;

    /**
     * Mapping of card program identifiers to account codes.
     */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Accounting method used during export. */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Whether missing submitter vendors are automatically created in Rillet during export. */
    autoCreateVendor: boolean;
};

/** Offline feedback key for card program account */
type RilletExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.RILLET_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `RilletCoding`
 */
type RilletExportOfflineFeedbackKeys = keyof Omit<RilletExport, 'cardProgramAccounts'> | RilletExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for Rillet.
 */
type RilletAutoSync = {
    /** Whether automatic synchronization is enabled. */
    enabled: boolean;
};

/** Key the backend stores a UK/EU settlement stream under, made of the card program and the currency. */
type RilletSettlementStreamKey = ValueOf<typeof CONST.RILLET_SETTLEMENT_STREAM>;

/** Currency a UK/EU settlement stream settles in. */
type RilletSettlementStreamCurrency = keyof typeof CONST.RILLET_SETTLEMENT_STREAM;

/**
 * Settings of one UK/EU Expensify Card settlement stream in Rillet.
 */
type RilletSettlementStream = {
    /** Whether the stream's settlements are synced. The backend only accepts true once a bank account is selected. */
    enabled?: boolean;

    /** Bank account the stream's settlements are booked against. It must be in the stream's currency. */
    bankAccountID?: string;
};

/**
 * Synchronization settings for importing and updating data in Rillet.
 */
type RilletSync = {
    /** Whether reimbursed expense reports should be synchronized. */
    syncReimbursedReports: boolean;

    /** Account code used for bill payment transactions. */
    billPaymentAccountCode: string;

    /** Expense account code the company-paid currency conversion cost is booked to. Unset means the cost is not exported. */
    fxExpenseAccountCode?: string;

    /** Whether Expensify Card settlement transactions should be synchronized. */
    syncExpensifyCardSettlements: boolean;

    /** Bank account used for Expensify Card settlements. */
    settlementsBankAccountID: string;

    /** Whether travel billing settlement transactions should be synchronized. */
    syncTravelInvoicingSettlements: boolean;

    /** Bank account used for travel billing settlements. */
    travelInvoicingSettlementsBankAccountID: string;

    /** UK/EU Expensify Card settlement streams. US settlements use syncExpensifyCardSettlements and settlementsBankAccountID. */
    settlementStreams?: Partial<Record<RilletSettlementStreamKey, RilletSettlementStream>>;
};

/** Offline feedback key for one setting of a Rillet settlement stream */
type RilletSettlementStreamOfflineFeedbackKey = `${typeof CONST.RILLET_CONFIG.SETTLEMENT_STREAM_PREFIX}${RilletSettlementStreamKey}_${keyof RilletSettlementStream}`;

/**
 * Connection config for Rillet
 */
type RilletConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The internalID of the selected subsidiary in Rillet */
        subsidiaryID: string;

        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether to enable a new Expense Category into Expensify */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: RilletCoding;

        /** Export settings */
        export?: RilletExport;

        /** Auto-sync settings */
        autoSync?: RilletAutoSync;

        /** Sync settings */
        sync?: RilletSync;

        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    RilletCodingOfflineFeedbackKeys | RilletExportOfflineFeedbackKeys | keyof RilletAutoSync | keyof Omit<RilletSync, 'settlementStreams'> | RilletSettlementStreamOfflineFeedbackKey
>;

/**
 * Company retrieved from DualEntry.
 */
type DualEntryCompany = {
    /** Unique identifier of the company. */
    id: string;

    /** Name of the company. */
    name: string;

    /** Currency used by the company. */
    currency: string;

    /** Unique identifier of the parent company, if applicable. */
    parentCompanyID?: string;

    /** Whether the company is active. */
    isActive: boolean;

    /** Whether the company is used for elimination entries. */
    isElimination: boolean;
};

/**
 * Account retrieved from DualEntry.
 */
type DualEntryAccount = {
    /** Unique identifier of the account. */
    id: string;

    /** Account number. */
    number: string;

    /** Name of the account. */
    name: string;

    accountType: string;

    /** Currency associated with the account. */
    currency?: string;

    /** Whether the account is active. */
    isActive: boolean;

    /** Date and time when the account was last updated. */
    updatedAt: string;
};

/**
 * Classification value retrieved from DualEntry.
 */
type DualEntryClassificationValue = {
    /** Unique identifier of the classification value. */
    id: string;

    /** Name of the classification value. */
    name: string;

    /** Whether the classification value is deactivated. */
    deactivated: boolean;
};

/**
 * Classification retrieved from DualEntry.
 */
type DualEntryClassification = {
    /** Unique identifier of the classification. */
    id: string;

    /** Name of the classification. */
    name: string;

    /** Whether the classification is active. */
    isActive: boolean;

    /** Record types for which the classification is required. */
    requiredForRecords: string[];

    values: DualEntryClassificationValue[];
};

/**
 * Tax type supported by DualEntry.
 */
type DualEntryTaxType = ValueOf<typeof CONST.DUALENTRY_TAX_TYPE>;

/**
 * Tax rate retrieved from DualEntry.
 */
type DualEntryTaxRate = {
    /** Unique identifier of the tax rate. */
    id: string;

    /** Code used to identify the tax rate. */
    code: string;

    /** Country associated with the tax rate. */
    country: string;

    /** Description of the tax rate. */
    description?: string;

    /** Tax percentage applied by the tax rate. */
    percentage: string;

    /** Type of tax represented by the tax rate. */
    taxType: DualEntryTaxType;
};

/**
 * Vendor retrieved from DualEntry.
 */
type DualEntryVendor = {
    /** Unique identifier of the vendor. */
    id: string;

    /** Name of the vendor. */
    name: string;

    /** Unique identifier of the company associated with the vendor. */
    companyID?: string;

    /** Email address associated with the vendor. */
    email?: string;

    /** Whether the vendor is active. */
    isActive: boolean;
};

/**
 * Connection data retrieved from DualEntry.
 */
type DualEntryConnectionData = {
    companies?: DualEntryCompany[];
    accounts?: DualEntryAccount[];
    classifications?: DualEntryClassification[];
    taxRates?: DualEntryTaxRate[];
    vendors?: DualEntryVendor[];

    /** Mapping of settlement identifiers to their corresponding bank transfer identifiers. */
    settlementBankTransferIDs?: Record<string, string>;

    /** Mapping of travel settlement identifiers to their corresponding journal entry identifiers. */
    travelSettlementJournalEntryIDs?: Record<string, string>;

    settlementSyncStartEntryID?: number;
    travelSettlementSyncStartEntryID?: number;
};

/**
 * Coding configuration used when exporting data to DualEntry.
 */
type DualEntryCoding = {
    /**
     * Mapping of DualEntry field IDs to their configured mapping behavior.
     */
    fieldMappings?: Record<string, ValueOf<typeof CONST.DUALENTRY_MAPPING_VALUE>>;

    /** Whether tax rates should be synchronized from DualEntry. */
    syncTaxRates: boolean;
};

/** Offline feedback key for field mapping */
type DualEntryCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.DUALENTRY_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Offline feedback keys for `DualEntryCoding`
 */
type DualEntryCodingOfflineFeedbackKeys = keyof Omit<DualEntryCoding, 'fieldMappings'> | DualEntryCodingFieldMappingsOfflineFeedbackKey;

/**
 * Available dates that can be used as the export date.
 */
type DualEntryExportDate = ValueOf<typeof CONST.DUALENTRY_EXPORT_DATE>;

/**
 * Export strategy for reimbursable expenses.
 */
type DualEntryExportReimbursable = ValueOf<typeof CONST.DUALENTRY_EXPORT_REIMBURSABLE>;

/**
 * Export strategy for company card expenses.
 */
type DualEntryExportNonReimbursable = ValueOf<typeof CONST.DUALENTRY_EXPORT_NON_REIMBURSABLE>;

/**
 * Export configuration for sending accounting data to DualEntry.
 */
type DualEntryExport = {
    /** Identifier of the export implementation to use. */
    exporter: string;

    /** Date source used when generating exported transactions. */
    exportDate: DualEntryExportDate;

    /** Export behavior for reimbursable expenses. */
    reimbursable: DualEntryExportReimbursable;

    /** Export behavior for company card expenses. */
    nonReimbursable: DualEntryExportNonReimbursable;

    /** Account used when exporting company card expenses. */
    creditCardAccountID: string;

    /**
     * Whether card transactions should be exported to multiple
     * accounts based on card program mappings.
     */
    exportToMultipleAccounts: boolean;

    /**
     * Mapping of card program identifiers to account codes.
     */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Default vendor used when exporting transactions. */
    defaultVendorID: string;

    /** Payable account used when exporting travel billings. */
    travelInvoicingPayableAccountID: string;

    /** Accounting method used during export. */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Whether missing submitter vendors are automatically created in DualEntry during export. */
    autoCreateVendor: boolean;
};

/** Offline feedback key for card program account */
type DualEntryExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.DUALENTRY_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `DualEntryExport`
 */
type DualEntryExportOfflineFeedbackKeys = keyof Omit<DualEntryExport, 'cardProgramAccounts'> | DualEntryExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for DualEntry.
 */
type DualEntryAutoSync = {
    /** Whether automatic synchronization is enabled. */
    enabled: boolean;

    /** Unique identifier of the automatic synchronization job. */
    jobID?: string | null;
};

/** Accounting integrations that support UK/EU Expensify Card settlement streams. */
type SettlementStreamConnectionName = typeof CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE | typeof CONST.POLICY.CONNECTIONS.NAME.DUALENTRY;

/** Key the backend stores a UK/EU settlement stream under, made of the card program and the currency. */
type SettlementStreamKey = ValueOf<typeof CONST.ACCOUNTING_SETTLEMENT_STREAM>;

/** Currency a UK/EU settlement stream settles in. */
type SettlementStreamCurrency = keyof typeof CONST.ACCOUNTING_SETTLEMENT_STREAM;

/** The two account settings of a settlement stream that an admin picks from the connected accounts. */
type SettlementStreamAccountSetting = typeof CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.BANK_ACCOUNT_ID | typeof CONST.ACCOUNTING_SETTLEMENT_STREAM_SETTING.CARD_ACCOUNT_ID;

/**
 * Settings of one UK/EU Expensify Card settlement stream.
 */
type SettlementStream = {
    /** Whether the stream's settlements are synced. The backend only accepts true once both accounts are selected. */
    enabled?: boolean;

    /** Bank account the stream's settlements are paid from. It must be in the stream's currency. */
    bankAccountID?: string;

    /** Account that tracks the Expensify Card balance the stream's settlements clear. It must be in the stream's currency. */
    cardAccountID?: string;
};

/**
 * Synchronization settings for importing and updating data in DualEntry.
 */
type DualEntrySync = {
    /** Whether reimbursed expense reports should be synchronized. */
    syncReimbursedReports: boolean;

    /** Account code used for bill payment transactions. */
    billPaymentAccountID: string;

    /** Expense account the company-paid currency conversion cost is booked to. Unset means the cost is not exported. */
    fxExpenseAccountID?: string;

    /** Whether Expensify Card settlement transactions should be synchronized. */
    syncExpensifyCardSettlements: boolean;

    /** Bank account used for Expensify Card settlements. */
    settlementsBankAccountID: string;

    /** Whether travel billing settlement transactions should be synchronized. */
    syncTravelInvoicingSettlements: boolean;

    /** Bank account used for travel billing settlements. */
    travelInvoicingSettlementsBankAccountID: string;

    /** UK/EU Expensify Card settlement streams. US settlements use syncExpensifyCardSettlements and settlementsBankAccountID. */
    settlementStreams?: Partial<Record<SettlementStreamKey, SettlementStream>>;
};

/** Offline feedback key for one setting of a settlement stream */
type SettlementStreamOfflineFeedbackKey = `${typeof CONST.ACCOUNTING_SETTLEMENT_STREAM_PREFIX}${SettlementStreamKey}_${keyof SettlementStream}`;

/**
 * Connection config for DualEntry.
 */
type DualEntryConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The internalID of the selected company in DualEntry */
        subsidiaryID: string;

        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether to enable a new Expense Category into Expensify */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: DualEntryCoding;

        /** Export settings */
        export?: DualEntryExport;

        /** Auto-sync settings */
        autoSync?: DualEntryAutoSync;

        /** Sync settings */
        sync?: DualEntrySync;

        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    DualEntryCodingOfflineFeedbackKeys | DualEntryExportOfflineFeedbackKeys | keyof DualEntryAutoSync | keyof Omit<DualEntrySync, 'settlementStreams'> | SettlementStreamOfflineFeedbackKey
>;

/**
 * A subsidiary (entity) configured in Campfire.
 */
type CampfireSubsidiary = {
    /** Unique identifier of the subsidiary. */
    id: string;

    /** Name of the account. */
    name: string;

    /** Currency associated with the account. */
    currency: string;
};

/**
 * Available account types.
 */
type CampfireAccountType = ValueOf<typeof CONST.CAMPFIRE_ACCOUNT_TYPE>;

/**
 * Available account subtypes.
 */
type CampfireAccountSubType = ValueOf<typeof CONST.CAMPFIRE_ACCOUNT_SUBTYPE>;

/**
 * Account retrieved from Campfire.
 */
type CampfireAccount = {
    /** Unique identifier of the account. */
    id: string;

    /** Account number. */
    number?: string;

    /** Name of the account. */
    name: string;

    /** Type of the account. */
    accountType: CampfireAccountType;

    /** Subtype of the account. */
    accountSubtype: CampfireAccountSubType;

    /** Currency associated with the account. */
    currency?: string;

    /** Whether the account is active. */
    isActive: boolean;
};

/**
 * Field retrieved from Campfire.
 */
type CampfireField = {
    /** Unique identifier of the field. */
    id: string;

    /** Name of the field. */
    name: string;
};

/**
 * Available vendor types.
 */
type CampfireVendorType = ValueOf<typeof CONST.CAMPFIRE_VENDOR_TYPE>;

/**
 * Vendor retrieved from Campfire.
 */
type CampfireVendor = {
    /** Unique identifier of the vendor. */
    id: string;

    /** Name of the vendor. */
    name: string;

    /** Email address associated with the vendor. */
    email?: string;

    /** Type of the vendor. */
    vendorType: CampfireVendorType;

    /** Whether the vendor is active. */
    isActive: boolean;
};

/**
 * Tax rate line retrieved from Campfire.
 */
type CampfireTaxRateLine = {
    /** Value of the tax rate. */
    rate: string;

    /** Tax account ID. */
    taxAccountID?: string;

    /** Whether to use expense account itself instead of taxAccountID */
    useExpenseAccount: boolean;
};

/**
 * Tax rate retrieved from Campfire.
 */
type CampfireTaxRate = {
    /** Unique identifier of the tax rate. */
    id: string;

    /** Name of the tax rate. */
    name: string;

    /** Value of the tax rate. */
    rate: string;

    /** Code used to identify the tax rate. */
    code?: string;

    /**
     *  A rate is made of lines, and each line says where its share of the tax goes:
     *  a named tax account, or the expense account itself when useExpenseAccount is set.
     */
    lines: CampfireTaxRateLine[];
};

/**
 * Connection data retrieved from Campfire.
 */
type CampfireConnectionData = {
    /** Collection of eligible subsidiaries in Campfire. */
    subsidiaries?: CampfireSubsidiary[];

    /** Accounts available in Campfire. */
    accounts?: CampfireAccount[];

    /** Custom dimension groups available in Campfire. */
    fields?: CampfireField[];

    /** Vendors available in Campfire. */
    vendors?: CampfireVendor[];

    /** Mapping of settlement identifiers to their corresponding journal entry identifiers. */
    settlementJournalEntryIDs?: Record<string, string>;

    /** Mapping of travel settlement identifiers to their corresponding journal entry identifiers. */
    travelSettlementJournalEntryIDs?: Record<string, string>;

    /** Entry identifier from which settlement synchronization should start. */
    settlementSyncStartEntryID?: number;

    /** Entry identifier from which travel settlement synchronization should start. */
    travelSettlementSyncStartEntryID?: number;

    /** Tax rates available in Campfire. */
    taxRates?: CampfireTaxRate[];
};

/**
 * Coding configuration used when exporting data to Campfire.
 */
type CampfireCoding = {
    /**
     * Mapping of Campfire field IDs to their configured mapping behavior.
     */
    fieldMappings?: Record<string, ValueOf<typeof CONST.CAMPFIRE_MAPPING_VALUE>>;

    /** Whether tax rates should be synchronized from Campfire. */
    syncTaxRates: boolean;
};

/** Offline feedback key for field mapping */
type CampfireCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.CAMPFIRE_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Offline feedback keys for `CampfireCoding`
 */
type CampfireCodingOfflineFeedbackKeys = keyof Omit<CampfireCoding, 'fieldMappings'> | CampfireCodingFieldMappingsOfflineFeedbackKey;

/**
 * Available dates that can be used as the export date.
 */
type CampfireExportDate = ValueOf<typeof CONST.CAMPFIRE_EXPORT_DATE>;

/**
 * Export strategy for reimbursable expenses.
 */
type CampfireExportReimbursable = ValueOf<typeof CONST.CAMPFIRE_EXPORT_REIMBURSABLE>;

/**
 * Export strategy for company card expenses.
 */
type CampfireExportNonReimbursable = ValueOf<typeof CONST.CAMPFIRE_EXPORT_NON_REIMBURSABLE>;

/**
 * Export configuration for sending accounting data to Campfire.
 */
type CampfireExport = {
    /** Identifier of the export implementation to use. */
    exporter: string;

    /** Date source used when generating exported transactions. */
    exportDate: CampfireExportDate;

    /** Export behavior for reimbursable expenses. */
    reimbursable: CampfireExportReimbursable;

    /** Export behavior for company card expenses. */
    nonReimbursable: CampfireExportNonReimbursable;

    /** Account used when exporting company card expenses. */
    creditCardAccountID: string;

    /**
     * Whether card transactions should be exported to multiple
     * accounts based on card program mappings.
     */
    exportToMultipleAccounts: boolean;

    /**
     * Mapping of card program identifiers to account codes.
     */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Default vendor used when exporting transactions. */
    defaultVendorID: string;

    /** Payable account used when exporting travel billings. */
    travelInvoicingPayableAccountID: string;

    /** Accounting method used during export. */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Whether missing submitter vendors are automatically created in Campfire during export. */
    autoCreateVendor: boolean;
};

/** Offline feedback key for card program account */
type CampfireExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.CAMPFIRE_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `CampfireExport`
 */
type CampfireExportOfflineFeedbackKeys = keyof Omit<CampfireExport, 'cardProgramAccounts'> | CampfireExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for Campfire.
 */
type CampfireAutoSync = {
    /** Whether automatic synchronization is enabled. */
    enabled: boolean;

    /** Unique identifier of the automatic synchronization job. */
    jobID?: string | null;
};

/**
 * Synchronization settings for importing and updating data in Campfire.
 */
type CampfireSync = {
    /** Whether reimbursed expense reports should be synchronized. */
    syncReimbursedReports: boolean;

    /** Account code used for bill payment transactions. */
    billPaymentAccountID: string;

    /** Whether Expensify Card settlement transactions should be synchronized. */
    syncExpensifyCardSettlements: boolean;

    /** Bank account used for Expensify Card settlements. */
    settlementsBankAccountID: string;

    /** Whether travel billing settlement transactions should be synchronized. */
    syncTravelInvoicingSettlements: boolean;

    /** Bank account used for travel billing settlements. */
    travelInvoicingSettlementsBankAccountID: string;

    /** UK/EU Expensify Card settlement streams. US settlements use syncExpensifyCardSettlements and settlementsBankAccountID. */
    settlementStreams?: Partial<Record<SettlementStreamKey, SettlementStream>>;
};

/**
 * Connection config for Campfire.
 */
type CampfireConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The internalID of the selected company in Campfire */
        subsidiaryID: string;

        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether to enable a new Expense Category into Expensify */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: CampfireCoding;

        /** Export settings */
        export?: CampfireExport;

        /** Auto-sync settings */
        autoSync?: CampfireAutoSync;

        /** Sync settings */
        sync?: CampfireSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    CampfireCodingOfflineFeedbackKeys | CampfireExportOfflineFeedbackKeys | keyof CampfireAutoSync | keyof Omit<CampfireSync, 'settlementStreams'> | SettlementStreamOfflineFeedbackKey
>;

/**
 * The Digits company the connection is authorized for. A Digits sign-in covers exactly one company.
 */
type DigitsCompany = {
    /** Unique identifier of the company. */
    id: string;

    /** Name of the company. */
    name: string;

    /** Currency the company operates in. Digits only supports USD companies. */
    currency: string;
};

/**
 * Chart of accounts entry retrieved from Digits.
 */
type DigitsAccount = {
    /** Unique identifier of the account. */
    id: string;

    /** Name of the account. */
    name: string;

    /** Account number shown in Digits, imported as the GL code. */
    displayNumber?: string;

    /** Unique identifier of the parent account. */
    parentID?: string;

    /** Type of the account, as the Digits API names it. */
    type: string;

    /** Subtype of the account. Account pickers filter on the values in `CONST.DIGITS_ACCOUNT_SUBTYPE`. */
    subtype: string;

    /** Whether the account is active. */
    isActive: boolean;
};

/**
 * Vendor retrieved from Digits.
 */
type DigitsVendor = {
    /** The vendor's Digits external ID, serialized as a JSON string of its issuer and ID. */
    id: string;

    /** Name of the vendor. */
    name: string;

    /** Email address associated with the vendor. */
    email?: string;

    /** Roles Digits derived from the vendor's ledger activity. A vendor without activity has none yet. */
    roles: string[];
};

/**
 * Connection data retrieved from Digits.
 */
type DigitsConnectionData = {
    /** The company the connection is authorized for. */
    company?: DigitsCompany;

    /** Accounts available in Digits. */
    accounts?: DigitsAccount[];

    /** Vendors available in Digits. */
    vendors?: DigitsVendor[];
};

/**
 * Digits dimensions that can be mapped to Expensify tags.
 */
type DigitsField = ValueOf<typeof CONST.DIGITS_FIELD>;

/**
 * Coding configuration used when importing data from Digits.
 */
type DigitsCoding = {
    /** Mapping of Digits dimensions to their configured mapping behavior. */
    fieldMappings?: Partial<Record<DigitsField, ValueOf<typeof CONST.DIGITS_MAPPING_VALUE>>>;
};

/** Offline feedback key for field mapping */
type DigitsCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.DIGITS_CONFIG.FIELD_MAPPING_PREFIX}${DigitsField}`;

/**
 * Available dates that can be used as the export date.
 */
type DigitsExportDate = ValueOf<typeof CONST.DIGITS_EXPORT_DATE>;

/**
 * Export strategy for reimbursable expenses.
 */
type DigitsExportReimbursable = ValueOf<typeof CONST.DIGITS_EXPORT_REIMBURSABLE>;

/**
 * Export strategy for company card expenses.
 */
type DigitsExportNonReimbursable = ValueOf<typeof CONST.DIGITS_EXPORT_NON_REIMBURSABLE>;

/**
 * Export configuration for sending accounting data to Digits.
 */
type DigitsExport = {
    /** Identifier of the export implementation to use. */
    exporter: string;

    /** Date source used when generating exported transactions. */
    exportDate: DigitsExportDate;

    /** Export behavior for reimbursable expenses. */
    reimbursable: DigitsExportReimbursable;

    /** Export behavior for company card expenses. */
    nonReimbursable: DigitsExportNonReimbursable;

    /** Account used when exporting company card expenses. */
    creditCardAccountID: string;

    /**
     * Whether card transactions should be exported to multiple
     * accounts based on card program mappings.
     */
    exportToMultipleAccounts: boolean;

    /**
     * Mapping of card program identifiers to account IDs.
     */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Default vendor used when exporting transactions. */
    defaultVendorID: string;

    /** Payable account used when exporting travel billings. */
    travelInvoicingPayableAccountID: string;

    /** Accounting method used during export. */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;
};

/** Offline feedback key for card program account */
type DigitsExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.DIGITS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `DigitsExport`
 */
type DigitsExportOfflineFeedbackKeys = keyof Omit<DigitsExport, 'cardProgramAccounts'> | DigitsExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for Digits.
 */
type DigitsAutoSync = {
    /** Whether automatic synchronization is enabled. */
    enabled: boolean;
};

/**
 * Synchronization settings for importing and updating data in Digits.
 */
type DigitsSync = {
    /** Whether reimbursed expense reports should be synchronized. */
    syncReimbursedReports: boolean;

    /** Account used for bill payment transactions. */
    billPaymentAccountID: string;

    /** Whether Expensify Card settlement transactions should be synchronized. */
    syncExpensifyCardSettlements: boolean;

    /** Bank account used for Expensify Card settlements. */
    settlementsBankAccountID: string;

    /** Whether travel billing settlement transactions should be synchronized. */
    syncTravelInvoicingSettlements: boolean;

    /** Bank account used for travel billing settlements. */
    travelInvoicingSettlementsBankAccountID: string;
};

/**
 * Connection config for Digits. Credentials, the auto-sync job and settlement progress stay on the server.
 */
type DigitsConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether to enable a new Expense Category into Expensify */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: DigitsCoding;

        /** Export settings */
        export?: DigitsExport;

        /** Auto-sync settings */
        autoSync?: DigitsAutoSync;

        /** Sync settings */
        sync?: DigitsSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    DigitsCodingFieldMappingsOfflineFeedbackKey | DigitsExportOfflineFeedbackKeys | keyof DigitsAutoSync | keyof DigitsSync
>;

/**
 * An organization configured in Zoho Books.
 */
type ZohoBooksOrganization = {
    /** Unique identifier of the organization. */
    id: string;

    /** Name of the organization. */
    name: string;

    /** Currency associated with the organization. */
    currency: string;

    /** Multi-location organizations are not supported. The organization selector uses this to show an error. */
    isMultiLocation?: boolean;
};

/**
 * Available account types.
 */
type ZohoBooksAccountType = ValueOf<typeof CONST.ZOHO_BOOKS_ACCOUNT_TYPE>;

/**
 * Account retrieved from Zoho Books.
 */
type ZohoBooksAccount = {
    /** Unique identifier of the account. */
    id: string;

    /** Account number. */
    number?: string;

    /** Name of the account. */
    name: string;

    /** Zoho Books account_type. */
    accountType: ZohoBooksAccountType;

    /** Currency associated with the account. */
    currency?: string;

    /** Whether the account is active. */
    isActive: boolean;
};

/**
 * Bank, cash or credit card account retrieved from Zoho Books, for the company card, bill payment and settlement account pickers.
 */
type ZohoBooksBankAccount = {
    /** Unique identifier of the account. */
    id: string;

    /** Name of the account. */
    name: string;

    /** Zoho Books account type. */
    accountType: ZohoBooksAccountType;

    /** Currency associated with the account. */
    currency?: string;

    /** Whether the account is active. */
    isActive: boolean;
};

/**
 * Reporting tag retrieved from Zoho Books.
 */
type ZohoBooksReportingTag = {
    /** Unique identifier of the reporting tag. */
    id: string;

    /** Name of the reporting tag. */
    name: string;
};

/**
 * Available vendor types.
 */
type ZohoBooksVendorType = ValueOf<typeof CONST.ZOHO_BOOKS_VENDOR_TYPE>;

/**
 * Vendor retrieved from Zoho Books.
 */
type ZohoBooksVendor = {
    /** Unique identifier of the vendor. */
    id: string;

    /** Name of the vendor. */
    name: string;

    /** Email address associated with the vendor. */
    email?: string;

    /** Type of the vendor. */
    vendorType: ZohoBooksVendorType;

    /** Whether the vendor is active. */
    isActive: boolean;
};

/**
 * Tax rate line retrieved from Zoho Books.
 */
type ZohoBooksTaxRateLine = {
    /** Value of the tax rate. */
    rate: string;

    /** Tax account ID. */
    taxAccountID?: string;

    /** Whether to use expense account itself instead of taxAccountID */
    useExpenseAccount: boolean;
};

/**
 * Tax rate retrieved from Zoho Books.
 */
type ZohoBooksTaxRate = {
    /** Unique identifier of the tax rate. */
    id: string;

    /** Name of the tax rate. */
    name: string;

    /** Value of the tax rate. */
    rate: string;

    /** Code used to identify the tax rate. */
    code?: string;

    /**
     *  A rate is made of lines, and each line says where its share of the tax goes:
     *  a named tax account, or the expense account itself when useExpenseAccount is set.
     */
    lines: ZohoBooksTaxRateLine[];
};

/**
 * Connection data retrieved from Zoho Books.
 */
type ZohoBooksConnectionData = {
    /** Collection of eligible organizations in Zoho Books. */
    organizations?: ZohoBooksOrganization[];

    /** Accounts available in Zoho Books. */
    accounts?: ZohoBooksAccount[];

    /** Active bank and credit card accounts that company card expenses can export to. */
    bankAccounts?: ZohoBooksBankAccount[];

    /** Reporting tags available in Zoho Books. */
    reportingTags?: ZohoBooksReportingTag[];

    /** Vendors available in Zoho Books. */
    vendors?: ZohoBooksVendor[];

    /** Mapping of settlement identifiers to their corresponding journal entry identifiers. */
    settlementJournalEntryIDs?: Record<string, string>;

    /** Mapping of travel settlement identifiers to their corresponding journal entry identifiers. */
    travelSettlementJournalEntryIDs?: Record<string, string>;

    /** Entry identifier from which settlement synchronization should start. */
    settlementSyncStartEntryID?: number;

    /** Entry identifier from which travel settlement synchronization should start. */
    travelSettlementSyncStartEntryID?: number;

    /** Tax rates available in Zoho Books. */
    taxRates?: ZohoBooksTaxRate[];
};

/**
 * Coding configuration used when exporting data to Zoho Books.
 */
type ZohoBooksCoding = {
    /**
     * Mapping of Zoho Books reporting tag IDs to their configured mapping behavior.
     */
    fieldMappings?: Record<string, ValueOf<typeof CONST.ZOHO_BOOKS_MAPPING_VALUE>>;

    /** Whether tax rates should be synchronized from Zoho Books. */
    syncTaxRates: boolean;
};

/** Offline feedback key for field mapping */
type ZohoBooksCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.ZOHO_BOOKS_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Offline feedback keys for `ZohoBooksCoding`
 */
type ZohoBooksCodingOfflineFeedbackKeys = keyof Omit<ZohoBooksCoding, 'fieldMappings'> | ZohoBooksCodingFieldMappingsOfflineFeedbackKey;

/**
 * Available dates that can be used as the export date.
 */
type ZohoBooksExportDate = ValueOf<typeof CONST.ZOHO_BOOKS_EXPORT_DATE>;

/**
 * Export strategy for reimbursable expenses.
 */
type ZohoBooksExportReimbursable = ValueOf<typeof CONST.ZOHO_BOOKS_EXPORT_REIMBURSABLE>;

/**
 * Export strategy for company card expenses.
 */
type ZohoBooksExportNonReimbursable = ValueOf<typeof CONST.ZOHO_BOOKS_EXPORT_NON_REIMBURSABLE>;

/**
 * Export configuration for sending accounting data to Zoho Books.
 */
type ZohoBooksExport = {
    /** Identifier of the export implementation to use. */
    exporter: string;

    /** Date source used when generating exported transactions. */
    exportDate: ZohoBooksExportDate;

    /** Export behavior for reimbursable expenses. */
    reimbursable: ZohoBooksExportReimbursable;

    /** Export behavior for company card expenses. */
    nonReimbursable: ZohoBooksExportNonReimbursable;

    /** Account used when exporting company card expenses. */
    creditCardAccountID: string;

    /**
     * Whether card transactions should be exported to multiple
     * accounts based on card program mappings.
     */
    exportToMultipleAccounts: boolean;

    /**
     * Mapping of card program identifiers to account codes.
     */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Default vendor used when exporting transactions. */
    defaultVendorID: string;

    /** Payable account used when exporting travel billings. */
    travelInvoicingPayableAccountID: string;

    /** Accounting method used during export. */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Whether reimbursable exports auto-create missing employee vendors. */
    autoCreateVendor: boolean;
};

/** Offline feedback key for card program account */
type ZohoBooksExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.ZOHO_BOOKS_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `ZohoBooksExport`
 */
type ZohoBooksExportOfflineFeedbackKeys = keyof Omit<ZohoBooksExport, 'cardProgramAccounts'> | ZohoBooksExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for Zoho Books.
 */
type ZohoBooksAutoSync = {
    /** Whether automatic synchronization is enabled. */
    enabled: boolean;

    /** Unique identifier of the automatic synchronization job. */
    jobID?: string | null;
};

/**
 * Synchronization settings for importing and updating data in Zoho Books.
 */
type ZohoBooksSync = {
    /** Whether reimbursed expense reports should be synchronized. */
    syncReimbursedReports: boolean;

    /** Account code used for bill payment transactions. */
    billPaymentAccountID: string;

    /** Whether Expensify Card settlement transactions should be synchronized. */
    syncExpensifyCardSettlements: boolean;

    /** Bank account used for Expensify Card settlements. */
    settlementsBankAccountID: string;

    /** Whether travel billing settlement transactions should be synchronized. */
    syncTravelInvoicingSettlements: boolean;

    /** Bank account used for travel billing settlements. */
    travelInvoicingSettlementsBankAccountID: string;
};

/**
 * Connection config for Zoho Books.
 */
type ZohoBooksConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Selected Zoho Books organization. The backend stores this as subsidiaryID, matching the other connectors. */
        subsidiaryID: string;

        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether to enable a new Expense Category into Expensify */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: ZohoBooksCoding;

        /** Export settings */
        export?: ZohoBooksExport;

        /** Auto-sync settings */
        autoSync?: ZohoBooksAutoSync;

        /** Sync settings */
        sync?: ZohoBooksSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    ZohoBooksCodingOfflineFeedbackKeys | ZohoBooksExportOfflineFeedbackKeys | keyof ZohoBooksAutoSync | keyof ZohoBooksSync
>;

/**
 * A company (legal entity) reachable with the Business Central connection's credentials.
 */
type BusinessCentralCompany = {
    /** Unique identifier of the company */
    id: string;

    /** Internal name of the company */
    name: string;

    /** Name shown to admins when picking a company */
    displayName: string;
};

/**
 * Dimension retrieved from Business Central. Dimensions are imported as tags.
 * Integration-Server caches only the code and the name, which is all the Import page needs to list a row per dimension.
 */
type BusinessCentralDimension = {
    /** Code identifying the dimension, also the key of its entry in `fieldMappings` */
    id: string;

    /** Name of the dimension */
    name: string;
};

/**
 * Vendor retrieved from Business Central.
 */
type BusinessCentralVendor = {
    /** Unique identifier of the vendor */
    id: string;

    /** Vendor number shown in Business Central */
    number: string;

    /** Name of the vendor */
    name: string;

    /** Email address associated with the vendor */
    email: string;

    /** Blocked state reported by Business Central, empty when the vendor is not blocked */
    blocked: string;

    /** Expensify identifier stored on the vendor by the Business Central extension */
    expensifyVendorId: string;

    /** When the vendor was last modified in Business Central */
    lastModifiedDateTime: string;
};

/**
 * Payment method retrieved from Business Central.
 */
type BusinessCentralPaymentMethod = {
    /** Unique identifier of the payment method */
    id: string;

    /** Code identifying the payment method */
    code: string;

    /** Name shown to admins when picking a payment method */
    displayName: string;
};

/**
 * Bank account retrieved from Business Central.
 */
type BusinessCentralBankAccount = {
    /** Unique identifier of the bank account */
    id: string;

    /** Bank account number shown in Business Central */
    number: string;

    /** Name of the bank account */
    name: string;
};

/**
 * Connection data retrieved from Business Central.
 */
type BusinessCentralConnectionData = {
    /** Companies the connection can import from */
    companies?: BusinessCentralCompany[];

    /** Dimensions of the selected company */
    dimensions?: BusinessCentralDimension[];

    /** Vendors of the selected company */
    vendors?: BusinessCentralVendor[];

    /** Payment methods of the selected company */
    paymentMethods?: BusinessCentralPaymentMethod[];

    /** Bank accounts of the selected company */
    bankAccounts?: BusinessCentralBankAccount[];

    /** Whether the selected company has VAT posting setups that can be imported as tax rates. A US company has none, so it gets no tax row */
    hasVATPostingSetups?: boolean;
};

/**
 * Expensify setup record of the selected company, written by the Business Central extension.
 */
type BusinessCentralSetup = {
    /** Unique identifier of the setup record */
    id: string;

    /** General journal template the connection posts to */
    genJournalTemplateName: string;

    /** General journal batch the connection posts to */
    genJournalBatchName: string;

    /** Template applied to employees the connection creates */
    defaultEmployeeTemplate: string;

    /** Template applied to vendors the connection creates */
    defaultVendorTemplate: string;

    /** When the setup record was last modified in Business Central */
    lastModifiedDateTime: string;
};

/**
 * Credentials identifying the Business Central environment the connection reads from.
 * The client ID and client secret are encrypted and only stored on the server.
 */
type BusinessCentralCredentials = {
    /** Entra ID tenant that hosts the environment */
    tenantID: string;

    /** Name of the Business Central environment */
    environmentName: string;
};

/**
 * Coding configuration for Business Central.
 */
type BusinessCentralCoding = {
    /**
     * How each dimension is imported into Expensify, keyed by dimension code.
     * Populated once a sync has read the dimensions of the selected company.
     */
    fieldMappings?: Record<string, ValueOf<typeof CONST.BUSINESS_CENTRAL_MAPPING_VALUE>>;

    /** How Business Central customers and projects are imported into Expensify */
    customerMappings?: BusinessCentralCustomerMappings;

    /** Whether VAT posting setups are imported as tax rates */
    syncTaxRates: boolean;

    /** Whether items are imported */
    syncItems: boolean;
};

/**
 * How Business Central customers and projects are imported into Expensify.
 */
type BusinessCentralCustomerMappings = {
    customers?: ValueOf<typeof CONST.BUSINESS_CENTRAL_MAPPING_VALUE>;
    projects?: ValueOf<typeof CONST.BUSINESS_CENTRAL_MAPPING_VALUE>;
};

/** Offline feedback key for field mapping */
type BusinessCentralCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.BUSINESS_CENTRAL_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Offline feedback keys for `BusinessCentralCoding`
 */
type BusinessCentralCodingOfflineFeedbackKeys =
    | keyof Omit<BusinessCentralCoding, 'fieldMappings' | 'customerMappings'>
    | BusinessCentralCodingFieldMappingsOfflineFeedbackKey
    | keyof BusinessCentralCustomerMappings;

/**
 * Export configuration for Business Central.
 */
type BusinessCentralExport = {
    /** Email of the workspace admin who exports reports to Business Central */
    exporter: string;

    /** Which date exported documents are dated with */
    exportDate: ValueOf<typeof CONST.BUSINESS_CENTRAL_EXPORT_DATE>;

    /** Business Central document reimbursable expenses export to */
    reimbursable: ValueOf<typeof CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION>;

    /** Business Central document non-reimbursable expenses export to */
    nonReimbursable: ValueOf<typeof CONST.BUSINESS_CENTRAL_EXPORT_DESTINATION>;

    /** ID of the Business Central bank account reimbursable expenses export against */
    reimbursableAccount: string;

    /** ID of the Business Central bank account non-reimbursable expenses export against */
    nonReimbursableAccount: string;

    /** ID of the Business Central vendor company card expenses fall back to when no other vendor applies */
    defaultVendorID: string;

    /** Code of the Business Central payment method added to purchase invoices, empty when none is set */
    paymentMethodCode: string;

    /** Whether exported documents are only created or also posted in Business Central */
    postingMode: ValueOf<typeof CONST.BUSINESS_CENTRAL_POSTING_MODE>;

    /** Whether vendors and employees missing in Business Central are created on export */
    autoCreateEntities: boolean;

    /** Accounting method used during export */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Whether company card expenses can export to a bank account set per card feed or per card instead of `nonReimbursableAccount` */
    exportToMultipleAccounts: boolean;

    /** ID of the Business Central bank account each card feed exports to, keyed by feed */
    cardProgramAccounts: Record<CardFeedWithNumber, string>;

    /** Whether reports dated in a closed accounting period are exported to the next open period */
    exportToNextOpenPeriod: boolean;
};

/** Offline feedback key for card program account */
type BusinessCentralExportCardProgramAccountsOfflineFeedbackKey = `${typeof CONST.BUSINESS_CENTRAL_CONFIG.CARD_PROGRAM_ACCOUNT_PREFIX}${string}`;

/**
 * Offline feedback keys for `BusinessCentralExport`
 */
type BusinessCentralExportOfflineFeedbackKeys = keyof Omit<BusinessCentralExport, 'cardProgramAccounts'> | BusinessCentralExportCardProgramAccountsOfflineFeedbackKey;

/**
 * Automatic synchronization settings for Business Central.
 */
type BusinessCentralAutoSync = {
    /** Whether automatic synchronization is enabled */
    enabled: boolean;

    /** ID of the daily job that runs the automatic synchronization, null while it is disabled */
    jobID?: string | null;
};

/**
 * Settings for syncing payments made in Expensify back to Business Central.
 */
type BusinessCentralSync = {
    /** Whether reimbursed expense reports are marked as paid in Business Central */
    syncReimbursedReports: boolean;

    /** ID of the Business Central bank account employee reimbursements are paid from */
    reimbursementBankAccountID: string;

    /** Whether Expensify Card settlements are synced to Business Central */
    syncExpensifyCardSettlements: boolean;

    /** ID of the Business Central bank account Expensify Card settlements are paid from */
    settlementsBankAccountID: string;
};

/** Payment sync setting that holds a Business Central bank account ID */
type BusinessCentralBankAccountSettingName = keyof Pick<BusinessCentralSync, 'reimbursementBankAccountID' | 'settlementsBankAccountID'>;

/**
 * Connection config for Business Central.
 */
type BusinessCentralConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Credentials identifying the connected environment */
        credentials: BusinessCentralCredentials;

        /** ID of the company the workspace syncs with */
        companyID: string;

        /** Setup record read from the selected company */
        setup?: BusinessCentralSetup;

        /** Whether the connection has been configured */
        isConfigured: boolean;

        /** Whether categories newly imported from Business Central are enabled on the workspace */
        enableNewCategories: boolean;

        /** Coding settings */
        coding?: BusinessCentralCoding;

        /** Export settings */
        export?: BusinessCentralExport;

        /** Auto-sync settings */
        autoSync?: BusinessCentralAutoSync;

        /** Payment sync settings */
        sync?: BusinessCentralSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        /** Collection of form field errors  */
        errorFields?: OnyxCommon.ErrorFields;
    },
    'companyID' | 'enableNewCategories' | 'autoSync' | BusinessCentralCodingOfflineFeedbackKeys | BusinessCentralExportOfflineFeedbackKeys | keyof BusinessCentralSync
>;

/** Gusto connection data */
type GustoConnectionData = Record<string, never>;

/** Shared config for HR and recruiting integrations (Gusto, Merge HR, Merge ATS) */
type HRConnectionConfigBase = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** Workspace member who acts as the final approver */
        finalApprover: string | null;

        /** Collections of form field errors */
        errorFields?: OnyxCommon.ErrorFields;
    },
    'approvalMode' | 'finalApprover'
>;

/** Gusto connection config */
type GustoConnectionConfig = HRConnectionConfigBase & {
    approvalMode: ValueOf<typeof CONST.GUSTO.APPROVAL_MODE> | null;
};

/** Approval mode controlling how reports are routed for approval in the Merge-backed integrations (Merge HR, Merge ATS) */
type MergeApprovalMode = ValueOf<typeof CONST.MERGE.APPROVAL_MODE>;

/** Shared config for the Merge-backed integrations (Merge HR, Merge ATS), parameterized by the union of provider slugs that integration supports */
type MergeConnectionConfigBase<Integration> = HRConnectionConfigBase &
    OnyxCommon.OnyxValueWithOfflineFeedback<{
        /** Integration provider slug identifying which HR/ATS system is linked */
        integration: Integration;

        /** ID of the Merge Linked Account, which several workspaces can share so Merge bills it once */
        accountID?: string;

        /** Approval mode controlling how reports are routed for approval */
        approvalMode: MergeApprovalMode | null;
    }>;

/** A group of employees the admin can choose to import from (e.g. a company, cost center, department). */
type MergeHRGroup = {
    /** Group ID */
    id: string;

    /** Human-readable name of the group */
    name: string;

    /** Group type (department/division etc.) */
    type: string;
};

/** Merge HR connection data */
type MergeHRConnectionData = {
    /** Groups available to import employees from. Distinct from `config.groups`, which is the admin's selection. */
    groups?: MergeHRGroup[];

    /** IDs of every group the HR system has, including ones missing a name/type and so absent from `groups`. Used to tell a deleted group apart from one that just can't render. */
    allGroupIDs?: string[];
};

/** Merge HR connection config */
type MergeHRConnectionConfig = MergeConnectionConfigBase<MergeHRProviderSlug> &
    OnyxCommon.OnyxValueWithOfflineFeedback<{
        /**
         * Groups the admin chose to import employees from.
         * - `string[]` with one or more IDs — setup complete, sync only those groups.
         * - `null` — setup not yet complete.
         */
        groups: string[] | null;
    }>;

/** An office candidates can be associated with in the ATS (e.g. "New York", "Remote - EU"). */
type MergeATSOffice = {
    /** Office ID */
    id: string;

    /** Human-readable name of the office */
    name: string;
};

/** A stage of the hiring pipeline candidates can be in (e.g. "Phone Screen", "Offer"). */
type MergeATSStage = {
    /** Stage ID */
    id: string;

    /** Human-readable name of the stage */
    name: string;
};

/** Merge ATS (recruiting) connection data */
type MergeATSConnectionData = {
    /**
     * Tag names available to filter candidates by. Distinct from `config.filters.tags`, which is the admin's selection.
     * Tags are identified by name, so this catalog holds names rather than IDs.
     */
    tags?: string[];

    /**
     * Stages available to filter candidates by. Distinct from `config.filters.stages`, which is the admin's selection
     * and holds stage names rather than IDs.
     */
    stages?: MergeATSStage[];

    /** Offices available to filter candidates by. Distinct from `config.filters.offices`, which holds the admin's selected office IDs. */
    offices?: MergeATSOffice[];
};

/**
 * The candidate filters the admin chose to narrow the import by. An empty or missing dimension means "no filter on that dimension".
 */
type MergeATSFilters = {
    /** Names of the tags to import candidates for */
    tags?: string[];

    /** Names of the stages to import candidates for */
    stages?: string[];

    /** IDs of the offices to import candidates for. Resolve them against `data.offices` for display. */
    offices?: string[];
};

/** The ATS field a candidate's default approver is read from in the Merge ATS connection */
type MergeATSApproverField = ValueOf<typeof CONST.MERGE.ATS_APPROVER_FIELD>;

/** Merge ATS (recruiting) connection config */
type MergeATSConnectionConfig = MergeConnectionConfigBase<MergeATSProviderSlug> &
    OnyxCommon.OnyxValueWithOfflineFeedback<
        {
            /**
             * Candidate filters the admin chose to narrow the import by.
             * - An object with at least one dimension set — setup complete, import only matching candidates.
             * - `null` — setup not yet complete.
             */
            filters: MergeATSFilters | null;

            /** The ATS field whose value identifies the default approver for a candidate (e.g. the recruiter or hiring manager field), or `null` when not set */
            approverField: MergeATSApproverField | null;
        },
        'filters' | 'approverField'
    >;

/** TriNet (Zenefits) connection data */
type ZenefitsConnectionData = Record<string, never>;

/** TriNet (Zenefits) connection config */
type ZenefitsConnectionConfig = HRConnectionConfigBase & {
    approvalMode: ValueOf<typeof CONST.ZENEFITS.APPROVAL_MODE> | null;

    /** Whether the connection has been configured */
    isConfigured: boolean;
};

/**
 * Data imported from QuickBooks Desktop.
 */
type QBDConnectionData = {
    cashAccounts: Account[];
    creditCardAccounts: Account[];
    journalEntryAccounts: Account[];
    payableAccounts: Account[];
    bankAccounts: Account[];
    vendors: Vendor[];

    /** Expense accounts, the only ones a currency conversion cost can be charged to */
    expenseAccounts?: Account[];
};

/**
 * Export config for QuickBooks Desktop
 */
type QBDExportConfig = {
    /** E-mail of the exporter */
    exporter?: string;

    /** Defines how reimbursable expenses are exported */
    reimbursable: QBDReimbursableExportAccountType;

    /** Account that receives the reimbursable expenses */
    reimbursableAccount: string;

    exportDate: ValueOf<typeof CONST.QUICKBOOKS_EXPORT_DATE>;

    /** Defines how non-reimbursable expenses are exported */
    nonReimbursable: QBDNonReimbursableExportAccountType;

    /** Account that receives the non reimbursable expenses */
    nonReimbursableAccount: string;

    nonReimbursableBillDefaultVendor: string;

    /** Account ID that receives the exported travel payable */
    travelInvoicingPayableAccountID?: string;

    /** Accounting method for QBD */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;
};

/**
 * User configuration for the QuickBooks Desktop accounting integration.
 */
type QBDConnectionConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        apiProvider: string;

        /** Credentials of the connected QuickBooks Desktop company file. Backend redaction nulls fields that aren't allowlisted for roles without accounting read access. */
        credentials?: {
            /** Codat company ID, present only once the connection is upgraded to Codat. Visible to every role. */
            companyID?: string;

            /** Name of the connected company file, null for roles without accounting read access */
            companyFileName?: string | null;
        };

        /** Configuration of automatic synchronization from QuickBooks Desktop to the app */
        autoSync: {
            /** Job ID of the synchronization */
            jobID: string;

            /** Whether changes made in QuickBooks Desktop should be reflected into the app automatically */
            enabled: boolean;
        };

        markChecksToBePrinted: boolean;
        shouldAutoCreateVendor: boolean;
        importItems: boolean;
        export: QBDExportConfig;

        /** ID of the account cross-border currency conversion costs are charged to. Unset means the cost is not exported. */
        fxExpenseAccount?: string;

        /** Configuration of import settings from QuickBooks Desktop to the app */
        mappings: {
            /** How QuickBooks Desktop classes displayed as */
            classes: IntegrationEntityMap;

            /** How QuickBooks Desktop customers displayed as */
            customers: IntegrationEntityMap;
        };

        /** Whether new categories are enabled in chart of accounts */
        enableNewCategories: boolean;

        /** Collections of form field errors */
        errorFields?: OnyxCommon.ErrorFields;
    },
    keyof QBDExportConfig
>;

/**
 * A company in the connected Odoo database that the connection can sync with.
 */
type OdooSubsidiary = {
    /** Unique identifier of the company. Company IDs repeat across Odoo databases, so it's only unique within one. */
    id: string;

    name: string;

    /** ISO 4217 code of the currency the company operates in. */
    currency: string;
};

/**
 * Analytic plan retrieved from Odoo. Each plan can import into Expensify as a tag list.
 */
type OdooAnalyticPlan = {
    id: string;

    /** Name of the plan in Odoo, such as Department or Project */
    name: string;
};

/**
 * Purchase tax retrieved from Odoo, which can import into Expensify as a tax rate.
 */
type OdooTaxRate = {
    id: string;

    name: string;
};

/**
 * Account from the chart of accounts of the selected Odoo company.
 */
type OdooAccount = {
    id: string;

    /** Account number, such as 111 */
    code: string;

    name: string;

    /** Code and name together, as Odoo shows them, such as 111 Cash */
    displayName: string;

    /** Odoo's account type, such as asset_cash. The values the export uses are in `CONST.ODOO_ACCOUNT_TYPE`. */
    type: string;

    /** Whether Odoo can reconcile entries on the account, which a current liability needs to work as a company card clearing account */
    isReconcilable: boolean;
};

/**
 * Journal of the selected Odoo company. Bill payments and card settlements are recorded in a bank journal.
 */
type OdooJournal = {
    id: string;

    name: string;

    /** Short journal code, such as BNK1 */
    code: string;

    /** Odoo's journal type, such as bank or purchase. The values the Advanced page uses are in `CONST.ODOO_JOURNAL_TYPE`. */
    type: string;

    /** ISO 4217 code of the journal's currency. It's missing for journals in the company currency, so use the selected company's currency then. */
    currency?: string;
};

/**
 * Vendor (an Odoo contact used on purchases) that bills and journal entries can be exported to.
 */
type OdooVendor = {
    id: string;

    name: string;

    /** Name as Odoo shows it, which puts the parent company first for a contact that belongs to a company, such as Acme, John Doe */
    displayName: string;

    /** The backend matches a report submitter to the vendor with the same email when exporting reimbursable expenses */
    email?: string;

    /** Odoo's contact type, such as contact */
    type: string;
};

/**
 * Connection data retrieved from Odoo.
 */
type OdooConnectionData = {
    /** Companies in the connected Odoo database. */
    subsidiaries?: OdooSubsidiary[];

    /** Analytic plans of the selected company */
    analyticPlans?: OdooAnalyticPlan[];

    /** Purchase taxes of the selected company. Odoo can return none, in which case the Import page hides the Taxes row. */
    taxRates?: OdooTaxRate[];

    /** Chart of accounts of the selected company */
    accounts?: OdooAccount[];

    vendors?: OdooVendor[];

    journals?: OdooJournal[];
};

/**
 * Export settings for Odoo. Reimbursable expenses always export as vendor bills and company card expenses as journal entries.
 */
type OdooExport = {
    /** Email of the admin who gets export errors, defaulting to the workspace owner */
    exporter: string;

    /** Date the exported vendor bills use */
    exportDate: ValueOf<typeof CONST.ODOO_EXPORT_DATE>;

    reimbursable: ValueOf<typeof CONST.ODOO_EXPORT_REIMBURSABLE>;

    nonReimbursable: ValueOf<typeof CONST.ODOO_EXPORT_NON_REIMBURSABLE>;

    /** Account the company card journal entries credit */
    creditCardAccountID: string;

    /** Vendor for company card expenses without a matching vendor. When empty, the backend creates a Credit Card Misc vendor once and saves it here. */
    defaultVendorID: string;

    /** When reports export, which only applies with auto-sync on. Missing means accrual. */
    accountingMethod?: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** Account that Consolidated Travel Billing settlements pay off */
    travelInvoicingPayableAccountID?: string;
};

/**
 * Coding settings for what Odoo imports beyond the chart of accounts.
 */
type OdooCoding = {
    /** Whether each analytic plan, keyed by plan ID, imports as tags. A plan without an entry isn't imported. */
    fieldMappings?: Record<string, ValueOf<typeof CONST.ODOO_MAPPING_VALUE>>;

    /** Whether Odoo taxes import as tax rates. Off by default. */
    syncTaxRates: boolean;
};

/** Offline feedback key for an analytic plan's mapping */
type OdooCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.ODOO_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Automatic synchronization settings for Odoo.
 */
type OdooAutoSync = {
    enabled: boolean;

    jobID?: string | null;
};

/**
 * Settings for what Odoo records when Expensify pays reports and settles Expensify Card and Consolidated Travel Billing balances.
 * A missing value means reimbursed reports sync, and that the Expensify Card and Consolidated Travel Billing settlements don't.
 */
type OdooSync = {
    syncReimbursedReports?: boolean;

    /** Bank journal the bill payment is registered in when a report is reimbursed */
    billPaymentJournalID?: string;

    syncExpensifyCardSettlements?: boolean;

    /** Bank journal whose Outstanding Payments account the Expensify Card settlement entry credits */
    settlementsJournalID?: string;

    syncTravelInvoicingSettlements?: boolean;

    /** Bank journal the Consolidated Travel Billing settlement is recorded in */
    travelInvoicingSettlementsJournalID?: string;
};

/**
 * Connection config for Odoo.
 */
type OdooConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** URL of the connected Odoo database, for example https://acme.odoo.com */
        url: string;

        /** The ID of the selected company in Odoo */
        subsidiaryID: string;

        isConfigured: boolean;

        /** Whether accounts that Odoo adds after the first sync import as enabled categories. Missing until the admin first changes it, which means off. */
        enableNewCategories?: boolean;

        coding?: OdooCoding;

        export?: OdooExport;

        autoSync?: OdooAutoSync;

        sync?: OdooSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        errorFields?: OnyxCommon.ErrorFields;
    },
    | typeof CONST.ODOO_CONFIG.SUBSIDIARY_ID
    | typeof CONST.ODOO_CONFIG.ENABLE_NEW_CATEGORIES
    | typeof CONST.ODOO_CONFIG.SYNC_TAX_RATES
    | OdooCodingFieldMappingsOfflineFeedbackKey
    | keyof OdooExport
    | typeof CONST.ODOO_CONFIG.AUTO_SYNC
    | keyof OdooSync
>;

/**
 * The COUNT workspace the connection is authorized for. A COUNT sign-in covers exactly one COUNT workspace.
 */
type CountWorkspace = {
    id: string;

    name: string;

    /** ISO 4217 code of the currency the COUNT workspace operates in. */
    currency: string;

    country: string;
};

/**
 * Chart of accounts entry retrieved from COUNT.
 */
type CountAccount = {
    id: string;

    name: string;

    isActive?: boolean;

    /** Whether the account is a real bank, cash or card account, as opposed to a ledger-only account */
    isPhysicalAccount?: boolean;

    /** The account's class, like `Assets` or `Liabilities` */
    type?: string;

    /** The account's group within its class, like `Cash & Bank` */
    subType?: string;

    /** Hidden accounts aren't offered in COUNT, so the pickers leave them out */
    isHidden?: boolean;

    /** Whether transactions can be posted to the account. Payments can't go to an account that can't be posted to */
    isPostable?: boolean;

    /** ISO 4217 code of the account's currency, which can differ from the COUNT workspace's. Unset means the workspace's currency */
    currency?: string;
};

/**
 * Vendor retrieved from COUNT.
 */
type CountVendor = {
    id: string;

    name: string;

    /** Whether the vendor is active. The backend only accepts active vendors */
    isActive: boolean;
};

/**
 * A COUNT tag group, which admins can import as an Expensify tag list.
 */
type CountTagGroup = {
    id: string;

    name: string;
};

/**
 * Connection data retrieved from COUNT.
 */
type CountConnectionData = {
    workspace?: CountWorkspace;

    accounts?: CountAccount[];

    vendors?: CountVendor[];

    tagGroups?: CountTagGroup[];
};

/**
 * How a COUNT tag group imports into Expensify.
 */
type CountMappingValue = ValueOf<typeof CONST.COUNT_MAPPING_VALUE>;

/**
 * Coding configuration used when importing data from COUNT.
 */
type CountCoding = {
    /** How each COUNT tag group imports into Expensify, keyed by tag group ID. */
    fieldMappings?: Record<string, CountMappingValue>;
};

/** Offline feedback key for a tag group's field mapping */
type CountCodingFieldMappingsOfflineFeedbackKey = `${typeof CONST.COUNT_CONFIG.FIELD_MAPPING_PREFIX}${string}`;

/**
 * Which date the bills exported to COUNT carry.
 */
type CountExportDate = ValueOf<typeof CONST.COUNT_EXPORT_DATE>;

/**
 * Export configuration for COUNT.
 */
type CountExport = {
    /** Email of the workspace admin who exports reports. Unset means the workspace owner */
    exporter: string;

    /** Defaults to LAST_EXPENSE when unset */
    exportDate: CountExportDate;

    /** The COUNT vendor that company card expenses fall back to when vendor matching finds none */
    defaultVendorID: string;

    /** The COUNT account that company card expenses export to */
    creditCardAccountID: string;

    /**
     * Whether each company card feed already has a bank feed in COUNT, keyed by feed. Expenses from those feeds export
     * as expense receipts, and the rest as transactions. Off when unset.
     */
    cardHasFeed: Record<CardFeedWithNumber, boolean>;

    /** Whether auto-sync exports reports when they're final approved (accrual) or paid (cash). Accrual when unset */
    accountingMethod: ValueOf<typeof COMMON_CONST.INTEGRATIONS.ACCOUNTING_METHOD>;

    /** The COUNT account Consolidated Travel Billing charges are payable to. The backend still calls it travel invoicing */
    travelInvoicingPayableAccountID: string;
};

/**
 * Settings that sync payments and settlements back to COUNT. The travel keys keep the backend's travel invoicing names.
 */
type CountSync = {
    /** On when unset */
    syncReimbursedReports: boolean;

    /** The COUNT bank account that pays the bills of reports reimbursed in Expensify */
    billPaymentAccountID: string;

    /** Whether the bill payment account has a bank feed in COUNT. The payment then comes in through the feed, so it isn't created. Off when unset */
    billPaymentAccountHasFeed: boolean;

    /** Off when unset */
    syncExpensifyCardSettlements: boolean;

    /** The COUNT bank account that Expensify Card settlements are paid from */
    settlementsBankAccountID: string;

    /** Off when unset */
    syncTravelInvoicingSettlements: boolean;

    /** The COUNT bank account that Consolidated Travel Billing settlements are paid from */
    travelInvoicingSettlementsBankAccountID: string;
};

/** Offline feedback key for a company card feed's bank feed toggle */
type CountExportCardHasFeedOfflineFeedbackKey = `${typeof CONST.COUNT_CONFIG.CARD_HAS_FEED_PREFIX}${string}`;

/**
 * Automatic synchronization settings for COUNT.
 */
type CountAutoSync = {
    enabled: boolean;
};

/**
 * Connection config for COUNT. Credentials stay on the server.
 */
type CountConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        isConfigured: boolean;

        /** Whether accounts newly created in COUNT are enabled as categories when they're imported */
        enableNewCategories: boolean;

        coding?: CountCoding;

        export?: CountExport;

        sync?: CountSync;

        /** Auto-sync settings. Off when unset */
        autoSync?: CountAutoSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        errorFields?: OnyxCommon.ErrorFields;
    },
    CountCodingFieldMappingsOfflineFeedbackKey | CountExportCardHasFeedOfflineFeedbackKey | keyof CountExport | keyof CountSync
>;

/**
 * A FreshBooks business the connection's sign-in can reach. The connection syncs with one at a time.
 */
type FreshBooksBusiness = {
    id: string;

    name: string;

    /** ISO 4217 code of the business's base currency. FreshBooks doesn't always return it. */
    currency?: string;
};

/**
 * Expense category retrieved from FreshBooks, which imports into Expensify as a category.
 */
type FreshBooksCategory = {
    id: string;

    name: string;
};

/**
 * Tax retrieved from FreshBooks, which can import into Expensify as a tax rate.
 */
type FreshBooksTaxRate = {
    id: string;

    name: string;

    /** Percentage of the tax, such as 13 for 13%. FreshBooks doesn't always return it. */
    rate?: string;
};

/**
 * Connection data retrieved from FreshBooks.
 */
type FreshBooksConnectionData = {
    /** Businesses the FreshBooks sign-in can reach. The selected one is saved as `config.subsidiaryID`, like the other connectors. */
    businesses?: FreshBooksBusiness[];

    categories?: FreshBooksCategory[];

    taxRates?: FreshBooksTaxRate[];
};

/**
 * Import settings for FreshBooks.
 */
type FreshBooksCoding = {
    /** Whether FreshBooks taxes import as tax rates */
    syncTaxRates: boolean;
};

/**
 * Automatic synchronization settings for FreshBooks.
 */
type FreshBooksAutoSync = {
    enabled: boolean;
};

/**
 * Connection config for FreshBooks. Credentials stay on the server.
 */
type FreshBooksConnectionsConfig = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The ID of the selected FreshBooks business */
        subsidiaryID: string;

        isConfigured: boolean;

        /** Whether categories newly created in FreshBooks are enabled when they're imported */
        enableNewCategories: boolean;

        coding?: FreshBooksCoding;

        /** Auto-sync settings. Off when unset */
        autoSync?: FreshBooksAutoSync;

        /** Collection of errors coming from BE */
        errors?: OnyxCommon.Errors;

        errorFields?: OnyxCommon.ErrorFields;
    },
    typeof CONST.FRESHBOOKS_CONFIG.SUBSIDIARY_ID | typeof CONST.FRESHBOOKS_CONFIG.ENABLE_NEW_CATEGORIES | typeof CONST.FRESHBOOKS_CONFIG.SYNC_TAX_RATES
>;

/** State of integration connection */
type Connection<ConnectionData, ConnectionConfig, TLastSync extends ConnectionLastSync = ConnectionLastSync> = {
    lastSync?: TLastSync;

    /** Data imported from integration */
    data?: ConnectionData;

    config: ConnectionConfig;
};

/** Available integration connections */
type Connections = {
    /** QuickBooks Online integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.QBO]: Connection<QBOConnectionData, QBOConnectionConfig>;

    /** Xero integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.XERO]: Connection<XeroConnectionData, XeroConnectionConfig>;

    /** NetSuite integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.NETSUITE]: NetSuiteConnection;

    /** Sage Intacct integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.SAGE_INTACCT]: Connection<SageIntacctConnectionData, SageIntacctConnectionsConfig>;

    /** QuickBooks Desktop integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.QBD]: Connection<QBDConnectionData, QBDConnectionConfig>;

    /** Certinia integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.CERTINIA]: Connection<FinancialForceConnectionData, FinancialForceConnectionConfig>;

    /** Rillet integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.RILLET]: Connection<RilletConnectionData, RilletConnectionsConfig>;

    /** DualEntry integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.DUALENTRY]: Connection<DualEntryConnectionData, DualEntryConnectionsConfig>;

    /** Campfire integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE]: Connection<CampfireConnectionData, CampfireConnectionsConfig>;

    /** Digits integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.DIGITS]: Connection<DigitsConnectionData, DigitsConnectionsConfig>;

    /** Zoho Books integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.ZOHO_BOOKS]: Connection<ZohoBooksConnectionData, ZohoBooksConnectionsConfig>;

    /** Business Central integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.BUSINESS_CENTRAL]: Connection<BusinessCentralConnectionData, BusinessCentralConnectionsConfig>;

    [CONST.POLICY.CONNECTIONS.NAME.ODOO]: Connection<OdooConnectionData, OdooConnectionsConfig>;

    /** COUNT integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.COUNT]: Connection<CountConnectionData, CountConnectionsConfig>;

    /** FreshBooks integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.FRESHBOOKS]: Connection<FreshBooksConnectionData, FreshBooksConnectionsConfig>;

    /** Gusto integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.GUSTO]: Connection<GustoConnectionData, GustoConnectionConfig>;

    /** TriNet (Zenefits) integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.ZENEFITS]: Connection<ZenefitsConnectionData, ZenefitsConnectionConfig>;

    /** Merge HR integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_HR]: Connection<MergeHRConnectionData, MergeHRConnectionConfig, MergeConnectionLastSync>;

    /** Merge ATS (recruiting) integration connection */
    [CONST.POLICY.CONNECTIONS.NAME.MERGE_ATS]: Connection<MergeATSConnectionData, MergeATSConnectionConfig, MergeConnectionLastSync>;
};

/** All integration connections, including unsupported ones */
type AllConnections = Connections & {
    /** Quickbooks Desktop integration connection */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    quickbooksDesktop: any;
};

/** Names of integration connections */
type ConnectionName = keyof Connections;

/** Names of all integration connections */
type AllConnectionName = keyof AllConnections;

/** Merchant Category Code. This is a way to identify the type of merchant (and type of spend) when a credit card is swiped.  */
type MccGroup = {
    /** Default category for provided MCC Group */
    category: string;

    /** ID of the Merchant Category Code */
    groupID: string;

    /** The type of action that's pending  */
    pendingAction?: OnyxCommon.PendingAction;
};

/** Model of verified reimbursement bank account linked to policy */
type ACHAccount = {
    bankAccountID: number;

    /** Bank account number */
    accountNumber: string;

    /** Routing number of bank account */
    routingNumber: string;

    /** Address name of the bank account */
    addressName: string;

    bankName: string;

    /** E-mail of the reimburser */
    reimburser: string;

    /** Bank account state */
    state?: string;

    /** Currency of the bank account, from Corpay or Wise. Null when the account has neither */
    bankCurrency?: string | null;

    /** Emails of users who have had the bank account shared with them */
    sharees?: string[];
};

/** Reimbursement info for a specific country in a policy */
type ReimbursementCountryInfo = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** ID of the withdrawal account the policy reimburses from in this country, when one is connected */
    bankAccountID?: number;

    /** For AU accounts this is the BSB */
    routingNumber?: string;

    /** Masked to the last 4 digits */
    accountNumber?: string;

    /** One of `CONST.BANK_ACCOUNT.STATE` */
    state?: string;

    additionalData?: {
        /** Whether the account is only used to pay with ABA files */
        isForABA?: boolean;

        verifications?: {
            /** Only set on accounts set up through Corpay */
            corpay?: Record<string, unknown>;
        };
    };
}>;

/** Commuter exclusion configuration for a policy */
type CommuterExclusions = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** How commuter mileage is excluded */
    method: ValueOf<typeof CONST.POLICY.COMMUTER_EXCLUSION_METHOD>;

    /** Distance subtracted from each claim when method is 'fixedDistance' */
    fixedDistance?: number;

    /** Distance unit stored alongside fixedDistance ('mi' or 'km'). Mirrors the policy distance custom unit at the time it was set. */
    fixedDistanceUnit?: string;

    /** Default work arrangement for members without a per-member hasOfficeWorkArrangement. */
    isOfficeWorkArrangement?: boolean;
}>;

/** An office location of a workspace */
type OfficeLocation = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Nickname of the office */
    name: string;

    /** Address of the office */
    address: CompanyAddress;

    /** Whether this is the workspace's default office. At most one office is the default, and while none is, the company address is. */
    isDefault?: boolean;

    /** Errors from the last change to the office */
    errors?: OnyxCommon.Errors;
}>;

/** Prohibited expense types */
type ProhibitedExpenses = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Whether the policy prohibits alcohol expenses */
    alcohol?: boolean;

    /** Whether the policy prohibits hotel incidental expenses */
    hotelIncidentals?: boolean;

    /** Whether the policy prohibits gambling expenses */
    gambling?: boolean;

    /** Whether the policy prohibits tobacco expenses */
    tobacco?: boolean;

    /** Whether the policy prohibits adult entertainment expenses */
    adultEntertainment?: boolean;

    /** Whether the policy prohibits gift card purchases */
    giftCard?: boolean;

    /** Whether the policy prohibits handwritten receipt expenses */
    handwrittenReceipt?: boolean;
}>;

/** Day of the month to schedule submission  */
type AutoReportingOffset = number | ValueOf<typeof CONST.POLICY.AUTO_REPORTING_OFFSET>;

/** Types of policy report fields */
type PolicyReportFieldType = 'text' | 'date' | 'dropdown' | 'formula';

/** Model of policy report field */
type PolicyReportField = {
    name: string;

    /** Default value assigned to the field */
    defaultValue: string;

    fieldID: string;

    /** Position at which the field should show up relative to the other fields */
    orderWeight: number;

    type: PolicyReportFieldType;

    /** Tells if the field is required or not */
    deletable: boolean;

    value?: string | null;
    target?: 'expense' | 'invoice' | 'paycheck';

    /** Options to select from if field is of type dropdown */
    values: string[];

    /** Tax UDFs have keys holding the names of taxes (eg, VAT), values holding percentages (eg, 15%) and a value indicating the currently selected tax value (eg, 15%). */
    keys: string[];

    /** list of externalIDs, this are either imported from the integrations or auto generated by us, each externalID */
    externalIDs: string[];

    /** Collection of flags that state whether drop down field options are disabled */
    disabledOptions: boolean[];

    /** Is this a tax user defined report field */
    isTax: boolean;

    /** This is the selected externalID in an expense. */
    externalID?: string | null;

    /** Automated action or integration that added this report field */
    origin?: string | null;

    /** This is indicates which default value we should use. It was preferred using this over having defaultValue (which we have anyway for historical reasons), since the values are not unique we can't determine which key the defaultValue is referring too. It was also preferred over having defaultKey since the keys are user editable and can be changed. The externalIDs work effectively as an ID, which never changes even after changing the key, value or position of the option. */
    defaultExternalID?: string | null;
};

/** Policy invoicing details */
type PolicyInvoicingDetails = OnyxCommon.OnyxValueWithOfflineFeedback<{
    /** Stripe Connect company name */
    companyName?: string;

    /** Stripe Connect company website */
    companyWebsite?: string;

    bankAccount?: {
        stripeConnectAccountBalance?: number;
        stripeConnectAccountID?: string;

        /** bankAccountID of selected BBA for payouts */
        transferBankAccountID?: number;
    };

    markUp?: number;
}>;

/** Names of policy features */
type PolicyFeatureName = ValueOf<typeof CONST.POLICY.MORE_FEATURES>;

/** Current user policy join request state */
type PendingJoinRequestPolicy = {
    /** Whether the current user requested to join the policy */
    isJoinRequestPending: boolean;

    /** Record of public policy details, indexed by policy ID */
    policyDetailsForNonMembers: Record<string, OnyxCommon.OnyxValueWithOfflineFeedback<PolicyDetailsForNonMembers>>;
};

/** Details of public policy */
type PolicyDetailsForNonMembers = {
    /** Name of the policy */
    name: string;

    /** Policy owner account ID */
    ownerAccountID: number;

    /** Policy owner e-mail */
    ownerEmail: string;

    type: ValueOf<typeof CONST.POLICY.TYPE>;

    /** Policy avatar */
    avatar?: string;
};

/** Data informing when a given rule should be applied */
type ApplyRulesWhen = {
    /** The condition for applying the rule to the workspace */
    condition: string;

    /** The target field to which the rule is applied */
    field: string;

    /** The value of the target field */
    value: string;
};

/** Approval rule data model */
type ApprovalRule = {
    /** The approver's email */
    approver: string;

    /** Set of conditions under which the approval rule should be applied */
    applyWhen: ApplyRulesWhen[];

    /** An id of the rule */
    id?: string;
};

/** Expense rule data model */
type ExpenseRule = {
    /** Object containing information about the tax field id and its external identifier */
    tax: {
        /** Object wrapping the external tax id */
        // eslint-disable-next-line hosted/naming-convention
        field_id_TAX: {
            /** The external id of the tax field. */
            externalID: string;
        };
    };
    /** Set of conditions under which the expense rule should be applied */
    applyWhen: ApplyRulesWhen[];

    /** An id of the rule */
    id?: string;
};

/** Coding rule filter condition */
type CodingRuleFilter = {
    /** The left side of the filter condition (e.g., 'merchant') */
    left: string;

    /** The operator for the filter, defined in CONST.SEARCH.SYNTAX_OPERATORS */
    operator: ValueOf<typeof CONST.SEARCH.SYNTAX_OPERATORS>;

    /** The right side of the filter condition (e.g., 'Snoop') */
    right: string;
};

/** Tax configuration for coding rule */
type CodingRuleTax = {
    /** Object wrapping the tax field - field_id_TAX matches the backend API format */
    // eslint-disable-next-line hosted/naming-convention
    field_id_TAX: {
        /** The external ID of the tax rate */
        externalID: string;

        /** The tax rate value (e.g., "8.5%"). Absent when the rule was saved before the policy's rates loaded. */
        value?: string;

        /** The name of the tax rate. Absent when the rule was saved before the policy's rates loaded. */
        name?: string;
    };
};

/** Policy coding rule data model */
type CodingRule = {
    ruleID?: string;

    /** Filter conditions for when this rule applies */
    filters: CodingRuleFilter;

    /** The merchant name to set on matching expenses */
    merchant?: string;

    /** Whether the expense should be billable */
    billable?: boolean;

    /** The category to set on matching expenses */
    category?: string;

    /** The comment/description to set on matching expenses */
    comment?: string;

    /** Whether the expense should be reimbursable */
    reimbursable?: boolean;

    /** The tag to set on matching expenses */
    tag?: string;

    /** Tax configuration for the expense */
    tax?: CodingRuleTax;

    /** The external ID of the vendor to set on matching expenses */
    vendorID?: string;

    /** When this rule was created */
    created?: string;

    /** The type of action that's pending  */
    pendingAction?: OnyxCommon.PendingAction;

    /** Error objects keyed by field name containing errors keyed by microtime */
    errors?: OnyxCommon.Errors;
};

/** Policy Agent rule data model */
type AgentRule = {
    ruleID: string;

    /** The Agent prompt (i.e. the rule defined with natural language) */
    prompt: string;

    /** Short one-line summary generated server-side from the prompt */
    title?: string;

    /** When this rule was created */
    created: string;

    /** The type of action that's pending  */
    pendingAction?: OnyxCommon.PendingAction;

    /** Error objects keyed by field name containing errors keyed by microtime */
    errors?: OnyxCommon.Errors;
};

/** Model of policy data */
type Policy = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        /** The ID of the policy */
        id: string;

        /** The name of the policy */
        name: string;

        role: ValueOf<typeof CONST.POLICY.ROLE>;
        type: ValueOf<typeof CONST.POLICY.TYPE>;

        /** The email of the policy owner */
        owner: string;

        /** The accountID of the policy owner */
        ownerAccountID?: number;

        /** The output currency for the policy */
        outputCurrency: string;

        address?: CompanyAddress;

        /** The URL for the policy avatar */
        avatarURL?: string;

        /** The client ID set by an Approved! Accountant for tracking purposes */
        clientID?: string;

        /** Error objects keyed by field name containing errors keyed by microtime */
        errorFields?: OnyxCommon.ErrorFields;

        /** A list of errors keyed by microtime */
        errors?: OnyxCommon.Errors;

        /** Whether this policy was loaded from a policy summary, or loaded completely with all of its values */
        isFromFullPolicy?: boolean;

        /** When this policy was last modified */
        lastModified?: string;

        /** When this policy was created */
        created?: string;

        /** When this policy was archived (format: YYYY-MM-DD HH:mm:ss). Single source of truth for the archived state; absent when the policy is active */
        archivedDate?: string;

        /** The custom units data for this policy */
        customUnits?: Record<string, CustomUnit>;

        autoReporting?: boolean;

        /** Whether the company (true) or the employee (false) absorbs FX conversion costs on cross-border global reimbursements */
        globalReimbursementFXPreferCompany?: boolean;

        /**
         * The scheduled submit frequency set up on this policy.
         * Note that manual does not exist in the DB and thus should not exist in Onyx, only as a param for the API.
         * "manual" really means "immediate" (aka "daily") && harvesting.enabled === false
         */
        autoReportingFrequency?: Exclude<ValueOf<typeof CONST.POLICY.AUTO_REPORTING_FREQUENCIES>, typeof CONST.POLICY.AUTO_REPORTING_FREQUENCIES.MANUAL>;

        /** Scheduled submit data */
        harvesting?: {
            /** Whether the scheduled submit is enabled */
            enabled: boolean;

            /** The ID of the Bedrock job that runs harvesting */
            jobID?: number;
        };

        preventSelfApproval?: boolean;

        /** When enabled, non-reimbursable reports cannot be marked as paid */
        preventPayoutNonReimbursableReports?: boolean;

        /** When the monthly scheduled submit should happen */
        autoReportingOffset?: AutoReportingOffset;

        /** The second day of the month a twice a month scheduled submit happens on */
        autoReportingOffsetSecondSemiMonthly?: AutoReportingOffset;

        /** The IANA timezone the scheduled submit runs in */
        timeZone?: string;

        employeeList?: OnyxTypes.PolicyEmployeeList;

        /** How the workspace pays reimbursable expenses. Can hold a deprecated value, so read it through `PolicyUtils.getReimbursementChoice`. */
        reimbursementChoice?: ValueOf<typeof CONST.POLICY.REIMBURSEMENT_CHOICES> | ValueOf<typeof CONST.POLICY.DEPRECATED_REIMBURSEMENT_CHOICES>;

        /** Whether the workspace collects employee deposit account details to reimburse them outside of Expensify */
        isCollectDepositAccountsEnabled?: boolean;

        /** Configuration for collecting employee deposit account details for reimbursement outside of Expensify */
        reimbursement?: {
            /** Whether reimbursement is enabled for the policy */
            enabled?: boolean;

            /** Countries (keyed by ISO code) where the company has a withdrawal account it can reimburse from */
            countries?: Record<string, ReimbursementCountryInfo>;
        };

        /** The set reimburser for the policy */
        reimburser?: string;

        /** The set exporter for the policy */
        exporter?: string;

        /** Detailed settings for the autoReimbursement */
        autoReimbursement?: OnyxCommon.OnyxValueWithOfflineFeedback<
            {
                /**
                 * The maximum report total allowed to trigger auto reimbursement.
                 */
                limit?: number;
            },
            'limit'
        >;

        /** The maximum report total allowed to trigger auto reimbursement */
        autoReimbursementLimit?: number;

        /**
         * Whether the auto-approval options are enabled in the policy rules
         */
        shouldShowAutoApprovalOptions?: boolean;

        /** Detailed settings for the autoApproval */
        autoApproval?: OnyxCommon.OnyxValueWithOfflineFeedback<
            {
                /**
                 * The maximum per-expense amount allowed to trigger auto approval.
                 */
                limit?: number;
                /**
                 * Percentage of the reports that should be selected for a random audit
                 */
                auditRate?: number;
            },
            'limit' | 'auditRate'
        >;

        /** Whether to leave the calling account as an admin on the policy */
        makeMeAdmin?: boolean;

        /** Original file name which is used for the policy avatar */
        originalFileName?: string;

        /** Informative messages about which policy members were added with primary logins when invited with their secondary login */
        primaryLoginsInvited?: Record<string, string>;

        isPolicyUpdating?: boolean;

        /** The approver of the policy */
        approver?: string;

        approvalMode?: ValueOf<typeof CONST.POLICY.APPROVAL_MODE>;

        /** Whether the approval workflow (people) UI should be hidden for this Dynamic External Workflow policy. The backend only returns it when it is `true`. */
        dynamicExternalWorkflowHidePeople?: boolean;

        /** Whether transactions should be billable by default */
        defaultBillable?: boolean;

        /** Whether transactions should be reimbursable by default */
        defaultReimbursable?: boolean;

        /** The workspace description */
        description?: string;

        /** List of field names that are disabled */
        disabledFields?: DisabledFields;

        /** Whether new transactions need to be tagged */
        requiresTag?: boolean;

        showTagGLCodes?: boolean;

        /** Client-only marker used to restore required tags after switching tag levels clears all tags */
        pendingRequiresTagRestore?: boolean | null;

        /** Whether new transactions need to be categorized */
        requiresCategory?: boolean;

        /** Whether new uncategorized expenses get a category picked for them automatically. Defaults to true when unset. */
        autoCategorizeNewExpenses?: boolean;

        showCategoryGLCodes?: boolean;

        /**
         * Policy Receipt Partners
         */
        receiptPartners?: ReceiptPartners;

        /** Whether the workspace has multiple levels of tags enabled */
        hasMultipleTagLists?: boolean;

        /**
         * Whether or not the policy has tax tracking enabled
         *
         * @deprecated - use tax.trackingEnabled instead
         */
        isTaxTrackingEnabled?: boolean;

        invoice?: PolicyInvoicingDetails;
        tax?: {
            /** Whether or not the policy has tax tracking enabled */
            trackingEnabled: boolean;
        };

        /** Collection of tax rates attached to a policy */
        taxRates?: TaxRatesWithDefault;

        /** Units configuration */
        units?: {
            /** Time tracking configuration */
            time?: {
                /** Whether time tracking is enabled */
                enabled?: boolean;

                /** Default hourly rate */
                rate?: number;
            };
        };

        /** A set of rules related to the workspace */
        rules?: {
            /** A set of rules related to the workspace approvals */
            approvalRules?: ApprovalRule[];

            /** A set of rules related to the workspace expenses */
            expenseRules?: ExpenseRule[];

            /** A set of coding rules for automatic expense field population based on merchant matching */
            codingRules?: Record<string, CodingRule>;

            /** A set of Agent rules defined with natural language - The rules are run by the "RuleBot" */
            agentRules?: Record<string, AgentRule>;
        };

        /** The "RuleBot" agent account ID */
        ruleBotAccountID?: number;

        /** A set of custom rules defined with natural language */
        customRules?: string;

        /** URL of the workspace rules PDF document stored in a private S3 bucket */
        rulesDocumentURL?: string;

        /** ReportID of the admins room for this workspace - This should be a string, we are keeping the number for backward compatibility */
        chatReportIDAdmins?: string | number;

        /** ReportID of the announce room for this workspace - This should be a string, we are keeping the number for backward compatibility */
        chatReportIDAnnounce?: string | number;

        /** All the integration connections attached to the policy */
        connections?: Partial<Connections>;

        /** Why a connect flow that left the app (e.g. an OAuth window) failed, keyed by the integration that failed to connect */
        connectErrors?: Partial<Record<ConnectionName, string | null>>;

        /** Report fields attached to the policy */
        fieldList?: Record<string, OnyxCommon.OnyxValueWithOfflineFeedback<PolicyReportField, 'defaultValue' | 'deletable'>>;

        /** Whether the Categories feature is enabled */
        areCategoriesEnabled?: boolean;

        /** Whether the Tags feature is enabled */
        areTagsEnabled?: boolean;

        /** Whether the Accounting feature is enabled */
        areAccountingEnabled?: boolean;

        /** Whether the Distance Rates feature is enabled */
        areDistanceRatesEnabled?: boolean;

        /** Whether the Travel feature is enabled */
        isTravelEnabled?: boolean;

        /** Whether the workspace has been provisioned for Travel */
        isTravelProvisioned?: boolean;

        /** Whether the Per diem rates feature is enabled */
        arePerDiemRatesEnabled?: boolean;

        /** Whether the Expensify Card feature is enabled */
        areExpensifyCardsEnabled?: boolean;

        /** Whether approvals are locked by an Expensify Card with a monthly limit */
        areApprovalsLockedByExpensifyCard?: boolean;

        /** Account manager of the workspace owner's company, loaded with the Workflows page. 0 when that company has none */
        accountManagerAccountID?: number;

        /** Whether the workflows feature is enabled */
        areWorkflowsEnabled?: boolean;

        /** Whether the rules feature is enabled */
        areRulesEnabled?: boolean;

        /** Whether the Report Fields feature is enabled */
        areReportFieldsEnabled?: boolean;

        /** Whether the Invoice Fields feature is enabled */
        areInvoiceFieldsEnabled?: boolean;

        /** Whether the Connections feature is enabled */
        areConnectionsEnabled?: boolean;

        /** Whether the Invoices feature is enabled */
        areInvoicesEnabled?: boolean;

        /** Whether the Company Cards feature is enabled */
        areCompanyCardsEnabled?: boolean;

        /** Whether the HR feature is enabled */
        isHREnabled?: boolean;

        /** Whether the Recruiting feature is enabled */
        isRecruitingEnabled?: boolean;

        /** Whether the MCP feature is enabled */
        isMCPEnabled?: boolean;

        /** The verified bank account linked to the policy */
        achAccount?: ACHAccount;

        /** Whether the eReceipts are enabled */
        eReceipts?: boolean;

        /** Settings for the Policy's prohibited expenses */
        prohibitedExpenses?: ProhibitedExpenses;

        /** Commuter exclusion configuration applied to distance expenses on this workspace */
        commuterExclusions?: CommuterExclusions;

        /** Offices of the workspace, keyed by officeID */
        officeLocations?: Record<string, OfficeLocation>;

        /** Indicates if the Policy is in loading state */
        isLoading?: boolean;

        /** Indicates the Policy's SetWorkspaceReimbursement call loading state */
        isLoadingWorkspaceReimbursement?: boolean;

        /** Indicates if the Policy ownership change is successful */
        isChangeOwnerSuccessful?: boolean;

        /** Indicates if the Policy ownership change is failed */
        isChangeOwnerFailed?: boolean;

        /** How many workspaces the ownership change took over billing for, when it took over more than this one */
        changeOwnerPolicyCount?: number;

        /** Object containing all policy information necessary to connect with Spotnana */
        travelSettings?: WorkspaceTravelSettings;

        /** Indicates if the policy is pending an upgrade */
        isPendingUpgrade?: boolean;

        /** Indicates if the policy is pending a downgrade */
        isPendingDowngrade?: boolean;

        /** Max expense age for a Policy violation */
        maxExpenseAge?: number;

        /** Max expense amount for a policy violation */
        maxExpenseAmount?: number;

        /** Max amount for an expense with no receipt violation */
        maxExpenseAmountNoReceipt?: number;

        /** Max amount for an expense with no itemized receipt violation */
        maxExpenseAmountNoItemizedReceipt?: number;

        glCodes?: boolean;

        /** Is the auto-pay option for the policy enabled  */
        shouldShowAutoReimbursementLimitOption?: boolean;

        /** Policy MCC Group settings */
        mccGroup?: Record<string, MccGroup>;

        /** Policy account ID configured for Expensify Card */
        policyAccountID?: number;

        /** Account executive guide assigned for the policy */
        assignedGuide?: {
            /** The guide's email */
            email: string;
        };

        /** Email address of the technical contact */
        technicalContact?: string;

        /** Indicate whether the Workspace plan can be downgraded */
        canDowngrade?: boolean;

        /** Policy level user created in-app export templates */
        exportLayouts?: Record<string, OnyxTypes.ExportTemplate>;

        isAttendeeTrackingEnabled?: boolean;

        /** Whether receipts are publicly viewable via URL without report access */
        isReceiptVisibilityPublic?: boolean;

        /** Validated users at the owner's email domain can join without admin approval. Undefined until loaded from the server. */
        automaticJoiningEnabled?: boolean;

        /** Whether the policy requires purchases to be on a company card */
        requireCompanyCardsEnabled?: boolean;

        /** Whether Expensify automatically copies newly published government distance rates onto this policy */
        shouldAutoUpdateGovernmentDistanceRates?: boolean;

        /** ISO country code an EUR workspace auto-updates government distance rates for, since the currency is shared by several supported countries */
        autoUpdateGovernmentRateCountry?: string;

        /** Whether distance expenses on this policy must come from a mapped route or a GPS track, which rules out the manual and odometer flows */
        requireMapOrGPS?: boolean;
    } & Partial<PendingJoinRequestPolicy>,
    | 'addWorkspaceRoom'
    | keyof ACHAccount
    | keyof Attributes
    | keyof WorkspaceTravelSettings
    | 'isHREnabled'
    | 'isMCPEnabled'
    | 'isRecruitingEnabled'
    | 'isTimeTrackingEnabled'
    | 'timeTrackingDefaultRate'
    | 'reimbursementCountries'
>;

/** Stages of policy connection sync */
type PolicyConnectionSyncStage = ValueOf<typeof CONST.POLICY.CONNECTIONS.SYNC_STAGE_NAME>;

/** Names of policy connection services */
type PolicyConnectionName = ConnectionName;

/** Policy connection sync progress state */
type PolicyConnectionSyncProgress = {
    stageInProgress: PolicyConnectionSyncStage;

    /** Name of the connected service */
    connectionName: ConnectionName;

    /** Timestamp of the connection */
    timestamp: string;

    /** Optional result payload shown after a completed sync */
    result?: MergeSyncResult;
};

/** Lets connection helpers accept the partial workspace rows returned by the exported-to selector. */
type PolicyConnectionsFields = Pick<Policy, 'connections'>;

/** Workspace types a user can create directly (Team/Corporate/Submit), e.g. when creating a draft workspace on the fly. */
type CreatableWorkspaceType = typeof CONST.POLICY.TYPE.TEAM | typeof CONST.POLICY.TYPE.CORPORATE | typeof CONST.POLICY.TYPE.SUBMIT;

export default Policy;

export type {
    CreatableWorkspaceType,
    PolicyConnectionsFields,
    AutoReportingOffset,
    PolicyReportField,
    PolicyReportFieldType,
    Unit,
    CustomUnit,
    Attributes,
    Rate,
    ReimbursementCountryInfo,
    RateAttributes,
    GovernmentRateSnapshot,
    TaxRate,
    TaxRates,
    TaxRatesWithDefault,
    CompanyAddress,
    IntegrationEntityMap,
    PolicyFeatureName,
    PolicyDetailsForNonMembers,
    PolicyConnectionName,
    PolicyConnectionSyncStage,
    PolicyConnectionSyncProgress,
    Connections,
    SageIntacctOfflineStateKeys,
    ConnectionName,
    UberReceiptPartner,
    AllConnectionName,
    Tenant,
    Account,
    QBONonReimbursableExportAccountType,
    QBDNonReimbursableExportAccountType,
    QBOReimbursableExportAccountType,
    QBOConnectionConfig,
    IntuitEnterpriseSuiteEntity,
    XeroTrackingCategory,
    NetSuiteConnection,
    ConnectionLastSync,
    QBDReimbursableExportAccountType,
    NetSuiteSubsidiary,
    NetSuiteCustomList,
    NetSuiteCustomSegment,
    NetSuiteCustomFieldMapping,
    NetSuiteAccount,
    NetSuiteCustomFormID,
    SageIntacctMappingValue,
    SageIntacctMappingType,
    SageIntacctMappingName,
    SageIntacctDimension,
    SageIntacctDataElementWithValue,
    NetSuiteMappingValues,
    SageIntacctDataElement,
    SageIntacctConnectionsConfig,
    SageIntacctExportConfig,
    FinancialForceConnectionConfig,
    FinancialForceFFAExportStatus,
    FinancialForceReportExportStatus,
    ACHAccount,
    ApprovalRule,
    ExpenseRule,
    CodingRule,
    NetSuiteConnectionConfig,
    MccGroup,
    Subrate,
    ProhibitedExpenses,
    CommuterExclusions,
    OfficeLocation,
    NetSuiteConnectionData,
    MergeApprovalMode,
    MergeHRConnectionConfig,
    MergeConnectionLastSync,
    MergeATSConnectionConfig,
    MergeATSConnectionData,
    MergeATSFilters,
    MergeATSApproverField,
    GustoConnectionConfig,
    ZenefitsConnectionConfig,
    Vendor,
    AgentRule,
    RilletExportDate,
    RilletVendor,
    RilletAccount,
    RilletCoding,
    RilletConnectionsConfig,
    RilletExport,
    RilletExportReimbursable,
    RilletBankAccount,
    RilletConnectionData,
    RilletAutoSync,
    RilletSettlementStream,
    RilletSettlementStreamCurrency,
    RilletSettlementStreamKey,
    RilletSettlementStreamOfflineFeedbackKey,
    RilletSync,
    RilletSubsidiary,
    DualEntryConnectionsConfig,
    DualEntryCompany,
    DualEntryCoding,
    DualEntryExportDate,
    DualEntryVendor,
    DualEntryAccount,
    DualEntryConnectionData,
    SettlementStream,
    SettlementStreamAccountSetting,
    SettlementStreamConnectionName,
    SettlementStreamCurrency,
    SettlementStreamKey,
    SettlementStreamOfflineFeedbackKey,
    DualEntryExport,
    DualEntryAutoSync,
    DualEntrySync,
    FinancialForceSyncedEntity,
    CampfireConnectionsConfig,
    CampfireSubsidiary,
    CampfireCoding,
    CampfireExportDate,
    CampfireVendor,
    CampfireAccount,
    CampfireConnectionData,
    CampfireExport,
    CampfireAutoSync,
    CampfireSync,
    DigitsExportDate,
    DigitsVendor,
    DigitsAccount,
    ZohoBooksExportDate,
    ZohoBooksVendor,
    ZohoBooksAccount,
    ZohoBooksBankAccount,
    BusinessCentralBankAccount,
    BusinessCentralCompany,
    BusinessCentralCoding,
    BusinessCentralCustomerMappings,
    BusinessCentralExport,
    BusinessCentralSync,
    BusinessCentralBankAccountSettingName,
    BusinessCentralCodingOfflineFeedbackKeys,
    CountConnectionsConfig,
    CountMappingValue,
    CountTagGroup,
    CountExport,
    CountExportDate,
    CountAccount,
    CountVendor,
    CountSync,
    CountAutoSync,
};

/**
 * The Zoho Books action module is the only importer of these config types, and Knip ignores that module until workspace screens import it.
 *
 * @public
 */
export type {ZohoBooksAutoSync, ZohoBooksCoding, ZohoBooksConnectionsConfig, ZohoBooksExport, ZohoBooksOrganization, ZohoBooksSync};

/**
 * The Digits action module is the only importer of these config types, and Knip ignores that module until workspace screens import it.
 *
 * @public
 */
export type {DigitsAutoSync, DigitsCoding, DigitsConnectionsConfig, DigitsExport, DigitsSync};

/**
 * The FreshBooks action module is the only importer of these config types, and Knip ignores that module until workspace screens import it.
 *
 * @public
 */
export type {FreshBooksBusiness, FreshBooksCategory, FreshBooksCoding, FreshBooksConnectionData, FreshBooksConnectionsConfig, FreshBooksTaxRate};

export type {OdooAccount, OdooCoding, OdooConnectionData, OdooConnectionsConfig, OdooExport, OdooJournal, OdooSubsidiary, OdooSync, OdooVendor};
