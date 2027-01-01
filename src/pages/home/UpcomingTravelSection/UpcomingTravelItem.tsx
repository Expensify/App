import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {formatCancelledDescription, getTripReservationIcon} from '@libs/TripReservationUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Reservation} from '@src/types/onyx/Transaction';

import {differenceInCalendarDays} from 'date-fns';
import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import type {UpcomingReservation} from './useUpcomingTravelReservations';

type UpcomingTravelItemProps = {
    reservation: UpcomingReservation;
};

function getDestinationCity(reservation: Reservation): string {
    const isDestinationType = reservation.type === CONST.RESERVATION_TYPE.FLIGHT || reservation.type === CONST.RESERVATION_TYPE.TRAIN;
    const cityName = isDestinationType ? reservation.end.cityName : reservation.start.cityName;
    return Str.recapitalize(cityName?.split(',')[0].trim() ?? '');
}

function getTitle(translate: ReturnType<typeof useLocalize>['translate'], reservation: Reservation): string {
    const city = getDestinationCity(reservation);
    switch (reservation.type) {
        case CONST.RESERVATION_TYPE.FLIGHT:
            return translate('homePage.upcomingTravelSection.flightTo', {destination: city});
        case CONST.RESERVATION_TYPE.TRAIN:
            return translate('homePage.upcomingTravelSection.trainTo', {destination: city});
        case CONST.RESERVATION_TYPE.HOTEL:
            return translate('homePage.upcomingTravelSection.hotelIn', {destination: city});
        case CONST.RESERVATION_TYPE.CAR:
            return translate('homePage.upcomingTravelSection.carRentalIn', {destination: city});
        default:
            return city;
    }
}

function getRelativeTime(translate: ReturnType<typeof useLocalize>['translate'], startDate: string): string {
    const diffDays = differenceInCalendarDays(new Date(startDate), new Date());

    // Today or in the past (shouldn't happen given the 7-day window filter, but handled for safety)
    if (diffDays <= 0) {
        return translate('homePage.upcomingTravelSection.today');
    }
    if (diffDays === CONST.UPCOMING_TRAVEL_WINDOW_DAYS) {
        return translate('homePage.upcomingTravelSection.inOneWeek');
    }
    return translate('homePage.upcomingTravelSection.inDays', {count: diffDays});
}

function getTypeIdentifier(reservation: Reservation): string {
    switch (reservation.type) {
        case CONST.RESERVATION_TYPE.FLIGHT:
            return [reservation.company?.shortName, reservation.route?.number].filter(Boolean).join(' ');

        case CONST.RESERVATION_TYPE.HOTEL:
            return Str.recapitalize(reservation.start.longName ?? '');

        case CONST.RESERVATION_TYPE.CAR:
        case CONST.RESERVATION_TYPE.TRAIN:
            return reservation.vendor ?? '';

        default:
            return '';
    }
}

function UpcomingTravelItem({reservation: upcomingReservation}: UpcomingTravelItemProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {cardRowHoverInset} = useLayoutSpacing();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'Plane',
        'PlaneCircleSlash',
        'Bed',
        'BedCircleSlash',
        'CarWithKey',
        'CarCircleSlash',
        'Train',
        'TrainCircleSlash',
        'Luggage',
        'ArrowRight',
    ]);

    const {reservation, reportID, transactionID, sequenceIndex, isCancelled} = upcomingReservation;
    const reservationIcon = getTripReservationIcon(expensifyIcons, reservation.type, isCancelled);
    const title = getTitle(translate, reservation);
    const relativeTime = getRelativeTime(translate, reservation.start.date);
    const typeId = getTypeIdentifier(reservation);
    const subtitle = typeId ? `${relativeTime} ${CONST.DOT_SEPARATOR} ${typeId}` : relativeTime;

    const handlePress = () => {
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRAVEL_TRIP_DETAILS.getRoute(reportID, transactionID, reservation.reservationID, sequenceIndex)));
    };

    return (
        <MenuItem.Root
            sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.UPCOMING_TRAVEL_ITEM}
            accessibilityLabel={isCancelled ? `${formatCancelledDescription(translate('iou.canceled'), subtitle, isCancelled)} ${title}` : undefined}
            onPress={handlePress}
            style={[cardRowHoverInset, styles.br2]}
            isCompact
        >
            <MenuItem.Row>
                <MenuItem.Leading>
                    <View style={styles.widgetItemIconContainer}>
                        <Icon
                            src={reservationIcon}
                            width={variables.iconSizeNormal}
                            height={variables.iconSizeNormal}
                            fill={theme.icon}
                        />
                    </View>
                </MenuItem.Leading>
                <MenuItem.Content>
                    <MenuItem.FieldName>{formatCancelledDescription(translate('iou.canceled'), subtitle, isCancelled)}</MenuItem.FieldName>
                    <MenuItem.FieldValue style={isCancelled ? [styles.textBold, styles.textSupporting] : styles.textBold}>{title}</MenuItem.FieldValue>
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

export default UpcomingTravelItem;
