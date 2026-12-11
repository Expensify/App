import type {ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

import type {ValueOf} from 'type-fest';

function sortData(data: ProcessNodeResult['data'], isHorizontal: ProcessNodeResult['isHorizontal'], categories: ProcessNodeResult['categories']) {
    if (!isHorizontal) {
        return Object.values(data);
    }
    if (!categories) {
        return Object.values(data).reverse();
    }
    return categories
        .reduce<Array<ValueOf<ProcessNodeResult['data']>>>((sortedData, category) => {
            if (Object.hasOwn(data, category)) {
                sortedData.push(data[category]);
            }
            return sortedData;
        }, [])
        .reverse();
}

export default sortData;
