/** Reads the view the user saved for single-expense reports, so every screen shows such a report the same way. */
import {BetasContext} from '@components/OnyxListItemProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useContext} from 'react';

import useOnyx from './useOnyx';

function useSingleExpenseReportView() {
    const [singleExpenseReportView] = useOnyx(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW);

    // The saved view comes in the same OpenApp response as the betas. Unlike hasLoadedApp, the betas are also cleared
    // when switching to a copilot account, so they tell whether this account's saved view has arrived.
    const betas = useContext(BetasContext);

    return {
        singleExpenseReportView,
        shouldUseSingleExpenseTableView: singleExpenseReportView === CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
        isLoading: betas === undefined,
    };
}

export default useSingleExpenseReportView;
