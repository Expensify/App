import getIsNarrowLayout from '@libs/getIsNarrowLayout';
import getTabNavigatorKeyToPreload from '@libs/Navigation/helpers/getTabNavigatorKeyToPreload';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

jest.mock('@libs/getIsNarrowLayout', () => ({
    __esModule: true,
    default: jest.fn(() => true),
}));

const FIRST_TAB_NAVIGATOR = {
    name: NAVIGATORS.TAB_NAVIGATOR,
    state: {key: 'tab-1', index: 0, routes: [{name: SCREENS.HOME, key: 'home-1'}]},
};

function buildTabNavigatorWithReportsTab(key: string, reportsTabScreen: string) {
    return {
        name: NAVIGATORS.TAB_NAVIGATOR,
        state: {
            key,
            index: 1,
            routes: [
                {name: SCREENS.HOME, key: `home-${key}`},
                {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR, key: `reports-${key}`, state: {index: 0, routes: [{name: reportsTabScreen}]}},
            ],
        },
    };
}

const PUSHED_WITH_WORKSPACE_MAIN_PAGE = {
    name: NAVIGATORS.TAB_NAVIGATOR,
    state: {
        key: 'tab-2',
        index: 0,
        routes: [
            {
                name: NAVIGATORS.WORKSPACE_NAVIGATOR,
                key: 'workspaces-2',
                state: {index: 0, routes: [{name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR, state: {index: 0, routes: [{name: SCREENS.WORKSPACE.INITIAL}]}}]},
            },
        ],
    },
};

const PUSHED_WITH_HOME = {
    name: NAVIGATORS.TAB_NAVIGATOR,
    state: {key: 'tab-2', index: 0, routes: [{name: SCREENS.HOME, key: 'home-2'}]},
};

const EXPENSE = {name: NAVIGATORS.RIGHT_MODAL_NAVIGATOR};

describe('getTabNavigatorKeyToPreload', () => {
    beforeEach(() => {
        jest.mocked(getIsNarrowLayout).mockReturnValue(true);
    });

    it.each([
        // Going back from a report the app started on shows this tab bar, so its tabs must be ready.
        ['the key of the first tab navigator while a report covers its tab bar', [buildTabNavigatorWithReportsTab('tab-1', SCREENS.REPORT)], 'tab-1'],
        // Going back usually removes the whole pushed navigator, so the preloaded tabs would never be seen.
        ['undefined while a report covers the tab bar of a pushed navigator', [FIRST_TAB_NAVIGATOR, buildTabNavigatorWithReportsTab('tab-2', SCREENS.REPORT)], undefined],
        // Closing a deleted report replaces it with the Inbox list, which shows the tab bar.
        ['the key of a pushed navigator once the Inbox list shows its tab bar', [FIRST_TAB_NAVIGATOR, buildTabNavigatorWithReportsTab('tab-2', SCREENS.INBOX)], 'tab-2'],
        // A workspace's main page has the tab bar from the start, so the user can switch tabs right away.
        ["the key of a pushed navigator that opens on a workspace's main page", [FIRST_TAB_NAVIGATOR, PUSHED_WITH_WORKSPACE_MAIN_PAGE], 'tab-2'],
        // An expense link opened from a chat puts Home under the expense, which covers its tab bar.
        ['undefined while an expense covers a pushed navigator on Home', [FIRST_TAB_NAVIGATOR, PUSHED_WITH_HOME, EXPENSE], undefined],
        // Going back from that expense shows Home with its tab bar.
        ['the key of a pushed navigator on Home once the expense is closed', [FIRST_TAB_NAVIGATOR, PUSHED_WITH_HOME], 'tab-2'],
        // The first navigator stays for the whole session, so its tabs are always worth preloading.
        ['the key of the first tab navigator while an expense covers it', [FIRST_TAB_NAVIGATOR, EXPENSE], 'tab-1'],
        // The navigator has not produced its state yet, so there is nothing to preload into.
        ['undefined while a pushed navigator has no state', [FIRST_TAB_NAVIGATOR, {name: NAVIGATORS.TAB_NAVIGATOR}], undefined],
    ])('returns %s on a narrow layout', (_description, routes, expectedKey) => {
        // Given the root routes of this case, built in the table above
        // When the app looks for a tab navigator to preload tabs into
        const key = getTabNavigatorKeyToPreload({routes});

        // Then it only gets one whose tabs the user is likely to open
        expect(key).toBe(expectedKey);
    });

    it('returns the key of a pushed navigator with a report on a wide layout', () => {
        // Given a wide window, where the navigation bar stays visible next to the report
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);

        // When the app looks for a tab navigator to preload tabs into
        const key = getTabNavigatorKeyToPreload({routes: [FIRST_TAB_NAVIGATOR, buildTabNavigatorWithReportsTab('tab-2', SCREENS.REPORT)]});

        // Then the pushed navigator is still preloaded, because the user can switch tabs at any time
        expect(key).toBe('tab-2');
    });

    it('returns the key of a pushed navigator under an expense on a wide layout', () => {
        // Given a wide window, where an expense opens in a side panel and leaves the navigation bar visible
        jest.mocked(getIsNarrowLayout).mockReturnValue(false);

        // When the app looks for a tab navigator to preload tabs into
        const key = getTabNavigatorKeyToPreload({routes: [FIRST_TAB_NAVIGATOR, PUSHED_WITH_HOME, EXPENSE]});

        // Then the pushed navigator is still preloaded, because the user can switch tabs at any time
        expect(key).toBe('tab-2');
    });

    it('returns undefined when there is no root state', () => {
        // Given the navigation container has not produced a state yet
        // When the app looks for a tab navigator to preload tabs into
        // Then there is none
        expect(getTabNavigatorKeyToPreload(undefined)).toBeUndefined();
    });
});
