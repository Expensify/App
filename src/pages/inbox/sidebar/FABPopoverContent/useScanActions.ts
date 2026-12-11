import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';

import {startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import {isGroupPolicy} from '@libs/PolicyUtils';
import {generateReportID, getWorkspaceChats} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import Tab from '@userActions/Tab';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {billingRestrictionPolicySelector} from '@src/selectors/Policy';
import {validTransactionDraftIDsSelector} from '@src/selectors/TransactionDraft';
import type * as OnyxTypes from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import type {OnyxCollection} from 'react-native-onyx';

import {useState} from 'react';
import Onyx from 'react-native-onyx';

function useScanActions() {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [activePolicyID] = useOnyx(ONYXKEYS.NVP_ACTIVE_POLICY_ID);
    const [activePolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${activePolicyID}`);
    const workspaceChatsSelector = (reports: OnyxCollection<OnyxTypes.Report>) => getWorkspaceChats(activePolicyID, [currentUserPersonalDetails.accountID], reports);
    const [policyChats = getEmptyArray<OnyxTypes.Report>()] = useOnyx(ONYXKEYS.COLLECTION.REPORT, {selector: workspaceChatsSelector});

    // useState lazy initializer generates the ID once on mount and keeps it stable across renders
    const [reportID] = useState(() => generateReportID());

    const policyChatForActivePolicy = !isEmptyObject(activePolicy) && isGroupPolicy(activePolicy) && policyChats.length > 0 ? policyChats.at(0) : undefined;

    const startScan = async () => {
        const [session, drafts] = await Onyx.multiGet([ONYXKEYS.SESSION, ONYXKEYS.COLLECTION.TRANSACTION_DRAFT]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(drafts);
        interceptAnonymousUser(() => {
            startMoneyRequest(CONST.IOU.TYPE.CREATE, reportID, draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, false, undefined, true);
        }, session);
    };

    const policyChatPolicyID = policyChatForActivePolicy?.policyID;
    const policyChatReportID = policyChatForActivePolicy?.reportID;
    const [policyChatPolicy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(policyChatForActivePolicy?.policyID)}`, {selector: billingRestrictionPolicySelector});

    const startQuickScan = async () => {
        const [session, drafts, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed] = await Onyx.multiGet([
            ONYXKEYS.SESSION,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
            ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
        ]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(drafts);
        interceptAnonymousUser(() => {
            if (
                policyChatPolicyID &&
                shouldRestrictUserBillableActions(policyChatPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserPersonalDetails.accountID)
            ) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policyChatPolicyID));
                return;
            }

            const quickActionReportID = policyChatReportID ?? reportID;
            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.SCAN);
            startMoneyRequest(CONST.IOU.TYPE.CREATE, quickActionReportID, draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, !!policyChatReportID, undefined, true);
        }, session);
    };

    return {startScan, startQuickScan};
}

export default useScanActions;
