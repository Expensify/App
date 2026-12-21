import {act, renderHook} from '@testing-library/react-native';

import {SearchQueryContext} from '@components/Search/SearchContext';
import {SearchScopeProvider} from '@components/Search/SearchScopeProvider';
import type {SearchQueryContextValue} from '@components/Search/types';

import usePolicyExpenseChat from '@hooks/usePolicyExpenseChat';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report} from '@src/types/onyx';

import type {PropsWithChildren} from 'react';

import React from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../../utils/createMock';
import waitForBatchedUpdatesWithAct from '../../utils/waitForBatchedUpdatesWithAct';

const ownerAccountID = 1;
const policyID = 'policy1';
const SEARCH_HASH = 12345;

const policyExpenseChat = {
    reportID: '1',
    policyID,
    ownerAccountID,
    chatType: CONST.REPORT.CHAT_TYPE.POLICY_EXPENSE_CHAT,
    type: CONST.REPORT.TYPE.CHAT,
} as Report;

describe('usePolicyExpenseChat', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        await Onyx.clear();
        await waitForBatchedUpdatesWithAct();
    });

    it('should return undefined when the owner or the workspace is missing', async () => {
        // Given a workspace chat in Onyx
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, policyExpenseChat);

        // When the hook is called without an owner, then without a workspace
        const {result: withoutOwner} = renderHook(() => usePolicyExpenseChat(undefined, policyID));
        const {result: withoutPolicy} = renderHook(() => usePolicyExpenseChat(ownerAccountID, undefined));
        await waitForBatchedUpdatesWithAct();

        // Then it returns nothing, because a workspace chat is identified by both
        expect(withoutOwner.current).toBeUndefined();
        expect(withoutPolicy.current).toBeUndefined();
    });

    it('should return the workspace chat of the owner on the workspace', async () => {
        // Given the owner's workspace chat next to a task that shares its workspace and owner
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}10` as const]: {...policyExpenseChat, reportID: '10', type: CONST.REPORT.TYPE.TASK, parentReportID: '1', parentReportActionID: 'action1'},
            [`${ONYXKEYS.COLLECTION.REPORT}1` as const]: policyExpenseChat,
        });

        // When the hook is called for that owner and workspace
        const {result} = renderHook(() => usePolicyExpenseChat(ownerAccountID, policyID));
        await waitForBatchedUpdatesWithAct();

        // Then it returns the chat and not the task, because threads are left out of the lookup
        expect(result.current?.reportID).toBe('1');
    });

    it('should skip threads, other owners and other workspaces', async () => {
        // Given only reports that differ from the wanted chat in one way each
        await Onyx.multiSet({
            [`${ONYXKEYS.COLLECTION.REPORT}2` as const]: {...policyExpenseChat, reportID: '2', parentReportID: '1', parentReportActionID: 'action1'},
            [`${ONYXKEYS.COLLECTION.REPORT}3` as const]: {...policyExpenseChat, reportID: '3', ownerAccountID: 999},
            [`${ONYXKEYS.COLLECTION.REPORT}4` as const]: {...policyExpenseChat, reportID: '4', policyID: 'other'},
        });

        // When the hook is called for the owner and workspace
        const {result} = renderHook(() => usePolicyExpenseChat(ownerAccountID, policyID));
        await waitForBatchedUpdatesWithAct();

        // Then it returns nothing, because none of them is that owner's chat on that workspace
        expect(result.current).toBeUndefined();
    });

    it('should follow the chat being created, edited and deleted without rendering for other reports', async () => {
        // Given a mounted hook and no workspace chat yet
        let renderCount = 0;
        const {result} = renderHook(() => {
            renderCount++;
            return usePolicyExpenseChat(ownerAccountID, policyID);
        });
        await waitForBatchedUpdatesWithAct();
        expect(result.current).toBeUndefined();

        // When the chat is created
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, policyExpenseChat);
        });

        // Then the hook returns it
        expect(result.current?.reportID).toBe('1');

        // When an unrelated report is written
        const rendersBeforeUnrelatedWrite = renderCount;
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}50`, {reportID: '50', type: CONST.REPORT.TYPE.CHAT});
        });

        // Then the hook does not render again, because it reads only its own chat
        expect(renderCount).toBe(rendersBeforeUnrelatedWrite);

        // When the chat itself changes
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}1`, {reportName: 'Renamed'});
        });

        // Then the hook returns the new value
        expect(result.current?.reportName).toBe('Renamed');

        // When the chat is deleted
        await act(async () => {
            await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, null);
        });

        // Then the hook returns nothing again
        expect(result.current).toBeUndefined();
    });

    it('should return the workspace chat of the Search snapshot when rendered on Search', async () => {
        // Given a Search page whose snapshot holds the owner's workspace chat under another ID than the live one
        const wrapper = ({children}: PropsWithChildren) => (
            <SearchScopeProvider>
                <SearchQueryContext.Provider value={createMock<SearchQueryContextValue>({currentSearchHash: SEARCH_HASH})}>{children}</SearchQueryContext.Provider>
            </SearchScopeProvider>
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, policyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[`${ONYXKEYS.COLLECTION.REPORT}7` as const]: {...policyExpenseChat, reportID: '7'}}});

        // When the hook is called for that owner and workspace
        const {result} = renderHook(() => usePolicyExpenseChat(ownerAccountID, policyID), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then it returns the snapshot's chat, because Search screens read reports from their snapshot and not from live data
        expect(result.current?.reportID).toBe('7');
    });

    it('should return undefined on Search when the snapshot has no workspace chat for the owner', async () => {
        // Given a Search page whose snapshot has no workspace chat, while live data has one
        const wrapper = ({children}: PropsWithChildren) => (
            <SearchScopeProvider>
                <SearchQueryContext.Provider value={createMock<SearchQueryContextValue>({currentSearchHash: SEARCH_HASH})}>{children}</SearchQueryContext.Provider>
            </SearchScopeProvider>
        );
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}1`, policyExpenseChat);
        await Onyx.merge(`${ONYXKEYS.COLLECTION.SNAPSHOT}${SEARCH_HASH}`, {data: {[`${ONYXKEYS.COLLECTION.REPORT}8` as const]: {reportID: '8', type: CONST.REPORT.TYPE.CHAT}}});

        // When the hook is called for that owner and workspace
        const {result} = renderHook(() => usePolicyExpenseChat(ownerAccountID, policyID), {wrapper});
        await waitForBatchedUpdatesWithAct();

        // Then it returns nothing, because the live chat must not leak into a Search screen
        expect(result.current).toBeUndefined();
    });
});
