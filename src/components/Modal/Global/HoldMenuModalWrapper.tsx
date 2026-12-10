import DecisionModal from '@components/DecisionModal';
import type {PaymentMethod} from '@components/KYCWall/types';

import useHoldMenuSubmit from '@hooks/useHoldMenuSubmit';
import type {ActionHandledType, RunPayOrApprove} from '@hooks/useHoldMenuSubmit';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PaymentMethodType} from '@src/types/onyx/OriginalMessage';

import React, {useRef, useState} from 'react';

import type {ModalProps} from './ModalContext';

type HoldMenuModalWrapperProps = ModalProps & {
    reportID: string | undefined;
    chatReportID: string | undefined;
    /** Which action the modal confirms. Callers surface the approval choice up front via the approve
     *  dropdown, so it defaults to the pay copy when omitted. */
    requestType?: ActionHandledType;
    paymentType?: PaymentMethodType;
    paymentMethod?: PaymentMethod;
    methodID?: number;
    nonHeldAmount?: string;
    fullAmount: string;
    hasNonHeldExpenses?: boolean;
    transactionCount: number;
    onConfirm?: (full: boolean) => void;
};

function HoldMenuModalWrapper({
    closeModal,
    reportID,
    chatReportID,
    requestType,
    paymentType,
    paymentMethod,
    methodID,
    nonHeldAmount,
    fullAmount,
    hasNonHeldExpenses,
    transactionCount,
    onConfirm,
}: HoldMenuModalWrapperProps) {
    const [isVisible, setIsVisible] = useState(true);
    // The choice runs once this modal has hidden, so a modal it opens, like the Wise quote, doesn't stack on top of it
    const [chosenAction, setChosenAction] = useState<Promise<RunPayOrApprove>>();
    const {translate} = useLocalize();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to apply the correct modal type
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const [moneyRequestReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${chatReportID}`);

    const {onSubmit, isApprove} = useHoldMenuSubmit({
        moneyRequestReport,
        chatReport,
        requestType,
        paymentType,
        paymentMethod,
        methodID,
        onConfirm,
    });

    // Set at the press, because both options can be pressed before React re-renders the hiding modal
    const hasChosenRef = useRef(false);

    const choose = (full: boolean) => {
        if (hasChosenRef.current) {
            return;
        }
        hasChosenRef.current = true;
        // Read Onyx before the modal hides, because on web its hide callback runs inside an effect, where Onyx reads aren't allowed
        setChosenAction(onSubmit(full));
        setIsVisible(false);
    };

    let approvalPrompt: string;
    if (isApprove) {
        // Reuse the copy the approve dropdown shows, so both surfaces phrase the same choice identically.
        approvalPrompt = hasNonHeldExpenses ? translate('iou.confirmApprovalWithHeldAmount') : translate('iou.confirmApprovalAllHoldAmount');
    } else {
        approvalPrompt = hasNonHeldExpenses ? translate('iou.confirmPayAmount') : translate('iou.confirmPayAllHoldAmount', {count: transactionCount});
    }

    return (
        <DecisionModal
            title={translate(isApprove ? 'iou.confirmApprove' : 'iou.confirmPay')}
            onClose={() => setIsVisible(false)}
            isVisible={isVisible}
            prompt={approvalPrompt}
            // Callers pass undefined when there is no meaningful partial amount to offer.
            firstOptionText={nonHeldAmount !== undefined ? `${translate(isApprove ? 'iou.approveOnly' : 'iou.payOnly')} ${nonHeldAmount}` : undefined}
            secondOptionText={`${translate(isApprove ? 'iou.approve' : 'iou.pay')} ${fullAmount}`}
            onFirstOptionSubmit={() => choose(false)}
            onSecondOptionSubmit={() => choose(true)}
            isSmallScreenWidth={isSmallScreenWidth}
            onModalHide={() => {
                if (isVisible) {
                    return;
                }
                closeModal({action: 'CLOSE'});
                chosenAction?.then((runChosenAction) => runChosenAction());
            }}
        />
    );
}

export default HoldMenuModalWrapper;
export type {HoldMenuModalWrapperProps};
