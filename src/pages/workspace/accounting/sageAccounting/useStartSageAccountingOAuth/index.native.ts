import Navigation from '@libs/Navigation/Navigation';

import ROUTES from '@src/ROUTES';

/**
 * On native the Sage Accounting sign-in loads inside an in-app WebView screen that ends on the connection-complete page, and
 * its back button returns to the Connections page. Unlike on web there is no modal to dismiss, and dismissing one would close the WebView with it.
 */
function useStartSageAccountingOAuth() {
    return (policyID: string) => Navigation.navigate(ROUTES.POLICY_ACCOUNTING_SAGE_ACCOUNTING_OAUTH.getRoute(policyID));
}

export default useStartSageAccountingOAuth;
