/**
 * Starts the Sage Accounting connect flow. Admins who already connected another workspace can reuse that connection,
 * and a workspace whose Sage sign-in expired goes straight to Sage to reconnect.
 */
import useHasReusablePoliciesConnectedTo from '@hooks/useHasReusablePoliciesConnectedTo';
import useOnyx from '@hooks/useOnyx';

import {isAuthenticationError} from '@libs/actions/connections';
import {getSageAccountingSetupLink} from '@libs/actions/connections/SageAccounting';
import Navigation from '@libs/Navigation/Navigation';

import useStartAccountingOAuth from '@pages/workspace/accounting/useStartAccountingOAuth';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import {useEffect, useRef} from 'react';

type ConnectToSageAccountingFlowProps = {
    policyID: string;
};

function ConnectToSageAccountingFlow({policyID}: ConnectToSageAccountingFlowProps) {
    const hasReusablePoliciesConnectedToSageAccounting = useHasReusablePoliciesConnectedTo(CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING, policyID);
    const [hasAuthenticationError] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`, {
        selector: (policy) => isAuthenticationError(policy, CONST.POLICY.CONNECTIONS.NAME.SAGE_ACCOUNTING),
    });
    const startSageAccountingOAuth = useStartAccountingOAuth({getSetupLink: getSageAccountingSetupLink, getOAuthRoute: ROUTES.POLICY_ACCOUNTING_SAGE_ACCOUNTING_OAUTH.getRoute});
    // A replayed effect (e.g. in Strict Mode) must not start the Sage sign-in twice for one Connect press
    const hasStartedFlow = useRef(false);

    useEffect(() => {
        if (hasStartedFlow.current) {
            return;
        }
        hasStartedFlow.current = true;
        if (hasReusablePoliciesConnectedToSageAccounting && !hasAuthenticationError) {
            Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_ACCOUNTING_EXISTING_CONNECTIONS.getRoute(policyID));
            return;
        }
        startSageAccountingOAuth(policyID);
    }, [hasAuthenticationError, hasReusablePoliciesConnectedToSageAccounting, policyID, startSageAccountingOAuth]);

    return null;
}

export default ConnectToSageAccountingFlow;
