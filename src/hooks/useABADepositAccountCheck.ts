import {isPolicyPayingViaABA} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useDefaultExpensePolicy from './useDefaultExpensePolicy';
import useOnyx from './useOnyx';

/**
 * Whether a deposit account for the picked country goes through the ABA form, which is the case for Australia when the user's default workspace
 * pays with ABA files. The deposit account country steps only know that once OpenDepositAccountSetup returns, so they wait for it.
 */
function useABADepositAccountCheck(selectedCountry: string) {
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const [isLoadingDepositAccountSetup = true] = useOnyx(ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP);
    const isAustralia = selectedCountry === CONST.COUNTRY.AU;

    return {
        isCheckingABAWorkspace: isAustralia && isLoadingDepositAccountSetup,
        shouldUseABAForm: isAustralia && isPolicyPayingViaABA(defaultExpensePolicy),
    };
}

export default useABADepositAccountCheck;
