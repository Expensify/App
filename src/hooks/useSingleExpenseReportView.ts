/** Reads the view the user saved for single-expense reports, so every screen shows such a report the same way. */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

function useSingleExpenseReportView() {
    const [singleExpenseReportView] = useOnyx(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW);

    // The saved view comes in the same OpenApp response as the betas. Unlike hasLoadedApp, the betas are also cleared
    // when switching to a copilot account, so they tell whether this account's saved view has arrived. Any beta works
    // here, since only whether the betas are known matters.
    const {isBetaEnabledOrUnknown} = usePermissions();

    return {
        singleExpenseReportView,
        shouldUseSingleExpenseTableView: singleExpenseReportView === CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
        isLoading: isBetaEnabledOrUnknown(CONST.BETAS.ALL) === undefined,
    };
}

export default useSingleExpenseReportView;
