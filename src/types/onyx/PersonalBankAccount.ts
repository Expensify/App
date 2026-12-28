import type {TranslationPaths} from '@src/languages/types';
import type {Route} from '@src/ROUTES';
import type {PersonalBankAccountForm} from '@src/types/form/PersonalBankAccountForm';

import type * as OnyxCommon from './OnyxCommon';

/** Model of personal bank account */
type PersonalBankAccount = {
    /** An error message to display to the user */
    errors?: OnyxCommon.Errors;

    /** Error objects keyed by field name containing errors keyed by microtime */
    errorFields?: OnyxCommon.ErrorFields;

    /** Whether we should show the view that the bank account was successfully added */
    shouldShowSuccess?: boolean;

    /** Whether the form is loading */
    isLoading?: boolean;

    /** The account ID of the selected bank account from Plaid */
    plaidAccountID?: string;

    /** Any reportID we should redirect to at the end of the flow */
    exitReportID?: string;

    /** The policyID of the workspace for which the bank account is being added */
    policyID?: string;

    /** Where the bank account addition was started, e.g., from the Invoices page or Wallet page */
    source?: string;

    /** If set, continue with the KYC flow after adding a PBA. This specifies the fallback route to use. */
    onSuccessFallbackRoute?: Route;

    /** The bank account ID being updated in the personal info update flow */
    bankAccountID?: number;

    /** What the bank account being updated had when the flow opened. Submitting overwrites the saved account optimistically, so the discard guard compares edits against this copy. */
    initialPersonalInfo?: Partial<PersonalBankAccountForm>;

    /** What the user typed in the address step, or in a step opened from the confirmation step, and hasn't confirmed yet. It never gets submitted. It tells the discard guard there is something to lose, and the address step shows it again when the user comes back. */
    unconfirmedEdits?: Partial<PersonalBankAccountForm> | null;

    /** API error stored separately from `errors` to avoid blocking FormProvider resubmission */
    updateError?: TranslationPaths | null;
};

export default PersonalBankAccount;
