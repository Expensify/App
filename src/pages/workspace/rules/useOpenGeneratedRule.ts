/**
 * Opens the editor of a rule that Concierge generated, with the generated values as the draft of the editor.
 */
import useDefaultFundID from '@hooks/useDefaultFundID';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';

import {setDraftFlagForReviewRule, setDraftMerchantRule, setDraftRequireFieldsRule, setDraftSpendRule} from '@libs/actions/User';
import {filterInactiveCards} from '@libs/CardUtils';
import {getDescribedFlagForReviewDraft} from '@libs/FlagForReviewRulesUtils';
import type {GeneratedRuleDraft} from '@libs/GeneratedRuleUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getRequireFieldsDraftFromGeneratedValues} from '@libs/RequireFieldsRulesUtils';
import {getEligibleSpendRuleCards, getSpendRuleDraftFromGeneratedValues} from '@libs/SpendRulesUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

function useOpenGeneratedRule(policyID: string) {
    const policy = usePolicy(policyID);
    const domainAccountID = useDefaultFundID(policyID);
    const [expensifyCardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`);
    const [cardsList] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainAccountID}_${CONST.EXPENSIFY_CARD.BANK}`, {selector: filterInactiveCards});
    const eligibleCardIDs = expensifyCardSettings ? getEligibleSpendRuleCards(cardsList, expensifyCardSettings).map((card) => String(card.cardID)) : undefined;

    /** Seeds the draft of the editor for the generated rule type and opens that editor */
    const openGeneratedRule = ({values, ruleType}: GeneratedRuleDraft) => {
        switch (ruleType) {
            case CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS:
                setDraftRequireFieldsRule(getRequireFieldsDraftFromGeneratedValues(values).draft);
                Navigation.navigate(ROUTES.RULES_REQUIRE_FIELDS_RULE_NEW.getRoute(policyID));
                break;
            case CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW:
                setDraftFlagForReviewRule(getDescribedFlagForReviewDraft(policyID, policy?.outputCurrency ?? CONST.CURRENCY.USD, values));
                Navigation.navigate(ROUTES.RULES_FLAG_FOR_REVIEW_RULE_NEW.getRoute(policyID));
                break;
            case CONST.GENERATED_RULE.RULE_TYPE.RESTRICT_CARD_SPEND:
                setDraftSpendRule(getSpendRuleDraftFromGeneratedValues(values, eligibleCardIDs));
                Navigation.navigate(ROUTES.RULES_SPEND_NEW.getRoute(policyID));
                break;
            // A category tax default is an expense default that matches on a category, so both open the same editor.
            case CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS:
            case CONST.GENERATED_RULE.RULE_TYPE.CATEGORY_TAX_RATE:
                setDraftMerchantRule(values);
                Navigation.navigate(ROUTES.RULES_MERCHANT_NEW.getRoute(policyID));
                break;
            default:
                break;
        }
    };

    return openGeneratedRule;
}

export default useOpenGeneratedRule;
