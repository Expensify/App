import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

/**
 * Whether the Spend tab is hidden because the user navigates with flat navigation, so copy should point to Reports instead of Spend > Reports.
 * Unlike `useShouldUseFlatNavigationBar`, which is always false on native, this follows the beta alone: the native tab bar switches to flat navigation whatever the layout.
 */
function useIsSpendTabHidden() {
    const {isBetaEnabled} = usePermissions();

    return isBetaEnabled(CONST.BETAS.FLAT_NAV);
}

export default useIsSpendTabHidden;
