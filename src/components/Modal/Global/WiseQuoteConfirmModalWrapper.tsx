import WisePaymentPrompt from '@components/WisePaymentSummary/components/WisePaymentPrompt';
import WiseQuotePaymentSummary from '@components/WisePaymentSummary/components/WiseQuotePaymentSummary';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useWideConfirmModalStyle from '@hooks/useWideConfirmModalStyle';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isWiseQuoteExpired, isPaidWithoutWiseQuote} from '@libs/WiseQuoteUtils';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';

import type {ModalProps} from './ModalContext';

import ConfirmModalWrapper from './ConfirmModalWrapper';
import {ModalActions} from './ModalContext';

type WiseQuoteConfirmModalWrapperProps = ModalProps & {
    reportID: string | undefined;

    /** True when the admin chose to pay only the expenses that are not on hold */
    isPayingUnheldOnly: boolean;

    /** Receives no quote when the server answered that the payment needs none */
    onConfirm: (wiseQuoteID: string | undefined) => void;

    /** Runs instead of onConfirm when the admin pays with a quote Wise would reject as expired */
    onQuoteExpired: () => void;
};

/** Pay stays disabled until the quote is on screen or answered as not needed, since Wise requires the admin to see it before paying */
function WiseQuoteConfirmModalWrapper({closeModal, resolveModal, reportID, isPayingUnheldOnly, onConfirm, onQuoteExpired}: WiseQuoteConfirmModalWrapperProps) {
    const {translate} = useLocalize();
    const wideConfirmModalStyle = useWideConfirmModalStyle();
    const {convertToDisplayString} = useCurrencyListActions();
    const [quoteState] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(reportID)}`, {
        selector: (report) => ({wiseQuote: report?.wiseQuote, isPaidWithoutQuote: isPaidWithoutWiseQuote(report)}),
    });
    const wiseQuote = quoteState?.wiseQuote;
    const wiseQuoteID = wiseQuote?.wiseQuoteID;
    const isPaidWithoutQuote = !!quoteState?.isPaidWithoutQuote;
    const canPay = !!wiseQuoteID || isPaidWithoutQuote;
    const confirmText = wiseQuote ? translate('iou.settlePayment', convertToDisplayString(wiseQuote.debitedAmount, wiseQuote.currency)) : translate('iou.pay');

    return (
        <ConfirmModalWrapper
            closeModal={(payload) => {
                closeModal(payload);
                if (payload?.action !== ModalActions.CONFIRM || !canPay) {
                    return;
                }
                if (isWiseQuoteExpired(wiseQuote?.expiresAt)) {
                    onQuoteExpired();
                    return;
                }
                onConfirm(wiseQuoteID);
            }}
            resolveModal={resolveModal}
            title={translate('iou.wisePaymentSummary.confirmPayment')}
            prompt={
                <WisePaymentPrompt buttonText={translate('iou.pay')}>
                    <WiseQuotePaymentSummary
                        reportID={reportID}
                        isPayingUnheldOnly={isPayingUnheldOnly}
                        isQuoteRequired={!isPaidWithoutQuote}
                    />
                </WisePaymentPrompt>
            }
            confirmText={confirmText}
            cancelText={translate('common.cancel')}
            isConfirmDisabled={!canPay}
            shouldDisableConfirmButtonWhenOffline
            shouldHandleNavigationBack
            shouldEnablePromptScroll
            innerContainerStyle={wideConfirmModalStyle}
        />
    );
}

export default WiseQuoteConfirmModalWrapper;
export type {WiseQuoteConfirmModalWrapperProps};
