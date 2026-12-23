/** Result of reporting fraud when a repeated report terminates the card, with a way to see the remaining cards */
import cardTerminated from '@assets/images/multifactorAuthentication/card-terminated.svg';

import Button from '@components/Button';
import ImageSVG from '@components/ImageSVG';

import useLocalize from '@hooks/useLocalize';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';

import FraudReportOutcomeScreen from './FraudReportOutcomeScreen';

type TerminatedCardOutcomeScreenProps = {
    /** Opens the place where the cardholder can see their cards */
    onCardDetailsPress: () => void;

    /** Closes the outcome screen */
    onClose: () => void;
};

function TerminatedCardOutcomeScreen({onCardDetailsPress, onClose}: TerminatedCardOutcomeScreenProps) {
    const {translate} = useLocalize();

    return (
        <FraudReportOutcomeScreen
            title={translate('multifactorAuthentication.fraudReview.cardTerminated')}
            onClose={onClose}
            testID={TerminatedCardOutcomeScreen.displayName}
        >
            <FraudReportOutcomeScreen.Content
                heading={translate('multifactorAuthentication.fraudReview.yourCardHasBeenTerminated')}
                subtitleHTML={translate('multifactorAuthentication.fraudReview.weTerminatedYourCard')}
            >
                <ImageSVG
                    src={cardTerminated}
                    width={variables.cardTerminatedWidth}
                    height={variables.cardTerminatedHeight}
                />
            </FraudReportOutcomeScreen.Content>
            <FraudReportOutcomeScreen.Footer onConfirm={onClose}>
                <Button
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={onCardDetailsPress}
                    sentryLabel={CONST.SENTRY_LABEL.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION_GO_TO_CARD_DETAILS}
                >
                    <Button.Text>{translate('multifactorAuthentication.fraudReview.goToCardDetails')}</Button.Text>
                </Button>
            </FraudReportOutcomeScreen.Footer>
        </FraudReportOutcomeScreen>
    );
}

TerminatedCardOutcomeScreen.displayName = 'TerminatedCardOutcomeScreen';

export default TerminatedCardOutcomeScreen;
