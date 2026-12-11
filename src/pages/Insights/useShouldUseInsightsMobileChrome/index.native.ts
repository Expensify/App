import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';

/** Insights is reached through the More menu of the flat navigation tab bar on native, so the mobile layout follows the same beta. Narrow web keeps the old tab bar and the old layout. */
function useShouldUseInsightsMobileChrome() {
    const {isBetaEnabled} = usePermissions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    return shouldUseNarrowLayout && isBetaEnabled(CONST.BETAS.FLAT_NAV);
}

export default useShouldUseInsightsMobileChrome;
