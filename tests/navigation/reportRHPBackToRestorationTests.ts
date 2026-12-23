/** Verifies report panels encoded in backTo survive a browser refresh. */
import getAdaptedStateFromPath from '@libs/Navigation/helpers/getAdaptedStateFromPath';
import getPathFromState from '@libs/Navigation/helpers/getPathFromState';

import NAVIGATORS from '@src/NAVIGATORS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import {findFocusedRoute} from '@react-navigation/native';

describe('report RHP backTo restoration', () => {
    it.each([
        {parentRoute: ROUTES.EXPENSE_REPORT_RHP, parentScreen: SCREENS.RIGHT_MODAL.EXPENSE_REPORT},
        {parentRoute: ROUTES.SEARCH_MONEY_REQUEST_REPORT, parentScreen: SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT},
        {parentRoute: ROUTES.SEARCH_REPORT, parentScreen: SCREENS.RIGHT_MODAL.SEARCH_REPORT},
    ])('restores $parentScreen beneath its transaction thread', ({parentRoute, parentScreen}) => {
        // Given a transaction thread opened from a report panel over the workspace chat
        const parentParams = {reportID: '222', backTo: '/r/111', reportActionID: '555'};
        const backTo = parentRoute.getRoute(parentParams);
        const path = ROUTES.SEARCH_REPORT.getRoute({reportID: '333', backTo, anchorTransactionID: '444'});

        // When the browser rebuilds navigation from the thread URL
        const state = getAdaptedStateFromPath(path);
        const modal = state?.routes.at(-1);
        const background = state?.routes.at(0);

        // Then the report stays below the focused thread in the same modal navigator
        expect(state?.routes.map((route) => route.name)).toEqual([NAVIGATORS.TAB_NAVIGATOR, NAVIGATORS.RIGHT_MODAL_NAVIGATOR]);
        expect(state?.index).toBe(1);
        expect(background && findFocusedRoute({routes: [background]})).toMatchObject({name: SCREENS.REPORT, params: {reportID: '111'}});
        expect(modal?.state?.routes).toMatchObject([
            {name: parentScreen, params: {reportID: '222', backTo: '/r/111'}, path: `/${backTo}`},
            {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '333', backTo, anchorTransactionID: '444'}, path: `/${path}`},
        ]);
        expect(modal?.state?.routes).toHaveLength(2);
        expect(modal?.state?.index).toBe(1);

        // Then backing out of the thread also preserves the parent's complete URL
        const parent = modal?.state?.routes.at(0);
        expect(parent && getPathFromState({routes: [{name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR, state: {routes: [parent], index: 0}}], index: 0})).toBe(`/${backTo}`);
    });

    it('restores multiple intermediate reports in navigation order', () => {
        // Given two parent report panels encoded in the thread's backTo chain
        const expenseReport = ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: '222', backTo: '/r/111'});
        const parentThread = ROUTES.SEARCH_REPORT.getRoute({reportID: '333', backTo: expenseReport});
        const path = ROUTES.SEARCH_REPORT.getRoute({reportID: '444', backTo: parentThread});

        // When the thread URL is loaded directly
        const state = getAdaptedStateFromPath(path);
        const modalState = state?.routes.at(-1)?.state;

        // Then the oldest report is first and reports sharing a screen name are not dropped
        expect(modalState?.routes).toMatchObject([
            {name: SCREENS.RIGHT_MODAL.EXPENSE_REPORT, params: {reportID: '222'}},
            {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '333'}},
            {name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '444'}},
        ]);
        expect(modalState?.routes).toHaveLength(3);
        expect(modalState?.index).toBe(2);
    });

    it('keeps dynamic screens above the restored report stack', () => {
        // Given an app-download panel opened from a transaction thread over an expense report
        const backTo = ROUTES.EXPENSE_REPORT_RHP.getRoute({reportID: '222', backTo: '/r/111'});
        const path = `/search/view/333/app-download-links?backTo=${encodeURIComponent(backTo)}`;

        // When the dynamic URL is refreshed
        const state = getAdaptedStateFromPath(path);
        const modalState = state?.routes.at(-1)?.state;

        // Then the expense report, thread and dynamic panel remain in order
        expect(modalState?.routes.slice(0, 2).map((route) => route.name)).toEqual([SCREENS.RIGHT_MODAL.EXPENSE_REPORT, SCREENS.RIGHT_MODAL.SEARCH_REPORT]);
        expect(modalState?.routes).toHaveLength(3);
        expect(state && findFocusedRoute(state)?.name).toBe(SCREENS.SETTINGS.DYNAMIC_APP_DOWNLOAD_LINKS);
        expect(modalState?.index).toBe(2);
    });

    it.each(['/r/111', '/settings/profile', '/not-a-valid-route', undefined])('does not restore non-report parents: %s', (backTo) => {
        // Given a single report panel without another report panel as its parent
        const path = ROUTES.SEARCH_REPORT.getRoute({reportID: '333', backTo});

        // When its URL is refreshed
        const state = getAdaptedStateFromPath(path);

        // Then no extra modal screens are introduced
        expect(state?.routes.at(-1)?.state?.routes).toMatchObject([{name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, params: {reportID: '333'}}]);
        expect(state?.routes.at(-1)?.state?.routes).toHaveLength(1);
    });
});
