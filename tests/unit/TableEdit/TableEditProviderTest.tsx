import {act, render} from '@testing-library/react-native';

import type {CommitRows, DraftValues} from '@components/TableEdit/createTableEditStore';
import type {TableEditActions, TableEditSession} from '@components/TableEdit/TableEditContext';
import {TableEditActionsContext, TableEditContext} from '@components/TableEdit/TableEditContext';
import TableEditProvider from '@components/TableEdit/TableEditProvider';

import blurActiveElement from '@libs/Accessibility/blurActiveElement';
import Growl from '@libs/Growl';

import React, {useContext} from 'react';

jest.mock('@components/TableEdit/useIsTableEditAvailable', () => () => true);
jest.mock('@libs/Accessibility/blurActiveElement', () => jest.fn());
jest.mock('@libs/Growl', () => ({__esModule: true, default: {error: jest.fn(), success: jest.fn()}}));

type Captured = {session?: TableEditSession; actions?: TableEditActions};

function Probe({onRender}: {onRender: (session: TableEditSession | undefined, actions: TableEditActions | undefined) => void}) {
    onRender(useContext(TableEditContext), useContext(TableEditActionsContext));
    return null;
}

function renderProvider(commitRows: CommitRows) {
    const captured: Captured = {};
    render(
        <TableEditProvider
            getSavedMessage={(count) => `${count} updated`}
            commitRows={commitRows}
            isSupported
        >
            <Probe
                onRender={(session, actions) => {
                    captured.session = session;
                    captured.actions = actions;
                }}
            />
        </TableEditProvider>,
    );
    act(() => captured.actions?.start());
    return captured;
}

function toPlainObject(drafts: DraftValues) {
    return Object.fromEntries([...drafts].map(([rowKey, fields]) => [rowKey, Object.fromEntries(fields)]));
}

describe('TableEditProvider', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('writes every draft in one commit, reports the number of rows and leaves edit mode', async () => {
        // Given an edit session where one expense changed two fields and another changed one
        const commitRows = jest.fn<ReturnType<CommitRows>, Parameters<CommitRows>>(() => Promise.resolve());
        const captured = renderProvider(commitRows);
        captured.session?.store.setDraft('expense1', 'merchant', 'Bakery');
        captured.session?.store.setDraft('expense1', 'comment', 'Lunch');
        captured.session?.store.setDraft('expense2', 'merchant', 'Florist');

        // When the user saves
        await act(() => captured.actions?.save());

        // Then all drafts go out together, the toast counts expenses rather than fields, and edit mode ends with no drafts left
        expect(commitRows).toHaveBeenCalledTimes(1);
        expect(toPlainObject(commitRows.mock.calls.at(0)?.[0] ?? new Map())).toEqual({
            expense1: {merchant: 'Bakery', comment: 'Lunch'},
            expense2: {merchant: 'Florist'},
        });
        expect(Growl.success).toHaveBeenCalledWith(expect.objectContaining({bodyText: '2 updated'}));
        expect(captured.session?.isActive).toBe(false);
        expect(captured.session?.store.getValues().size).toBe(0);
    });

    it('sends the draft the focused editor cleans up on blur', async () => {
        // Given a merchant still focused with an invalid value, which its blur cleanup reverts to the original
        const commitRows = jest.fn<ReturnType<CommitRows>, Parameters<CommitRows>>(() => Promise.resolve());
        const captured = renderProvider(commitRows);
        captured.session?.store.setDraft('expense1', 'comment', 'Lunch');
        captured.session?.store.setDraft('expense1', 'merchant', '<b>Bakery</b>');
        jest.mocked(blurActiveElement).mockImplementationOnce(() => captured.session?.store.deleteDraft('expense1', 'merchant'));

        // When the user saves
        await act(() => captured.actions?.save());

        // Then the reverted merchant is not sent
        expect(toPlainObject(commitRows.mock.calls.at(0)?.[0] ?? new Map())).toEqual({expense1: {comment: 'Lunch'}});
    });

    it('leaves edit mode without writing when nothing changed', async () => {
        // Given an edit session with no drafts
        const commitRows = jest.fn<ReturnType<CommitRows>, Parameters<CommitRows>>(() => Promise.resolve());
        const captured = renderProvider(commitRows);

        // When the user saves
        await act(() => captured.actions?.save());

        // Then nothing is written or announced, and edit mode ends
        expect(commitRows).not.toHaveBeenCalled();
        expect(Growl.success).not.toHaveBeenCalled();
        expect(captured.session?.isActive).toBe(false);
    });

    it('ignores a second Save press while the first one is still writing', async () => {
        // Given a save that has not finished yet
        let finishCommit = () => {};
        const commitRows = jest.fn<ReturnType<CommitRows>, Parameters<CommitRows>>(
            () =>
                new Promise((resolve) => {
                    finishCommit = resolve;
                }),
        );
        const captured = renderProvider(commitRows);
        captured.session?.store.setDraft('expense1', 'merchant', 'Bakery');
        let firstSave: Promise<void> | undefined;
        act(() => {
            firstSave = captured.actions?.save();
        });

        // When the user presses Save again before it finishes
        await act(() => captured.actions?.save());
        finishCommit();
        await act(() => firstSave);

        // Then the drafts are written only once
        expect(commitRows).toHaveBeenCalledTimes(1);
    });

    it('stays in edit mode with the drafts when the save fails', async () => {
        // Given a save that throws
        const commitRows = jest.fn<ReturnType<CommitRows>, Parameters<CommitRows>>(() => Promise.reject(new Error('Onyx read failed')));
        const captured = renderProvider(commitRows);
        captured.session?.store.setDraft('expense1', 'merchant', 'Bakery');

        // When the user saves
        await act(() => captured.actions?.save());

        // Then an error toast shows, and the user can retry because the session and its draft are kept
        expect(Growl.error).toHaveBeenCalledTimes(1);
        expect(Growl.success).not.toHaveBeenCalled();
        expect(captured.session?.isActive).toBe(true);
        expect(captured.session?.store.getDraft('expense1', 'merchant')).toEqual({value: 'Bakery'});
    });
});
