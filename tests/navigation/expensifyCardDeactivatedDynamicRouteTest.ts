import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import findAllMatchingDynamicSuffixes from '@libs/Navigation/helpers/dynamicRoutesUtils/findAllMatchingDynamicSuffixes';
import getPathWithoutDynamicSuffix from '@libs/Navigation/helpers/dynamicRoutesUtils/getPathWithoutDynamicSuffix';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';

import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {findFocusedRoute} from '@react-navigation/native';

const POLICY_ID = 'ABC123';

describe('Expensify Card deactivated dynamic route', () => {
    it.each([ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, 1234)])(
        'opens the deactivated page and then the issue card flow on top of %s',
        (basePath) => {
            // Given the card details page was opened from the Expensify Card list or from a member's details
            for (const suffix of [DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path, DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW.path]) {
                // When the deactivated page or the issue card flow replaces it
                const route = createDynamicRoute(suffix, basePath);
                const match = findAllMatchingDynamicSuffixes(route).at(0);

                // Then the URL opens that page, and going back lands on the page the admin started from
                expect(match?.pattern).toBe(suffix);
                if (!match) {
                    return;
                }
                expect(getPathWithoutDynamicSuffix(match.pathUsedForMatching, match.actualSuffix, match.pattern)).toBe(basePath);
            }
        },
    );

    it.each([ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, 1234)])('opens the deactivated page itself from %s', (basePath) => {
        // Given the deactivated page URL on top of the page the admin started from
        const route = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path, basePath);

        // When the App turns the URL into a screen
        const focusedRoute = findFocusedRoute(getStateFromPath(route));

        // Then it opens the deactivated page, not a card details page for a card named "card-deactivated"
        expect(focusedRoute?.name).toBe(SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DEACTIVATED);
    });
});
