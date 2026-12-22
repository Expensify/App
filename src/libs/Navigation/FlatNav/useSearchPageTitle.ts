/**
 * Resolves the Search page title: the current flat nav section's title, or the data type name when the Spend tab is hidden.
 */
import useIsSpendTabHidden from '@components/Navigation/FlatNavigationBar/useIsSpendTabHidden';
import {useSearchQueryContext} from '@components/Search/SearchContext';

import useLocalize from '@hooks/useLocalize';

import {getSearchKeyForDataType} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import {getFlatNavSectionDefinitionForSearchKey} from './FlatNavUtils';

/** The name of the data type a search shows, for searches that no flat nav section lists. */
function getTranslationPathForDataType(type: SearchDataTypes | undefined): TranslationPaths | undefined {
    if (type === CONST.SEARCH.DATA_TYPES.CHAT) {
        return 'common.chats';
    }
    if (type === CONST.SEARCH.DATA_TYPES.TASK) {
        return 'common.tasks';
    }
    if (type === CONST.SEARCH.DATA_TYPES.BILL) {
        return 'billPay.bills';
    }
    return getFlatNavSectionDefinitionForSearchKey(getSearchKeyForDataType(type))?.translationPath;
}

/**
 * Without a Spend tab to name the Search page after, the title is the current section, or the data type when no section lists the search.
 */
function useSearchPageTitle(): string {
    const {translate} = useLocalize();
    const isSpendTabHidden = useIsSpendTabHidden();
    const {currentSearchKey, currentSearchQueryJSON} = useSearchQueryContext();

    if (!isSpendTabHidden) {
        return translate('common.spend');
    }
    return translate(getFlatNavSectionDefinitionForSearchKey(currentSearchKey)?.translationPath ?? getTranslationPathForDataType(currentSearchQueryJSON?.type) ?? 'common.spend');
}

export default useSearchPageTitle;
