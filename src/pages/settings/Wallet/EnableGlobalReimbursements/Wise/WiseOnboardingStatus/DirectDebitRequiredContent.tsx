/**
 * The status page content while Wise waits for the admin to authorize it, on its own hosted page, to debit the bank account.
 */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import LottieAnimations from '@components/LottieAnimations';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useRootNavigationState from '@hooks/useRootNavigationState';
import useThemeStyles from '@hooks/useThemeStyles';
import useWiseEmbeddedFlow from '@hooks/useWiseEmbeddedFlow';

import {getWisePaymentInstrumentEmbeddedLink, setWisePaymentInstrument} from '@userActions/Wise';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {useSplashScreenState} from '@src/SplashScreenStateContext';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import {Portal} from '@gorhom/portal';
import {useIsFocused} from '@react-navigation/native';
import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';

type DirectDebitRequiredContentProps = {
    bankAccountID: number;

    /** The status page's own path, where Wise sends the user when its page ends and which the page's mobile screen opens over */
    statusPath: string;

    /** Opens Wise's page as soon as the content shows, for an admin whom Wise's KYC form sent here to authorize direct debit next */
    shouldOpenWisePageOnMount?: boolean;
};

function DirectDebitRequiredContent({bankAccountID, statusPath, shouldOpenWisePageOnMount = false}: DirectDebitRequiredContentProps) {
    // The redirect screen stands in for the prompt until Wise's page opens, so the admin doesn't see a step they are about to skip, and the status page swaps it out once the
    // admin comes back from Wise's page. The prompt shows instead when the link can't be fetched, offline too since a read isn't sent then, and when an unrecorded authorization
    // is sent again instead
    const [isOpeningWisePage, setIsOpeningWisePage] = useState(shouldOpenWisePageOnMount);
    const [hasShownRedirectLongEnough, setHasShownRedirectLongEnough] = useState(false);
    const {embeddedLink, isOffline, openEmbeddedFlow} = useWiseEmbeddedFlow(
        ONYXKEYS.RAM_ONLY_WISE_PAYMENT_INSTRUMENT_EMBEDDED_LINK,
        bankAccountID,
        statusPath,
        (redirectURL) => getWisePaymentInstrumentEmbeddedLink(bankAccountID, redirectURL),
        !isOpeningWisePage || hasShownRedirectLongEnough,
    );
    const {splashScreenState} = useSplashScreenState();
    // Wise's page opens over this screen on native, and the screen reads as focused again one render before the status page swaps this content out when Wise's page closes,
    // so once the screen loses focus the redirect screen stays on it, instead of covering the whole app over Wise's page as it slides away
    const isFocused = useIsFocused();
    const [hasLeftScreen, setHasLeftScreen] = useState(false);
    if (!isFocused && !hasLeftScreen) {
        setHasLeftScreen(true);
    }
    const [unsavedPaymentInstrument] = useOnyx(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS, {selector: (unsavedPaymentInstruments) => unsavedPaymentInstruments?.[bankAccountID]});
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['BankCheck']);

    const unsavedPaymentInstrumentID = unsavedPaymentInstrument?.paymentInstrumentID;
    const errors = isEmptyObject(unsavedPaymentInstrument?.errors) ? embeddedLink?.errors : unsavedPaymentInstrument?.errors;

    if (isOpeningWisePage && (!isEmptyObject(errors) || isOffline || !!unsavedPaymentInstrumentID)) {
        setIsOpeningWisePage(false);
    }

    // The redirect screen first renders under the boot splash, so it stays up for a moment from when the admin can see it, and a link that comes quickly doesn't make it flash
    const isRedirectScreenVisible = isOpeningWisePage && splashScreenState === CONST.BOOT_SPLASH_STATE.HIDDEN;
    useEffect(() => {
        if (!isRedirectScreenVisible) {
            return;
        }
        const timeoutID = setTimeout(() => setHasShownRedirectLongEnough(true), CONST.WISE.DIRECT_DEBIT_REDIRECT_MIN_DURATION);
        return () => clearTimeout(timeoutID);
    }, [isRedirectScreenVisible]);

    // The redirect screen covers the header, so a link that is slow to come gives way to the prompt, whose back button and loading Continue button let the admin leave or wait
    useEffect(() => {
        if (!isOpeningWisePage) {
            return;
        }
        const timeoutID = setTimeout(() => setIsOpeningWisePage(false), CONST.TIMING.ACTIVITY_INDICATOR_TIMEOUT);
        return () => clearTimeout(timeoutID);
    }, [isOpeningWisePage]);

    const continueToWise = () => {
        // Wise refuses to authorize the bank account again, so an authorization the server could not record is sent again instead of reopening Wise's page
        if (unsavedPaymentInstrumentID) {
            setWisePaymentInstrument(bankAccountID, unsavedPaymentInstrumentID);
            return;
        }
        openEmbeddedFlow();
    };

    // On a cold start the status page reads its path as Home until the navigator is ready, and Wise would send the admin back to that path, so the admin continues only then
    const isNavigationReady = useRootNavigationState((state) => !!state);

    // The admin continues once, even when the effect runs twice. Offline it waits for the connection, since the link can only be fetched online
    const hasContinuedOnMountRef = useRef(false);
    useEffect(() => {
        if (!shouldOpenWisePageOnMount || hasContinuedOnMountRef.current || isOffline || !isNavigationReady) {
            return;
        }
        hasContinuedOnMountRef.current = true;
        continueToWise();
    }, [shouldOpenWisePageOnMount, isOffline, isNavigationReady, continueToWise]);

    if (isOpeningWisePage) {
        const redirectScreen = (
            <View style={[StyleSheet.absoluteFill, styles.appBG]}>
                <ConfirmationPage>
                    <ConfirmationPage.Content style={styles.ph5}>
                        <ConfirmationPage.Illustration illustration={LottieAnimations.ReviewingBankInfo} />
                        <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.directDebitRequired.redirectingHeading')}</ConfirmationPage.Heading>
                        <ConfirmationPage.Description style={styles.textSupporting}>
                            {translate('walletPage.wiseOnboarding.directDebitRequired.redirectingDescription')}
                        </ConfirmationPage.Description>
                    </ConfirmationPage.Content>
                </ConfirmationPage>
            </View>
        );

        // On web Wise's page replaces the whole app, so the redirect screen covers the whole app too, or the app would show for a moment between the boot splash and Wise's page
        return hasLeftScreen ? redirectScreen : <Portal>{redirectScreen}</Portal>;
    }

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content requestErrors={errors}>
                <ConfirmationPage.Illustration illustration={illustrations.BankCheck} />
                <ConfirmationPage.Heading>{translate('walletPage.wiseOnboarding.directDebitRequired.title')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{translate('walletPage.wiseOnboarding.directDebitRequired.subtitle')}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                {/* A read is not queued offline, so the link can only be fetched online, while a save waits in the queue */}
                <ConfirmationPage.PrimaryButton
                    text={translate('common.continue')}
                    isDisabled={isOffline && !unsavedPaymentInstrumentID}
                    isLoading={!!embeddedLink?.isLoading}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_DIRECT_DEBIT_REQUIRED.CONTINUE}
                    onPress={continueToWise}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default DirectDebitRequiredContent;
