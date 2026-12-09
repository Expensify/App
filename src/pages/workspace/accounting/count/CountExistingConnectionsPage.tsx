import {getCountSetupLink} from '@libs/actions/connections/Count';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';
import useStartAccountingOAuth from '@pages/workspace/accounting/useStartAccountingOAuth';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type CountExistingConnectionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_EXISTING_CONNECTIONS>;

function CountExistingConnectionsPage({route}: CountExistingConnectionsPageProps) {
    const policyID: string = route.params.policyID;
    const startCountOAuth = useStartAccountingOAuth({getSetupLink: getCountSetupLink, getOAuthRoute: ROUTES.POLICY_ACCOUNTING_COUNT_OAUTH.getRoute});

    return (
        <CopyExistingConnectionPage
            policyID={policyID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.COUNT}
            onCreateNewConnection={() => startCountOAuth(policyID, {shouldDismissModal: true})}
            testID="CountExistingConnectionsPage"
        />
    );
}

export default CountExistingConnectionsPage;
