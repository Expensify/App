import {
    enablePolicyFeatureCommand,
    resolveCommentDeletionConflicts,
    resolveDuplicationConflictAction,
    resolveEditCommentWithNewAddCommentRequest,
    resolveEnableFeatureConflicts,
    resolveOpenAppDuplicationConflictAction,
    resolveOpenReportDuplicationConflictAction,
    resolveReconnectDuplicationConflictAction,
    resolveReplaceReceiptConflicts,
    resolveVacationDelegateDeletionConflicts,
} from '@libs/actions/RequestConflictUtils';
import AgentZeroOptimisticStore from '@libs/AgentZeroOptimisticStore';
import {WRITE_COMMANDS} from '@libs/API/types';

import CONST from '@src/CONST';
import type {AnyRequest, ConflictActionData} from '@src/types/onyx/Request';

import type {OnyxKey} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

describe('RequestConflictUtils', () => {
    describe('resolveReplaceReceiptConflicts', () => {
        const replace = (transactionID: string, isRollback?: boolean): AnyRequest => ({command: WRITE_COMMANDS.REPLACE_RECEIPT, data: {transactionID}, isRollback});
        const detach = (transactionID: string): AnyRequest => ({command: WRITE_COMMANDS.DETACH_RECEIPT, data: {transactionID}});

        it.each<[string, AnyRequest[], ConflictActionData]>([
            ['empty queue', [], {conflictAction: {type: 'push'}}],
            ['another transaction', [replace('2')], {conflictAction: {type: 'push'}}],
            [
                'multiple replacements with dependencies',
                [replace('1'), {command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '3'}}, replace('2'), replace('1')],
                {conflictAction: {type: 'delete', indices: [0, 3], pushNewRequest: true}},
            ],
            ['same transaction detach', [replace('1'), detach('1'), replace('1')], {conflictAction: {type: 'delete', indices: [2], pushNewRequest: true}}],
            ['another transaction detach', [replace('1'), detach('2'), replace('1')], {conflictAction: {type: 'delete', indices: [0, 2], pushNewRequest: true}}],
            ['previously attempted replacement', [replace('1'), replace('1', true), replace('1')], {conflictAction: {type: 'delete', indices: [2], pushNewRequest: true}}],
        ])('preserves receipt history and unrelated requests with %s', (_case, persistedRequests, expected) => {
            // Given waiting requests that may include a receipt history boundary or another transaction
            // When a new replacement for transaction 1 is prepared
            const result = resolveReplaceReceiptConflicts(persistedRequests, '1');

            // Then only eligible unsent uploads are removed and the new upload is appended after its dependencies
            expect(result).toEqual(expected);
        });

        it('returns the same result without mutating requests when evaluated twice', () => {
            // Given frozen requests, since preparation and insertion both evaluate the resolver
            const persistedRequests = Object.freeze([Object.freeze(replace('1')), Object.freeze(replace('1'))]);

            // When both phases resolve the same requests
            const first = resolveReplaceReceiptConflicts([...persistedRequests], '1');
            const second = resolveReplaceReceiptConflicts([...persistedRequests], '1');

            // Then both phases agree without changing the queue or performing optimistic cleanup
            expect(first).toEqual(second);
            expect(first).toEqual({conflictAction: {type: 'delete', indices: [0, 1], pushNewRequest: true}});
        });
    });

    it.each([['OpenApp'], ['ReconnectApp']])('resolveDuplicationConflictAction when %s do not exist in the queue should push %i', (command) => {
        const persistedRequests = [{command: 'OpenReport'}, {command: 'AddComment'}, {command: 'CloseAccount'}];
        const result = resolveDuplicationConflictAction(persistedRequests, (request) => request.command === command);
        expect(result).toEqual({conflictAction: {type: 'push'}});
    });

    it.each([
        ['OpenApp', 0],
        ['ReconnectApp', 2],
    ])('resolveDuplicationConflictAction when %s exist in the queue should replace at index %i', (command, index) => {
        const persistedRequests = [{command: 'OpenApp'}, {command: 'AddComment'}, {command: 'ReconnectApp'}];
        const result = resolveDuplicationConflictAction(persistedRequests, (request) => request.command === command);
        expect(result).toEqual({conflictAction: {type: 'replace', index}});
    });

    it('replaces the first OpenReport command with reportID 1 in case of duplication conflict', () => {
        const persistedRequests = [
            {command: 'OpenApp'},
            {command: 'AddComment'},
            {command: 'OpenReport', data: {reportID: 1}},
            {command: 'OpenReport', data: {reportID: 2}},
            {command: 'OpenReport', data: {reportID: 3}},
            {command: 'ReconnectApp'},
        ];
        const reportID = 1;
        const result = resolveDuplicationConflictAction(persistedRequests, (request) => request.command === 'OpenReport' && request.data?.reportID === reportID);
        expect(result).toEqual({conflictAction: {type: 'replace', index: 2}});
    });

    it('resolveCommentDeletionConflicts should return push when no special comments are found', () => {
        const persistedRequests = [{command: 'OpenReport'}, {command: 'AddComment', data: {reportActionID: 2}}, {command: 'CloseAccount'}];
        const reportActionID = '1';
        const originalReportID = '1';
        const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);
        expect(result).toEqual({conflictAction: {type: 'push'}});
    });

    it('resolveCommentDeletionConflicts should return delete when special comments are found', () => {
        const persistedRequests = [{command: 'AddComment', data: {reportActionID: '2'}}, {command: 'CloseAccount'}, {command: 'OpenReport'}];
        const reportActionID = '2';
        const originalReportID = '1';
        const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);
        expect(result).toEqual({conflictAction: {type: 'delete', indices: [0], pushNewRequest: false}});
    });

    it('resolveCommentDeletionConflicts completes a pending Concierge turn when an unsent message is deleted offline', () => {
        // Given a Concierge message queued offline with a pending optimistic turn.
        const reportActionID = '2';
        const originalReportID = '1';
        AgentZeroOptimisticStore.addTurn(originalReportID, CONST.ACCOUNT_ID.CONCIERGE, null, {
            questionReportActionID: reportActionID,
            responseReportActionID: 'reply-2',
        });
        const persistedRequests = [{command: WRITE_COMMANDS.ADD_COMMENT, data: {reportActionID}}];

        // When the user deletes that message before the queued send reaches the server.
        const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);

        // Then the queued send is dropped and the local Concierge turn is cleared so thinking does not linger on reconnect.
        expect(result).toEqual({conflictAction: {type: 'delete', indices: [0], pushNewRequest: false}});
        expect(AgentZeroOptimisticStore.getEntry(originalReportID, CONST.ACCOUNT_ID.CONCIERGE)).toBeUndefined();
    });

    it.each([['AddComment'], ['AddAttachment'], ['AddTextAndAttachment']])(
        'resolveCommentDeletionConflicts should return delete when special comments are found and %s is true',
        (commandName) => {
            const updateSpy = jest.spyOn(Onyx, 'update');
            const persistedRequests = [
                {command: commandName, data: {reportActionID: '2'}},
                {command: 'UpdateComment', data: {reportActionID: '2'}},
                {command: 'CloseAccount'},
                {command: 'OpenReport'},
            ];
            const reportActionID = '2';
            const originalReportID = '1';
            const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);
            expect(result).toEqual({conflictAction: {type: 'delete', indices: [0, 1], pushNewRequest: false}});
            expect(updateSpy).toHaveBeenCalledTimes(1);
            updateSpy.mockClear();
        },
    );

    it.each([['UpdateComment'], ['AddEmojiReaction'], ['RemoveEmojiReaction']])(
        'resolveCommentDeletionConflicts should return delete when special comments are found and %s is false',
        (commandName) => {
            const persistedRequests = [{command: commandName, data: {reportActionID: '2'}}, {command: 'CloseAccount'}, {command: 'OpenReport'}];
            const reportActionID = '2';
            const originalReportID = '1';
            const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);
            expect(result).toEqual({conflictAction: {type: 'delete', indices: [0], pushNewRequest: true}});
        },
    );

    it('resolveCommentDeletionConflicts should return push when an OpenReport as thread is found', () => {
        const reportActionID = '2';
        const persistedRequests = [
            {command: 'CloseAccount'},
            {command: 'AddComment', data: {reportActionID}},
            {command: 'OpenReport', data: {parentReportActionID: reportActionID}},
            {command: 'AddComment', data: {reportActionID: '3'}},
            {command: 'OpenReport'},
        ];
        const originalReportID = '1';
        const result = resolveCommentDeletionConflicts(persistedRequests, reportActionID, originalReportID);
        expect(result).toEqual({conflictAction: {type: 'push'}});
    });

    it('resolveEditCommentWithNewAddCommentRequest should return delete and replace when update comment are found and new comment is added', () => {
        const reportActionID = '2';
        const persistedRequests = [
            {command: 'AddComment', data: {reportActionID, reportComment: 'test'}},
            {command: 'UpdateComment', data: {reportActionID, reportComment: 'test edit'}},
            {command: 'UpdateComment', data: {reportActionID, reportComment: 'test edit edit'}},
            {command: 'CloseAccount'},
            {command: 'OpenReport'},
        ];
        const parameters = {reportID: '1', reportActionID, reportComment: 'new edit comment'};
        const addCommentIndex = 0;
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, addCommentIndex);
        expect(result).toEqual({
            conflictAction: {
                type: 'delete',
                indices: [1, 2],
                pushNewRequest: false,
                nextAction: {
                    type: 'replace',
                    index: addCommentIndex,
                    request: {command: 'AddComment', data: {reportID: '1', reportActionID, reportComment: 'new edit comment'}},
                },
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should only replace the add comment with the update comment text when no other update comments are found', () => {
        const reportActionID = '2';
        const persistedRequests = [{command: 'AddComment', data: {reportActionID, reportComment: 'test'}}, {command: 'CloseAccount'}, {command: 'OpenReport'}];
        const parameters = {reportID: '1', reportActionID, reportComment: 'new edit comment'};
        const addCommentIndex = 0;
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, addCommentIndex);
        expect(result).toEqual({
            conflictAction: {
                type: 'replace',
                index: addCommentIndex,
                request: {command: 'AddComment', data: {reportID: '1', reportActionID, reportComment: 'new edit comment'}},
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should drop the queued attachment when the edit removed it', () => {
        const reportActionID = '2';
        const persistedRequests = [{command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file: {uri: 'blob:local'}, attachmentID: '5'}}, {command: 'OpenReport'}];
        const parameters = {reportID: '1', reportActionID, reportComment: 'attachment removed'};
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, ['5']);
        expect(result).toEqual({
            conflictAction: {
                type: 'replace',
                index: 0,
                request: {command: 'AddComment', data: {reportID: '1', reportActionID, reportComment: 'attachment removed'}},
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should drop only the queued attachments the edit removed', () => {
        // Given a queued message with three files and an attachment ID for each
        const reportActionID = '2';
        const persistedRequests = [
            {
                command: 'AddTextAndAttachment',
                // eslint-disable-next-line @typescript-eslint/naming-convention -- the API names extra files file_1, file_2, ...
                data: {reportActionID, reportComment: 'test', file: {uri: 'blob:a'}, file_1: {uri: 'blob:b'}, file_2: {uri: 'blob:c'}, attachmentID: '5', attachmentIDs: '5,6,7'},
            },
        ];
        const parameters = {reportID: '1', reportActionID, reportComment: 'b removed'};

        // When the edit removes the middle file
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, ['6']);

        // Then the request still sends the other two files, renumbered with their own IDs
        expect(result.conflictAction).toEqual({
            type: 'replace',
            index: 0,
            request: {
                command: 'AddTextAndAttachment',
                // eslint-disable-next-line @typescript-eslint/naming-convention -- the API names extra files file_1, file_2, ...
                data: {reportID: '1', reportActionID, reportComment: 'b removed', file: {uri: 'blob:a'}, file_1: {uri: 'blob:c'}, attachmentID: '5', attachmentIDs: '5,7'},
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should move the remaining queued attachment into the first slot', () => {
        // Given a queued message with three files
        const reportActionID = '2';
        const persistedRequests = [
            {
                command: 'AddTextAndAttachment',
                // eslint-disable-next-line @typescript-eslint/naming-convention -- the API names extra files file_1, file_2, ...
                data: {reportActionID, reportComment: 'test', file: {uri: 'blob:a'}, file_1: {uri: 'blob:b'}, file_2: {uri: 'blob:c'}, attachmentID: '5', attachmentIDs: '5,6,7'},
            },
        ];
        const parameters = {reportID: '1', reportActionID, reportComment: 'only b left'};

        // When the edit removes the first and last files
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, ['5', '7']);

        // Then the request sends the one file left as a single attachment
        expect(result.conflictAction).toEqual({
            type: 'replace',
            index: 0,
            request: {
                command: 'AddTextAndAttachment',
                data: {reportID: '1', reportActionID, reportComment: 'only b left', file: {uri: 'blob:b'}, attachmentID: '6'},
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should rename the queued attachment when the edit renamed it', () => {
        // Given a text-and-attachment request still queued, with the file picked on native as a plain object
        const reportActionID = '2';
        const attachmentID = '5';
        const persistedRequests = [
            {command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file: {uri: 'blob:local', name: 'data.csv'}, attachmentID}},
            {command: 'OpenReport'},
        ];
        const parameters = {reportID: '1', reportActionID, reportComment: 'text edited'};

        // When an edit renames the attachment before the request is sent
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, [], {[attachmentID]: 'renamed.csv'});

        // Then the queued request carries the edited text and the file under its new name, since the server names the attachment after the upload
        expect(result).toEqual({
            conflictAction: {
                type: 'replace',
                index: 0,
                request: {
                    command: 'AddTextAndAttachment',
                    data: {reportID: '1', reportActionID, reportComment: 'text edited', file: {uri: 'blob:local', name: 'renamed.csv'}, attachmentID},
                },
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should keep the extension when the new name has none', () => {
        // Given a queued attachment the editor renames to a bare word
        const reportActionID = '2';
        const attachmentID = '5';
        const persistedRequests = [
            {command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file: {uri: 'blob:local', name: 'data.csv'}, attachmentID}},
            {command: 'OpenReport'},
        ];
        const parameters = {reportID: '1', reportActionID, reportComment: 'text edited'};

        // When the rename is applied to the queued file
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, [], {[attachmentID]: 'report'});

        // Then the original extension travels with it, because the server names the stored file after the upload and
        // a download can only add back an extension the stored copy already has
        expect(result).toEqual({
            conflictAction: {
                type: 'replace',
                index: 0,
                request: {
                    command: 'AddTextAndAttachment',
                    data: {reportID: '1', reportActionID, reportComment: 'text edited', file: {uri: 'blob:local', name: 'report.csv'}, attachmentID},
                },
            },
        });
    });

    it('resolveEditCommentWithNewAddCommentRequest should rebuild a renamed File, whose name cannot be reassigned', () => {
        // Given a queued request whose attachment is a web File, where the name is read-only
        const reportActionID = '2';
        const attachmentID = '5';
        const file = new File(['id,total\n1,2'], 'data.csv', {type: 'text/csv'});
        const queuedRequest = {command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file, attachmentID}};
        const persistedRequests = [queuedRequest, {command: 'OpenReport'}];
        const parameters = {reportID: '1', reportActionID, reportComment: 'text edited'};

        // When an edit renames the attachment before the request is sent
        resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, [], {[attachmentID]: 'renamed.csv'});
        const renamedFile = queuedRequest.data.file;

        // Then a new File under the new name replaces it and keeps the original type
        expect(renamedFile).toBeInstanceOf(File);
        expect(renamedFile.name).toBe('renamed.csv');
        expect(renamedFile.type).toBe('text/csv');
    });

    it('resolveEditCommentWithNewAddCommentRequest should keep the native upload properties when it renames a File', () => {
        // Given a queued attachment shaped the way readFileAsync builds one for the native share flow
        const reportActionID = '2';
        const attachmentID = '5';
        const localUri = 'file:///storage/emulated/0/Android/data/com.expensify.chat/files/Download/Receipts-Upload/data.csv';
        const file = Object.assign(new File(['id,total\n1,2'], 'data.csv', {type: 'text/csv'}), {uri: localUri, source: localUri});
        const queuedRequest = {command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file, attachmentID}};
        const persistedRequests = [queuedRequest, {command: 'OpenReport'}];
        const parameters = {reportID: '1', reportActionID, reportComment: 'text edited'};

        // When an offline edit renames it
        resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0, [], {[attachmentID]: 'renamed.csv'});
        const renamedFile = queuedRequest.data.file;

        // Then the properties the native payload reads to find the file on disk survive the rename
        expect(renamedFile.name).toBe('renamed.csv');
        expect(renamedFile.source).toBe(localUri);
        expect(renamedFile.uri).toBe(localUri);
    });

    it('resolveEditCommentWithNewAddCommentRequest should keep the queued attachment when the edit kept it', () => {
        const reportActionID = '2';
        const persistedRequests = [{command: 'AddTextAndAttachment', data: {reportActionID, reportComment: 'test', file: {uri: 'blob:local'}, attachmentID: '5'}}, {command: 'OpenReport'}];
        const parameters = {reportID: '1', reportActionID, reportComment: 'text edited'};
        const result = resolveEditCommentWithNewAddCommentRequest(persistedRequests, parameters, reportActionID, 0);
        expect(result).toEqual({
            conflictAction: {
                type: 'replace',
                index: 0,
                request: {
                    command: 'AddTextAndAttachment',
                    data: {reportID: '1', reportActionID, reportComment: 'text edited', file: {uri: 'blob:local'}, attachmentID: '5'},
                },
            },
        });
    });

    it.each(enablePolicyFeatureCommand)('resolveEnableFeatureConflicts should return push when the same enable feature API is not found', (commandName) => {
        const persistedRequests = [{command: commandName, data: {policyID: '1', enabled: true}}];
        const parameters = {policyID: '2', enabled: false};
        const result = resolveEnableFeatureConflicts(commandName, persistedRequests, parameters);
        expect(result).toEqual({conflictAction: {type: 'push'}});
    });

    it.each(enablePolicyFeatureCommand)('resolveEnableFeatureConflicts should return delete when the same enable feature API is found', (commandName) => {
        const persistedRequests = [{command: commandName, data: {policyID: '1', enabled: true}}];
        const parameters = {policyID: '1', enabled: false};
        const result = resolveEnableFeatureConflicts(commandName, persistedRequests, parameters);
        expect(result).toEqual({
            conflictAction: {
                type: 'delete',
                indices: [0],
                pushNewRequest: false,
            },
        });
    });

    describe('resolveOpenReportDuplicationConflictAction', () => {
        it.each([WRITE_COMMANDS.CHANGE_REPORT_POLICY, WRITE_COMMANDS.CHANGE_REPORT_POLICY_AND_INVITE_SUBMITTER])('queues a fresh OpenReport after %s', (command) => {
            // Given a report opened offline before the user moves it to another workspace
            const open = {command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}};
            const move = {command, data: {reportID: '1'}};

            // When the report requests the destination settings and then refreshes again
            const first = resolveOpenReportDuplicationConflictAction<OnyxKey>([open, move], open.data);
            const repeat = resolveOpenReportDuplicationConflictAction<OnyxKey>([open, move, open], open.data);

            // Then only the request after the move can load the destination settings
            expect(first).toEqual({conflictAction: {type: 'push'}});
            expect(repeat).toEqual({conflictAction: {type: 'replace', index: 2}});
        });

        it('still replaces an OpenReport when a different report changes workspace', () => {
            // Given a queued workspace change for another report
            const open = {command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}};
            const move = {command: WRITE_COMMANDS.CHANGE_REPORT_POLICY, data: {reportID: '2'}};

            // When the original report is opened again
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>([open, move], open.data);

            // Then the unrelated move does not require another request
            expect(result).toEqual({conflictAction: {type: 'replace', index: 0}});
        });

        it('returns push when no matching OpenReport for the reportID exists in the queue', () => {
            const persistedRequests = [{command: 'OpenApp'}, {command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '2'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1'});
            expect(result).toEqual({conflictAction: {type: 'push'}});
        });

        it('keeps a queued newest-page request when the same report is opened at a linked message', () => {
            // Given a queued OpenReport that loads the newest page of a report
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}}];

            // When the same report is opened at a linked message, which loads the page around that message
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1', reportActionID: '100'});

            // Then both requests stay queued, because replacing the first one would mean the newest page is never loaded
            expect(result).toEqual({conflictAction: {type: 'push'}});
        });

        it('keeps a queued linked-message request when the newest page of the same report is requested', () => {
            // Given a queued OpenReport that loads the page around a linked message
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1', reportActionID: '100'}}];

            // When the newest page of the same report is requested
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1'});

            // Then both requests stay queued, because they load different pages
            expect(result).toEqual({conflictAction: {type: 'push'}});
        });

        it('replaces a queued request for the same linked message', () => {
            // Given a queued OpenReport for a linked message
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1', reportActionID: '100'}}];

            // When the same linked message is requested again
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1', reportActionID: '100'});

            // Then the new request replaces the queued one, because both load the same page
            expect(result).toEqual({conflictAction: {type: 'replace', index: 0}});
        });

        it('treats an empty reportActionID as a request for the newest page', () => {
            // Given a queued OpenReport without a linked message
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}}];

            // When the report is requested again with the empty reportActionID that a cleared route param leaves behind
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1', reportActionID: ''});

            // Then the new request replaces the queued one, because both load the newest page
            expect(result).toEqual({conflictAction: {type: 'replace', index: 0}});
        });

        it('returns noAction when the queued OpenReport carries guidedSetupData', () => {
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1', guidedSetupData: '[{}]'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1'});
            expect(result).toEqual({conflictAction: {type: 'noAction'}});
        });

        it('returns noAction when the queued request carries accountIDList but the new one has no participants', () => {
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1', accountIDList: '10,20'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1'});
            expect(result).toEqual({conflictAction: {type: 'noAction'}});
        });

        it('replaces when the new request also carries an accountIDList', () => {
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1', accountIDList: '10,20'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1', accountIDList: '10,20'});
            expect(result).toEqual({conflictAction: {type: 'replace', index: 0}});
        });

        it('replaces when neither queued nor new request has participants', () => {
            const persistedRequests = [{command: 'OpenApp'}, {command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1'});
            expect(result).toEqual({conflictAction: {type: 'replace', index: 1}});
        });

        it('replaces when the queued request has no participants but the new request does', () => {
            const persistedRequests = [{command: WRITE_COMMANDS.OPEN_REPORT, data: {reportID: '1'}}];
            const result = resolveOpenReportDuplicationConflictAction<OnyxKey>(persistedRequests, {reportID: '1', accountIDList: '10,20'});
            expect(result).toEqual({conflictAction: {type: 'replace', index: 0}});
        });
    });

    describe('resolveVacationDelegateDeletionConflicts', () => {
        it('drops a queued self-service set and keeps a domain admin set for a member', () => {
            // Given a self-service set queued offline (e.g. a changed clear after date) next to a domain admin's set for a member
            const persistedRequests = [
                {command: WRITE_COMMANDS.SET_VACATION_DELEGATE, data: {vacationDelegateEmail: 'delegate@example.com', clearAfter: '2026-10-02 06:59:59'}},
                {command: 'OpenReport'},
                {command: WRITE_COMMANDS.SET_VACATION_DELEGATE, data: {vacationDelegateEmail: 'delegate@example.com', domainAccountID: 123}},
            ];

            // When the user removes their own delegate
            const result = resolveVacationDelegateDeletionConflicts<OnyxKey>(persistedRequests);

            // Then only the self-service set is dropped, since its response would bring the removed delegate back, and the removal is still sent
            expect(result).toEqual({conflictAction: {type: 'delete', indices: [0], pushNewRequest: true}});
        });

        it('pushes when no self-service set is queued', () => {
            // Given a queue with only unrelated requests and a domain admin's set for a member
            const persistedRequests = [{command: 'OpenReport'}, {command: WRITE_COMMANDS.SET_VACATION_DELEGATE, data: {domainAccountID: 123}}];

            // When the user removes their own delegate
            const result = resolveVacationDelegateDeletionConflicts<OnyxKey>(persistedRequests);

            // Then nothing is dropped and the removal is pushed as usual
            expect(result).toEqual({conflictAction: {type: 'push'}});
        });
    });

    const openApp = (): AnyRequest => ({command: WRITE_COMMANDS.OPEN_APP});
    const fullReconnect = (): AnyRequest => ({command: WRITE_COMMANDS.RECONNECT_APP});
    const drop = {conflictAction: {type: 'noAction'}};
    const push = {conflictAction: {type: 'push'}};

    describe('resolveReconnectDuplicationConflictAction', () => {
        const incrementalReconnect = (updateIDFrom: number): AnyRequest => ({command: WRITE_COMMANDS.RECONNECT_APP, data: {updateIDFrom}});

        // Redundant incoming reconnect is dropped (noAction); a wider one is pushed. A wider one also
        // deletes a narrower request that is only queued (redundant now), but can't delete an in-flight one.
        const replaceQueued = {conflictAction: {type: 'delete', indices: [0], pushNewRequest: true}};
        it.each([
            ['full', 'full', drop, drop, fullReconnect(), fullReconnect()],
            ['full', 'incremental', drop, drop, fullReconnect(), incrementalReconnect(500)],
            ['incremental(500)', 'incremental(600)', drop, drop, incrementalReconnect(500), incrementalReconnect(600)],
            ['incremental(500)', 'incremental(500)', drop, drop, incrementalReconnect(500), incrementalReconnect(500)],
            ['incremental(500)', 'full', push, replaceQueued, incrementalReconnect(500), fullReconnect()],
            ['incremental(500)', 'incremental(400)', push, replaceQueued, incrementalReconnect(500), incrementalReconnect(400)],
            ['OpenApp', 'incremental', drop, drop, openApp(), incrementalReconnect(500)],
        ])('live %s vs incoming reconnect %s', (_live, _incoming, expectedOngoing, expectedQueued, live: AnyRequest, incoming: AnyRequest) => {
            // Decided against the in-flight (ongoing) request, which can never be deleted.
            expect(resolveReconnectDuplicationConflictAction([], live, incoming)).toEqual(expectedOngoing);
            // And against a waiting-queue request, which a wider incoming one can replace.
            expect(resolveReconnectDuplicationConflictAction([live], null, incoming)).toEqual(expectedQueued);
        });

        // OpenApp only ever appears on the live side here (it covers an incoming reconnect because it
        // re-fetches everything). An incoming OpenApp does not use this resolver: it goes through
        // resolveOpenAppDuplicationConflictAction, covered below and end-to-end by "OpenApp should replace
        // same requests" in tests/actions/SessionTest.ts.
        it('pushes when no reconnect-family request is live', () => {
            expect(resolveReconnectDuplicationConflictAction([], null, fullReconnect())).toEqual({conflictAction: {type: 'push'}});
        });

        it('ignores unrelated commands in the queue when deciding coverage', () => {
            const persistedRequests: AnyRequest[] = [{command: 'AddComment'}, {command: 'OpenReport', data: {reportID: '1'}}];
            // No reconnect-family request is live, so an incoming reconnect is pushed.
            expect(resolveReconnectDuplicationConflictAction(persistedRequests, null, fullReconnect())).toEqual({conflictAction: {type: 'push'}});
            // A queued full reconnect alongside unrelated commands still covers an incoming incremental one.
            expect(resolveReconnectDuplicationConflictAction([...persistedRequests, fullReconnect()], null, incrementalReconnect(500))).toEqual({conflictAction: {type: 'noAction'}});
        });
    });

    describe('resolveOpenAppDuplicationConflictAction', () => {
        const replaceQueued = (index: number) => ({conflictAction: {type: 'replace', index}});
        it.each([
            ['an OpenApp is in flight', [], openApp(), true, drop],
            ['an OpenApp is in flight and the caller opted out', [], openApp(), false, push],
            ['an OpenApp is both in flight and queued', [openApp()], openApp(), true, drop],
            ['only a reconnect is in flight', [], fullReconnect(), true, push],
            ['nothing is live', [], null, true, push],
            ['an OpenApp is queued behind unrelated commands', [{command: 'AddComment'}, openApp()], null, true, replaceQueued(1)],
            ['an OpenApp is queued and the caller opted out', [openApp()], null, false, replaceQueued(0)],
        ])('%s', (_case, persistedRequests: AnyRequest[], ongoingRequest: AnyRequest | null, shouldDedupeWithInFlight: boolean, expected) => {
            expect(resolveOpenAppDuplicationConflictAction(persistedRequests, ongoingRequest, shouldDedupeWithInFlight)).toEqual(expected);
        });
    });
});
