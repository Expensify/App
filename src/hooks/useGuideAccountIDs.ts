/**
 * Returns the sorted accountIDs of Expensify Guides. It reads the live personal details list, not the Search snapshot,
 * because a snapshot only holds the people in its results and guide checks need everyone.
 */
import {guideAccountIDsSelector} from '@selectors/PersonalDetails';

import {useAllPersonalDetailsWithoutSnapshots} from './usePersonalDetails';

function useGuideAccountIDs() {
    const [guideAccountIDs] = useAllPersonalDetailsWithoutSnapshots(guideAccountIDsSelector);
    return guideAccountIDs;
}

export default useGuideAccountIDs;
