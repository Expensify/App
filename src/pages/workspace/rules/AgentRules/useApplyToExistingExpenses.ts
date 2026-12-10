import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {useState} from 'react';

import useOpenAdminsRoom from './useOpenAdminsRoom';

/** The option to ask RuleBot to apply an agent rule to the workspace's existing expenses when the rule saves */
function useApplyToExistingExpenses(policyID: string) {
    const {isBetaEnabled} = usePermissions();
    const openAdminsRoomByID = useOpenAdminsRoom();
    const [adminsRoomID] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: (policy) => policy?.chatReportIDAdmins?.toString()});
    const [isSwitchOn, setIsSwitchOn] = useState(false);
    const canApplyToExistingExpenses = isBetaEnabled(CONST.BETAS.AGENT_SCRIPTS);

    const shouldApplyToExistingExpenses = canApplyToExistingExpenses && isSwitchOn;

    // RuleBot applies the rule in the #admins room and says there what it changed.
    const openAdminsRoomIfApplying = () => {
        if (!shouldApplyToExistingExpenses || !adminsRoomID) {
            return;
        }
        openAdminsRoomByID(adminsRoomID);
    };

    return {
        canApplyToExistingExpenses,
        isSwitchOn,
        setIsSwitchOn,
        shouldApplyToExistingExpenses,
        openAdminsRoomIfApplying,
    };
}

export default useApplyToExistingExpenses;
