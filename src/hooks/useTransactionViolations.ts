import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getDistanceRateCustomUnitRate} from '@libs/PolicyUtils';
import {getVisibleTransactionViolations, isDistanceRequest} from '@libs/TransactionUtils';
import {syncCustomUnitOutOfPolicyViolation, syncCustomUnitRateOutOfDateRangeViolation} from '@libs/Violations/ViolationsUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, TransactionViolation, TransactionViolations} from '@src/types/onyx';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxEntry} from 'react-native-onyx';

import {loginSelector} from '@selectors/PersonalDetails';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useDistanceRateOriginalPolicy from './useDistanceRateOriginalPolicy';
import useOnyx from './useOnyx';
import {usePersonalDetail} from './usePersonalDetails';

/**
 * @param policyOverride Used as the policy for every violation check, and skips the distance-rate policy lookup.
 * @param reportPolicyFromCaller The report's policy, already narrowed by a caller that subscribes to it with a selector.
 * It only replaces this hook's own policy subscription, so unrelated policy writes don't re-render the caller, and still goes through the distance-rate lookup.
 */
function useTransactionViolations(
    transactionID?: string,
    shouldShowRterForSettledReport = true,
    policyOverride?: OnyxEntry<Policy>,
    reportPolicyFromCaller?: OnyxEntry<Policy>,
): TransactionViolations {
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION}${getNonEmptyStringOnyxID(transactionID)}`);
    const [transactionViolations = getEmptyArray<TransactionViolation>()] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}${transactionID}`);
    const [iouReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`);
    const [ownerLogin] = usePersonalDetail(iouReport?.ownerAccountID, loginSelector);
    const [subscribedReportPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${reportPolicyFromCaller ? undefined : iouReport?.policyID}`);
    const reportPolicy = reportPolicyFromCaller ?? subscribedReportPolicy;
    const customUnitRateID = isDistanceRequest(transaction) ? transaction?.comment?.customUnit?.customUnitRateID : undefined;
    const shouldLookupDistancePolicy = !policyOverride && !!customUnitRateID && !getDistanceRateCustomUnitRate(reportPolicy, customUnitRateID);
    const distanceOriginalPolicy = useDistanceRateOriginalPolicy(customUnitRateID, shouldLookupDistancePolicy);
    const policy = policyOverride ?? distanceOriginalPolicy ?? reportPolicy;
    const currentUserDetails = useCurrentUserPersonalDetails();

    const syncedDateRangeViolations = syncCustomUnitRateOutOfDateRangeViolation(transactionViolations, transaction, policy);
    // `policy` already prefers distanceOriginalPolicy when the report policy lacks the rate.
    const syncedViolations = syncCustomUnitOutOfPolicyViolation(syncedDateRangeViolations, transaction, policy, distanceOriginalPolicy);

    return getVisibleTransactionViolations(
        transaction,
        syncedViolations,
        currentUserDetails.email ?? '',
        currentUserDetails.accountID,
        iouReport,
        ownerLogin,
        policy,
        shouldShowRterForSettledReport,
    );
}

export default useTransactionViolations;
