import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

function clearSubmitToEmployerReportID() {
    return Onyx.set(ONYXKEYS.RAM_ONLY_SUBMIT_TO_EMPLOYER_REPORT_ID, null);
}

// eslint-disable-next-line import/prefer-default-export -- Action files use named exports so callers stay consistent as more actions are added
export {clearSubmitToEmployerReportID};
