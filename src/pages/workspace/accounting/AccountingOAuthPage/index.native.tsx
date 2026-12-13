/**
 * An accounting integration's sign-in on native. Native has no second tab to open the sign-in in, so it loads inside an
 * in-app WebView that goes back to the workspace's Connections page once the admin finishes.
 */
import AccountingSetupWebViewPage from '@pages/workspace/accounting/AccountingSetupWebViewPage';

import ROUTES from '@src/ROUTES';

import React from 'react';

import type AccountingOAuthPageProps from './types';

function AccountingOAuthPage({policyID, getSetupLink, testID}: AccountingOAuthPageProps) {
    return (
        <AccountingSetupWebViewPage
            uri={getSetupLink(policyID)}
            testID={testID}
            shouldAppendShortLivedAuthToken
            backTo={ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID)}
        />
    );
}

export default AccountingOAuthPage;
