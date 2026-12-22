import type {ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

const TRUNCATION_SUFFIXES = ['…', '...'];

/**
 * When a chart category label is truncated with an ellipsis, the bar data `x` value
 * still uses the full label. Match truncated display labels to their full data values.
 */
function stripTruncationSuffix(category: string): string {
    for (const suffix of TRUNCATION_SUFFIXES) {
        if (category.endsWith(suffix)) {
            return category.slice(0, -suffix.length);
        }
    }
    return category;
}

function resolveCategoryIndex(categories: ProcessNodeResult['categories'], dataCategory: string): number {
    return (
        categories?.findIndex((category) => {
            if (category === dataCategory) {
                return true;
            }
            const prefix = stripTruncationSuffix(category);
            return prefix !== category && dataCategory.startsWith(prefix);
        }) ?? -1
    );
}

export default resolveCategoryIndex;
