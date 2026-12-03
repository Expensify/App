/** Success stays within the activation route so stale links cannot open an unconfirmed celebration. */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useLocalize from '@hooks/useLocalize';

import Navigation from '@libs/Navigation/Navigation';

import CONST from '@src/CONST';

import React from 'react';

import ActivationSuccessContent from './ActivationSuccessContent';

function ActivatePhysicalCardSuccess() {
    const {translate} = useLocalize();
    useAndroidBackButtonHandler(() => {
        Navigation.goBackToHome();
        return true;
    });

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="ActivatePhysicalCardSuccess"
        >
            <Header>
                <Header.BackButton onPress={Navigation.goBackToHome} />
                <Header.Title title={translate('activateCardPage.activateCard')} />
            </Header>
            <ConfirmationPage>
                <ConfirmationPage.Content>
                    <ActivationSuccessContent />
                </ConfirmationPage.Content>
                <FixedFooter>
                    <ConfirmationPage.PrimaryButton
                        sentryLabel={CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.ACTIVATION_SUCCESS_DONE}
                        text={translate('common.done')}
                        onPress={Navigation.goBackToHome}
                    />
                </FixedFooter>
            </ConfirmationPage>
        </ScreenWrapper>
    );
}

export default ActivatePhysicalCardSuccess;
