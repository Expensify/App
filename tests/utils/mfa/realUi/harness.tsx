import {act, render} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import {CurrentUserPersonalDetailsProvider} from '@components/CurrentUserPersonalDetailsProvider';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import {MultifactorAuthenticationContextProviders, useMultifactorAuthentication} from '@components/MultifactorAuthentication/Context';
import OnyxListItemProvider from '@components/OnyxListItemProvider';

import MultifactorAuthenticationModalNavigator from '@navigation/AppNavigator/Navigators/MultifactorAuthenticationModalNavigator';

import CONST from '@src/CONST';

import React, {useEffect} from 'react';
import waitForBatchedUpdatesWithAct from 'tests/utils/waitForBatchedUpdatesWithAct';

type MfaUiControls = {
    executeScenario: ReturnType<typeof useMultifactorAuthentication>['executeScenario'];
};

type MfaControlsRef = {current: MfaUiControls | undefined};

/**
 * Renders nothing. It sits inside the providers only to capture the live context API so the
 * `executeScenario` returned by `renderMfaUi` can start a flow through the public API.
 */
function MfaControlsCapture({controlsRef}: {controlsRef: MfaControlsRef}) {
    const {executeScenario} = useMultifactorAuthentication();
    useEffect(() => {
        // eslint-disable-next-line no-param-reassign -- the ref exists to carry the capture out to `renderMfaUi`.
        controlsRef.current = {executeScenario};
    }, [controlsRef, executeScenario]);
    return null;
}

/**
 * Mounts the production MFA providers and modal navigator. The global safe-area mock provides fixed
 * values without a `SafeAreaProvider`. `CurrentUserPersonalDetailsProvider` is required because the
 * MFA context rejects a flow start while the account is still the context default placeholder, so
 * each test must also seed `ONYXKEYS.SESSION` with an account ID before starting a flow. The
 * returned `executeScenario` reads the captured controls at call time because the provider recreates
 * the context API on every render.
 */
function renderMfaUi() {
    const controlsRef: MfaControlsRef = {current: undefined};

    const renderResult = render(
        <ComposeProviders components={[OnyxListItemProvider, CurrentUserPersonalDetailsProvider, LocaleContextProvider]}>
            <MultifactorAuthenticationContextProviders>
                <MfaControlsCapture controlsRef={controlsRef} />
                <MultifactorAuthenticationModalNavigator />
            </MultifactorAuthenticationContextProviders>
        </ComposeProviders>,
    );

    const executeScenario: MfaUiControls['executeScenario'] = (scenarioName, ...args) => {
        if (!controlsRef.current) {
            throw new Error('MFA UI controls were not captured. Await waitForBatchedUpdatesWithAct() after renderMfaUi() first.');
        }
        return controlsRef.current.executeScenario(scenarioName, ...args);
    };

    return {executeScenario, ...renderResult};
}

/** Waits out the pause before a lost scenario action is re-sent. The rendered machine runs on real timers. */
async function waitOutResendPause() {
    await act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve, CONST.MULTIFACTOR_AUTHENTICATION.RETRY_DELAY_MS);
        });
    });
    await waitForBatchedUpdatesWithAct();
}

export default renderMfaUi;
export {waitOutResendPause};
