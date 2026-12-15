import useIsDefaultWorkspaceCollectingDepositAccounts from '@hooks/useIsDefaultWorkspaceCollectingDepositAccounts';
import useOnyx from '@hooks/useOnyx';

import BankAccountModel from '@libs/models/BankAccount';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {BankAccountList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

const hasDepositAccountSelector = (bankAccountList: OnyxEntry<BankAccountList>): boolean =>
    Object.values(bankAccountList ?? {}).some((bankAccountJSON) => {
        const bankAccount = new BankAccountModel(bankAccountJSON);
        const type = bankAccount.getType();
        return bankAccount.isOpen() && type === CONST.BANK_ACCOUNT.TYPE.PERSONAL;
    });

function useTimeSensitiveAddDepositAccount() {
    const [hasDepositAccount = false] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: hasDepositAccountSelector});
    const isCollectingDepositAccounts = useIsDefaultWorkspaceCollectingDepositAccounts();

    return {shouldShowAddDepositAccount: !hasDepositAccount && isCollectingDepositAccounts};
}

export default useTimeSensitiveAddDepositAccount;
