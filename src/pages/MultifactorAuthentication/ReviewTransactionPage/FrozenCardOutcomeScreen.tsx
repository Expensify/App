/** Result of reporting fraud when the card gets frozen, with a way to unfreeze it */
import cardScarf from '@assets/images/card-scarf.svg';

import Button from '@components/Button';
import CardPreview from '@components/CardPreview';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import FraudReportOutcomeScreen from './FraudReportOutcomeScreen';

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
        <FraudReportOutcomeScreen
            title={translate('multifactorAuthentication.fraudReview.frozenCard')}
            onClose={onClose}
            testID={FrozenCardOutcomeScreen.displayName}
        >
            <FraudReportOutcomeScreen.Content
                heading={translate('multifactorAuthentication.fraudReview.yourCardHasBeenFrozen')}
                subtitleHTML={translate('multifactorAuthentication.fraudReview.weFrozeYourCard')}
            >
                <CardPreview
                    overlayImage={cardScarf}
                    overlayContainerStyle={styles.cardScarfOverlay}
                />
            </FraudReportOutcomeScreen.Content>
            <FraudReportOutcomeScreen.Footer onConfirm={onClose}>
                {!!onUnfreezePress && (
                    <Button
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={onUnfreezePress}
                        sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_UNFREEZE_CARD}
                    >
                        <Button.Text>{translate('cardPage.unfreezeCard')}</Button.Text>
                    </Button>
                )}
            </FraudReportOutcomeScreen.Footer>
        </FraudReportOutcomeScreen>
    );
}

FrozenCardOutcomeScreen.displayName = 'FrozenCardOutcomeScreen';

export default FrozenCardOutcomeScreen;
