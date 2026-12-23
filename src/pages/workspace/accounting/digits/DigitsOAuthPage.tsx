import {getDigitsSetupLink} from '@libs/actions/connections/Digits';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import AccountingOAuthPage from '@pages/workspace/accounting/AccountingOAuthPage';

import type SCREENS from '@src/SCREENS';

import React from 'react';

type DigitsOAuthPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.DIGITS_OAUTH>;

function DigitsOAuthPage({route}: DigitsOAuthPageProps) {
    return (
        <AccountingOAuthPage
            policyID={route.params.policyID}
            getSetupLink={getDigitsSetupLink}
            testID="DigitsOAuthPage"
        />
    );
}

export default DigitsOAuthPage;
