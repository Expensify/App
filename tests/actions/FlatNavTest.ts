import {setFlatNavSectionLastSearchKey} from '@libs/actions/FlatNav';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const {SEARCH_KEYS} = CONST.SEARCH;

describe('setFlatNavSectionLastSearchKey', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    it('should remember the last search of each section as the user moves between sections', async () => {
        // Given the user opened Card accruals in Accounting
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.UNAPPROVED_CARD);

        // When they move on to Needs approval in Reports, then to a search no section lists
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.APPROVE);
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.TOP_SPENDERS);
        await waitForBatchedUpdates();

        // Then each section keeps the search the user left it on, so returning to it reopens that search
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION)).toEqual({
            [FLAT_NAV.SECTION.ACCOUNTING]: SEARCH_KEYS.UNAPPROVED_CARD,
            [FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.APPROVE,
        });
    });

    it('should replace the search a section remembers when another search of that section opens', async () => {
        // Given the user had Needs approval open in Reports
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.APPROVE);

        // When they open all reports
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.REPORTS);
        await waitForBatchedUpdates();

        // Then Reports remembers all reports
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION)).toEqual({[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.REPORTS});
    });

    it('should remember nothing for a search no section lists', async () => {
        // Given the user opens Top spenders, which has no flat nav section
        // When it is recorded
        setFlatNavSectionLastSearchKey(SEARCH_KEYS.TOP_SPENDERS);
        await waitForBatchedUpdates();

        // Then nothing is written, so every section still opens its first search
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION)).toBeUndefined();
    });
});
