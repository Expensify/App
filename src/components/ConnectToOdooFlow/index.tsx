/** Starts the Odoo connect flow, offering the admin's other Odoo connections first so one can be copied instead of entering a new API key. */
import useHasReusablePoliciesConnectedTo from '@hooks/useHasReusablePoliciesConnectedTo';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import {useEffect, useRef} from 'react';

type ConnectToOdooFlowProps = {
    policyID: string;
};

function ConnectToOdooFlow({policyID}: ConnectToOdooFlowProps) {
    const hasReusablePoliciesConnectedToOdoo = useHasReusablePoliciesConnectedTo(CONST.POLICY.CONNECTIONS.NAME.ODOO, policyID);
    // A replayed effect (e.g. in Strict Mode) must not open the flow twice for one Connect press
    const hasOpenedFlow = useRef(false);

    useEffect(() => {
        if (hasOpenedFlow.current) {
            return;
        }
        hasOpenedFlow.current = true;
        if (hasReusablePoliciesConnectedToOdoo) {
            Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_EXISTING_CONNECTIONS.getRoute(policyID));
            return;
        }
        Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_SETUP.getRoute(policyID));
    }, [hasReusablePoliciesConnectedToOdoo, policyID]);

    return null;
}

export default ConnectToOdooFlow;
