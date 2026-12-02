import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CopyExistingConnectionPage from '@pages/workspace/accounting/CopyExistingConnectionPage';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

type OdooExistingConnectionsPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.ODOO_EXISTING_CONNECTIONS>;

function OdooExistingConnectionsPage({route}: OdooExistingConnectionsPageProps) {
    const policyID: string = route.params.policyID;

    return (
        <CopyExistingConnectionPage
            policyID={policyID}
            connectionName={CONST.POLICY.CONNECTIONS.NAME.ODOO}
            onCreateNewConnection={() => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_ODOO_SETUP.getRoute(policyID))}
            testID="OdooExistingConnectionsPage"
        />
    );
}

export default OdooExistingConnectionsPage;
