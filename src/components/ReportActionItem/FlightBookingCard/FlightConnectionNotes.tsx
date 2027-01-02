/**
 * What a traveler should know about an itinerary's flights before picking or paying for them: every airline that flies a
 * flight for another one, and every connection that leaves from a different airport than it lands at.
 */
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getAirportChanges, getOperatingAirlines} from '@libs/FlightBookingCardUtils';

import type {FlightBookingCardFlight} from '@src/types/onyx/FlightBookingCard';

import React from 'react';

type FlightConnectionNotesProps = {
    flights: FlightBookingCardFlight[];
};

function FlightConnectionNotes({flights}: FlightConnectionNotesProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();

    const operatingAirlines = getOperatingAirlines(flights);
    const airportChanges = getAirportChanges(flights);

    return (
        <>
            {operatingAirlines.length > 0 && (
                <Text style={[styles.textLabelSupporting, styles.lh16]}>{translate('flightBookingCard.operatedBy', {airlines: operatingAirlines.join(', ')})}</Text>
            )}
            {airportChanges.map((change) => (
                <Text
                    key={`${change.arrival}-${change.departure}`}
                    style={[styles.textLabel, styles.textStrong, styles.lh16, StyleUtils.getColorStyle(theme.textError)]}
                >
                    {translate('flightBookingCard.airportChange', change)}
                </Text>
            ))}
        </>
    );
}

export default FlightConnectionNotes;
