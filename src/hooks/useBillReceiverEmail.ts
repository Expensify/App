import {getBillReceiverEmail} from '@libs/BillUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useOnyxState from './useOnyxState';
import usePermissions from './usePermissions';

/** Returns the technical contact who receives the bills that the current user creates, or undefined when the user can't create bills. */
function useBillReceiverEmail(): string | undefined {
    const {isBetaEnabled} = usePermissions();
    const isBillPayBetaEnabled = isBetaEnabled(CONST.BETAS.NEW_DOT_BILL_PAY);

    // Policies are in the Search snapshot, which can hold only some of them, so Search reads them live like other screens.
    return useOnyxState(
        (state) =>
            isBillPayBetaEnabled
                ? getBillReceiverEmail({
                      email: state[ONYXKEYS.SESSION]?.email,
                      isFromPublicDomain: state[ONYXKEYS.ACCOUNT]?.isFromPublicDomain,
                      policies: state[ONYXKEYS.COLLECTION.POLICY],
                      domains: state[ONYXKEYS.COLLECTION.DOMAIN],
                  })
                : undefined,
        {shouldUseLiveData: true},
    );
}

export default useBillReceiverEmail;
