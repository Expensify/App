/** Shows the Submitted, Approved or Paid result in place of the report header's primary action, or the pending action's label while it loads. */
import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import type {PaymentAnimation} from '@hooks/usePaymentAnimations';

import CONST from '@src/CONST';

import React from 'react';

type ReportHeaderActionFeedbackProps = {
    feedback: PaymentAnimation;
    isLoading: boolean;
};

function ReportHeaderActionFeedback({feedback, isLoading}: ReportHeaderActionFeedbackProps) {
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['ThumbsUp', 'Checkmark', 'Send']);
    const shouldShowMarkAsDoneCopy = feedback.attempt?.shouldShowMarkAsDoneCopy;

    let icon = icons.Send;
    let text = translate(shouldShowMarkAsDoneCopy ? 'common.markedAsDoneStatus' : 'common.submitted');
    if (feedback.type === 'approved') {
        icon = icons.ThumbsUp;
        text = translate('iou.approved');
    } else if (feedback.type === 'paid') {
        icon = icons.Checkmark;
        text = translate('iou.paymentComplete');
    }
    if (isLoading) {
        text = translate('iou.approve');
        if (feedback.type === 'submitted') {
            text = translate(shouldShowMarkAsDoneCopy ? 'common.markAsDone' : 'common.submit');
        }
    }

    return (
        <Button
            variant={CONST.BUTTON_VARIANT.SUCCESS}
            isLoading={isLoading}
            isDisabled
            stayNormalOnDisable
        >
            {!isLoading && <Button.Icon src={icon} />}
            <Button.Text>{text}</Button.Text>
        </Button>
    );
}

export default ReportHeaderActionFeedback;
