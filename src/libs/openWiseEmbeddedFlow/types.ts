/** Opens one of Wise's hosted pages at `url`. `statusPath` is the status page's path, which the mobile screen for the page opens over */
type OpenWiseEmbeddedFlow = (url: string, statusPath: string) => void;

/** Builds the URL Wise redirects to when its page ends. `environmentURL` matters only on native, where the page's WebView stops at a URL on its host */
type GetWiseEmbeddedFlowRedirectURL = (statusPath: string, environmentURL: string) => string;

export default OpenWiseEmbeddedFlow;
export type {GetWiseEmbeddedFlowRedirectURL};
