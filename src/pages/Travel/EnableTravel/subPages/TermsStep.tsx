import ActivityIndicator from '@components/ActivityIndicator';
import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import CheckboxWithLabel from '@components/CheckboxWithLabel';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import {ModalActions} from '@components/Modal/Global/ModalContext';
import RenderHTML from '@components/RenderHTML';
import Text from '@components/Text';

import useConfirmModal from '@hooks/useConfirmModal';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {addComment} from '@libs/actions/Report';
import {acceptSpotnanaTerms, cleanupTravelProvisioningSession} from '@libs/actions/Travel';
import {getLatestErrorMessage} from '@libs/ErrorUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {openTravelDotLink} from '@libs/openTravelDotLink';

import type {EnableTravelSubPageProps} from '@pages/Travel/EnableTravel/types';

import colors from '@styles/theme/colors';

import CONFIG from '@src/CONFIG';
import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';

import {useIsFocused} from '@react-navigation/native';
import {Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';
import {ScrollView} from 'react-native-gesture-handler';

/** Safely reads the provisioning error code from an onyxData update value without asserting its type. */
function getProvisioningErrorCode(value: unknown): string | undefined {
    if (typeof value !== 'object' || value === null || !('error' in value)) {
        return undefined;
    }
    const {error} = value;
    return typeof error === 'string' ? error : undefined;
}

function TermsStep({policyID, resolvedDomain, firstIncompletePrerequisitePageName, resetToPage}: EnableTravelSubPageProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {showConfirmModal, closeModal} = useConfirmModal();
    const StyleUtils = useStyleUtils();
    const illustrations = useMemoizedLazyIllustrations(['RocketDude']);
    const {isBetaEnabled} = usePermissions();
    const isBlockedFromSpotnanaTravel = isBetaEnabled(CONST.BETAS.PREVENT_SPOTNANA_TRAVEL);
    const [hasAcceptedTravelTerms, setHasAcceptedTravelTerms] = useState(false);
    const [travelProvisioning] = useOnyx(ONYXKEYS.TRAVEL_PROVISIONING);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [primaryLogin] = useOnyx(ONYXKEYS.ACCOUNT, {selector: (account) => account?.primaryLogin});
    const delegateAccountID = useDelegateAccountID();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();

    const errorMessage = getLatestErrorMessage(travelProvisioning);
    const isLoading = travelProvisioning?.isLoading;
    const domain = resolvedDomain === CONST.TRAVEL.DEFAULT_DOMAIN ? undefined : resolvedDomain;
    const {isOffline} = useNetwork();
    const isFocused = useIsFocused();

    // The status can't load offline, so the terms are shown instead of waiting for it
    const isLoadingTermsStatus = !!travelProvisioning?.isLoadingTermsStatus && !isOffline;

    // The server marks the workspace as provisioned before a submit ends, and the provisioning session is cleaned up right
    // after it. Both lose the domain, so remember the one the step relies on. Otherwise the terms would show up mid-submit.
    const [reliedOnDomain, setReliedOnDomain] = useState<string>();
    const [rejectedDomain, setRejectedDomain] = useState<string>();
    const [hasDomainSubmitFailed, setHasDomainSubmitFailed] = useState(false);
    const hasSubmittedForDomainRef = useRef(false);
    const domainToSubmit = domain ?? reliedOnDomain;

    // When an admin of the domain already accepted the terms, they aren't shown again. Offline, or when the server says
    // the domain didn't accept them, the admin accepts them here like anyone else.
    const isTermsAcceptedByDomain =
        !!domainToSubmit &&
        !isOffline &&
        !isBlockedFromSpotnanaTravel &&
        domainToSubmit !== rejectedDomain &&
        (domainToSubmit === reliedOnDomain || !!travelProvisioning?.domainsWithAcceptedTerms?.includes(domainToSubmit)) &&
        travelProvisioning?.error !== CONST.TRAVEL.PROVISIONING.ERROR_TERMS_NOT_ACCEPTED_FOR_DOMAIN;
    const canSubmitForDomain = isTermsAcceptedByDomain && !isLoadingTermsStatus && !firstIncompletePrerequisitePageName;

    if (canSubmitForDomain && domainToSubmit !== reliedOnDomain) {
        setReliedOnDomain(domainToSubmit);
    }

    const createTravelEnablementIssue = () => {
        if (!conciergeReportID) {
            return;
        }

        const message = translate('travel.verifyCompany.conciergeMessage', {domain: Str.extractEmailDomain(primaryLogin ?? '')});

        addComment({
            report: conciergeReport,
            notifyReportID: conciergeReportID,
            ancestors: [],
            text: message,
            timezoneParam: CONST.DEFAULT_TIME_ZONE,
            currentUserAccountID,
            delegateAccountID,
            conciergeReportID,
        });
        // Close the Book Travel RHP before navigating to the concierge report, or it stays underneath in the
        // stack and pressing back lands on a stale, already-submitted Terms screen instead of where the user
        // was before opening Book Travel.
        Navigation.closeRHPFlow();
        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(conciergeReportID));
    };

    const acceptTermsAndOpenTravelDot = () => {
        // subPage is URL-controlled, so a direct/deep link could reach Terms without having gone through every
        // required step (e.g. a missing legal name). Redirect to the first genuinely incomplete one instead of
        // calling the API with incomplete data.
        if (firstIncompletePrerequisitePageName) {
            resetToPage?.(firstIncompletePrerequisitePageName);
            return;
        }
        acceptSpotnanaTerms(domainToSubmit, policyID, travelProvisioning?.taxID, isTermsAcceptedByDomain)
            .then((response) => {
                // Extract the error code from onyxData - the backend sets errors in TRAVEL_PROVISIONING via onyxData
                const travelProvisioningData = response?.onyxData?.find((data) => data.key === ONYXKEYS.TRAVEL_PROVISIONING);
                const errorCode = getProvisioningErrorCode(travelProvisioningData?.value);
                if (errorCode === CONST.TRAVEL.PROVISIONING.ERROR_TERMS_NOT_ACCEPTED_FOR_DOMAIN) {
                    setRejectedDomain(domainToSubmit);
                }

                // Handle permission denied error
                if (errorCode === CONST.TRAVEL.PROVISIONING.ERROR_PERMISSION_DENIED && domain) {
                    Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.TRAVEL_DOMAIN_PERMISSION_INFO.getRoute(domain)));
                    cleanupTravelProvisioningSession();
                    return Promise.reject(new Error('Permission denied'));
                }

                // Handle verification required error - show modal and reject to close Safari window if open
                if (errorCode === CONST.TRAVEL.PROVISIONING.ERROR_ADDITIONAL_VERIFICATION_REQUIRED) {
                    // The modal communicates the error, so clear the provisioning error to avoid also showing it inline behind the modal
                    cleanupTravelProvisioningSession();
                    showConfirmModal({
                        title: translate('travel.verifyCompany.title'),
                        titleStyles: styles.textHeadlineH1,
                        titleContainerStyles: styles.mb2,
                        prompt: translate('travel.verifyCompany.message'),
                        promptStyles: styles.mb2,
                        confirmText: translate('travel.verifyCompany.confirmText'),
                        shouldShowCancelButton: false,
                        image: illustrations.RocketDude,
                        imageStyles: StyleUtils.getBackgroundColorStyle(colors.ice600),
                        // Disable browser history handling since we handle navigation ourselves
                        shouldHandleNavigationBack: false,
                        // Resolve on tap instead of waiting for the modal's own dismiss animation, so the RHP
                        // close below can start playing at the same time as the modal's dismissal instead of
                        // only after it finishes.
                        isConfirmLoading: false,
                    }).then((result) => {
                        // Only navigate to concierge on confirm, on backdrop just close modal (TermsStep stays visible)
                        if (result.action !== ModalActions.CONFIRM) {
                            return;
                        }
                        createTravelEnablementIssue();
                        closeModal();
                    });
                    return Promise.reject(new Error('Verification required'));
                }

                // Any other backend failure surfaces its error inline via the travelProvisioning Onyx key set by the backend
                if (response?.jsonCode !== 200) {
                    return Promise.reject(new Error('Request failed'));
                }

                // Handle success - open travel in-app webview on native, or in browser on web
                if (response?.spotnanaToken) {
                    Navigation.closeRHPFlow();
                    cleanupTravelProvisioningSession();
                    openTravelDotLink(policyID, undefined, response.spotnanaToken, response.isTestAccount ?? false);
                    return;
                }

                return Promise.reject(new Error('No token received'));
            })
            .catch(() => {
                // Errors are surfaced via TRAVEL_PROVISIONING in Onyx
                setHasDomainSubmitFailed(true);
            });
    };

    // There's nothing for the admin to do on this step when the domain already accepted the terms, so it enables Travel
    // as soon as it opens. Steps stay mounted under the ones opened from them, so only the visible one submits.
    useEffect(() => {
        if (!canSubmitForDomain || !isFocused || hasSubmittedForDomainRef.current) {
            return;
        }
        hasSubmittedForDomainRef.current = true;
        acceptTermsAndOpenTravelDot();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- the submit runs once, when the step first knows the domain accepted the terms
    }, [canSubmitForDomain, isFocused]);

    // When the automatic submit fails, or a direct link skipped a required step, the admin gets a button instead
    if (isLoadingTermsStatus || (canSubmitForDomain && !hasDomainSubmitFailed)) {
        return (
            <FullPageNotFoundView shouldShow={!CONFIG.IS_HYBRID_APP && isBlockedFromSpotnanaTravel}>
                <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            </FullPageNotFoundView>
        );
    }

    return (
        <FullPageNotFoundView shouldShow={!CONFIG.IS_HYBRID_APP && isBlockedFromSpotnanaTravel}>
            <ScrollView contentContainerStyle={[styles.flexGrow1, styles.ph5, styles.pb5]}>
                <View style={styles.flex1}>
                    {!isTermsAcceptedByDomain && (
                        <>
                            <Text style={styles.headerAnonymousFooter}>{`${translate('travel.termsAndConditions.title')}`}</Text>
                            <View style={[styles.renderHTML, styles.mt4]}>
                                <RenderHTML html={translate('travel.termsAndConditions.subtitle')} />
                            </View>
                            <CheckboxWithLabel
                                style={styles.mt6}
                                accessibilityLabel={translate('travel.termsAndConditions.label')}
                                value={hasAcceptedTravelTerms}
                                onInputChange={() => setHasAcceptedTravelTerms((prev) => !prev)}
                                label={translate('travel.termsAndConditions.label')}
                            />
                        </>
                    )}
                </View>
                <FormAlertWithSubmitButton
                    sentryLabel={CONST.SENTRY_LABEL.TRAVEL.ENABLE_TERMS_CONFIRM}
                    buttonText={isTermsAcceptedByDomain && hasDomainSubmitFailed ? translate('common.tryAgain') : translate('common.confirm')}
                    isDisabled={!isTermsAcceptedByDomain && !hasAcceptedTravelTerms}
                    onSubmit={acceptTermsAndOpenTravelDot}
                    message={errorMessage}
                    isAlertVisible={!!errorMessage}
                    containerStyles={[styles.mh0, styles.mt5]}
                    isLoading={isLoading}
                />
            </ScrollView>
        </FullPageNotFoundView>
    );
}

export default TermsStep;
