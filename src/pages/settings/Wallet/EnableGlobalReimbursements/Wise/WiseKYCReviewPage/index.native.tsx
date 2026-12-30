import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullScreenWebView from '@components/FullScreenWebView';
import ScreenWrapper from '@components/ScreenWrapper';

import useEnvironment from '@hooks/useEnvironment';
import useOnyx from '@hooks/useOnyx';
import useWiseOnboardingEntryPath from '@hooks/useWiseOnboardingEntryPath';

import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import type {WiseEmbeddedFlowRedirectParams} from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import openExternalLink from '@libs/openExternalLink';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';

import type {ShouldStartLoadRequest, WebViewOpenWindowEvent} from 'react-native-webview/lib/WebViewTypes';

import React, {useState} from 'react';

type WiseKYCReviewPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW>;

/** Reads how Wise's page ended, and the payment instrument it created, from a navigation to our redirect URL, or returns null for any other navigation, including links to other sites */
function getRedirectParams(url: string, environmentURL: string): WiseEmbeddedFlowRedirectParams | null {
    try {
        const {host, searchParams} = new URL(url);
        const status = host === new URL(environmentURL).host ? searchParams.get(CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_PARAM) : null;
        if (!status) {
            return null;
        }
        return {
            status,
            paymentInstrumentID: searchParams.get(CONST.WISE.PAYMENT_INSTRUMENT_REDIRECT_ID_PARAM) ?? undefined,
            shouldContinueToDirectDebit: searchParams.get(CONST.WISE.KYC_REVIEW_REDIRECT_DIRECT_DEBIT_PARAM) === 'true',
        };
    } catch {
        return null;
    }
}

/** Shows Wise's hosted KYC form or direct-debit page in a WebView, as Wise's mobile guides describe, and closes it when the page ends */
function WiseKYCReviewPage({route}: WiseKYCReviewPageProps) {
    const bankAccountID = Number(route.params.bankAccountID);
    const isDirectDebit = route.params.isDirectDebit === 'true';
    // The route names the page that opened this screen, since the status underneath can ask for the direct-debit page before Wise moves on, and a KYC link fetched before the
    // status changed can still arrive. A link fetched for another bank account can arrive late too, so only this account's opens
    const [currentLinkURL] = useOnyx(isDirectDebit ? ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK : ONYXKEYS.RAM_ONLY_WISE_KYC_REVIEW_EMBEDDED_LINK, {
        selector: (link) => (link?.bankAccountID === bankAccountID ? link.url : undefined),
    });

    // A status change while the page is open swaps the content underneath, which clears its link, so the page keeps the link it opened with until Wise redirects
    const [embeddedFlowURL, setEmbeddedFlowURL] = useState(currentLinkURL);
    if (!embeddedFlowURL && currentLinkURL) {
        setEmbeddedFlowURL(currentLinkURL);
    }
    const entryPath = useWiseOnboardingEntryPath();
    const {environmentURL} = useEnvironment();

    const goBack = () => Navigation.goBack(getWiseOnboardingStatusRoute(bankAccountID, entryPath));

    // Wise ends the page by redirecting to our redirect URL with the outcome in query params, so the WebView stops there instead of loading that page
    const closePageOnRedirect = ({url, isTopFrame}: ShouldStartLoadRequest) => {
        // iOS also asks about iframe loads, which must not close the page. Android leaves isTopFrame out, so only an explicit false is an iframe
        const redirectParams = isTopFrame !== false ? getRedirectParams(url, environmentURL) : null;
        if (!redirectParams) {
            return true;
        }
        // The status page underneath applies the outcome, the same way it does after Wise's redirect on web
        Navigation.goBack(getWiseOnboardingStatusRoute(bankAccountID, entryPath, redirectParams), {compareParams: false});
        return false;
    };

    // Without a handler, iOS loads a new window's link in place of the page and Android drops it, so links such as Wise's terms open in the browser instead
    const openNewWindowInBrowser = ({nativeEvent}: WebViewOpenWindowEvent) => openExternalLink(nativeEvent.targetUrl);

    return (
        <ScreenWrapper
            testID="WiseKYCReviewPage"
            shouldEnableMaxHeight
        >
            {/* The link lives only in memory, so a restored or deep linked screen has no page to show */}
            <FullPageNotFoundView
                shouldShow={!embeddedFlowURL}
                onBackButtonPress={goBack}
            >
                {/* Wise's pages have their own header with a close button, so the WebView takes the whole screen */}
                <FullScreenWebView
                    source={{uri: embeddedFlowURL ?? ''}}
                    onShouldStartLoadWithRequest={closePageOnRedirect}
                    onOpenWindow={openNewWindowInBrowser}
                    // The pages hold identity documents and bank details, so their cookies and cache do not outlive the screen
                    incognito
                    // The KYC form's ID document step films the user, so the camera preview has to play inline, and Wise's own host gets the camera without a second prompt
                    allowsInlineMediaPlayback
                    mediaCapturePermissionGrantType="grantIfSameHostElsePrompt"
                    onGoBack={goBack}
                />
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default WiseKYCReviewPage;
