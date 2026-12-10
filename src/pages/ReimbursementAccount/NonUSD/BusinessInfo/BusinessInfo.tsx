import ActivityIndicator from '@components/ActivityIndicator';
import InteractiveStepWrapper from '@components/InteractiveStepWrapper';

import useEnvironment from '@hooks/useEnvironment';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useSubPage from '@hooks/useSubPage';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type NonUSDPageProps from '@pages/ReimbursementAccount/NonUSD/types';
import {getBusinessActivityAnswers} from '@pages/ReimbursementAccount/NonUSD/utils/getBusinessActivityAnswers';
import getCurrencyForNonUSDBankAccount from '@pages/ReimbursementAccount/NonUSD/utils/getCurrencyForNonUSDBankAccount';
import getInitialSubStepForBusinessInfoStep from '@pages/ReimbursementAccount/NonUSD/utils/getInitialSubStepForBusinessInfoStep';
import isOtherCorpayPicklistSelection from '@pages/ReimbursementAccount/NonUSD/utils/isOtherCorpayPicklistSelection';
import getSubStepValues from '@pages/ReimbursementAccount/utils/getSubStepValues';

import {clearReimbursementAccountSaveCorpayOnboardingCompanyDetails, getCorpayOnboardingFields, saveCorpayOnboardingCompanyDetails} from '@userActions/BankAccounts';
import {clearErrors} from '@userActions/FormActions';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import corpayOnboardingFieldsCountrySelector from '@selectors/CorpayOnboardingFields';
import {Str} from 'expensify-common';
import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import Address from './subSteps/Address';
import AUPaymentsAndFunding from './subSteps/AUPaymentsAndFunding';
import AURegistration from './subSteps/AURegistration';
import AverageReimbursement from './subSteps/AverageReimbursement';
import BusinessActivities from './subSteps/BusinessActivities';
import BusinessType from './subSteps/BusinessType';
import Confirmation from './subSteps/Confirmation';
import ContactInformation from './subSteps/ContactInformation';
import IncorporationLocation from './subSteps/IncorporationLocation';
import Name from './subSteps/Name';
import PaymentVolume from './subSteps/PaymentVolume';
import RegistrationNumber from './subSteps/RegistrationNumber';
import TaxIDEINNumber from './subSteps/TaxIDEINNumber';
import Website from './subSteps/Website';

const {PAGE_NAME, BUSINESS_INFO_STEP} = CONST.NON_USD_BANK_ACCOUNT;
const SUB_PAGE_NAMES = BUSINESS_INFO_STEP.SUB_PAGE_NAMES;

const pages = [
    {pageName: SUB_PAGE_NAMES.NAME, component: Name},
    {pageName: SUB_PAGE_NAMES.WEBSITE, component: Website},
    {pageName: SUB_PAGE_NAMES.ADDRESS, component: Address},
    {pageName: SUB_PAGE_NAMES.CONTACT_INFORMATION, component: ContactInformation},
    {pageName: SUB_PAGE_NAMES.REGISTRATION_NUMBER, component: RegistrationNumber},
    {pageName: SUB_PAGE_NAMES.TAX_ID_EIN_NUMBER, component: TaxIDEINNumber},
    {pageName: SUB_PAGE_NAMES.INCORPORATION_LOCATION, component: IncorporationLocation},
    {pageName: SUB_PAGE_NAMES.BUSINESS_TYPE, component: BusinessType},
    {pageName: SUB_PAGE_NAMES.PAYMENT_VOLUME, component: PaymentVolume},
    {pageName: SUB_PAGE_NAMES.AVERAGE_REIMBURSEMENT, component: AverageReimbursement},
    {pageName: SUB_PAGE_NAMES.AU_PAYMENTS_AND_FUNDING, component: AUPaymentsAndFunding},
    {pageName: SUB_PAGE_NAMES.AU_REGISTRATION, component: AURegistration},
    {pageName: SUB_PAGE_NAMES.BUSINESS_ACTIVITIES, component: BusinessActivities},
    {pageName: SUB_PAGE_NAMES.CONFIRMATION, component: Confirmation},
];

const INPUT_KEYS = {
    NAME: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_NAME,
    WEBSITE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_WEBSITE,
    STREET: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_STREET,
    CITY: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_CITY,
    STATE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_STATE,
    COMPANY_POSTAL_CODE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_POSTAL_CODE,
    COMPANY_COUNTRY_CODE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.COMPANY_COUNTRY_CODE,
    CONTACT_NUMBER: INPUT_IDS.ADDITIONAL_DATA.CORPAY.BUSINESS_CONTACT_NUMBER,
    CONFIRMATION_EMAIL: INPUT_IDS.ADDITIONAL_DATA.CORPAY.BUSINESS_CONFIRMATION_EMAIL,
    INCORPORATION_STATE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.FORMATION_INCORPORATION_STATE,
    INCORPORATION_COUNTRY: INPUT_IDS.ADDITIONAL_DATA.CORPAY.FORMATION_INCORPORATION_COUNTRY_CODE,
    BUSINESS_REGISTRATION_INCORPORATION_NUMBER: INPUT_IDS.ADDITIONAL_DATA.CORPAY.BUSINESS_REGISTRATION_INCORPORATION_NUMBER,
    BUSINESS_CATEGORY: INPUT_IDS.ADDITIONAL_DATA.CORPAY.BUSINESS_CATEGORY,
    APPLICANT_TYPE_ID: INPUT_IDS.ADDITIONAL_DATA.CORPAY.APPLICANT_TYPE_ID,
    ANNUAL_VOLUME: INPUT_IDS.ADDITIONAL_DATA.CORPAY.ANNUAL_VOLUME,
    DBA_OR_REGISTERED_TRADE_NAME: INPUT_IDS.ADDITIONAL_DATA.CORPAY.DBA_OR_REGISTERED_TRADE_NAME,
    DATE_OF_INCORPORATION: INPUT_IDS.ADDITIONAL_DATA.CORPAY.DATE_OF_INCORPORATION,
    SOURCE_OF_FUNDS: INPUT_IDS.ADDITIONAL_DATA.CORPAY.SOURCE_OF_FUNDS,
    OTHER_SOURCE_OF_FUNDS: INPUT_IDS.ADDITIONAL_DATA.CORPAY.OTHER_SOURCE_OF_FUNDS,
    OTHER_BUSINESS_LEGAL_STRUCTURE: INPUT_IDS.ADDITIONAL_DATA.CORPAY.OTHER_BUSINESS_LEGAL_STRUCTURE,
    NUMBER_OF_MONTHLY_TRANSACTION: INPUT_IDS.ADDITIONAL_DATA.CORPAY.NUMBER_OF_MONTHLY_TRANSACTION,
    EXPECTED_FREQUENCY_OF_TRANSACTIONS: INPUT_IDS.ADDITIONAL_DATA.CORPAY.EXPECTED_FREQUENCY_OF_TRANSACTIONS,
    CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO: INPUT_IDS.ADDITIONAL_DATA.CORPAY.CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO,
    TRADE_VOLUME: INPUT_IDS.ADDITIONAL_DATA.CORPAY.TRADE_VOLUME,
    TAX_ID_EIN_NUMBER: INPUT_IDS.ADDITIONAL_DATA.CORPAY.TAX_ID_EIN_NUMBER,
    BUSINESS_TYPE_ID: INPUT_IDS.ADDITIONAL_DATA.CORPAY.BUSINESS_TYPE_ID,
};

function BusinessInfo({onBackButtonPress, onSubmit, policyID: policyIDProp, stepNames, currentSubPage, backTo}: NonUSDPageProps) {
    const {translate} = useLocalize();
    const {isProduction} = useEnvironment();
    const styles = useThemeStyles();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const policyID = policyIDProp ?? reimbursementAccount?.achData?.policyID;
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const {country, currency} = getCurrencyForNonUSDBankAccount(policy, reimbursementAccountDraft, reimbursementAccount);
    const [loadedOnboardingFieldsCountry] = useOnyx(ONYXKEYS.CORPAY_ONBOARDING_FIELDS, {selector: corpayOnboardingFieldsCountrySelector});
    const businessInfoStepValues = getSubStepValues(INPUT_KEYS, reimbursementAccountDraft, reimbursementAccount);
    const activityAnswers = getBusinessActivityAnswers(reimbursementAccountDraft, reimbursementAccount?.achData?.corpay);
    const bankAccountID = reimbursementAccount?.achData?.bankAccountID ?? CONST.DEFAULT_NUMBER_ID;

    const startFrom = getInitialSubStepForBusinessInfoStep(businessInfoStepValues, country === CONST.COUNTRY.AU, activityAnswers);
    const initialTargetSubPage = pages.at(startFrom)?.pageName ?? SUB_PAGE_NAMES.NAME;
    const shouldRedirect = !currentSubPage;

    const isBusinessTypeRequired = country !== CONST.COUNTRY.CA;
    const isSubmittingRef = useRef(false);

    useEffect(() => {
        if (!shouldRedirect) {
            return;
        }
        Navigation.navigate(ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BUSINESS_INFO, subPage: initialTargetSubPage, backTo}), {forceReplace: true});
    }, [shouldRedirect, policyID, initialTargetSubPage, backTo]);

    useEffect(() => {
        // The fields only depend on the country, so moving between the pages of the flow doesn't fetch them again
        if (loadedOnboardingFieldsCountry === country) {
            return;
        }
        getCorpayOnboardingFields(country);
    }, [country, loadedOnboardingFieldsCountry]);

    const submit = () => {
        const {
            dbaOrRegisteredTradeName,
            dateOfIncorporation,
            sourceOfFunds,
            otherSourceOfFunds,
            otherBusinessLegalStructure,
            numberOfMonthlyTransaction,
            expectedFrequencyOfTransactions,
            clientIntendsToUseCorpayAccountTo,
            ...standardValues
        } = businessInfoStepValues;
        isSubmittingRef.current = true;
        saveCorpayOnboardingCompanyDetails(
            {
                ...standardValues,
                // Corpay does not accept emails with a "+" character and will not let us connect account at the end of whole flow
                businessConfirmationEmail: !isProduction ? Str.replaceAll(standardValues.businessConfirmationEmail, '+', '') : standardValues.businessConfirmationEmail,
                currencyNeeded: currency,
                purposeOfTransactionId: CONST.NON_USD_BANK_ACCOUNT.PURPOSE_OF_TRANSACTION_ID,
                businessTypeId: isBusinessTypeRequired ? standardValues.businessTypeId : undefined,
                ...(country === CONST.COUNTRY.AU && {
                    dbaOrRegisteredTradeName,
                    dateOfIncorporation,
                    sourceOfFunds,
                    numberOfMonthlyTransaction: Number(numberOfMonthlyTransaction),
                    expectedFrequencyOfTransactions,
                    clientIntendsToUseCorpayAccountTo,
                    ...(isOtherCorpayPicklistSelection(sourceOfFunds, 'SOURCE_OF_FUNDS') && {otherSourceOfFunds}),
                    ...(isOtherCorpayPicklistSelection(standardValues.applicantTypeId, 'APPLICANT_TYPE') && {otherBusinessLegalStructure}),
                    ...activityAnswers,
                }),
            },
            bankAccountID,
        );
    };

    useEffect(() => {
        if (reimbursementAccount?.errors || reimbursementAccount?.isSavingCorpayOnboardingCompanyFields || !reimbursementAccount?.isSuccess) {
            return;
        }

        // We need to check value of local isSubmittingRef because on initial render reimbursementAccount?.isSuccess is still true after submitting the previous step
        if (reimbursementAccount?.isSuccess && isSubmittingRef.current) {
            isSubmittingRef.current = false;
            onSubmit();
            clearReimbursementAccountSaveCorpayOnboardingCompanyDetails();
        }

        return () => {
            clearReimbursementAccountSaveCorpayOnboardingCompanyDetails();
        };
    }, [reimbursementAccount?.errors, reimbursementAccount?.isSavingCorpayOnboardingCompanyFields, reimbursementAccount?.isSuccess, onSubmit]);

    const buildRoute = (pageName: string, action?: 'edit') => ROUTES.BANK_ACCOUNT_NON_USD_SETUP.getRoute({policyID, page: PAGE_NAME.BUSINESS_INFO, subPage: pageName, action, backTo});

    const {CurrentPage, isEditing, currentPageName, pageIndex, nextPage, prevPage, moveTo} = useSubPage({
        pages,
        startFrom,
        onFinished: submit,
        buildRoute,
        skipPages: country === CONST.COUNTRY.AU ? [] : [SUB_PAGE_NAMES.AU_PAYMENTS_AND_FUNDING, SUB_PAGE_NAMES.AU_REGISTRATION, SUB_PAGE_NAMES.BUSINESS_ACTIVITIES],
    });

    const handleBackButtonPress = () => {
        clearErrors(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM);
        if (isEditing) {
            Navigation.goBack(buildRoute(SUB_PAGE_NAMES.CONFIRMATION));
            return;
        }

        if (pageIndex === 0) {
            onBackButtonPress();
        } else {
            prevPage();
        }
    };

    return (
        <InteractiveStepWrapper
            wrapperID="BusinessInfo"
            handleBackButtonPress={handleBackButtonPress}
            headerTitle={translate('businessInfoStep.businessInfoTitle')}
            stepNames={stepNames}
            startStepIndex={2}
        >
            {shouldRedirect ? (
                <View style={[styles.flex1, styles.fullScreenLoading]}>
                    <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                </View>
            ) : (
                <CurrentPage
                    isEditing={isEditing}
                    onNext={nextPage}
                    onMove={moveTo}
                    currentPageName={currentPageName}
                />
            )}
        </InteractiveStepWrapper>
    );
}

export default BusinessInfo;
