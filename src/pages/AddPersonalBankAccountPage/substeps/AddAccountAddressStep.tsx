/**
 * The address step of the add bank account flow.
 * It keeps what the user types with the flow's own state instead of the home address draft, because the Home address and Company address forms start from that draft.
 * An address left there by a flow that never finished, for example because the app was closed, would show up in those forms.
 */
import useOnyx from '@hooks/useOnyx';
import type {SubPageProps} from '@hooks/useSubPage/types';
import useUnconfirmedBankAccountEdits from '@hooks/useUnconfirmedBankAccountEdits';

import {clearUnconfirmedPersonalBankAccountEdits, setUnconfirmedPersonalBankAccountEdit} from '@userActions/BankAccounts';

import ONYXKEYS from '@src/ONYXKEYS';
import HOME_ADDRESS_INPUT_IDS from '@src/types/form/HomeAddressForm';
import PERSONAL_BANK_ACCOUNT_INPUT_IDS from '@src/types/form/PersonalBankAccountForm';
import type {PersonalBankAccount} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import {submittedAddressSelector} from '@selectors/PersonalBankAccountForm';
import React from 'react';

import AddressStep from './AddressStep';

const BANK_INFO_STEP = PERSONAL_BANK_ACCOUNT_INPUT_IDS.BANK_INFO_STEP;

/** The bank account form's name for each home address field */
const BANK_ACCOUNT_INPUT_IDS: Record<string, string> = {
    [HOME_ADDRESS_INPUT_IDS.ADDRESS_LINE_1]: BANK_INFO_STEP.STREET,
    [HOME_ADDRESS_INPUT_IDS.ADDRESS_LINE_2]: BANK_INFO_STEP.STREET_SECOND,
    [HOME_ADDRESS_INPUT_IDS.CITY]: BANK_INFO_STEP.CITY,
    [HOME_ADDRESS_INPUT_IDS.STATE]: BANK_INFO_STEP.STATE,
    [HOME_ADDRESS_INPUT_IDS.ZIP_POST_CODE]: BANK_INFO_STEP.ZIP_CODE,
    [HOME_ADDRESS_INPUT_IDS.COUNTRY]: BANK_INFO_STEP.COUNTRY,
};

const unconfirmedEditsSelector = (personalBankAccount: OnyxEntry<PersonalBankAccount>) => personalBankAccount?.unconfirmedEdits;

function recordEdit(value: unknown, inputID: string) {
    setUnconfirmedPersonalBankAccountEdit(BANK_ACCOUNT_INPUT_IDS[inputID] ?? inputID, value);
}

function AddAccountAddressStep({isEditing, onNext, onMove}: SubPageProps) {
    const [unconfirmedEdits] = useOnyx(ONYXKEYS.PERSONAL_BANK_ACCOUNT, {selector: unconfirmedEditsSelector});
    const [submittedAddress] = useOnyx(ONYXKEYS.FORMS.PERSONAL_BANK_ACCOUNT_FORM_DRAFT, {selector: submittedAddressSelector});

    // Drops the edit when browser back or a swipe removes a step opened from the confirmation step. A confirmed address is already in the bank account form draft.
    useUnconfirmedBankAccountEdits(isEditing);

    const submitAddress = (data?: unknown) => {
        // The step has just saved the whole address in the bank account form draft
        clearUnconfirmedPersonalBankAccountEdits();
        onNext(data);
    };

    return (
        <AddressStep
            // This step stays mounted under the confirmation step, and its form reads the initial values only once.
            // Without a reset it would still show the old address after the user edits it from there, and Next would put it back.
            key={isEditing ? undefined : submittedAddress}
            isEditing={isEditing}
            onNext={submitAddress}
            onMove={onMove}
            // Going back to an earlier step and in again keeps what the user typed, but a step opened from the confirmation step starts from the confirmed address
            unfinishedAddress={isEditing ? undefined : unconfirmedEdits}
            onValueChange={recordEdit}
        />
    );
}

AddAccountAddressStep.displayName = 'AddAccountAddressStep';

export default AddAccountAddressStep;
