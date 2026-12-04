import useOnyx from '@hooks/useOnyx';

import getHomeReportIndex from '@pages/home/getHomeReportIndex';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxCollection} from 'react-native-onyx';

import {accountIDSelector} from '@selectors/Session';

function useTripRoomReportIDs(): readonly string[] {
    const [accountID = CONST.DEFAULT_NUMBER_ID] = useOnyx(ONYXKEYS.SESSION, {selector: accountIDSelector});
    // IDs only, so writes to a trip room's other fields don't re-render Home.
    const [tripRoomReportIDs] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {
        selector: (reports: OnyxCollection<Report>) => getHomeReportIndex(reports, accountID).tripRoomReportIDs,
    });

    return tripRoomReportIDs ?? CONST.EMPTY_ARRAY;
}

export default useTripRoomReportIDs;
