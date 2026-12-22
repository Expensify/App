import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

import type ConnectToNetSuiteOAuthSetup from './connectToNetSuiteOAuthSetup.types';

/** On native the NetSuite OAuth setup loads inside an in-app WebView screen. */
// `environmentURL` and `session` are only used by the web variant, which needs them to open the setup link.
const connectToNetSuiteOAuthSetup: ConnectToNetSuiteOAuthSetup = (policyID, accountID, environmentURL, isMigration) => {
    Navigation.navigate(ROUTES.POLICY_ACCOUNTING_NETSUITE_SETUP.getRoute(policyID, accountID, isMigration));
};

export default connectToNetSuiteOAuthSetup;
