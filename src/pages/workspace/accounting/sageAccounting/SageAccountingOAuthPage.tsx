import {getSageAccountingSetupLink} from '@libs/actions/connections/SageAccounting';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccountingOAuthPage from '@pages/workspace/accounting/AccountingOAuthPage';

import type SCREENS from '@src/SCREENS';

import React from 'react';

type SageAccountingOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.SAGE_ACCOUNTING_OAUTH>;

function SageAccountingOAuthPage({route}: SageAccountingOAuthPageProps) {
    return (
        <AccountingOAuthPage
            policyID={route.params.policyID}
            getSetupLink={getSageAccountingSetupLink}
            testID="SageAccountingOAuthPage"
        />
    );
}

export default SageAccountingOAuthPage;
