import AutoEmailLink from '@components/AutoEmailLink';
import Button from '@components/Button';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import type {FormOnyxValues} from '@components/Form/types';
import Icon from '@components/Icon';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import OnboardingHeader from '@components/OnboardingHeader';
import OnboardingMergingAccountBlockedView from '@components/OnboardingMergingAccountBlockedView';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import TextInput from '@components/TextInput';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useAutoFocusInput from '@hooks/useAutoFocusInput';
import useContinueJoinWorkspaceOnboarding from '@hooks/useContinueJoinWorkspaceOnboarding';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnboardingIntent from '@hooks/useOnboardingIntent';
import useOnboardingTaskInformation from '@hooks/useOnboardingTaskInformation';
import useOnyx from '@hooks/useOnyx';
import type {StartWithLoading} from '@hooks/usePressLoading';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useReturnToOriginReport from '@hooks/useReturnToOriginReport';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import {addErrorMessage} from '@libs/ErrorUtils';
import getOperatingSystem from '@libs/getOperatingSystem';
import Navigation from '@libs/Navigation/Navigation';
import {expensifyLoginsSelector, isCurrentUserValidated} from '@libs/UserUtils';

import {addWorkEmail} from '@userActions/Session';
import {
    addWorkEmailFormError,
    clearOnboardingMergeAccountBlocked,
    clearWorkEmailFormErrors,
    resetOnboardingWorkEmailValidation,
    setOnboardingErrorMessage,
    setOnboardingMergeAccountStepValue,
    setOnboardingMergingAccountBlocked,
    setOnboardingShouldValidate,
} from '@userActions/Welcome';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import Log from '@src/libs/Log';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/OnboardingWorkEmailForm';
import type {Account} from '@src/types/onyx';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {OnyxEntry} from 'react-native-onyx';

import {useIsFocused} from '@react-navigation/native';
import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import {PUBLIC_DOMAINS_SET, Str} from 'expensify-common';
import React, {useEffect, useRef, useState} from 'react';
import {View} from 'react-native';

import type {BaseOnboardingWorkEmailProps} from './types';

type Item = {
    icon: IconAsset;
    titleTranslationKey: TranslationPaths;
    shouldRenderEmail?: boolean;
};

const accountSelector = (account: OnyxEntry<Account>) => ({
    validated: account?.validated,
});

function BaseOnboardingWorkEmail({shouldUseNativeStyles, route}: BaseOnboardingWorkEmailProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['EnvelopeReceipt', 'Gears', 'Profile']);
    const [onboardingValues] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const hasOnboardingValues = !!onboardingValues;
    const hasCompletedGuidedSetupFlow = hasCompletedGuidedSetupFlowSelector(onboardingValues);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const sessionEmail = session?.email;
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {
        selector: expensifyLoginsSelector,
    });
    const [account] = useOnyx(ONYXKEYS.ACCOUNT, {selector: accountSelector});
    const isJoinWorkspaceTaskRoute = route.params?.isJoinWorkspaceTask === 'true';
    const [initialOriginReportID] = useState(() => Navigation.getFocusedReportId() ?? Navigation.getTopmostReportId());
    const originReportID = route.params?.reportID ?? initialOriginReportID;
    const onboardingIntent = useOnboardingIntent({isJoinWorkspaceTask: isJoinWorkspaceTaskRoute});
    const isJoiningCompanyWorkspace = onboardingIntent === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE;
    const {taskReport: addWorkEmailTaskReport} = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.ADD_WORK_EMAIL);
    const returnToOriginReport = useReturnToOriginReport(route.params?.reportID);
    const [onboardingPersonalDetails] = useOnyx(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
    const delegateAccountID = useDelegateAccountID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const continueJoinWorkspaceOnboarding = useContinueJoinWorkspaceOnboarding({
        session,
        loginList,
        onboardingValues,
        onboardingPersonalDetails,
        introSelected,
        conciergeReportID,
        conciergeChat,
        reportNameValuePairs,
        delegateAccountID,
    });
    const [formValue] = useOnyx(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM);
    const workEmail = formValue?.[INPUT_IDS.ONBOARDING_WORK_EMAIL];
    const [onboardingErrorMessageTranslationKey] = useOnyx(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY);
    const isVsb = onboardingValues && 'signupQualifier' in onboardingValues && onboardingValues.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB;
    const isSmb = onboardingValues?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB;
    const {onboardingIsMediumOrLargerScreenWidth} = useResponsiveLayout();
    const {inputCallbackRef} = useAutoFocusInput();
    const [shouldValidateOnChange, setShouldValidateOnChange] = useState(false);
    const [hasSubmittedWorkEmail, setHasSubmittedWorkEmail] = useState(false);
    const isFinishingWithoutEmail = useRef(false);
    const {isOffline} = useNetwork();
    const ICON_SIZE = 48;
    const operatingSystem = getOperatingSystem();
    const isFocused = useIsFocused();
    // AddWorkEmail can make an unvalidated work login primary while the account-level flag remains true. Fall back to
    // that flag only until the primary login itself has loaded into Onyx.
    const isCurrentPrimaryValidated = isCurrentUserValidated(loginList, sessionEmail) || (!!account?.validated && !loginList?.[sessionEmail ?? '']);
    const isConciergeTaskFlow = isJoiningCompanyWorkspace && hasCompletedGuidedSetupFlow && isJoinWorkspaceTaskRoute;
    const isCurrentPrimaryPublicDomain = PUBLIC_DOMAINS_SET.has(sessionEmail?.split('@').at(1)?.toLowerCase() ?? '');

    useEffect(() => {
        // The blocking view needs this explanation, so wait for onboarding to load before deciding it can be cleared.
        if (!hasOnboardingValues || onboardingValues?.isMergingAccountBlocked) {
            return;
        }
        if (isConciergeTaskFlow) {
            clearWorkEmailFormErrors();
        }
        setOnboardingErrorMessage(null);
    }, [hasOnboardingValues, isConciergeTaskFlow, onboardingValues?.isMergingAccountBlocked]);

    useEffect(() => {
        // A blocked merge must keep its explanation until the user confirms, even if the step is completed.
        if (!hasOnboardingValues || onboardingValues?.isMergingAccountBlocked) {
            return;
        }

        const navigateToNextStep = () => {
            if (isVsb || isSmb) {
                Navigation.navigate(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {
                    forceReplace: true,
                });
                return;
            }
            if (!onboardingValues?.isMergeAccountStepSkipped) {
                Navigation.navigate(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(), {
                    forceReplace: true,
                });
                return;
            }
            Navigation.navigate(ROUTES.ONBOARDING_PURPOSE.getRoute(), {
                forceReplace: true,
            });
        };

        // A Concierge task always opens the work-email form while the primary login is unvalidated, so the user can
        // replace a pending work email. Advancing to validation happens only after a submission in this modal session.
        if (isConciergeTaskFlow) {
            if (isCurrentPrimaryValidated && !isCurrentPrimaryPublicDomain) {
                Navigation.navigate(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});
                return;
            }

            // The task is still open, so show the form. Any shouldValidate left over from an earlier attempt is ignored
            // until this visit submits something, otherwise a stale value would skip straight past the form.
            if (!hasSubmittedWorkEmail) {
                return;
            }

            if (onboardingValues?.shouldValidate === undefined) {
                return;
            }

            // A code is needed to confirm the work email just submitted (an account already exists under that domain).
            if (onboardingValues?.shouldValidate) {
                Navigation.navigate(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(true, originReportID), {forceReplace: true});
                return;
            }

            // A newly added work email becomes the unvalidated primary login. Continue to the standard validation
            // screen instead of waiting for the asynchronous task-completion update.
            Navigation.navigate(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true, originReportID), {forceReplace: true});
            return;
        }

        if (isJoiningCompanyWorkspace) {
            if (!hasSubmittedWorkEmail || onboardingValues?.isMergingAccountBlocked || onboardingValues?.shouldValidate === undefined) {
                return;
            }
            if (onboardingValues.shouldValidate) {
                Navigation.navigate(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(), {forceReplace: true});
                return;
            }
            Navigation.navigate(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(ROUTES.ONBOARDING_WORK_EMAIL.getRoute()), {forceReplace: true});
            return;
        }

        // Outside the join-workspace flows above, a completed user only lands here when completion arrives while the flow
        // is already open. Leave them in place for the onboarding router to dismiss instead of moving them to the next step.
        if (hasCompletedGuidedSetupFlow) {
            return;
        }

        if (onboardingValues?.shouldValidate === undefined && onboardingValues?.isMergeAccountStepCompleted === undefined) {
            return;
        }
        setOnboardingErrorMessage(null);

        if (onboardingValues?.shouldValidate) {
            // Replace instead of push so this screen unmounts. Left mounted, its effect re-runs once the merge response
            // updates the account and pushes a second copy of the remaining flow.
            Navigation.navigate(ROUTES.ONBOARDING_WORK_EMAIL_VALIDATION.getRoute(), {forceReplace: true});
            return;
        }

        // A directly added work email becomes the unvalidated primary login, so validate it before looking up
        // joinable workspaces for its domain.
        navigateToNextStep();
    }, [
        isCurrentPrimaryValidated,
        isCurrentPrimaryPublicDomain,
        hasCompletedGuidedSetupFlow,
        onboardingValues?.shouldValidate,
        isVsb,
        isSmb,
        isFocused,
        isJoiningCompanyWorkspace,
        isConciergeTaskFlow,
        isJoinWorkspaceTaskRoute,
        originReportID,
        hasSubmittedWorkEmail,
        returnToOriginReport,
        onboardingValues?.isMergeAccountStepCompleted,
        onboardingValues?.isMergeAccountStepSkipped,
        onboardingValues?.isMergingAccountBlocked,
        hasOnboardingValues,
    ]);

    const submitWorkEmail = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM>) => {
        // The user pressed Skip first and this page is about to close, so the email must not be added
        if (isFinishingWithoutEmail.current) {
            return;
        }
        const submittedWorkEmail = values[INPUT_IDS.ONBOARDING_WORK_EMAIL].trim();
        const isCurrentUnvalidatedWorkEmail =
            isConciergeTaskFlow &&
            !isCurrentPrimaryValidated &&
            !!sessionEmail &&
            submittedWorkEmail.toLowerCase() === sessionEmail.toLowerCase() &&
            !PUBLIC_DOMAINS_SET.has(submittedWorkEmail.split('@').at(1)?.toLowerCase() ?? '');

        // The work email was already added in an earlier visit, so let the user resume its validation without
        // sending AddWorkEmail for the current primary login again.
        if (isCurrentUnvalidatedWorkEmail) {
            Navigation.navigate(ROUTES.ONBOARDING_PRIVATE_DOMAIN.getRoute(undefined, true, originReportID), {forceReplace: true});
            return;
        }

        // AddWorkEmail already made this the account's login, and resending it would merge the account into itself.
        if (sessionEmail && submittedWorkEmail.toLowerCase() === sessionEmail.toLowerCase()) {
            setHasSubmittedWorkEmail(true);
            setOnboardingShouldValidate(false);
            return;
        }

        // The form's onSubmit must stay synchronous, so chain off the Onyx write instead of awaiting it.
        resetOnboardingWorkEmailValidation(onboardingValues).then(() => {
            setHasSubmittedWorkEmail(true);
            addWorkEmail(submittedWorkEmail, addWorkEmailTaskReport);
        });
    };

    const skipWorkEmail = (event?: PressEvent, startWithLoading?: StartWithLoading) => {
        setOnboardingErrorMessage(null);

        // Reached from a task link, so skipping returns to wherever it was opened from
        // rather than continuing onboarding. goBack() falls through to Home here.
        if (isConciergeTaskFlow) {
            returnToOriginReport();
            return;
        }

        const skipStep = async () => {
            setOnboardingMergeAccountStepValue(true, true);

            // The user already picked an intent, so skipping continues to the last onboarding
            // step rather than returning them to the intent list they came from.
            if (isJoiningCompanyWorkspace) {
                // Finishing can fail, and then the page stays open and adding the email has to work
                isFinishingWithoutEmail.current = await continueJoinWorkspaceOnboarding();
            }
        };

        // Only finishing onboarding is slow. Without a saved name another step opens first, which is instant.
        const willFinishOnboarding = isJoiningCompanyWorkspace && !!onboardingPersonalDetails?.firstName?.trim();
        if (!startWithLoading || !willFinishOnboarding) {
            skipStep();
            return;
        }
        isFinishingWithoutEmail.current = true;
        return startWithLoading(skipStep);
    };

    const isBackButtonMessage = onboardingErrorMessageTranslationKey === 'onboarding.purpose.errorBackButton';

    // The back button message is about leaving onboarding, not about the email, so it never becomes a field error and never blocks the submit
    const workEmailErrorTranslationKey = onboardingErrorMessageTranslationKey && !isBackButtonMessage ? onboardingErrorMessageTranslationKey : undefined;

    useEffect(() => {
        if (!workEmailErrorTranslationKey) {
            clearWorkEmailFormErrors();
            return;
        }

        addWorkEmailFormError(translate(workEmailErrorTranslationKey));
    }, [workEmailErrorTranslationKey, translate]);

    const clearOnboardingErrorMessage = () => {
        if (!onboardingErrorMessageTranslationKey) {
            return;
        }
        setOnboardingErrorMessage(null);
    };

    const clearBackButtonMessage = () => {
        if (!isBackButtonMessage) {
            return;
        }
        setOnboardingErrorMessage(null);
    };

    const handleRegularJoinWorkspaceErrorConfirm = () => {
        setOnboardingErrorMessage(null);
        setOnboardingMergingAccountBlocked(false);
        Navigation.navigate(ROUTES.ONBOARDING_PURPOSE.getRoute(), {forceReplace: true});
    };

    const handleConciergeTaskErrorConfirm = () => {
        clearOnboardingMergeAccountBlocked();
        returnToOriginReport();
    };

    // The Concierge task flow returns to the task thread, the regular join flow restarts at the purpose step,
    // and every other flow leaves the blocked view without a confirm action.
    let handleMergingAccountBlockedConfirm: (() => void) | undefined;
    if (isConciergeTaskFlow) {
        handleMergingAccountBlockedConfirm = handleConciergeTaskErrorConfirm;
    } else if (isJoiningCompanyWorkspace) {
        handleMergingAccountBlockedConfirm = handleRegularJoinWorkspaceErrorConfirm;
    }

    // This screen normally opens onboarding, so there is nothing to go back to unless the intent list sent us here.
    // The intent stays saved across a cold start, so check it instead of the route index.
    const canGoBackToPurpose = isJoiningCompanyWorkspace && !isConciergeTaskFlow;

    const goBackToPurpose = () => {
        // Clear any work email error so the purpose screen doesn't render it without its translation params.
        clearOnboardingMergeAccountBlocked();
        // Pops to the intent list when it's in the stack, or replaces this screen with it, so the user stays in onboarding.
        Navigation.goBack(ROUTES.ONBOARDING_PURPOSE.getRoute());
    };

    const handleAndroidBackPress = () => {
        if (canGoBackToPurpose) {
            goBackToPurpose();
            return true;
        }

        // Otherwise there is no earlier step, so keep the press from closing onboarding and tell the user to finish setup.
        setOnboardingErrorMessage('onboarding.purpose.errorBackButton');
        return true;
    };

    // Android's system back runs the same logic as the header back button.
    useAndroidBackButtonHandler(handleAndroidBackPress);

    const shouldRenderOfflineFeedback = (errorTranslation: string) => {
        if (
            errorTranslation !== 'onboarding.workEmail2FAError' &&
            errorTranslation !== 'onboarding.mergeBlockScreen.workAccountClosedSubtitle' &&
            errorTranslation !== 'onboarding.singleSignOnError'
        ) {
            return true;
        }
        return false;
    };

    const validate = (values: FormOnyxValues<typeof ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM>) => {
        if (!shouldValidateOnChange) {
            setShouldValidateOnChange(true);
        }
        const userEmail = values[INPUT_IDS.ONBOARDING_WORK_EMAIL].trim();

        const errors = {};
        const emailParts = userEmail.split('@');
        const domain = emailParts.at(1) ?? '';

        if ((!Str.isValidEmail(userEmail) || PUBLIC_DOMAINS_SET.has(domain.toLowerCase())) && !isOffline) {
            Log.hmmm('User is trying to add an invalid work email', {
                userEmail,
                domain,
            });
            const isSignupEmail = !!session?.email && userEmail.toLowerCase() === session.email.toLowerCase();
            addErrorMessage(
                errors,
                INPUT_IDS.ONBOARDING_WORK_EMAIL,
                translate(isSignupEmail ? 'onboarding.workEmailValidationError.sameAsSignupEmail' : 'onboarding.workEmailValidationError.publicEmail'),
            );
        }

        if (isOffline ?? false) {
            addErrorMessage(errors, INPUT_IDS.ONBOARDING_WORK_EMAIL, translate('onboarding.workEmailValidationError.offline'));
        }

        return errors;
    };

    const section: Item[] = [
        {
            icon: illustrations.EnvelopeReceipt,
            titleTranslationKey: 'onboarding.workEmail.explanationModal.descriptionOne',
            shouldRenderEmail: true,
        },
        {
            icon: illustrations.Profile,
            titleTranslationKey: 'onboarding.workEmail.explanationModal.descriptionTwo',
        },
        {
            icon: illustrations.Gears,
            titleTranslationKey: 'onboarding.workEmail.explanationModal.descriptionThree',
        },
    ];

    return (
        <ScreenWrapper
            shouldEnableMaxHeight={!isMobileSafari()}
            shouldAvoidScrollOnVirtualViewport={!isMobileSafari()}
            includeSafeAreaPaddingBottom
            testID="BaseOnboardingWorkEmail"
            style={[styles.defaultModalContainer, shouldUseNativeStyles && styles.pt8]}
        >
            <OnboardingHeader
                shouldShowBackButton={canGoBackToPurpose}
                onBackButtonPress={goBackToPurpose}
                shouldShowCloseButton={isConciergeTaskFlow}
                onCloseButtonPress={onboardingValues?.isMergingAccountBlocked ? handleConciergeTaskErrorConfirm : returnToOriginReport}
            />
            {onboardingValues?.isMergingAccountBlocked ? (
                <View style={[styles.flex1, onboardingIsMediumOrLargerScreenWidth && styles.mt5, onboardingIsMediumOrLargerScreenWidth ? styles.mh8 : styles.mh5]}>
                    <OnboardingMergingAccountBlockedView
                        workEmail={workEmail}
                        isVsb={isVsb}
                        onConfirm={handleMergingAccountBlockedConfirm}
                    />
                </View>
            ) : (
                <FormProvider
                    style={[styles.flexGrow1, onboardingIsMediumOrLargerScreenWidth && styles.mt5, onboardingIsMediumOrLargerScreenWidth ? styles.mh8 : styles.mh5]}
                    formID={ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM}
                    validate={validate}
                    onBeforeSubmit={clearBackButtonMessage}
                    onSubmit={submitWorkEmail}
                    submitButtonText={translate('onboarding.workEmail.addWorkEmail')}
                    enabledWhenOffline
                    submitFlexEnabled
                    shouldValidateOnBlur={false}
                    shouldValidateOnChange={shouldValidateOnChange}
                    shouldTrimValues={false}
                    footerContent={
                        <OfflineWithFeedback
                            shouldDisplayErrorAbove
                            style={styles.mb3}
                            errors={
                                onboardingErrorMessageTranslationKey && shouldRenderOfflineFeedback(onboardingErrorMessageTranslationKey)
                                    ? {
                                          addWorkEmailError: translate(onboardingErrorMessageTranslationKey),
                                      }
                                    : undefined
                            }
                            errorRowStyles={[styles.mt2, styles.textWrap]}
                            onClose={() => setOnboardingErrorMessage(null)}
                        >
                            <Button
                                size={CONST.BUTTON_SIZE.LARGE}
                                testID="onboardingPrivateEmailSkipButton"
                                onPress={skipWorkEmail}
                                sentryLabel={CONST.SENTRY_LABEL.ONBOARDING.SKIP}
                            >
                                <Button.Text>{translate('common.skip')}</Button.Text>
                            </Button>
                        </OfflineWithFeedback>
                    }
                    shouldRenderFooterAboveSubmit
                    shouldHideFixErrorsAlert
                >
                    <View>
                        <View style={[onboardingIsMediumOrLargerScreenWidth ? styles.flexRow : styles.flexColumn, styles.mb3]}>
                            <Text
                                style={styles.textHeadlineH1}
                                accessibilityRole={CONST.ROLE.HEADER}
                            >
                                {translate('onboarding.workEmail.title')}
                            </Text>
                        </View>
                        <View style={styles.mb2}>
                            <Text style={[styles.textNormal, styles.colorMuted]}>{translate('onboarding.workEmail.subtitle')}</Text>
                        </View>
                        <View>
                            {section.map((item) => {
                                return (
                                    <View
                                        key={item.titleTranslationKey}
                                        style={[styles.mt2, styles.mb3]}
                                    >
                                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}>
                                            <Icon
                                                src={item.icon}
                                                height={ICON_SIZE}
                                                width={ICON_SIZE}
                                                additionalStyles={[styles.mr3]}
                                            />
                                            <View style={[styles.flexColumn, styles.flex1]}>
                                                {item.shouldRenderEmail ? (
                                                    <AutoEmailLink
                                                        style={[styles.textStrong, styles.lh20]}
                                                        text={translate(item.titleTranslationKey)}
                                                    />
                                                ) : (
                                                    <Text style={[styles.textStrong, styles.lh20]}>{translate(item.titleTranslationKey)}</Text>
                                                )}
                                            </View>
                                        </View>
                                    </View>
                                );
                            })}
                        </View>
                    </View>

                    <View style={[styles.mb4, styles.pt3]}>
                        <InputWrapper
                            InputComponent={TextInput}
                            // We do not want to auto-focus for mobile platforms
                            ref={operatingSystem !== CONST.OS.ANDROID && operatingSystem !== CONST.OS.IOS ? inputCallbackRef : undefined}
                            name="fname"
                            inputID={INPUT_IDS.ONBOARDING_WORK_EMAIL}
                            label={translate('common.workEmail')}
                            aria-label={translate('common.workEmail')}
                            role={CONST.ROLE.PRESENTATION}
                            defaultValue={workEmail ?? ''}
                            shouldSaveDraft
                            maxLength={CONST.LOGIN_CHARACTER_LIMIT}
                            spellCheck={false}
                            autoComplete="email"
                            onValueChange={clearOnboardingErrorMessage}
                        />
                    </View>
                </FormProvider>
            )}
        </ScreenWrapper>
    );
}

export default BaseOnboardingWorkEmail;
