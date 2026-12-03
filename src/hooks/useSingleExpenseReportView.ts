/** Applies the rollout gate before a saved single-expense view can affect report rendering. */
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import useOnyx from './useOnyx';
import usePermissions from './usePermissions';

function useSingleExpenseReportView() {
    const [singleExpenseReportView, singleExpenseReportViewMetadata] = useOnyx(ONYXKEYS.NVP_SINGLE_EXPENSE_REPORT_VIEW);
    const {isBetaEnabled, isBetaEnabledOrUnknown} = usePermissions();
    const isSingleExpenseTableViewEnabled = isBetaEnabled(CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW);

    return {
        singleExpenseReportView,
        isSingleExpenseTableViewEnabled,
        shouldUseSingleExpenseTableView: isSingleExpenseTableViewEnabled && singleExpenseReportView === CONST.REPORT_LAYOUT.SINGLE_EXPENSE_VIEW.TABLE,
        // eslint-disable-next-line rulesdir/no-onyx-loading-status -- Route replacement must distinguish a missing preference from one that has not hydrated yet.
        isLoading: singleExpenseReportViewMetadata.status === 'loading' || isBetaEnabledOrUnknown(CONST.BETAS.SINGLE_EXPENSE_TABLE_VIEW) === undefined,
    };
}

export default useSingleExpenseReportView;
