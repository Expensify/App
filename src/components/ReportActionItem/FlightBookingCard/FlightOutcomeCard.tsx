/**
 * What happened after the traveler replied yes: booked, still being booked, or waiting for an approver.
 */
import Badge from '@components/Badge';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {FlightBookingCardOutcome} from '@src/types/onyx/FlightBookingCard';

import React from 'react';
import {View} from 'react-native';

import FlightBookingCardLayout from './FlightBookingCardLayout';

type FlightOutcomeCardProps = {
    card: FlightBookingCardOutcome;
};

function FlightOutcomeCard({card}: FlightOutcomeCardProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    const isBooked = card.status === CONST.FLIGHT_BOOKING_CARD.STATUS.CONFIRMED;
    let statusText = translate('flightBookingCard.booked');
    if (card.status === CONST.FLIGHT_BOOKING_CARD.STATUS.PENDING) {
        statusText = translate('flightBookingCard.bookingInProgress');
    } else if (card.status === CONST.FLIGHT_BOOKING_CARD.STATUS.PENDING_APPROVAL) {
        statusText = translate('flightBookingCard.awaitingApproval');
    }

    return (
        <FlightBookingCardLayout.Container>
            <FlightBookingCardLayout.Header>
                <FlightBookingCardLayout.Title>{card.tripName ?? translate('flightBookingCard.flightBooking')}</FlightBookingCardLayout.Title>
            </FlightBookingCardLayout.Header>
            <View style={[styles.flexRow]}>
                <Badge
                    text={statusText}
                    success={isBooked}
                    badgeStyles={styles.ml0}
                />
            </View>
            <View style={styles.gap2}>
                {!!card.confirmationNumber && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.confirmationNumber')}
                        value={card.confirmationNumber}
                    />
                )}
                <FlightBookingCardLayout.DetailRow
                    label={translate('common.total')}
                    value={convertToDisplayString(card.price.total, card.price.currency)}
                    isTotal
                />
            </View>
        </FlightBookingCardLayout.Container>
    );
}

export default FlightOutcomeCard;
