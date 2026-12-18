import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';

type UpdateCountCardHasFeedParams = {
    /** The workspace where the setting is updated. */
    policyID: string;

    /** The company card feed, the same key `UpdateDigitsCardProgramAccount` takes. */
    feedKey: CardFeedWithNumber;

    /** Whether the feed already has a bank feed in COUNT, so its expenses export as expense receipts instead of transactions. */
    enabled: boolean;
};

export default UpdateCountCardHasFeedParams;
