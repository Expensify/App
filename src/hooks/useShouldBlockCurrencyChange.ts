import {canUseMismatchedCurrencyPolicyBankAccount, doesPolicyHavePartiallySetupBankAccount} from '@libs/BankAccountUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

function useShouldBlockCurrencyChange(policyID: string | undefined): boolean {
    const {isBetaEnabled} = usePermissions();
    const isMismatchedReimbursementCurrencyBetaEnabled = isBetaEnabled(CONST.BETAS.MISMATCHED_REIMBURSEMENT_CURRENCY);

    return useOnyxState((state) => {
        const policy = state[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        const achAccount = policy?.achAccount;
        const reimbursementAccountAchState = state[ONYXKEYS.REIMBURSEMENT_ACCOUNT]?.achData?.state;
        const bankAccountList = state[ONYXKEYS.BANK_ACCOUNT_LIST];
        const achState = achAccount?.state ?? reimbursementAccountAchState;
        const hasVBA = achState === CONST.BANK_ACCOUNT.STATE.OPEN;
        const canUseMismatchedCurrency = canUseMismatchedCurrencyPolicyBankAccount(
            achAccount && {...achAccount, state: achAccount.state ?? achState},
            isMismatchedReimbursementCurrencyBetaEnabled,
            false,
            bankAccountList,
        );
        const hasPartiallySetupBankAccount = !!policyID && doesPolicyHavePartiallySetupBankAccount(bankAccountList, policyID);

        return (hasVBA && !canUseMismatchedCurrency) || hasPartiallySetupBankAccount;
    });
}

export default useShouldBlockCurrencyChange;
