/**
 * The trip Concierge is about to book, priced by the airline. Booking replies exactly what Concierge's summary asks for,
 * because Concierge only books on that reply.
 */
import Button from '@components/Button';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFlightDescription, getFlightRoute, getFlightTimes} from '@libs/FlightBookingCardUtils';

import CONST from '@src/CONST';
import type {FlightBookingCardCheckout, FlightBookingCardLeg} from '@src/types/onyx/FlightBookingCard';

import React from 'react';
import {View} from 'react-native';

import FlightBookingCardLayout from './FlightBookingCardLayout';

type FlightCheckoutCardProps = {
    card: FlightBookingCardCheckout;

    /** Whether the buttons can still send a reply */
    canReply: boolean;
    onReply: (text: string) => void;
};

/** The two legs of a round trip are named, any other leg is counted */
const ROUND_TRIP_LEG_COUNT = 2;

function FlightCheckoutCard({card, canReply, onReply}: FlightCheckoutCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    const formatAmount = (amount: number) => convertToDisplayString(amount, card.price.currency);
    const total = formatAmount(card.price.total);
    const firstLegRoute = getFlightRoute(card.legs.at(0)?.flights ?? []);
    const feesTotal = card.price.fees.reduce((sum, fee) => sum + fee.amount, 0);
    const bags = card.legs.flatMap((leg) => [...leg.carryOn, ...leg.checkedBags]);
    const changes = [...new Set(card.legs.map((leg) => leg.change).filter((rule) => !!rule))].join(` ${CONST.DOT_SEPARATOR} `);
    const refunds = [...new Set(card.legs.map((leg) => leg.refund).filter((rule) => !!rule))].join(` ${CONST.DOT_SEPARATOR} `);
    const isOverPolicy = card.policyViolations.length > 0;

    const getLegName = (legIndex: number) => {
        if (card.legs.length === ROUND_TRIP_LEG_COUNT) {
            return legIndex === 0 ? translate('flightBookingCard.outbound') : translate('flightBookingCard.return');
        }
        return translate('flightBookingCard.legOfTrip', {legNumber: legIndex + 1, legCount: card.legs.length});
    };

    return (
        <FlightBookingCardLayout.Container>
            <FlightBookingCardLayout.Header
                kicker={translate('flightBookingCard.reviewTrip')}
                title={translate('flightBookingCard.route', firstLegRoute)}
            />
            {card.previousTotal !== undefined && (
                <View style={[styles.borderRadiusComponentNormal, styles.p3, styles.highlightBG]}>
                    <Text style={styles.textLabel}>{translate('flightBookingCard.priceChanged', {previousTotal: formatAmount(card.previousTotal), total})}</Text>
                </View>
            )}
            <View style={[styles.border, styles.borderRadiusComponentNormal]}>
                {card.legs.map((leg, legIndex) => (
                    <CheckoutLeg
                        // Legs have no ID of their own, and their order is the trip's order, which never changes for a card
                        // eslint-disable-next-line react/no-array-index-key
                        key={legIndex}
                        leg={leg}
                        name={getLegName(legIndex)}
                        hasTopBorder={legIndex > 0}
                    />
                ))}
            </View>
            <View style={styles.gap2}>
                <FlightBookingCardLayout.DetailRow
                    label={translate('flightBookingCard.traveler')}
                    value={card.travelerName}
                />
                <FlightBookingCardLayout.DetailRow
                    label={translate('flightBookingCard.payWith')}
                    value={translate('flightBookingCard.paymentCard', {cardName: card.card.name, lastFour: card.card.lastFour})}
                />
                <FlightBookingCardLayout.DetailRow
                    label={translate('flightBookingCard.bags')}
                    value={bags.length > 0 ? [...new Set(bags)].join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.noBagsIncluded')}
                />
                {!!changes && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.changes')}
                        value={changes}
                    />
                )}
                {!!refunds && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.refunds')}
                        value={refunds}
                    />
                )}
                <FlightBookingCardLayout.DetailRow
                    label={translate('flightBookingCard.policy')}
                    value={isOverPolicy ? card.policyViolations.join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.withinPolicy')}
                    valueStyle={isOverPolicy ? StyleUtils.getColorStyle(theme.textError) : styles.textSuccess}
                />
                <View style={[styles.borderTop, styles.mv1]} />
                {card.price.fare !== undefined && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.fare')}
                        value={formatAmount(card.price.fare)}
                    />
                )}
                {card.price.taxes !== undefined && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.taxes')}
                        value={formatAmount(card.price.taxes)}
                    />
                )}
                {feesTotal > 0 && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.fees')}
                        value={formatAmount(feesTotal)}
                    />
                )}
                <FlightBookingCardLayout.DetailRow
                    label={translate('common.total')}
                    value={total}
                    isTotal
                />
            </View>
            <View style={styles.gap2}>
                <Button
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={() => onReply(CONST.FLIGHT_BOOKING_CARD.BOOK_REPLY)}
                    isDisabled={!canReply}
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_BOOK_BUTTON}
                >
                    <Button.Text>{translate('flightBookingCard.bookFor', {total})}</Button.Text>
                </Button>
                <Button
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={() => onReply(translate('flightBookingCard.changeFlightsReply'))}
                    isDisabled={!canReply}
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_CHANGE_FLIGHTS_BUTTON}
                >
                    <Button.Text>{translate('flightBookingCard.changeFlights')}</Button.Text>
                </Button>
            </View>
        </FlightBookingCardLayout.Container>
    );
}

type CheckoutLegProps = {
    leg: FlightBookingCardLeg;
    name: string;
    hasTopBorder: boolean;
};

function CheckoutLeg({leg, name, hasTopBorder}: CheckoutLegProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();

    const times = getFlightTimes(leg.flights, dateFnsLocale);
    const route = getFlightRoute(leg.flights);
    const flightDescription = getFlightDescription(leg.flights, leg.duration, leg.stops, translate);

    return (
        <View style={[styles.p3, styles.gap1, hasTopBorder && styles.borderTop]}>
            <Text style={styles.textMicroSupporting}>{[name, times.date].join(` ${CONST.DOT_SEPARATOR} `)}</Text>
            <Text style={styles.textStrong}>{translate('flightBookingCard.times', {departure: `${times.departure} ${route.origin}`, arrival: `${times.arrival} ${route.destination}`})}</Text>
            <Text style={[styles.textLabelSupporting, styles.lh16]}>{flightDescription}</Text>
            <Text style={[styles.textLabel, styles.textStrong]}>{leg.fareName}</Text>
        </View>
    );
}

export default FlightCheckoutCard;
