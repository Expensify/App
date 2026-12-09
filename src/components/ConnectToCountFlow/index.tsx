/**
 * Starts a COUNT connection. It mounts for one Connect press and either offers to copy the COUNT connection of another
 * workspace or opens the COUNT sign-in.
 */
import useHasReusablePoliciesConnectedTo from '@hooks/useHasReusablePoliciesConnectedTo';
import useOnyx from '@hooks/useOnyx';

import {getCountSetupLink} from '@libs/actions/connections/Count';
import Navigation from '@libs/Navigation/Navigation';

import useStartAccountingOAuth from '@pages/workspace/accounting/useStartAccountingOAuth';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Policy} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {useEffect, useRef} from 'react';

type ConnectToCountFlowProps = {
    policyID: string;
};

// The flow stays mounted after it opens the sign-in, so it only subscribes to whether COUNT is connected, not the whole policy
function isConnectedToCountSelector(policy: OnyxEntry<Policy>) {
    return !!policy?.connections?.count;
}

function ConnectToCountFlow({policyID}: ConnectToCountFlowProps) {
    const [isConnectedToCount] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {selector: isConnectedToCountSelector});
    const hasReusablePoliciesConnectedToCount = useHasReusablePoliciesConnectedTo(CONST.POLICY.CONNECTIONS.NAME.COUNT, policyID);
    const startCountOAuth = useStartAccountingOAuth({getSetupLink: getCountSetupLink, getOAuthRoute: ROUTES.POLICY_ACCOUNTING_COUNT_OAUTH.getRoute});
    const hasStartedRef = useRef(false);

    useEffect(() => {
        // Each step opens a tab or a page, so a second run (Strict Mode replays mount effects) would repeat it.
        // A ref rather than a module flag, because every Connect press mounts a fresh flow that has to run again.
        if (hasStartedRef.current) {
            return;
        }
        hasStartedRef.current = true;

        // Reconnect reruns the sign-in for the current connection, so only a new connection offers to copy one
        if (hasReusablePoliciesConnectedToCount && !isConnectedToCount) {
            Navigation.navigate(ROUTES.POLICY_ACCOUNTING_COUNT_EXISTING_CONNECTIONS.getRoute(policyID));
            return;
        }

        // On web the sign-in opens in a new tab, so it has to open here, within the connect press's user-gesture window
        startCountOAuth(policyID);
        // This needs to run once as the flow either opens the sign-in or navigates away
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return null;
}

export default ConnectToCountFlow;
