/**
 * Tracks what the user types in a step opened from the confirmation step, so the discard guard can protect it.
 * It's kept apart from the form draft because the confirmation step submits that draft, and Back must not put values there that were never validated.
 */
import {clearUnconfirmedPersonalBankAccountEdits, setUnconfirmedPersonalBankAccountEdit} from '@userActions/BankAccounts';

import {useEffect} from 'react';

function useUnconfirmedBankAccountEdits(isEditing: boolean) {
    useEffect(() => {
        if (!isEditing) {
            return;
        }
        // A reload can leave edits behind that the reopened form doesn't show
        clearUnconfirmedPersonalBankAccountEdits();
        return clearUnconfirmedPersonalBankAccountEdits;
    }, [isEditing]);

    return isEditing ? (value: unknown, inputID: string) => setUnconfirmedPersonalBankAccountEdit(inputID, value) : undefined;
}

export default useUnconfirmedBankAccountEdits;
