/**
 * Decides whether a personal card connection that adds several cards asks the user if they are company cards before importing them.
 * Only workspace admins can act on the answer, and users who already confirmed the "Is this a personal card?" warning in this attempt aren't asked twice.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type {AddNewPersonalCard} from '@src/types/onyx/PersonalCard';

import type {OnyxEntry} from 'react-native-onyx';

import useHasActiveAdminPolicies from './useHasActiveAdminPolicies';
import useOnyx from './useOnyx';

const hasSeenPersonalCardWarningSelector = (addNewPersonalCard: OnyxEntry<AddNewPersonalCard>) => !!addNewPersonalCard?.data?.hasSeenPersonalCardWarning;

function useShouldConfirmMultiplePersonalCards(): boolean {
    const hasActiveAdminPolicies = useHasActiveAdminPolicies();
    const [hasSeenPersonalCardWarning = false] = useOnyx(ONYXKEYS.ADD_NEW_PERSONAL_CARD, {selector: hasSeenPersonalCardWarningSelector});
    return hasActiveAdminPolicies && !hasSeenPersonalCardWarning;
}

export default useShouldConfirmMultiplePersonalCards;
