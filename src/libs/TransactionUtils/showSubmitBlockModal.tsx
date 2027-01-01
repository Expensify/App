/** Shows the dialog that explains why a report can't be submitted. Kept separate so TransactionUtils doesn't import UI components. */
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import PendingCardSubmitBlockPrompt from '@components/PendingCardSubmitBlockPrompt';

import type useConfirmModal from '@hooks/useConfirmModal';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Transaction} from '@src/types/onyx';

import React from 'react';

import type {SubmitBlockReason} from './index';

const SUBMIT_BLOCK_PROMPTS = {
    [CONST.REPORT.SUBMIT_BLOCK_REASON.PENDING_CARD]: {
        submit: 'iou.error.allTransactionsPendingDescription',
        markAsDone: 'iou.error.allTransactionsPendingMarkAsDoneDescription',
    },
    [CONST.REPORT.SUBMIT_BLOCK_REASON.ALL_HELD]: {
        submit: 'iou.error.allExpensesOnHoldDescription',
        markAsDone: 'iou.error.allExpensesOnHoldMarkAsDoneDescription',
    },
    [CONST.REPORT.SUBMIT_BLOCK_REASON.HELD_CORPORATE_CARD_ON_STATEMENT]: {
        submit: 'iou.error.heldCorporateCardExpensesDescription',
        markAsDone: 'iou.error.heldCorporateCardExpensesMarkAsDoneDescription',
    },
} as const satisfies Record<
    Exclude<SubmitBlockReason, typeof CONST.REPORT.SUBMIT_BLOCK_REASON.PENDING_CORPORATE_CARD_ON_STATEMENT>,
    {submit: TranslationPaths; markAsDone: TranslationPaths}
>;

/** Pass the transactions used by the block check so the dialog resolves the affected feed, including on Search. */
function showSubmitBlockModal(
    submitBlockReason: SubmitBlockReason,
    showConfirmModal: ReturnType<typeof useConfirmModal>['showConfirmModal'],
    translate: LocaleContextProps['translate'],
    shouldShowMarkAsDoneCopy = false,
    transactions: Transaction[] = [],
) {
    const isPendingStatement = submitBlockReason === CONST.REPORT.SUBMIT_BLOCK_REASON.PENDING_CORPORATE_CARD_ON_STATEMENT;
    const prompt = isPendingStatement ? (
        <PendingCardSubmitBlockPrompt
            transactions={transactions}
            shouldShowMarkAsDoneCopy={shouldShowMarkAsDoneCopy}
        />
    ) : (
        translate(shouldShowMarkAsDoneCopy ? SUBMIT_BLOCK_PROMPTS[submitBlockReason].markAsDone : SUBMIT_BLOCK_PROMPTS[submitBlockReason].submit)
    );
    showConfirmModal({
        title: translate(shouldShowMarkAsDoneCopy ? 'iou.error.unableToMarkAsDone' : 'iou.error.unableToSubmitReport'),
        prompt,
        confirmText: translate('common.buttonConfirm'),
        shouldShowCancelButton: false,
    });
}

export default showSubmitBlockModal;
