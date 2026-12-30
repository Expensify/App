import {clearSearchTabContentReady, markSearchTabContentReady} from '@libs/Navigation/helpers/searchTabPreloadStore';
import {startSpan} from '@libs/telemetry/activeSpans';
import {startNavigateToReportsSpans} from '@libs/telemetry/navigateToReportsSpans';
import {startNavigateToReportsTabSpans} from '@libs/telemetry/startTabNavigationSpans';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

jest.mock('@libs/telemetry/activeSpans', () => ({startSpan: jest.fn()}));
jest.mock('@libs/telemetry/navigateToReportsSpans', () => ({startNavigateToReportsSpans: jest.fn()}));
let mockRootState: unknown;
jest.mock('@navigation/navigationRef', () => ({getRootState: () => mockRootState}));

const SEARCH_ROUTE_KEY = 'search-key';

function setRootState({isSearchTabPreloaded}: {isSearchTabPreloaded: boolean}) {
    mockRootState = {
        routes: [
            {
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    key: 'tab-key',
                    index: 0,
                    preloadedRouteKeys: isSearchTabPreloaded ? [SEARCH_ROUTE_KEY] : [],
                    routes: [
                        {name: SCREENS.HOME, key: 'home-key'},
                        {name: NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR, key: SEARCH_ROUTE_KEY},
                    ],
                },
            },
        ],
    };
}

function getStartedAttributes() {
    return jest.mocked(startSpan).mock.calls.at(-1)?.[1].attributes ?? {};
}

describe('startNavigateToReportsTabSpans', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        clearSearchTabContentReady();
    });

    it.each([
        ['opens the preloaded search', true],
        ['opens another search', false],
    ])('keeps is_preloaded on a built tab when the tap %s, and records the search match apart', (_description: string, opensPreloadedSearch: boolean) => {
        // Given the Spend tab built at idle behind Home
        setRootState({isSearchTabPreloaded: true});
        markSearchTabContentReady();

        // When a flat nav row that may open a different search than the preloaded one is pressed
        startNavigateToReportsTabSpans({opensPreloadedSearch});

        // Then is_preloaded still says the tab was built, so taps on another search are not grouped with taps on a tab that
        // was never preloaded, and the search match is its own attribute on the tab span and its split spans
        const expectedAttributes = {
            [CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: true,
            [CONST.TELEMETRY.ATTRIBUTE_OPENS_PRELOADED_SEARCH]: opensPreloadedSearch,
        };
        expect(getStartedAttributes()).toEqual(expectedAttributes);
        expect(startNavigateToReportsSpans).toHaveBeenCalledWith(expectedAttributes);
    });

    it('leaves out the search match when the tab is not preloaded', () => {
        // Given the Spend tab was never built in the background
        setRootState({isSearchTabPreloaded: false});

        // When a flat nav row is pressed
        startNavigateToReportsTabSpans({opensPreloadedSearch: false});

        // Then there is no preloaded search the tap could match, so only is_preloaded is recorded
        expect(getStartedAttributes()).toEqual({[CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: false});
    });

    it('leaves out the search match for a Spend tab tap', () => {
        // Given the Spend tab built at idle behind Home
        setRootState({isSearchTabPreloaded: true});
        markSearchTabContentReady();

        // When the Spend tab is tapped, which always reveals the preloaded route as it is
        startNavigateToReportsTabSpans();

        // Then the span keeps the attributes it had before rows could open another search
        expect(getStartedAttributes()).toEqual({[CONST.TELEMETRY.ATTRIBUTE_IS_PRELOADED]: true});
    });
});
