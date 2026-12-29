/**
 * Shared Set up now flow for the Gmail connect page. It fetches Google's sign-in URL, hands it to the platform to open, and reports when a working connection that wasn't there before the tap arrives.
 */
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';

import {getMicroSecondOnyxErrorWithMessage} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getWorkingGmailConnectionIDs} from '@libs/OAuthConnectionUtils';

import {getGmailOAuthURL} from '@userActions/OAuthConnections';

import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import getEmptyArray from '@src/types/utils/getEmptyArray';

import {isUserValidatedSelector} from '@selectors/Account';
import {useState} from 'react';

type GmailSignIn = {
    /** Asks for a sign-in that returns to the app */
    isMobile?: boolean;

    /** Runs on the tap before the URL request, so web can open its popup while the browser still allows it */
    prepare?: () => void;

    /** Opens Google's sign-in and returns false when it can't */
    open: (url: string) => boolean;

    /** Undoes prepare when the sign-in can't open */
    cancel?: () => void;
};

function useGmailOAuthSetup({isMobile, prepare, open, cancel}: GmailSignIn) {
    const {translate} = useLocalize();
    const [isUserValidated] = useOnyx(ONYXKEYS.ACCOUNT, {selector: isUserValidatedSelector});
    const [workingConnectionIDs = getEmptyArray<string>()] = useOnyx(ONYXKEYS.NVP_PRIVATE_OAUTH_CONNECTIONS, {selector: getWorkingGmailConnectionIDs});
    const [connectionIDsBeforeSetup, setConnectionIDsBeforeSetup] = useState<string[]>();
    const [isLoading, setIsLoading] = useState(false);
    const [requestErrors, setRequestErrors] = useState<Errors | null>(null);

    const hasNewConnection = !!connectionIDsBeforeSetup && workingConnectionIDs.some((connectionID) => !connectionIDsBeforeSetup.includes(connectionID));

    const showGenericError = () => {
        cancel?.();
        setRequestErrors(getMicroSecondOnyxErrorWithMessage(translate('common.genericErrorMessage')));
    };

    const setUpNow = () => {
        if (!isUserValidated) {
            // Google sign-in needs a fresh tap after verification so the browser allows its popup.
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.VERIFY_ACCOUNT.path));
            return;
        }

        prepare?.();
        setRequestErrors(null);
        setIsLoading(true);
        setConnectionIDsBeforeSetup(workingConnectionIDs);
        getGmailOAuthURL(isMobile)
            .then((url) => {
                if (url && open(url)) {
                    return;
                }
                showGenericError();
            })
            .catch(showGenericError)
            .finally(() => setIsLoading(false));
    };

    return {hasNewConnection, isLoading, requestErrors, setUpNow};
}

export default useGmailOAuthSetup;
