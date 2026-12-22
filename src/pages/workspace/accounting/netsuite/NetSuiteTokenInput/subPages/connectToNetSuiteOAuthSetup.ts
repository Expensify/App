import {getNetSuiteSetupLink} from '@libs/actions/connections/NetSuiteCommands';
import Navigation from '@libs/Navigation/Navigation';

import {openLink} from '@userActions/Link';

import type ConnectToNetSuiteOAuthSetup from './connectToNetSuiteOAuthSetup.types';

/**
 * On web the NetSuite OAuth setup opens OldDot in a new browser tab. Open it inline within the connect click's
 * user-gesture window instead of navigating to a setup screen, otherwise the popup blocker stops the tab.
 *
 * The OAuth tab is a separate browsing context, so this tab never hears back from it. Dismiss the RHP here rather
 * than waiting for the connection to land in Onyx.
 */
const connectToNetSuiteOAuthSetup: ConnectToNetSuiteOAuthSetup = (policyID, accountID, environmentURL, isMigration, session) => {
    openLink(getNetSuiteSetupLink(policyID, accountID, isMigration), environmentURL, false, session);
    Navigation.dismissModal();
};

export default connectToNetSuiteOAuthSetup;
