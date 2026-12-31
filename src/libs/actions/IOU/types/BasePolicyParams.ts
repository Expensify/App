import type * as OnyxTypes from '@src/types/onyx';
import type RecentlyUsedTags from '@src/types/onyx/RecentlyUsedTags';

import type {OnyxEntry} from 'react-native-onyx';

type BasePolicyParams = {
    policy?: OnyxEntry<OnyxTypes.Policy>;
    /** Personal and workspace cards supplied by the caller for Search cardholder matching. */
    cardList?: OnyxEntry<OnyxTypes.CardList>;
    policyTagList?: OnyxEntry<OnyxTypes.PolicyTagLists>;
    policyRecentlyUsedTags?: OnyxEntry<RecentlyUsedTags>;
    policyCategories?: OnyxEntry<OnyxTypes.PolicyCategories>;
    policyRecentlyUsedCategories?: OnyxEntry<OnyxTypes.RecentlyUsedCategories>;
};

export default BasePolicyParams;
