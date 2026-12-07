import {getCountSetupLink} from '@libs/actions/connections/Count';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccountingSetupWebViewPage from '@pages/workspace/accounting/AccountingSetupWebViewPage';

import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type CountOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_OAUTH>;

function CountOAuthPage({route}: CountOAuthPageProps) {
    const policyID = route.params.policyID;

    return (
        <AccountingSetupWebViewPage
            uri={getCountSetupLink(policyID)}
            testID="CountOAuthPage"
            shouldAppendShortLivedAuthToken
            backTo={ROUTES.WORKSPACE_CONNECTIONS.getRoute(policyID)}
        />
    );
}

export default CountOAuthPage;
