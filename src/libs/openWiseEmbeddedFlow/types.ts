/**
 * Opens one of Wise's hosted pages at `url`. `statusPath` is the status page's path, which the mobile screen for the page opens over, and `isDirectDebit` says whether the page is
 * the direct-debit authorization rather than the KYC form, so the mobile screen reads the right link
 */
type OpenWiseEmbeddedFlow = (url: string, statusPath: string, isDirectDebit: boolean) => void;

/** Builds the URL Wise redirects to when its page ends. `environmentURL` matters only on native, where the page's WebView stops at a URL on its host */
type GetWiseEmbeddedFlowRedirectURL = (statusPath: string, environmentURL: string) => string;

export default OpenWiseEmbeddedFlow;
export type {GetWiseEmbeddedFlowRedirectURL};
