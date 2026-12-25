import isSidePanelReportSupported from '@components/SidePanel/isSidePanelReportSupported';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useSidePanelActions from '@hooks/useSidePanelActions';

import Navigation from '@libs/Navigation/Navigation';

import type {ApplyToExistingDataRequest} from '@userActions/Policy/Rules';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {useState} from 'react';

/** The option to ask RuleBot to apply an agent rule to the workspace's existing expenses when the rule saves */
function useApplyToExistingExpenses(policyID: string) {
    const {isBetaEnabled} = usePermissions();
    const {openSidePanel} = useSidePanelActions();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [adminsRoomID] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => policy?.chatReportIDAdmins?.toString()});
    const [ruleBotAccountID] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => policy?.ruleBotAccountID});
    const [isSwitchOn, setIsSwitchOn] = useState(false);
    const canApplyToExistingExpenses = isBetaEnabled(CONST.BETAS.AGENT_SCRIPTS);

    const shouldApplyToExistingExpenses = canApplyToExistingExpenses && isSwitchOn;
    const applyToExistingDataRequest: ApplyToExistingDataRequest | undefined = shouldApplyToExistingExpenses ? {adminsRoomID, ruleBotAccountID, currentUserAccountID} : undefined;

    // RuleBot applies the rule in the #admins room and says there what it changed.
    const openAdminsRoomIfApplying = () => {
        if (!shouldApplyToExistingExpenses || !adminsRoomID) {
            return;
        }
        if (isSidePanelReportSupported) {
            openSidePanel({reportID: adminsRoomID});
            return;
        }
        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(adminsRoomID));
    };

    return {
        canApplyToExistingExpenses,
        isSwitchOn,
        setIsSwitchOn,
        shouldApplyToExistingExpenses,
        applyToExistingDataRequest,
        openAdminsRoomIfApplying,
    };
}

export default useApplyToExistingExpenses;
