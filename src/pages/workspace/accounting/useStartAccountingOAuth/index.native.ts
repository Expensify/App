import Navigation from '@libs/Navigation/Navigation';

import type {StartAccountingOAuth, StartAccountingOAuthParams} from './types';

/**
 * On native an accounting integration's sign-in loads inside an in-app WebView page. That page goes back to the Connections
 * page by itself, so unlike on web there is no modal to dismiss, and dismissing one would close the WebView with it.
 */
function useStartAccountingOAuth({getOAuthRoute}: StartAccountingOAuthParams): StartAccountingOAuth {
    return (policyID) => Navigation.navigate(getOAuthRoute(policyID));
}

export default useStartAccountingOAuth;
