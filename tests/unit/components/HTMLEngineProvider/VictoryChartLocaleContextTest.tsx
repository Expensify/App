/** Exercises locale forwarding across the separate renderer used by Cartesian and polar chart canvases. */
import {render, screen} from '@testing-library/react-native';

import VictoryChartCartesian from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartCartesian';
import VictoryChartPolar from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartPolar';
import type {useVictoryChartContext} from '@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartContext';
import type {LocaleContextProps} from '@components/LocaleContextProvider';
import {LocaleContext} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import IntlStore from '@src/languages/IntlStore';

import type {ReactNode} from 'react';

import {de} from 'date-fns/locale/de';
import {enUS} from 'date-fns/locale/en-US';
import React, {useContext} from 'react';

import createMock from '../../../utils/createMock';
import {translateLocal} from '../../../utils/TestHelper';
import waitForBatchedUpdates from '../../../utils/waitForBatchedUpdates';

type MockCanvasBoundaryProps = {contexts?: readonly unknown[]; children?: ReactNode};
type MockCartesianChartProps = {contexts?: readonly unknown[]; renderOutside: (args: Record<string, unknown>) => ReactNode};

const mockEmptyLocale = createMock<LocaleContextProps>({translate: () => ''});
const mockChartContext = createMock<ReturnType<typeof useVictoryChartContext>>({
    tnode: {children: []},
    data: {},
    yKeys: [],
    labelItems: [{x: 0, y: 0, text: 'As of: Jun 5, 2026 at 06:47 PM'}],
    legendItems: [],
    chartContentStyles: {width: 680, height: 340},
    pixelScale: 1,
});

/** Skia drops app context unless the canvas explicitly lists it among its bridged contexts. */
function MockCanvasBoundary({contexts, children}: MockCanvasBoundaryProps) {
    const locale = useContext(LocaleContext);
    return <LocaleContext.Provider value={contexts?.includes(LocaleContext) ? locale : mockEmptyLocale}>{children}</LocaleContext.Provider>;
}

jest.mock('victory-native', () => ({
    CartesianChart: ({contexts, renderOutside}: MockCartesianChartProps) => <MockCanvasBoundary contexts={contexts}>{renderOutside({})}</MockCanvasBoundary>,
    PolarChart: ({contexts, children}: MockCanvasBoundaryProps) => <MockCanvasBoundary contexts={contexts}>{children}</MockCanvasBoundary>,
}));

jest.mock('react-native-skia', () => ({
    Text: ({text}: {text: string}) => {
        const {createElement} = jest.requireActual<typeof React>('react');
        return createElement('Text', {testID: 'victory-label'}, text);
    },
}));

jest.mock('@native-html/render', () => ({useAmbientTRenderEngine: () => ({})}));
jest.mock('@hooks/useCurrentTimezone', () => () => 'America/Los_Angeles');
jest.mock('@components/Charts/context/ChartFontsContext', () => ({useChartTypefaces: () => ({}), useChartFallbackTypefaces: () => undefined}));
jest.mock('@components/Charts/utils/getChartSkiaTypeface', () => () => null);
jest.mock('@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/context/VictoryChartContext', () => {
    const {createContext} = jest.requireActual<typeof React>('react');
    return {useVictoryChartContext: () => mockChartContext, VictoryChartContext: createContext(null)};
});
jest.mock('@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartSeries', () => () => null);
jest.mock('@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartCategories', () => () => null);
jest.mock('@components/HTMLEngineProvider/HTMLRenderers/VictoryChartRenderer/components/VictoryChartLegend', () => () => null);

// cspell:ignore Stand Juni
describe('Victory chart locale context', () => {
    beforeEach(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    afterEach(async () => {
        await IntlStore.load(CONST.LOCALES.EN);
        await waitForBatchedUpdates();
    });

    it.each([
        ['Cartesian', VictoryChartCartesian],
        ['polar', VictoryChartPolar],
    ] as const)('keeps %s timestamp labels visible and updates them when the language changes', async (_name, Chart) => {
        // Given a chart whose label renders behind a canvas context boundary
        const english = createMock<LocaleContextProps>({dateFnsLocale: enUS, translate: translateLocal});
        const {rerender} = render(
            <LocaleContext.Provider value={english}>
                <Chart headless />
            </LocaleContext.Provider>,
        );
        expect(screen.getByTestId('victory-label')).toHaveTextContent('As of: Jun 5, 2026, 11:47 AM');

        // When the app switches language without remounting the chart
        await IntlStore.load(CONST.LOCALES.DE);
        await waitForBatchedUpdates();
        const german = createMock<LocaleContextProps>({dateFnsLocale: de, translate: translateLocal});
        rerender(
            <LocaleContext.Provider value={german}>
                <Chart headless />
            </LocaleContext.Provider>,
        );

        // Then the translated label and 24-hour time reach the separate renderer instead of becoming empty
        expect(screen.getByTestId('victory-label')).toHaveTextContent('Stand: 5. Juni 2026 11:47');
    });
});
