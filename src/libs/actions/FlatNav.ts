import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/** Records a search as the last one open in its flat nav section, so the section opens it again. */
function setFlatNavSectionLastSearchKey(searchKey: SearchKey) {
    const sectionID = getFlatNavSectionIDForSearchKey(searchKey);
    if (!sectionID) {
        return;
    }
    Onyx.merge(ONYXKEYS.FLAT_NAV_LAST_SEARCH_KEY_BY_SECTION, {[sectionID]: searchKey});
}

export {
    // eslint-disable-next-line import/prefer-default-export -- Action files in src/libs/actions/ use named exports by convention so callers stay consistent as more actions are added
    setFlatNavSectionLastSearchKey,
};
