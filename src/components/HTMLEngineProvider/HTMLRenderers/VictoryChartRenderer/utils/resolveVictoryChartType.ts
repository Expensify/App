import {CHART_TYPE, LABEL_KEY, X_KEY} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/constants';
import type {CartesianChartData, ChartType, PolarChartData, ProcessNodeResult} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/types';

function isCartesianChartData(row: CartesianChartData | PolarChartData): row is CartesianChartData {
    return X_KEY in row;
}

function resolveVictoryChartType(data: ProcessNodeResult['data']): ChartType | null {
    const hasCartesianData = Object.values(data).some(isCartesianChartData);
    const hasPolarData = Object.values(data).some((entry) => LABEL_KEY in entry);

    if (hasCartesianData === hasPolarData) {
        return null;
    }

    if (hasCartesianData) {
        return CHART_TYPE.CARTESIAN;
    }

    return CHART_TYPE.POLAR;
}

export {isCartesianChartData};
export default resolveVictoryChartType;
