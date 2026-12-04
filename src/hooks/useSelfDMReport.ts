import DateUtils from '@libs/DateUtils';
import {buildOptimisticSelfDMReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import useOnyx from './useOnyx';
import useSelfDMReportID from './useSelfDMReportID';

type ResolvedSelfDMReport = {
    /** The real self DM report, `undefined` while it is still loading or when the account has none yet. */
    selfDMReport: OnyxEntry<Report>;
};

function useResolvedSelfDMReport(): ResolvedSelfDMReport {
    const selfDMReportID = useSelfDMReportID();
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selfDMReportID}`);
    return {selfDMReport};
}

function useSelfDMReport() {
    const {selfDMReport} = useResolvedSelfDMReport();
    return selfDMReport ?? buildOptimisticSelfDMReport(DateUtils.getDBTime());
}

export {useResolvedSelfDMReport};
export type {ResolvedSelfDMReport};
export default useSelfDMReport;
