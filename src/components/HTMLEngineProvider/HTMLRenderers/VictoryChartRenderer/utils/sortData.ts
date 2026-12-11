import type {ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

import Log from '@libs/Log';

import type {ValueOf} from 'type-fest';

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

function sortData(data: ProcessNodeResult['data'], isHorizontal: ProcessNodeResult['isHorizontal'], categories: ProcessNodeResult['categories']) {
    if (!isHorizontal) {
        return Object.values(data);
    }
    if (!categories) {
        return Object.values(data).reverse();
    }

    // If a category is mentioned twice e.g. when two long categories truncate to the same prefix
    // Then we don't know which data belongs to which category, thus we can't sort/drop unmentioned ones.
    // Fallback to displaying all.
    const hasDuplicatedCategories = new Set(categories).size !== categories.length;
    if (hasDuplicatedCategories) {
        Log.warn('Chart has duplicated categories', {categories});
        return Object.values(data).reverse();
    }

    return categories
        .reduce<Array<ValueOf<ProcessNodeResult['data']>>>((sortedData, category) => {
            let categoryKey: string | undefined;
            if (Object.hasOwn(data, category)) {
                categoryKey = category;
            } else {
                const prefix = stripTruncationSuffix(category);
                if (prefix !== category) {
                    categoryKey = Object.keys(data).find((dataCategory) => dataCategory.startsWith(prefix));
                }
            }

            if (categoryKey && Object.hasOwn(data, categoryKey)) {
                sortedData.push(data[categoryKey]);
            }
            return sortedData;
        }, [])
        .reverse();
}

export default sortData;
