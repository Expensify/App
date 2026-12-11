/**
 * Asks Auth for a new session of Wise's hosted KYC form and opens it once the link arrives, for the status page contents that send the admin to that form.
 */
import useEnvironment from '@hooks/useEnvironment';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useWiseOnboardingEntryPath from '@hooks/useWiseOnboardingEntryPath';

import splitPathAndQuery from '@libs/Navigation/helpers/dynamicRoutesUtils/splitPathAndQuery';
import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import openWiseKYCReview, {getWiseKYCRedirectURL} from '@libs/openWiseKYCReview';

import {clearWiseKYCReviewEmbeddedLink, getWiseKYCReviewEmbeddedLink} from '@userActions/Wise';

import ONYXKEYS from '@src/ONYXKEYS';

import {useEffect, useState} from 'react';

function useOpenWiseKYCReview(bankAccountID: number) {
    const [embeddedLink] = useOnyx(ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK);
    const {environmentURL} = useEnvironment();

    const entryPath = useWiseOnboardingEntryPath();

    // Wise returns to the status page and the form's mobile screen opens over it. Wallet and Home open that page without the intro on the stack, so its path is built over the entry screen
    const statusPath = getWiseOnboardingStatusRoute(bankAccountID, entryPath);

    // A read lost to a dropped connection applies no failureData, so reconnecting clears the stuck loading state, but keeps a link the open form still shows
    const {isOffline} = useNetwork({
        onReconnect: () => {
            if (!embeddedLink?.isLoading) {
                return;
            }
            clearWiseKYCReviewEmbeddedLink();
        },
    });

    // Wise gets no query, because the entry screen's query (for example a Search query) can hold personal data and the entry screen falls back to its defaults without it, and the form's mobile screen opens over the same path
    const [statusPathWithoutQuery = statusPath] = splitPathAndQuery(statusPath.replaceAll(/^\/+/g, ''));

    // Only a link asked for on this visit redirects, so a fetch that returns after an earlier visit closed does not
    const [hasRequestedLink, setHasRequestedLink] = useState(false);
    const kycReviewURL = embeddedLink?.url;
    useEffect(() => {
        if (!hasRequestedLink || !kycReviewURL) {
            return;
        }
        openWiseKYCReview(kycReviewURL, statusPathWithoutQuery);
    }, [hasRequestedLink, kycReviewURL, statusPathWithoutQuery]);

    // The link carries a token and a fetch can land after an earlier visit closed, so the link is dropped on open and on close
    useEffect(() => {
        clearWiseKYCReviewEmbeddedLink();
        return () => clearWiseKYCReviewEmbeddedLink();
    }, []);

    const openKYCReview = () => {
        setHasRequestedLink(true);
        getWiseKYCReviewEmbeddedLink(bankAccountID, getWiseKYCRedirectURL(statusPathWithoutQuery, environmentURL));
    };

    return {errors: embeddedLink?.errors, isLoading: !!embeddedLink?.isLoading, isOffline, openKYCReview};
}

export default useOpenWiseKYCReview;
