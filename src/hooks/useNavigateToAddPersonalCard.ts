import {isDirectFeed} from '@libs/CardUtils';
import Navigation from '@libs/Navigation/Navigation';
// eslint-disable-next-line no-restricted-imports -- personal card limit is a billing check
import {isPaidGroupPolicy} from '@libs/PolicyUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import useBankLinkedPersonalCards from './useBankLinkedPersonalCards';
import useCardFeedsForActivePolicies from './useCardFeedsForActivePolicies';
import useOnyx from './useOnyx';

/** Starts adding a personal card: upgrade page past the free limit, company card warning when a workspace has a direct feed. */
function useNavigateToAddPersonalCard() {
    const [allPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const personalCardList = useBankLinkedPersonalCards();
    const {cardFeedsByPolicy} = useCardFeedsForActivePolicies();

    const isUpgradeRequired = Object.keys(personalCardList).length >= 2 && !Object.values(allPolicies ?? {}).some(isPaidGroupPolicy);

    const navigateToAddPersonalCard = () => {
        if (isUpgradeRequired) {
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

    return {navigateToAddPersonalCard, isUpgradeRequired};
}

export default useNavigateToAddPersonalCard;
