/**
 * Returns the sorted accountIDs of Expensify Guides. It reads the live personal details list, not the Search snapshot,
 * because a snapshot only holds the people in its results and guide checks need everyone.
 */
import CONST from '@src/CONST';
import type {PersonalDetailsList} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import {shareResult} from 'react-native-onyx';

import {useAllPersonalDetailsWithoutSnapshots} from './usePersonalDetails';

function getGuideAccountIDs(personalDetailsList: PersonalDetailsList): number[] {
    const guideAccountIDs: number[] = [];
    for (const personalDetails of Object.values(personalDetailsList)) {
        if (!personalDetails?.login || Str.extractEmailDomain(personalDetails.login) !== CONST.EMAIL.GUIDES_DOMAIN) {
            continue;
        }
        guideAccountIDs.push(personalDetails.accountID);
    }
    guideAccountIDs.sort((a, b) => a - b);
    return guideAccountIDs;
}

/**
 * Returns the accountIDs of every Expensify Guide (identified by login domain). Sorted so an unrelated
 * personal-details change selects a deep-equal array and subscribers don't re-render.
 */
const guideAccountIDsSelector = (personalDetailsList: OnyxEntry<PersonalDetailsList>): number[] => {
    if (!personalDetailsList) {
        return [];
    }
    return shareResult(getGuideAccountIDs, personalDetailsList);
};

function useGuideAccountIDs() {
    const [guideAccountIDs] = useAllPersonalDetailsWithoutSnapshots(guideAccountIDsSelector);
    return guideAccountIDs;
}

export default useGuideAccountIDs;
export {guideAccountIDsSelector};
