import ConfirmationStep from '@components/SubStepForms/ConfirmationStep';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import type {SubPageProps} from '@hooks/useSubPage/types';

import {getLatestErrorMessage} from '@libs/ErrorUtils';

import {BUSINESS_ACTIVITY_FIELDS, getBusinessActivityAnswers} from '@pages/ReimbursementAccount/NonUSD/utils/getBusinessActivityAnswers';
import isOtherCorpayPicklistSelection from '@pages/ReimbursementAccount/NonUSD/utils/isOtherCorpayPicklistSelection';
import getSubStepValues from '@pages/ReimbursementAccount/utils/getSubStepValues';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/ReimbursementAccountForm';

import {CONST as COMMON_CONST} from 'expensify-common';
import React from 'react';

const BUSINESS_INFO_STEP_KEYS = INPUT_IDS.ADDITIONAL_DATA.CORPAY;
const {
    COMPANY_NAME,
    DBA_OR_REGISTERED_TRADE_NAME,
    DATE_OF_INCORPORATION,
    SOURCE_OF_FUNDS,
    OTHER_SOURCE_OF_FUNDS,
    OTHER_BUSINESS_LEGAL_STRUCTURE,
    NUMBER_OF_MONTHLY_TRANSACTION,
    EXPECTED_FREQUENCY_OF_TRANSACTIONS,
    CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO,
    COMPANY_WEBSITE,
    BUSINESS_REGISTRATION_INCORPORATION_NUMBER,
    TAX_ID_EIN_NUMBER,
    COMPANY_COUNTRY_CODE,
    COMPANY_STREET,
    COMPANY_CITY,
    COMPANY_STATE,
    COMPANY_POSTAL_CODE,
    BUSINESS_CONTACT_NUMBER,
    BUSINESS_CONFIRMATION_EMAIL,
    FORMATION_INCORPORATION_COUNTRY_CODE,
    FORMATION_INCORPORATION_STATE,
    ANNUAL_VOLUME,
    APPLICANT_TYPE_ID,
    TRADE_VOLUME,
    BUSINESS_CATEGORY,
    BUSINESS_TYPE_ID,
} = INPUT_IDS.ADDITIONAL_DATA.CORPAY;

const displayStringValue = (list: Array<{id: string; name: string; stringValue: string}>, matchingName: string) => {
    return list.find((item) => item.name === matchingName)?.stringValue ?? '';
};

const displayAddress = (street: string, city: string, state: string, zipCode: string, country: string): string => {
    return country === CONST.COUNTRY.US || country === CONST.COUNTRY.CA ? `${street}, ${city}, ${state}, ${zipCode}, ${country}` : `${street}, ${city}, ${zipCode}, ${country}`;
};

// The saved form values are plain strings, so read the code maps through string-keyed views.
const countryNames: Partial<Record<string, string>> = CONST.ALL_COUNTRIES;
const stateNames: Partial<Record<string, {stateName: string}>> = COMMON_CONST.STATES;
const provinceNames: Partial<Record<string, {provinceName: string}>> = COMMON_CONST.PROVINCES;

const displayIncorporationLocation = (country: string, state: string) => {
    const countryFullName = countryNames[country];
    const stateFullName = stateNames[state]?.stateName ?? provinceNames[state]?.provinceName;

    return country === CONST.COUNTRY.US || country === CONST.COUNTRY.CA ? `${stateFullName}, ${countryFullName}` : `${countryFullName}`;
};

function Confirmation({onNext, onMove, isEditing}: SubPageProps) {
    const {translate} = useLocalize();

    const [reimbursementAccount] = useOnyx(ONYXKEYS.REIMBURSEMENT_ACCOUNT);
    const [reimbursementAccountDraft] = useOnyx(ONYXKEYS.FORMS.REIMBURSEMENT_ACCOUNT_FORM_DRAFT);
    const [corpayOnboardingFields] = useOnyx(ONYXKEYS.CORPAY_ONBOARDING_FIELDS);
    const error = getLatestErrorMessage(reimbursementAccount);

    const values = getSubStepValues(BUSINESS_INFO_STEP_KEYS, reimbursementAccountDraft, reimbursementAccount);
    const activities = getBusinessActivityAnswers(reimbursementAccountDraft, reimbursementAccount?.achData?.corpay);
    const yes = translate('common.yes');
    const no = translate('common.no');
    const getActivityTitle = (value: boolean | undefined) => {
        if (value === undefined) {
            return '';
        }
        return value ? yes : no;
    };
    const isBusinessTypeRequired = values[COMPANY_COUNTRY_CODE] !== CONST.COUNTRY.CA;

    const paymentVolume = displayStringValue(corpayOnboardingFields?.picklists.AnnualVolumeRange ?? [], values[ANNUAL_VOLUME]);
    const businessCategory = displayStringValue(corpayOnboardingFields?.picklists.NatureOfBusiness ?? [], values[BUSINESS_CATEGORY]);
    const incorporationType = displayStringValue(corpayOnboardingFields?.picklists.ApplicantType ?? [], values[APPLICANT_TYPE_ID]);
    const tradeVolumeRange = displayStringValue(corpayOnboardingFields?.picklists.TradeVolumeRange ?? [], values[TRADE_VOLUME]);
    const businessType = displayStringValue(corpayOnboardingFields?.picklists.BusinessType ?? [], values[BUSINESS_TYPE_ID]);
    const sourceOfFunds = displayStringValue(corpayOnboardingFields?.picklists.SourceOfFunds ?? [], values[SOURCE_OF_FUNDS]);
    const frequency = displayStringValue(corpayOnboardingFields?.picklists.ExpectedFrequencyOfTransactions ?? [], values[EXPECTED_FREQUENCY_OF_TRANSACTIONS]);
    const corpayAccountUse = displayStringValue(corpayOnboardingFields?.picklists.ClientIntendsToUseCorpayAccountTo ?? [], values[CLIENT_INTENDS_TO_USE_CORPAY_ACCOUNT_TO]);

    const summaryItems = [
        {
            id: 'company-name',
            title: values[COMPANY_NAME],
            description: translate('businessInfoStep.legalBusinessName'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(0);
            },
        },
        {
            id: 'company-website',
            title: values[COMPANY_WEBSITE],
            description: translate('businessInfoStep.companyWebsite'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(1);
            },
        },
        {
            id: 'registration-number',
            title: values[BUSINESS_REGISTRATION_INCORPORATION_NUMBER],
            description: translate('businessInfoStep.registrationNumber'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(4);
            },
        },
        {
            id: 'tax-id-ein',
            title: values[TAX_ID_EIN_NUMBER],
            description: translate('businessInfoStep.taxIDEIN', values[COMPANY_COUNTRY_CODE]),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(5);
            },
        },
        {
            id: 'business-address',
            title: displayAddress(values[COMPANY_STREET], values[COMPANY_CITY], values[COMPANY_STATE], values[COMPANY_POSTAL_CODE], values[COMPANY_COUNTRY_CODE]),
            description: translate('businessInfoStep.businessAddress'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(2);
            },
        },
        {
            id: 'phone-number',
            title: values[BUSINESS_CONTACT_NUMBER],
            description: translate('common.phoneNumber'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(3);
            },
        },
        {
            id: 'email',
            title: values[BUSINESS_CONFIRMATION_EMAIL],
            description: translate('common.email'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(3);
            },
        },
        {
            id: 'incorporation-type',
            title: incorporationType,
            description: translate('businessInfoStep.incorporationTypeName'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(7);
            },
        },
        ...(isBusinessTypeRequired
            ? [
                  {
                      id: 'business-type',
                      title: businessType,
                      description: translate('businessInfoStep.businessType'),
                      shouldShowRightIcon: true,
                      onPress: () => {
                          onMove(7);
                      },
                  },
              ]
            : []),
        {
            id: 'incorporation-location',
            title: displayIncorporationLocation(values[FORMATION_INCORPORATION_COUNTRY_CODE], values[FORMATION_INCORPORATION_STATE]),
            description: translate('businessInfoStep.incorporation'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(6);
            },
        },
        {
            id: 'business-category',
            title: businessCategory,
            description: translate('businessInfoStep.businessCategory'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(7);
            },
        },
        {
            id: 'annual-payment-volume',
            title: paymentVolume,
            description: translate('businessInfoStep.annualPaymentVolume'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(8);
            },
        },
        {
            id: 'trade-volume-range',
            title: tradeVolumeRange,
            description: translate('businessInfoStep.averageReimbursementAmount'),
            shouldShowRightIcon: true,
            onPress: () => {
                onMove(9);
            },
        },
        ...(values[COMPANY_COUNTRY_CODE] === CONST.COUNTRY.AU
            ? [
                  {
                      id: 'source-of-funds',
                      title: sourceOfFunds,
                      description: translate('businessInfoStep.sourceOfFunds'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(10),
                  },
                  ...(isOtherCorpayPicklistSelection(values[SOURCE_OF_FUNDS], 'SOURCE_OF_FUNDS')
                      ? [
                            {
                                id: 'other-source-of-funds',
                                title: values[OTHER_SOURCE_OF_FUNDS],
                                description: translate('businessInfoStep.otherSourceOfFunds'),
                                shouldShowRightIcon: true,
                                onPress: () => onMove(10),
                            },
                        ]
                      : []),
                  ...(isOtherCorpayPicklistSelection(values[APPLICANT_TYPE_ID], 'APPLICANT_TYPE')
                      ? [
                            {
                                id: 'other-business-structure',
                                title: values[OTHER_BUSINESS_LEGAL_STRUCTURE],
                                description: translate('businessInfoStep.otherBusinessLegalStructure'),
                                shouldShowRightIcon: true,
                                onPress: () => onMove(10),
                            },
                        ]
                      : []),
                  {
                      id: 'monthly-transactions',
                      title: values[NUMBER_OF_MONTHLY_TRANSACTION],
                      description: translate('businessInfoStep.monthlyTransactions'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(10),
                  },
                  {
                      id: 'frequency-of-transactions',
                      title: frequency,
                      description: translate('businessInfoStep.transactionFrequency'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(10),
                  },
                  {
                      id: 'corpay-account-use',
                      title: corpayAccountUse,
                      description: translate('businessInfoStep.corpayAccountUse'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(10),
                  },
                  {
                      id: 'registered-trade-name',
                      title: values[DBA_OR_REGISTERED_TRADE_NAME],
                      description: translate('businessInfoStep.registeredTradeName'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(11),
                  },
                  {
                      id: 'date-of-incorporation',
                      title: values[DATE_OF_INCORPORATION],
                      description: translate('businessInfoStep.incorporationDate'),
                      shouldShowRightIcon: true,
                      onPress: () => onMove(11),
                  },
              ]
            : []),
        ...(values[COMPANY_COUNTRY_CODE] === CONST.COUNTRY.AU
            ? BUSINESS_ACTIVITY_FIELDS.map(({inputID, label}) => ({
                  id: inputID,
                  title: getActivityTitle(activities[inputID]),
                  description: translate(label),
                  shouldShowRightIcon: true,
                  onPress: () => onMove(12),
              }))
            : []),
    ];

    return (
        <ConfirmationStep
            isEditing={isEditing}
            error={error}
            onNext={onNext}
            onMove={onMove}
            pageTitle={translate('businessInfoStep.letsDoubleCheck')}
            summaryItems={summaryItems}
            isLoading={reimbursementAccount?.isSavingCorpayOnboardingCompanyFields}
            showOnfidoLinks={false}
        />
    );
}

export default Confirmation;
