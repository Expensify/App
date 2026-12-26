/** Asks before leaving the add or update bank account flow with unsaved changes. Moving between its steps doesn't ask. */
import {normalizeCountryCode} from '@libs/CountryUtils';
import hasFormChanges from '@libs/hasFormChanges';
import {formatE164PhoneNumber} from '@libs/LoginUtils';
import {getAddressStreetLines, getCurrentAddress} from '@libs/PersonalDetailsUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type {PersonalBankAccountForm} from '@src/types/form/PersonalBankAccountForm';

import useFlowDiscardChangesConfirmation from './useFlowDiscardChangesConfirmation';
import useOnyx from './useOnyx';

const ADD_SCREENS = [SCREENS.ADD_PERSONAL_BANK_ACCOUNT_ROOT, SCREENS.SETTINGS.DYNAMIC_ADD_US_BANK_ACCOUNT];
const UPDATE_SCREENS = [SCREENS.SETTINGS.UPDATE_PERSONAL_BANK_ACCOUNT];

type PersonalBankAccountDiscardOptions = {
    isUpdating?: boolean;
    onDiscard: () => void | Promise<void>;
    onLeave?: () => void;
};

function usePersonalBankAccountDiscardConfirmation({isUpdating = false, onDiscard, onLeave}: PersonalBankAccountDiscardOptions) {
    const [privateDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS, {
        selector: (details) => ({
            legalFirstName: details?.legalFirstName,
            legalLastName: details?.legalLastName,
            phoneNumber: details?.phoneNumber,
            address: getCurrentAddress(details),
        }),
    });
    const [bankState] = useOnyx(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {
        selector: (state) => ({
            bankAccountID: state?.bankAccountID,
            initialPersonalInfo: state?.initialPersonalInfo,
            unconfirmedEdits: state?.unconfirmedEdits,
            shouldShowSuccess: state?.shouldShowSuccess,
        }),
    });
    const [draft] = useOnyx(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT);
    const [addressDraft] = useOnyx(ONYXKEYS.FORMS.HOME_ADDRESS_FORM_DRAFT);
    const [countryCode = CONST.DEFAULT_COUNTRY_CODE] = useOnyx(ONYXKEYS.COUNTRY_CODE);

    // The phone step saves the number in E.164, so a saved number in another format must not look like an edit
    const normalizePhoneNumber = (phoneNumber: string | undefined) => (phoneNumber ? (formatE164PhoneNumber(phoneNumber, countryCode) ?? phoneNumber) : phoneNumber);

    const normalizeDraft = (values: Partial<PersonalBankAccountForm> | null | undefined) => ({...values, phoneNumber: normalizePhoneNumber(values?.phoneNumber)});

    // The saved bank account can't be the baseline, since submitting overwrites it optimistically and a step that replaces another one would then start from the unconfirmed values
    const bankInfo = isUpdating ? bankState?.initialPersonalInfo : undefined;
    const address = normalizeCountryCode(privateDetails?.address);
    const [profileStreet, profileStreet2] = getAddressStreetLines(address);
    const initialValues = {
        routingNumber: '',
        accountNumber: '',
        legalFirstName: bankInfo?.legalFirstName ?? privateDetails?.legalFirstName ?? '',
        legalLastName: bankInfo?.legalLastName ?? privateDetails?.legalLastName ?? '',
        phoneNumber: normalizePhoneNumber(bankInfo?.phoneNumber ?? privateDetails?.phoneNumber) ?? '',
        addressStreet: bankInfo?.addressStreet ?? profileStreet ?? '',
        addressStreet2: bankInfo?.addressStreet2 ?? profileStreet2 ?? '',
        addressCity: bankInfo?.addressCity ?? address?.city ?? '',
        addressState: bankInfo?.addressState ?? address?.state ?? '',
        addressZipCode: bankInfo?.addressZipCode ?? address?.zip ?? '',
        country: isUpdating ? CONST.COUNTRY.US : (address?.country ?? ''),
    };
    const initialAddress = {
        addressLine1: initialValues.addressStreet,
        addressLine2: initialValues.addressStreet2,
        city: initialValues.addressCity,
        state: initialValues.addressState,
        zipPostCode: initialValues.addressZipCode,
        country: initialValues.country,
    };

    const getHasUnsavedChanges = () => {
        // Without a bank account the update page sends the user back to the Wallet, and drafts left by another flow must not stop that
        if (bankState?.shouldShowSuccess || (isUpdating && !bankState?.bankAccountID)) {
            return false;
        }
        return (
            hasFormChanges(normalizeDraft(bankState?.unconfirmedEdits), initialValues) || hasFormChanges(normalizeDraft(draft), initialValues) || hasFormChanges(addressDraft, initialAddress)
        );
    };

    return useFlowDiscardChangesConfirmation({
        screenNames: isUpdating ? UPDATE_SCREENS : ADD_SCREENS,
        // Failures arrive via Onyx rather than a returned rejecting promise. Pending submission never mutes protection.
        getHasUnsavedChanges,
        onDiscard,
        onLeave,
    });
}

export default usePersonalBankAccountDiscardConfirmation;
