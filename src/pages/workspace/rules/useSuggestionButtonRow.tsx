/**
 * Puts a green Use suggestion button beside the submit button of a rule form when Concierge refused the rule with a
 * suggestion.
 */
import useLocalize from '@hooks/useLocalize';

import CONST from '@src/CONST';

import type {RuleFormButtonRow} from './useRuleFormButtonRow';

import useRuleFormButtonRow from './useRuleFormButtonRow';

function useSuggestionButtonRow(suggestedPrompt: string | undefined, onUseSuggestion: (suggestedPrompt: string) => void): RuleFormButtonRow {
    const {translate} = useLocalize();
    return useRuleFormButtonRow(
        suggestedPrompt
            ? {
                  text: translate('workspace.rules.newRule.impossible.useSuggestion'),
                  // This button sends GenerateRule, which needs a connection
                  shouldDisableOffline: true,
                  sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.DESCRIBE_RULE_TRY_SUGGESTION,
                  onPress: () => onUseSuggestion(suggestedPrompt),
              }
            : undefined,
    );
}

export default useSuggestionButtonRow;
