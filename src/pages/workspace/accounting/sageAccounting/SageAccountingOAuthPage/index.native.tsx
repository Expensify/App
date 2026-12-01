/** On native the Sage Accounting sign-in loads inside an in-app WebView, the same way the Xero and Zoho Books sign-ins do. */
import {getSageAccountingSetupLink} from '@libs/actions/connections/SageAccounting';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccountingSetupWebViewPage from '@pages/workspace/accounting/AccountingSetupWebViewPage';

import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type SageAccountingOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.SAGE_ACCOUNTING_OAUTH>;

function SageAccountingOAuthPage({route}: SageAccountingOAuthPageProps) {
    const policyID = route.params.policyID;

    return (
        <AccountingSetupWebViewPage
            uri={getSageAccountingSetupLink(policyID)}
            testID="SageAccountingOAuthPage"
            shouldAppendShortLivedAuthToken
            backTo={ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID)}
        />
    );
}

export default SageAccountingOAuthPage;
