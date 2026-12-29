import type {BaseForm} from './Form';

/** The bank's check of the account holder's name, sent when the user has to accept the result before the account is added */
type WiseVerificationOfPayee = {
    /** Wise's outcome of the check, such as PARTIAL_FAILURE */
    status: string;

    /** Draft key of the answer the bank checked, empty when Wise named none */
    field: string;

    /** The name the bank holds the account under, empty when Wise did not share it */
    nameOnAccount: string;

    /** The user may add the account with the same answers by confirming them again */
    canConfirm: boolean;
};

type InternationalBankAccountForm = BaseForm & Record<string, string> & {verificationOfPayee?: WiseVerificationOfPayee | null};

export type {InternationalBankAccountForm, WiseVerificationOfPayee};
