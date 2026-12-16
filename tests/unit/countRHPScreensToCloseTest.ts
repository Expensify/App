import countRHPScreensToClose from '@components/WideRHPContextProvider/countRHPScreensToClose';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

function buildRHPScreen(key: string) {
    return {key, name: SCREENS.RIGHT_MODAL.SEARCH_REPORT};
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

describe('countRHPScreensToClose', () => {
    it('returns 1 when the top wide RHP screen sits on a narrow one', () => {
        // Given a wide RHP screen opened from a narrow one
        const state = buildState([buildRHPScreen('narrow-screen'), buildRHPScreen('wide-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then only the wide RHP screen should be dismissed to reveal the narrow one
        expect(result).toBe(1);
    });

    it('counts every wide RHP screen stacked on a narrow one', () => {
        // Given two wide RHP screens opened one after another from a narrow one
        const state = buildState([buildRHPScreen('narrow-screen'), buildRHPScreen('first-screen'), buildRHPScreen('second-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['first-screen', 'second-screen']), NO_SUPER_WIDE_KEYS);

        // Then both wide RHP screens should be dismissed to reveal the narrow one
        expect(result).toBe(2);
    });

    it('returns 0 when there is no narrow or wider RHP screen under the wide ones', () => {
        // Given a wide RHP screen opened from another wide one at the bottom of the RHP
        const state = buildState([buildRHPScreen('first-screen'), buildRHPScreen('second-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['first-screen', 'second-screen']), NO_SUPER_WIDE_KEYS);

        // Then there is no RHP screen to go back to, so the whole RHP closes
        expect(result).toBe(0);
    });

    it('counts the wide RHP screen under the top super wide one', () => {
        // Given a super wide RHP screen opened from a wide one that sits on a narrow one
        const state = buildState([buildRHPScreen('narrow-screen'), buildRHPScreen('wide-screen'), buildRHPScreen('super-wide-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['super-wide-screen', 'wide-screen']), new Set(['super-wide-screen']));

        // Then both RHP screens should be dismissed to reveal the narrow one
        expect(result).toBe(2);
    });

    it('stops at a super wide RHP screen under the top wide one', () => {
        // Given a wide RHP screen opened from a super wide one that sits on a narrow one
        const state = buildState([buildRHPScreen('narrow-screen'), buildRHPScreen('super-wide-screen'), buildRHPScreen('wide-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['super-wide-screen', 'wide-screen']), new Set(['super-wide-screen']));

        // Then the super wide screen is visible around the wide one, so only the wide one should be dismissed
        expect(result).toBe(1);
    });

    it('stops at a super wide RHP screen under several wide ones', () => {
        // Given two wide RHP screens opened from a super wide one, with no narrow RHP screen in the RHP
        const state = buildState([buildRHPScreen('super-wide-screen'), buildRHPScreen('first-screen'), buildRHPScreen('second-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['super-wide-screen', 'first-screen', 'second-screen']), new Set(['super-wide-screen']));

        // Then both wide RHP screens should be dismissed to reveal the super wide one
        expect(result).toBe(2);
    });

    it('stops at the topmost narrow RHP screen in a mixed stack', () => {
        // Given a stack that mixes widths: wide, narrow, wide, narrow, narrow, wide, wide
        const state = buildState([
            buildRHPScreen('wide-1'),
            buildRHPScreen('narrow-1'),
            buildRHPScreen('wide-2'),
            buildRHPScreen('narrow-2'),
            buildRHPScreen('narrow-3'),
            buildRHPScreen('wide-3'),
            buildRHPScreen('wide-4'),
        ]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['wide-1', 'wide-2', 'wide-3', 'wide-4']), NO_SUPER_WIDE_KEYS);

        // Then only the two wide RHP screens above the topmost narrow one should be dismissed
        expect(result).toBe(2);
    });

    it('returns 0 when the top RHP screen is narrow', () => {
        // Given a narrow RHP screen opened from a wide one
        const state = buildState([buildRHPScreen('wide-screen'), buildRHPScreen('narrow-screen')]);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then the narrow-on-wide handling applies instead
        expect(result).toBe(0);
    });

    it('returns 0 when the RHP is not on top', () => {
        // Given a wide RHP screen on a narrow one, covered by another navigator
        const state = buildState([buildRHPScreen('narrow-screen'), buildRHPScreen('wide-screen')], NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);

        // When counting
        const result = countRHPScreensToClose(state, new Set(['wide-screen']), NO_SUPER_WIDE_KEYS);

        // Then the RHP isn't the one being dismissed
        expect(result).toBe(0);
    });
});
