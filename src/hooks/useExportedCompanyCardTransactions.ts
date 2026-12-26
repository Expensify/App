/** Loads expense details on direct thread entry without marking the owning report read. */
import {useEffect, useEffectEvent} from 'react';

import useOpenReport from './useOpenReport';

function useExportedCompanyCardTransactions(reportID: string) {
    const openReport = useOpenReport();
    const loadTransactions = useEffectEvent(() => {
        openReport({reportID, hasReportActions: true, shouldMarkAsRead: false, shouldKeepManualUnreadMarker: true});
    });
    useEffect(() => {
        loadTransactions();
    }, [reportID]);
}

export default useExportedCompanyCardTransactions;
