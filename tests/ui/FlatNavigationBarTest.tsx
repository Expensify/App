import {act, cleanup, fireEvent, render, screen, within} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import FlatNavigationBar from '@components/Navigation/FlatNavigationBar';
import type * as HasKeyboardFocusInModule from '@components/Navigation/FlatNavigationBar/hasKeyboardFocusIn/index.web';
import type * as IsFocusMovingWithinModule from '@components/Navigation/FlatNavigationBar/isFocusMovingWithin/index.web';
import NAVIGATION_TABS from '@components/Navigation/NavigationTabBar/NAVIGATION_TABS';
import type {PeekSurfaceContextValue} from '@components/Navigation/PeekSurfaceContext';
import {FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH} from '@components/Navigation/SearchSidebarCollapseStore';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import {signOutAndRedirectToSignIn} from '@libs/actions/Session';
import type * as IsElementHoveredModule from '@libs/isElementHovered/index.web';
import {getIsSearchTabHovered, setIsSearchTabHovered} from '@libs/Navigation/helpers/searchTabPreloadStore';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {StyleProp, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type IndicatorStatusMock = {status: string | undefined; indicatorColor: string | undefined};

const NO_INDICATOR: IndicatorStatusMock = {status: undefined, indicatorColor: undefined};
const REVIEW_REQUIRED: IndicatorStatusMock = {status: 'review-required', indicatorColor: 'red'};

const mockNavigateToInbox = jest.fn();
const mockNavigateToInsights = jest.fn();
const mockNavigateToWorkspaces = jest.fn();
let mockInboxIndicator = NO_INDICATOR;
let mockWorkspacesIndicator = NO_INDICATOR;

jest.mock('@components/Navigation/NavigationTabBar/useWideInboxNavigation', () => () => mockNavigateToInbox);
let mockInsightsNavigationArgs: unknown[] = [];
jest.mock('@components/Navigation/NavigationTabBar/useInsightsTabNavigation', () => (...args: unknown[]) => {
    mockInsightsNavigationArgs = args;
    return mockNavigateToInsights;
});
jest.mock('@hooks/useRestoreWorkspacesTabOnNavigate', () => () => mockNavigateToWorkspaces);
let mockAccessibleDashboards: string[] = [CONST.INSIGHTS.DASHBOARD.SPEND, CONST.INSIGHTS.DASHBOARD.EFFICIENCY];
jest.mock('@pages/Insights/useAccessibleDashboards', () => ({
    __esModule: true,
    default: () => [mockAccessibleDashboards],
}));
jest.mock('@hooks/useInboxTabIndicatorStatus', () => () => mockInboxIndicator);
jest.mock('@hooks/useWorkspacesTabIndicatorStatus', () => () => mockWorkspacesIndicator);
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useIsFocused: () => true,
    useFocusEffect: jest.fn(),
}));
type MockCreateButtonProps = {
    isCompact?: boolean;
    isCreateMenuActive?: boolean;
    isCreateMenuVisible?: boolean;
    showCreateMenu?: () => void;
    hideCreateMenu?: () => void;
    onCreateMenuHidden?: () => void;
};
let mockCreateButtonProps: MockCreateButtonProps | undefined;
jest.mock('@components/Navigation/FlatNavigationBar/FlatNavCreateButton', () => (props: MockCreateButtonProps) => {
    mockCreateButtonProps = props;
    return null;
});
let mockPeekSurface: PeekSurfaceContextValue | undefined;
type MockSpendSectionsProps = {
    isSearchSelected: boolean;
    isVisuallyCollapsed: boolean;
};
let mockSpendSectionsProps: MockSpendSectionsProps | undefined;
// The section rows are tested in FlatNavSpendSectionsTest. The mock keeps their props and the peek hold a saved search menu uses.
jest.mock('@components/Navigation/FlatNavigationBar/FlatNavSpendSections', () => (props: MockSpendSectionsProps) => {
    // The factory is hoisted above the imports, so it loads what it needs itself.
    /* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
    const {useContext} = require('react');
    const PeekSurfaceContext = require('@components/Navigation/PeekSurfaceContext').default;
    mockPeekSurface = useContext(PeekSurfaceContext);
    /* eslint-enable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
    mockSpendSectionsProps = props;
    return null;
});
// Jest resolves the native variants, which always return false, so the web ones are loaded by their file names.
jest.mock('@libs/isElementHovered', () => jest.requireActual<typeof IsElementHoveredModule>('@libs/isElementHovered/index.web'));
jest.mock('@components/Navigation/FlatNavigationBar/hasKeyboardFocusIn', () =>
    jest.requireActual<typeof HasKeyboardFocusInModule>('@components/Navigation/FlatNavigationBar/hasKeyboardFocusIn/index.web'),
);
jest.mock('@components/Navigation/FlatNavigationBar/isFocusMovingWithin', () =>
    jest.requireActual<typeof IsFocusMovingWithinModule>('@components/Navigation/FlatNavigationBar/isFocusMovingWithin/index.web'),
);
let mockIsElementHovered = false;
let mockIsFocusMovingInside = false;
let mockHasKeyboardFocusInside = false;
jest.mock('@libs/isHTMLElement', () => ({
    __esModule: true,
    default: (val: unknown): val is HTMLElement => {
        if ((!mockIsElementHovered && !mockIsFocusMovingInside && !mockHasKeyboardFocusInside) || typeof val !== 'object' || val === null) {
            return false;
        }
        const target = val as {matches?: (selector: string) => boolean; contains?: (other: unknown) => boolean; querySelector?: (selector: string) => unknown};
        target.matches = (selector: string) => mockIsElementHovered && selector === ':hover';
        target.contains = () => mockIsFocusMovingInside;
        target.querySelector = (selector: string) => (mockHasKeyboardFocusInside && selector === ':focus-visible' ? {} : null);
        return true;
    },
}));
type MockSupportalItemProps = {
    isCollapsed?: boolean;
    isSupportAgent?: boolean;
    isRowVisible?: boolean;
    isSwitcherVisible?: boolean;
    showSwitcher?: () => void;
    hideSwitcher?: () => void;
    onSwitcherHidden?: () => void;
};
let mockSupportalItemProps: MockSupportalItemProps | undefined;
jest.mock('@components/Navigation/FlatNavigationBar/FlatNavSupportalItem', () => (props: MockSupportalItemProps) => {
    mockSupportalItemProps = props;
    return null;
});
jest.mock('@components/Avatar/AccountNavigationAvatar', () => () => null);
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {navigate: jest.fn()},
}));
let mockOuterHoverOut: (() => void) | undefined;
let mockInnerHoverIn: (() => void) | undefined;
// Only the Account area reads its hover through a render function, so this flag drives just that area.
let mockIsAccountAreaHovered = false;
let mockIsAccountAreaHoverNative: boolean | undefined;
type MockHoverableProps = {
    children: React.ReactNode | ((isHovered: boolean) => React.ReactNode);
    onHoverIn?: () => void;
    onHoverOut?: () => void;
    shouldUseNativeHoverEvents?: boolean;
};
jest.mock('@components/Hoverable', () => ({children, onHoverIn, onHoverOut, shouldUseNativeHoverEvents}: MockHoverableProps) => {
    if (onHoverOut) {
        mockOuterHoverOut = onHoverOut;
    }
    if (onHoverIn) {
        mockInnerHoverIn = onHoverIn;
    }
    if (typeof children !== 'function') {
        return children;
    }
    mockIsAccountAreaHoverNative = shouldUseNativeHoverEvents;
    return children(mockIsAccountAreaHovered);
});
jest.mock('@libs/actions/Session', () => ({
    ...jest.requireActual<Record<string, unknown>>('@libs/actions/Session'),
    signOutAndRedirectToSignIn: jest.fn(),
}));

const REVIEW_REQUIRED_SUFFIX = 'Your review is required';
const ACCOUNT_ID = 1;

function renderBar(selectedTab: ValueOf<typeof NAVIGATION_TABS>) {
    return render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <FlatNavigationBar selectedTab={selectedTab} />
        </ComposeProviders>,
    );
}

function getSavedSidebarState() {
    return Onyx.get(ONYXKEYS.NVP_SEARCH_SIDEBAR);
}

function isStyleProp(value: unknown): value is StyleProp<ViewStyle> {
    return value === undefined || value === null || typeof value === 'object';
}

function getRow(name: string | RegExp) {
    return screen.getByRole(CONST.ROLE.TAB, {name});
}

function getBarWidth() {
    const style: unknown = screen.getByTestId('FlatNavigationBar').props.style;
    return isStyleProp(style) ? StyleSheet.flatten(style)?.width : undefined;
}

describe('FlatNavigationBar', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.clearAllMocks();
        mockCreateButtonProps = undefined;
        mockSupportalItemProps = undefined;
        mockPeekSurface = undefined;
        mockSpendSectionsProps = undefined;
        mockIsElementHovered = false;
        mockIsFocusMovingInside = false;
        mockHasKeyboardFocusInside = false;
        mockOuterHoverOut = undefined;
        mockInnerHoverIn = undefined;
        mockIsAccountAreaHovered = false;
        mockIsAccountAreaHoverNative = undefined;
        mockInboxIndicator = NO_INDICATOR;
        mockWorkspacesIndicator = NO_INDICATOR;
        mockAccessibleDashboards = [CONST.INSIGHTS.DASHBOARD.SPEND, CONST.INSIGHTS.DASHBOARD.EFFICIENCY];
        setIsSearchTabHovered(false);
        await Onyx.set(ONYXKEYS.NVP_PREFERRED_LOCALE, CONST.LOCALES.EN);
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ACCOUNT_ID, email: 'user@example.com'});
    });

    afterEach(async () => {
        cleanup();
        await Onyx.clear();
    });

    it('opens each destination through the same handlers the icon bar uses', async () => {
        // Given the bar on the Home tab
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // When every row other than Home and the Spend sections is pressed
        fireEvent.press(getRow('Inbox'));
        fireEvent.press(getRow('Insights'));
        fireEvent.press(getRow('Workspaces'));

        // Then each row reuses its tab's navigation, so the bar navigates exactly as the icon bar does today
        expect(mockNavigateToInbox).toHaveBeenCalledTimes(1);
        expect(mockNavigateToInsights).toHaveBeenCalledTimes(1);
        expect(mockNavigateToWorkspaces).toHaveBeenCalledTimes(1);
    });

    it.each([
        [NAVIGATION_TABS.HOME, 'Home'],
        [NAVIGATION_TABS.INBOX, 'Inbox'],
        [NAVIGATION_TABS.INSIGHTS, 'Insights'],
        [NAVIGATION_TABS.WORKSPACES, 'Workspaces'],
        [NAVIGATION_TABS.SETTINGS, 'Account, My settings'],
    ])('selects only the row of the %s tab', async (selectedTab, rowName) => {
        // Given the bar on one tab
        renderBar(selectedTab);
        await waitForBatchedUpdatesWithAct();

        // When the rows are read
        const selectedRows = screen.getAllByRole(CONST.ROLE.TAB, {selected: true});

        // Then exactly the row for that tab is selected, so a row wired to another tab shows up here
        expect(selectedRows).toHaveLength(1);
        expect(getRow(rowName)).toBeSelected();
    });

    it('opens Spend from the Insights row, whichever dashboard was last open', async () => {
        // Given the bar on the Home tab
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // When the bar hands the Insights row its navigation
        // Then the row is asked for Spend, so it never restores the last dashboard
        expect(mockInsightsNavigationArgs[1]).toBe(CONST.INSIGHTS.DASHBOARD.SPEND);
    });

    it('lists the dashboards under the Insights row only while Insights is selected', async () => {
        // Given the bar on the Insights tab
        const {rerender} = renderBar(NAVIGATION_TABS.INSIGHTS);
        await waitForBatchedUpdatesWithAct();

        // When the rows are read
        // Then the dashboards the user can open are listed as sub-items
        expect(getRow('Spend')).toBeOnTheScreen();

        // When another tab is selected
        rerender(
            <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
                <FlatNavigationBar selectedTab={NAVIGATION_TABS.HOME} />
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();

        // Then the sub-items go
        expect(screen.queryByRole(CONST.ROLE.TAB, {name: 'Spend'})).toBeNull();
    });

    it('lists no dashboards under the Insights row when the user can open only Spend', async () => {
        // Given a user without access to the workspace-wide dashboards
        mockAccessibleDashboards = [CONST.INSIGHTS.DASHBOARD.SPEND];

        // When the bar renders on the Insights tab
        renderBar(NAVIGATION_TABS.INSIGHTS);
        await waitForBatchedUpdatesWithAct();

        // Then no Spend sub-item repeats what the Insights row opens, and the row is not marked expanded
        expect(screen.queryByRole(CONST.ROLE.TAB, {name: 'Spend'})).toBeNull();
        expect(getRow('Insights').props.accessibilityState).not.toMatchObject({expanded: true});
    });

    it('drops the Spend hover when the bar goes away while hovered', async () => {
        // Given the pointer rests on a section row, which the preloaded Spend tab heard about
        const {unmount} = renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();
        setIsSearchTabHovered(true);

        // When the bar unmounts with no hover out, e.g. on a switch to the narrow layout
        unmount();

        // Then the preloaded Spend tab is no longer kept unfrozen by a pointer that is not there
        expect(getIsSearchTabHovered()).toBe(false);
    });

    it('leaves pressing the current row as a no-op', async () => {
        // Given the bar on the Home tab
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // When the Home row is pressed
        fireEvent.press(getRow('Home'));

        // Then it does not navigate, because the user is already there
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('leaves pressing the current Account row as a no-op', async () => {
        // Given the bar on the Account tab
        renderBar(NAVIGATION_TABS.SETTINGS);
        await waitForBatchedUpdatesWithAct();

        // When the Account row is pressed
        fireEvent.press(getRow('Account, My settings'));
        await waitForBatchedUpdatesWithAct();

        // Then it does not navigate, because the user is already in settings
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('labels the Account row with the user name', async () => {
        // Given a user with a display name
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: 'John', lastName: 'Doe', displayName: 'John Doe'}});

        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then the row shows the name and its accessible name contains it, so voice control can activate it by the visible label
        expect(getRow('John Doe, My settings')).toBeOnTheScreen();
        expect(within(getRow('John Doe, My settings')).getByText('John Doe')).toBeOnTheScreen();
    });

    it('labels the Account row with the formatted phone number for an SMS login', async () => {
        // Given a phone signup that uses the login as the display name until the user adds a name
        const login = '+15857527441@expensify.sms';
        await Onyx.set(ONYXKEYS.COUNTRY_CODE, 1);
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: '', lastName: '', displayName: login, login}});

        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then the visible and accessible labels use the same number without the internal SMS domain
        const row = getRow(`(585) 752-7441, My settings. ${REVIEW_REQUIRED_SUFFIX}`);
        expect(within(row).getByText('(585) 752-7441')).toBeOnTheScreen();
    });

    it('shows the emoji status on the right of the Account row', async () => {
        // Given a user with an emoji status
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {
            [ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: 'John', lastName: 'Doe', displayName: 'John Doe', status: {emojiCode: '🥪', text: 'Lunch!'}},
        });

        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then the emoji sits inside the Account row as its own chip, because a badge on the avatar crowds its ring and dot
        expect(within(getRow('John Doe, My settings')).getByTestId('FlatNavAccountStatus')).toBeOnTheScreen();
        expect(within(getRow('John Doe, My settings')).getByText('🥪')).toBeOnTheScreen();
    });

    it('shows no status chip when the user has no emoji status', async () => {
        // Given a user without an emoji status
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: 'John', lastName: 'Doe', displayName: 'John Doe'}});

        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then the row keeps only the avatar and the name, so an empty chip never takes space next to the name
        expect(screen.queryByTestId('FlatNavAccountStatus')).not.toBeOnTheScreen();
    });

    it('clears the Account review label when only a first name is saved', async () => {
        // Given loaded personal details without a first name, Account needs to direct the user to Profile
        await Onyx.set(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {accountID: ACCOUNT_ID, firstName: '', lastName: '', displayName: 'user@example.com'}});
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();
        expect(getRow(`user@example.com, My settings. ${REVIEW_REQUIRED_SUFFIX}`)).toBeOnTheScreen();

        // When the required first name is saved without the optional last name
        await act(async () => {
            await Onyx.merge(ONYXKEYS.PERSONAL_DETAILS_LIST, {[ACCOUNT_ID]: {firstName: 'Ada', displayName: 'Ada'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then Account no longer asks for review, because a first name is sufficient
        expect(getRow('Ada, My settings')).toBeOnTheScreen();
        expect(screen.queryByRole(CONST.ROLE.TAB, {name: new RegExp(REVIEW_REQUIRED_SUFFIX)})).not.toBeOnTheScreen();
    });

    it('flags Inbox and Workspaces when they need the user', async () => {
        // Given both Inbox and Workspaces have something that needs the user's review
        mockInboxIndicator = REVIEW_REQUIRED;
        mockWorkspacesIndicator = REVIEW_REQUIRED;

        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then both rows show the dot and tell screen readers, the same as the icon bar's tabs
        const inboxRow = getRow(`Inbox. ${REVIEW_REQUIRED_SUFFIX}`);
        const workspacesRow = getRow(`Workspaces. ${REVIEW_REQUIRED_SUFFIX}`);
        expect(within(inboxRow).getByTestId('FlatNavItemStatusIndicator')).toBeOnTheScreen();
        expect(within(workspacesRow).getByTestId('FlatNavItemStatusIndicator')).toBeOnTheScreen();
    });

    it('shows no dot when nothing needs the user', async () => {
        // Given nothing needs the user's review
        // When the bar renders
        renderBar(NAVIGATION_TABS.HOME);
        await waitForBatchedUpdatesWithAct();

        // Then no row carries a dot or the review-required label
        expect(screen.queryByTestId('FlatNavItemStatusIndicator')).not.toBeOnTheScreen();
        expect(getRow('Inbox')).toBeOnTheScreen();
        expect(getRow('Workspaces')).toBeOnTheScreen();
    });

    it('opens Account from the row at the bottom', async () => {
        // Given the bar on the Inbox tab
        renderBar(NAVIGATION_TABS.INBOX);
        await waitForBatchedUpdatesWithAct();

        // When the Account row is pressed
        fireEvent.press(getRow('Account, My settings'));
        await waitForBatchedUpdatesWithAct();

        // Then it opens the Account tab, which no longer has a slot among the rows above
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SETTINGS);
    });

    describe('collapsing', () => {
        it('collapses into a rail when the toggle is pressed and saves the state', async () => {
            // Given the expanded bar
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When the toggle next to the logo is pressed
            fireEvent.press(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Collapse'}));
            await waitForBatchedUpdatesWithAct();

            // Then the bar narrows to the rail, the flag is saved for the next load, and the toggle now offers to expand
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
            expect(await getSavedSidebarState()).toEqual({isCollapsed: true});
            expect(screen.getByRole(CONST.ROLE.BUTTON, {name: 'Expand'})).toBeOnTheScreen();
        });

        it('renders collapsed on load when the saved state says so', async () => {
            // Given a collapsed state saved by an earlier session
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});

            // When the bar mounts
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then it is already the rail, so a reload does not flash the wide bar first
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('keeps every row reachable by its name while collapsed', async () => {
            // Given the Inbox flagged for review
            mockInboxIndicator = REVIEW_REQUIRED;

            // When the bar renders collapsed
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then the labels are still the rows' accessible names, since only their drawing fades
            expect(getRow(`Inbox. ${REVIEW_REQUIRED_SUFFIX}`)).toBeOnTheScreen();
            expect(getRow('Workspaces')).toBeOnTheScreen();
            expect(screen.getAllByTestId('FlatNavItemStatusIndicator')).toHaveLength(1);
        });

        it('disables logo pointer events and accessibility while collapsed', async () => {
            // Given a collapsed bar
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});

            // When the bar mounts
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then the logo container turns off pointer events and the logo button is disabled and hidden from accessibility
            expect(screen.getByTestId('FlatNavLogoContainer').props.pointerEvents).toBe('none');

            const logoButton = screen.getByTestId('ExpensifyLogoButton', {includeHiddenElements: true});
            expect(logoButton.props['aria-hidden']).toBe(true);
            expect(logoButton.props.accessibilityState).toEqual(expect.objectContaining({disabled: true}));
        });

        it('keeps the bar peeking when hovering out while the create menu is open', async () => {
            // Given a collapsed bar
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // When the pointer enters the items, which starts a peek
            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // And the Create menu opens
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // And the pointer leaves the bar (e.g. moving onto the popover)
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking so the menu does not collapse out from under the pointer
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When the menu closes and its modal is gone from the screen
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.onCreateMenuHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the peek ends and the bar collapses back to a rail
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('hides the supportal row until the Account area is hovered', async () => {
            // Given a support agent whose pointer is away from the Account row
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});

            // When the bar renders
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then the supportal row stays hidden, because the design only reveals it from the Account row
            expect(mockSupportalItemProps?.isRowVisible).toBe(false);
        });

        it('shows the supportal row while the Account area is hovered', async () => {
            // Given a support agent whose pointer is over the Account row
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});
            mockIsAccountAreaHovered = true;

            // When the bar renders
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then the supportal row shows, so the agent can move up from Account onto it
            expect(mockSupportalItemProps?.isRowVisible).toBe(true);
        });

        it('tracks the Account area hover with native events', async () => {
            // Given a support agent
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});

            // When the bar renders
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // Then the area listens on its own element, because the switcher's portal sits inside it in the React tree
            // and synthetic events would leave the hover on, and Supportal showing, after the switcher closes
            expect(mockIsAccountAreaHoverNative).toBe(true);
        });

        it('shows the supportal row while keyboard focus is on the Account area', async () => {
            // Given a support agent using the keyboard
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            // When keyboard focus lands on the Account row
            mockHasKeyboardFocusInside = true;
            fireEvent(screen.getByTestId('FlatNavAccountArea'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // Then the supportal row shows, so it stays reachable without a pointer
            expect(mockSupportalItemProps?.isRowVisible).toBe(true);

            // When focus leaves the Account area
            mockHasKeyboardFocusInside = false;
            fireEvent(screen.getByTestId('FlatNavAccountArea'), 'blur', {nativeEvent: {relatedTarget: null}});
            await waitForBatchedUpdatesWithAct();

            // Then the supportal row hides again
            expect(mockSupportalItemProps?.isRowVisible).toBe(false);
        });

        it('keeps the supportal row while keyboard focus moves between Account and Supportal', async () => {
            // Given a support agent whose keyboard focus is on the Account row, so the supportal row shows
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            mockHasKeyboardFocusInside = true;
            fireEvent(screen.getByTestId('FlatNavAccountArea'), 'focus');
            await waitForBatchedUpdatesWithAct();
            expect(mockSupportalItemProps?.isRowVisible).toBe(true);

            // When Shift+Tab moves focus from Account up onto Supportal, which stays inside the area
            mockIsFocusMovingInside = true;
            fireEvent(screen.getByTestId('FlatNavAccountArea'), 'blur', {
                currentTarget: {},
                nativeEvent: {relatedTarget: {}},
            });
            await waitForBatchedUpdatesWithAct();

            // Then the supportal row stays, so the row the focus is moving onto does not disappear under it
            expect(mockSupportalItemProps?.isRowVisible).toBe(true);
        });

        it('keeps the bar peeking when hovering out while the supportal switcher is open', async () => {
            // Given a support agent and a collapsed bar that is peeking
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When the switcher opens and its overlay takes the hover away from the bar
            act(() => {
                mockSupportalItemProps?.showSwitcher?.();
            });
            await waitForBatchedUpdatesWithAct();
            expect(mockSupportalItemProps?.isSwitcherVisible).toBe(true);
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking so it does not narrow under the open switcher
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When the switcher closes and its modal is gone with the pointer and focus outside the bar
            act(() => {
                mockSupportalItemProps?.hideSwitcher?.();
            });
            act(() => {
                mockSupportalItemProps?.onSwitcherHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the peek ends and the bar collapses back to a rail
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('keeps the bar peeking after the supportal switcher closes if the pointer is still hovering the bar', async () => {
            // Given a peeking bar with the supportal switcher open
            await Onyx.merge(ONYXKEYS.ACCOUNT, {canSupportLogin: true});
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockInnerHoverIn?.();
            });
            act(() => {
                mockSupportalItemProps?.showSwitcher?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the switcher closes with the pointer still over the bar
            mockIsElementHovered = true;
            act(() => {
                mockSupportalItemProps?.hideSwitcher?.();
            });
            act(() => {
                mockSupportalItemProps?.onSwitcherHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, so it does not flicker narrow and wide again
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('keeps the bar peeking after the create menu closes if the pointer is still hovering the bar', async () => {
            // Given a collapsed bar currently peeking with the Create menu open
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the menu closes with the pointer still hovering over the bar
            mockIsElementHovered = true;
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.onCreateMenuHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking because the cursor is still hovering over it
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When the pointer leaves the bar
            mockIsElementHovered = false;
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the peek ends and the bar collapses back to a rail
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('keeps the bar peeking after the create menu closes if an item has keyboard focus', async () => {
            // Given a collapsed bar currently peeking with the Create menu open and no hover over the bar
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the menu closes while an item inside the bar retains keyboard focus
            mockIsElementHovered = false;
            mockHasKeyboardFocusInside = true;
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.onCreateMenuHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking so the keyboard user still sees labels
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('keeps the bar peeking while the closing create menu is still on screen', async () => {
            // Given a collapsed bar currently peeking with the Create menu open and the pointer away from the bar
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the menu starts closing, but its modal has not finished hiding yet
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, because the modal's overlay still covers the bar and hides whether the pointer is on it
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('keeps the bar peeking if the create menu reopens before the previous close finished', async () => {
            // Given a collapsed bar currently peeking with the Create menu open
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();

            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the menu closes, reopens, and only then reports the earlier close as finished
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.onCreateMenuHidden?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking under the open menu even though the pointer is not over it
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('peeks the bar when items receive keyboard focus and collapses on blur', async () => {
            // Given a collapsed bar
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);

            // When navigation items gain focus via keyboard navigation
            mockHasKeyboardFocusInside = true;
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // Then the bar peeks open to reveal labels for keyboard users
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);

            // When focus leaves the navigation items
            mockHasKeyboardFocusInside = false;
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'blur', {
                nativeEvent: {},
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar collapses back to a skinny rail
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('keeps the peek open when focus moves between items inside the bar', async () => {
            // Given a collapsed bar peeking because an item has keyboard focus
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            mockHasKeyboardFocusInside = true;
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // When focus moves to another item inside the bar, e.g. tabbing from Home to Inbox
            mockIsFocusMovingInside = true;
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'blur', {
                currentTarget: {},
                nativeEvent: {relatedTarget: {}},
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, so its labels do not flicker on every Tab press
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('keeps the peek open when the pointer leaves while an item has keyboard focus', async () => {
            // Given a collapsed bar peeking because an item has keyboard focus
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            mockHasKeyboardFocusInside = true;
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // When the pointer passes over the bar and leaves it
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, so the keyboard user still sees the label of the focused item
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('collapses when the pointer leaves after an item was focused by a mouse click', async () => {
            // Given a collapsed bar peeking under the pointer, with an item focused by a mouse click
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // When the pointer leaves the bar
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar collapses, because mouse focus must not hold it open
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('stays collapsed when the closing create menu hands focus back to its button without the keyboard', async () => {
            // Given a collapsed bar that peeked under the pointer while the Create menu was open
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.HOME);
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockCreateButtonProps?.showCreateMenu?.();
            });
            await waitForBatchedUpdatesWithAct();

            // When the menu is dismissed with a click outside, which ends the peek once its modal is gone
            act(() => {
                mockCreateButtonProps?.hideCreateMenu?.();
            });
            act(() => {
                mockCreateButtonProps?.onCreateMenuHidden?.();
            });
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);

            // And the modal then restores focus to the Create button, which is not keyboard focus
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'focus');
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays collapsed, because only keyboard focus may start a peek
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });
    });

    describe('menus inside the bar', () => {
        async function renderPeekingBarOnSpend() {
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.SEARCH);
            await waitForBatchedUpdatesWithAct();
            act(() => {
                mockInnerHoverIn?.();
            });
            await waitForBatchedUpdatesWithAct();
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        }

        it('keeps the bar peeking when the pointer leaves it while a menu holds the peek', async () => {
            // Given a peeking bar with a menu holding the peek through PeekSurfaceContext, as a saved search's menu does while it opens partly outside the bar
            await renderPeekingBarOnSpend();
            act(() => {
                mockPeekSurface?.holdPeekUntilMenuCloses();
            });

            // When the pointer leaves the bar, for example by moving onto the menu or just past its edge
            act(() => {
                mockOuterHoverOut?.();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, so the menu is not collapsed out from under the pointer
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('collapses the bar once the menu is gone if the pointer is outside, as after Share closes the menu by itself', async () => {
            // Given a peeking bar with a menu open and the pointer already off the bar
            await renderPeekingBarOnSpend();
            act(() => {
                mockPeekSurface?.holdPeekUntilMenuCloses();
            });
            act(() => {
                mockOuterHoverOut?.();
            });

            // When the menu's modal is gone without the pointer moving
            act(() => {
                mockPeekSurface?.endPeekIfPointerLeft();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar collapses without waiting for the pointer to enter and leave it again
            expect(getBarWidth()).toBe(FLAT_NAVIGATION_BAR_COLLAPSED_WIDTH);
        });

        it('keeps the bar peeking once the menu is gone if the pointer is still over the bar', async () => {
            // Given a peeking bar with a menu open
            await renderPeekingBarOnSpend();
            act(() => {
                mockPeekSurface?.holdPeekUntilMenuCloses();
            });

            // When the menu's modal is gone with the pointer still over the bar
            mockIsElementHovered = true;
            act(() => {
                mockPeekSurface?.endPeekIfPointerLeft();
            });
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, because the pointer is genuinely inside it
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });

        it('keeps the bar peeking when focus moves from the bar into an open menu', async () => {
            // Given a peeking bar whose menu holds the peek before its button gives up focus
            await renderPeekingBarOnSpend();
            act(() => {
                mockPeekSurface?.holdPeekUntilMenuCloses();
            });

            // When focus leaves the bar's items for the menu, which sits outside the bar
            fireEvent(screen.getByTestId('FlatNavPeekBody'), 'blur', {nativeEvent: {relatedTarget: null}});
            await waitForBatchedUpdatesWithAct();

            // Then the bar stays peeking, since the focus went to the menu it opened
            expect(getBarWidth()).toBe(variables.flatNavigationBarWidth);
        });
    });

    describe('Spend sections', () => {
        it.each([NAVIGATION_TABS.HOME, NAVIGATION_TABS.INBOX, NAVIGATION_TABS.INSIGHTS])('tells the sections that Search is not on screen on the %s tab', async (selectedTab) => {
            // Given the bar on a tab other than Spend
            // When the bar renders
            renderBar(selectedTab);
            await waitForBatchedUpdatesWithAct();

            // Then the sections know, so none of them is selected and none reads the data behind its subnav
            expect(mockSpendSectionsProps?.isSearchSelected).toBe(false);
        });

        it('replaces the Spend row with the sections on the Spend tab', async () => {
            // Given the bar on the Spend tab
            // When the bar renders
            renderBar(NAVIGATION_TABS.SEARCH);
            await waitForBatchedUpdatesWithAct();

            // Then the sections own the selection, so the bar has no Spend row and selects none of its own rows
            expect(mockSpendSectionsProps?.isSearchSelected).toBe(true);
            expect(screen.queryByRole(CONST.ROLE.TAB, {name: 'Spend'})).toBeNull();
            expect(screen.queryAllByRole(CONST.ROLE.TAB, {selected: true})).toHaveLength(0);
        });

        it('tells the sections when the bar is a rail, when it peeks and when the peek ends', async () => {
            // Given a collapsed bar on the Spend tab, whose rail has no room for a subnav
            await Onyx.set(ONYXKEYS.NVP_SEARCH_SIDEBAR, {isCollapsed: true});
            renderBar(NAVIGATION_TABS.SEARCH);
            await waitForBatchedUpdatesWithAct();
            expect(mockSpendSectionsProps?.isVisuallyCollapsed).toBe(true);

            // When the pointer moves onto the rows
            act(() => {
                mockInnerHoverIn?.();
            });

            // Then the bar widens over the page and the sections get their room back, so every search is one click away
            expect(mockSpendSectionsProps?.isVisuallyCollapsed).toBe(false);

            // When the pointer leaves the bar
            act(() => {
                mockOuterHoverOut?.();
            });

            // Then the sections close with the rest of the labels
            expect(mockSpendSectionsProps?.isVisuallyCollapsed).toBe(true);
        });
    });

    it('sends an anonymous user to sign in instead of Account', async () => {
        // Given an anonymous session
        await Onyx.set(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
        renderBar(NAVIGATION_TABS.INBOX);
        await waitForBatchedUpdatesWithAct();

        // When the Account row is pressed
        fireEvent.press(getRow('Account, My settings'));
        await waitForBatchedUpdatesWithAct();

        // Then the press goes through interceptAnonymousUser, as the icon bar's avatar does, so Account is never opened
        expect(signOutAndRedirectToSignIn).toHaveBeenCalledTimes(1);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
