import {act, render} from '@testing-library/react-native';

import useUpdateFilterQuery from '@components/Search/hooks/useUpdateFilterQuery';
import SearchPageInput from '@components/Search/SearchPageHeader/SearchPageInput';

import Navigation from '@libs/Navigation/Navigation';
import {buildSearchQueryJSON} from '@libs/SearchQueryUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {Policy} from '@src/types/onyx';

import React, {Profiler} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const POLICY_COUNT = 3000;
const WRITE_COUNT = 50;
const parsedQueryJSON = buildSearchQueryJSON('type:expense status:all');
if (!parsedQueryJSON) {
    throw new Error('The test query must parse');
}
const queryJSON = parsedQueryJSON;

type FilterQueryUpdater = ReturnType<typeof useUpdateFilterQuery>;

type FilterHookHostProps = {
    /** Called on every render of the hook, so the test can count renders */
    onHookRender: () => void;

    /** Receives the hook's result, so the test can apply filters the way the filter bar does */
    onUpdater: (updater: FilterQueryUpdater) => void;
};

// Stands in for one component that mounts the filter hook, like the filters bar
function FilterHookHost({onHookRender, onUpdater}: FilterHookHostProps) {
    onHookRender();
    onUpdater(useUpdateFilterQuery(queryJSON));
    return null;
}

function renderFilters(onHookRender: () => void, onInputCommit: () => void, onUpdater: (updater: FilterQueryUpdater) => void = jest.fn()) {
    return render(
        <>
            <FilterHookHost
                onHookRender={onHookRender}
                onUpdater={onUpdater}
            />
            <Profiler
                id="SearchPageInput"
                onRender={onInputCommit}
            >
                <SearchPageInput queryJSON={queryJSON} />
            </Profiler>
        </>,
    );
}

function createPolicies() {
    const policies: Record<`${typeof ONYXKEYS.COLLECTION.POLICY}${string}`, Policy> = {};
    for (let index = 0; index < POLICY_COUNT; index++) {
        policies[`${ONYXKEYS.COLLECTION.POLICY}${index}`] = createMock<Policy>({id: `${index}`, name: `Workspace ${index}`, type: CONST.POLICY.TYPE.TEAM, description: 'a'});
    }
    return policies;
}

describe('Search filters workspace subscription', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    beforeEach(async () => {
        await Onyx.clear();
        await Onyx.mergeCollection(ONYXKEYS.COLLECTION.POLICY, createPolicies());
        await waitForBatchedUpdatesWithAct();
        jest.spyOn(Navigation, 'setParams').mockImplementation(() => {});
    });

    it('does not re-render the filters or the search input when a workspace field they do not read changes', async () => {
        // Given the filter hook and the search input mounted for an account with many workspaces
        const onHookRender = jest.fn();
        const onInputCommit = jest.fn();
        renderFilters(onHookRender, onInputCommit);
        await waitForBatchedUpdatesWithAct();
        onHookRender.mockClear();
        onInputCommit.mockClear();

        // When workspace fields other than the ID and name change, as they do during a workspace sync
        for (let index = 0; index < WRITE_COUNT; index++) {
            await act(async () => {
                await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}${index}`, {description: `changed ${index}`});
            });
            await waitForBatchedUpdatesWithAct();
        }

        // Then neither re-renders, because they only read the workspace ID and name, and only when a query is applied
        expect(onHookRender).not.toHaveBeenCalled();
        expect(onInputCommit).not.toHaveBeenCalled();
    });

    it('still re-renders the filter hook when a workspace is renamed', async () => {
        // Given the filter hook mounted, to prove the counter sees changes the hook does read
        const onHookRender = jest.fn();
        renderFilters(onHookRender, jest.fn());
        await waitForBatchedUpdatesWithAct();
        onHookRender.mockClear();

        // When a workspace is renamed
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}1`, {name: 'Renamed one'});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the hook renders again, so a typed name resolves against the new name
        expect(onHookRender).toHaveBeenCalled();
    });

    it('resolves a typed workspace name to its ID after a rename', async () => {
        // Given a workspace renamed after the filters mounted
        let updater: FilterQueryUpdater | undefined;
        renderFilters(jest.fn(), jest.fn(), (nextUpdater) => {
            updater = nextUpdater;
        });
        await waitForBatchedUpdatesWithAct();
        await act(async () => {
            await Onyx.merge(`${ONYXKEYS.COLLECTION.POLICY}7`, {name: 'Renamed seven'});
        });
        await waitForBatchedUpdatesWithAct();

        // When a filter with the new name is applied together with a group by change, which is when the name is resolved
        act(() => {
            updater?.setFilterQueryParams(
                createMock<Partial<SearchAdvancedFiltersForm>>({type: CONST.SEARCH.DATA_TYPES.EXPENSE, policyID: ['Renamed seven'], groupBy: CONST.SEARCH.GROUP_BY.FROM}),
            );
        });

        // Then the query holds the workspace ID
        expect(JSON.stringify(jest.mocked(Navigation.setParams).mock.lastCall?.at(0))).toContain('policyID:7');
    });
});
