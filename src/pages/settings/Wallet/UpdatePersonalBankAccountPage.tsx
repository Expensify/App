import ConfirmationPageDefault from '@components/ConfirmationPage/composed/ConfirmationPageDefault';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePersonalBankAccountDiscardConfirmation from '@hooks/usePersonalBankAccountDiscardConfirmation';
import useSubPage from '@hooks/useSubPage';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCompletedStepsForBankAccount} from '@libs/BankAccountUtils';
import Log from '@libs/Log';
import {formatE164PhoneNumber} from '@libs/LoginUtils';
import {isRecord} from '@libs/ObjectUtils';
import {getAddressStreetLines, getCurrentAddress, getStreetLines} from '@libs/PersonalDetailsUtils';

import Navigation from '@navigation/Navigation';

import Address from '@pages/AddPersonalBankAccountPage/substeps/AddressStep';
import LegalName from '@pages/AddPersonalBankAccountPage/substeps/LegalNameStep';
import PhoneNumber from '@pages/AddPersonalBankAccountPage/substeps/PhoneNumberStep';

import {clearPersonalBankAccountErrors, clearPersonalBankAccountFlow, updatePersonalBankAccountInfo} from '@userActions/BankAccounts';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {BankAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {bankAccountByIDSelector} from '@selectors/BankAccount';
import React, {useEffect, useRef} from 'react';
import Onyx from 'react-native-onyx';

const PAGE_NAME = CONST.UPDATE_PERSONAL_BANK_ACCOUNT.PAGE_NAME;

const PAGE_NAMES: string[] = [PAGE_NAME.LEGAL_NAME, PAGE_NAME.ADDRESS, PAGE_NAME.PHONE_NUMBER];

function UpdateLegalName({isEditing, onNext, onMove}: SubPageProps) {
    return (
        <LegalName
            isEditing={isEditing}
            onNext={onNext}
            onMove={onMove}
            enabledWhenOffline={false}
        />
    );
}
UpdateLegalName.displayName = 'UpdateLegalName';

function AddressWithDraft({isEditing, onNext, onMove}: SubPageProps) {
    return (
        <Address
            isEditing={isEditing}
            onNext={onNext}
            onMove={onMove}
            shouldSaveDraft
            shouldHideCountrySelector
            enabledWhenOffline={false}
        />
    );
}
AddressWithDraft.displayName = 'AddressWithDraft';

function DelayedPhoneNumber({isEditing, onNext, onMove}: SubPageProps) {
    return (
        <PhoneNumber
            isEditing={isEditing}
            onNext={onNext}
            onMove={onMove}
            shouldDelayAutoFocus
            enabledWhenOffline={false}
        />
    );
}
DelayedPhoneNumber.displayName = 'DelayedPhoneNumber';

const formPages = [
    {pageName: PAGE_NAME.LEGAL_NAME, component: UpdateLegalName},
    {pageName: PAGE_NAME.ADDRESS, component: AddressWithDraft},
    {pageName: PAGE_NAME.PHONE_NUMBER, component: DelayedPhoneNumber},
];

function getPageNamesForCompletedSteps(completedSteps: number[]): string[] {
    return completedSteps.map((step) => PAGE_NAMES.at(step - 1)).filter((name): name is string => !!name);
}

function getFirstPageName(bankAccount: OnyxEntry<BankAccount>): string {
    const completedSteps = getCompletedStepsForBankAccount(bankAccount);
    const skipPageNames = new Set(getPageNamesForCompletedSteps(completedSteps));
    const firstPage = PAGE_NAMES.find((name) => !skipPageNames.has(name));
    return firstPage ?? PAGE_NAME.LEGAL_NAME;
}

function UpdatePersonalBankAccountPage() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const [personalBankAccount] = useOnyx(ONYXKEYS.PERSONAL_BANK_ACCOUNT);

    const shouldShowSuccess = personalBankAccount?.shouldShowSuccess ?? false;
    const bankAccountID = personalBankAccount?.bankAccountID;
    const [bankAccount] = useOnyx(ONYXKEYS.BANK_ACCOUNT_LIST, {selector: bankAccountByIDSelector(bankAccountID)});

    const hasCheckedBankAccount = useRef(false);
    usePersonalBankAccountDiscardConfirmation({isUpdating: true, onDiscard: clearPersonalBankAccountFlow, onLeave: clearPersonalBankAccountFlow});

    useEffect(() => {
        if (hasCheckedBankAccount.current) {
            return;
        }
        // Check direct entry once. Confirmed cleanup must not trigger another exit from each retained substep.
        hasCheckedBankAccount.current = true;
        if (bankAccountID) {
            return;
        }
        Navigation.goBack(ROUTES.SETTINGS_WALLET);
    }, [bankAccountID]);

    const completedSteps = getCompletedStepsForBankAccount(bankAccount);

    const exitFlow = () => {
        Navigation.goBack(ROUTES.SETTINGS_WALLET);
    };

    const submitPersonalInfo = async (finishData?: unknown) => {
        if (!personalBankAccount?.bankAccountID || personalBankAccount?.isLoading) {
            return;
        }

        const [privatePersonalDetails, personalBankAccountDraft, homeAddressDraft, countryCode = CONST.DEFAULT_COUNTRY_CODE] = await Onyx.multiGet([
            ONYXKEYS.PRIVATE_PERSONAL_DETAILS,
            ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT,
            ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT,
            ONYXKEYS.COUNTRY_CODE,
        ]);

        const existingData = bankAccount?.accountData?.additionalData;
        const currentAddress = getCurrentAddress(privatePersonalDetails);

        const legalFirstName = personalBankAccountDraft?.legalFirstName ?? privatePersonalDetails?.legalFirstName ?? existingData?.firstName ?? existingData?.legalFirstName ?? '';
        const legalLastName = personalBankAccountDraft?.legalLastName ?? privatePersonalDetails?.legalLastName ?? existingData?.lastName ?? existingData?.legalLastName ?? '';

        // Use a single complete source to avoid mixing partial data across sources.
        let addressStreet: string;
        let addressStreet2: string;
        let addressCity: string;
        let addressState: string;
        let addressZipCode: string;

        // AddressStep forwards its form values via finishData so prefilled fields (e.g. auto-filled zip) aren't lost.
        if (
            isRecord(finishData) &&
            typeof finishData.addressStreet === 'string' &&
            !!finishData.addressStreet &&
            typeof finishData.addressStreet2 === 'string' &&
            typeof finishData.addressCity === 'string' &&
            typeof finishData.addressState === 'string' &&
            typeof finishData.addressZipCode === 'string'
        ) {
            addressStreet = finishData.addressStreet;
            addressStreet2 = finishData.addressStreet2;
            addressCity = finishData.addressCity;
            addressState = finishData.addressState;
            addressZipCode = finishData.addressZipCode;
        } else if (personalBankAccountDraft?.addressStreet) {
            // The address step saves the whole submitted address here, while the home address draft holds only the fields the user typed in
            addressStreet = personalBankAccountDraft.addressStreet;
            addressStreet2 = personalBankAccountDraft.addressStreet2 ?? '';
            addressCity = personalBankAccountDraft.addressCity ?? '';
            addressState = personalBankAccountDraft.addressState ?? '';
            addressZipCode = personalBankAccountDraft.addressZipCode ?? '';
        } else if (homeAddressDraft?.addressLine1) {
            addressStreet = homeAddressDraft.addressLine1;
            addressStreet2 = homeAddressDraft.addressLine2 ?? '';
            addressCity = homeAddressDraft.city ?? '';
            addressState = homeAddressDraft.state ?? '';
            addressZipCode = homeAddressDraft.zipPostCode ?? '';
        } else if (existingData?.addressStreet && existingData?.addressCity && existingData?.addressState && existingData?.addressZipCode) {
            const [street1, street2] = getStreetLines(existingData.addressStreet);
            addressStreet = street1 ?? '';
            addressStreet2 = street2 ?? '';
            addressCity = existingData.addressCity;
            addressState = existingData.addressState;
            addressZipCode = existingData.addressZipCode;
        } else if (currentAddress) {
            const [street1, street2] = getAddressStreetLines(currentAddress);
            addressStreet = street1 ?? '';
            addressStreet2 = street2 ?? '';
            addressCity = currentAddress.city ?? '';
            addressState = currentAddress.state ?? '';
            addressZipCode = currentAddress.zip ?? currentAddress.zipPostCode ?? '';
        } else {
            addressStreet = '';
            addressStreet2 = '';
            addressCity = '';
            addressState = '';
            addressZipCode = '';
        }

        // The BE reads companyPhone as the Plaid phone_number and assumes +1 for a bare 10 digit value, so send E.164.
        // The form draft holds whatever the user typed, which can lack a calling code, so apply the country code here.
        const rawPhone = personalBankAccountDraft?.phoneNumber ?? privatePersonalDetails?.phoneNumber ?? existingData?.companyPhone ?? '';
        const phoneNumber = formatE164PhoneNumber(rawPhone, countryCode) ?? '';

        updatePersonalBankAccountInfo(personalBankAccount.bankAccountID, {
            legalFirstName,
            legalLastName,
            addressStreet,
            addressStreet2,
            addressCity,
            addressState,
            addressZipCode,
            phoneNumber,
        });
    };
    const skipPageCandidates = getPageNamesForCompletedSteps(completedSteps);
    if (skipPageCandidates.length >= formPages.length) {
        Log.hmmm('[UpdatePersonalBankAccountPage] All steps already completed but user reached update flow', {bankAccountID});
    }
    const skipPages = skipPageCandidates.length >= formPages.length ? [] : skipPageCandidates;

    const firstPageName = getFirstPageName(bankAccount);
    const firstNonSkippedIndex = formPages.findIndex((p) => p.pageName === firstPageName);

    const {CurrentPage, currentPageName, prevPage, nextPage} = useSubPage({
        pages: formPages,
        onFinished: submitPersonalInfo,
        skipPages,
        startFrom: firstNonSkippedIndex >= 0 ? firstNonSkippedIndex : 0,
        buildRoute: (pageName) => ROUTES.SETTINGS_UPDATE_PERSONAL_BANK_ACCOUNT.getRoute(pageName),
    });

    const handleBackButtonPress = () => {
        clearPersonalBankAccountErrors();
        if (currentPageName === firstPageName) {
            exitFlow();
            return;
        }
        prevPage();
    };

    const handleNextPage = (data?: unknown) => {
        clearPersonalBankAccountErrors();
        nextPage(data);
    };

    if (shouldShowSuccess) {
        return (
            <ScreenWrapper
                includeSafeAreaPaddingBottom
                shouldEnablePickerAvoiding={false}
                shouldShowOfflineIndicator={false}
                testID={UpdatePersonalBankAccountPage.displayName}
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('addPersonalBankAccount.updateSuccessHeader')}
                    onBackButtonPress={exitFlow}
                />
                <ScrollView contentContainerStyle={styles.flexGrow1}>
                    <ConfirmationPageDefault
                        heading={translate('addPersonalBankAccount.updateSuccessTitle')}
                        description={translate('addPersonalBankAccount.updateSuccessMessage')}
                        buttonText={translate('common.continue')}
                        buttonSentryLabel={CONST.SENTRY_LABEL.SETTINGS_WALLET.UPDATE_PERSONAL_BANK_ACCOUNT_SUCCESS_CONTINUE}
                        onButtonPress={exitFlow}
                    />
                </ScrollView>
            </ScreenWrapper>
        );
    }

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            shouldEnableMaxHeight
            testID={UpdatePersonalBankAccountPage.displayName}
        >
            <HeaderWithBackButtonAndTitle
                title={translate('addPersonalBankAccount.updatePersonalInfo')}
                onBackButtonPress={handleBackButtonPress}
            />
            <CurrentPage
                isEditing={false}
                onNext={handleNextPage}
                onMove={() => {}}
            />
            {!!personalBankAccount?.updateError && (
                <DotIndicatorMessage
                    style={[styles.mh5, styles.mb3]}
                    messages={{error: translate(personalBankAccount.updateError)}}
                    type="error"
                />
            )}
        </ScreenWrapper>
    );
}

UpdatePersonalBankAccountPage.displayName = 'UpdatePersonalBankAccountPage';

export default UpdatePersonalBankAccountPage;
export {getFirstPageName};
