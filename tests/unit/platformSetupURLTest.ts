/* eslint-disable @typescript-eslint/naming-convention -- Google Tag Manager sets the names used in its dataLayer */
/** Verify the URL passed to the app at web startup, where dotlottie loads its WASM binary from, that clicked elements saved by Google's tag script are released, and that the service worker is registered only where it belongs. */
import {APP_UPDATE_QUERY_PARAM} from '@libs/AppUpdateURL';
import checkForUpdates from '@libs/checkForUpdates';
import {isSharedProductHost, readExperienceCookie} from '@libs/ExperienceCookie';
import type GoogleTagManagerModule from '@libs/GoogleTagManager/types';
import Visibility from '@libs/Visibility';

import updateApp from '@userActions/AppUpdate/updateApp';

import CONST from '@src/CONST';

import {setWasmUrl} from '@lottiefiles/dotlottie-react';
import {AppRegistry} from 'react-native';

import type platformSetupImpl from '../../src/setup/platformSetup/index';

import pkg from '../../package.json';

jest.mock('@lottiefiles/dotlottie-react', () => ({setWasmUrl: jest.fn()}));
jest.mock('@libs/CacheAPI', () => ({__esModule: true, default: {init: jest.fn()}}));
jest.mock('@libs/checkForUpdates', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/DateUtils', () => ({__esModule: true, default: {startCurrentDateUpdater: jest.fn()}}));
jest.mock('@libs/Visibility', () => ({__esModule: true, default: {isVisible: jest.fn()}}));
jest.mock('@userActions/AppUpdate/updateApp', () => ({__esModule: true, default: jest.fn()}));
jest.mock('@libs/ExperienceCookie', () => ({isSharedProductHost: jest.fn(() => false), readExperienceCookie: jest.fn(() => undefined)}));

let mockIsInProduction = false;
jest.mock('@src/CONFIG', () => ({
    __esModule: true,
    default: {
        get IS_IN_PRODUCTION() {
            return mockIsInProduction;
        },
        APP_NAME: 'test-app',
    },
}));

const {default: platformSetup} = jest.requireActual<{default: typeof platformSetupImpl}>('../../src/setup/platformSetup/index.web.ts');

// Jest resolves the native variant by default, and only the web one writes to the dataLayer
const {default: GoogleTagManager} = jest.requireActual<{default: GoogleTagManagerModule}>('@libs/GoogleTagManager/index.ts');

const root = document.createElement('div');
root.id = 'root';

beforeEach(() => {
    document.body.append(root);
});

afterEach(() => {
    root.remove();
});

describe('web startup URL', () => {
    const originalURL = window.location.href;
    const originalState: unknown = window.history.state;

    beforeEach(() => {
        jest.spyOn(AppRegistry, 'runApplication').mockImplementation(() => {});
    });

    afterEach(() => {
        jest.restoreAllMocks();
        window.history.replaceState(originalState, '', originalURL);
    });

    it('removes only the upgrade marker before starting the app', () => {
        // Given an upgrade deep link whose other parameters, fragment, and history state must survive
        const state = {route: 'report'};
        window.history.replaceState(state, '', `/r/123?existing=keep&${APP_UPDATE_QUERY_PARAM}=true#details`);
        const runApplication = jest.mocked(AppRegistry.runApplication);
        runApplication.mockImplementationOnce(() => {
            expect(window.location.pathname).toBe('/r/123');
            expect(window.location.search).toBe('?existing=keep');
            expect(window.location.hash).toBe('#details');
            expect(window.history.state).toEqual(state);
        });

        // When web setup starts the app
        platformSetup();

        // Then routing sees the original app URL and future reloads use the normal offline timeout
        expect(runApplication).toHaveBeenCalledWith('test-app', {rootTag: root});
        expect(new URL(window.location.href).searchParams.has(APP_UPDATE_QUERY_PARAM)).toBe(false);
    });

    it.each([
        ['/insights', '/insights/spend'],
        [`/insights/?backTo=${encodeURIComponent('/home')}#details`, `/insights/spend?backTo=${encodeURIComponent('/home')}#details`],
        [`/insights?${APP_UPDATE_QUERY_PARAM}=true&backTo=${encodeURIComponent('/home')}`, `/insights/spend?backTo=${encodeURIComponent('/home')}`],
    ])('starts on Spend when opening %s', (path, expectedPath) => {
        // Given a direct visit to the Insights root
        const state = {route: 'insights'};
        window.history.replaceState(state, '', path);
        const runApplication = jest.mocked(AppRegistry.runApplication);
        runApplication.mockImplementationOnce(() => {
            expect(window.location.href).toBe(new URL(expectedPath, originalURL).href);
            expect(window.history.state).toEqual(state);
        });

        // When web setup starts the app
        platformSetup();

        // Then the app starts with the Spend URL already in the address bar
        expect(runApplication).toHaveBeenCalledTimes(1);
    });

    it.each(['/r/123?existing=keep#details', '/insights/compliance', '/insights/spend/details/topMerchants'])('leaves %s untouched', (path) => {
        // Given a navigation that already points to a specific page
        window.history.replaceState({route: 'app'}, '', path);
        const replaceState = jest.spyOn(window.history, 'replaceState');

        // When web setup starts the app
        platformSetup();

        // Then no unnecessary history update is made
        expect(replaceState).not.toHaveBeenCalled();
    });
});

describe('dotlottie WASM binary', () => {
    beforeEach(() => {
        jest.spyOn(AppRegistry, 'runApplication').mockImplementation(() => {});
        jest.mocked(setWasmUrl).mockClear();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('loads from the Expensify CDN proxy before the app renders', () => {
        // Given web startup, where dotlottie would otherwise fetch its WASM binary from a third-party CDN that the Content Security Policy blocks
        const runApplication = jest.mocked(AppRegistry.runApplication);

        // When web setup starts the app
        platformSetup();

        // Then the WASM URL points at the Expensify CDN proxy before any Lottie animation can render
        expect(setWasmUrl).toHaveBeenCalledTimes(1);
        expect(setWasmUrl).toHaveBeenCalledWith(CONST.DOTLOTTIE_WASM_URL);
        expect(jest.mocked(setWasmUrl).mock.invocationCallOrder.at(0)).toBeLessThan(runApplication.mock.invocationCallOrder.at(0) ?? 0);
    });
});

describe('web version check', () => {
    beforeEach(() => {
        mockIsInProduction = true;
        jest.spyOn(AppRegistry, 'runApplication').mockImplementation(() => {});
        jest.mocked(checkForUpdates).mockClear();
        jest.mocked(updateApp).mockClear();
    });

    afterEach(() => {
        mockIsInProduction = false;
        jest.restoreAllMocks();
        Reflect.deleteProperty(globalThis, 'fetch');
    });

    it.each([
        ['refreshes a hidden page without asking', '0.0.0-new', false, false, 0, 1],
        ['refreshes a visible page when the user accepts', '0.0.0-new', true, true, 1, 1],
        ['keeps a visible page when the user declines', '0.0.0-new', true, false, 1, 0],
        ['does nothing when the version is the same', pkg.version, true, true, 0, 0],
    ])('%s', async (_, serverVersion, isVisible, accepts, expectedPrompts, expectedRefreshes) => {
        // Given an open page and the version the server has now
        Object.defineProperty(globalThis, 'fetch', {configurable: true, value: jest.fn(async () => ({json: async () => ({version: serverVersion})}))});
        jest.mocked(Visibility.isVisible).mockReturnValue(isVisible);
        const confirm = jest.spyOn(window, 'confirm').mockReturnValue(accepts);
        const addEventListener = jest.spyOn(window, 'addEventListener').mockImplementation(() => {});
        platformSetup();
        jest.mocked(checkForUpdates).mock.calls.at(0)?.[0].init?.();
        const changeVisibility = addEventListener.mock.calls.find(([type]) => type === 'visibilitychange')?.[1];

        // When the user leaves the page or comes back to it
        if (typeof changeVisibility === 'function') {
            changeVisibility(new Event('visibilitychange'));
        }
        await new Promise<void>((resolve) => {
            process.nextTick(resolve);
        });

        // Then only a new version the user did not decline is loaded, through updateApp, which skips the app saved by the service worker
        expect(confirm).toHaveBeenCalledTimes(expectedPrompts);
        expect(updateApp).toHaveBeenCalledTimes(expectedRefreshes);
    });
});

describe('clicked elements saved by Google Tag Manager', () => {
    type ClickEntry = {event: string; 'gtm.element'?: Element; 'gtm.elementId'?: string};
    const testWindow: Window & {dataLayer?: Array<ClickEntry | undefined>} = window;
    let openScreen: HTMLElement;
    let closedScreen: HTMLElement;

    /** Builds the entry Google's tag script pushes when a button is clicked */
    function saveClickOnButton(screen: HTMLElement): ClickEntry {
        const button = document.createElement('button');
        screen.append(button);
        return {event: 'gtm.click-v2', 'gtm.element': button, 'gtm.elementId': button.id};
    }

    beforeEach(() => {
        jest.spyOn(AppRegistry, 'runApplication').mockImplementation(() => {});
        openScreen = document.createElement('div');
        closedScreen = document.createElement('div');
        root.append(openScreen, closedScreen);
        platformSetup();
    });

    afterEach(() => {
        jest.restoreAllMocks();
        delete testWindow.dataLayer;
        root.replaceChildren();
    });

    it('releases the button of a closed screen on the next click', () => {
        // Given a saved click on a button whose screen has since closed, so the entry alone keeps that whole screen in memory
        const entry = saveClickOnButton(closedScreen);
        testWindow.dataLayer = [entry];
        closedScreen.remove();

        // When the user clicks anywhere
        openScreen.click();

        // Then only the element is dropped, because the rest of the entry is plain text that holds no screen
        expect(entry).toEqual({event: 'gtm.click-v2', 'gtm.elementId': ''});
        expect(entry).not.toHaveProperty(['gtm.element']);
    });

    it('releases the button even when the clicked element stops the event', () => {
        // Given a closed screen's saved button, and an element that stops its clicks from bubbling, as many buttons in the app do
        const entry = saveClickOnButton(closedScreen);
        testWindow.dataLayer = [entry];
        closedScreen.remove();
        openScreen.addEventListener('click', (event) => event.stopPropagation());

        // When the user clicks that element
        openScreen.click();

        // Then the button is still released, so closed screens can't pile up behind such clicks
        expect(entry).not.toHaveProperty(['gtm.element']);
    });

    it('still releases the button when the list holds an entry that is not an event', () => {
        // Given a list that another script has put an empty entry into, ahead of a closed screen's saved button
        const entry = saveClickOnButton(closedScreen);
        testWindow.dataLayer = [undefined, entry];
        closedScreen.remove();

        // When the user clicks anywhere
        openScreen.click();

        // Then the empty entry is skipped and the button is released, because one odd entry must not stop the clean-up on every later click
        expect(entry).not.toHaveProperty(['gtm.element']);
        expect(testWindow.dataLayer).toEqual([undefined, entry]);
    });

    it('keeps the button of a screen that is still open', () => {
        // Given a saved click on a button that is still on the page
        const entry = saveClickOnButton(openScreen);
        const button = entry['gtm.element'];
        testWindow.dataLayer = [entry];

        // When the user clicks again
        openScreen.click();

        // Then the entry is untouched, because Google may still read a button that is on screen
        expect(entry['gtm.element']).toBe(button);
    });

    it('leaves app events and the order of the dataLayer alone', () => {
        // Given an event published by the app between a click on a closed screen and one on an open screen
        const closedEntry = saveClickOnButton(closedScreen);
        const openEntry = saveClickOnButton(openScreen);
        const dataLayer = [closedEntry];
        testWindow.dataLayer = dataLayer;
        GoogleTagManager.publishEvent(CONST.ANALYTICS.EVENT.SIGN_UP.NAME, 123456, 'test@test.com');
        dataLayer.push(openEntry);
        const appEntry = dataLayer.at(1);
        closedScreen.remove();

        // When the user clicks
        openScreen.click();

        // Then the same entries stay in the same order and the app event keeps its data, because Google owns this list
        expect(testWindow.dataLayer).toBe(dataLayer);
        expect(dataLayer).toHaveLength(3);
        expect(dataLayer.at(0)).toBe(closedEntry);
        expect(dataLayer.at(1)).toBe(appEntry);
        expect(dataLayer.at(2)).toBe(openEntry);
        expect(appEntry).toEqual({event: CONST.ANALYTICS.EVENT.SIGN_UP.NAME, user_id: 123456, user_data: {email: 'test@test.com'}});
    });

    it('does nothing when the tag script is not loaded', () => {
        // Given a page without a dataLayer, as in development builds
        const onError = jest.fn((event: ErrorEvent) => event.preventDefault());
        window.addEventListener('error', onError);

        // When the user clicks
        openScreen.click();
        window.removeEventListener('error', onError);

        // Then no error is thrown and no dataLayer is created, because publishEvent uses its absence to skip events
        expect(onError).not.toHaveBeenCalled();
        expect(testWindow.dataLayer).toBeUndefined();
    });
});

describe('service worker registration', () => {
    let register: jest.Mock;
    let deleteCache: jest.Mock;
    let openCache: jest.Mock;

    beforeEach(() => {
        mockIsInProduction = true;
        jest.spyOn(AppRegistry, 'runApplication').mockImplementation(() => {});
        register = jest.fn(async () => ({}));
        deleteCache = jest.fn(async () => true);
        openCache = jest.fn(async () => ({}));
        Object.defineProperty(navigator, 'serviceWorker', {
            configurable: true,
            value: {register},
        });
        Object.defineProperty(globalThis, 'caches', {
            configurable: true,
            value: {delete: deleteCache, open: openCache},
        });
        jest.mocked(isSharedProductHost).mockReturnValue(false);
        jest.mocked(readExperienceCookie).mockReturnValue(undefined);
    });

    afterEach(() => {
        mockIsInProduction = false;
        jest.restoreAllMocks();
        Reflect.deleteProperty(navigator, 'serviceWorker');
        Reflect.deleteProperty(globalThis, 'caches');
    });

    /** Runs web setup and the page load that registers the worker */
    async function startAppAndLoad() {
        const loadListeners: EventListener[] = [];
        jest.spyOn(window, 'addEventListener').mockImplementation((type, listener) => {
            if (type !== 'load' || typeof listener !== 'function') {
                return;
            }
            loadListeners.push(listener);
        });
        platformSetup();
        for (const listener of loadListeners) {
            listener(new Event('load'));
        }
        // Registration waits for Cache Storage first; process.nextTick is not faked, unlike timers
        for (let tick = 0; tick < 2; tick++) {
            await new Promise<void>((resolve) => {
                process.nextTick(resolve);
            });
        }
    }

    it('registers the worker on New Expensify’s own host without touching Cache Storage', async () => {
        // Given New Expensify on its own host, where saving media is never blocked
        jest.mocked(isSharedProductHost).mockReturnValue(false);

        // When the app starts
        await startAppAndLoad();

        // Then the worker is registered as before the shared host existed
        expect(register).toHaveBeenCalledTimes(1);
        expect(deleteCache).not.toHaveBeenCalled();
        expect(openCache).not.toHaveBeenCalled();
    });

    it.each([
        ['for a New Expensify user', CONST.EXPERIENCE_COOKIE.VALUES.NEW, true],
        ['for an Expensify Classic user', CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC, false],
        ['without the experience cookie', undefined, false],
    ] as const)('registers the worker on the shared host %s only when it should', async (_, cookie, shouldRegister) => {
        // Given the shared host and the product the experience cookie selects
        jest.mocked(isSharedProductHost).mockReturnValue(true);
        jest.mocked(readExperienceCookie).mockReturnValue(cookie);

        // When the app starts
        await startAppAndLoad();

        // Then only New Expensify users get the worker, and saved media is unblocked first
        expect(register).toHaveBeenCalledTimes(shouldRegister ? 1 : 0);
        expect(deleteCache).toHaveBeenCalledTimes(shouldRegister ? 1 : 0);
        if (shouldRegister) {
            expect(deleteCache).toHaveBeenCalledWith('user-media-blocked');
            expect(deleteCache.mock.invocationCallOrder.at(0)).toBeLessThan(register.mock.invocationCallOrder.at(0) ?? 0);
        }
    });

    it('does not register the worker when another tab switches to Classic before the page loads', async () => {
        // Given a New Expensify user on the shared host, whose cookie another tab changed to Classic before the page finished loading
        jest.mocked(isSharedProductHost).mockReturnValue(true);
        jest.mocked(readExperienceCookie).mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC);

        // When the page finishes loading
        await startAppAndLoad();

        // Then the block the other tab set stays and no worker is registered, so Classic keeps working without one
        expect(deleteCache).not.toHaveBeenCalled();
        expect(register).not.toHaveBeenCalled();
    });

    it('restores the block when another tab switches to Classic while saved media is being unblocked', async () => {
        // Given a New Expensify user on the shared host, whose cookie another tab changes to Classic after this page starts unblocking media
        jest.mocked(isSharedProductHost).mockReturnValue(true);
        jest.mocked(readExperienceCookie).mockReturnValueOnce(CONST.EXPERIENCE_COOKIE.VALUES.NEW).mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.CLASSIC);

        // When the page finishes loading
        await startAppAndLoad();

        // Then the block removed by this page is created again and saved media deleted, and no worker is registered
        expect(deleteCache).toHaveBeenNthCalledWith(1, 'user-media-blocked');
        expect(openCache).toHaveBeenCalledWith('user-media-blocked');
        expect(deleteCache).toHaveBeenLastCalledWith('user-media');
        expect(register).not.toHaveBeenCalled();
    });

    it('registers the worker even when unblocking saved media fails', async () => {
        // Given a New Expensify user on the shared host, and Cache Storage that rejects
        jest.mocked(isSharedProductHost).mockReturnValue(true);
        jest.mocked(readExperienceCookie).mockReturnValue(CONST.EXPERIENCE_COOKIE.VALUES.NEW);
        deleteCache.mockRejectedValue(new Error('Cache Storage unavailable'));
        const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});

        // When the app starts
        await startAppAndLoad();

        // Then the worker is still registered
        expect(register).toHaveBeenCalledWith('/service-worker.js', {
            updateViaCache: 'none',
        });
        expect(warn).toHaveBeenCalledWith('[SW] failed to unblock saved media', expect.any(Error));
    });
});
