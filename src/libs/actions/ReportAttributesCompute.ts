import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

function deferReportAttributesCompute() {
    Onyx.set(ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED, true);
}

function allowReportAttributesCompute() {
    Onyx.set(ONYXKEYS.RAM_ONLY_IS_REPORT_ATTRIBUTES_COMPUTE_DEFERRED, null);
}

export {deferReportAttributesCompute, allowReportAttributesCompute};
