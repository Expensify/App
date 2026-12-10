import useIsInlineEditLayout from '@hooks/useIsInlineEditLayout';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

/** Table edit mode is a wide-layout feature behind its beta */
function useIsTableEditAvailable() {
    const {isBetaEnabled} = usePermissions();
    const isInlineEditLayout = useIsInlineEditLayout();
    return isBetaEnabled(CONST.BETAS.TABLE_EDIT_MODE) && isInlineEditLayout;
}

export default useIsTableEditAvailable;
