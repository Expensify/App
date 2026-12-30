import {renderHook} from '@testing-library/react-native';

import useRestoreWorkspacesTabOnNavigate from '@hooks/useRestoreWorkspacesTabOnNavigate';

import interceptAnonymousUser from '@libs/interceptAnonymousUser';
import Navigation from '@libs/Navigation/Navigation';
import navigationRef from '@libs/Navigation/navigationRef';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {isPendingDeletePolicy, shouldShowPolicy} from '@libs/PolicyUtils';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import type {NavigationState} from '@react-navigation/native';
import type {PartialDeep} from 'type-fest';

import {StackActions, TabActions} from '@react-navigation/native';
import Onyx from 'react-native-onyx';

import createRandomPolicy from '../../utils/collections/policies';
import createMock from '../../utils/createMock';
import waitForBatchedUpdates from '../../utils/waitForBatchedUpdates';

jest.mock('@libs/Navigation/AppNavigator/createSplitNavigator/usePreserveNavigatorState', () => ({
    getPreservedNavigatorState: jest.fn(() => undefined),
}));

const mockResponsiveLayout = jest.fn(() => ({shouldUseNarrowLayout: false}));
jest.mock('@hooks/useResponsiveLayout', () => () => mockResponsiveLayout());

jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({login: 'test@example.com'}));

jest.mock('@libs/interceptAnonymousUser', () => jest.fn((cb: () => void) => cb()));

jest.mock('@libs/Navigation/navigationRef', () => ({
    getRootState: jest.fn(() => ({routes: []})),
    isReady: jest.fn(() => true),
    dispatch: jest.fn(),
}));

jest.mock('@react-navigation/native', () => ({
    findFocusedRoute: jest.fn(() => ({name: 'some-screen'})),
    StackActions: {
        popToTop: jest.fn(() => ({type: 'POP_TO_TOP'})),
    },
    TabActions: {
        jumpTo: jest.fn((name: string) => ({type: 'JUMP_TO', payload: {name}})),
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    navigate: jest.fn(),
    goBack: jest.fn(),
}));

jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: jest.fn(({callback}: {callback: () => void}) => {
            callback();
            return {cancel: () => {}};
        }),
        startTransition: jest.fn(),
        endTransition: jest.fn(),
    },
}));

jest.mock('@libs/PolicyUtils', () => ({
    shouldShowPolicy: jest.fn(() => true),
    isPendingDeletePolicy: jest.fn(() => false),
}));

const fakePolicyID = 'ABCD1234';
const mockPolicy = {...createRandomPolicy(0), id: fakePolicyID};
const fakeDomainAccountID = 4242;
const mockDomain = {accountID: fakeDomainAccountID, validated: true, email: 'admin@example.com'};
const TAB_NAV_STATE_KEY = 'tab-nav-1';
/* eslint-disable @typescript-eslint/unbound-method -- jest.fn() mocks don't rely on `this` binding */
const mockedGetRootState = jest.mocked(navigationRef.getRootState);
const mockedDispatch = jest.mocked(navigationRef.dispatch);
/* eslint-enable @typescript-eslint/unbound-method */

const mockedShouldShowPolicy = jest.mocked(shouldShowPolicy);
const mockedIsPendingDeletePolicy = jest.mocked(isPendingDeletePolicy);

async function setupOnyxForPolicy() {
    await Onyx.set(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicyID}`, mockPolicy);
}

async function setupOnyxForDomain() {
    await Onyx.set(`${ONYXKEYS.COLLECTION.DOMAIN}${fakeDomainAccountID}`, mockDomain);
}

type NavigationRouteInput = PartialDeep<NavigationState['routes'][number]>;

function buildStateWithUserOnDifferentTab(workspaceRoutes: NavigationRouteInput[]): NavigationState {
    return createMock<NavigationState>({
        routes: [
            {
                name: NAVIGATORS.TAB_NAVIGATOR,
                state: {
                    key: TAB_NAV_STATE_KEY,
                    index: 0,
                    routes: [
                        {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                        {
                            name: NAVIGATORS.WORKSPACE_NAVIGATOR,
                            state: {routes: workspaceRoutes},
                        },
                    ],
                },
            },
        ],
    });
}

describe('useRestoreWorkspacesTabOnNavigate', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
        jest.clearAllMocks();
        mockResponsiveLayout.mockReturnValue({shouldUseNarrowLayout: false});
        mockedShouldShowPolicy.mockReturnValue(true);
        mockedIsPendingDeletePolicy.mockReturnValue(false);
        mockedGetRootState.mockReturnValue(createMock<NavigationState>({routes: []}));
    });

    it('restores to the last visited workspace when re-entering the Workspaces tab', async () => {
        // Given the user last viewed a workspace that is still shown
        await setupOnyxForPolicy();
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}}]},
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the existing Workspaces tab is focused again, without a new navigation
        expect(mockedDispatch).toHaveBeenCalledWith({
            ...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR),
            target: TAB_NAV_STATE_KEY,
        });
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('falls back to the workspaces list when no workspace was previously visited', async () => {
        // Given the user never opened anything in the Workspaces tab
        mockedGetRootState.mockReturnValue(
            createMock<NavigationState>({
                routes: [
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {index: 0, routes: [{name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}]},
                    },
                ],
            }),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the workspaces list opens
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACES_LIST.route);
    });

    it('falls back to the workspaces list when the last visited policy was deleted', async () => {
        // Given the last viewed workspace is being deleted
        mockedIsPendingDeletePolicy.mockReturnValue(true);

        await setupOnyxForPolicy();
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}}]},
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the workspaces list opens, because that workspace can't be restored
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACES_LIST.route);
    });

    // Regression: clicking the Workspaces tab from any other tab should restore the user's last
    // workspace sub-page via an in-place TabActions.jumpTo against the topmost TAB_NAVIGATOR,
    // not by pushing a fresh TAB_NAVIGATOR through Navigation.navigate.
    it('jumps to the existing WORKSPACE_NAVIGATOR tab when restoring on a wide layout', async () => {
        // Given the user left a workspace sub-page on a wide layout
        await setupOnyxForPolicy();
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    state: {
                        index: 1,
                        routes: [
                            {name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}},
                            {name: SCREENS.WORKSPACE.WORKFLOWS, params: {policyID: fakePolicyID}},
                        ],
                    },
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the existing tab is focused in place, which keeps its sub-page, without a new navigation
        expect(mockedDispatch).toHaveBeenCalledWith({
            ...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR),
            target: TAB_NAV_STATE_KEY,
        });
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    // Inverted contract for the topmost-only behavior: the consumer restores via TabActions.jumpTo
    // against the topmost TAB_NAVIGATOR's state key, so workspace state held by older TAB_NAVIGATOR
    // instances kept alive by ensureTabNavigatorRoutes is intentionally ignored — guards against a
    // regression to flat-walking all tabs. With an empty topmost workspace slot the hook still jumps
    // to the topmost tab (rather than pushing a new TAB_NAVIGATOR via Navigation.navigate); cold-start
    // hydration is then handled by WorkspaceRouter.getInitialState from sessionStorage.
    it('jumps to the topmost TabNavigator even when its workspace slot is empty', async () => {
        // Given only an older TabNavigator holds workspace state, and the topmost one has an empty Workspaces slot
        await setupOnyxForPolicy();
        mockedGetRootState.mockReturnValue(
            createMock<NavigationState>({
                routes: [
                    // Older TabNavigator with workspace state. Should be ignored.
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            index: 1,
                            routes: [
                                {name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR},
                                {
                                    name: NAVIGATORS.WORKSPACE_NAVIGATOR,
                                    state: {
                                        routes: [
                                            {
                                                name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                                                state: {
                                                    index: 1,
                                                    routes: [
                                                        {name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}},
                                                        {name: SCREENS.WORKSPACE.WORKFLOWS, params: {policyID: fakePolicyID}},
                                                    ],
                                                },
                                            },
                                        ],
                                    },
                                },
                            ],
                        },
                    },
                    // Topmost TabNavigator with empty WORKSPACE_NAVIGATOR.
                    {
                        name: NAVIGATORS.TAB_NAVIGATOR,
                        state: {
                            key: TAB_NAV_STATE_KEY,
                            index: 0,
                            routes: [{name: NAVIGATORS.REPORTS_SPLIT_NAVIGATOR}, {name: NAVIGATORS.WORKSPACE_NAVIGATOR}],
                        },
                    },
                ],
            }),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the topmost tab is focused and the older state is ignored
        expect(mockedDispatch).toHaveBeenCalledWith({
            ...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR),
            target: TAB_NAV_STATE_KEY,
        });
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    // On narrow layouts (mobile), the consumer pops the workspace split to its initial page
    // *before* jumping to the tab to prevent a sub-page from flashing in. We assert both dispatches
    // fire in order. TransitionTracker is mocked to invoke its callback synchronously.
    it('pops the workspace split to its initial page, then jumps to the tab, on narrow layouts', async () => {
        // Given the user left a workspace sub-page on a narrow layout
        mockResponsiveLayout.mockReturnValue({shouldUseNarrowLayout: true});
        await setupOnyxForPolicy();
        const WORKSPACE_SPLIT_STATE_KEY = 'workspace-split-1';
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    state: {
                        key: WORKSPACE_SPLIT_STATE_KEY,
                        index: 1,
                        routes: [
                            {name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}},
                            {name: SCREENS.WORKSPACE.WORKFLOWS, params: {policyID: fakePolicyID}},
                        ],
                    },
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the split pops to its initial page before the tab jump, and the jump waits for that transition, so no sub-page flashes
        expect(mockedDispatch).toHaveBeenNthCalledWith(1, {...StackActions.popToTop(), target: WORKSPACE_SPLIT_STATE_KEY});
        expect(mockedDispatch).toHaveBeenNthCalledWith(2, {...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR), target: TAB_NAV_STATE_KEY});
        expect(TransitionTracker.runAfterTransitions).toHaveBeenCalledWith(expect.objectContaining({waitForUpcomingTransition: true}));
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    // Domain restore: when the last workspace-tab route is a DOMAIN_SPLIT_NAVIGATOR with an
    // accessible accountID, jump to the existing WORKSPACE_NAVIGATOR tab so the preserved
    // DOMAIN_SPLIT_NAVIGATOR state is shown without pushing a new TAB_NAVIGATOR.
    it('jumps to the existing WORKSPACE_NAVIGATOR tab when restoring a domain', async () => {
        // Given the last viewed domain still exists in Onyx
        await setupOnyxForDomain();
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.DOMAIN.INITIAL, params: {domainAccountID: fakeDomainAccountID}}]},
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the existing tab is focused in place, which keeps the domain page, without a new navigation
        expect(mockedDispatch).toHaveBeenCalledWith({
            ...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR),
            target: TAB_NAV_STATE_KEY,
        });
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    // If the last route was a domain but it's no longer present in the Onyx domain collection
    // (e.g. user lost access), the lookup yields undefined and we fall back to the workspaces list.
    it('falls back to the workspaces list when the last visited domain is missing from Onyx', async () => {
        // Given Onyx holds no domain for the last visited domainAccountID
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.DOMAIN.INITIAL, params: {domainAccountID: fakeDomainAccountID}}]},
                },
            ]),
        );

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then the list opens, because the domain is no longer accessible
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.WORKSPACES_LIST.route);
    });

    it('passes the session from Onyx to the Workspaces navigation', async () => {
        // Given an anonymous session in Onyx, which decides whether the user is redirected to sign in
        await Onyx.set(ONYXKEYS.SESSION, {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS, email: 'anonymous@example.com'});
        mockedGetRootState.mockReturnValue(buildStateWithUserOnDifferentTab([]));

        // When the user navigates to the Workspaces tab
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());
        await result.current();

        // Then only the token type of the session is forwarded to interceptAnonymousUser
        expect(interceptAnonymousUser).toHaveBeenCalledWith(expect.any(Function), {authTokenType: CONST.AUTH_TOKEN_TYPES.ANONYMOUS});
    });

    it('does not re-render when a workspace is updated', async () => {
        // Given the hook is mounted, as it is in the always visible tab bar
        await setupOnyxForPolicy();
        let renderCount = 0;
        renderHook(() => {
            renderCount++;
            return useRestoreWorkspacesTabOnNavigate();
        });
        await waitForBatchedUpdates();
        const renderCountAfterMount = renderCount;

        // When a workspace is updated
        await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${fakePolicyID}`, {name: 'Renamed workspace'});
        await waitForBatchedUpdates();

        // Then the hook does not re-render, because it reads the policy only when the tab is pressed
        expect(renderCount).toBe(renderCountAfterMount);
    });

    it('uses a workspace added after the hook mounted when the tab is pressed', async () => {
        // Given the hook mounted before the last visited workspace was in Onyx
        mockedGetRootState.mockReturnValue(
            buildStateWithUserOnDifferentTab([
                {
                    name: NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR,
                    state: {routes: [{name: SCREENS.WORKSPACE.INITIAL, params: {policyID: fakePolicyID}}]},
                },
            ]),
        );
        const {result} = renderHook(() => useRestoreWorkspacesTabOnNavigate());

        // When the workspace arrives in Onyx and the user then presses the Workspaces tab
        await setupOnyxForPolicy();
        await result.current();

        // Then the workspace is restored, because the press reads the current policy rather than the one from the last render
        expect(mockedShouldShowPolicy).toHaveBeenCalledWith(expect.objectContaining({id: fakePolicyID}), false, 'test@example.com');
        expect(mockedDispatch).toHaveBeenCalledWith({
            ...TabActions.jumpTo(NAVIGATORS.WORKSPACE_NAVIGATOR),
            target: TAB_NAV_STATE_KEY,
        });
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });
});
