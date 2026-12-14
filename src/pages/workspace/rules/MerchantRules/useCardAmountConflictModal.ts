import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useLocalize from '@hooks/useLocalize';

import type {TranslationPaths} from '@src/languages/types';

/**
 * Asks the admin to drop whichever of a card condition and an amount default they are not setting.
 *
 * A card expense takes its amount from the card, so a rule can carry one or the other. Which one goes depends on
 * which the admin has just set, and saving an older rule that carries both is a third case again, so the prompt
 * is worded per entry point while the modal itself stays the same.
 */
function useCardAmountConflictModal() {
    const {translate} = useLocalize();
    const {showConfirmModal} = useConfirmModal();

    const confirmDiscard = (title: TranslationPaths, prompt: TranslationPaths, confirmText: TranslationPaths) =>
        showConfirmModal({
            title: translate(title),
            prompt: translate(prompt),
            confirmText: translate(confirmText),
            cancelText: translate('common.cancel'),
        }).then((result) => result.action === ModalActions.CONFIRM);

    return {
        /** The admin picked a card on a rule that sets an amount. */
        confirmCardClearsAmount: () =>
            confirmDiscard('workspace.rules.merchantRules.cardClearsAmountTitle', 'workspace.rules.merchantRules.cardClearsAmountPrompt', 'workspace.rules.merchantRules.removeAmount'),

        /** The admin saved a rule that already carried both, which predates either row being shown. */
        confirmSaveClearsAmount: () =>
            confirmDiscard('workspace.rules.merchantRules.cardClearsAmountTitle', 'workspace.rules.merchantRules.savingClearsAmountPrompt', 'workspace.rules.merchantRules.removeAmount'),

        /** The admin set an amount on a rule that matches on a card. */
        confirmAmountClearsCard: () =>
            confirmDiscard('workspace.rules.merchantRules.amountClearsCardTitle', 'workspace.rules.merchantRules.amountClearsCardPrompt', 'workspace.rules.merchantRules.removeCard'),
    };
}

export default useCardAmountConflictModal;
