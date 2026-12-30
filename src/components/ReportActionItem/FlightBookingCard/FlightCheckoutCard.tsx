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

import {doLegsShareRules, getFlightDescription, getFlightLegName, getFlightRoute, getFlightTimeRange, getFlightTimes} from '@libs/FlightBookingCardUtils';

import CONST from '@src/CONST';
import type {FlightBookingCardCheckout, FlightBookingCardLeg} from '@src/types/onyx/FlightBookingCard';

import React from 'react';
import {View} from 'react-native';

import FlightBookingCardLayout from './FlightBookingCardLayout';
import FlightConnectionNotes from './FlightConnectionNotes';

type FlightCheckoutCardProps = {
    card: FlightBookingCardCheckout;

    /** Whether the buttons can still send a reply */
    canReply: boolean;
    onReply: (text: string) => void;
};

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

    // Rules that differ between legs are shown on each leg, so one leg's checked bag is never read as covering the whole trip
    const legsShareRules = doLegsShareRules(card.legs);
    const firstLeg = card.legs.at(0);
    const bags = firstLeg ? [...firstLeg.carryOn, ...firstLeg.checkedBags] : [];
    const isOverPolicy = card.policyViolations.length > 0;

    return (
        <FlightBookingCardLayout.Container>
            <FlightBookingCardLayout.Header>
                <FlightBookingCardLayout.Kicker>{translate('flightBookingCard.reviewTrip')}</FlightBookingCardLayout.Kicker>
                <FlightBookingCardLayout.Title>{translate('flightBookingCard.route', firstLegRoute)}</FlightBookingCardLayout.Title>
            </FlightBookingCardLayout.Header>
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
                        name={getFlightLegName(legIndex, card.legs.length, translate)}
                        hasTopBorder={legIndex > 0}
                        shouldShowRules={!legsShareRules}
                    />
                ))}
            </View>
            <View style={styles.gap2}>
                {!!card.travelerName && (
                    <FlightBookingCardLayout.DetailRow
                        label={translate('flightBookingCard.traveler')}
                        value={card.travelerName}
                        // A traveler's legal name is personal data, and Concierge chats are otherwise recorded unmasked
                        forwardedFSClass={CONST.FULLSTORY.CLASS.MASK}
                    />
                )}
                <FlightBookingCardLayout.DetailRow
                    label={translate('flightBookingCard.payWith')}
                    value={translate('flightBookingCard.paymentCard', {cardName: card.card.name, lastFour: card.card.lastFour})}
                />
                {legsShareRules && (
                    <>
                        <FlightBookingCardLayout.DetailRow
                            label={translate('flightBookingCard.bags')}
                            value={bags.length > 0 ? bags.join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.noBagsIncluded')}
                        />
                        {!!firstLeg?.change && (
                            <FlightBookingCardLayout.DetailRow
                                label={translate('flightBookingCard.changes')}
                                value={firstLeg.change}
                            />
                        )}
                        {!!firstLeg?.refund && (
                            <FlightBookingCardLayout.DetailRow
                                label={translate('flightBookingCard.refunds')}
                                value={firstLeg.refund}
                            />
                        )}
                    </>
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

    /** Missing on a one-way trip, whose only leg needs no name */
    name: string | undefined;
    hasTopBorder: boolean;

    /** Shows the leg's own bags and rules, set when they differ between the trip's legs */
    shouldShowRules: boolean;
};

function CheckoutLeg({leg, name, hasTopBorder, shouldShowRules}: CheckoutLegProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();

    const times = getFlightTimes(leg.flights, dateFnsLocale);
    const route = getFlightRoute(leg.flights);
    const timeRange = getFlightTimeRange({...times, departure: `${times.departure} ${route.origin}`, arrival: `${times.arrival} ${route.destination}`}, translate);
    const flightDescription = getFlightDescription(leg.flights, leg.duration, leg.stops, translate);
    const bags = [...leg.carryOn, ...leg.checkedBags];
    const rules = [leg.change, leg.refund].filter((rule) => !!rule).join(` ${CONST.DOT_SEPARATOR} `);

    return (
        <View style={[styles.p3, styles.gap1, hasTopBorder && styles.borderTop]}>
            <Text style={styles.textMicroSupporting}>{[name, times.date].filter((part) => !!part).join(` ${CONST.DOT_SEPARATOR} `)}</Text>
            <Text
                style={styles.textStrong}
                accessibilityLabel={timeRange.accessibilityLabel}
            >
                {timeRange.text}
            </Text>
            <Text style={[styles.textLabelSupporting, styles.lh16]}>{flightDescription}</Text>
            <FlightConnectionNotes flights={leg.flights} />
            <Text style={[styles.textLabel, styles.textStrong]}>{leg.fareName}</Text>
            {shouldShowRules && (
                <>
                    <Text style={styles.textMicroSupporting}>{bags.length > 0 ? bags.join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.noBagsIncluded')}</Text>
                    {!!rules && <Text style={styles.textMicroSupporting}>{rules}</Text>}
                </>
            )}
        </View>
    );
}

export default FlightCheckoutCard;
