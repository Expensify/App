import Button from '@components/Button';
import {usePaymentAnimationsContext} from '@components/PaymentAnimationsContext';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {shouldShowMarkAsDone} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isTrackIntentUserSelector} from '@selectors/Onboarding';
import React, {useEffect, useEffectEvent, useRef} from 'react';
import {View} from 'react-native';

/**
 * Replaces the report's action button with a green button that shows the action's result during a Home to-do review,
 * right before the review moves on to the next report. It matches the result the settlement button shows elsewhere.
 */
type HomeTodoActionResultButtonProps = {
    /** The report the action was taken on */
    reportID: string | undefined;

    /** Keeps the space of the button this one replaces, so the buttons beside it stay in place */
    minWidth: number;
};

function HomeTodoActionResultButton({reportID, minWidth}: HomeTodoActionResultButtonProps) {
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {isApprovedAnimationRunning, isPaidAnimationRunning, stopAnimation} = usePaymentAnimationsContext();
    const icons = useMemoizedLazyExpensifyIcons(['ThumbsUp', 'Checkmark', 'Send']);
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const [isTrackIntentUser] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED, {selector: isTrackIntentUserSelector});
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);

    let icon = icons.Send;
    let text;
    if (isApprovedAnimationRunning) {
        icon = icons.ThumbsUp;
        text = translate('iou.approved');
    } else if (isPaidAnimationRunning) {
        icon = icons.Checkmark;
        text = translate('iou.paymentComplete');
    } else {
        text = translate(shouldShowMarkAsDone({policy, report, isTrackIntentUser, rules}) ? 'common.markedAsDoneStatus' : 'common.submitted');
    }

    // The header stays mounted when the review swaps reports, so the result must not carry over to the next report.
    const resultReportIDRef = useRef(reportID);
    const endResult = useEffectEvent(() => stopAnimation());
    useEffect(() => {
        if (resultReportIDRef.current === reportID) {
            return;
        }
        endResult();
    }, [reportID]);

    // Restores the action button if the review does not move on, e.g. when the server rejects the action
    useEffect(() => {
        const timer = setTimeout(() => endResult(), CONST.HOME_TODO_REVIEW_ANIMATION.RESULT_FALLBACK_DURATION);
        return () => clearTimeout(timer);
    }, []);

    return (
        <View style={StyleUtils.getMinimumWidth(minWidth)}>
            <Button variant={CONST.BUTTON_VARIANT.SUCCESS}>
                <Button.Icon src={icon} />
                <Button.Text>{text}</Button.Text>
            </Button>
        </View>
    );
}

export default HomeTodoActionResultButton;
