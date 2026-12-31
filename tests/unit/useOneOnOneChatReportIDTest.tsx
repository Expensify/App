import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContextDefinitions';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';

import useOneOnOneChatReportID from '@hooks/useOneOnOneChatReportID';

import {buildParticipantsFromAccountIDs, getParticipantsChatKey} from '@libs/ReportUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import React, {use, useMemo} from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const ME = 1;
const ALICE = 2;
const BOB = 3;

const SEARCH_HASH = 42;

const aliceKey = getParticipantsChatKey([ME, ALICE]);
const bobKey = getParticipantsChatKey([ME, BOB]);

function chatWith(reportID: string, otherAccountID: number): Report {
    return {
        reportID,
        type: CONST.REPORT.TYPE.CHAT,
        participants: buildParticipantsFromAccountIDs([ME, otherAccountID]),
    };
}

/** A Search screen that reads the snapshot under SEARCH_HASH, as when the expense RHP opens over Reports. */
function SearchScreen({children}: ChildrenProps) {
    const queryContext = use(SearchQueryContext);
    const queryContextWithHash = useMemo(() => ({...queryContext, currentSearchHash: SEARCH_HASH}), [queryContext]);
    return (
        <SearchScopeProvider>
            <SearchQueryContext.Provider value={queryContextWithHash}>{children}</SearchQueryContext.Provider>
        </SearchScopeProvider>
    );
}

async function writeReport(report: Report) {
    await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${report.reportID}`, report);
    await waitForBatchedUpdates();
}

describe('useOneOnOneChatReportID', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(ONYXKEYS.SESSION, {accountID: ME});
        await waitForBatchedUpdates();
    });

    it('should switch from the optimistic chat to the real one once the optimistic one is removed', async () => {
        // Given an optimistic chat with Alice and the hook looking it up
        await writeReport(chatWith('optimistic-1', ALICE));
        const {result} = renderHook(() => useOneOnOneChatReportID(aliceKey));
        expect(result.current).toBe('optimistic-1');

        // When the server adds the real chat with the same participants
        await act(async () => {
            await writeReport(chatWith('30', ALICE));
        });

        // Then the optimistic chat still wins, since it comes first in the collection
        expect(result.current).toBe('optimistic-1');

        // When the optimistic chat is removed
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}optimistic-1`, null);
            await waitForBatchedUpdates();
        });

        // Then the hook returns the real chat, so the page never loses the destination
        expect(result.current).toBe('30');
    });

    it('should find the chat once the session has an accountID', async () => {
        // Given a chat with Alice and a session without an accountID, as during sign in
        await Onyx.set(ONYXKEYS.SESSION, {});
        await writeReport(chatWith('10', ALICE));
        const {result} = renderHook(() => useOneOnOneChatReportID(aliceKey));
        expect(result.current).toBeUndefined();

        // When the session gets the accountID
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SESSION, {accountID: ME});
            await waitForBatchedUpdates();
        });

        // Then the chat is found, because the selector reads the session and reruns when it changes
        expect(result.current).toBe('10');
    });

    it('should follow the recipient when it changes without a remount', async () => {
        // Given chats with Alice and Bob and the hook looking up Alice's chat
        await writeReport(chatWith('10', ALICE));
        await writeReport(chatWith('20', BOB));
        const {result, rerender} = renderHook(({participantsChatKey}: {participantsChatKey: string}) => useOneOnOneChatReportID(participantsChatKey), {
            initialProps: {participantsChatKey: aliceKey},
        });
        expect(result.current).toBe('10');

        // When the user picks Bob on the confirmation page, which stays mounted
        rerender({participantsChatKey: bobKey});

        // Then the hook returns Bob's chat
        expect(result.current).toBe('20');
    });

    it('should find the live chat on a Search screen whose snapshot has no reports', async () => {
        // Given a live chat with Bob and a Search snapshot without reports
        await writeReport(chatWith('20', BOB));
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {}});
        await waitForBatchedUpdates();

        // When the hook runs on that Search screen
        const {result} = renderHook(() => useOneOnOneChatReportID(bobKey), {wrapper: SearchScreen});

        // Then it returns the live chat, so the expense goes to the existing DM even when Search didn't load it
        expect(result.current).toBe('20');
    });
});
