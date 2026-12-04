import type {FlatNavSectionID} from '@libs/Navigation/FlatNav/types';
import type {SearchKey} from '@libs/SearchKeyUtils';

/** The search the user last had open in each flat nav section, so a section row can open it again */
type FlatNavLastSearchKeyBySection = Partial<Record<FlatNavSectionID, SearchKey>>;

export default FlatNavLastSearchKeyBySection;
