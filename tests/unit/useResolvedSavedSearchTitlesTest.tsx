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
const UNNAMED_QUERY = `type:expense in:${REPORT_ID}`;
const NAMED_SAVED_SEARCHES: SaveSearch = {named: {name: 'Team expenses', query: UNNAMED_QUERY}};
const UNNAMED_SAVED_SEARCHES: SaveSearch = {unnamed: {name: UNNAMED_QUERY, query: UNNAMED_QUERY}};

function Wrapper({children}: {children: React.ReactNode}) {
    return <OnyxListItemProvider>{children}</OnyxListItemProvider>;
}

async function writeCardsAndReportAttributes() {
    await act(async () => {
        await Onyx.merge(ONYXKEYS.CARD_LIST, {[CARD_ID]: {cardID: CARD_ID, bank: 'vcf'}});
        await Onyx.merge(`${ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST}1`, {cardList: {}});
        await Onyx.merge(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES, {reports: {[REPORT_ID]: {reportName: 'Team chat'}}});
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
