import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import CONST from '@src/CONST';

/** On native, More opens Accounting only in the flat nav tab bar. Wide tablets keep the Spend column, which lists every search. */
function useShouldUseAccountingSubtabs() {
    const {isBetaEnabled} = usePermissions();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    return shouldUseNarrowLayout && isBetaEnabled(CONST.BETAS.FLAT_NAV) && isBetaEnabled(CONST.BETAS.ACCOUNTING_WORKFLOWS);
}

export default useShouldUseAccountingSubtabs;
