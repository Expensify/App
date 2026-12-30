import usePermissions from '@hooks/usePermissions';

import {setFlatNavSectionLastSearchKey} from '@libs/actions/FlatNav';
import type {SearchKey} from '@libs/SearchKeyUtils';

import CONST from '@src/CONST';

import {useEffect} from 'react';

/**
 * Records the search on screen as the last one open in its flat nav section. Only a key the Search screen confirmed
 * is recorded: one guessed from the query type, e.g. before saved searches load, would overwrite another search.
 */
function useRememberFlatNavSectionSearch(searchKey: SearchKey | undefined, isSearchKeyConfirmed: boolean) {
    const {isBetaEnabled} = usePermissions();
    const shouldRemember = isSearchKeyConfirmed && isBetaEnabled(CONST.BETAS.FLAT_NAV);

    useEffect(() => {
        if (!shouldRemember || !searchKey) {
            return;
        }
        setFlatNavSectionLastSearchKey(searchKey);
    }, [shouldRemember, searchKey]);
}

export default useRememberFlatNavSectionSearch;
