/** Deletes the saved search that flat nav replaces with a fixed "My expenses" item, once the server has sent this session's data. */
import useDeleteSeededMyExpensesSearch from '@hooks/useDeleteSeededMyExpensesSearch';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

/**
 * Its own component, so its Onyx reads re-render only it and not AuthScreensInitHandler. It lives here and not on the Search page,
 * because that page mounts late on desktop web and never before the first visit on a narrow layout, while the saved search
 * already shows in the nav from the first screen.
 */
function DeleteSeededMyExpensesSearchHandler() {
    const {isBetaEnabled} = usePermissions();
    // isLoadingApp is persisted, so it can be false while the data is still a cached copy. This flag lands with the server's response.
    const [hasFreshAppData = false] = useOnyx(ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA);

    useDeleteSeededMyExpensesSearch(hasFreshAppData && isBetaEnabled(CONST.BETAS.FLAT_NAV));

    return null;
}

export default DeleteSeededMyExpensesSearchHandler;
