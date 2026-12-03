import {getFlatNavSectionIDForSearchKey} from '@libs/Navigation/FlatNav/FlatNavUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/** Records a search as the last one open in its flat nav section, so the section row opens it again. */
function rememberFlatNavLastItem(searchKey: SearchKey | undefined) {
    const sectionID = getFlatNavSectionIDForSearchKey(searchKey);
    if (!sectionID || !searchKey) {
        return;
    }
    Onyx.merge(ONYXKEYS.FLAT_NAV_LAST_ITEM_KEYS, {[sectionID]: searchKey});
}

export default rememberFlatNavLastItem;
