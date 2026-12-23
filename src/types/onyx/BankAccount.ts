import type CONST from '@src/CONST';
import type {FileObject} from '@src/types/utils/Attachment';

import type {ValueOf} from 'type-fest';

import type AccountData from './AccountData';
import type {BankName} from './Bank';
import type * as OnyxCommon from './OnyxCommon';
import type {WiseBusinessOnboarding} from './ReimbursementAccount';

/** Model of additional bank account data */
type BankAccountAdditionalData = {
    /** Is a Peer-To-Peer Debit Card */
    isP2PDebitCard?: boolean;

    /** Owners that can benefit from this bank account */
    beneficialOwners?: string[];

    currency?: string;
    bankName?: BankName;
    plaidAccountID?: string;

    /** Whether the bank account details were obtained for local transfer or international wire */
    fieldsType?: string;

    country?: string;
    isBillingCard?: boolean;

    /** Whether it's an AU withdrawal account that's only used for ABA files, which Expensify can't pay from directly */
    isForABA?: boolean;

    policyID?: string;
    corpay?: {
        /** Powerform files */
        achAuthorizationForm?: FileObject[];
    };

    /** Global reimbursement provider, derived by the server */
    globalReimbursementProvider?: ValueOf<typeof CONST.GLOBAL_REIMBURSEMENT_PROVIDER>;

    /** The business's Wise onboarding without its answers */
    wise?: Pick<WiseBusinessOnboarding, 'status'>;

    /** Whether the account is set up for global reimbursements. The backend rejects payments from a USD business account where this is false */
    isGlobalReimbursementEnabled?: boolean;

    /** First name of the bank account owner (OldDot field name) */
    firstName?: string;

    /** Last name of the bank account owner (OldDot field name) */
    lastName?: string;

    /** Legal first name of the bank account owner (NewDot field name) */
    legalFirstName?: string;

    /** Legal last name of the bank account owner (NewDot field name) */
    legalLastName?: string;

    /** City of the bank account owner's address */
    addressCity?: string;

    /** State of the bank account owner's address */
    addressState?: string;

    /** Street address of the bank account owner */
    addressStreet?: string;

    /** Zip code of the bank account owner's address */
    addressZipCode?: string;

    /** Phone number of the bank account owner */
    companyPhone?: string;

    /** External API verification results attached to the bank account */
    verifications?: {
        /** Responses from external verification APIs */
        externalApiResponses?: {
            /** Plaid assets verification state */
            plaidAssets?: {
                /** Whether the Plaid connection is broken and requires re-linking */
                needsFixing?: boolean;
            };
        };

        /** Present once the account is set up with Corpay for Global Reimbursement */
        corpay?: Record<string, unknown>;
    };
};

/** Model of bank account. Its pending fields also mark a Wise payment instrument being recorded, which has no field of its own */
type BankAccount = OnyxCommon.OnyxValueWithOfflineFeedback<
    {
        accountType?: typeof CONST.PAYMENT_METHODS.PERSONAL_BANK_ACCOUNT;

        /** string like 'Account ending in XXXX' */
        description?: string;

        /** Determines if the bank account is a default payment method */
        isDefault?: boolean;

        /** Determines if the bank account is a savings account */
        isSavings?: boolean;

        /** Determines if the bank account is an Expensify Card settlement account */
        isExpensifyCardSettlementAccount?: boolean;

        /** Date when the 3 micro amounts for validation were supposed to reach the bank account */
        validateCodeExpectedDate?: string;

        /** string like `bankAccount-<bankAccountID>` */
        key?: string;

        /** Alias for bankAccountID */
        methodID?: number;

        /** Alias for addressName */
        title?: string;

        /** All data related to the bank account */
        accountData?: AccountData;

        /** Currency code related to the bank account */
        bankCurrency: string;

        /** Country code related to the bank account */
        bankCountry: string;

        /** Whether an async action on this bank account is in flight (e.g. Plaid connect/fix) */
        isLoading?: boolean;

        /** Any additional error message to show */
        errors?: OnyxCommon.Errors;

        /** Errors keyed by the field they belong to */
        errorFields?: OnyxCommon.ErrorFields;

        /** Wise sandbox only: the onboarding simulation the server hasn't answered yet */
        pendingWiseSimulation?: ValueOf<typeof CONST.WISE.SIMULATION_ONBOARDING_EVENT>;
    },
    typeof CONST.WISE.PAYMENT_INSTRUMENT_FIELD
>;

/** Record of bank accounts, indexed by bankAccountID */
type BankAccountList = Record<string, BankAccount>;

export default BankAccount;
export type {BankAccountAdditionalData, BankAccountList};
