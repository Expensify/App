import isTeachersUnitePolicyID from '@libs/isTeachersUnitePolicyID';
import {canCreateExpensesOnPolicy} from '@libs/PolicyUtils';
import {getOutstandingReportsForUser, getOwnerReportsManagerIDs, isSelfDM} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';
import type {OutstandingReportsByPolicyID} from '@src/types/onyx/Report';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {OnyxEntry} from 'react-native-onyx';

import {loginListSelector} from '@selectors/PersonalDetails';

import useMappedPolicies from './useMappedPolicies';
import useOnyx from './useOnyx';
import useOutstandingReportsByPolicyID from './useOutstandingReportsByPolicyID';
import {usePersonalDetailsByIDs} from './usePersonalDetails';

/** Maps a policy to its ID when the report owner can create expenses on it, and to null when they cannot. */
const createEligiblePolicyIdMapper = (reportOwnerLogin: string | undefined) => (policy: OnyxEntry<Policy>) =>
    policy && canCreateExpensesOnPolicy(policy, reportOwnerLogin) ? policy.id : null;

export {createEligiblePolicyIdMapper};

function useManagerLogins(policyIDs: Array<string | undefined>, outstandingReportsByPolicyID: OnyxEntry<OutstandingReportsByPolicyID>, ownerAccountID: number | undefined) {
    return usePersonalDetailsByIDs(
        policyIDs.flatMap((policyID) => getOwnerReportsManagerIDs(outstandingReportsByPolicyID?.[policyID ?? CONST.DEFAULT_NUMBER_ID], ownerAccountID)),
        loginListSelector,
    );
}

/** Whether the outstanding reports of every workspace are listed, instead of those of the selected workspace only */
function shouldListAllPolicies(selectedPolicyID: string | undefined, personalPolicyID: string | undefined, selectedReport: OnyxEntry<Report>) {
    return !selectedPolicyID || selectedPolicyID === personalPolicyID || isSelfDM(selectedReport);
}

export default function useOutstandingReports(
    selectedReportID: string | undefined,
    selectedPolicyID: string | undefined,
    ownerAccountID: number | undefined,
    isEditing: boolean,
    reportOwnerLogin: string | undefined,
) {
    const outstandingReportsByPolicyID = useOutstandingReportsByPolicyID();
    const [personalPolicyID] = useOnyx(ONYXKEYS.PERSONAL_POLICY_ID);
    const [eligiblePoliciesID] = useMappedPolicies(createEligiblePolicyIdMapper(reportOwnerLogin));
    const [selectedReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${selectedReportID}`);
    const shouldUseAllPolicies = shouldListAllPolicies(selectedPolicyID, personalPolicyID, selectedReport);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    const eligibleWorkspacePolicyIDs = Object.values(eligiblePoliciesID ?? {}).filter(
        (policyID): policyID is string => !!policyID && policyID !== personalPolicyID && !isTeachersUnitePolicyID(policyID),
    );
    const [managersPersonalDetails] = useManagerLogins(shouldUseAllPolicies ? eligibleWorkspacePolicyIDs : [selectedPolicyID], outstandingReportsByPolicyID, ownerAccountID);

    // Early return if no reports are available to prevent useless loop
    if (!outstandingReportsByPolicyID || isEmptyObject(outstandingReportsByPolicyID)) {
        return [];
    }

    if (shouldUseAllPolicies) {
        return eligibleWorkspacePolicyIDs.flatMap((policyID) =>
            getOutstandingReportsForUser(
                policyID,
                ownerAccountID,
                reportOwnerLogin,
                rules,
                managersPersonalDetails,
                reportNameValuePairs,
                outstandingReportsByPolicyID[policyID] ?? {},
                isEditing,
            ),
        );
    }

    if (isTeachersUnitePolicyID(selectedPolicyID)) {
        return [];
    }

    // Null means the policy is loaded but the owner cannot create expenses on it. Undefined means the policy is not loaded yet.
    if (eligiblePoliciesID?.[`${ONYXKEYS.COLLECTION.POLICY}${selectedPolicyID}`] === null) {
        return [];
    }

    return getOutstandingReportsForUser(
        selectedPolicyID,
        ownerAccountID,
        reportOwnerLogin,
        rules,
        managersPersonalDetails,
        reportNameValuePairs,
        outstandingReportsByPolicyID?.[selectedPolicyID ?? CONST.DEFAULT_NUMBER_ID] ?? {},
        isEditing,
    );
}

export {shouldListAllPolicies};
