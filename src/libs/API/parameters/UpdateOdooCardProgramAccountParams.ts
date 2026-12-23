import type {CardFeedWithNumber} from '@src/types/onyx/CardFeeds';
import type {OdooAccount} from '@src/types/onyx/Policy';

type UpdateOdooCardProgramAccountParams = {
    policyID: string;
    feedKey: CardFeedWithNumber;
    cardProgramAccountID: OdooAccount['id'];
};

export default UpdateOdooCardProgramAccountParams;
