/** Owns the Turnstile script and ties the widget's lifetime to its DOM container. */
import Log from '@libs/Log';

import CONST from '@src/CONST';

import {createElement} from 'react';

let turnstileScriptLoadPromise: Promise<TurnstileApi> | undefined;

/**
 * Explicit rendering lets us wait for the widget's container. Failed loads aren't cached so a later challenge can retry.
 */
function loadTurnstileScript(): Promise<TurnstileApi> {
    if (turnstileScriptLoadPromise) {
        return turnstileScriptLoadPromise;
    }
    const scriptLoadPromise = new Promise<TurnstileApi>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${CONST.CLOUDFLARE_CHALLENGE.TURNSTILE.SCRIPT_URL}?render=explicit`;
        script.async = true;
        const failToLoad = () => {
            script.remove();
            reject(new Error('Failed to load the Turnstile script'));
        };
        script.onload = () => {
            if (!window.turnstile) {
                failToLoad();
                return;
            }
            resolve(window.turnstile);
        };
        script.onerror = failToLoad;
        document.head.appendChild(script);
    });
    scriptLoadPromise.catch(() => {
        turnstileScriptLoadPromise = undefined;
    });
    turnstileScriptLoadPromise = scriptLoadPromise;
    return scriptLoadPromise;
}

type TurnstileWidgetProps = {
    onSuccess: () => void;
    onLoadFailure: () => void;
};

function TurnstileWidget({onSuccess, onLoadFailure}: TurnstileWidgetProps) {
    function mountWidget(widgetContainer: HTMLDivElement | null) {
        if (!widgetContainer) {
            return;
        }
        let isDetached = false;
        let removeWidget: (() => void) | undefined;
        loadTurnstileScript()
            .then((turnstile) => {
                if (isDetached) {
                    return;
                }
                const widgetID = turnstile.render(widgetContainer, {
                    sitekey: CONST.CLOUDFLARE_CHALLENGE.TURNSTILE.SITEKEY,
                    callback: onSuccess,
                    // The widget shows its own error state and retry option, so these only record what happened
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- Cloudflare uses these names
                    'error-callback': (errorCode: string) => Log.hmmm('Turnstile widget failed', {errorCode}),
                    // eslint-disable-next-line @typescript-eslint/naming-convention -- Cloudflare uses these names
                    'expired-callback': () => Log.hmmm('Turnstile widget token expired'),
                });
                removeWidget = () => turnstile.remove(widgetID);
            })
            .catch((error: unknown) => {
                if (isDetached) {
                    return;
                }
                Log.hmmm('Turnstile widget failed to initialize', {error});
                onLoadFailure();
            });
        return () => {
            isDetached = true;
            removeWidget?.();
        };
    }

    return createElement('div', {ref: mountWidget});
}

export default TurnstileWidget;
