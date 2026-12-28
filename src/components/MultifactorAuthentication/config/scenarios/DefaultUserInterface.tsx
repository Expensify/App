import {DefaultCancelConfirmModal} from '@components/MultifactorAuthentication/components/Modals';
import {
    DefaultClientFailureScreen,
    DefaultServerFailureScreen,
    DefaultSuccessScreen,
    NoEligibleMethodsFailureScreen,
    UnsupportedDeviceFailureScreen,
} from '@components/MultifactorAuthentication/components/OutcomeScreen';
import type {MultifactorAuthenticationDefaultUIConfig, MultifactorAuthenticationScenarioCustomConfig} from '@components/MultifactorAuthentication/config/types';

import type {MultifactorAuthenticationCallbackResponse} from '@libs/MultifactorAuthentication/shared/types';

import CONST from '@src/CONST';

import React from 'react';

const DEFAULT_CONFIG = {
    successScreen: <DefaultSuccessScreen />,
    defaultClientFailureScreen: <DefaultClientFailureScreen />,
    defaultServerFailureScreen: <DefaultServerFailureScreen />,
    failureScreens: {
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.NO_AUTHENTICATION_METHODS_ENROLLED]: <NoEligibleMethodsFailureScreen />,
        [CONST.MULTIFACTOR_AUTHENTICATION.REASON.LOCAL_ERRORS.AUTHENTICATION_TYPE_NOT_SUPPORTED]: <UnsupportedDeviceFailureScreen />,
    },
    modals: {
        cancelConfirmation: DefaultCancelConfirmModal,
    },
} as const satisfies MultifactorAuthenticationDefaultUIConfig;

const defaultCallback = (): Promise<MultifactorAuthenticationCallbackResponse> => Promise.resolve(CONST.MULTIFACTOR_AUTHENTICATION.CALLBACK_RESPONSE.SHOW_OUTCOME_SCREEN);

function customConfig<const T extends MultifactorAuthenticationScenarioCustomConfig<never>>(config: T) {
    const modals = {...DEFAULT_CONFIG.modals, ...config.modals};
    const readonlyModals: Readonly<typeof modals> = modals;
    const failureScreens = {...DEFAULT_CONFIG.failureScreens, ...config.failureScreens};
    const readonlyFailureScreens: Readonly<typeof failureScreens> = failureScreens;
    const result = {
        ...DEFAULT_CONFIG,
        ...config,
        modals: readonlyModals,
        callback: config.callback ?? defaultCallback,
        successScreen: config.successScreen ?? DEFAULT_CONFIG.successScreen,
        defaultClientFailureScreen: config.defaultClientFailureScreen ?? DEFAULT_CONFIG.defaultClientFailureScreen,
        defaultServerFailureScreen: config.defaultServerFailureScreen ?? DEFAULT_CONFIG.defaultServerFailureScreen,
        failureScreens: readonlyFailureScreens,
    };
    const readonlyResult: Readonly<typeof result> = result;
    return readonlyResult;
}

export default customConfig;
