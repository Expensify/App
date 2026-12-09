import getWideRHPCountAboveNarrowRHP from '@components/WideRHPContextProvider/getWideRHPCountAboveNarrowRHP';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

function buildRHPScreen(rhpScreenKey: string, innerRouteKey: string) {
    return {
        key: rhpScreenKey,
        name: SCREENS.RIGHT_MODAL.SEARCH_REPORT,
        state: {key: `${rhpScreenKey}-stack`, index: 0, routes: [{key: innerRouteKey, name: SCREENS.SEARCH.MONEY_REQUEST_REPORT}]},
    };
}

function buildState(rhpScreens: Array<ReturnType<typeof buildRHPScreen>>, topNavigator: string = NAVIGATORS.RIGHT_MODAL_NAVIGATOR): NavigationState {
    return {
        key: 'root',
        index: 1,
        routeNames: [],
        stale: false,
        type: 'stack',
        routes: [
            {key: 'tab', name: NAVIGATORS.TAB_NAVIGATOR},
            {key: 'rhp', name: topNavigator, state: {key: 'rhp-stack', index: rhpScreens.length - 1, routes: rhpScreens}},
        ],
    };
}

const NO_KEYS = new Set<string>();

describe('getWideRHPCountAboveNarrowRHP', () => {
    it('returns 1 when the focused wide RHP screen sits on a narrow one', () => {
        // Given a wide RHP screen opened from a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('wide-rhp', 'wide-screen')]);

        // When counting with the wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['wide-screen']), NO_KEYS);

        // Then only the wide RHP screen should be dismissed to reveal the narrow one
        expect(result).toBe(1);
    });

    it('counts every wide RHP screen stacked on a narrow one', () => {
        // Given two wide RHP screens opened one after another from a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('first-rhp', 'first-screen'), buildRHPScreen('second-rhp', 'second-screen')]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'second-screen', new Set(['first-screen', 'second-screen']), NO_KEYS);

        // Then both wide RHP screens should be dismissed to reveal the narrow one
        expect(result).toBe(2);
    });

    it('returns 0 when there is no narrow RHP screen under the wide ones', () => {
        // Given a wide RHP screen opened from another wide one at the bottom of the RHP
        const state = buildState([buildRHPScreen('first-rhp', 'first-screen'), buildRHPScreen('second-rhp', 'second-screen')]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'second-screen', new Set(['first-screen', 'second-screen']), NO_KEYS);

        // Then there is no narrow RHP screen to go back to, so the whole RHP closes
        expect(result).toBe(0);
    });

    it('returns 0 when a super wide RHP screen is under the wide one', () => {
        // Given a wide RHP screen opened from a super wide one that sits on a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('super-wide-rhp', 'super-wide-screen'), buildRHPScreen('wide-rhp', 'wide-screen')]);

        // When counting with the wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['wide-screen']), new Set(['super-wide-screen']));

        // Then the existing wide-on-super-wide dismissal applies instead
        expect(result).toBe(0);
    });

    it('returns 0 when the focused RHP screen is narrow', () => {
        // Given a narrow RHP screen opened from a wide one
        const state = buildState([buildRHPScreen('wide-rhp', 'wide-screen'), buildRHPScreen('narrow-rhp', 'narrow-screen')]);

        // When counting with the narrow screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'narrow-screen', new Set(['wide-screen']), NO_KEYS);

        // Then the narrow-on-wide handling applies instead
        expect(result).toBe(0);
    });

    it('returns 0 when the RHP is not on top', () => {
        // Given a wide RHP screen on a narrow one, covered by another navigator
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('wide-rhp', 'wide-screen')], NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);

        // When counting with the wide screen key
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['wide-screen']), NO_KEYS);

        // Then the RHP isn't the one being dismissed
        expect(result).toBe(0);
    });
});
