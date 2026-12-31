import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

function clearSubmitToEmployerReportID() {
    return Onyx.set(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID, null);
}

export {clearSubmitToEmployerReportID};
