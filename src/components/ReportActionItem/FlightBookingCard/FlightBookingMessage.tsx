/**
 * Shows a Concierge flight booking reply as a card in place of its long text, for travelers in the flight booking beta.
 * Whenever the card can't be shown, or fails while rendering, the reply shows exactly as it would without this component.
 */
import TextLink from '@components/TextLink';

import useFlightBookingReply from '@hooks/useFlightBookingReply';
import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFlightBookingCard} from '@libs/FlightBookingCardUtils';
import Log from '@libs/Log';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';
import type FlightBookingCard from '@src/types/onyx/FlightBookingCard';

import type {ReactNode} from 'react';

import * as Sentry from '@sentry/react-native';
import React, {useState} from 'react';
import {ErrorBoundary} from 'react-error-boundary';
import {View} from 'react-native';

import FlightCheckoutCard from './FlightCheckoutCard';
import FlightOutcomeCard from './FlightOutcomeCard';
import FlightResultsCard from './FlightResultsCard';

type FlightBookingMessageProps = {
    action: ReportAction;

    /** ID of the report the comment is shown in */
    reportID: string | undefined;

    /** ID of the report that owns the comment, when it is shown somewhere else */
    originalReportID: string | undefined;

    /** The comment's message as it renders without a card */
    children: ReactNode;
};

function logCardError(error: unknown, info: React.ErrorInfo) {
    const message = error instanceof Error ? error.message : String(error);
    Log.alert(`[FlightBookingCard] card failed to render - ${message}`, {componentStack: info.componentStack}, false);
    Sentry.captureException(error, {tags: {context: 'flight-booking-card'}, extra: {componentStack: info.componentStack}});
}

function FlightBookingMessage({action, reportID, originalReportID, children}: FlightBookingMessageProps) {
    const {isBetaEnabled} = usePermissions();
    const card = getFlightBookingCard(action, isBetaEnabled(CONST.BETAS.CONCIERGE_FLIGHT_BOOKING));

    if (!card) {
        return children;
    }

    return (
        <ErrorBoundary
            fallback={<View>{children}</View>}
            onError={logCardError}
        >
            <FlightBookingCardWithMessage
                card={card}
                action={action}
                reportID={reportID}
                originalReportID={originalReportID}
            >
                {children}
            </FlightBookingCardWithMessage>
        </ErrorBoundary>
    );
}

type FlightBookingCardWithMessageProps = FlightBookingMessageProps & {
    card: FlightBookingCard;
};

/** The card, with a link that shows the full message under it, since the message can say things the card doesn't */
function FlightBookingCardWithMessage({card, action, reportID, originalReportID, children}: FlightBookingCardWithMessageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {canReply, sendReply} = useFlightBookingReply(action, reportID, originalReportID);
    const [isFullMessageShown, setIsFullMessageShown] = useState(false);

    return (
        <View>
            {card.type === CONST.FLIGHT_BOOKING_CARD.TYPE.RESULTS && (
                <FlightResultsCard
                    card={card}
                    canReply={canReply}
                    onReply={sendReply}
                />
            )}
            {card.type === CONST.FLIGHT_BOOKING_CARD.TYPE.CHECKOUT && (
                <FlightCheckoutCard
                    card={card}
                    canReply={canReply}
                    onReply={sendReply}
                />
            )}
            {card.type === CONST.FLIGHT_BOOKING_CARD.TYPE.OUTCOME && <FlightOutcomeCard card={card} />}
            <TextLink
                style={[styles.textLabel, styles.link, styles.mt2, styles.alignSelfStart]}
                onPress={() => setIsFullMessageShown(!isFullMessageShown)}
                accessibilityRole="button"
                accessibilityState={{expanded: isFullMessageShown}}
                sentryLabel={CONST.SENTRY_LABEL.REPORT.FLIGHT_BOOKING_FULL_MESSAGE_TOGGLE}
            >
                {isFullMessageShown ? translate('flightBookingCard.hideFullMessage') : translate('flightBookingCard.showFullMessage')}
            </TextLink>
            {isFullMessageShown && <View style={styles.mt2}>{children}</View>}
        </View>
    );
}

export default FlightBookingMessage;
