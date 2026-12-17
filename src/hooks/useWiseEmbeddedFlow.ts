/**
 * Opens one of Wise's hosted pages, the KYC form or the direct-debit authorization, from the onboarding status page. It fetches the page's link when the admin asks,
 * opens it once it arrives, and keeps the link, which carries a token, in memory only while the status page shows.
 */
import splitPathAndQuery from '@libs/Navigation/helpers/dynamicRoutesUtils/splitPathAndQuery';
import openWiseEmbeddedFlow, {getWiseEmbeddedFlowRedirectURL} from '@libs/openWiseEmbeddedFlow';

import {clearWiseEmbeddedLink} from '@userActions/Wise';
import type {WiseEmbeddedLinkKey} from '@userActions/Wise';

import {useEffect, useState} from 'react';

import useEnvironment from './useEnvironment';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

/**
 * @param linkKey - the RAM-only key the server puts the page's link in
 * @param bankAccountID - the bank account the page is for
 * @param statusPath - the status page's own path, where Wise sends the admin when its page ends and which the page's mobile screen opens over
 * @param fetchLink - asks the server for the page's link, with the URL Wise redirects to
 */
function useWiseEmbeddedFlow(linkKey: WiseEmbeddedLinkKey, bankAccountID: number, statusPath: string, fetchLink: (redirectURL: string) => void) {
    const [embeddedLink] = useOnyx(linkKey);
    const {environmentURL} = useEnvironment();

    // A read lost to a dropped connection applies no failureData, so reconnecting clears the stuck loading state, but keeps a link the open page still shows
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!embeddedLink?.isLoading) {
                return;
            }
            clearWiseEmbeddedLink(linkKey);
        },
    });

    // Wise gets no query, because the entry screen's query (for example a Search query) can hold personal data and the entry screen falls back to its defaults without it, and the page's mobile screen opens over the same path
    const [statusPathWithoutQuery = statusPath] = splitPathAndQuery(statusPath.replaceAll(/^\/+/g, ''));

    // Only a link asked for on this visit opens, so a fetch that returns after an earlier visit closed does not, nor one an earlier visit made for another bank account
    const [hasRequestedLink, setHasRequestedLink] = useState(false);
    const embeddedLinkURL = embeddedLink?.bankAccountID === bankAccountID ? embeddedLink.url : undefined;
    useEffect(() => {
        if (!hasRequestedLink || !embeddedLinkURL) {
            return;
        }
        openWiseEmbeddedFlow(embeddedLinkURL, statusPathWithoutQuery);
    }, [hasRequestedLink, embeddedLinkURL, statusPathWithoutQuery]);

    // A fetch can land after an earlier visit closed, so the link is dropped on open and on close
    useEffect(() => {
        clearWiseEmbeddedLink(linkKey);
        return () => clearWiseEmbeddedLink(linkKey);
    }, [linkKey]);

    const openEmbeddedFlow = () => {
        setHasRequestedLink(true);
        fetchLink(getWiseEmbeddedFlowRedirectURL(statusPathWithoutQuery, environmentURL));
    };

    return {embeddedLink, isOffline, openEmbeddedFlow};
}

export default useWiseEmbeddedFlow;
