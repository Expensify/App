import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

/** Keeps the displayed title heading and its width measurement aligned without changing CSV labels. */
function getSearchTitleColumnTranslationKey(type?: SearchDataTypes): TranslationPaths {
    return type === CONST.SEARCH.DATA_TYPES.EXPENSE ? 'workspace.common.reportTitle' : 'common.title';
}

export default getSearchTitleColumnTranslationKey;
