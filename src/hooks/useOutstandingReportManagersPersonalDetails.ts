/**
 * Personal details of the managers of the outstanding reports an expense can move to. Whether a processing report still takes
 * expenses depends on who it is waiting on, so moving an expense needs each destination manager's login.
 */
import type {OutstandingReportsByPolicyIDDerivedValue} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {usePersonalDetailsByIDs} from './usePersonalDetails';

function getOutstandingReportManagerIDs(outstandingReportsByPolicyID: OnyxEntry<OutstandingReportsByPolicyIDDerivedValue>) {
    return [...new Set(Object.values(outstandingReportsByPolicyID ?? {}).flatMap((reports) => Object.values(reports ?? {}).map((report) => report?.managerID)))];
}

function useOutstandingReportManagersPersonalDetails(outstandingReportsByPolicyID: OnyxEntry<OutstandingReportsByPolicyIDDerivedValue>) {
    return usePersonalDetailsByIDs(getOutstandingReportManagerIDs(outstandingReportsByPolicyID));
}

export default useOutstandingReportManagersPersonalDetails;
