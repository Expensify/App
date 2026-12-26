import {fireEvent, render, screen} from '@testing-library/react-native';

import {LocaleContextProvider} from '@components/LocaleContextProvider';

import TodoCardComments from '@pages/TodoStack/TodoCardComments';
import type {TodoCardData} from '@pages/TodoStack/useTodoCardData';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {DecisionName, ReportAction} from '@src/types/onyx';

import type ReactNative from 'react-native';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const THREAD_REPORT_ID = '20';
const FLAGGED_TEXT = 'Flagged comment text';
const CURRENT_USER_ACCOUNT_ID = 5;
const OTHER_ACCOUNT_ID = 9;

jest.mock('@hooks/useOpenReport', () => ({
    __esModule: true,
    default: () => jest.fn(),
}));

// The composer and its static copy, which these tests don't look at.
jest.mock(
    '@pages/inbox/report/ReportActionCompose/ComposerProvider',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerInputArea', () => () => null);
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerPlaceholderInput', () => () => null);
jest.mock('@pages/inbox/report/ReportActionCompose/ComposerPlaceholderBox', () => {
    const {View} = jest.requireActual<typeof ReactNative>('react-native');
    return () => <View testID="composerPlaceholder" />;
});
jest.mock('@pages/inbox/report/ReportActionCompose/useComposerPlaceholder', () => ({
    __esModule: true,
    default: () => undefined,
    getAIPlaceholderKeyForReport: () => undefined,
}));

function createCardData(canComment = true) {
    return createMock<TodoCardData>({
        transactionThreadReportID: THREAD_REPORT_ID,
        transactionThreadReport: {reportID: THREAD_REPORT_ID},
        isIOUActionLoading: false,
        canComment,
    });
}

function createComment(reportActionID: string, text: string, overrides: Partial<ReportAction> = {}, moderationDecision?: DecisionName): ReportAction {
    return createMock<ReportAction>({
        reportActionID,
        actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
        actorAccountID: 1,
        created: '2026-01-01 10:00:00.000',
        message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: text, text, ...(moderationDecision ? {moderationDecision: {decision: moderationDecision}} : {})}],
        ...overrides,
    });
}

function renderComments(canComment = true) {
    return render(
        <LocaleContextProvider>
            <TodoCardComments
                data={createCardData(canComment)}
                isPreview={false}
                togglePreviousCommentsSentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.TOGGLE_PREVIOUS_COMMENTS}
            />
        </LocaleContextProvider>,
    );
}

describe('TodoCardComments', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it.each([
        {name: 'hidden by a moderator', decision: CONST.MODERATION.MODERATOR_DECISION_HIDDEN},
        {name: 'waiting to be hidden', decision: CONST.MODERATION.MODERATOR_DECISION_PENDING_HIDE},
    ])('shows the flagged notice instead of a comment $name', async ({decision}) => {
        // Given a thread comment a moderator flagged, whose text is still stored
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {flagged: createComment('flagged', FLAGGED_TEXT, {}, decision)});

        // When the card shows the thread's comments
        renderComments();
        await waitForBatchedUpdatesWithAct();

        // Then it hides the text behind the same notice the chat shows
        expect(screen.queryByText(FLAGGED_TEXT)).toBeNull();
        expect(screen.getByText('This message has been flagged as violating our community rules and the content has been hidden.')).toBeOnTheScreen();
    });

    it('leaves out a comment a moderator is removing', async () => {
        // Given a thread with a normal comment and one a moderator is removing
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {
            kept: createComment('kept', 'Kept comment'),
            removing: createComment('removing', 'Removed comment', {}, CONST.MODERATION.MODERATOR_DECISION_PENDING_REMOVE),
        });

        // When the card shows the thread's comments
        renderComments();
        await waitForBatchedUpdatesWithAct();

        // Then only the normal comment shows, as in the chat
        expect(screen.getByText('Kept comment')).toBeOnTheScreen();
        expect(screen.queryByText('Removed comment')).toBeNull();
    });

    it('leaves out a comment whispered to other people', async () => {
        // Given a thread with a comment whispered to someone else, one whispered to the current user, and a normal one
        await Onyx.set(ONYXKEYS.SESSION, {accountID: CURRENT_USER_ACCOUNT_ID});
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {
            toOthers: createComment('toOthers', 'Whisper to someone else', {originalMessage: {whisperedTo: [OTHER_ACCOUNT_ID]}}),
            toMe: createComment('toMe', 'Whisper to me', {originalMessage: {whisperedTo: [CURRENT_USER_ACCOUNT_ID]}}),
            everyone: createComment('everyone', 'Comment to everyone'),
        });

        // When the card shows the thread's comments
        renderComments();
        await waitForBatchedUpdatesWithAct();

        // Then only the comments the chat shows this user appear on the card
        expect(screen.getByText('Whisper to me')).toBeOnTheScreen();
        expect(screen.getByText('Comment to everyone')).toBeOnTheScreen();
        expect(screen.queryByText('Whisper to someone else')).toBeNull();
    });

    it('shows the error of a comment that failed to post, and dismissing it removes the comment', async () => {
        // Given a comment the server rejected, which stays stored with its error
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${THREAD_REPORT_ID}`, {
            failed: createComment('failed', 'Failed comment', {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.ADD, errors: {addComment: 'Unexpected error posting the comment'}}),
        });

        // When the card shows the thread's comments
        renderComments();
        await waitForBatchedUpdatesWithAct();

        // Then the comment shows with its error, as in the chat
        expect(screen.getByText('Failed comment')).toBeOnTheScreen();
        expect(screen.getByText('Unexpected error posting the comment')).toBeOnTheScreen();

        // When the user dismisses the error
        fireEvent.press(screen.getByLabelText('Dismiss'));
        await waitForBatchedUpdatesWithAct();

        // Then the comment that never posted is gone
        expect(screen.queryByText('Failed comment')).toBeNull();
    });

    it.each([
        {name: 'shows the composer to a user who can comment', canComment: true},
        {name: "hides the composer from a user who can't comment", canComment: false},
    ])('$name', async ({canComment}) => {
        // Given a top card for a user who may or may not comment on the expense
        // When the card shows its comments
        renderComments(canComment);
        await waitForBatchedUpdatesWithAct();

        // Then the composer, here its static copy until the real one has drawn, shows only when the user can comment
        expect(!!screen.queryByTestId('composerPlaceholder')).toBe(canComment);
    });
});
