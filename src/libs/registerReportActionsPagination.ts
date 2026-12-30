import ONYXKEYS from '@src/ONYXKEYS';

import {READ_COMMANDS, WRITE_COMMANDS} from './API/types';
import {registerPaginationConfig} from './Middleware/Pagination';
import {getSortedReportActionsForDisplay} from './ReportActionsUtils';

let paginationConfigReady: Promise<void> | undefined;

function registerReportActionsPagination(): Promise<void> {
    if (paginationConfigReady) {
        return paginationConfigReady;
    }

    paginationConfigReady = registerPaginationConfig({
        initialCommand: WRITE_COMMANDS.OPEN_REPORT,
        previousCommand: READ_COMMANDS.GET_OLDER_ACTIONS,
        nextCommand: READ_COMMANDS.GET_NEWER_ACTIONS,
        resourceCollectionKey: ONYXKEYS.COLLECTION.REPORT_ACTIONS,
        pageCollectionKey: ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES,
        sortItems: getSortedReportActionsForDisplay,
        getItemID: (reportAction) => reportAction.reportActionID,
    });

    return paginationConfigReady;
}

export default registerReportActionsPagination;
