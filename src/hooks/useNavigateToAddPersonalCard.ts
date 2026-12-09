import {isDirectFeed} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
// eslint-disable-next-line no-restricted-imports -- the personal card limit applies to accounts without a paid workspace, so this is a billing check
import {isPaidGroupPolicy} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import useBankLinkedPersonalCards from './useBankLinkedPersonalCards';
import useCardFeedsForActivePolicies from './useCardFeedsForActivePolicies';
import useOnyx from './useOnyx';

/**
 * Returns a function that starts adding a personal card. Without a paid workspace, a third personal card needs an upgrade first.
 * When a workspace has a direct company card feed, the user is warned the card may be a company card first.
 */
function useNavigateToAddPersonalCard() {
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalCardList = useBankLinkedPersonalCards();
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();

    return () => {
        const hasPaidGroupPolicy = Object.values(allPolicies ?? {}).some(isPaidGroupPolicy);
        if (!hasPaidGroupPolicy && Object.keys(personalCardList).length >= 2) {
            Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_UPGRADE);
            return;
        }
        const hasDirectFeed = Object.values(cardFeedsByPolicy).some((feeds) => feeds.some((feed) => isDirectFeed(feed.feed)));
        if (hasDirectFeed) {
            Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_WARNING);
            return;
        }
        Navigation.navigate(ROUTES.SETTINGS_WALLET_PERSONAL_CARD_ADD_NEW);
    };
}

export default useNavigateToAddPersonalCard;
