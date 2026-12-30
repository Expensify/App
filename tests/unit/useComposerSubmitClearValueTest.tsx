/** Exercises optional clear values at the actual submission hook. */
import {act, renderHook} from '@testing-library/react-native';

import type * as UseSidePanelActionsModule from '@hooks/useSidePanelActions';

import type * as ReportModule from '@libs/actions/Report';
import {addAttachmentWithComment, addComment, setIsComposerFullSize} from '@libs/actions/Report';
import {createTaskFromMarkdown} from '@libs/actions/Task';
import type * as ActiveSpansModule from '@libs/telemetry/activeSpans';
import getSendMessageListWeight from '@libs/telemetry/getSendMessageListWeight';
import type * as SendMessageSpansModule from '@libs/telemetry/sendMessageSpans';

import type * as ComposerContextModule from '@pages/inbox/report/ReportActionCompose/ComposerContext';
import useComposerSubmit from '@pages/inbox/report/ReportActionCompose/useComposerSubmit';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';

const mockPublishDraft = jest.fn<void, [string]>();
const mockClearComposer = jest.fn<void, []>();
const mockScrollOffsetRef = {current: 100000};
const mockMeta = createMock<ReturnType<typeof ComposerContextModule.useComposerMeta>>({composerRef: {current: null}, attachmentFileRef: {current: null}, textRef: {current: ''}});
const mockEditState = createMock<ReturnType<typeof ComposerContextModule.useComposerEditState>>({
    isEditingInComposer: false,
    didResetComposerHeightWhileEditing: false,
    effectiveDraft: '',
    editingState: CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.OFF,
});

jest.mock('@hooks/useAncestors', () => () => []);
jest.mock('@hooks/useCurrentUserPersonalDetails', () => () => ({accountID: 1}));
jest.mock('@hooks/useDelegateAccountID', () => () => undefined);
jest.mock('@hooks/useIsInSidePanel', () => () => false);
jest.mock('@hooks/usePermissions', () => () => ({isBetaEnabled: () => false}));
jest.mock('@hooks/useReportIsArchived', () => () => false);
jest.mock('@hooks/useSidePanelActions', () => () => ({
    openSidePanel: jest.fn<
        ReturnType<ReturnType<typeof UseSidePanelActionsModule.default>['openSidePanel']>,
        Parameters<ReturnType<typeof UseSidePanelActionsModule.default>['openSidePanel']>
    >(),
}));
jest.mock('@react-navigation/native', () => ({useRoute: () => ({name: 'Report'})}));
jest.mock('@pages/inbox/ActionListContext', () => ({useActionListContext: () => ({scrollOffsetRef: mockScrollOffsetRef})}));
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerContext', () => ({
    useComposerMeta: () => mockMeta,
    useComposerActions: () => ({clearComposer: mockClearComposer}),
    useComposerSendState: () => ({isSendDisabled: false}),
    useComposerEditState: () => mockEditState,
    useComposerEditActions: () => ({
        publishDraft: mockPublishDraft,
        setDidResetComposerHeightWhileEditing: jest.fn<
            ReturnType<ReturnType<typeof ComposerContextModule.useComposerEditActions>['setDidResetComposerHeightWhileEditing']>,
            Parameters<ReturnType<typeof ComposerContextModule.useComposerEditActions>['setDidResetComposerHeightWhileEditing']>
        >(),
    }),
}));
jest.mock('@pages/inbox/report/ReportActionCompose/useComposerReportData', () => () => ({report: undefined, effectiveTransactionThreadReportID: undefined}));
jest.mock('@pages/inbox/report/ReportActionCompose/useSidePanelContext', () => () => undefined);
jest.mock('@libs/actions/Report', () => ({
    addAttachmentWithComment: jest.fn<ReturnType<typeof ReportModule.addAttachmentWithComment>, Parameters<typeof ReportModule.addAttachmentWithComment>>(),
    addComment: jest.fn<ReturnType<typeof ReportModule.addComment>, Parameters<typeof ReportModule.addComment>>(),
    clearAgentZeroProcessingIndicator: jest.fn<ReturnType<typeof ReportModule.clearAgentZeroProcessingIndicator>, Parameters<typeof ReportModule.clearAgentZeroProcessingIndicator>>(),
    setIsComposerFullSize: jest.fn<ReturnType<typeof ReportModule.setIsComposerFullSize>, Parameters<typeof ReportModule.setIsComposerFullSize>>(),
}));
jest.mock('@libs/actions/Task', () => ({createTaskFromMarkdown: jest.fn<ReturnType<typeof createTaskFromMarkdown>, Parameters<typeof createTaskFromMarkdown>>(() => false)}));
jest.mock('@libs/ReportActionsUtils', () => ({getAllReportActions: () => []}));
jest.mock('@libs/ReportUtils', () => ({isConciergeChatReport: () => false, canUserPerformWriteAction: () => true, generateReportID: () => '2'}));
jest.mock('@libs/NumberUtils', () => ({rand64: () => '3'}));
jest.mock('@libs/telemetry/activeSpans', () => ({
    startSpan: jest.fn<ReturnType<typeof ActiveSpansModule.startSpan>, Parameters<typeof ActiveSpansModule.startSpan>>(),
}));
jest.mock('@libs/telemetry/getSendMessageListWeight', () => jest.fn(() => ({reportActionCount: 0, moneyRequestPreviewCount: 0})));
jest.mock('@libs/telemetry/getSendMessageSource', () => () => 'report');
jest.mock('@libs/telemetry/sendMessageSpans', () => ({
    getSendMessageVisibleSpanID: () => 'span',
    startSendMessageVisibleSpan: jest.fn<ReturnType<typeof SendMessageSpansModule.startSendMessageVisibleSpan>, Parameters<typeof SendMessageSpansModule.startSendMessageVisibleSpan>>(),
}));

describe('useComposerSubmit clear values', () => {
    beforeEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
        mockMeta.attachmentFileRef.current = null;
        mockEditState.isEditingInComposer = false;
        mockScrollOffsetRef.current = 100000;
    });

    it.each(['comment', 'edit', 'attachment'] as const)('handles normalized empty input in the %s branch', async (submission) => {
        // Given web Composer normalizes an omitted live-markdown value to an empty string.
        mockEditState.isEditingInComposer = submission === 'edit';
        if (submission === 'attachment') {
            mockMeta.attachmentFileRef.current = {uri: 'file:///photo.png', name: 'photo.png', type: 'image/png'};
        }
        const {result} = renderHook(() => useComposerSubmit('1'));

        // When the normalized clear value reaches the actual submission hook.
        await act(async () => {
            await result.current.validateAndSubmitDraft('');
        });

        // Then empty comments are skipped, while edits and attachments retain their existing empty-text behavior.
        expect(addComment).not.toHaveBeenCalled();
        expect(createTaskFromMarkdown).not.toHaveBeenCalled();
        expect(mockClearComposer).not.toHaveBeenCalled();
        if (submission === 'edit') {
            expect(mockPublishDraft).toHaveBeenCalledWith('');
            expect(addAttachmentWithComment).not.toHaveBeenCalled();
        } else if (submission === 'attachment') {
            expect(addAttachmentWithComment).toHaveBeenCalledWith(expect.objectContaining({text: ''}));
            expect(mockPublishDraft).not.toHaveBeenCalled();
        } else {
            expect(mockPublishDraft).not.toHaveBeenCalled();
            expect(addAttachmentWithComment).not.toHaveBeenCalled();
        }
        expect(mockMeta.attachmentFileRef.current).toBeNull();
    });

    it('retains trimmed strings in the edit, comment and attachment branches', async () => {
        // Given each existing valid branch receives an actual string.
        const {result, rerender} = renderHook(() => useComposerSubmit('1'));

        // When ordinary strings pass through the same submission interface.
        await act(async () => {
            await result.current.validateAndSubmitDraft(' hello ');
        });
        mockEditState.isEditingInComposer = true;
        rerender({});
        await act(async () => {
            await result.current.validateAndSubmitDraft(' edited ');
        });
        mockMeta.attachmentFileRef.current = {uri: 'file:///photo.png', name: 'photo.png', type: 'image/png'};
        await act(async () => {
            await result.current.validateAndSubmitDraft(' attached ');
        });

        // Then existing processing retains trimming and branch ownership.
        expect(addComment).toHaveBeenCalledWith(expect.objectContaining({text: 'hello'}));
        expect(mockPublishDraft).toHaveBeenCalledWith('edited');
        expect(addAttachmentWithComment).toHaveBeenCalledWith(expect.objectContaining({text: 'attached'}));
        expect(mockMeta.attachmentFileRef.current).toBeNull();
    });

    it('uses the stored quick action when a task is created from the message', async () => {
        // Given a stored quick action that createTaskFromMarkdown can use to update the quick action
        const quickAction = {action: CONST.QUICK_ACTIONS.ASSIGN_TASK, chatReportID: '7'};
        await Onyx.set(ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE, quickAction);
        const {result} = renderHook(() => useComposerSubmit('1'));

        // When a task message is submitted
        await act(async () => {
            await result.current.validateAndSubmitDraft('[] buy milk');
        });

        // Then the stored quick action reaches the task action
        expect(createTaskFromMarkdown).toHaveBeenCalledWith(expect.objectContaining({text: '[] buy milk', quickAction}));
    });

    it('uses the stored Concierge report ID to send into a Concierge thread', async () => {
        // Given the report being submitted to is the stored Concierge chat
        await Onyx.set(ONYXKEYS.CONCIERGE_REPORT_ID, '1');
        const {result} = renderHook(() => useComposerSubmit('1'));

        // When a comment is submitted
        await act(async () => {
            await result.current.validateAndSubmitDraft('hello');
        });

        // Then the stored ID reaches the action and a Concierge thread is started
        expect(addComment).toHaveBeenCalledWith(expect.objectContaining({conciergeReportID: '1', conciergeThreadReportID: '2'}));

        // When an attachment is submitted
        mockMeta.attachmentFileRef.current = {uri: 'file:///photo.png', name: 'photo.png', type: 'image/png'};
        await act(async () => {
            await result.current.validateAndSubmitDraft('attached');
        });

        // Then the attachment action gets the same stored ID and thread
        expect(addAttachmentWithComment).toHaveBeenCalledWith(expect.objectContaining({conciergeReportID: '1', conciergeThreadReportID: '2'}));
    });

    it('measures the list weight for the signed-in account when a comment is sent while scrolled to the bottom', async () => {
        // Given the chat is scrolled to the bottom
        mockScrollOffsetRef.current = 0;
        const {result} = renderHook(() => useComposerSubmit('1'));

        // When a comment is submitted
        await act(async () => {
            await result.current.validateAndSubmitDraft('hello');
        });

        // Then the report's actions are counted for the signed-in account, so actions whispered to others are left out
        expect(getSendMessageListWeight).toHaveBeenCalledWith([], 1, '1', true);
    });

    it('resets a stored full size composer when the draft is submitted', async () => {
        // Given the composer of this report is stored as full size
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_IS_COMPOSER_FULL_SIZE}1`, true);
        const {result} = renderHook(() => useComposerSubmit('1'));

        // When the draft is submitted with Enter or the send button
        await act(async () => {
            await result.current.submitDraftAndClearComposer();
        });

        // Then the composer size is reset and the composer is cleared to send the message
        expect(setIsComposerFullSize).toHaveBeenCalledWith('1', false);
        expect(mockClearComposer).toHaveBeenCalledTimes(1);
    });
});
