import useOnyx from '@hooks/useOnyx';

import {clearBulkAction, updateBulkActionReportsLoading, wasBulkActionInitiatedLocally} from '@libs/actions/BulkAction';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {isModalActiveOutsideRHPSelector} from '@selectors/Modal';
import React, {useEffect, useState} from 'react';

import BulkActionStatusModal from './BulkActionStatusModal';

/** Shows the status modal for a bulk action started from Search "Select all", and brings it back after a reload. */
function BulkActionStatusManager() {
    const [bulkActions] = useOnyx(ONYXKEYS.COLLECTION.BULK_ACTION);
    const [openBulkActionID, setOpenBulkActionID] = useState<string | undefined>();

    useEffect(() => {
        updateBulkActionReportsLoading(bulkActions);
    }, [bulkActions]);

    const [isAnyOtherModalActive] = useOnyx(ONYXKEYS.RAM_ONLY_MODAL, {selector: isModalActiveOutsideRHPSelector});

    // A record that already existed when this tab loaded resurfaces after a reload. One started in another tab
    // after that doesn't pop open here until this tab reloads.
    const [recordKeysAtLoad, setRecordKeysAtLoad] = useState<Set<string> | undefined>(undefined);
    if (recordKeysAtLoad === undefined) {
        setRecordKeysAtLoad(new Set(Object.keys(bulkActions ?? {})));
    }

    const [surfaceableKey] =
        Object.entries(bulkActions ?? {}).find(([key, bulkAction]) => {
            // Concierge messages the result, so there is nothing to show here.
            if (!bulkAction || bulkAction.shouldSendFromConcierge) {
                return false;
            }
            return !!recordKeysAtLoad?.has(key) || wasBulkActionInitiatedLocally(key.replace(ONYXKEYS.COLLECTION.BULK_ACTION, ''));
        }) ?? [];
    const surfaceableBulkActionID = surfaceableKey?.replace(ONYXKEYS.COLLECTION.BULK_ACTION, '');

    // Keep the modal open through the switch to shouldSendFromConcierge, and close it once the record is gone.
    // The menu that started the bulk action may still be closing, and iOS can't open a modal on top of it.
    if (!openBulkActionID && surfaceableBulkActionID && !isAnyOtherModalActive) {
        setOpenBulkActionID(surfaceableBulkActionID);
    }
    const bulkAction = openBulkActionID ? bulkActions?.[`${ONYXKEYS.COLLECTION.BULK_ACTION}${openBulkActionID}`] : undefined;
    // The record is deleted once Concierge sends the summary, which shouldn't close the result someone is still reading.
    const [conciergeBulkActionID, setConciergeBulkActionID] = useState<string | undefined>();
    if (bulkAction?.shouldSendFromConcierge && conciergeBulkActionID !== openBulkActionID) {
        setConciergeBulkActionID(openBulkActionID);
    }
    // A failed Concierge request rolls the flag back, so clearing the record closes the modal again.
    if (bulkAction && !bulkAction.shouldSendFromConcierge && conciergeBulkActionID === openBulkActionID) {
        setConciergeBulkActionID(undefined);
    }
    if (openBulkActionID && !bulkAction && conciergeBulkActionID !== openBulkActionID) {
        setOpenBulkActionID(undefined);
    }

    if (!openBulkActionID) {
        return null;
    }

    const handleClose = () => {
        if (!bulkAction || bulkAction.shouldSendFromConcierge) {
            setOpenBulkActionID(undefined);
            return;
        }
        if (bulkAction.state === CONST.BULK_ACTION.STATE.RUNNING) {
            return;
        }
        clearBulkAction(openBulkActionID, bulkAction);
        setOpenBulkActionID(undefined);
    };

    return (
        <BulkActionStatusModal
            key={openBulkActionID}
            bulkActionID={openBulkActionID}
            onClose={handleClose}
        />
    );
}

export default BulkActionStatusManager;
