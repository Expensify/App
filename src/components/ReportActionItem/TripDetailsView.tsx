import Button from '@components/Button';
import Icon from '@components/Icon';
import MenuItem from '@components/MenuItem';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import {useSession} from '@components/OnyxListItemProvider';
import Section from '@components/Section';
import SpacerView from '@components/SpacerView';
import StatusBadge from '@components/StatusBadge';
import Text from '@components/Text';

import useAlertModals from '@hooks/useAlertModals';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useResponsiveLayoutOnWideRHP from '@hooks/useResponsiveLayoutOnWideRHP';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTravelApprovalNow from '@hooks/useTravelApprovalNow';
import useTravelBookingDecision from '@hooks/useTravelBookingDecision';

import DateUtils from '@libs/DateUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import StringUtils from '@libs/StringUtils';
import {canDecideBooking, getBookingDeadlineText, getBookingStatusBadge, isBookingDeadlinePassed} from '@libs/TravelApprovalUtils';
import {registerTripBookingCard} from '@libs/TripBookingCards';

import variables from '@styles/variables';

import {callIfAuthenticated} from '@userActions/Session';
import {clearTravelBookingErrors} from '@userActions/Travel';

import CONST from '@src/CONST';
import type {ReservationData} from '@src/libs/TripReservationUtils';
import {
    formatCancelledDescription,
    formatTransitLocationLabel,
    getBookingDescription,
    getBookingTitle,
    getPNRReservationDataFromTripReport,
    getTripReservationCode,
    getTripReservationIcon,
} from '@src/libs/TripReservationUtils';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type {BookingApproval} from '@src/types/onyx/ReportNameValuePairs';
import type {Reservation} from '@src/types/onyx/Transaction';
import type Transaction from '@src/types/onyx/Transaction';

import type {OnyxEntry} from 'react-native-onyx';

import {Str} from 'expensify-common';
import React from 'react';
import {View} from 'react-native';

import TripReservationIcon from './TripReservationIcon';

type ReservationViewProps = {
    reservation: Reservation;
    transactionID: string;
    tripRoomReportID: string;
    sequenceIndex: number;
    shouldShowArrowIcon?: boolean;
    shouldCenterIcon?: boolean;

    /** Shows only the route or name with the date under it and no type icon, as on booking cards with an approval */
    shouldUseSimpleRow?: boolean;

    isCancelled?: boolean;
};

function ReservationView({
    reservation,
    transactionID,
    tripRoomReportID,
    sequenceIndex,
    shouldShowArrowIcon = true,
    shouldCenterIcon = false,
    shouldUseSimpleRow = false,
    isCancelled,
}: ReservationViewProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const session = useSession();
    const {translate, dateFnsLocale} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const expensifyIcons = useMemoizedLazyExpensifyIcons([
        'ArrowRightLong',
        'Plane',
        'PlaneCircleSlash',
        'Bed',
        'BedCircleSlash',
        'CarWithKey',
        'CarCircleSlash',
        'Train',
        'TrainCircleSlash',
        'Luggage',
    ]);

    const reservationIcon = getTripReservationIcon(expensifyIcons, reservation.type, isCancelled);

    const getFormattedDate = () => {
        switch (reservation.type) {
            case CONST.RESERVATION_TYPE.FLIGHT:
                return DateUtils.getFormattedTransportDate(translate, dateFnsLocale, new Date(reservation.start.date));
            case CONST.RESERVATION_TYPE.HOTEL:
            case CONST.RESERVATION_TYPE.CAR:
                return DateUtils.getFormattedReservationRangeDate(translate, dateFnsLocale, new Date(reservation.start.date), new Date(reservation.end.date));
            default:
                return DateUtils.formatToLongDateWithWeekday(new Date(reservation.start.date), dateFnsLocale);
        }
    };

    const formattedDate = getFormattedDate();

    let bottomDescription;
    const code = getTripReservationCode(reservation);
    if (reservation.type === CONST.RESERVATION_TYPE.FLIGHT) {
        const longName = reservation.company?.longName ? `${reservation.company?.longName} • ` : '';
        const shortName = reservation?.company?.shortName ? `${reservation?.company?.shortName} ` : '';
        bottomDescription = `${code}${longName}${shortName}${reservation.route?.number}`;
    } else if (reservation.type === CONST.RESERVATION_TYPE.HOTEL) {
        bottomDescription = `${code}${StringUtils.removeDoubleQuotes(reservation.start.address)}`;
    } else if (reservation.type === CONST.RESERVATION_TYPE.CAR) {
        const vendor = reservation.vendor ? `${reservation.vendor} • ` : '';
        bottomDescription = `${vendor}${reservation.start.location}`;
    } else if (reservation.type === CONST.RESERVATION_TYPE.TRAIN) {
        bottomDescription = reservation.route?.name;
    } else {
        bottomDescription = StringUtils.removeDoubleQuotes(reservation.start.address) ?? reservation.start.location;
    }

    const titleTextStyle = isCancelled ? [styles.textStrong, styles.textSupporting] : styles.textStrong;

    const titleComponent = () => {
        if (reservation.type === CONST.RESERVATION_TYPE.FLIGHT || reservation.type === CONST.RESERVATION_TYPE.TRAIN) {
            return (
                <View style={styles.gap1}>
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
                        {shouldShowArrowIcon ? (
                            <>
                                <Text style={[titleTextStyle, styles.lh20, shouldUseNarrowLayout && styles.flex1]}>{formatTransitLocationLabel(reservation.start)}</Text>
                                <Icon
                                    src={expensifyIcons.ArrowRightLong}
                                    width={variables.iconSizeSmall}
                                    height={variables.iconSizeSmall}
                                    fill={theme.icon}
                                />
                                <Text style={[titleTextStyle, styles.lh20, shouldUseNarrowLayout && styles.flex1]}>{formatTransitLocationLabel(reservation.end)}</Text>
                            </>
                        ) : (
                            <Text style={[titleTextStyle, styles.lh20, shouldUseNarrowLayout && styles.flex1]}>
                                {formatTransitLocationLabel(reservation.start)} {translate('common.to').toLowerCase()} {formatTransitLocationLabel(reservation.end)}
                            </Text>
                        )}
                    </View>
                    {!!bottomDescription && <Text style={[styles.textSmall, styles.colorMuted, styles.lh14]}>{bottomDescription}</Text>}
                </View>
            );
        }

        return (
            <View style={styles.gap1}>
                <Text
                    numberOfLines={1}
                    style={[titleTextStyle, styles.lh20]}
                >
                    {reservation.type === CONST.RESERVATION_TYPE.CAR ? reservation.carInfo?.name : Str.recapitalize(reservation.start.longName ?? '')}
                </Text>
                {!!bottomDescription && (
                    <Text
                        style={[styles.textSmall, styles.colorMuted, styles.lh14]}
                        testID={CONST.RESERVATION_ADDRESS_TEST_ID}
                    >
                        {bottomDescription}
                    </Text>
                )}
            </View>
        );
    };

    const descriptionWithStatus = formatCancelledDescription(translate('iou.canceled'), formattedDate, isCancelled);

    const getSimpleTitle = () => {
        if (reservation.type === CONST.RESERVATION_TYPE.FLIGHT || reservation.type === CONST.RESERVATION_TYPE.TRAIN) {
            return `${formatTransitLocationLabel(reservation.start)} ${translate('common.to').toLowerCase()} ${formatTransitLocationLabel(reservation.end)}`;
        }
        return reservation.type === CONST.RESERVATION_TYPE.CAR ? reservation.carInfo?.name : Str.recapitalize(reservation.start.longName ?? '');
    };

    const simpleTitleComponent = (
        <View style={styles.gap1}>
            <Text style={[styles.lh20, isCancelled && styles.textSupporting]}>{getSimpleTitle()}</Text>
            <Text style={[styles.textLabelSupporting, styles.lh16]}>{descriptionWithStatus}</Text>
        </View>
    );

    return (
        <MenuItem.Root
            sentryLabel={CONST.SENTRY_LABEL.TRIP_DETAILS.RESERVATION}
            accessibilityLabel={descriptionWithStatus}
            style={[styles.taskDescriptionMenuItem, shouldUseSimpleRow && [styles.ph4, styles.pv4]]}
            onPress={callIfAuthenticated(
                () => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRAVEL_TRIP_DETAILS.getRoute(tripRoomReportID, transactionID, String(reservation.reservationID), sequenceIndex))),
                session,
            )}
        >
            <MenuItem.Row>
                {!shouldUseSimpleRow && (
                    <MenuItem.Leading>
                        <TripReservationIcon
                            src={reservationIcon}
                            style={shouldCenterIcon && styles.alignSelfCenter}
                        />
                    </MenuItem.Leading>
                )}
                <MenuItem.Content>
                    {!shouldUseSimpleRow && <MenuItem.FieldName style={styles.lh16}>{descriptionWithStatus}</MenuItem.FieldName>}
                    {shouldUseSimpleRow ? simpleTitleComponent : titleComponent()}
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    );
}

type BookingSectionProps = {
    /** The booking's reservations, which make up its card */
    reservations: ReservationData[];

    pnrID: string;

    /** The booking's total, shown in the subtitle */
    totalFareAmount: number;

    currency: string;

    /** The trip room the booking is in, which its decisions are sent for */
    tripRoomReport: Report;

    /** The booking's approval state, which adds the status badge, deadline line and decision buttons when travel approval is on */
    bookingApproval?: BookingApproval;
};

function BookingSection({reservations, pnrID, totalFareAmount, currency, tripRoomReport, bookingApproval}: BookingSectionProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {showOfflineModal} = useAlertModals();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {approveBookings} = useTravelBookingDecision(tripRoomReport);
    const tripRoomReportID = tripRoomReport.reportID;
    const {convertToDisplayString} = useCurrencyListActions();
    const StyleUtils = useStyleUtils();
    // Spend opens trips in the wide RHP, which has room for the desktop row, so only mobile and the narrow RHP stack the buttons
    const {shouldUseNarrowLayout: shouldStackDecisionRow} = useResponsiveLayoutOnWideRHP();
    const {isBetaEnabled} = usePermissions();
    const isTravelApprovalEnabled = isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL);
    // Only soft and hard approvals wait on a deadline, a passive one goes ahead without a decision
    const isAwaitingDeadline =
        bookingApproval?.status === CONST.TRAVEL.BOOKING_APPROVAL.STATUS.OUTSTANDING &&
        (bookingApproval.approvalType === CONST.TRAVEL.BOOKING_APPROVAL.TYPE.SOFT || bookingApproval.approvalType === CONST.TRAVEL.BOOKING_APPROVAL.TYPE.HARD);
    const now = useTravelApprovalNow(isTravelApprovalEnabled && isAwaitingDeadline);

    const amount = convertToDisplayString(totalFareAmount, currency);
    let bookingDescription = getBookingDescription(translate, reservations);
    // Without the beta the card keeps counting legs, and reservation types with no label fall back to the same count
    if (!isTravelApprovalEnabled || !bookingDescription) {
        const trips = `${reservations.length} ${reservations.length === 1 ? translate('travel.trip') : translate('travel.trips')}`;
        bookingDescription = trips.toLowerCase();
    }
    const subtitle = `${amount} • ${bookingDescription}`;

    const statusBadge = isTravelApprovalEnabled ? getBookingStatusBadge(translate, theme.reportStatusBadge, bookingApproval) : undefined;
    let deadlineText: string | undefined;
    if (isTravelApprovalEnabled) {
        deadlineText =
            isAwaitingDeadline && isBookingDeadlinePassed(bookingApproval, now) ? translate('travel.approval.deadline.passed') : getBookingDeadlineText(translate, bookingApproval, now);
    }
    const canDecide = isTravelApprovalEnabled && canDecideBooking(bookingApproval, currentUserAccountID, now);

    // A failed decision that puts the booking back to outstanding keeps its error, but when it was decided elsewhere or its deadline passed first, say so instead
    let errors: Errors | undefined = bookingApproval?.errors;
    if (errors && !canDecide && !!bookingApproval?.approverAccountIDs?.includes(currentUserAccountID)) {
        const noLongerNeedsApprovalError = translate('travel.approval.noLongerNeedsApproval');
        errors = Object.fromEntries(Object.keys(errors).map((errorKey) => [errorKey, noLongerNeedsApprovalError]));
    }

    const totalRow = (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2, shouldStackDecisionRow ? styles.justifyContentBetween : styles.flexShrink1]}>
            <Text
                style={styles.textLabelSupporting}
                numberOfLines={1}
            >
                {translate('common.total')}
            </Text>
            <Text style={styles.headerText}>{amount}</Text>
        </View>
    );

    const openRejectPage = () => {
        if (isOffline) {
            showOfflineModal();
            return;
        }
        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRAVEL_BOOKING_REJECT.getRoute(tripRoomReportID, pnrID)));
    };

    return (
        <OfflineWithFeedback
            pendingAction={isTravelApprovalEnabled ? bookingApproval?.pendingAction : undefined}
            shouldForceOpacity={isTravelApprovalEnabled && !!bookingApproval?.pendingAction}
            errors={isTravelApprovalEnabled ? errors : undefined}
            onClose={() => clearTravelBookingErrors(tripRoomReportID, pnrID)}
            errorRowStyles={[styles.mt2]}
        >
            <Section
                title={getBookingTitle(translate, reservations)}
                subtitle={statusBadge ? undefined : subtitle}
                containerStyles={[styles.ph0, styles.mh0, styles.mb0, styles.w100, StyleUtils.getMaximumWidth(CONST.REPORT.CAROUSEL_MAX_WIDTH_WIDE), !!statusBadge && styles.pv4]}
                titleStyles={[styles.textStrong, styles.textNormal, statusBadge ? styles.ph4 : styles.ph5]}
                subtitleStyles={[styles.ph5, styles.pb1, styles.mt1]}
                subtitleTextStyles={[styles.textLabelSupporting, styles.textLineHeightNormal]}
                subtitleMuted
            >
                {!!statusBadge && (
                    <View style={[!shouldStackDecisionRow && [styles.flexRow, styles.alignItemsCenter], styles.gap1, styles.ph4, styles.pb4, styles.mt1]}>
                        <StatusBadge
                            text={statusBadge.text}
                            backgroundColor={statusBadge.backgroundColor}
                            textColor={statusBadge.textColor}
                            badgeStyles={shouldStackDecisionRow && styles.alignSelfStart}
                        />
                        {!!deadlineText && <Text style={[styles.textLabelSupporting, styles.lh16, styles.flexShrink1]}>{deadlineText}</Text>}
                    </View>
                )}
                {reservations.map(({reservation, transactionID, sequenceIndex, isCancelled}) => {
                    return (
                        <OfflineWithFeedback
                            key={`${pnrID}-${sequenceIndex}`}
                            style={!!statusBadge && styles.borderTop}
                        >
                            <ReservationView
                                reservation={reservation}
                                transactionID={transactionID}
                                tripRoomReportID={tripRoomReportID}
                                sequenceIndex={sequenceIndex}
                                shouldShowArrowIcon={false}
                                shouldCenterIcon
                                shouldUseSimpleRow={!!statusBadge}
                                isCancelled={isCancelled}
                            />
                        </OfflineWithFeedback>
                    );
                })}
                {!!statusBadge && (
                    // Narrow layouts put the total above two half-width buttons, wide ones keep small buttons on the left and the total on the right
                    <View
                        style={[
                            shouldStackDecisionRow ? styles.gap4 : [styles.flexRow, styles.justifyContentBetween, styles.alignItemsCenter, styles.gap2],
                            styles.borderTop,
                            styles.ph4,
                            styles.pt4,
                        ]}
                    >
                        {shouldStackDecisionRow && totalRow}
                        {canDecide && (
                            <View style={[styles.flexRow, styles.gap2]}>
                                <Button
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    size={shouldStackDecisionRow ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.SMALL}
                                    onPress={() => approveBookings([pnrID])}
                                    style={shouldStackDecisionRow && styles.flex1}
                                    sentryLabel={CONST.SENTRY_LABEL.TRIP_DETAILS.APPROVE_BOOKING}
                                >
                                    <Button.Text>{translate('common.approve')}</Button.Text>
                                </Button>
                                <Button
                                    variant={CONST.BUTTON_VARIANT.DANGER}
                                    size={shouldStackDecisionRow ? CONST.BUTTON_SIZE.MEDIUM : CONST.BUTTON_SIZE.SMALL}
                                    onPress={openRejectPage}
                                    style={shouldStackDecisionRow && styles.flex1}
                                    sentryLabel={CONST.SENTRY_LABEL.TRIP_DETAILS.REJECT_BOOKING}
                                >
                                    <Button.Text>{translate('common.reject')}</Button.Text>
                                </Button>
                            </View>
                        )}
                        {!shouldStackDecisionRow && <View style={[styles.flex1, styles.alignItemsEnd]}>{totalRow}</View>}
                    </View>
                )}
            </Section>
        </OfflineWithFeedback>
    );
}

type TripDetailsViewProps = {
    /** The active tripRoomReportID, used for Onyx subscription */
    tripRoomReport: OnyxEntry<Report>;

    shouldShowHorizontalRule: boolean;

    /** Trip transactions associated with the report */
    tripTransactions: Transaction[];
};

function TripDetailsView({tripRoomReport, shouldShowHorizontalRule, tripTransactions}: TripDetailsViewProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();

    const [reportNameValuePairs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${tripRoomReport?.reportID}`);
    const tripData = reportNameValuePairs?.tripData;

    if (!tripRoomReport) {
        return null;
    }

    const reservationsData = getPNRReservationDataFromTripReport(tripRoomReport, reportNameValuePairs, tripTransactions, isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL));

    return (
        <View style={[styles.flex1, styles.ph5]}>
            <View style={[styles.flexRow, styles.pointerEventsNone, styles.containerWithSpaceBetween, styles.pt3, styles.pb5]}>
                <View style={[styles.flex1, styles.justifyContentCenter]}>
                    <Text
                        style={[styles.textLabelSupporting]}
                        numberOfLines={1}
                    >
                        {translate('travel.tripSummary')}
                    </Text>
                </View>
            </View>
            <View style={[styles.gap5]}>
                {reservationsData.map(({reservations, pnrID, currency, totalFareAmount}) => (
                    <View
                        key={pnrID}
                        ref={(card) => (card ? registerTripBookingCard(tripRoomReport.reportID, pnrID, card) : undefined)}
                    >
                        <BookingSection
                            reservations={reservations}
                            pnrID={pnrID}
                            totalFareAmount={totalFareAmount}
                            currency={currency}
                            tripRoomReport={tripRoomReport}
                            bookingApproval={tripData?.bookingApprovalState?.[pnrID]}
                        />
                    </View>
                ))}
            </View>
            <SpacerView
                shouldShow={shouldShowHorizontalRule}
                style={[shouldShowHorizontalRule && styles.reportHorizontalRule]}
            />
        </View>
    );
}

export default TripDetailsView;
export {ReservationView};
