/** Deletes the saved search that flat nav replaces with a fixed "My expenses" item, once the app has loaded. */
import useDeleteSeededMyExpensesSearch from '@hooks/useDeleteSeededMyExpensesSearch';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

import type {OnyxEntry} from 'react-native-onyx';

type DeleteSeededMyExpensesSearchHandlerProps = {
    /** Whether the app is still loading its initial data, so the delete waits for the policies and saved searches. */
    isLoadingApp: OnyxEntry<boolean>;
};

/**
 * Its own component, so its Onyx reads re-render only it and not AuthScreensInitHandler. It lives here and not on the Search page,
 * because that page mounts late on desktop web and never before the first visit on a narrow layout, while the saved search
 * already shows in the nav from the first screen.
 */
function DeleteSeededMyExpensesSearchHandler({isLoadingApp}: DeleteSeededMyExpensesSearchHandlerProps) {
    const {isBetaEnabled} = usePermissions();

    useDeleteSeededMyExpensesSearch(isLoadingApp === false && isBetaEnabled(CONST.BETAS.FLAT_NAV));

    return null;
}

export default DeleteSeededMyExpensesSearchHandler;
