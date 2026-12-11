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

const NO_SUPER_WIDE_KEYS = new Set<string>();

describe('getWideRHPCountAboveNarrowRHP', () => {
    it('returns 1 when the focused wide RHP screen sits on a narrow one', () => {
        // Given a wide RHP screen opened from a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('wide-rhp', 'wide-screen')]);

        // When counting with the wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then only the wide RHP screen should be dismissed to reveal the narrow one
        expect(result).toBe(1);
    });

    it('counts every wide RHP screen stacked on a narrow one', () => {
        // Given two wide RHP screens opened one after another from a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('first-rhp', 'first-screen'), buildRHPScreen('second-rhp', 'second-screen')]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'second-screen', new Set(['first-screen', 'second-screen']), NO_SUPER_WIDE_KEYS);

        // Then both wide RHP screens should be dismissed to reveal the narrow one
        expect(result).toBe(2);
    });

    it('returns 0 when there is no narrow or wider RHP screen under the wide ones', () => {
        // Given a wide RHP screen opened from another wide one at the bottom of the RHP
        const state = buildState([buildRHPScreen('first-rhp', 'first-screen'), buildRHPScreen('second-rhp', 'second-screen')]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'second-screen', new Set(['first-screen', 'second-screen']), NO_SUPER_WIDE_KEYS);

        // Then there is no RHP screen to go back to, so the whole RHP closes
        expect(result).toBe(0);
    });

    it('counts wide and super wide RHP screens together', () => {
        // Given a super wide RHP screen opened from a wide one that sits on a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('wide-rhp', 'wide-screen'), buildRHPScreen('super-wide-rhp', 'super-wide-screen')]);

        // When counting with the super wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'super-wide-screen', new Set(['super-wide-screen', 'wide-screen']), new Set(['super-wide-screen']));

        // Then both RHP screens should be dismissed to reveal the narrow one
        expect(result).toBe(2);
    });

    it('stops at a super wide RHP screen under the focused wide one', () => {
        // Given a wide RHP screen opened from a super wide one that sits on a narrow one
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('super-wide-rhp', 'super-wide-screen'), buildRHPScreen('wide-rhp', 'wide-screen')]);

        // When counting with the wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['super-wide-screen', 'wide-screen']), new Set(['super-wide-screen']));

        // Then the super wide screen is visible around the wide one, so only the wide one should be dismissed
        expect(result).toBe(1);
    });

    it('stops at a super wide RHP screen under several wide ones', () => {
        // Given two wide RHP screens opened from a super wide one, with no narrow RHP screen in the RHP
        const state = buildState([buildRHPScreen('super-wide-rhp', 'super-wide-screen'), buildRHPScreen('first-rhp', 'first-screen'), buildRHPScreen('second-rhp', 'second-screen')]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'second-screen', new Set(['super-wide-screen', 'first-screen', 'second-screen']), new Set(['super-wide-screen']));

        // Then both wide RHP screens should be dismissed to reveal the super wide one
        expect(result).toBe(2);
    });

    it('counts only the wide RHP screens above the topmost narrow one', () => {
        // Given a stack that mixes widths: wide, narrow, wide, narrow, narrow, wide, wide
        const state = buildState([
            buildRHPScreen('rhp-1', 'wide-1'),
            buildRHPScreen('rhp-2', 'narrow-1'),
            buildRHPScreen('rhp-3', 'wide-2'),
            buildRHPScreen('rhp-4', 'narrow-2'),
            buildRHPScreen('rhp-5', 'narrow-3'),
            buildRHPScreen('rhp-6', 'wide-3'),
            buildRHPScreen('rhp-7', 'wide-4'),
        ]);

        // When counting with the top wide screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-4', new Set(['wide-1', 'wide-2', 'wide-3', 'wide-4']), NO_SUPER_WIDE_KEYS);

        // Then only the two wide RHP screens above the topmost narrow one should be dismissed
        expect(result).toBe(2);
    });

    it('returns 0 when the focused RHP screen is narrow', () => {
        // Given a narrow RHP screen opened from a wide one
        const state = buildState([buildRHPScreen('wide-rhp', 'wide-screen'), buildRHPScreen('narrow-rhp', 'narrow-screen')]);

        // When counting with the narrow screen focused
        const result = getWideRHPCountAboveNarrowRHP(state, 'narrow-screen', new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then the narrow-on-wide handling applies instead
        expect(result).toBe(0);
    });

    it('returns 0 when the RHP is not on top', () => {
        // Given a wide RHP screen on a narrow one, covered by another navigator
        const state = buildState([buildRHPScreen('narrow-rhp', 'narrow-screen'), buildRHPScreen('wide-rhp', 'wide-screen')], NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);

        // When counting with the wide screen key
        const result = getWideRHPCountAboveNarrowRHP(state, 'wide-screen', new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then the RHP isn't the one being dismissed
        expect(result).toBe(0);
    });
});
