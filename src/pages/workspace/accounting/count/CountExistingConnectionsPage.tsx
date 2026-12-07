import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import React from 'react';

import useStartCountOAuth from './useStartCountOAuth';

type CountExistingConnectionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_EXISTING_CONNECTIONS>;

function CountExistingConnectionsPage({route}: CountExistingConnectionsPageProps) {
    const policyID: string = route.params.policyID;
    const startCountOAuth = useStartCountOAuth();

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
