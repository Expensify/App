/**
 * Collects the final bill for the user's last paid workspace before they close their account, since a paid
 * workspace with activity that hasn't been billed yet can't be deleted and would otherwise block CloseAccount.
 */
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import PayFinalBillContent from '@pages/workspace/downgrade/PayFinalBillContent';

import CONST from '@src/CONST';
import ROUTES from '@src/ROUTES';

import React from 'react';

function CloseAccountPayFinalBillPage() {
    const {translate} = useLocalize();

    return (
        <PayFinalBillContent
            testID="CloseAccountPayFinalBillPage"
            title={translate('closeAccountPage.payFinalBill.title')}
            note={translate('closeAccountPage.payFinalBill.note')}
            sentryLabel={CONST.SENTRY_LABEL.SETTINGS_SECURITY.CLOSE_ACCOUNT_PAY_FINAL_BILL}
            onBackButtonPress={() => Navigation.goBack(ROUTES.SETTINGS_CLOSE)}
            // The workspace this bill was for is now deleted, so this screen is replaced to keep Back from returning to it.
            onPaymentSuccess={() => Navigation.navigate(ROUTES.SETTINGS_CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE, {forceReplace: true})}
        />
    );
}

export default CloseAccountPayFinalBillPage;
