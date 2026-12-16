import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useSubPage from '@hooks/useSubPage';

import Navigation from '@libs/Navigation/Navigation';
import {hasInProgressVBBA} from '@libs/ReimbursementAccountUtils';

import NotFoundPage from '@pages/ErrorPage/NotFoundPage';
import type NonUSDPageProps from '@pages/ReimbursementAccount/NonUSD/types';
import {getBankInfoStepValues} from '@pages/ReimbursementAccount/NonUSD/utils/getBankInfoStepValues';
import getCurrencyForNonUSDBankAccount from '@pages/ReimbursementAccount/NonUSD/utils/getCurrencyForNonUSDBankAccount';
import getInitialSubStepForBankInfoStep from '@pages/ReimbursementAccount/NonUSD/utils/getInitialSubStepForBankInfoStep';
import getInputKeysForBankInfoStep from '@pages/ReimbursementAccount/NonUSD/utils/getInputKeysForBankInfoStep';

import {clearReimbursementAccountBankCreation, createCorpayBankAccount, getCorpayBankAccountFields} from '@userActions/BankAccounts';
import {clearErrors} from '@userActions/FormActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {ReimbursementAccountForm} from '@src/types/form/ReimbursementAccountForm';

import React, {useEffect, useEffectEvent, useRef} from 'react';

import type BankInfoSubStepProps from './types';

import AccountHolderDetails from './subSteps/AccountHolderDetails';
import BankAccountDetails from './subSteps/BankAccountDetails';
import Confirmation from './subSteps/Confirmation';

const {PAGE_NAME, BANK_INFO_STEP} = CONST.NON_USD_BANK_ACCOUNT;
const SUB_PAGE_NAMES = BANK_INFO_STEP.SUB_PAGE_NAMES;

const pages = [
    {pageName: SUB_PAGE_NAMES.BANK_ACCOUNT_DETAILS, component: BankAccountDetails},
    {pageName: SUB_PAGE_NAMES.ACCOUNT_HOLDER_DETAILS, component: AccountHolderDetails},
    {pageName: SUB_PAGE_NAMES.CONFIRMATION, component: Confirmation},
];

function BankInfo({onBackButtonPress, onSubmit, policyID, stepNames, backTo}: NonUSDPageProps) {
    const {translate} = useLocalize();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const [corpayFields] = useOnyx(ONYXKEYS.CORPAY_FIELDS);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const {country, currency} = getCurrencyForNonUSDBankAccount(policy, reimbursementAccountDraft, reimbursementAccount);
    const inputKeys = getInputKeysForBankInfoStep(corpayFields);
    const values = getBankInfoStepValues(inputKeys, reimbursementAccountDraft, reimbursementAccount);
    const startFrom = getInitialSubStepForBankInfoStep(values, corpayFields, inputKeys);
    const isSubmittingRef = useRef(false);
    // Corpay has no update call, so the bank details can't change once the account exists
    const isBankAccountCreated = hasInProgressVBBA(reimbursementAccount?.achData, true, policyID);

    const submit = () => {
        if (isBankAccountCreated) {
            onSubmit();
            return;
        }

        const {formFields, isLoading, isSuccess, ...corpayData} = corpayFields ?? {};

        isSubmittingRef.current = true;
        createCorpayBankAccount({...values, ...corpayData} as ReimbursementAccountForm, policyID);
    };

    const {isOffline} = useNetwork({
        onReconnect: () => {
            getCorpayBankAccountFields(country, currency);
        },
    });

    useEffect(() => {
        if (reimbursementAccount?.isLoading === true || !!reimbursementAccount?.errors) {
            return;
        }

        // We need to check value of local isSubmittingRef because on initial render reimbursementAccount?.isSuccess is still true after submitting the previous step
        if (reimbursementAccount?.isSuccess === true && isSubmittingRef.current) {
            isSubmittingRef.current = false;
            onSubmit();
            clearReimbursementAccountBankCreation();
        }
    }, [corpayFields?.bankCurrency, country, currency, onSubmit, reimbursementAccount?.errors, reimbursementAccount?.isLoading, reimbursementAccount?.isSuccess]);

    const fetchBankAccountFields = useEffectEvent(() => {
        // Form fields cannot be fetched offline; the reconnect handler will retry once online.
        if (isOffline || country === '') {
            return;
        }

        // When workspace currency is set to EUR we need to refetch if country from Step 1 doesn't match country inside fetched Corpay data
        if (currency === CONST.CURRENCY.EUR && country !== corpayFields?.bankCountry) {
            getCorpayBankAccountFields(country, currency);
            return;
        }

        // No fetching when workspace currency matches the currency inside fetched Corpay
        if (currency === corpayFields?.bankCurrency) {
            return;
        }

        getCorpayBankAccountFields(country, currency);
    });

    useEffect(() => {
        fetchBankAccountFields();
    }, [corpayFields?.bankCurrency, corpayFields?.bankCountry, country, currency]);

    const buildRoute = (pageName: string, action?: 'edit') => ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BANK_INFO, subPage: pageName, action, backTo});

    const {CurrentPage, isEditing, currentPageName, pageIndex, nextPage, prevPage, moveTo, isRedirecting} = useSubPage<BankInfoSubStepProps>({
        pages,
        startFrom,
        onFinished: submit,
        buildRoute,
    });

    const handleBackButtonPress = () => {
        clearErrors(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM);
        if (isEditing) {
            Navigation.goBack(buildRoute(SUB_PAGE_NAMES.CONFIRMATION));
            return;
        }

        // The earlier sub pages edit details that can't be sent anymore, so leave the step instead
        if (pageIndex === 0 || isBankAccountCreated) {
            onBackButtonPress();
        } else {
            prevPage();
        }
    };

    // Offline, we can only reuse cached Corpay fields fetched for this exact currency (and, for EUR, this exact country,
    // because EUR fields differ per country). Fields from a failed fetch are never reused, so we show the offline view
    // until the reconnect handler fetches them again.
    const hasMatchingFormFields = !!corpayFields?.formFields && corpayFields.bankCurrency === currency && (currency !== CONST.CURRENCY.EUR || corpayFields.bankCountry === country);
    const shouldShowOfflineView = isOffline && (!hasMatchingFormFields || corpayFields?.isSuccess === false);

    if (!shouldShowOfflineView && corpayFields !== undefined && corpayFields?.isLoading === false && corpayFields?.isSuccess !== undefined && corpayFields?.isSuccess === false) {
        return <NotFoundPage />;
    }

    if (!shouldShowOfflineView && isRedirecting) {
        return <FullScreenLoadingIndicator />;
    }

    return (
        <InteractiveStepWrapper
            wrapperID="BankInfo"
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('bankAccount.bankInfo')}
            stepNames={stepNames}
            startStepIndex={1}
        >
            {shouldShowOfflineView ? (
                <FullPageOfflineBlockingView>{null}</FullPageOfflineBlockingView>
            ) : (
                <CurrentPage
                    isEditing={isEditing}
                    onNext={nextPage}
                    onMove={moveTo}
                    currentPageName={currentPageName}
                    corpayFields={corpayFields}
                    policyID={policyID}
                />
            )}
        </InteractiveStepWrapper>
    );
}

export default BankInfo;
