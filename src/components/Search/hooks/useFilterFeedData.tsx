import useFeedKeysWithAssignedCards from '@hooks/useFeedKeysWithAssignedCards';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalAndWorkspaceCardList from '@hooks/usePersonalAndWorkspaceCardList';

import {getFeedOptions} from '@libs/SearchUIUtils';

import ONYXKEYS from '@src/ONYXKEYS';

function useFilterFeedData(value: string[] | undefined) {
    const {translate, localeCompare} = useLocalize();
    const [allFeeds] = useOnyx(ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_DOMAIN_MEMBER);
    const personalAndWorkspaceCards = usePersonalAndWorkspaceCardList();
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const [domains] = useOnyx(ONYXKEYS.COLLECTION.DOMAIN);
    const [expensifyCardSettings] = useOnyx(ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS);
    const [activeCardCountsByFeed] = useOnyx(ONYXKEYS.SEARCH_ACTIVE_CARD_COUNTS_BY_FEED);

    const feedKeysWithCards = useFeedKeysWithAssignedCards(activeCardCountsByFeed);

    const feedOptions = getFeedOptions(
        allFeeds,
        personalAndWorkspaceCards,
        translate,
        localeCompare,
        feedKeysWithCards,
        policies,
        domains,
        expensifyCardSettings,
        Object.keys(activeCardCountsByFeed ?? {}),
    );
    const feedValue = value ? feedOptions.filter((option) => value.includes(option.value)) : [];
    return {feedOptions, feedValue};
}

export default useFilterFeedData;
