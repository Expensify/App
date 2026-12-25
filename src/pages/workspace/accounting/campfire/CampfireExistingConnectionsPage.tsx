import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type CampfireExistingConnectionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_EXISTING_CONNECTIONS>;

function CampfireExistingConnectionsPage({route}: CampfireExistingConnectionsPageProps) {
    const policyID: string = route.params.policyID;

    return (
        <CopyExistingConnectionPage
            policyID={policyID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.CAMPFIRE}
            onCreateNewConnection={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_CAMPFIRE_SETUP.getRoute(policyID))}
            testID="CampfireExistingConnectionsPage"
        />
    );
}

export default CampfireExistingConnectionsPage;
