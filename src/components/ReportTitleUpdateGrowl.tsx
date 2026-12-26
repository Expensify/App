/** Shows server-confirmed title save results even after the Details panel closes. */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import Growl from '@libs/Growl';

import {clearReportTitleUpdateResults} from '@userActions/Report';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect} from 'react';

function ReportTitleUpdateGrowl() {
    const [results] = useOnyx(ONYXKEYS.RAM_ONLY_REPORT_TITLE_UPDATE_RESULTS);
    const {translate} = useLocalize();

    useEffect(() => {
        const entries = Object.entries(results ?? {});
        if (!entries.length) {
            return;
        }
        clearReportTitleUpdateResults(entries.map(([requestID]) => requestID));
        const didSucceed = entries.every(([, result]) => result);
        if (didSucceed) {
            Growl.success({bodyText: translate('report.titleUpdated')});
        } else {
            Growl.error({bodyText: translate('report.genericUpdateReportNameEditFailureMessage')});
        }
    }, [results, translate]);

    return null;
}

export default ReportTitleUpdateGrowl;
