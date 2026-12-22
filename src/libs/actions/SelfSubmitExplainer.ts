import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

/** The explainer shows once per account, so opening it for one report settles every other pending one. */
function clearSelfSubmitExplainerPendingReports() {
    return Onyx.set(ONYXKEYS.SELF_SUBMIT_EXPLAINER_PENDING_REPORTS, null);
}

function clearSubmitToEmployerReportID() {
    return Onyx.set(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID, null);
}

export {clearSelfSubmitExplainerPendingReports, clearSubmitToEmployerReportID};
