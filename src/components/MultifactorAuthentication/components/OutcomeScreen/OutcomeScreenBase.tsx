import BlockingView from '@components/BlockingViews/BlockingView';
import Button from '@components/Button';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import {loadIllustration} from '@components/Icon/IllustrationLoader';
import type {IllustrationName} from '@components/Icon/IllustrationLoader';
import {useMultifactorAuthenticationInternal} from '@components/MultifactorAuthentication/Context/MultifactorAuthenticationInternalApiContext';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import {useMemoizedLazyAsset} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import HTMLSubtitle from './HTMLSubtitle';

type OutcomeScreenBaseProps = {
    headerTitle: string;
    illustration: IllustrationName;
    iconWidth: number;
    iconHeight: number;
    title: string;
    subtitle?: string;
    customSubtitle?: React.ReactElement;
    padding?: ViewStyle;
    /**
     * Override the back/confirm button handler. Defaults to dispatching CLOSE_MODAL,
     * which is correct when the screen is hosted inside the MFA modal navigator.
     *
     * Hosts that render the outcome inline inside the RHP (outside the MFA navigator)
     * must supply their own dismiss callback (e.g. `Navigation.closeRHPFlow()`).
     *
     * Examples in this repo:
     * - `src/pages/iou/AuthorizeTransactionPage.tsx` — deny outcome rendered inside RHP.
     * - `src/pages/settings/Wallet/ExpensifyCardPage/ChangePINAtATMPage.tsx` — standalone RHP screen.
     */
    onClose?: () => void;
    titleStyle?: StyleProp<TextStyle>;
};

function OutcomeScreenBaseContent({
    headerTitle,
    illustration,
    iconWidth,
    iconHeight,
    title,
    subtitle,
    customSubtitle,
    padding,
    onClose: onCloseOverride,
    titleStyle,
}: OutcomeScreenBaseProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    // useMemoizedLazyAsset freezes the first importFn; remount when illustration changes (see OutcomeScreenBase key).
    const {asset: icon} = useMemoizedLazyAsset(() => loadIllustration(illustration));
    const {closeModal} = useMultifactorAuthenticationInternal();

    const onClose = onCloseOverride ?? closeModal;

    const CustomSubtitle = customSubtitle ?? (
        <HTMLSubtitle
            htmlString={subtitle}
            style={styles.ph5}
        />
    );

    return (
        <ScreenWrapper
            testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.OUTCOME_SCREEN}
            shouldShowOfflineIndicator={false}
        >
            <HeaderWithBackButton
                title={headerTitle}
                onBackButtonPress={onClose}
                shouldShowBackButton
            />
            <View style={[styles.flex1, styles.gap2]}>
                <ScrollView contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter]}>
                    <BlockingView
                        icon={icon}
                        contentFitImage="fill"
                        iconWidth={iconWidth}
                        iconHeight={iconHeight}
                        title={title}
                        titleStyles={[styles.mb2, titleStyle]}
                        CustomSubtitle={CustomSubtitle}
                        containerStyle={[styles.ph5, padding]}
                    />
                </ScrollView>
                <View style={[styles.flexRow, styles.m5, styles.mt0]}>
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.OUTCOME_CLOSE}
                        size={CONST.BUTTON_SIZE.LARGE}
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        style={styles.flex1}
                        onPress={onClose}
                        testID={CONST.MULTIFACTOR_AUTHENTICATION.TEST_ID.OUTCOME_CONFIRM_BUTTON}
                    >
                        <Button.Text>{translate('common.buttonConfirm')}</Button.Text>
                    </Button>
                </View>
            </View>
        </ScreenWrapper>
    );
}

/**
 * Remounts content when `illustration` changes so useMemoizedLazyAsset picks up a new loader.
 * That hook intentionally freezes the first importFn to avoid infinite loops from inline loaders.
 */
function OutcomeScreenBase(props: OutcomeScreenBaseProps) {
    return (
        <OutcomeScreenBaseContent
            key={props.illustration}
            {...props}
        />
    );
}

OutcomeScreenBase.displayName = 'OutcomeScreenBase';

export default OutcomeScreenBase;
