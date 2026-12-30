/**
 * One flight in a results card. Tapping it opens its fares, and each fare's price button picks it.
 */
import Badge from '@components/Badge';
import Button from '@components/Button';
import Icon from '@components/Icon';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFlightDescription, getFlightTimeRange, getFlightTimes} from '@libs/FlightBookingCardUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {FlightBookingCardFare, FlightBookingCardItinerary} from '@src/types/onyx/FlightBookingCard';

import React from 'react';
import {View} from 'react-native';

import FlightConnectionNotes from './FlightConnectionNotes';

type FlightItineraryRowProps = {
    itinerary: FlightBookingCardItinerary;

    /** The fare picked for the outbound flight, set on a return leg so a matching fare can be marked */
    outboundFareName?: string;
    isExpanded: boolean;

    /** Whether the fare buttons can still send a reply */
    canPickFare: boolean;
    onToggle: () => void;
    onPickFare: (fare: FlightBookingCardFare) => void;
};

function FlightItineraryRow({itinerary, outboundFareName, isExpanded, canPickFare, onToggle, onPickFare}: FlightItineraryRowProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, dateFnsLocale} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow']);

    const times = getFlightTimes(itinerary.flights, dateFnsLocale);
    const cheapestFare = itinerary.fares.reduce((cheapest, fare) => (fare.total < cheapest.total ? fare : cheapest));
    const fromPrice = translate('flightBookingCard.fromPrice', {price: convertToDisplayString(cheapestFare.total, cheapestFare.currency)});
    const timeRange = getFlightTimeRange(times, translate);
    const flightDescription = getFlightDescription(itinerary.flights, itinerary.duration, itinerary.stops, translate);

    return (
        <View style={[styles.border, styles.borderRadiusComponentNormal, styles.overflowHidden]}>
            <PressableWithFeedback
                accessibilityRole="button"
                accessible
                accessibilityLabel={`${timeRange.accessibilityLabel}, ${flightDescription}, ${fromPrice}`}
                accessibilityState={{expanded: isExpanded}}
                onPress={onToggle}
                style={[styles.p3, styles.gap1]}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_FLIGHT_TOGGLE}
            >
                <View style={[styles.flexRow, styles.justifyContentBetween, styles.gap3]}>
                    <Text style={[styles.textStrong, styles.flexShrink1]}>{timeRange.text}</Text>
                    <Text style={styles.textStrong}>{fromPrice}</Text>
                </View>
                <View style={[styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.gap3]}>
                    <Text style={[styles.textLabelSupporting, styles.lh16, styles.flexShrink1]}>{flightDescription}</Text>
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}>
                        <Text style={[styles.textLabelSupporting, styles.lh16]}>{translate('flightBookingCard.fareCount', {count: itinerary.fares.length})}</Text>
                        <Icon
                            src={isExpanded ? icons.UpArrow : icons.DownArrow}
                            fill={theme.icon}
                            width={variables.iconSizeExtraSmall}
                            height={variables.iconSizeExtraSmall}
                        />
                    </View>
                </View>
                <FlightConnectionNotes flights={itinerary.flights} />
            </PressableWithFeedback>
            {isExpanded &&
                itinerary.fares.map((fare, fareIndex) => (
                    <FareRow
                        // A flight can offer two fares with the same name, and its fares keep their order for as long as the card exists
                        // eslint-disable-next-line react/no-array-index-key
                        key={fareIndex}
                        fare={fare}
                        isSameFareAsOutbound={!!outboundFareName && fare.fareName === outboundFareName}
                        canPickFare={canPickFare}
                        onPickFare={onPickFare}
                    />
                ))}
        </View>
    );
}

type FareRowProps = {
    fare: FlightBookingCardFare;
    isSameFareAsOutbound: boolean;
    canPickFare: boolean;
    onPickFare: (fare: FlightBookingCardFare) => void;
};

function FareRow({fare, isSameFareAsOutbound, canPickFare, onPickFare}: FareRowProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();

    const bags = [...fare.carryOn, ...fare.checkedBags];
    const rules = [fare.change, fare.refund].filter((rule) => !!rule).join(` ${CONST.DOT_SEPARATOR} `);
    const price = convertToDisplayString(fare.total, fare.currency);
    const isOverPolicy = fare.policyViolations.length > 0;

    return (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap3, styles.p3, styles.borderTop]}>
            <View style={[styles.flex1, styles.gap1]}>
                <Text style={[styles.textLabel, styles.textStrong]}>{fare.fareName}</Text>
                <Text style={[styles.textMicroSupporting]}>{bags.length > 0 ? bags.join(` ${CONST.DOT_SEPARATOR} `) : translate('flightBookingCard.noBagsIncluded')}</Text>
                {!!rules && <Text style={[styles.textMicroSupporting]}>{rules}</Text>}
                {(isSameFareAsOutbound || isOverPolicy) && (
                    <View style={[styles.flexRow, styles.flexWrap, styles.gap1]}>
                        {isSameFareAsOutbound && (
                            <Badge
                                text={translate('flightBookingCard.sameFareAsOutbound')}
                                success
                                isCondensed
                                badgeStyles={styles.ml0}
                            />
                        )}
                        {isOverPolicy && (
                            <Badge
                                text={translate('flightBookingCard.overPolicy')}
                                error
                                isCondensed
                                badgeStyles={styles.ml0}
                            />
                        )}
                    </View>
                )}
            </View>
            <Button
                onPress={() => onPickFare(fare)}
                isDisabled={!canPickFare}
                accessibilityLabel={`${fare.fareName}, ${price}`}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_FARE_BUTTON}
            >
                <Button.Text>{price}</Button.Text>
            </Button>
        </View>
    );
}

export default FlightItineraryRow;
