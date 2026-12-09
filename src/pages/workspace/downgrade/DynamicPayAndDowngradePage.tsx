import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';

import React from 'react';

import PayFinalBillContent from './PayFinalBillContent';

function DynamicPayAndDowngradePage() {
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.WORKSPACE_PAY_AND_DOWNGRADE.path);
    const {translate} = useLocalize();

    return (
        <PayFinalBillContent
            testID="DynamicPayAndDowngradePage"
            title={translate('workspace.payAndDowngrade.title')}
            note={translate('workspace.payAndDowngrade.subscription')}
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.DOWNGRADE.PAY_AND_DOWNGRADE}
            onBackButtonPress={() => Navigation.goBack(backPath)}
            onPaymentSuccess={() => Navigation.dismissModal()}
        />
    );
}

export default DynamicPayAndDowngradePage;
