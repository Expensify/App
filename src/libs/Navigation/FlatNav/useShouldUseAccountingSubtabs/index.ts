import useShouldUseFlatNavigationBar from '@components/Navigation/FlatNavigationBar/useShouldUseFlatNavigationBar';

import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';

/** On web, Accounting has its own section only in the flat navigation bar, so subtabs need it too. */
function useShouldUseAccountingSubtabs() {
    const {isBetaEnabled} = usePermissions();
    const shouldUseFlatNavigationBar = useShouldUseFlatNavigationBar();

    return shouldUseFlatNavigationBar && isBetaEnabled(CONST.BETAS.ACCOUNTING_WORKFLOWS);
}

export default useShouldUseAccountingSubtabs;
