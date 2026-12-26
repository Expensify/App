import {act} from '@testing-library/react-native';

import OnyxListItemProvider from '@components/OnyxListItemProvider';

import useResolvedSavedSearchTitles from '@pages/Search/hooks/useResolvedSavedSearchTitles';

import ONYXKEYS from '@src/ONYXKEYS';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxMultiSetInput} from 'react-native-onyx';

import Onyx from 'react-native-onyx';
import {measureRenders} from 'reassure';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

jest.mock('@hooks/useLocalize', () => () => ({
    translate: (key: string) => key,
    formatPhoneNumber: (phone: string) => phone,
}));

const POLICY_COUNT = 250;
const REPORT_COUNT = 2000;
const WRITES_PER_SCENARIO = 10;
const SAVED_SEARCHES: SaveSearch = {named: {name: 'Team expenses', query: 'type:expense policyID:team'}};
const POLICY_KEY = `${ONYXKEYS.COLLECTION.POLICY}1` as const;
const REPORT_KEY = `${ONYXKEYS.COLLECTION.REPORT}1` as const;

function SavedSearchTitleResolver() {
    useResolvedSavedSearchTitles(SAVED_SEARCHES);
    return null;
}

describe('Saved search title resolution', () => {
    beforeAll(async () => {
        Onyx.init({keys: ONYXKEYS});
        await waitForBatchedUpdates();
    });

    afterAll(async () => {
        await Onyx.clear();
        await waitForBatchedUpdates();
    });

    test('named-only saved searches during unrelated policy and report writes', async () => {
        // Given a named saved search and cached workspaces, tax rates, and reports that it does not reference
        const data: OnyxMultiSetInput = {};
        for (let index = 1; index <= POLICY_COUNT; index++) {
            data[`${ONYXKEYS.COLLECTION.POLICY}${index}`] = {
                id: String(index),
                name: `Workspace ${index}`,
                taxRates: {taxes: {vat: {name: 'VAT', value: '20%'}}},
            };
        }
        for (let index = 1; index <= REPORT_COUNT; index++) {
            data[`${ONYXKEYS.COLLECTION.REPORT}${index}`] = {reportID: String(index), reportName: `Report ${index}`};
        }
        await Onyx.multiSet(data);
        await waitForBatchedUpdates();

        let writeID = 0;
        const scenario = async () => {
            // When background activity updates one workspace and one chat per batch
            for (let index = 0; index < WRITES_PER_SCENARIO; index++) {
                const currentWriteID = ++writeID;
                await act(async () => {
                    await Promise.all([Onyx.merge(POLICY_KEY, {name: `Updated workspace ${currentWriteID}`}), Onyx.merge(REPORT_KEY, {lastMessageText: `Message ${currentWriteID}`})]);
                    await waitForBatchedUpdates();
                });
            }
        };

        // Then measure the React work attributable to the title resolver
        await measureRenders(
            <OnyxListItemProvider>
                <SavedSearchTitleResolver />
            </OnyxListItemProvider>,
            {scenario},
        );
    });
});
