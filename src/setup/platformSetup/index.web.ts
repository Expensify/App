import {APP_UPDATE_QUERY_PARAM} from '@libs/AppUpdateURL';
import CacheAPI from '@libs/CacheAPI';
import checkForUpdates from '@libs/checkForUpdates';
import {isSharedProductHost, readExperienceCookie} from '@libs/ExperienceCookie';
import {blockAndClearUserMedia, unblockUserMedia} from '@libs/UserMediaCache';
import Visibility from '@libs/Visibility';

import {INSIGHTS_ROOT_REDIRECTS} from '@navigation/linkingConfig/OldRoutes';

import updateApp from '@userActions/AppUpdate/updateApp';
import {setCurrentDate} from '@userActions/CurrentDate';

import Config from '@src/CONFIG';
import CONST from '@src/CONST';

import type {AppRegistry as WebAppRegistry} from 'react-native-web';

import {setWasmUrl} from '@lottiefiles/dotlottie-react';
import {format} from 'date-fns';
import throttle from 'lodash/throttle';
import {AppRegistry} from 'react-native';

import type PlatformSpecificUpdater from './types';

import pkg from '../../../package.json';

/**
 * Download the latest app version from the server, and if it is different than the current one,
 * then refresh. If the page is visible, prompt the user to refresh.
 */
function webUpdate() {
    fetch('/version.json', {cache: 'no-cache'})
        .then((response) => response.json())
        .then(({version}) => {
            if (version === pkg.version) {
                return;
            }

            // A plain reload would show the old app saved by the service worker, so updateApp makes the worker fetch the new one
            if (!Visibility.isVisible()) {
                // Page is hidden, refresh immediately
                updateApp(Config.IS_IN_PRODUCTION);
                return;
            }

            // Prompt user to refresh the page
            if (window.confirm('Refresh the page to get the latest updates!')) {
                updateApp(Config.IS_IN_PRODUCTION);
            }
        })
        // Soft-fail: webUpdate is a best-effort check, so we only log the error to the console
        // eslint-disable-next-line no-console
        .catch((error) => console.warn('[webUpdate] Failed to check version.json', error));
}

/**
 * Create an object whose shape reflects the callbacks used in checkForUpdates.
 */
const webUpdater = (): PlatformSpecificUpdater => ({
    init: () => {
        // We want to check for updates and refresh the page if necessary when the app is background.
        // That way, it will auto-update silently when they minimize the page,
        // and we don't bug the user any more than necessary :)
        // We also check when they come back, because a new version can be deployed while they are away.
        window.addEventListener('visibilitychange', webUpdate);
    },
    update: () => webUpdate(),
});

/** On the host that serves both products, only New Expensify users get the worker, so Expensify Classic users never have one */
function canUseServiceWorker(): boolean {
    return !isSharedProductHost() || readExperienceCookie() === CONST.EXPERIENCE_COOKIE.VALUES.NEW;
}

/**
 * Only the host that serves both products blocks saved media, when the user signs out of Classic or switches to it,
 * so New Expensify's own hosts register the worker without touching Cache Storage.
 */
async function registerServiceWorker(): Promise<void> {
    if (isSharedProductHost()) {
        // Another tab can switch to Classic before this page loads, so the cookie is read again before each step
        if (!canUseServiceWorker()) {
            return;
        }

        // The block holds until the app starts again for a New Expensify user
        try {
            await unblockUserMedia();
        } catch (error) {
            // Soft-fail: a block that stays only stops media from being saved, so we only log the error to the console
            // eslint-disable-next-line no-console
            console.warn('[SW] failed to unblock saved media', error);
        }

        // A switch to Classic while the block was being removed needs the block back and no worker
        if (!canUseServiceWorker()) {
            await blockAndClearUserMedia();
            return;
        }
    }
    await navigator.serviceWorker.register('/service-worker.js', {updateViaCache: 'none'});
}

const THREE_HOURS = 1000 * 60 * 60 * 3;

/**
 * A throttled version of a function that updates the current date in Onyx store
 */
const updateCurrentDate = throttle(() => {
    const currentDate = format(new Date(), CONST.DATE.FNS_FORMAT_STRING);
    setCurrentDate(currentDate);
}, THREE_HOURS);

/**
 * Initialises the event listeners that trigger the current date update
 */
function startCurrentDateUpdater() {
    const trackedEvents = ['mousemove', 'touchstart', 'keydown', 'scroll'];
    for (const eventName of trackedEvents) {
        document.addEventListener(eventName, updateCurrentDate);
    }
}

export default function () {
    const rootTag = document.getElementById('root');
    if (!rootTag) {
        throw new Error('Unable to start the web app: missing root element.');
    }

    const initialURL = window.location.href;
    const url = new URL(initialURL);
    const insightsRedirect = INSIGHTS_ROOT_REDIRECTS[url.pathname];
    if (insightsRedirect) {
        // Start navigation on the Spend URL so startup doesn't depend on a history update after mount.
        url.pathname = insightsRedirect;
    }

    if (url.searchParams.has(APP_UPDATE_QUERY_PARAM)) {
        // The worker already handled the update. Later navigations should use the saved app if offline.
        url.searchParams.delete(APP_UPDATE_QUERY_PARAM);
    }
    if (url.href !== initialURL) {
        window.history.replaceState(window.history.state, '', url.href);
    }

    // Initialize Cache API
    CacheAPI.init();

    // dotlottie-web loads its WASM binary from a third-party CDN that our Content Security Policy blocks, so it must point at the Expensify CDN proxy before the app renders
    setWasmUrl(CONST.DOTLOTTIE_WASM_URL);

    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- on web `react-native` resolves to react-native-web, whose AppRegistry takes a DOM node
    (AppRegistry.runApplication as unknown as (typeof WebAppRegistry)['runApplication'])(Config.APP_NAME, {
        rootTag,
    });

    // When app loads, get current version (production only)
    if (Config.IS_IN_PRODUCTION) {
        checkForUpdates(webUpdater());
    }

    // Start current date updater
    startCurrentDateUpdater();

    // Service worker is only emitted in production builds (InjectManifest is skipped in dev).
    if (Config.IS_IN_PRODUCTION && 'serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            registerServiceWorker().catch((error: unknown) => {
                // Soft-fail: app must continue working even if SW registration fails (Safari Private mode, etc.).
                // eslint-disable-next-line no-console
                console.warn('[SW] registration failed', error);
            });
        });
    }
}
