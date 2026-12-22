import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import getStateFromPath from '@libs/Navigation/helpers/getStateFromPath';

import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {findFocusedRoute} from '@react-navigation/native';

const POLICY_ID = 'ABC123';

describe('Expensify Card deactivated dynamic route', () => {
    it.each([ROUTES.WORKSPACE_EXPENSIFY_CARD.getRoute(POLICY_ID), ROUTES.WORKSPACE_MEMBER_DETAILS.getRoute(POLICY_ID, 1234)])('opens the deactivated page itself from %s', (basePath) => {
        // Given the deactivated page URL on top of the page the admin started from
        const route = createDynamicRoute(DYNAMIC_ROUTES.WORKSPACE_EXPENSIFY_CARD_DEACTIVATED.path, basePath);

        // When the App turns the URL into a screen
        const focusedRoute = findFocusedRoute(getStateFromPath(route));

        // Then it opens the deactivated page, not a card details page for a card named "card-deactivated"
        expect(focusedRoute?.name).toBe(SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DEACTIVATED);
    });
});
