import type {ModalProps, ModalStateChangePayload} from '@components/Modal/Global/ModalContext';
import {ModalActions, useModal} from '@components/Modal/Global/ModalContext';
import type {WiseQuoteCarouselModalWrapperProps} from '@components/Modal/Global/WiseQuoteCarouselModalWrapper';
import WiseQuoteCarouselModalWrapper from '@components/Modal/Global/WiseQuoteCarouselModalWrapper';
import type {WiseQuoteConfirmModalWrapperProps} from '@components/Modal/Global/WiseQuoteConfirmModalWrapper';
import WiseQuoteConfirmModalWrapper from '@components/Modal/Global/WiseQuoteConfirmModalWrapper';

import useConfirmModal from './useConfirmModal';
import useLocalize from './useLocalize';

type ExpiredQuoteOptions = {
    /** Replaces the expired quotes after the admin asks for new ones */
    getNewQuotes: () => void;
};

type WiseQuoteConfirmModalOptions = Omit<WiseQuoteConfirmModalWrapperProps, keyof ModalProps | 'onQuoteExpired'> & ExpiredQuoteOptions;
type WiseQuoteCarouselModalOptions = Omit<WiseQuoteCarouselModalWrapperProps, keyof ModalProps | 'onQuoteExpired'> & ExpiredQuoteOptions;

/**
 * Shows Wise quotes so the admin confirms the fees and rates before Pay: one report, or a carousel for bulk pay.
 * Paying with an expired quote shows an alert instead, and the admin reviews new quotes before paying.
 * The payment waits for the modal's answer, because an account change also hides the modal, and Android can report the hide twice.
 */
function useWiseQuoteConfirmModal() {
    const context = useModal();
    const {showConfirmModal} = useConfirmModal();
    const {translate} = useLocalize();

    const showQuoteExpiredModal = (hasManyQuotes: boolean, onGetNewQuotes: () => void) => {
        showConfirmModal({
            title: translate(hasManyQuotes ? 'iou.wisePaymentSummary.fxRatesExpiredTitle' : 'iou.wisePaymentSummary.fxRateExpiredTitle'),
            prompt: translate(hasManyQuotes ? 'iou.wisePaymentSummary.fxRatesExpiredPrompt' : 'iou.wisePaymentSummary.fxRateExpiredPrompt'),
            confirmText: translate(hasManyQuotes ? 'iou.wisePaymentSummary.getLatestRates' : 'iou.wisePaymentSummary.getLatestRate'),
            cancelText: translate('common.cancel'),
        }).then(({action}) => {
            if (action !== ModalActions.CONFIRM) {
                return;
            }
            onGetNewQuotes();
        });
    };

    const showWiseQuoteConfirmModal = async (options: WiseQuoteConfirmModalOptions): Promise<ModalStateChangePayload> => {
        const choice: {run?: () => void} = {};
        const answer = await context.showModal({
            component: WiseQuoteConfirmModalWrapper,
            props: {
                ...options,
                onConfirm: (wiseQuoteID) => {
                    choice.run = () => options.onConfirm(wiseQuoteID);
                },
                onQuoteExpired: () => {
                    choice.run = () =>
                        showQuoteExpiredModal(false, () => {
                            options.getNewQuotes();
                            showWiseQuoteConfirmModal(options);
                        });
                },
            },
        });
        choice.run?.();
        return answer;
    };

    const showWiseQuoteCarouselModal = async (options: WiseQuoteCarouselModalOptions): Promise<ModalStateChangePayload> => {
        const choice: {run?: () => void} = {};
        const answer = await context.showModal({
            component: WiseQuoteCarouselModalWrapper,
            props: {
                ...options,
                onConfirm: (wiseQuoteIDsByReportID) => {
                    choice.run = () => options.onConfirm(wiseQuoteIDsByReportID);
                },
                onQuoteExpired: () => {
                    choice.run = () =>
                        showQuoteExpiredModal(options.quotedReportIDs.length > 1, () => {
                            options.getNewQuotes();
                            showWiseQuoteCarouselModal(options);
                        });
                },
            },
        });
        choice.run?.();
        return answer;
    };

    return {showWiseQuoteConfirmModal, showWiseQuoteCarouselModal};
}

export default useWiseQuoteConfirmModal;
