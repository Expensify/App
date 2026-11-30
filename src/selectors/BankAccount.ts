import type {BankAccountList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const bankAccountByIDSelector = (bankAccountID: string | number | undefined) => (bankAccountList: OnyxEntry<BankAccountList>) =>
    bankAccountID ? bankAccountList?.[bankAccountID] : undefined;

/**
 * Returns a selector that picks the methodID of the bank account connected to the given workspace.
 */
const connectedBankAccountIDSelector = (policyID: string | undefined) => (bankAccountList: OnyxEntry<BankAccountList>) =>
    Object.values(bankAccountList ?? {}).find((bankAccount) => bankAccount?.accountData?.additionalData?.policyID === policyID)?.methodID;

export {bankAccountByIDSelector, connectedBankAccountIDSelector};
