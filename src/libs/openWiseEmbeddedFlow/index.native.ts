import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import addTrailingForwardSlash from '@libs/UrlUtils';

import {DYNAMIC_ROUTES} from '@src/ROUTES';

import type OpenWiseEmbeddedFlow from './types';
import type {GetWiseEmbeddedFlowRedirectURL} from './types';

/** Opens Wise's hosted page in a WebView screen. The screen reads the link from Onyx, since the link carries a token that must stay out of the route. */
const openWiseEmbeddedFlow: OpenWiseEmbeddedFlow = (_url, statusPath, isDirectDebit) => {
    // The active route is rebuilt from the stack, which misses the intro when Wallet or Home opened the status page, so the page opens over the status page's own path
    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WISE_KYC_REVIEW.getRoute(isDirectDebit), statusPath));
};

/** The page's WebView stops at this URL instead of loading it, by matching its host against the environment URL */
const getWiseEmbeddedFlowRedirectURL: GetWiseEmbeddedFlowRedirectURL = (statusPath, environmentURL) => `${addTrailingForwardSlash(environmentURL)}${statusPath}`;

export default openWiseEmbeddedFlow;
export {getWiseEmbeddedFlowRedirectURL};
