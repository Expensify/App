import type {AIInsight} from '@src/types/onyx';

/** Undefined while loading, otherwise the insights the row shows. */
function getInsightsAICardRowContent(insights: AIInsight[] | undefined, hasFailedToLoad: boolean, isOffline: boolean): AIInsight[] | undefined {
    if (insights === undefined && !hasFailedToLoad && !isOffline) {
        return undefined;
    }
    return (insights ?? []).filter((insight) => !!insight.chip);
}

export default getInsightsAICardRowContent;
