import {openDepositAccountSetup} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import {useRoute} from '@react-navigation/native';
import {useEffect, useEffectEvent, useState} from 'react';

import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/**
 * Fetches the reimbursement countries the deposit account flows need and reports whether that is in flight.
 * Each page of the flow is its own navigation, so this only fires on the first page or when landing mid-flow.
 */
function useLoadDepositAccountSetup(): boolean {
    const route = useRoute();
    const [isFlowEntryMount] = useState(() => !(route.params as {subPage?: string} | undefined)?.subPage);
    const [isLoadingDepositAccountSetup, metadata] = useOnyx(ONYXKEYS.RAM_ONLY_IS_LOADING_DEPOSIT_ACCOUNT_SETUP);
    const isReadingFlagFromOnyx = isLoadingOnyxValue(metadata);

    const loadDepositAccountSetup = useEffectEvent(() => {
        if (!isFlowEntryMount && isLoadingDepositAccountSetup !== undefined) {
            return;
        }
        openDepositAccountSetup();
    });

    useNetwork({
        onReconnect: () => {
            // A read cut off by the disconnect never gets a response, so the loading flag would never clear
            if (!isLoadingDepositAccountSetup) {
                return;
            }
            openDepositAccountSetup();
        },
    });

    useEffect(() => {
        if (isReadingFlagFromOnyx) {
            return;
        }
        loadDepositAccountSetup();
    }, [isReadingFlagFromOnyx]);

    return isLoadingDepositAccountSetup ?? true;
}

export default useLoadDepositAccountSetup;
