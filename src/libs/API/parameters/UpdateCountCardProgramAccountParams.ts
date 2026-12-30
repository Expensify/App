import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {CountAccount} from '@src/types/onyx/Policy';

type UpdateCountCardProgramAccountParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The company card feed whose account changes. */
    feedKey: CardFeedWithNumber;

    /** The COUNT account the feed exports to. An empty string removes the feed's account, so it uses the company card account again. */
    cardProgramAccountID: CountAccount['id'];
};

export default UpdateCountCardProgramAccountParams;
