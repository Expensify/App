import type {BankName} from './Bank';

/** Default deposit bank account of each workspace member that has one, indexed by accountID. Only sent to workspace admins. */
type PolicyMemberBankAccounts = Record<
    string,
    {
        /** Whether the member has a default deposit account */
        hasBankAccount?: boolean;

        /** Name of the bank, used to pick its icon. Not always sent, even when the member has a bank account */
        bankName?: BankName;

        /** Last four digits of the account number. Not always sent, even when the member has a bank account */
        bankAccountLastFour?: string;
    }
>;

export default PolicyMemberBankAccounts;
