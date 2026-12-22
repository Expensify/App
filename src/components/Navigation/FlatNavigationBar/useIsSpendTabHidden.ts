import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

/**
 * Whether flat navigation replaces the Spend tab with sections, so copy should name a section instead.
 * Unlike `useShouldUseFlatNavigationBar`, which is true only on wide web, this follows the beta alone, because narrow web and native drop the Spend tab too.
 */
function useIsSpendTabHidden() {
    const {isBetaEnabled} = usePermissions();

    return isBetaEnabled(CONST.BETAS.FLAT_NAV);
}

export default useIsSpendTabHidden;
