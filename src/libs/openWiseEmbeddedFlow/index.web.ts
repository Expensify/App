import openExternalLink from '@libs/openExternalLink';

import type OpenWiseEmbeddedFlow from './types';
import type {GetWiseEmbeddedFlowRedirectURL} from './types';

/** Opens Wise's hosted page in the app's tab. Wise redirects back to the app when the page ends. */
const openWiseEmbeddedFlow: OpenWiseEmbeddedFlow = (url) => {
    openExternalLink(url, undefined, true);
};

/** The browser loads this URL when the page ends, so it points at the tab's own origin, which differs from the environment URL on adhoc builds and on dev servers behind another host */
const getWiseEmbeddedFlowRedirectURL: GetWiseEmbeddedFlowRedirectURL = (statusPath) => `${window.location.origin}/${statusPath}`;

export default openWiseEmbeddedFlow;
export {getWiseEmbeddedFlowRedirectURL};
