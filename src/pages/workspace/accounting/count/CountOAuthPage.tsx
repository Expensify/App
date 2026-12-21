import {getCountSetupLink} from '@libs/actions/connections/Count';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccountingOAuthPage from '@pages/workspace/accounting/AccountingOAuthPage';

import type SCREENS from '@src/SCREENS';

import React from 'react';

type CountOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.COUNT_OAUTH>;

function CountOAuthPage({route}: CountOAuthPageProps) {
    return (
        <AccountingOAuthPage
            policyID={route.params.policyID}
            getSetupLink={getCountSetupLink}
            testID="CountOAuthPage"
        />
    );
}

export default CountOAuthPage;
