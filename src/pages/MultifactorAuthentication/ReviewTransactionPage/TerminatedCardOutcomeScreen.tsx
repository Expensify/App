/** Result of reporting fraud when a repeated report terminates the card, with a way to see the remaining cards */
import cardTerminated from '@assets/images/multifactorAuthentication/card-terminated.svg';

import Button from '@components/Button';
import Header from '@components/Header';
import ImageSVG from '@components/ImageSVG';
import HTMLSubtitle from '@components/MultifactorAuthentication/components/OutcomeScreen/HTMLSubtitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type TerminatedCardOutcomeScreenProps = {
    /** Opens the place where the cardholder can see their cards */
    onCardDetailsPress: () => void;

    /** Closes the outcome screen */
    onClose: () => void;
};

function TerminatedCardOutcomeScreen({onCardDetailsPress, onClose}: TerminatedCardOutcomeScreenProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <ScreenWrapper testID={TerminatedCardOutcomeScreen.displayName}>
            <Header>
                <Header.BackButton onPress={onClose} />
                <Header.Title title={translate('multifactorAuthentication.fraudReview.cardTerminated')} />
            </Header>
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter, styles.alignItemsCenter, styles.ph5]}
            >
                <View style={styles.mb5}>
                    <ImageSVG
                        src={cardTerminated}
                        width={variables.cardTerminatedWidth}
                        height={variables.cardTerminatedHeight}
                    />
                </View>
                <Text style={[styles.notFoundTextHeader, styles.mb2]}>{translate('multifactorAuthentication.fraudReview.yourCardHasBeenTerminated')}</Text>
                <HTMLSubtitle htmlString={translate('multifactorAuthentication.fraudReview.weTerminatedYourCard')} />
            </ScrollView>
            <View style={[styles.m5, styles.mt0, styles.gap3]}>
                <Button
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={onCardDetailsPress}
                    sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_GO_TO_CARD_DETAILS}
                >
                    <Button.Text>{translate('multifactorAuthentication.fraudReview.goToCardDetails')}</Button.Text>
                </Button>
                <Button
                    size={CONST.BUTTON_SIZE.LARGE}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    onPress={onClose}
                    sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_OUTCOME_CONFIRM}
                >
                    <Button.Text>{translate('common.buttonConfirm')}</Button.Text>
                </Button>
            </View>
        </ScreenWrapper>
    );
}

TerminatedCardOutcomeScreen.displayName = 'TerminatedCardOutcomeScreen';

export default TerminatedCardOutcomeScreen;
