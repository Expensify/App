import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

let allReports: OnyxCollection<Report>;
// Expense actions run outside React and read the chats synchronously; no UI subscribes, so connectWithoutView() is used.
Onyx.connectWithoutView({
    key: ONYXKEYS.COLLECTION.REPORT,
    callback: (value) => {
        allReports = value;
    },
});

function getAllReports(): OnyxCollection<Report> {
    return allReports;
}

export default getAllReports;
