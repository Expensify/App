import OnboardingHeader from '@components/OnboardingHeader';
import OnboardingMergingAccountBlockedView from '@components/OnboardingMergingAccountBlockedView';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';
import ValidateCodeForm from '@components/ValidateCodeActionModal/ValidateCodeForm';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useContinueJoinWorkspaceOnboarding from '@hooks/useContinueJoinWorkspaceOnboarding';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLocalize from '@hooks/useLocalize';
import useOnboardingIntent from '@hooks/useOnboardingIntent';
import useOnboardingTaskInformation from '@hooks/useOnboardingTaskInformation';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useReturnToOriginReport from '@hooks/useReturnToOriginReport';
import useThemeStyles from '@hooks/useThemeStyles';

import AccountUtils from '@libs/AccountUtils';
import {openAppWithRefreshID} from '@libs/actions/App';
import {openOldDotLink} from '@libs/actions/Link';
import {
    clearOnboardingMergeAccountBlocked,
    completeOnboardingAfterAccountMerge,
    createJoinWorkspaceOnboardingContent,
    setOnboardingErrorMessage,
    setOnboardingMergeAccountStepValue,
    updateOnboardingValuesAndNavigation,
} from '@libs/actions/Welcome';
import getShouldSkipOnboardingAfterMerge from '@libs/getShouldSkipOnboardingAfterMerge';
import {getEmailDomain} from '@libs/LoginUtils';
import {exitOnboardingAfterAccountMerge} from '@libs/navigateAfterOnboarding';
import Navigation from '@libs/Navigation/Navigation';
import {getValidateEmailTaskDescription} from '@libs/ReportUtils';
import {expensifyLoginsSelector, isCurrentUserValidated} from '@libs/UserUtils';

import {setDisableDismissOnEscape} from '@userActions/Modal';
import {getAccessiblePolicies} from '@userActions/Policy/Policy';
import {MergeIntoAccountAndLogin} from '@userActions/Session';
import {completeTask, completeTaskAfterSuccessfulSideEffect, editTask} from '@userActions/Task';
import {resendValidateCode} from '@userActions/User';
import {setAccountMergeHandlingOnboardingExit} from '@userActions/Welcome/OnboardingFlow';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {Onboarding} from '@src/types/onyx';

import {useIsFocused} from '@react-navigation/native';
import {hasCompletedGuidedSetupFlowSelector} from '@selectors/Onboarding';
import {CONST as COMMON_CONST} from 'expensify-common';
import React, {useEffect, useEffectEvent, useRef, useState} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {BaseOnboardingWorkEmailValidationProps} from './types';

type AccountMergeResult = Awaited<ReturnType<typeof MergeIntoAccountAndLogin>>;
type PendingAccountMerge = AccountMergeResult & {sourceAccountID: number | undefined};

function isMergedAccountActive(activeAccountID: number | undefined, mergeResult: PendingAccountMerge) {
    if (!activeAccountID || !Number.isSafeInteger(activeAccountID) || activeAccountID <= 0) {
        return false;
    }
    // If a merge response omits SESSION, this onboarding merge still signs into the existing work account,
    // so never accept the source account as ready merely because an offline OpenApp promise resolved.
    return mergeResult.destinationAccountID ? activeAccountID === mergeResult.destinationAccountID : !!mergeResult.sourceAccountID && activeAccountID !== mergeResult.sourceAccountID;
}

function BaseOnboardingWorkEmailValidation({shouldUseNativeStyles, route}: BaseOnboardingWorkEmailValidationProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const [account] = useOnyx(ONYXKEYS.ACCOUNT);
    const [session] = useOnyx(ONYXKEYS.SESSION);
    const [isLoadingApp] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [appDataRefreshID] = useOnyx(ONYXKEYS.APP_DATA_REFRESH_ID);
    const [hasNonPersonalPolicy] = useOnyx(ONYXKEYS.HAS_NON_PERSONAL_POLICY);
    const [loginList] = useOnyx(ONYXKEYS.LOGINS, {selector: expensifyLoginsSelector});
    const [onboardingEmail] = useOnyx(ONYXKEYS.FORMS.ONBOARDING_WORK_EMAIL_FORM);
    const workEmail = onboardingEmail?.onboardingWorkEmail;

    const {onboardingIsMediumOrLargerScreenWidth} = useResponsiveLayout();
    const [onboardingValues] = useOnyx(ONYXKEYS.NVP_ONBOARDING);
    const isJoinWorkspaceTaskRoute = route.params?.isJoinWorkspaceTask === 'true';
    const onboardingIntent = useOnboardingIntent({isJoinWorkspaceTask: isJoinWorkspaceTaskRoute});
    const isConciergeTaskFlow = onboardingIntent === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE && hasCompletedGuidedSetupFlowSelector(onboardingValues) && isJoinWorkspaceTaskRoute;
    const isCurrentPrimaryValidated = isCurrentUserValidated(loginList, session?.email) || (!!account?.validated && !loginList?.[session?.email ?? '']);
    const returnToOriginReport = useReturnToOriginReport(route.params?.reportID);
    const {
        taskReport: addWorkEmailTaskReport,
        taskParentReport: addWorkEmailTaskParentReport,
        hasOutstandingChildTask: addWorkEmailTaskHasOutstandingChildTask,
        parentReportAction: addWorkEmailTaskParentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.ADD_WORK_EMAIL);
    const {
        taskReport: validateEmailTaskReport,
        taskParentReport: validateEmailTaskParentReport,
        hasOutstandingChildTask: validateEmailTaskHasOutstandingChildTask,
        parentReportAction: validateEmailTaskParentReportAction,
    } = useOnboardingTaskInformation(CONST.ONBOARDING_TASK_TYPE.VALIDATE_EMAIL);
    const createdValidateEmailTaskReportID = useRef<string | undefined>(undefined);
    const [isSubmittingAccountMerge, setIsSubmittingAccountMerge] = useState(false);
    const hasHandledAccountMerge = useRef(false);
    const [mergedAccountResult, setMergedAccountResult] = useState<PendingAccountMerge>();
    // Preserve the source Concierge task context while subscriptions switch to the destination account.
    const completeMergeNavigation = useRef<((result: AccountMergeResult, destinationOnboarding: Partial<Onboarding> | undefined, shouldSkip: boolean) => Promise<void>) | undefined>(
        undefined,
    );
    const shouldContinueAfterAccountMerge = useRef(false);
    const delegateAccountID = useDelegateAccountID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [conciergeChat] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${conciergeReportID}`);
    const [onboardingPersonalDetails] = useOnyx(ONYXKEYS.FORMS.ONBOARDING_PERSONAL_DETAILS_FORM);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [reportNameValuePairs] = useOnyx(ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS);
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
    const isVsb = onboardingValues && 'signupQualifier' in onboardingValues && onboardingValues.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB;
    const isSmb = onboardingValues?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB;
    const [onboardingErrorMessage] = useOnyx(ONYXKEYS.ONBOARDING_ERROR_MESSAGE_TRANSLATION_KEY);
    // Only a successful OpenApp of the work account writes this ID. A ReconnectApp of the personal account writes its own, and
    // OpenApp clears IS_LOADING_APP even when it fails, so without this ID the work account's memberships may be missing and
    // deciding the next screen could send a workspace member through onboarding.
    const hasLoadedMergedAccount = !!mergedAccountResult?.appDataRefreshID && appDataRefreshID === mergedAccountResult.appDataRefreshID;
    const hasFailedToLoadMergedAccount =
        !!mergedAccountResult?.didMerge && isLoadingApp === false && !hasLoadedMergedAccount && isMergedAccountActive(session?.accountID, mergedAccountResult);
    const isValidateCodeFormSubmitting = (isSubmittingAccountMerge && !hasFailedToLoadMergedAccount) || AccountUtils.isValidateCodeFormSubmitting(account);
    const validateErrorMessage = onboardingErrorMessage ?? (hasFailedToLoadMergedAccount ? 'common.genericErrorMessage' : undefined);
    const isFocused = useIsFocused();

    useEffect(() => {
        return () => {
            shouldContinueAfterAccountMerge.current = false;
            setAccountMergeHandlingOnboardingExit(false);
        };
    }, []);

    useEffect(() => {
        if (
            !isConciergeTaskFlow ||
            !isCurrentPrimaryValidated ||
            onboardingValues?.isMergingAccountBlocked ||
            isSubmittingAccountMerge ||
            hasHandledAccountMerge.current ||
            mergedAccountResult
        ) {
            return;
        }

        Navigation.navigate(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});
    }, [isConciergeTaskFlow, isCurrentPrimaryValidated, onboardingValues?.isMergingAccountBlocked, isSubmittingAccountMerge, mergedAccountResult]);

    const continueOnboarding = (values: Partial<Onboarding> | undefined = onboardingValues) => {
        // Once we verify that shouldValidate is false, we need to force replace the screen
        // so that we don't navigate back on back button press
        if (values?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.VSB || values?.signupQualifier === CONST.ONBOARDING_SIGNUP_QUALIFIERS.SMB) {
            Navigation.navigate(ROUTES.ONBOARDING_EMPLOYEES.getRoute(), {
                forceReplace: true,
            });
            return;
        }

        if (!values?.isMergeAccountStepSkipped) {
            Navigation.navigate(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, isConciergeTaskFlow, isConciergeTaskFlow), {
                forceReplace: true,
            });
            return;
        }

        if (onboardingIntent === CONST.ONBOARDING_CHOICES.JOIN_WORKSPACE) {
            continueJoinWorkspaceOnboarding({forceReplace: true});
            return;
        }

        Navigation.navigate(ROUTES.ONBOARDING_PURPOSE.getRoute(), {
            forceReplace: true,
        });
    };
    const continueOnboardingFromEffect = useEffectEvent(continueOnboarding);

    useEffect(() => {
        // Server updates can publish the completion marker before destination initialization finishes.
        // Submitted merges wait for subscribed destination data; this effect still handles skipping the step.
        if (
            onboardingValues?.isMergeAccountStepCompleted === undefined ||
            onboardingValues?.isMergingAccountBlocked ||
            isSubmittingAccountMerge ||
            hasHandledAccountMerge.current ||
            mergedAccountResult
        ) {
            return;
        }
        setOnboardingErrorMessage(null);
        if (onboardingValues?.shouldRedirectToClassicAfterMerge) {
            openOldDotLink(CONST.OLDDOT_URLS.INBOX, true);
            return;
        }
        continueOnboardingFromEffect();
    }, [
        onboardingValues?.isMergeAccountStepCompleted,
        onboardingValues?.isMergingAccountBlocked,
        onboardingValues?.shouldRedirectToClassicAfterMerge,
        onboardingValues?.isMergeAccountStepSkipped,
        isVsb,
        isSmb,
        isFocused,
        isConciergeTaskFlow,
        onboardingIntent,
        isSubmittingAccountMerge,
        mergedAccountResult,
    ]);

    useEffect(() => {
        if (
            !mergedAccountResult?.didMerge ||
            !isSubmittingAccountMerge ||
            hasHandledAccountMerge.current ||
            isLoadingApp !== false ||
            !hasLoadedMergedAccount ||
            !completeMergeNavigation.current ||
            !isMergedAccountActive(session?.accountID, mergedAccountResult)
        ) {
            return;
        }

        hasHandledAccountMerge.current = true;
        const shouldSkip = getShouldSkipOnboardingAfterMerge(onboardingValues, introSelected, hasNonPersonalPolicy);
        completeMergeNavigation
            .current(mergedAccountResult, onboardingValues, shouldSkip)
            .then(() => {
                shouldContinueAfterAccountMerge.current = false;
            })
            .catch(() => {
                if (!shouldContinueAfterAccountMerge.current) {
                    return;
                }
                shouldContinueAfterAccountMerge.current = false;
                hasHandledAccountMerge.current = false;
                setIsSubmittingAccountMerge(false);
                setOnboardingErrorMessage('common.genericErrorMessage');
            });
    }, [mergedAccountResult, isSubmittingAccountMerge, isLoadingApp, hasLoadedMergedAccount, session?.accountID, onboardingValues, introSelected, hasNonPersonalPolicy]);

    const handleBackPress = () => {
        // The merge request cannot be cancelled. Leaving mid-flight lets the work email screen consume the success
        // and route through PRIVATE_DOMAIN instead of Join a workspace. After the merge, going back would restart onboarding
        // before the work account's memberships load, so only retrying the load is allowed.
        if (isValidateCodeFormSubmitting || mergedAccountResult?.didMerge) {
            return true;
        }
        updateOnboardingValuesAndNavigation(onboardingValues);
        return true;
    };

    // The work email screen force-replaces itself with this one, so Android's system Back would otherwise pop the whole
    // onboarding modal while `shouldValidate` is still set. Run the same handler as the header Back button.
    useAndroidBackButtonHandler(handleBackPress);

    const sendValidateCode = async () => {
        if (isValidateCodeFormSubmitting) {
            return;
        }
        const credentials = await Onyx.get(ONYXKEYS.CREDENTIALS);
        if (!credentials?.login) {
            return;
        }
        resendValidateCode({reasonCode: COMMON_CONST.VALIDATE_CODE_REASONS.MERGE_ACCOUNT}, credentials.login);
    };

    const closeOnboardingForClassic = () => {
        // Native opens Classic without unmounting NewDot, so close the code screen before handing off.
        setIsSubmittingAccountMerge(false);
        setDisableDismissOnEscape(false);
        Navigation.dismissModal({afterTransition: () => openOldDotLink(CONST.OLDDOT_URLS.INBOX, true)});
    };

    const validateAccountAndMerge = (validateCode: string) => {
        if (isValidateCodeFormSubmitting || hasHandledAccountMerge.current) {
            return;
        }
        setOnboardingErrorMessage(null);
        setIsSubmittingAccountMerge(true);
        shouldContinueAfterAccountMerge.current = true;
        // After a successful merge, retry only navigation preparation, never the already-consumed validation code.
        if (mergedAccountResult) {
            // The work account is already signed in, so a failed load can be retried without asking for another code.
            if (hasFailedToLoadMergedAccount) {
                const {appDataRefreshID: retryAppDataRefreshID} = openAppWithRefreshID();
                setMergedAccountResult({...mergedAccountResult, appDataRefreshID: retryAppDataRefreshID});
            }
            return;
        }
        // The work account can arrive already onboarded, and this screen still has to finish the merge, such as the Classic handoff.
        setAccountMergeHandlingOnboardingExit(true);
        completeMergeNavigation.current = async (result, destinationOnboarding, shouldSkip) => {
            const {didMerge, shouldRedirectToClassicAfterMerge, conciergeReportID: mergedConciergeReportID} = result;
            if (!didMerge) {
                return;
            }

            if (!isConciergeTaskFlow) {
                if (shouldRedirectToClassicAfterMerge) {
                    closeOnboardingForClassic();
                } else if (shouldSkip) {
                    await completeOnboardingAfterAccountMerge();
                    if (!shouldContinueAfterAccountMerge.current) {
                        return;
                    }
                    exitOnboardingAfterAccountMerge();
                } else {
                    continueOnboarding({...destinationOnboarding, isMergeAccountStepSkipped: false});
                }
                return;
            }

            await completeTaskAfterSuccessfulSideEffect(
                addWorkEmailTaskReport,
                addWorkEmailTaskParentReport?.hasOutstandingChildTask ?? false,
                addWorkEmailTaskHasOutstandingChildTask,
                addWorkEmailTaskParentReportAction,
                onboardingEmail?.completedTaskReportActionID,
                mergedConciergeReportID,
            );
            if (!shouldContinueAfterAccountMerge.current) {
                return;
            }

            // MergeIntoAccountAndLogin completes the original Add Work Email task. This request completes the
            // separate Validate Email task that reopened the merge-code screen.
            completeTask(
                validateEmailTaskReport,
                validateEmailTaskParentReport?.hasOutstandingChildTask ?? false,
                validateEmailTaskHasOutstandingChildTask,
                validateEmailTaskParentReportAction,
                undefined,
                undefined,
                true,
                true,
                CONST.ACCOUNT_ID.CONCIERGE,
            );
            if (shouldRedirectToClassicAfterMerge) {
                closeOnboardingForClassic();
                return;
            }
            getAccessiblePolicies();
            Navigation.navigate(ROUTES.ONBOARDING_WORKSPACES.getRoute(undefined, true, true), {forceReplace: true});
        };
        MergeIntoAccountAndLogin(workEmail, validateCode, session?.accountID, onboardingEmail?.completedTaskReportActionID)
            .then((result) => {
                if (!shouldContinueAfterAccountMerge.current) {
                    return;
                }
                if (!result.didMerge) {
                    shouldContinueAfterAccountMerge.current = false;
                    setAccountMergeHandlingOnboardingExit(false);
                    setIsSubmittingAccountMerge(false);
                    return;
                }
                setMergedAccountResult({...result, sourceAccountID: session?.accountID});
            })
            .catch(() => {
                if (!shouldContinueAfterAccountMerge.current) {
                    return;
                }
                shouldContinueAfterAccountMerge.current = false;
                setAccountMergeHandlingOnboardingExit(false);
                setIsSubmittingAccountMerge(false);
                setOnboardingErrorMessage('common.genericErrorMessage');
            });
    };

    const handleConciergeTaskExit = () => {
        if (isValidateCodeFormSubmitting) {
            return;
        }
        shouldContinueAfterAccountMerge.current = false;
        setOnboardingErrorMessage(null);
        if (!isConciergeTaskFlow) {
            return;
        }
        setDisableDismissOnEscape(false);
        if (onboardingValues?.isMergingAccountBlocked) {
            clearOnboardingMergeAccountBlocked();
            returnToOriginReport();
            return;
        }
        const taskWorkEmail = workEmail ?? '';
        if (validateEmailTaskReport) {
            editTask(validateEmailTaskReport, {description: getValidateEmailTaskDescription(taskWorkEmail, validateEmailTaskReport.parentReportID, true)}, delegateAccountID);
        }
        const validateEmailTaskReportID =
            validateEmailTaskReport?.reportID ??
            createdValidateEmailTaskReportID.current ??
            createJoinWorkspaceOnboardingContent('validateEmail', getEmailDomain(taskWorkEmail), taskWorkEmail, conciergeChat, delegateAccountID, true);
        createdValidateEmailTaskReportID.current = validateEmailTaskReportID;
        if (validateEmailTaskReportID) {
            Navigation.dismissModal({
                afterTransition: () => Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(validateEmailTaskReportID)),
            });
            return;
        }
        returnToOriginReport();
    };

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom
            testID="BaseOnboardingWorkEmailValidation"
            style={[styles.defaultModalContainer, shouldUseNativeStyles && styles.pt8]}
        >
            <OnboardingHeader
                shouldShowBackButton={!isConciergeTaskFlow && !onboardingValues?.isMergingAccountBlocked && !mergedAccountResult?.didMerge}
                onBackButtonPress={handleBackPress}
                shouldShowCloseButton={isConciergeTaskFlow}
                onCloseButtonPress={handleConciergeTaskExit}
            />
            {onboardingValues?.isMergingAccountBlocked ? (
                <View style={[styles.flex1, onboardingIsMediumOrLargerScreenWidth && styles.mt5, onboardingIsMediumOrLargerScreenWidth ? styles.mh8 : styles.mh5]}>
                    <OnboardingMergingAccountBlockedView
                        workEmail={workEmail}
                        isVsb={isVsb}
                        onConfirm={isConciergeTaskFlow ? handleConciergeTaskExit : undefined}
                    />
                </View>
            ) : (
                <View style={[styles.flex1, onboardingIsMediumOrLargerScreenWidth && styles.mt5, onboardingIsMediumOrLargerScreenWidth ? styles.mh8 : styles.mh5]}>
                    <Text
                        style={styles.textHeadlineH1}
                        accessibilityRole={CONST.ROLE.HEADER}
                    >
                        {translate('onboarding.workEmailValidation.title')}
                    </Text>
                    <Text style={[styles.textNormal, styles.colorMuted, styles.textAlignLeft, styles.mt5]}>{translate('onboarding.workEmailValidation.securityCodeSent', workEmail)}</Text>
                    <ValidateCodeForm
                        handleSubmitForm={validateAccountAndMerge}
                        sendValidateCode={sendValidateCode}
                        validateCodeActionErrorField="mergeIntoAccountAndLogIn"
                        clearError={() => setOnboardingErrorMessage(null)}
                        buttonStyles={[styles.flex2, styles.justifyContentEnd, styles.mb5]}
                        shouldShowSkipButton
                        handleSkipButtonPress={() => {
                            if (isValidateCodeFormSubmitting) {
                                return;
                            }
                            // A prior merge succeeded but loading the work account or local completion failed. Skip retries
                            // only that step using the cached result, without resubmitting the consumed validation code.
                            if (mergedAccountResult) {
                                validateAccountAndMerge('');
                                return;
                            }
                            if (isConciergeTaskFlow) {
                                handleConciergeTaskExit();
                                return;
                            }
                            setOnboardingErrorMessage(null);
                            setOnboardingMergeAccountStepValue(true, true);
                        }}
                        isLoading={isValidateCodeFormSubmitting}
                        validateError={validateErrorMessage ? {invalidCodeError: translate(validateErrorMessage)} : undefined}
                    />
                </View>
            )}
        </ScreenWrapper>
    );
}

export default BaseOnboardingWorkEmailValidation;
