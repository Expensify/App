import BlockingView from '@components/BlockingViews/BlockingView';
import Button from '@components/Button';
import {loadIllustration} from '@components/Icon/IllustrationLoader';
import {useMultifactorAuthenticationInternal} from '@components/MultifactorAuthentication/Context/MultifactorAuthenticationInternalApiContext';
import ScrollView from '@components/ScrollView';

import {useMemoizedLazyAsset} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

/**
 * Shown when the scenario action's answer was lost and re-sending it, where that is safe, didn't settle it. An idempotent
 * scenario offers "Try again" with a fresh challenge; any other only asks the user to check the result. Cancel only closes the flow and sends nothing.
 */
function DecisionUnconfirmedContent() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {asset: icon} = useMemoizedLazyAsset(() => loadIllustration('LaptopWithSecondScreenQuestionMark'));
    const {requestCancel, retryWithNewChallenge, state} = useMultifactorAuthenticationInternal();
    const {canRetryUnconfirmed} = state;

    return (
        <View
            style={[styles.flex1, styles.gap2]}
            testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.UNCONFIRMED_SCREEN}
        >
            <ScrollView contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter]}>
                <BlockingView
                    icon={icon}
                    contentFitImage="fill"
                    iconWidth={variables.laptopWithSecondScreenQuestionMarkWidth}
                    iconHeight={variables.laptopWithSecondScreenQuestionMarkHeight}
                    title={translate('multifactorAuthentication.unconfirmed.title')}
                    subtitle={translate(canRetryUnconfirmed ? 'multifactorAuthentication.unconfirmed.retrySubtitle' : 'multifactorAuthentication.unconfirmed.checkSubtitle')}
                    subtitleStyle={styles.textSupporting}
                    containerStyle={styles.ph5}
                />
            </ScrollView>
            <View style={[styles.m5, styles.mt0, styles.gap3]}>
                {canRetryUnconfirmed && (
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={retryWithNewChallenge}
                        testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.UNCONFIRMED_RETRY_BUTTON}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.UNCONFIRMED_TRY_AGAIN}
                    >
                        <Button.Text>{translate('common.tryAgain')}</Button.Text>
                    </Button>
                )}
                <Button
                    variant={canRetryUnconfirmed ? undefined : CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={requestCancel}
                    testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.UNCONFIRMED_CLOSE_BUTTON}
                    sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.UNCONFIRMED_CLOSE}
                >
                    <Button.Text>{translate(canRetryUnconfirmed ? 'common.cancel' : 'common.buttonConfirm')}</Button.Text>
                </Button>
            </View>
        </View>
    );
}

export default DecisionUnconfirmedContent;
