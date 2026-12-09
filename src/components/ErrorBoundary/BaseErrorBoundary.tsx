import Log from '@libs/Log';

import GenericErrorPage from '@pages/ErrorPage/GenericErrorPage';
import UpdateRequiredView from '@pages/ErrorPage/UpdateRequiredView';

import CONST from '@src/CONST';
import {useSplashScreenActions} from '@src/SplashScreenStateContext';

import BootSplash from '@expensify/react-native-bootsplash';
import React, {useState} from 'react';
import {ErrorBoundary} from 'react-error-boundary';

import type {BaseErrorBoundaryProps} from './types';

/**
 * This component captures an error in the child component tree and logs it to the server
 * It can be used to wrap the entire app as well as to wrap specific parts for more granularity
 * @see {@link https://reactjs.org/docs/error-boundaries.html#where-to-place-error-boundaries}
 */

function BaseErrorBoundary({logError = () => {}, errorMessage, children}: BaseErrorBoundaryProps) {
    const [errorContent, setErrorContent] = useState('');
    const {setSplashScreenState} = useSplashScreenActions();

    const catchError = (errorObject: Error, errorInfo: React.ErrorInfo) => {
        logError(errorMessage, errorObject, JSON.stringify(errorInfo));
        // We hide the splash screen since the error might happened during app init
        Log.info('[BootSplash] hiding splash screen', false);
        BootSplash.hide().then(() => setSplashScreenState(CONST.BOOT_SPLASH_STATE.HIDDEN));
        setErrorContent(errorObject.message);
    };

    let FallbackComponent = GenericErrorPage;

    if (errorContent === CONST.ERROR.UPDATE_REQUIRED) {
        FallbackComponent = UpdateRequiredView;
    }

    return (
        <ErrorBoundary
            FallbackComponent={FallbackComponent}
            onError={catchError}
        >
            {children}
        </ErrorBoundary>
    );
}

export default BaseErrorBoundary;
