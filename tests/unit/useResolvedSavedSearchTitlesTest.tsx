import {act, renderHook} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useResolvedSavedSearchTitles from '@pages/Search/hooks/useResolvedSavedSearchTitles';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearch} from '@src/types/onyx';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    formatPhoneNumber: (phone: string) => phone,
    localeCompare: (a: string, b: string) => a.localeCompare(b),
}));

const REPORT_ID = '1';
const CARD_ID = 1;
const POLICY_ID = '123';
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}${POLICY_ID}` as const;
const UNNAMED_QUERY = `type:expense in:${REPORT_ID}`;
const WORKSPACE_QUERY = `type:expense policyID:${POLICY_ID}`;
const NAMED_SAVED_SEARCHES: SaveSearch = {named: {name: 'Team expenses', query: UNNAMED_QUERY}};
const UNNAMED_SAVED_SEARCHES: SaveSearch = {unnamed: {name: UNNAMED_QUERY, query: UNNAMED_QUERY}};

function Wrapper({children}: {children: React.ReactNode}) {
    return <OnyxListItemProvider>{children}</OnyxListItemProvider>;
}

async function writeCardsAndReportAttributes() {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, bank: 'vcf'}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}1`, {cardList: {}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportName: 'Team chat'});
    });
    await waitForBatchedUpdatesWithAct();
}

describe('useResolvedSavedSearchTitles', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
        return waitForBatchedUpdates();
    });

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.set(`${ONYXKEYS.COLLECTION.REPORT}${REPORT_ID}`, {reportID: REPORT_ID});
    });

    it('does not render again for unrelated title input writes when every saved search has a custom name', async () => {
        // Given a named search that does not need any resolved title
        let renderCount = 0;
        const {result} = renderHook(
            () => {
                renderCount++;
                return useResolvedSavedSearchTitles(NAMED_SAVED_SEARCHES);
            },
            {wrapper: Wrapper},
        );
        await waitForBatchedUpdatesWithAct();
        const initialRenderCount = renderCount;
        const initialTitles = result.current;

        // When cached policies, cards, and reports change
        await act(async () => {
            await Onyx.merge(POLICY_KEY, {name: 'Finance'});
        });
        await writeCardsAndReportAttributes();

        // Then the caller keeps its empty titles map without rendering again
        expect(initialTitles.size).toBe(0);
        expect(result.current).toBe(initialTitles);
        expect(renderCount).toBe(initialRenderCount);
    });

    it('resolves an unnamed workspace search as the workspace hydrates and is renamed', async () => {
        // Given an unnamed saved search whose workspace is not cached yet
        const searches: SaveSearch = {unnamed: {name: WORKSPACE_QUERY, query: WORKSPACE_QUERY}};
        const {result} = renderHook(() => useResolvedSavedSearchTitles(searches), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();
        expect(result.current.get(WORKSPACE_QUERY)).toContain(POLICY_ID);

        // When the workspace arrives
        await act(async () => {
            await Onyx.set(POLICY_KEY, {id: POLICY_ID, name: 'Finance'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the title replaces the ID with its current workspace name
        expect(result.current.get(WORKSPACE_QUERY)).toContain('Finance');

        // When the same workspace is renamed
        await act(async () => {
            await Onyx.merge(POLICY_KEY, {name: 'Accounting'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the existing resolver reflects the rename without remounting
        expect(result.current.get(WORKSPACE_QUERY)).toContain('Accounting');
    });

    it('resolves the title of a saved search with no custom name', async () => {
        // Given an unnamed saved search whose title depends on the report attributes
        const {result} = renderHook(() => useResolvedSavedSearchTitles(UNNAMED_SAVED_SEARCHES), {wrapper: Wrapper});
        await waitForBatchedUpdatesWithAct();

        // When the report attributes change
        await writeCardsAndReportAttributes();

        // Then the title uses the new report name, because the hook reads that data while a title has to be resolved
        expect(result.current.get(UNNAMED_QUERY)).toContain('Team chat');
    });

    it('shows the resolved title on every render once a saved search loses its name', async () => {
        // Given a named saved search and data written while nothing needed it
        const titlesPerRender: Array<string | undefined> = [];
        const {rerender} = renderHook(
            (props: {savedSearches: SaveSearch}) => {
                const titles = useResolvedSavedSearchTitles(props.savedSearches);
                titlesPerRender.push(titles.get(UNNAMED_QUERY));
                return titles;
            },
            {wrapper: Wrapper, initialProps: {savedSearches: NAMED_SAVED_SEARCHES}},
        );
        await waitForBatchedUpdatesWithAct();
        await writeCardsAndReportAttributes();
        titlesPerRender.length = 0;

        // When the saved search becomes unnamed
        rerender({savedSearches: UNNAMED_SAVED_SEARCHES});
        await waitForBatchedUpdatesWithAct();

        // Then no render shows the raw query before the report name is resolved, because the skipped data is read on the first render
        expect(titlesPerRender.length).toBeGreaterThan(0);
        for (const title of titlesPerRender) {
            expect(title).toContain('Team chat');
        }
    });

    it('shows the resolved title on every render once titles are enabled', async () => {
        // Given an unnamed saved search with titles disabled and data written while nothing read it
        const titlesPerRender: Array<string | undefined> = [];
        const {rerender} = renderHook(
            (props: {enabled: boolean}) => {
                const titles = useResolvedSavedSearchTitles(UNNAMED_SAVED_SEARCHES, props.enabled);
                titlesPerRender.push(titles.get(UNNAMED_QUERY));
                return titles;
            },
            {wrapper: Wrapper, initialProps: {enabled: false}},
        );
        await waitForBatchedUpdatesWithAct();
        await writeCardsAndReportAttributes();
        titlesPerRender.length = 0;

        // When the surface is shown and titles are enabled
        rerender({enabled: true});
        await waitForBatchedUpdatesWithAct();

        // Then no render shows the raw query before the report name is resolved, because the skipped data is read on the first render
        expect(titlesPerRender.length).toBeGreaterThan(0);
        for (const title of titlesPerRender) {
            expect(title).toContain('Team chat');
        }
    });
});
