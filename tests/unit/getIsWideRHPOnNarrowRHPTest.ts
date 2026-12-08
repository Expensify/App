import getIsWideRHPOnNarrowRHP from '@components/WideRHPContextProvider/getIsWideRHPOnNarrowRHP';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';

function buildCard(cardKey: string, screenKey: string) {
    return {key: cardKey, name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, state: {key: `${cardKey}-stack`, index: 0, routes: [{key: screenKey, name: SCREENS.SEARCH.MONEY_REQUEST_REPORT}]}};
}

function buildState(cards: Array<ReturnType<typeof buildCard>>, topNavigator: string = NAVIGATORS.RIGHT_MODAL_NAVIGATOR): NavigationState {
    return {
        key: 'root',
        index: 1,
        routeNames: [],
        stale: false,
        type: 'stack',
        routes: [
            {key: 'tab', name: NAVIGATORS.TAB_NAVIGATOR},
            {key: 'rhp', name: topNavigator, state: {key: 'rhp-stack', index: cards.length - 1, routes: cards}},
        ],
    };
}

describe('getIsWideRHPOnNarrowRHP', () => {
    it('returns true when the focused wide card sits on a narrow card', () => {
        // Given a wide card opened from a narrow one
        const state = buildState([buildCard('narrow-card', 'narrow-screen'), buildCard('wide-card', 'wide-screen')]);

        // When checking with the wide screen focused
        const result = getIsWideRHPOnNarrowRHP(state, 'wide-screen', new Set(['wide-screen']));

        // Then only the top card should be dismissed
        expect(result).toBe(true);
    });

    it('returns false when the focused card is narrow', () => {
        // Given a narrow card opened from a wide one
        const state = buildState([buildCard('wide-card', 'wide-screen'), buildCard('narrow-card', 'narrow-screen')]);

        // When checking with the narrow screen focused
        const result = getIsWideRHPOnNarrowRHP(state, 'narrow-screen', new Set(['wide-screen']));

        // Then the narrow-on-wide handling applies instead
        expect(result).toBe(false);
    });

    it('returns false when the wide card is the only card', () => {
        // Given an RHP holding a single wide card
        const state = buildState([buildCard('wide-card', 'wide-screen')]);

        // When checking with the wide screen focused
        const result = getIsWideRHPOnNarrowRHP(state, 'wide-screen', new Set(['wide-screen']));

        // Then there is no card to go back to, so the whole RHP closes
        expect(result).toBe(false);
    });

    it('returns false when the RHP is not on top', () => {
        // Given a wide card on a narrow one, covered by another navigator
        const state = buildState([buildCard('narrow-card', 'narrow-screen'), buildCard('wide-card', 'wide-screen')], NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR);

        // When checking with the wide screen key
        const result = getIsWideRHPOnNarrowRHP(state, 'wide-screen', new Set(['wide-screen']));

        // Then the RHP isn't the one being dismissed
        expect(result).toBe(false);
    });
});
