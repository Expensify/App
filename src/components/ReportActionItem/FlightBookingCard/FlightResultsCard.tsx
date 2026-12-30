/**
 * The flights Concierge found for one leg of a trip. Picking a fare replies with the flight's number in Concierge's list,
 * so the reply reads the same as one the traveler typed.
 */
import Button from '@components/Button';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFlightNumbers, getFlightRoute, getFlightTimes} from '@libs/FlightBookingCardUtils';

import CONST from '@src/CONST';
import type {FlightBookingCardFare, FlightBookingCardItinerary, FlightBookingCardResults} from '@src/types/onyx/FlightBookingCard';

import React, {useState} from 'react';
import {View} from 'react-native';

import FlightBookingCardLayout from './FlightBookingCardLayout';
import FlightItineraryRow from './FlightItineraryRow';

type FlightResultsCardProps = {
    card: FlightBookingCardResults;

    /** Whether the fare buttons can still send a reply */
    canReply: boolean;
    onReply: (text: string) => void;
};

/** The two legs of a round trip are named, any other leg is counted */
const ROUND_TRIP_LEG_COUNT = 2;

function FlightResultsCard({card, canReply, onReply}: FlightResultsCardProps) {
    const styles = useThemeStyles();
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const [expandedOption, setExpandedOption] = useState<number>();
    const [isShowingAllFlights, setIsShowingAllFlights] = useState(false);

    const firstItinerary = card.itineraries.at(0);
    const route = getFlightRoute(firstItinerary?.flights ?? []);
    const date = getFlightTimes(firstItinerary?.flights ?? [], dateFnsLocale).date;
    let kicker: string | undefined;
    if (card.legCount === ROUND_TRIP_LEG_COUNT) {
        kicker = card.legIndex === 0 ? translate('flightBookingCard.outbound') : translate('flightBookingCard.return');
    } else if (card.legCount > 1) {
        kicker = translate('flightBookingCard.legOfTrip', {legNumber: card.legIndex + 1, legCount: card.legCount});
    }

    let priceNote: string | undefined;
    if (card.legCount > 1) {
        priceNote = card.legIndex === 0 ? translate('flightBookingCard.wholeTripPrices') : translate('flightBookingCard.wholeTripWithPickedFlightsPrices');
    }

    const hasHiddenFlights = card.itineraries.length > CONST.FLIGHT_BOOKING_CARD.COLLAPSED_FLIGHT_COUNT;
    const visibleItineraries = isShowingAllFlights ? card.itineraries : card.itineraries.slice(0, CONST.FLIGHT_BOOKING_CARD.COLLAPSED_FLIGHT_COUNT);

    const pickFare = (itinerary: FlightBookingCardItinerary, fare: FlightBookingCardFare) => {
        const firstFlight = itinerary.flights.at(0);
        onReply(
            translate('flightBookingCard.fareReply', {
                option: itinerary.option,
                airline: firstFlight?.airline ?? '',
                flightNumber: getFlightNumbers(itinerary.flights),
                fareName: fare.fareName,
                price: convertToDisplayString(fare.total, fare.currency),
            }),
        );
    };

    return (
        <FlightBookingCardLayout.Container>
            <FlightBookingCardLayout.Header
                kicker={kicker}
                title={translate('flightBookingCard.route', route)}
                subtitle={date}
            />
            {!!card.outboundPick && (
                <View style={[styles.borderRadiusComponentNormal, styles.border, styles.p3, styles.gap1]}>
                    <Text style={[styles.textLabel, styles.textStrong]}>
                        {translate('flightBookingCard.outboundPick', {flightNumbers: getFlightNumbers(card.outboundPick.flights), fareName: card.outboundPick.fareName})}
                    </Text>
                    <Text style={styles.textMicroSupporting}>{getFlightTimes(card.outboundPick.flights, dateFnsLocale).date}</Text>
                </View>
            )}
            {!!priceNote && <Text style={styles.textMicroSupporting}>{priceNote}</Text>}
            {visibleItineraries.map((itinerary) => (
                <FlightItineraryRow
                    key={itinerary.option}
                    itinerary={itinerary}
                    outboundFareName={card.outboundPick?.fareName}
                    isExpanded={expandedOption === itinerary.option}
                    canPickFare={canReply}
                    onToggle={() => setExpandedOption(expandedOption === itinerary.option ? undefined : itinerary.option)}
                    onPickFare={(fare) => pickFare(itinerary, fare)}
                />
            ))}
            {hasHiddenFlights && (
                <Button
                    onPress={() => setIsShowingAllFlights(!isShowingAllFlights)}
                    sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_SHOW_ALL_FLIGHTS_BUTTON}
                >
                    <Button.Text>
                        {isShowingAllFlights ? translate('flightBookingCard.showFewerFlights') : translate('flightBookingCard.showAllFlights', {count: card.itineraries.length})}
                    </Button.Text>
                </Button>
            )}
        </FlightBookingCardLayout.Container>
    );
}

export default FlightResultsCard;
