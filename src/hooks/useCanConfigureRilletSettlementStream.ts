/**
 * Rillet syncs settlements from the workspace's own card feed. Linked domain feeds settle separately.
 */
import {hasUKEUExpensifyCardProgram} from '@libs/AccountingSettlementStreamUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy} from '@src/types/onyx';
import type {RilletSettlementStreamCurrency} from '@src/types/onyx/Policy';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';

function useCanConfigureRilletSettlementStream(policy: OnyxEntry<Policy>, currency: RilletSettlementStreamCurrency | undefined): boolean {
    const [hasMatchingProgram] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${policy?.policyAccountID}`, {
        selector: (settings) => !!currency && hasUKEUExpensifyCardProgram(settings, currency),
    });

    return !!policy?.areExpensifyCardsEnabled && !!hasMatchingProgram;
}

export default useCanConfigureRilletSettlementStream;
