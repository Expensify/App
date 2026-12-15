import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';

import useLocalize from '@hooks/useLocalize';
import usePermissions from '@hooks/usePermissions';

import {getOriginalMessage, getTravelBookingDecisionMessage} from '@libs/ReportActionsUtils';
import {getTripBookingCard} from '@libs/TripBookingCards';

import {useActionListContext} from '@pages/inbox/ActionListContext';
import ReportActionItemBasicMessage from '@pages/inbox/report/ReportActionItemBasicMessage';

import CONST from '@src/CONST';
import type {ReportAction} from '@src/types/onyx';

import type {ComponentRef} from 'react';

import React, {useRef} from 'react';
import {View} from 'react-native';

type TravelBookingDecisionContentProps = {
    /** The decision message */
    action: ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.TRAVEL_BOOKING_DECISION>;

    /** The trip room the message is in */
    reportID: string | undefined;
};

function TravelBookingDecisionContent({action, reportID}: TravelBookingDecisionContentProps) {
    const {translate} = useLocalize();
    const {isBetaEnabled} = usePermissions();
    const {getListRef, scrollOffsetRef} = useActionListContext();
    const messageRef = useRef<ComponentRef<typeof View>>(null);
    const message = getTravelBookingDecisionMessage(translate, action);
    const pnrID = getOriginalMessage(action)?.pnrID;

    const scrollToBookingCard = () => {
        const list = getListRef()?.current;
        const messageView = messageRef.current;
        if (!list || !messageView || !reportID || !pnrID) {
            return;
        }

        const card = getTripBookingCard(reportID, pnrID);
        // The card is at the top of the trip room, so it may not be rendered yet when the room is long
        if (!card) {
            list.scrollToEnd({animated: true});
            return;
        }

        // The list is inverted, so its offset grows toward the top. Moving it by the gap brings the card to where the message is
        card.measureInWindow((cardX, cardY) => {
            messageView.measureInWindow((messageX, messageY) => {
                list.scrollToOffset({offset: scrollOffsetRef.current + messageY - cardY, animated: true});
            });
        });
    };

    if (!isBetaEnabled(CONST.BETAS.TRAVEL_APPROVAL) || !pnrID) {
        return <ReportActionItemBasicMessage message={message} />;
    }

    return (
        <PressableWithoutFeedback
            onPress={scrollToBookingCard}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={message}
            sentryLabel={CONST.SENTRY_LABEL.TRAVEL_BOOKING_DECISION.MESSAGE}
        >
            <View ref={messageRef}>
                <ReportActionItemBasicMessage message={message} />
            </View>
        </PressableWithoutFeedback>
    );
}

export default TravelBookingDecisionContent;
