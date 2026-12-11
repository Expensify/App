/**
 * Success view shown in place of the activation form once a physical Expensify Card has been activated. It stays inside
 * the activation screen and has no route of its own, so a link or a reload can't open it for a card that wasn't just activated.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import FadeUpAfterCard from './FadeUpAfterCard';
import SpinningCard from './SpinningCard';

type ActivatePhysicalCardSuccessProps = {
    /** Leaves the activation flow. The button, the header back button and the Android back button all call it. */
    onDismiss: () => void;
};

function ActivatePhysicalCardSuccess({onDismiss}: ActivatePhysicalCardSuccessProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    // Without this the Android back button would pop to the screen under the activation screen instead of leaving the flow
    useAndroidBackButtonHandler(() => {
        onDismiss();
        return true;
    });

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            testID="ActivatePhysicalCardSuccess"
        >
            <Header>
                <Header.BackButton onPress={onDismiss} />
                <Header.Title title={translate('activateCardPage.activateCard')} />
            </Header>
            <ConfirmationPage>
                <ConfirmationPage.Content style={styles.ph8}>
                    <SpinningCard />
                    <FadeUpAfterCard>
                        <ConfirmationPage.Heading>{translate('activateCardPage.success.title')}</ConfirmationPage.Heading>
                        <ConfirmationPage.Description style={styles.textSupporting}>{translate('activateCardPage.success.description')}</ConfirmationPage.Description>
                    </FadeUpAfterCard>
                </ConfirmationPage.Content>
                <FixedFooter>
                    <ConfirmationPage.PrimaryButton
                        sentryLabel={CONST.SENTRY_LABEL.EXPENSIFY_CARD_PAGE.ACTIVATION_SUCCESS_CONFIRM}
                        text={translate('common.buttonConfirm')}
                        onPress={onDismiss}
                    />
                </FixedFooter>
            </ConfirmationPage>
        </ScreenWrapper>
    );
}

export default ActivatePhysicalCardSuccess;
