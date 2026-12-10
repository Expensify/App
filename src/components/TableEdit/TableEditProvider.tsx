/**
 * Owns a table's edit session: the draft store, start, Discard, Save and the success toast. Mount it above both the
 * table's toolbar and its list, so drafts outlive rows the list unmounts.
 */
import useLocalize from '@hooks/useLocalize';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import Growl from '@libs/Growl';
import Log from '@libs/Log';

import CONST from '@src/CONST';

import type {ReactNode} from 'react';

import React, {useRef, useState} from 'react';

import type {CommitRows} from './createTableEditStore';

import createTableEditStore from './createTableEditStore';
import {TableEditActionsContext, TableEditContext} from './TableEditContext';
import useIsTableEditAvailable from './useIsTableEditAvailable';

type TableEditProviderProps = {
    /** Toast shown after a save, for the number of rows that had at least one field written */
    getSavedMessage: (rowCount: number) => string;

    /** Writes all drafts at once */
    commitRows: CommitRows;

    /** The table currently shows rows edit mode supports, e.g. a flat expense list rather than grouped results */
    isSupported: boolean;

    /** Runs when edit mode starts, e.g. to clear the selection, which edit mode disables */
    onStart?: () => void;

    children: ReactNode;
};

function TableEditProvider({getSavedMessage, commitRows, isSupported, onStart, children}: TableEditProviderProps) {
    const {translate} = useLocalize();
    const isAvailable = useIsTableEditAvailable() && isSupported;
    const [store] = useState(createTableEditStore);
    const [isStarted, setIsStarted] = useState(false);
    // Blocks a second Save press while the first one is still writing.
    const isSavingRef = useRef(false);

    const isActive = isStarted && isAvailable;

    const exit = () => {
        store.clear();
        setIsStarted(false);
    };

    const start = () => {
        onStart?.();
        setIsStarted(true);
    };

    const save = async () => {
        if (isSavingRef.current) {
            return;
        }
        // Blurring runs the focused editor's blur cleanup, which can revert an invalid value before it is sent.
        blurActiveElement();
        const drafts = store.getValues();
        if (drafts.size === 0) {
            exit();
            return;
        }
        isSavingRef.current = true;
        try {
            await commitRows(drafts);
        } catch (error) {
            isSavingRef.current = false;
            Log.warn('[TableEditProvider] Save failed', {message: String(error)});
            // The drafts stay in the store, so the user can retry.
            Growl.error({bodyText: translate('common.genericErrorMessage'), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
            return;
        }
        isSavingRef.current = false;
        Growl.success({bodyText: getSavedMessage(drafts.size), position: CONST.GROWL.POSITION.BOTTOM_RIGHT});
        exit();
    };

    const session = {store, isAvailable, isActive};
    const actions = {start, discard: exit, save};

    return (
        <TableEditContext.Provider value={session}>
            <TableEditActionsContext.Provider value={actions}>{children}</TableEditActionsContext.Provider>
        </TableEditContext.Provider>
    );
}

export default TableEditProvider;
export type {TableEditProviderProps};
