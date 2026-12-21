import type {CompanyCardFeedWithNumber} from '@src/types/onyx/CardFeeds';

type OpenPolicyCompanyCardDetailsPageParams = {
    domainAccountID: number;
    policyID: string;
    feed: CompanyCardFeedWithNumber;
    cardID: number;
};

export default OpenPolicyCompanyCardDetailsPageParams;
