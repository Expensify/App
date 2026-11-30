import {ModalActions} from '@components/Modal/Global/ModalContext';

import useConfirmModal from '@hooks/useConfirmModal';
import useExpenseDefaultCardNames from '@hooks/useExpenseDefaultCardNames';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyCards from '@hooks/usePolicyCards';

import {updateDraftMerchantRule} from '@libs/actions/User';
import {getCardConditionName} from '@libs/MerchantTypeRulesUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';

import React from 'react';

import type {RuleConditionItem} from './RuleConditionMultiSelectPage';

import RuleConditionMultiSelectPage from './RuleConditionMultiSelectPage';
import useMerchantRuleRoute from './useMerchantRuleRoute';

type AddCardToMatchPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.RULES_CARD_TO_MATCH | typeof SCREENS.WORKSPACE.DYNAMIC_RULES_CARD_TO_MATCH>;

function AddCardToMatchPage({route}: AddCardToMatchPageProps) {
    const {policyID, ruleID} = route.params;
    const {backToRoute} = useMerchantRuleRoute(DYNAMIC_ROUTES.RULES_CARD_TO_MATCH_FROM_EXPENSE.path, policyID, ruleID);
    const {translate} = useLocalize();
    const {cards: policyCards, isLoadingCards} = usePolicyCards(policyID);
    const {showConfirmModal} = useConfirmModal();
    const [form] = useOnyx(ONYXKEYS.FORMS.MERCHANT_RULE_FORM);
    // `usePolicyCards` already asks for every card, so a second loader here would send the same request twice.
    const cardNames = useExpenseDefaultCardNames(false);

    // Stored as card IDs, which is what the `cardID` filter carries.
    const cardItems: RuleConditionItem[] = policyCards.map((card) => ({
        value: String(card.cardID),
        text: cardNames[String(card.cardID)] ?? String(card.cardID),
    }));

    // A card expense takes its amount from the card, so the two cannot both be set and the admin says which to keep.
    const confirmSave = async (cardsToMatch: string[]) => {
        if (cardsToMatch.length === 0 || !form?.amount) {
            return true;
        }
        const result = await showConfirmModal({
            title: translate('workspace.rules.merchantRules.cardClearsAmountTitle'),
            prompt: translate('workspace.rules.merchantRules.cardClearsAmountPrompt'),
            confirmText: translate('workspace.rules.merchantRules.removeAmount'),
            cancelText: translate('common.cancel'),
        });
        return result.action === ModalActions.CONFIRM;
    };

    return (
        <RuleConditionMultiSelectPage
            field="cardsToMatch"
            title={translate('common.card')}
            testID="AddCardToMatchPage"
            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.MERCHANT_RULE_CARD_TO_MATCH_SAVE}
            backToRoute={backToRoute}
            items={cardItems}
            onSave={(cardsToMatch) => updateDraftMerchantRule({cardsToMatch, ...(cardsToMatch.length > 0 && {amount: ''})})}
            confirmSave={confirmSave}
            getFallbackItem={(cardID) => ({text: getCardConditionName(cardID, cardNames, translate)})}
            isLoading={isLoadingCards}
        />
    );
}

export default AddCardToMatchPage;
