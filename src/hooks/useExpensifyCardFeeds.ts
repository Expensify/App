import {getLinkedPolicyIDsFromExpensifyCardSettings, getPreferredPolicyFromExpensifyCardSettings, isPolicyIDInLinkedExpensifyCardPolicyList} from '@libs/CardUtils';
import type {CardProgramKey} from '@libs/CardUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ExpensifyCardSettings} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import useOnyx from './useOnyx';
import useWorkspaceAccountID from './useWorkspaceAccountID';

/**
 * The Expensify Card settings of the feeds this workspace owns or is linked to.
 *
 * @param programKeys - the programs whose links count, all of them by default, Travel Billing included
 */
function useExpensifyCardFeeds(policyID: string | undefined, programKeys?: readonly CardProgramKey[]) {
    const workspaceAccountID = useWorkspaceAccountID(policyID);

    const getAllExpensifyCardFeeds = (cardSettings: OnyxCollection<ExpensifyCardSettings>) => {
        const matchingEntries = Object.entries(cardSettings ?? {}).filter(([key, settings]) => {
            const isDomainFeed =
                !!(policyID && isPolicyIDInLinkedExpensifyCardPolicyList(getLinkedPolicyIDsFromExpensifyCardSettings(settings, programKeys), policyID)) ||
                (!!policyID && getPreferredPolicyFromExpensifyCardSettings(settings, programKeys)?.toUpperCase() === policyID.toUpperCase());
            const isWorkspaceFeed = key.includes(workspaceAccountID.toString()) && settings && Object.keys(settings).length > 1;
            return isDomainFeed || isWorkspaceFeed;
        });

        return Object.fromEntries(matchingEntries);
    };

    const [allExpensifyCardFeeds] = useOnyx(ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS, {
        selector: getAllExpensifyCardFeeds,
    });

    return allExpensifyCardFeeds;
}

export default useExpensifyCardFeeds;
