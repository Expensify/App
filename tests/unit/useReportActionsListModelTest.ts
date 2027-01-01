import {act, renderHook, waitFor} from '@testing-library/react-native';

import useReportActionsListModel from '@hooks/useReportActionsListModel';

import {computeReportActionsSkeletonState} from '@pages/inbox/report/ReportActionsListContext';

import CONST from '@src/CONST';
import * as NetworkState from '@src/libs/NetworkState';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const REPORT_ID = '1';
const PAGES_KEY = `${ONYXKEYS.COLLECTION.REPORT_ACTIONS_PAGES}${REPORT_ID}` as const;
const OLD_PAGE = ['2', '1'];
const NEWEST_PAGE = [CONST.PAGINATION_START_ID, '4', '3'];

let mockReportActionID: string | undefined;
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<Record<string, unknown>>('@react-navigation/native'),
    useRoute: () => ({params: {reportActionID: mockReportActionID}}),
    useIsFocused: () => true,
}));

function buildReportActions(ids: string[]) {
    return Object.fromEntries(
        ids.map((id) => [
            id,
            {
                reportActionID: id,
                actionName: CONST.REPORT.ACTIONS.TYPE.ADD_COMMENT,
                created: `2026-11-01 12:00:0${id}.000`,
                message: [{type: CONST.REPORT.MESSAGE.TYPE.COMMENT, html: id, text: id}],
            } satisfies ReportAction,
        ]),
    );
}

/** Renders the model at the linked old message '1' of a chat that has only that message's page cached. */
async function renderAtOldMessage() {
    mockReportActionID = '1';
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {
        reportID: REPORT_ID,
        type: CONST.REPORT.TYPE.CHAT,
        lastReadTime: '2026-11-01 12:00:09.000',
        lastVisibleActionCreated: '2026-11-01 12:00:04.000',
    });
    await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, buildReportActions(OLD_PAGE));
    await Onyx.set(`${ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE}${REPORT_ID}`, {hasOnceLoadedReportActions: true, isLoadingInitialReportActions: false});
    await Onyx.set(PAGES_KEY, [OLD_PAGE]);
    await waitForBatchedUpdates();
    const {result, rerender} = renderHook(({isReportLoadPending}: {isReportLoadPending: boolean}) => useReportActionsListModel(REPORT_ID, isReportLoadPending), {
        initialProps: {isReportLoadPending: false},
    });
    await waitFor(() => expect(result.current.state.sortedVisibleReportActions).toHaveLength(2));

    return {
        jump: () => {
            act(() => {
                mockReportActionID = '';
                result.current.actions.jumpToNewestActions();
            });
        },
        setIsReportLoadPending: (isReportLoadPending: boolean) => rerender({isReportLoadPending}),
        isSkeletonShown: () => computeReportActionsSkeletonState(result.current.readinessSignals, true).shouldShowLoadingSkeleton,
        getShownIDs: () => result.current.state.sortedVisibleReportActions.map((action) => action.reportActionID),
    };
}

describe('useReportActionsListModel', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    it('covers the old page from the jump until the newest page is stored', async () => {
        // Given a chat at an old message, whose newest page is not cached
        const chat = await renderAtOldMessage();
        expect(chat.isSkeletonShown()).toBe(false);

        // When the reader jumps to the newest messages
        chat.jump();

        // Then the skeleton shows before the request is queued, because the old page would flash for that moment otherwise
        expect(chat.isSkeletonShown()).toBe(true);

        // When the request is queued
        chat.setIsReportLoadPending(true);

        // Then the skeleton stays
        expect(chat.isSkeletonShown()).toBe(true);

        // When the newest page is stored
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, buildReportActions(['3', '4']));
            await Onyx.set(PAGES_KEY, [NEWEST_PAGE, OLD_PAGE]);
        });

        // Then the chat shows the newest messages
        expect(chat.isSkeletonShown()).toBe(false);
        expect(chat.getShownIDs()).toEqual(['4', '3']);
    });

    it('shows the cached messages once the load fails, and keeps them while a later load runs', async () => {
        // Given a jump to the newest messages whose request is running
        const chat = await renderAtOldMessage();
        chat.jump();
        chat.setIsReportLoadPending(true);

        // When the request ends without the newest page
        chat.setIsReportLoadPending(false);

        // Then the chat shows what it has, because the skeleton would stay forever otherwise
        expect(chat.isSkeletonShown()).toBe(false);

        // When another load of the report starts
        chat.setIsReportLoadPending(true);

        // Then the list stays, because replacing it would lose the reader's position
        expect(chat.isSkeletonShown()).toBe(false);
    });

    it('shows the cached messages when the connection drops during the jump, and keeps them on reconnect', async () => {
        // Given a jump to the newest messages whose request is running
        const chat = await renderAtOldMessage();
        chat.jump();
        chat.setIsReportLoadPending(true);
        expect(chat.isSkeletonShown()).toBe(true);

        // When the connection drops
        await act(async () => NetworkState.setForceOffline(true));

        // Then the chat shows what it has, because nothing can load offline
        expect(chat.isSkeletonShown()).toBe(false);

        // When the connection returns while the request is still queued
        await act(async () => NetworkState.setForceOffline(false));

        // Then the list stays, because the reader may have scrolled it since
        expect(chat.isSkeletonShown()).toBe(false);
    });

    it.each([
        {description: 'marked as the newest', newestPage: NEWEST_PAGE},
        {description: 'without its marker, which opening a link removes', newestPage: ['4', '3']},
    ])('shows a cached newest page $description right away', async ({newestPage}) => {
        // Given a chat at an old message, whose newest page is cached too
        const chat = await renderAtOldMessage();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, buildReportActions(['3', '4']));
            await Onyx.set(PAGES_KEY, [newestPage, OLD_PAGE]);
        });

        // When the reader jumps to the newest messages
        chat.jump();

        // Then they show without a skeleton, as when the chat is opened from the Inbox
        expect(chat.isSkeletonShown()).toBe(false);
        expect(chat.getShownIDs()).toEqual(['4', '3']);
    });

    it('covers a new message that sits on top of the old page', async () => {
        // Given a chat at an old message, which received its newest message while the messages between them are not cached
        const chat = await renderAtOldMessage();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${REPORT_ID}`, buildReportActions(['4']));
        });

        // When the reader jumps to the newest messages
        chat.jump();

        // Then the skeleton shows, because the new message would look like the reply to the old page
        expect(chat.isSkeletonShown()).toBe(true);
    });
});
