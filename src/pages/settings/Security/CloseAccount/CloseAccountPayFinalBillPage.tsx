/**
 * Collects the final bill for the user's last paid workspace before they close their account, since a paid
 * workspace with activity that hasn't been billed yet can't be deleted and would otherwise block CloseAccount.
 */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import ScreenWrapper from '@components/ScreenWrapper';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import Navigation from '@libs/Navigation/Navigation';

import PayFinalBillContent from '@pages/workspace/downgrade/PayFinalBillContent';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {CloseAccountForm} from '@src/types/form/CloseAccountForm';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

const TEST_ID = 'CloseAccountPayFinalBillPage';

function hasReasonForLeavingSelector(draftValues: OnyxEntry<CloseAccountForm>): boolean {
    return !!draftValues?.reasonForLeaving;
}

function CloseAccountPayFinalBillPage() {
    const {translate} = useLocalize();
    const [hasReasonForLeaving] = useOnyx(ONYXKEYS.FORMS.CLOSE_ACCOUNT_FORM_DRAFT, {selector: hasReasonForLeavingSelector});

    // The reason is a required field of the Close account form, so without it this page was opened directly rather than from that form,
    // and paying here would delete the user's last paid workspace without them having confirmed they're closing their account.
    if (!hasReasonForLeaving) {
        return (
            <ScreenWrapper testID={TEST_ID}>
                <FullPageNotFoundView shouldShow />
            </ScreenWrapper>
        );
    }

    return (
        <PayFinalBillContent
            testID={TEST_ID}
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
