/**
 * Opens the editor of a rule that Concierge generated, with the generated values as the draft of the editor.
 */
import useDefaultFundID from '@hooks/useDefaultFundID';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';

import {setDraftFlagForReviewRule, setDraftMerchantRule, setDraftRequireFieldsRule, setDraftSpendRule} from '@libs/actions/User';
import {filterInactiveCards} from '@libs/CardUtils';
import type {GeneratedRuleDraft} from '@libs/GeneratedRuleUtils';
import Navigation from '@libs/Navigation/Navigation';
import {getRequireFieldsDraftFromGeneratedValues} from '@libs/RequireFieldsRulesUtils';
import {getEligibleSpendRuleCards, getSpendRuleDraftFromGeneratedValues} from '@libs/SpendRulesUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import MERCHANT_RULE_INPUT_IDS from '@src/types/form/MerchantRuleForm';
import type {GeneratedRuleValues} from '@src/types/onyx/GeneratedRule';

/**
 * The expense default conditions the editor shows only on the EXPENSE_DEFAULT_CONDITIONS beta, with the match types
 * that belong to them. A generated rule is free to name any of them, so a seeded draft has to be held to the same
 * list, or a condition the admin cannot see would be saved with the rule.
 */
const BETA_CONDITION_FIELDS = [MERCHANT_RULE_INPUT_IDS.TAX_RATES_TO_MATCH, MERCHANT_RULE_INPUT_IDS.HAS_TO_MATCH, MERCHANT_RULE_INPUT_IDS.HAS_MATCH_TYPE] as const;

function getValuesWithoutBetaConditions(values: GeneratedRuleValues): GeneratedRuleValues {
    const draft = {...values};
    for (const field of BETA_CONDITION_FIELDS) {
        delete draft[field];
    }
    return draft;
}

function useOpenGeneratedRule(policyID: string) {
    const {isBetaEnabled} = usePermissions();
    const domainAccountID = useDefaultFundID(policyID);
    const [expensifyCardSettings] = useOnyx(`${ONYXKEYS.COLLECTION.PRIVATE_EXPENSIFY_CARD_SETTINGS}${domainAccountID}`);
    const [cardsList] = useOnyx(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}${domainAccountID}_${CONST.EXPENSIFY_CARD.BANK}`, {selector: filterInactiveCards});
    const eligibleCardIDs = expensifyCardSettings ? getEligibleSpendRuleCards(cardsList, expensifyCardSettings).map((card) => String(card.cardID)) : undefined;
    const canUseBetaConditions = isBetaEnabled(CONST.BETAS.EXPENSE_DEFAULT_CONDITIONS);

    /** Seeds the draft of the editor for the generated rule type and opens that editor */
    const openGeneratedRule = ({values, ruleType}: GeneratedRuleDraft) => {
        switch (ruleType) {
            case CONST.GENERATED_RULE.RULE_TYPE.REQUIRE_FIELDS:
                setDraftRequireFieldsRule(getRequireFieldsDraftFromGeneratedValues(values).draft);
                Navigation.navigate(ROUTES.RULES_REQUIRE_FIELDS_RULE_NEW.getRoute(policyID));
                break;
            case CONST.GENERATED_RULE.RULE_TYPE.FLAG_FOR_REVIEW:
                setDraftFlagForReviewRule(values);
                Navigation.navigate(ROUTES.RULES_FLAG_FOR_REVIEW_RULE_NEW.getRoute(policyID));
                break;
            case CONST.GENERATED_RULE.RULE_TYPE.RESTRICT_CARD_SPEND:
                setDraftSpendRule(getSpendRuleDraftFromGeneratedValues(values, eligibleCardIDs));
                Navigation.navigate(ROUTES.RULES_SPEND_NEW.getRoute(policyID));
                break;
            // A category tax default is an expense default that matches on a category, so both open the same editor.
            case CONST.GENERATED_RULE.RULE_TYPE.EXPENSE_DEFAULTS:
            case CONST.GENERATED_RULE.RULE_TYPE.CATEGORY_TAX_RATE:
                setDraftMerchantRule(canUseBetaConditions ? values : getValuesWithoutBetaConditions(values));
                Navigation.navigate(ROUTES.RULES_MERCHANT_NEW.getRoute(policyID));
                break;
            default:
                break;
        }
    };

    return openGeneratedRule;
}

export default useOpenGeneratedRule;
