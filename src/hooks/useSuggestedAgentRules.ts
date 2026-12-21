/**
 * Reads backend-served suggested agent rules from Onyx for the add-agent-rule Suggestions tab.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type SuggestedAgentRule from '@src/types/onyx/SuggestedAgentRule';

import useOnyx from './useOnyx';

type UseSuggestedAgentRulesResult = {
    /** Suggested rules from Onyx, or an empty array while loading or when no suggestions exist */
    data: SuggestedAgentRule[];

    /** Whether the suggestions request is fetching data */
    isLoading: boolean;
};

function useSuggestedAgentRules(): UseSuggestedAgentRulesResult {
    const [suggestions] = useOnyx(ONYXKEYS.AGENT_RULE_SUGGESTIONS);
    const [isFetchingSuggestions] = useOnyx(ONYXKEYS.IS_LOADING_AGENT_RULE_SUGGESTIONS);

    return {
        data: suggestions ?? [],
        isLoading: !!isFetchingSuggestions,
    };
}

export default useSuggestedAgentRules;
