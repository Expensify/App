/**
 * Reads backend-served agent templates from Onyx for the add-agent Suggestions.
 */
import ONYXKEYS from '@src/ONYXKEYS';
import type SuggestedAgent from '@src/types/onyx/SuggestedAgent';

import useOnyx from './useOnyx';

type UseSuggestedAgentsResult = {
    /** Agent templates from Onyx, or an empty array while loading or when no templates exist */
    data: SuggestedAgent[];

    /** Whether the templates request is fetching data */
    isLoading: boolean;
};

function useSuggestedAgents(): UseSuggestedAgentsResult {
    const [suggestions] = useOnyx(ONYXKEYS.AGENT_TEMPLATES);
    const [isFetchingTemplates = true] = useOnyx(ONYXKEYS.IS_LOADING_AGENT_TEMPLATES);

    return {
        data: suggestions ?? [],
        isLoading: isFetchingTemplates,
    };
}

export default useSuggestedAgents;
