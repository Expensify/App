/** Result of reporting fraud when the card gets frozen, with a way to unfreeze it */
import cardScarf from '@assets/images/card-scarf.svg';

import Button from '@components/Button';
import CardPreview from '@components/CardPreview';
import Header from '@components/Header';
import HTMLSubtitle from '@components/MultifactorAuthentication/components/OutcomeScreen/HTMLSubtitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type FrozenCardOutcomeScreenProps = {
    /** Opens the frozen card's page, the "Unfreeze card" button is hidden when not passed */
    onUnfreezePress?: () => void;

    /** Closes the outcome screen */
    onClose: () => void;
};

function FrozenCardOutcomeScreen({onUnfreezePress, onClose}: FrozenCardOutcomeScreenProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <ScreenWrapper testID={FrozenCardOutcomeScreen.displayName}>
            <Header>
                <Header.BackButton onPress={onClose} />
                <Header.Title title={translate('multifactorAuthentication.fraudReview.frozenCard')} />
            </Header>
            <ScrollView
                style={styles.flex1}
                contentContainerStyle={[styles.flexGrow1, styles.justifyContentCenter, styles.alignItemsCenter, styles.ph5]}
            >
                <View style={styles.mb5}>
                    <CardPreview
                        overlayImage={cardScarf}
                        overlayContainerStyle={styles.cardScarfOverlay}
                    />
                </View>
                <Text style={[styles.notFoundTextHeader, styles.mb2]}>{translate('multifactorAuthentication.fraudReview.yourCardHasBeenFrozen')}</Text>
                <HTMLSubtitle htmlString={translate('multifactorAuthentication.fraudReview.weFrozeYourCard')} />
            </ScrollView>
            <View style={[styles.m5, styles.mt0, styles.gap3]}>
                {!!onUnfreezePress && (
                    <Button
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={onUnfreezePress}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_UNFREEZE_CARD}
                    >
                        <Button.Text>{translate('cardPage.unfreezeCard')}</Button.Text>
                    </Button>
                )}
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

FrozenCardOutcomeScreen.displayName = 'FrozenCardOutcomeScreen';

export default FrozenCardOutcomeScreen;
