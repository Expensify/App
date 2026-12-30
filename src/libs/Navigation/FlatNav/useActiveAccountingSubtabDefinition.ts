import {useSearchQueryContext} from '@components/Search/SearchContext';

import type {AccountingSubtabDefinition} from './types';

import {getAccountingSubtabDefinition} from './FlatNavUtils';
import useShouldUseAccountingSubtabs from './useShouldUseAccountingSubtabs';

/**
 * The Accounting subtab of the current search, found from the search key alone so the Search header can afford it.
 * Components that list the subtab's visible searches compute them only while they are mounted.
 */
function useActiveAccountingSubtabDefinition(): AccountingSubtabDefinition | undefined {
    const shouldUseAccountingSubtabs = useShouldUseAccountingSubtabs();
    const {currentSearchKey} = useSearchQueryContext();

    return shouldUseAccountingSubtabs ? getAccountingSubtabDefinition(currentSearchKey) : undefined;
}

export default useActiveAccountingSubtabDefinition;
