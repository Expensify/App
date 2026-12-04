import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type DualEntryExistingConnectionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_EXISTING_CONNECTIONS>;

function DualEntryExistingConnectionsPage({route}: DualEntryExistingConnectionsPageProps) {
    const policyID: string = route.params.policyID;

    return (
        <CopyExistingConnectionPage
            policyID={policyID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.DUALENTRY}
            onCreateNewConnection={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_DUALENTRY_SETUP.getRoute(policyID))}
            testID="DualEntryExistingConnectionsPage"
        />
    );
}

export default DualEntryExistingConnectionsPage;
