import rememberFlatNavLastItem from '@libs/actions/FlatNavLastItem';
import FLAT_NAV from '@libs/Navigation/FlatNav/FLAT_NAV';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import getOnyxValue from '../utils/getOnyxValue';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const {SEARCH_KEYS} = CONST.SEARCH;

describe('rememberFlatNavLastItem', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
    });

    it('should remember the last search of each section as the user moves between sections', async () => {
        // Given the user opened Card accruals in Accounting
        rememberFlatNavLastItem(SEARCH_KEYS.UNAPPROVED_CARD);

        // When they move on to Needs approval in Reports, then to a search no section lists
        rememberFlatNavLastItem(SEARCH_KEYS.APPROVE);
        rememberFlatNavLastItem(SEARCH_KEYS.TOP_SPENDERS);
        await waitForBatchedUpdates();

        // Then each section keeps the search the user left it on, so returning to it reopens that search
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS)).toEqual({
            [FLAT_NAV.SECTION.ACCOUNTING]: SEARCH_KEYS.UNAPPROVED_CARD,
            [FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.APPROVE,
        });
    });

    it('should replace the search a section remembers when another search of that section opens', async () => {
        // Given the user had Needs approval open in Reports
        rememberFlatNavLastItem(SEARCH_KEYS.APPROVE);

        // When they open My reports
        rememberFlatNavLastItem(SEARCH_KEYS.REPORTS);
        await waitForBatchedUpdates();

        // Then Reports remembers My reports
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS)).toEqual({[FLAT_NAV.SECTION.REPORTS]: SEARCH_KEYS.REPORTS});
    });

    it('should remember nothing when no search is open', async () => {
        // Given no search has been opened yet
        // When the current search key is undefined
        rememberFlatNavLastItem(undefined);
        await waitForBatchedUpdates();

        // Then nothing is written, so every section still opens its first search
        expect(await getOnyxValue(ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS)).toBeUndefined();
    });
});
