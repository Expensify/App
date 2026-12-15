import {act, renderHook, waitFor} from '@testing-library/react-native';

import useOnboardingFlowRouter from '@hooks/useOnboardingFlow';

import registerMiddlewares from '@libs/Middleware/register';
import {createGuardContext} from '@libs/Navigation/guards';
import OnboardingGuard from '@libs/Navigation/guards/OnboardingGuard';
import {clearPendingNativeShare, setPendingNativeShare} from '@libs/Navigation/helpers/pendingNativeShare';
import Navigation from '@libs/Navigation/Navigation';
import {resetQueue, unpause} from '@libs/Network/SequentialQueue';
import {setHasRadio, setInternetUnreachable} from '@libs/NetworkState';

import {getMissingOnyxUpdates, openApp, openAppOnceOnline, reconnectApp, reconnectAppWithSideEffects} from '@userActions/App';
import OnyxUpdateManager, {resetDeferralLogicVariables} from '@userActions/OnyxUpdateManager';
import {clear as clearPersistedRequests, getAllIncludingOngoing} from '@userActions/PersistedRequests';
import {resetAllChecks} from '@userActions/Welcome';
import {canDecideOnboarding, requireOpenApp, trustCachedAppData} from '@userActions/Welcome/AppDataSync';
import type * as OnboardingFlowActions from '@userActions/Welcome/OnboardingFlow';
import {startOnboardingFlow} from '@userActions/Welcome/OnboardingFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {AnyOnyxUpdate} from '@src/types/onyx/Request';

import type {NavigationAction, NavigationState} from '@react-navigation/native';

import {useEffect} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import getOnyxValue from '../utils/getOnyxValue';
import OnyxUpdateMockUtils from '../utils/OnyxUpdateMockUtils';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// Only the network and the navigation side effect are replaced. The guard, the router, the request queue, the update manager and the readiness flag are real.
jest.mock('@src/components/ConfirmedRoute.tsx');
jest.mock('@libs/Navigation/TransitionTracker', () => ({
    __esModule: true,
    default: {
        runAfterTransitions: ({callback}: {callback: () => void}) => {
            callback();
            return {cancel: () => {}};
        },
        startTransition: () => {},
        endTransition: () => {},
    },
}));
let mockIsHybridApp = false;
let mockCurrentUrl = '';
jest.mock('@src/CONFIG', () => {
    const actualConfig = jest.requireActual<{default: Record<string, unknown>}>('@src/CONFIG').default;
    return {
        __esModule: true,
        default: {
            ...actualConfig,
            get IS_HYBRID_APP() {
                return mockIsHybridApp;
            },
        },
    };
});
jest.mock('@libs/Navigation/currentUrl', () => ({__esModule: true, default: () => mockCurrentUrl}));
jest.mock('@hooks/useRootNavigationState', () => ({__esModule: true, default: () => false}));
jest.mock('@components/InitialURLContextProvider', () => ({
    useInitialURLState: () => ({initialURL: null, isAuthenticatedAtStartup: false}),
    useInitialURLActions: () => ({setIsAuthenticatedAtStartup: () => {}}),
}));
jest.mock('@userActions/Welcome/OnboardingFlow', () => ({
    ...jest.requireActual<typeof OnboardingFlowActions>('@userActions/Welcome/OnboardingFlow'),
    startOnboardingFlow: jest.fn(),
}));
type PendingRequest = {command: string; respond: (body: Record<string, unknown>) => void; fail: () => void};

const CLIENT_UPDATE_ID = 100;
const HELD_COMMANDS = new Set(['OpenApp', 'ReconnectApp', 'GetMissingOnyxMessages']);

const homeState: NavigationState = {key: 'root', index: 0, routeNames: [SCREENS.HOME], routes: [{key: 'home', name: SCREENS.HOME}], stale: false, type: 'root'};
// The automatic action that fires right after startup and made the guard redirect in #106926
const startupAction: NavigationAction = {type: CONST.NAVIGATION.ACTION_TYPE.TOGGLE_SIDE_PANEL_WITH_HISTORY, payload: {isVisible: false}};

const invitedData: AnyOnyxUpdate[] = [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.HAS_NON_PERSONAL_POLICY, value: true}];
const regularUserData: AnyOnyxUpdate[] = [{onyxMethod: Onyx.METHOD.SET, key: ONYXKEYS.HAS_NON_PERSONAL_POLICY, value: false}];

let pendingRequests: PendingRequest[] = [];
let sentCommands: string[] = [];

const settle = () =>
    act(async () => {
        await waitForBatchedUpdates();
        await waitForBatchedUpdates();
    });

const isPending = (command: string) => pendingRequests.some((request) => request.command === command);

/** Fails every attempt until the queue stops retrying. OpenApp is dropped after its third attempt. */
async function failOpenAppUntilGivenUp() {
    for (let attempt = 0; attempt < 3; attempt++) {
        await waitFor(() => expect(isPending('OpenApp')).toBe(true), {timeout: 5000});
        const index = pendingRequests.findIndex((request) => request.command === 'OpenApp');
        pendingRequests.splice(index, 1).at(0)?.fail();
        await settle();
    }
    expect(isPending('OpenApp')).toBe(false);
}

async function respondTo(command: string, body: Record<string, unknown> = {}) {
    const index = pendingRequests.findIndex((request) => request.command === command);
    if (index === -1) {
        throw new Error(`${command} is not pending. Sent: ${sentCommands.join(', ')}`);
    }
    const [request] = pendingRequests.splice(index, 1);
    request.respond({jsonCode: 200, ...body});
    await settle();
}

const doesGuardOpenOnboarding = () => OnboardingGuard.evaluate(homeState, startupAction, createGuardContext()).type === 'REDIRECT';
const didRouterOpenOnboarding = () => jest.mocked(startOnboardingFlow).mock.calls.length > 0;
const isOnboardingOpened = () => ({guard: doesGuardOpenOnboarding(), router: didRouterOpenOnboarding()});

const CLOSED = {guard: false, router: false};
const OPENED = {guard: true, router: true};

describe('onboarding and the first sync of a reopened app', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        registerMiddlewares();
        OnyxUpdateManager();
        jest.spyOn(Navigation, 'isNavigationReady').mockResolvedValue(undefined);
        jest.spyOn(Navigation, 'getActiveRoute').mockReturnValue('');
    });

    beforeEach(async () => {
        pendingRequests = [];
        sentCommands = [];
        mockIsHybridApp = false;
        mockCurrentUrl = '';
        jest.mocked(startOnboardingFlow).mockClear();
        global.fetch = jest.fn((input: RequestInfo | URL) => {
            const command = (typeof input === 'string' ? input : '').match(/api\/(\w+)/)?.[1] ?? '';
            sentCommands.push(command);
            const toResponse = (body: Record<string, unknown>) => createMock<Response>({ok: true, status: 200, headers: new Headers(), json: () => Promise.resolve(body)});
            if (!HELD_COMMANDS.has(command)) {
                return Promise.resolve(toResponse({jsonCode: 200}));
            }
            return new Promise<Response>((resolve, reject) => {
                pendingRequests.push({command, respond: (body) => resolve(toResponse(body)), fail: () => reject(new TypeError(CONST.ERROR.FAILED_TO_FETCH))});
            });
        });

        await Onyx.clear();
        await waitForBatchedUpdates();
        resetDeferralLogicVariables();
        // The state a reopened app hydrates from disk: not onboarded, loaded last session, and not yet aware of the invite
        await Onyx.multiSet({
            [ONYXKEYS.SESSION]: {accountID: 1, email: 'member@example.com', authToken: 'token'},
            [ONYXKEYS.CREDENTIALS]: {autoGeneratedLogin: 'login', autoGeneratedPassword: 'password'},
            [ONYXKEYS.NVP_ONBOARDING]: {hasCompletedGuidedSetupFlow: false},
            [ONYXKEYS.NVP_TRY_NEW_DOT]: {classicRedirect: {dismissed: false}},
            [ONYXKEYS.HAS_LOADED_APP]: true,
            [ONYXKEYS.IS_LOADING_APP]: false,
            [ONYXKEYS.IS_LOADING_REPORT_DATA]: false,
            [ONYXKEYS.ONYX_UPDATES_LAST_UPDATE_ID_APPLIED_TO_CLIENT]: CLIENT_UPDATE_ID,
        });
        await waitForBatchedUpdates();
        resetAllChecks();
        await settle();
    });

    /** AuthScreens mounts the router in the same commit in which AuthScreensInitHandler sends the first request */
    async function mountAuthScreens(sendFirstRequest: () => void) {
        renderHook(() => {
            useOnboardingFlowRouter();
            useEffect(() => {
                sendFirstRequest();
            }, []);
        });
        await settle();
    }

    afterEach(async () => {
        resetQueue();
        unpause();
        await clearPersistedRequests();
        await settle();
    });

    async function startOpenApp() {
        await mountAuthScreens(() => {
            requireOpenApp();
            openApp();
        });
        expect(isPending('OpenApp')).toBe(true);
    }

    describe('controls', () => {
        it('opens onboarding in both the guard and the router when OpenApp says the user was not invited', async () => {
            // Given a pending OpenApp, so that a harness that can never open onboarding is ruled out
            await startOpenApp();
            expect(isOnboardingOpened()).toEqual(CLOSED);

            // When OpenApp returns without an invite
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then both paths open onboarding, because a genuine new user still needs it
            expect(isOnboardingOpened()).toEqual(OPENED);
        });

        it('keeps onboarding closed when OpenApp says the user was invited', async () => {
            // Given a pending OpenApp for a member who was invited while the app was closed
            await startOpenApp();

            // When OpenApp returns the invite
            await respondTo('OpenApp', {onyxData: invitedData});

            // Then onboarding stays closed, which is the fix for #106926
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });
    });

    describe('GetMissingOnyxMessages', () => {
        it('does not open onboarding when the missing updates land first', async () => {
            // Given a pending OpenApp
            await startOpenApp();

            // When a missing-updates request starts and finishes before it
            getMissingOnyxUpdates(CLIENT_UPDATE_ID, 120);
            await settle();
            await respondTo('GetMissingOnyxMessages', {lastUpdateID: 120, previousUpdateID: CLIENT_UPDATE_ID});

            // Then onboarding waits for OpenApp, and stays closed once the invite arrives
            expect(isPending('OpenApp')).toBe(true);
            expect(isOnboardingOpened()).toEqual(CLOSED);
            await respondTo('OpenApp', {onyxData: invitedData});
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('does not open onboarding when a gap replayed at startup is filled first', async () => {
            // Given ONYX_UPDATES_FROM_SERVER replayed from the last session, which makes the update manager fetch before AuthScreens mounts
            await Onyx.set(ONYXKEYS.ONYX_UPDATES_FROM_SERVER, OnyxUpdateMockUtils.createUpdate(130, [], 120));
            await settle();
            expect(isPending('GetMissingOnyxMessages')).toBe(true);

            // When that fetch finishes before OpenApp is sent
            await respondTo('GetMissingOnyxMessages', {lastUpdateID: 120, previousUpdateID: CLIENT_UPDATE_ID});

            // Then the app sends OpenApp as it mounts, and onboarding waits for it, because nothing has told this session about the invite
            // Sampled right after the send and on the following microtasks, where a startup navigation action would be evaluated
            const guardSamples: boolean[] = [];
            await mountAuthScreens(() => {
                openApp();
                guardSamples.push(doesGuardOpenOnboarding());
                let chain = Promise.resolve();
                for (let i = 0; i < 20; i++) {
                    chain = chain.then(() => {
                        guardSamples.push(doesGuardOpenOnboarding());
                    });
                }
            });
            expect(isPending('OpenApp')).toBe(true);
            expect(isOnboardingOpened()).toEqual(CLOSED);
            expect(guardSamples).not.toContain(true);
        });
    });

    describe('ReconnectApp before AuthScreens mounts', () => {
        // On a slow device the network check finishes first and sends ReconnectApp before AuthScreens decides which request it needs
        async function reconnectBeforeMount() {
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();
            await respondTo('ReconnectApp');
        }

        it('does not open onboarding for an invited member', async () => {
            // Given a ReconnectApp that finished before AuthScreens mounted
            await reconnectBeforeMount();

            // When AuthScreens mounts and sends the OpenApp it depends on
            const guardSamples: boolean[] = [doesGuardOpenOnboarding()];
            await mountAuthScreens(() => {
                guardSamples.push(doesGuardOpenOnboarding());
                requireOpenApp();
                openApp();
                guardSamples.push(doesGuardOpenOnboarding());
            });

            // Then onboarding stays closed the whole time, because ReconnectApp does not return the invite
            expect(isPending('OpenApp')).toBe(true);
            expect(guardSamples).not.toContain(true);
            expect(isOnboardingOpened()).toEqual(CLOSED);
            await respondTo('OpenApp', {onyxData: invitedData});
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('opens onboarding for a regular new user once OpenApp answers', async () => {
            // Given the same early ReconnectApp
            await reconnectBeforeMount();

            // When OpenApp answers without an invite
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then the new user still gets onboarding
            expect(isOnboardingOpened()).toEqual(OPENED);
        });
    });

    describe('failed OpenApp', () => {
        it.each([400, 500])('does not open onboarding when the server rejects OpenApp with jsonCode %s', async (jsonCode) => {
            // Given a pending OpenApp
            await startOpenApp();

            // When the server rejects it, so no invite data arrives
            await respondTo('OpenApp', {jsonCode, message: 'Rejected'});

            // Then onboarding stays closed, because the cached status is still unverified
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('does not open onboarding when OpenApp gives up and a later ReconnectApp succeeds', async () => {
            // Given a ReconnectApp sent outside the queue, like the pause watchdog does, after OpenApp ran out of retries
            await startOpenApp();
            await failOpenAppUntilGivenUp();
            reconnectAppWithSideEffects(CLIENT_UPDATE_ID);
            await settle();

            // When it succeeds without hasNonPersonalPolicy, which only OpenApp returns, and the loading flag clears
            await respondTo('ReconnectApp');
            await Onyx.merge(ONYXKEYS.IS_LOADING_APP, false);
            await settle();

            // Then onboarding stays closed, because the invite is still unknown
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('opens onboarding for a regular new user once a retry succeeds', async () => {
            // Given an OpenApp whose first attempt fails
            await startOpenApp();
            pendingRequests.splice(0, 1).at(0)?.fail();
            await settle();
            await waitFor(() => expect(isPending('OpenApp')).toBe(true), {timeout: 5000});

            // When the retry succeeds without an invite
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then onboarding opens, so a bad connection does not cost a new user their onboarding
            expect(isOnboardingOpened()).toEqual(OPENED);
        });
    });

    describe('success ID order', () => {
        it.each([
            ['set', Onyx.METHOD.SET],
            ['merge', Onyx.METHOD.MERGE],
        ])('writes the success ID after the workspace data the server sent as a %s', async (name, onyxMethod) => {
            // Given a ReconnectApp in flight when OpenApp is queued, so both responses land in one Onyx update and IS_LOADING_APP clears early
            reconnectApp(CLIENT_UPDATE_ID);
            await waitFor(() => expect(isPending('ReconnectApp')).toBe(true));
            await mountAuthScreens(() => {
                requireOpenApp();
                openApp();
            });
            const writes: string[] = [];
            const connections = [ONYXKEYS.HAS_NON_PERSONAL_POLICY, ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID].map((key) => Onyx.connectWithoutView({key, callback: () => writes.push(key)}));
            await settle();
            writes.length = 0;

            // When both requests succeed
            await respondTo('ReconnectApp');
            await waitFor(() => expect(isPending('OpenApp')).toBe(true));
            await respondTo('OpenApp', {onyxData: [{onyxMethod, key: ONYXKEYS.HAS_NON_PERSONAL_POLICY, value: true}]});

            // Then the ID comes last, because another tab decides onboarding as soon as it sees the ID
            expect(writes).toEqual([ONYXKEYS.HAS_NON_PERSONAL_POLICY, ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID]);
            for (const connection of connections) {
                connection.unsubscribe();
            }
        });
    });

    describe('retry prompt', () => {
        let isRetryPromptOpen: boolean | undefined;
        let connection: ReturnType<typeof Onyx.connectWithoutView>;

        beforeEach(async () => {
            connection = Onyx.connectWithoutView({
                key: ONYXKEYS.IS_OPEN_APP_FAILURE_MODAL_OPEN,
                callback: (value) => {
                    isRetryPromptOpen = value;
                },
            });
            await settle();
        });

        afterEach(() => connection.unsubscribe());

        it('offers a retry when the server rejects the OpenApp that onboarding needs, and the retry opens onboarding', async () => {
            // Given an already loaded app waiting for OpenApp
            await startOpenApp();

            // When the server rejects it while the user stays online
            await respondTo('OpenApp', {jsonCode: 500, message: 'Rejected'});

            // Then the user can retry, because no reconnect may come to send OpenApp again
            expect(isRetryPromptOpen).toBe(true);
            openApp();
            await settle();
            await respondTo('OpenApp', {onyxData: regularUserData});
            expect(isOnboardingOpened()).toEqual(OPENED);
        });

        it('offers a retry when the tab that sends the request is not the one waiting for it', async () => {
            // Given an OpenApp queued by a waiting tab
            requireOpenApp();
            openApp();
            await settle();
            expect(isPending('OpenApp')).toBe(true);

            // When the leader tab, which has nothing to wait for, gets the rejection
            trustCachedAppData();
            await respondTo('OpenApp', {jsonCode: 500, message: 'Rejected'});

            // Then the retry is still offered, because the request itself records that onboarding needs it
            expect(isRetryPromptOpen).toBe(true);
        });

        it('stays quiet when nothing depends on the rejected OpenApp', async () => {
            // Given a loaded app that sends OpenApp without onboarding needing it, as on an account switch
            await mountAuthScreens(() => {
                trustCachedAppData();
                openApp();
            });

            // When the server rejects it
            await respondTo('OpenApp', {jsonCode: 500, message: 'Rejected'});

            // Then no retry is offered, because the user can keep working with the loaded data
            expect(isRetryPromptOpen).toBeFalsy();
        });

        it('does not send the local mark to the server', async () => {
            // Given the OpenApp that onboarding needs
            await startOpenApp();

            // When its request body is inspected
            const call = jest.mocked(global.fetch).mock.calls.find(([input]) => typeof input === 'string' && input.includes('OpenApp'));
            const body = call?.[1]?.body;

            // Then it carries only API parameters, because the mark is meant for the client queue
            if (!(body instanceof FormData)) {
                throw new Error('OpenApp was not sent as form data');
            }
            expect(body.get('shouldOfferRetryOnFailure')).toBeNull();
        });
    });

    describe('offline reopen', () => {
        afterEach(() => {
            setInternetUnreachable(false);
            setHasRadio(true);
        });

        async function reopenOffline() {
            setHasRadio(false);
            await mountAuthScreens(() => {
                requireOpenApp();
                openAppOnceOnline();
            });
        }

        it('does not queue OpenApp or show the app as loading while offline', async () => {
            // Given a loaded app that is reopened offline
            await reopenOffline();

            // When the queue and the loading flag are read, which Profile, Wallet and other pages show spinners for
            const isOpenAppQueued = getAllIncludingOngoing().some((request) => request.command === 'OpenApp');

            // Then neither reports a load, because the cached data stays usable until the user is back online
            expect(isOpenAppQueued).toBe(false);
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_APP)).toBe(false);
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it.each([
            ['keeps onboarding closed for an invited member', invitedData, CLOSED],
            ['opens onboarding for a regular new user', regularUserData, OPENED],
        ])('%s once the app is back online', async (name, onyxData, expected) => {
            // Given a loaded app that was reopened offline
            await reopenOffline();

            // When the network comes back without a reachability event, so reconnectApp is not called
            setHasRadio(true);
            await settle();

            // Then exactly one OpenApp is sent and decides onboarding
            expect(sentCommands.filter((command) => command === 'OpenApp')).toHaveLength(1);
            await respondTo('OpenApp', {onyxData});
            expect(isOnboardingOpened()).toEqual(expected);
        });

        it('keeps waiting when the network state changes but the app is still offline', async () => {
            // Given a loaded app that was reopened offline
            await reopenOffline();

            // When the server is also found to be unreachable
            setInternetUnreachable(true);
            await settle();

            // Then OpenApp is still not queued, and it is sent once both problems are gone
            expect(getAllIncludingOngoing().some((request) => request.command === 'OpenApp')).toBe(false);
            setInternetUnreachable(false);
            setHasRadio(true);
            await settle();
            expect(sentCommands.filter((command) => command === 'OpenApp')).toHaveLength(1);
        });

        it('sends nothing for the previous account after a sign-out', async () => {
            // Given a loaded app that was reopened offline
            await reopenOffline();

            // When the user signs out before the network comes back
            resetAllChecks();
            setHasRadio(true);
            await settle();

            // Then no OpenApp is sent, because nothing is waiting for it anymore
            expect(sentCommands).not.toContain('OpenApp');
        });

        it('keeps a second offline reopen from sending OpenApp twice', async () => {
            // Given signed-in screens that mounted twice while offline
            await reopenOffline();
            await reopenOffline();

            // When the network comes back
            setHasRadio(true);
            await settle();

            // Then one OpenApp is sent
            expect(sentCommands.filter((command) => command === 'OpenApp')).toHaveLength(1);
        });
    });

    describe('loading flag', () => {
        it('does not show a loaded app as loading while onboarding waits for OpenApp', async () => {
            // Given a loaded app that is reopened online
            await mountAuthScreens(() => {
                requireOpenApp();
                openAppOnceOnline();
            });

            // When the loading flag is read while OpenApp is in flight
            const isLoadingApp = await getOnyxValue(ONYXKEYS.IS_LOADING_APP);

            // Then it is off, as with the ReconnectApp this OpenApp replaces, so cached pages stay usable
            expect(isLoadingApp).toBe(false);
        });

        it('still shows the app as loading when its first load never finished', async () => {
            // Given an app that has no loaded data yet
            await Onyx.set(ONYXKEYS.HAS_LOADED_APP, false);
            await settle();

            // When OpenApp is sent
            await mountAuthScreens(() => {
                requireOpenApp();
                openAppOnceOnline();
            });

            // Then the loading state is shown, because there is no data to show instead
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_APP)).toBe(true);
        });

        it('still shows the app as loading for an OpenApp that reloads everything', async () => {
            // Given a loaded app where onboarding is still waiting for its OpenApp
            requireOpenApp();

            // When something else sends OpenApp, like Clear cache and restart
            openApp();
            await settle();

            // Then the loading state is shown, because the cached data may be gone
            expect(await getOnyxValue(ONYXKEYS.IS_LOADING_APP)).toBe(true);
        });
    });

    describe('native share that arrives while onboarding is undecided', () => {
        const didOpenShareFlow = () => jest.mocked(Navigation.navigate).mock.calls.some(([route]) => route === ROUTES.SHARE_ROOT);

        beforeEach(() => {
            clearPendingNativeShare();
            jest.spyOn(Navigation, 'navigate').mockImplementation(() => {});
        });

        afterEach(() => {
            jest.mocked(Navigation.navigate).mockRestore();
        });

        it('opens the shared file for an invited member once a retried OpenApp succeeds', async () => {
            // Given a file shared from another app, and an OpenApp that the server rejects
            setPendingNativeShare();
            await startOpenApp();
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});
            expect(didOpenShareFlow()).toBe(false);

            // When the reconnect sends OpenApp again and it returns the invite
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();
            await respondTo('OpenApp', {onyxData: invitedData});

            // Then the share flow opens, because the share waited for the decision instead of being held for an onboarding that never comes
            expect(isOnboardingOpened()).toEqual(CLOSED);
            expect(didOpenShareFlow()).toBe(true);
        });

        it('holds the shared file for the onboarding exit for a regular new user', async () => {
            // Given a file shared from another app, and an OpenApp that the server rejects
            setPendingNativeShare();
            await startOpenApp();
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});

            // When the retried OpenApp says the user was not invited
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then onboarding opens first, and the share is left for the onboarding exit
            expect(isOnboardingOpened()).toEqual(OPENED);
            expect(didOpenShareFlow()).toBe(false);
        });
    });

    describe('reconnect after a required OpenApp', () => {
        const commandsSince = (count: number) => sentCommands.slice(count).filter((command) => HELD_COMMANDS.has(command));

        it.each([
            ['gave up', failOpenAppUntilGivenUp],
            ['was rejected', () => respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'})],
        ])('sends OpenApp again when it %s, and keeps onboarding closed for an invited member', async (name, failOpenApp) => {
            // Given a required OpenApp that failed
            await startOpenApp();
            await failOpenApp();
            const sentBefore = sentCommands.length;

            // When the connection recovers and the app reconnects
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();

            // Then OpenApp is sent instead of ReconnectApp, because only OpenApp returns the invite
            expect(commandsSince(sentBefore)).toEqual(['OpenApp']);
            await respondTo('OpenApp', {onyxData: invitedData});
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('opens onboarding for a regular new user after the second OpenApp', async () => {
            // Given a required OpenApp that was rejected
            await startOpenApp();
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});

            // When the reconnect sends it again and it succeeds
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then the new user is not left without onboarding
            expect(isOnboardingOpened()).toEqual(OPENED);
        });

        it('goes back to ReconnectApp once OpenApp has succeeded', async () => {
            // Given a required OpenApp that succeeded
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: invitedData});
            const sentBefore = sentCommands.length;

            // When the app reconnects later in the session
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();

            // Then it sends the cheaper ReconnectApp as before
            expect(commandsSince(sentBefore)).toEqual(['ReconnectApp']);
        });

        it('does not send a second OpenApp while the first is in flight', async () => {
            // Given a required OpenApp in flight
            await startOpenApp();
            const sentBefore = sentCommands.length;

            // When the app reconnects
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();

            // Then nothing is sent, because the OpenApp in flight already covers the reconnect
            expect(sentCommands.slice(sentBefore)).toEqual([]);
        });

        it('keeps sending ReconnectApp when OpenApp was not required', async () => {
            // Given an account whose OpenApp was sent for another reason and rejected
            await mountAuthScreens(() => {
                openApp();
            });
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});
            const sentBefore = sentCommands.length;

            // When the app reconnects
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();

            // Then reconnecting is unchanged for everyone else
            expect(commandsSince(sentBefore)).toEqual(['ReconnectApp']);
        });

        it('does not carry the requirement over to the next account', async () => {
            // Given a required OpenApp that was rejected
            await startOpenApp();
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});

            // When the user signs out, which resets the checks, and the next account reconnects
            resetAllChecks();
            const sentBefore = sentCommands.length;
            reconnectApp(CLIENT_UPDATE_ID);
            await settle();

            // Then the next account gets a normal ReconnectApp
            expect(commandsSince(sentBefore)).toEqual(['ReconnectApp']);
        });
    });

    describe('readiness', () => {
        it('decides right away for an account that AuthScreens reopens with ReconnectApp', async () => {
            // Given an account that onboarding skips anyway, which AuthScreens reopens with ReconnectApp
            await mountAuthScreens(() => {
                trustCachedAppData();
                reconnectApp(CLIENT_UPDATE_ID);
            });

            // When that ReconnectApp fails
            await respondTo('ReconnectApp', {jsonCode: 500, message: 'Rejected'});

            // Then onboarding can still be decided, because nothing it reads was waiting on that request
            expect(canDecideOnboarding()).toBe(true);
        });

        it('turns on in a tab that did not send the request itself', async () => {
            // Given a second tab, where only the leader tab talks to the server
            await mountAuthScreens(() => requireOpenApp());

            // When the leader writes the result of a successful OpenApp, which Onyx syncs to this tab along with the RAM-only flag
            await Onyx.multiSet({
                [ONYXKEYS.HAS_NON_PERSONAL_POLICY]: false,
                [ONYXKEYS.LAST_OPEN_APP_SUCCESS_ID]: 'from-leader',
                [ONYXKEYS.RAM_ONLY_HAS_FRESH_APP_DATA]: true,
            });
            await settle();

            // Then this tab opens onboarding too, instead of waiting forever for a request it never sends
            expect(isOnboardingOpened()).toEqual(OPENED);
        });

        it('turns off on sign-out', async () => {
            // Given a finished first sync
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: regularUserData});
            expect(canDecideOnboarding()).toBe(true);

            // When the checks are reset, as on sign-out
            resetAllChecks();

            // Then the next account has to wait for its own first sync
            expect(canDecideOnboarding()).toBe(false);
        });
    });

    describe('HybridApp', () => {
        /** The NewDot part of HybridApp, after the user has switched from OldDot at least once unless the test says otherwise */
        async function setUpHybridApp({hasSwitchedBefore = true, isSingleEntry = false} = {}) {
            mockIsHybridApp = true;
            await Onyx.merge(ONYXKEYS.NVP_TRY_NEW_DOT, {classicRedirect: {completedHybridAppOnboarding: hasSwitchedBefore}});
            await Onyx.merge(ONYXKEYS.HYBRID_APP, {isSingleNewDotEntry: isSingleEntry});
            await settle();
        }

        const didCompleteHybridAppOnboarding = async () => {
            const tryNewDot = await Onyx.get(ONYXKEYS.NVP_TRY_NEW_DOT);
            return sentCommands.includes('CompleteHybridAppOnboarding') && tryNewDot?.classicRedirect?.completedHybridAppOnboarding === true;
        };

        it.each([
            ['on the first switch from OldDot', false],
            ['after an earlier switch', true],
        ])('keeps onboarding closed for an invited member %s', async (name, hasSwitchedBefore) => {
            // Given HybridApp, reopened by a member who was invited while the app was closed
            await setUpHybridApp({hasSwitchedBefore});

            // When OpenApp returns the invite
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: invitedData});

            // Then onboarding stays closed, as on the standalone app
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it.each([
            ['on the first switch from OldDot', false],
            ['after an earlier switch', true],
        ])('opens onboarding for a regular new user %s', async (name, hasSwitchedBefore) => {
            // Given HybridApp, reopened by a new user who was not invited
            await setUpHybridApp({hasSwitchedBefore});

            // When OpenApp answers
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then onboarding opens, and HybridApp onboarding is marked done only on the first switch
            expect(isOnboardingOpened()).toEqual(OPENED);
            expect(sentCommands.includes('CompleteHybridAppOnboarding')).toBe(!hasSwitchedBefore);
        });

        it('waits for fresh app data on the first switch when OpenApp was rejected', async () => {
            // Given the first switch from OldDot, where OpenApp is rejected
            await setUpHybridApp({hasSwitchedBefore: false});
            await startOpenApp();
            await respondTo('OpenApp', {jsonCode: 400, message: 'Rejected'});

            // When the router runs without fresh app data
            await settle();

            // Then the router decides nothing from the cached data: onboarding stays closed and HybridApp onboarding is left for the next successful sync
            expect(await didCompleteHybridAppOnboarding()).toBe(false);
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('never opens onboarding for a single entry from OldDot', async () => {
            // Given a new user who opened one NewDot screen from OldDot, such as Travel
            await setUpHybridApp({isSingleEntry: true});

            // When OpenApp answers without an invite
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then onboarding stays closed, because the user is only visiting NewDot
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });

        it('does not open onboarding while switching from OldDot as a different user', async () => {
            // Given a switch from OldDot that signs in another account than the one in this session
            await setUpHybridApp();
            mockCurrentUrl = `https://new.expensify.com/${ROUTES.TRANSITION_BETWEEN_APPS}?email=other%40example.com&shortLivedAuthToken=token`;

            // When OpenApp answers without an invite
            await startOpenApp();
            await respondTo('OpenApp', {onyxData: regularUserData});

            // Then onboarding stays closed, because the session is about to be replaced
            expect(isOnboardingOpened()).toEqual(CLOSED);
        });
    });
});
