import {navigationRef} from '@libs/Navigation/Navigation';

import SCREENS from '@src/SCREENS';

const isRHPOnSearchMoneyRequestReportPage = (): boolean => {
    const rootState = navigationRef.getRootState();
    if (!rootState) {
        return false;
    }

    const lastRootRoute = rootState.routes.at(-2);
    const lastNestedRoute = lastRootRoute?.state?.routes?.at(-1);
    return lastNestedRoute?.name === SCREENS.SEARCH.MONEY_REQUEST_REPORT;
};

export default isRHPOnSearchMoneyRequestReportPage;
