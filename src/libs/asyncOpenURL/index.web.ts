import getPlatform from '@libs/getPlatform';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type WebLinking from 'react-native-web/dist/exports/Linking/index.js';

import {Linking} from 'react-native';

import type AsyncOpenURL from './types';

import getURLForLogging from './getURLForLogging';

/** react-native-web's `Linking.openURL` also takes the window target, which React Native's type doesn't declare */
const LinkingWeb: Pick<typeof WebLinking, 'openURL'> = Linking;

/**
 * Prevents Safari from blocking pop-up window when opened within async call.
 * @param shouldSkipCustomSafariLogic When true, we will use `Linking.openURL` even if the browser is Safari.
 */
const asyncOpenURL: AsyncOpenURL = (promise, url, shouldSkipCustomSafariLogic, shouldOpenInSameTab) => {
    if (!url) {
        return;
    }

    const isSafari = /^((?!chrome|android).)*safari/i.test(navigator.userAgent);
    const canOpenURLInSameTab = getPlatform() === CONST.PLATFORM.WEB;

    if (!isSafari || !!shouldSkipCustomSafariLogic || !!shouldOpenInSameTab) {
        promise
            .then((params) => {
                LinkingWeb.openURL(typeof url === 'string' ? url : url(params), shouldOpenInSameTab && canOpenURLInSameTab ? '_self' : undefined);
            })
            .catch(() => {
                Log.warn('[asyncOpenURL] error occurred while opening URL', {url: getURLForLogging(url)});
            });
    } else {
        const windowRef = window.open();
        promise
            .then((params) => {
                if (!windowRef) {
                    LinkingWeb.openURL(typeof url === 'string' ? url : url(params), '_self');
                    return;
                }
                windowRef.location = typeof url === 'string' ? url : url(params);
            })
            .catch(() => {
                windowRef?.close();
                Log.warn('[asyncOpenURL] error occurred while opening URL', {url: getURLForLogging(url)});
            });
    }
};

export default asyncOpenURL;
