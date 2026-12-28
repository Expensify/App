/**
 * Shows where the business's Wise onboarding stands for one bank account: more info needed, direct debit to authorize, in review, approved, or rejected.
 * While Wise still needs more info, a form that ended in an error on Wise's side shows that error instead, with a way to retry.
 * It opens over the intro and shows the status the bank account holds. Wise also sends the user here when its KYC form or direct-debit page ends.
 */
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useWiseOnboardingEntryPath from '@hooks/useWiseOnboardingEntryPath';

import {getDisplayedWiseOnboardingStatus, isWiseOnboardingStatusWaitingOnAdmin} from '@libs/BankAccountUtils';
import Log from '@libs/Log';
import getWiseOnboardingStatusRoute from '@libs/Navigation/helpers/getWiseOnboardingStatusRoute';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import {setOptimisticWiseOnboardingStatus, setWisePaymentInstrument} from '@userActions/Wise';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {ReactNode} from 'react';

import React, {useEffect, useRef, useState} from 'react';

import ApprovedContent from './WiseOnboardingStatus/ApprovedContent';
import DirectDebitRequiredContent from './WiseOnboardingStatus/DirectDebitRequiredContent';
import InReviewContent from './WiseOnboardingStatus/InReviewContent';
import KYCReviewErrorContent from './WiseOnboardingStatus/KYCReviewErrorContent';
import MoreInfoNeededContent from './WiseOnboardingStatus/MoreInfoNeededContent';
import RejectedContent from './WiseOnboardingStatus/RejectedContent';

type WiseOnboardingStatusPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS>;

function WiseOnboardingStatusPage({route, navigation}: WiseOnboardingStatusPageProps) {
    const bankAccountID = Number(route.params.bankAccountID);
    const entryPath = useWiseOnboardingEntryPath();
    const embeddedFlowStatus = route.params.status;
    const paymentInstrumentID = route.params.paymentInstrumentId;
    const shouldRedirectContinueToDirectDebit = embeddedFlowStatus === CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_SUCCESS && !paymentInstrumentID && route.params.continueToDirectDebit === 'true';
    const [hasBankAccount] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => !!bankAccountList?.[bankAccountID]});
    const [onboardingStatus] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => bankAccountList?.[bankAccountID]?.accountData?.additionalData?.wise?.status});
    const [isLoadingPaymentMethods = true] = useOnyx(ONYXKEYS.IS_LOADING_PAYMENT_METHODS);
    const [accountDisplayedStatus] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: (bankAccountList) => getDisplayedWiseOnboardingStatus(bankAccountList?.[bankAccountID])});

    const [failedPaymentInstrumentID] = useOnyx(ONYXKEYS.WISE_UNSAVED_PAYMENT_INSTRUMENTS, {
        selector: (unsavedPaymentInstruments) =>
            isEmptyObject(unsavedPaymentInstruments?.[bankAccountID]?.errors) ? undefined : unsavedPaymentInstruments?.[bankAccountID]?.paymentInstrumentID,
    });

    // The effect below records the instrument only after this render, and its pending save can reach Onyx after the params leave the URL. Until the account stops
    // waiting on the admin, show the review instead of asking for the authorization the admin just gave, unless that save fails
    const redirectedPaymentInstrumentID = embeddedFlowStatus === CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_SUCCESS ? paymentInstrumentID : undefined;
    const [awaitedPaymentInstrumentID, setAwaitedPaymentInstrumentID] = useState(redirectedPaymentInstrumentID);
    const isAwaitedPaymentInstrumentFailed = !!awaitedPaymentInstrumentID && awaitedPaymentInstrumentID === failedPaymentInstrumentID;
    if (redirectedPaymentInstrumentID && redirectedPaymentInstrumentID !== awaitedPaymentInstrumentID) {
        setAwaitedPaymentInstrumentID(redirectedPaymentInstrumentID);
    }
    if (!redirectedPaymentInstrumentID && awaitedPaymentInstrumentID && (isAwaitedPaymentInstrumentFailed || !isWiseOnboardingStatusWaitingOnAdmin(accountDisplayedStatus))) {
        setAwaitedPaymentInstrumentID(undefined);
    }
    const isOnboardingOpen = !!onboardingStatus && onboardingStatus !== CONST.WISE.ONBOARDING_STATUS.APPROVED && onboardingStatus !== CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED;

    // Wise's direct-debit link expires minutes after it is made, so the server sends the admin back here after the KYC form, and this page opens that link fresh. It goes
    // straight to the direct-debit content, since the status would otherwise step through the review before Wise asks for the authorization. Each redirect from Wise
    // decides it again, and the page keeps it once the params leave the URL
    const [isContinuingToDirectDebit, setIsContinuingToDirectDebit] = useState(shouldRedirectContinueToDirectDebit);
    if (embeddedFlowStatus && shouldRedirectContinueToDirectDebit !== isContinuingToDirectDebit) {
        setIsContinuingToDirectDebit(shouldRedirectContinueToDirectDebit);
    }
    const shouldContinueToDirectDebit = isContinuingToDirectDebit && isOnboardingOpen;

    // On native Wise's page opens over this screen, so the page shows the account's own status again when the admin comes back, finished or not. On web the tab leaves instead.
    // It waits for the screen to show again, since the screen blurs as soon as Wise's page starts to slide in, and the prompt would show under it until it covers the screen.
    // Only a focus after that blur counts, since the screen also gains focus as Wise's KYC form closes with the params that start the redirect
    useEffect(() => {
        if (!isContinuingToDirectDebit) {
            return;
        }
        let unsubscribeFocus: (() => void) | undefined;
        const unsubscribeBlur = navigation.addListener('blur', () => {
            if (unsubscribeFocus) {
                return;
            }
            unsubscribeFocus = navigation.addListener('focus', () => setIsContinuingToDirectDebit(false));
        });
        return () => {
            unsubscribeBlur();
            unsubscribeFocus?.();
        };
    }, [navigation, isContinuingToDirectDebit]);

    let displayedStatus = accountDisplayedStatus;
    if (shouldContinueToDirectDebit) {
        displayedStatus = CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED;
    } else if (!!awaitedPaymentInstrumentID && !isAwaitedPaymentInstrumentFailed && isWiseOnboardingStatusWaitingOnAdmin(accountDisplayedStatus)) {
        displayedStatus = CONST.WISE.ONBOARDING_STATUS.IN_REVIEW;
    }

    // The page drops the hosted page's outcome from the URL once applied, so it keeps the last one to show an error until Wise sends a new outcome
    const [lastEmbeddedFlowStatus, setLastEmbeddedFlowStatus] = useState(embeddedFlowStatus);
    if (embeddedFlowStatus && embeddedFlowStatus !== lastEmbeddedFlowStatus) {
        setLastEmbeddedFlowStatus(embeddedFlowStatus);
    }

    // The page stays mounted, so an outcome left over once the onboarding stops asking for the form would hide a later request for more info behind its error
    if (!embeddedFlowStatus && lastEmbeddedFlowStatus && displayedStatus !== CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED) {
        setLastEmbeddedFlowStatus(undefined);
    }

    const {translate} = useLocalize();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isWiseReimbursementsBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.WISE_REIMBURSEMENTS);

    // The flow is finished on our side, so leaving it skips the intro and lands on the screen that opened the flow instead of reopening the form
    const goBackToEntryPoint = () => Navigation.goBack(entryPath);

    // The intro is the screen underneath, so Android's back takes the header's step instead of popping to it
    useAndroidBackButtonHandler(() => {
        goBackToEntryPoint();
        return true;
    });

    // Close the page instead of showing "not found" when the user lacks the beta. Wait for betas to load first, since undefined means they are still loading
    useEffect(() => {
        if (isWiseReimbursementsBetaEnabled !== false) {
            return;
        }
        goBackToEntryPoint();
    }, [isWiseReimbursementsBetaEnabled, goBackToEntryPoint]);

    // Before the navigator is ready, the params can outlast a status change, such as an update the app missed replaying, so the effect waits for them to go
    const hasAppliedRedirectRef = useRef(false);

    // Wise reloads the app here with how its hosted page ended, so the page applies it once and drops it from the URL, which keeps a reload from applying it again
    useEffect(() => {
        if (!embeddedFlowStatus) {
            hasAppliedRedirectRef.current = false;
            return;
        }
        if (!hasBankAccount || hasAppliedRedirectRef.current) {
            return;
        }
        hasAppliedRedirectRef.current = true;
        const isSuccess = embeddedFlowStatus === CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_SUCCESS;

        // Wise names the instrument the admin authorized only in this redirect, so the server learns of it from here. Wise's direct-debit page follows its KYC form, so the
        // redirect also comes while the status still asks for the admin's answers
        if (isSuccess && paymentInstrumentID && isOnboardingOpen) {
            setWisePaymentInstrument(bankAccountID, paymentInstrumentID);
        }

        // Wise sends the instrument's ID only once, so dropping it leaves a trace for when the server never learns of an authorization
        if (isSuccess && paymentInstrumentID && !isOnboardingOpen) {
            Log.warn('Dropped the Wise payment instrument from a redirect, since the onboarding is not open', {bankAccountID, onboardingStatus});
        }

        // A redirect without an instrument comes from a KYC form that had no direct-debit page to end on, or from a direct-debit page that failed to name it, which the redirect
        // can't tell apart, so a status waiting on the authorization keeps its prompt. Only an onboarding still waiting for the KYC form takes its outcome, so an old redirect
        // does not overwrite a status the server sent since. A form the server sends on to the direct-debit page leaves the account waiting on that authorization, so an admin
        // who closes Wise's page without it is asked again instead of told the account is in review
        if (isSuccess && !paymentInstrumentID && onboardingStatus === CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED) {
            setOptimisticWiseOnboardingStatus(
                bankAccountID,
                shouldRedirectContinueToDirectDebit ? CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED : CONST.WISE.ONBOARDING_STATUS.IN_REVIEW,
            );
        }
        // The screen's own navigation reaches the route even on a cold start, when the navigators above it are not listening yet
        navigation.setParams({status: undefined, paymentInstrumentId: undefined, continueToDirectDebit: undefined});
    }, [embeddedFlowStatus, paymentInstrumentID, shouldRedirectContinueToDirectDebit, hasBankAccount, onboardingStatus, isOnboardingOpen, bankAccountID, navigation]);

    // On a cold direct link the account list can be empty until the payment-method fetch finishes, so wait for it before judging the account
    const isWaitingForBankAccount = !hasBankAccount && !!isLoadingPaymentMethods;

    if (isWaitingForBankAccount || !isWiseReimbursementsBetaEnabled) {
        return <FullScreenLoadingIndicator shouldUseGoBackButton />;
    }

    // Wallet and Home open this page without the intro on the stack, so the path is built over the entry screen instead of read from the stack
    const statusPath = getWiseOnboardingStatusRoute(bankAccountID, entryPath);

    let title: TranslationPaths;
    let content: ReactNode;
    switch (displayedStatus) {
        case CONST.WISE.ONBOARDING_STATUS.ACTION_REQUIRED:
            // Only an onboarding still waiting for the form shows the error, so an old redirect does not hide a status the server sent since
            if (lastEmbeddedFlowStatus === CONST.WISE.KYC_REVIEW_REDIRECT_STATUS_ERROR) {
                title = 'walletPage.wiseOnboarding.kycReviewError.title';
                content = (
                    <KYCReviewErrorContent
                        bankAccountID={bankAccountID}
                        statusPath={statusPath}
                    />
                );
                break;
            }
            title = 'walletPage.wiseOnboarding.moreInfoNeeded.headerTitle';
            content = (
                <MoreInfoNeededContent
                    bankAccountID={bankAccountID}
                    statusPath={statusPath}
                />
            );
            break;
        case CONST.WISE.ONBOARDING_STATUS.DIRECT_DEBIT_REQUIRED:
            title = 'walletPage.wiseOnboarding.directDebitRequired.headerTitle';
            content = (
                <DirectDebitRequiredContent
                    // A redirect that continues here while the prompt already shows still opens Wise's page
                    key={shouldContinueToDirectDebit ? 'continuing' : 'prompting'}
                    bankAccountID={bankAccountID}
                    statusPath={statusPath}
                    shouldOpenWisePageOnMount={shouldContinueToDirectDebit}
                />
            );
            break;
        case CONST.WISE.ONBOARDING_STATUS.APPROVED:
            title = 'walletPage.wiseOnboarding.approved.title';
            content = <ApprovedContent onDone={goBackToEntryPoint} />;
            break;
        case CONST.WISE.ONBOARDING_STATUS.NOT_APPROVED:
            title = 'walletPage.wiseOnboarding.rejected.title';
            content = <RejectedContent onDone={goBackToEntryPoint} />;
            break;
        default:
            // A business without a status reaches this page only by a link, so it shows the review like right after the form
            title = 'walletPage.wiseOnboarding.inReview.title';
            content = <InReviewContent onDone={goBackToEntryPoint} />;
    }

    return (
        <ScreenWrapper
            testID="WiseOnboardingStatusPage"
            includeSafeAreaPaddingBottom
        >
            <FullPageNotFoundView
                shouldShow={!hasBankAccount}
                onBackButtonPress={goBackToEntryPoint}
            >
                <Header>
                    <Header.BackButton onPress={goBackToEntryPoint} />
                    <Header.Title title={translate(title)} />
                </Header>
                {content}
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export default WiseOnboardingStatusPage;
