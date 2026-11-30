/**
 * Writes the attendees of an expense, from wherever they are picked. A draft takes them straight away, and a saved
 * expense saves them through the API. Both the attendees page and the anchored dropdown save through here, so a pick
 * in either leaves the expense in the same state.
 */
import {setDraftHasUserEdits, setMoneyRequestAttendees} from '@libs/actions/IOU/MoneyRequest';
import {updateMoneyRequestAttendees} from '@libs/actions/IOU/UpdateMoneyRequest';

import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';

import type {OnyxEntry} from 'react-native-onyx';

import type {MoneyRequestUpdateParams} from './useMoneyRequestUpdateParams';

import useNetwork from './useNetwork';

type UseUpdateTransactionAttendeesParams = {
    /** ID of the expense being written to, and of the draft a not-yet-created expense lives in */
    transactionID: string;

    /** The expense as it is stored, which the write builds its report action from and restores if the save fails */
    transaction: OnyxEntry<OnyxTypes.Transaction>;

    /** What a write to a saved expense needs to recompute its violations, read once by the caller */
    updateParams: MoneyRequestUpdateParams;

    /** Whether a saved expense is being edited rather than a draft being filled in */
    isEditing: boolean;
};

type UseUpdateTransactionAttendeesResult = {
    /** Writes `attendees` to the expense */
    updateAttendees: (attendees: Attendee[]) => Promise<void>;
};

function useUpdateTransactionAttendees({
    transactionID,
    transaction,
    updateParams: {readSaveOnlyParams, ...updateParams},
    isEditing,
}: UseUpdateTransactionAttendeesParams): UseUpdateTransactionAttendeesResult {
    const {isOffline} = useNetwork();

    const updateAttendees = async (attendees: Attendee[]) => {
        if (isEditing) {
            const saveOnlyParams = await readSaveOnlyParams();
            updateMoneyRequestAttendees({...updateParams, ...saveOnlyParams, transactionID, transaction, attendees, isOffline});
            return;
        }
        setMoneyRequestAttendees(transactionID, attendees, true);
        setDraftHasUserEdits(transactionID);
    };

    return {updateAttendees};
}

export default useUpdateTransactionAttendees;
