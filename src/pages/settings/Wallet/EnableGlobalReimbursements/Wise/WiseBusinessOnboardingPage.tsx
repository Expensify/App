import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import DynamicFormFlow from '@components/DynamicForm';
import type {DynamicFormValues} from '@components/DynamicForm/types';
import {getVisibleContent} from '@components/DynamicForm/utils/getVisibleFields';
import {getAllFields, getPages} from '@components/DynamicForm/utils/paginate';
import toDynamicFormValues from '@components/DynamicForm/utils/toDynamicFormValues';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import Header from '@components/Header';
import ScreenWrapper from '@components/ScreenWrapper';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import useWiseOnboardingSaveStatus from '@hooks/useWiseOnboardingSaveStatus';

import {isBankAccountEligibleForGlobalReimbursements, isWiseOnboardingSubmitted} from '@libs/BankAccountUtils';
import {getSavedFileAnswers, getSourceOfWealthEntries} from '@libs/getWiseOnboardingPageParams';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import {isWiseGlobalReimbursementsIntroPath} from '@libs/Navigation/helpers/enableGlobalReimbursementsNavigationUtils';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import Navigation from '@navigation/Navigation';
import type {SettingsNavigatorParamList} from '@navigation/types';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import {hideBankAccountErrors, openReimbursementAccountPage} from '@userActions/BankAccounts';
import {clearSensitiveAnswers, saveDraftAnswers} from '@userActions/DynamicForm';
import {clearDraftValues} from '@userActions/FormActions';
import saveWiseOnboardingPage, {clearWiseOnboardingUnsavedPages, markWiseOnboardingPageLeftOffline} from '@userActions/WiseOnboarding';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {DynamicFormPage, ReimbursementAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {deepEqual} from 'fast-equals';
import pick from 'lodash/pick';
import React, {useEffect, useEffectEvent, useState} from 'react';

import {getKeptSourceOfFunds, SOURCE_OF_FUNDS_PAGE_KEY} from './forms/requirements/sourceOfFunds';
import getWiseBusinessOnboardingPrefill, {getMissingPrefill, WISE_BUSINESS_ACCOUNT_KEYS} from './getWiseBusinessOnboardingPrefill';
import getWiseOnboardingForm, {getFieldOverNewFileLimit, getFirstUnansweredRequirementPageKey, getOnboardingStep, getRoutePageKey} from './getWiseOnboardingForm';
import {getStringList} from './kycRequirementAttributes';
import WiseSetupInProgressContent from './WiseSetupInProgressContent';
import WiseUnsupportedIndustryContent from './WiseUnsupportedIndustryContent';

type WiseBusinessOnboardingPageProps = PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_BUSINESS_ONBOARDING>;

const businessAccountSelector = (reimbursementAccount: OnyxEntry<ReimbursementAccount>) => ({
    isLoading: !!reimbursementAccount?.isLoading,
    data: reimbursementAccount?.achData ? pick(reimbursementAccount.achData, WISE_BUSINESS_ACCOUNT_KEYS) : undefined,
});

/** The draft key that holds the server's file keys, as JSON, that the draft's file answers last took */
const SAVED_DOCUMENTS_DRAFT_KEY = 'savedDocuments';

/** The business details we collect before Wise's own page: the representative, the business, and a confirmation of both */
function WiseBusinessOnboardingPage({route}: WiseBusinessOnboardingPageProps) {
    const bankAccountID = Number(route.params.bankAccountID);
    const introPath = useDynamicBackPath(DYNAMIC_ROUTES.WISE_BUSINESS_ONBOARDING.path);
    const [bankAccountList] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST);
    const [isLoadingPaymentMethods = true] = useOnyx(ONYXKEYS.IS_LOADING_PAYMENT_METHODS);
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [draft] = useOnyx(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM_DRAFT);
    const [businessAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT, {selector: businessAccountSelector});
    const {isSaving, serverError, unsavedPageKeys} = useWiseOnboardingSaveStatus();
    const bankAccount = bankAccountList?.[bankAccountID];
    // A selector, so the check is cached now that only the early return below reads it
    const [isEligible = false] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {
        selector: (list) => isBankAccountEligibleForGlobalReimbursements(list?.[bankAccountID]?.accountData, list?.[bankAccountID]?.bankCurrency),
    });

    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {isBetaEnabledOrUnknown} = usePermissions();
    const isWiseReimbursementsBetaEnabled = isBetaEnabledOrUnknown(CONST.BETAS.WISE_REIMBURSEMENTS);

    const goBackToIntro = () => Navigation.goBack(introPath);

    // Close the page instead of showing "not found" when the user lacks the beta. Wait for betas to load first
    useEffect(() => {
        if (isWiseReimbursementsBetaEnabled !== false) {
            return;
        }
        goBackToIntro();
    }, [isWiseReimbursementsBetaEnabled, goBackToIntro]);

    // A submitted business has nothing left to submit, and the back path follows the focused route, so introPath stays out of the effect and the status page opens once
    const isOnboardingSubmitted = isWiseOnboardingSubmitted(bankAccount?.accountData);
    const openStatusPage = useEffectEvent(() => Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WISE_ONBOARDING_STATUS.path, introPath), {forceReplace: true}));
    // A deep link renders this page before the root state holds it, so the back path is not this account's intro until then
    const isIntroPathReady = isWiseGlobalReimbursementsIntroPath(introPath, bankAccountID);
    useEffect(() => {
        if (!isOnboardingSubmitted || !isIntroPathReady) {
            return;
        }
        openStatusPage();
    }, [isOnboardingSubmitted, isIntroPathReady]);

    // The flow's inputs read the draft once, when a page mounts, so the prefill lands in the draft before the flow renders. It runs once per visit, since
    // swapping the flow for a loader later would drop an SSN the user is typing.
    const [isPrefillDone, setIsPrefillDone] = useState(false);

    // The company details come from the reimbursement account, which the server fills for one bank account at a time. Next and Back replace the route,
    // which mounts the page again, so only a visit that opens without a page reads them. A read is not queued offline, so an offline visit uses what the
    // device holds.
    const [isNewVisit] = useState(!route.params.subPage);
    const shouldReadBusinessAccount = isNewVisit && !isOffline && !isOnboardingSubmitted;
    const [introReadBankAccountID] = useOnyx(ONYXKEYS.RAM_ONLY_WISE_INTRO_READ_BANK_ACCOUNT_ID);
    const [hasBusinessAccountReadStarted, setHasBusinessAccountReadStarted] = useState(
        introReadBankAccountID === bankAccountID && (!!businessAccount?.isLoading || businessAccount?.data?.bankAccountID === bankAccountID),
    );

    // The reimbursement account's errors are shared with the other bank account flows, so a new visit drops any left from them or from an earlier visit
    useEffect(() => {
        if (!isNewVisit) {
            return;
        }
        hideBankAccountErrors();
    }, [isNewVisit]);
    if (businessAccount?.isLoading && !hasBusinessAccountReadStarted) {
        setHasBusinessAccountReadStarted(true);
    }
    useEffect(() => {
        if (!shouldReadBusinessAccount || hasBusinessAccountReadStarted || isPrefillDone) {
            return;
        }
        openReimbursementAccountPage({bankAccountID, shouldPreserveDraft: true});
    }, [bankAccountID, shouldReadBusinessAccount, hasBusinessAccountReadStarted, isPrefillDone]);
    const isWaitingForBusinessAccount = shouldReadBusinessAccount && (!hasBusinessAccountReadStarted || !!businessAccount?.isLoading);

    // On a cold direct link the account list can be empty until the payment-method fetch finishes, so wait for it
    const isWaitingForBankAccount = !bankAccount && !!isLoadingPaymentMethods;

    // The prefill runs once per visit, so a visit that opens offline without this bank account or its details would start from blank business rows and
    // without the pages already saved to Wise, and keep them once the connection returns. It waits for the connection instead, as bank account setup does.
    // Next and Back mount the page again mid-visit, after the prefill, so they are left to the flow.
    const hasBusinessAccountOnDevice = !!bankAccount && businessAccount?.data?.bankAccountID === bankAccountID;
    const isWaitingForConnection = isOffline && isNewVisit && !isPrefillDone && !hasBusinessAccountOnDevice;
    const isLoading = isWaitingForBankAccount || isWaitingForBusinessAccount || isWaitingForConnection || isOnboardingSubmitted;

    // The draft holds the answers for one bank account, so a visit for another account starts it over
    const draftBankAccountID = String(bankAccountID);
    const isDraftForOtherAccount = !isLoading && !isPrefillDone && !!draft && draft.bankAccountID !== draftBankAccountID;
    useEffect(() => {
        if (!isDraftForOtherAccount) {
            return;
        }
        clearDraftValues(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM);
        clearSensitiveAnswers(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM);
        clearWiseOnboardingUnsavedPages();
    }, [isDraftForOtherAccount]);

    // After a save, the draft still holds the files picked on this device, so the next save of that page would upload them again, or drop them once they
    // can no longer be read, which tells the server to delete them. Once the server's file keys change and no save is running, the draft takes them instead.
    // Only changes count, since the keys a page opens with may predate its newest files. The draft records the keys it last took, so a change that lands
    // while another page saves, before Next or Back mounts the page again, or while the flow is closed is still taken. A page that has not saved keeps its
    // local files, since the server still holds its older ones, and takes the server's keys once a later save of it changes them.
    const savedDocuments = businessAccount?.data?.bankAccountID === bankAccountID ? businessAccount.data.wise?.documents : undefined;
    const savedDocumentsRecord = JSON.stringify(savedDocuments ?? {});
    const draftedSavedDocumentsRecord = draft?.[SAVED_DOCUMENTS_DRAFT_KEY];
    const haveSavedDocumentsChanged =
        isPrefillDone && !isSaving && typeof draftedSavedDocumentsRecord === 'string' && !deepEqual(JSON.parse(draftedSavedDocumentsRecord) as unknown, savedDocuments ?? {});
    useEffect(() => {
        if (!haveSavedDocumentsChanged) {
            return;
        }
        saveDraftAnswers(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM, {...getSavedFileAnswers(savedDocuments, unsavedPageKeys), [SAVED_DOCUMENTS_DRAFT_KEY]: savedDocumentsRecord});
    }, [haveSavedDocumentsChanged, savedDocuments, savedDocumentsRecord, unsavedPageKeys]);

    // The prefill already puts the server's files in the draft, so it records their keys too. A local file in a draft that predates the record is kept.
    const missingPrefill =
        isLoading || isPrefillDone || isDraftForOtherAccount
            ? {}
            : getMissingPrefill(
                  {
                      ...getWiseBusinessOnboardingPrefill(bankAccountID, businessAccount?.data, privatePersonalDetails),
                      bankAccountID: draftBankAccountID,
                      [SAVED_DOCUMENTS_DRAFT_KEY]: savedDocumentsRecord,
                  },
                  toDynamicFormValues(draft),
              );
    const isPrefillPending = Object.keys(missingPrefill).length > 0;
    if (!isLoading && !isPrefillDone && !isDraftForOtherAccount && !isPrefillPending) {
        setIsPrefillDone(true);
    }

    useEffect(() => {
        if (!isPrefillPending) {
            return;
        }
        saveDraftAnswers(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM, missingPrefill);
    }, [isPrefillPending, missingPrefill]);

    // The business page's save returns the requirements Expensify collects before Submit, such as enhanced due diligence for a high-risk industry
    const isBusinessAccountForThisBank = businessAccount?.data?.bankAccountID === bankAccountID;
    const kycRequirements = isBusinessAccountForThisBank ? businessAccount?.data?.wise?.kycRequirements : undefined;

    // A reload or a direct link on one of the pages skips the visit's read, so this bank account's requirements are read without holding up the flow
    const shouldReadRequirements = isPrefillDone && !isNewVisit && !isOffline && !isBusinessAccountForThisBank;
    useEffect(() => {
        if (!shouldReadRequirements) {
            return;
        }
        openReimbursementAccountPage({bankAccountID, shouldPreserveDraft: true});
    }, [shouldReadRequirements, bankAccountID]);
    const [hasRequirementsReadStarted, setHasRequirementsReadStarted] = useState(false);
    if (shouldReadRequirements && businessAccount?.isLoading && !hasRequirementsReadStarted) {
        setHasRequirementsReadStarted(true);
    }
    const isReadingRequirements = shouldReadRequirements && (!hasRequirementsReadStarted || !!businessAccount?.isLoading);

    const draftValues = toDynamicFormValues(draft);
    const form = getWiseOnboardingForm(kycRequirements, draftValues);

    /**
     * Saves a page to Wise as the user leaves it. The two source of wealth pages save one step, which the server replaces whole, so the daily operations page sends the picked sources too.
     * Changing the picked sources drops the daily operations answers of the sources no longer picked, and the documents page leaves out the files of a source no longer picked.
     */
    const savePage = (page: DynamicFormPage, answers: DynamicFormValues, sensitiveAnswers: DynamicFormValues) => {
        const step = getOnboardingStep(form, page.key);
        let stepAnswers = answers;
        let stepPage: DynamicFormPage = {...page, key: step};
        if (step === CONST.WISE.ONBOARDING_STEP.BUSINESS_SOURCE_OF_WEALTH_PROOF) {
            stepPage = {...stepPage, content: getVisibleContent(page.content, {...draftValues, ...answers}, getAllFields(getPages(form)))};
        } else if (step === CONST.WISE.ONBOARDING_STEP.BUSINESS_SOURCE_OF_WEALTH_INFO) {
            if (CONST.WISE.SOURCE_OF_FUNDS_KEY in answers) {
                saveDraftAnswers(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM, {[CONST.WISE.SOURCE_OF_FUNDS_REVIEW_KEY]: false});
                stepAnswers = {...answers, [CONST.WISE.SOURCE_OF_WEALTH_INFO_KEY]: draftValues[CONST.WISE.SOURCE_OF_WEALTH_INFO_KEY]};
            } else {
                // Editing from the confirmation page skips the daily operations page, so the sources page sends the kept answers, and a new source does not fund them until that page says so
                const pickedSources = getStringList(answers[CONST.WISE.SOURCE_OF_WEALTH_INFO_KEY]);
                const sourceOfFunds = getKeptSourceOfFunds(pickedSources, draftValues[CONST.WISE.SOURCE_OF_FUNDS_KEY]);
                // A newly picked source can fund daily operations too, so the confirmation page asks the daily operations page again. A lone source's answer was filled in,
                // not picked, so a second source leaves that page empty. The saved sources tell which were picked before, since the sources input drafts each pick as it is made.
                const savedSourcesPage = isBusinessAccountForThisBank ? businessAccount?.data?.wise?.pages?.[CONST.WISE.KYC_REQUIREMENT.BUSINESS_SOURCE_OF_WEALTH_INFO] : undefined;
                const savedSources = getSourceOfWealthEntries(savedSourcesPage?.[CONST.WISE.SOURCE_OF_WEALTH_LIST_KEY]).map((entry) => entry.businessSourceOfWealthInfo);
                const isFirstChoiceOfFunds = savedSources.length <= 1 && pickedSources.length > 1;
                const hasNewSource = pickedSources.length > 1 && pickedSources.some((source) => !savedSources.includes(source));
                saveDraftAnswers(ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM, {
                    [CONST.WISE.SOURCE_OF_FUNDS_KEY]: isFirstChoiceOfFunds ? [] : sourceOfFunds,
                    [CONST.WISE.SOURCE_OF_FUNDS_REVIEW_KEY]: hasNewSource,
                });
                stepAnswers = {...answers, [CONST.WISE.SOURCE_OF_FUNDS_KEY]: sourceOfFunds};
            }
        }
        saveWiseOnboardingPage(bankAccountID, stepPage, stepAnswers, sensitiveAnswers);
    };
    // The server drops the files past its cap without an error, so a page asks for fewer before it saves
    const validatePage = (page: DynamicFormPage, values: DynamicFormValues) => {
        const fieldKey = getFieldOverNewFileLimit(form, page, values);
        return fieldKey ? {[fieldKey]: translate('attachmentPicker.tooManyFiles', CONST.WISE.MAX_NEW_FILES_PER_SAVE)} : {};
    };
    const buildRoute = (pageName: string, action?: 'edit') => createDynamicRoute(DYNAMIC_ROUTES.WISE_BUSINESS_ONBOARDING.getRoute(pageName, action), introPath);

    // Next on the business page reaches the confirmation page before its save returns, so a requirement that arrives later takes the user to its page.
    // A newly picked source takes the user to the daily operations page, with the answers kept so far.
    const sourceOfFundsReviewPageKey = draftValues[CONST.WISE.SOURCE_OF_FUNDS_REVIEW_KEY] === true ? getRoutePageKey(form, SOURCE_OF_FUNDS_PAGE_KEY) : undefined;
    const unansweredRequirementPageKey =
        isPrefillDone && route.params.subPage === CONST.DYNAMIC_FORM.CONFIRMATION_PAGE_KEY
            ? (sourceOfFundsReviewPageKey ?? getFirstUnansweredRequirementPageKey(form, draftValues))
            : undefined;
    useEffect(() => {
        if (!unansweredRequirementPageKey) {
            return;
        }
        Navigation.navigate(buildRoute(unansweredRequirementPageKey), {forceReplace: true});
    }, [unansweredRequirementPageKey, buildRoute]);

    // The business page's save can add or remove requirement pages, so every page after it shows a spinner until the save returns and until the user is moved to a new page.
    // The confirmation page also waits for the read of the requirements, so Confirm cannot skip a requirement page that has not appeared yet.
    const subPage = route.params.subPage;
    const isAfterBusinessPage = !!subPage && subPage !== CONST.WISE.ONBOARDING_STEP.REPRESENTATIVE && subPage !== CONST.WISE.ONBOARDING_STEP.BUSINESS;
    const isConfirmationPageReadingRequirements = subPage === CONST.DYNAMIC_FORM.CONFIRMATION_PAGE_KEY && isReadingRequirements;
    const isWaitingForRequirements =
        isAfterBusinessPage && ((isSaving && unsavedPageKeys.includes(CONST.WISE.ONBOARDING_STEP.BUSINESS)) || !!unansweredRequirementPageKey || isConfirmationPageReadingRequirements);

    // The business page's save says whether its industry can be onboarded, so the pages after it give way to the explanation once that save has returned.
    // A business page that did not save keeps the flow, since the answer on the device is for the industry saved before and the flow shows the save error.
    const isBusinessPageSaved = !unsavedPageKeys.includes(CONST.WISE.ONBOARDING_STEP.BUSINESS);
    const shouldShowUnsupportedIndustry =
        isAfterBusinessPage && !isWaitingForRequirements && isBusinessPageSaved && isBusinessAccountForThisBank && !!businessAccount?.data?.wise?.hasRestrictedIndustry;

    // A step whose pages left the form, such as a requirement a new industry drops, is never saved again, so only the steps the form still asks for count.
    // Until this bank account's requirements are on the device the form lacks their pages, so every unsaved step counts.
    const formSteps = new Set(getPages(form).map((page) => getOnboardingStep(form, page.key)));
    const formUnsavedSteps = isBusinessAccountForThisBank ? unsavedPageKeys.filter((step) => formSteps.has(step)) : unsavedPageKeys;
    // A later page's save clears the shared error, so a page that is still unsaved shows the generic one
    const saveError = serverError || (formUnsavedSteps.length > 0 && !isSaving ? translate('common.genericErrorMessage') : undefined);

    // A save records its step, and the flow names its pages by their URL-safe key
    const unsavedRoutePageKeys = formUnsavedSteps.map((step) => getRoutePageKey(form, step) ?? step);

    if (isWaitingForConnection) {
        return (
            <ScreenWrapper testID="WiseBusinessOnboardingPage">
                <Header>
                    <Header.BackButton onPress={goBackToIntro} />
                    <Header.Title title={translate('walletPage.wiseGlobalReimbursementsIntro.headerTitle')} />
                </Header>
                <FullPageOfflineBlockingView>{null}</FullPageOfflineBlockingView>
            </ScreenWrapper>
        );
    }

    if (!isPrefillDone || !isWiseReimbursementsBetaEnabled || isOnboardingSubmitted) {
        return <FullScreenLoadingIndicator shouldUseGoBackButton />;
    }

    if (!isEligible) {
        return <NotFoundPage onBackButtonPress={goBackToIntro} />;
    }

    const sharedOnboardingAccountID = isBusinessAccountForThisBank ? businessAccount?.data?.wise?.sharedOnboardingAccountID : undefined;
    if (sharedOnboardingAccountID) {
        return (
            <ScreenWrapper
                testID="WiseBusinessOnboardingPage"
                includeSafeAreaPaddingBottom
            >
                <Header>
                    <Header.BackButton onPress={goBackToIntro} />
                    <Header.Title title={translate('walletPage.wiseGlobalReimbursementsIntro.headerTitle')} />
                </Header>
                <WiseSetupInProgressContent
                    bankAccountID={bankAccountID}
                    adminAccountID={sharedOnboardingAccountID}
                    onDone={goBackToIntro}
                />
            </ScreenWrapper>
        );
    }

    if (shouldShowUnsupportedIndustry) {
        const openBusinessPage = () => Navigation.navigate(buildRoute(CONST.WISE.ONBOARDING_STEP.BUSINESS), {forceReplace: true});
        return (
            <ScreenWrapper
                testID="WiseBusinessOnboardingPage"
                includeSafeAreaPaddingBottom
            >
                <Header>
                    <Header.BackButton onPress={openBusinessPage} />
                    <Header.Title title={translate('walletPage.wiseGlobalReimbursementsIntro.headerTitle')} />
                </Header>
                <WiseUnsupportedIndustryContent onBack={openBusinessPage} />
            </ScreenWrapper>
        );
    }

    return (
        <DynamicFormFlow
            schema={form}
            formID={ONYXKEYS.FORMS.WISE_BUSINESS_ONBOARDING_FORM}
            headerTitle={translate('walletPage.wiseGlobalReimbursementsIntro.headerTitle')}
            confirmationTitle={translate('walletPage.wiseOnboarding.confirmationTitle')}
            testID="WiseBusinessOnboardingPage"
            layout="pages"
            maxFileSize={CONST.API_ATTACHMENT_VALIDATIONS.MAX_SIZE}
            buildRoute={buildRoute}
            shouldReplaceRoute
            onBack={goBackToIntro}
            // Each page is saved to Wise as the user leaves it, so a later visit resumes from what the server holds
            onPageSubmit={savePage}
            validatePage={validatePage}
            // No page saves offline, so a typed SSN never waits for a connection and a later visit never resumes from a save the server has not seen.
            // Next offline explains that instead and offers to leave, since the pages saved so far and the draft are kept. The page left was never saved to Wise,
            // so it is marked unsaved and the next visit opens on it.
            onSaveForLater={(page) => {
                if (!page) {
                    return;
                }
                markWiseOnboardingPageLeftOffline(getOnboardingStep(form, page.key));
            }}
            submitError={saveError}
            // Confirm waits while a page is saving, and a visit after a page did not save opens on that page
            isSavingPages={isSaving}
            unsavedPageKeys={unsavedRoutePageKeys}
            isLoading={isWaitingForRequirements}
            // The terms page comes after the confirmation page, so the SSN stays in memory until the terms page is done with it
            isSubmitting={false}
            onSubmit={() => {
                // A page that is still saving or did not save would leave Wise without it, so the user stays on the confirmation page
                if (isSaving || saveError) {
                    return;
                }
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.WISE_ACCEPT_TERMS.path, introPath), {forceReplace: true});
            }}
        />
    );
}

export default WiseBusinessOnboardingPage;
