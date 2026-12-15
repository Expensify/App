import {act, renderHook} from '@testing-library/react-native';

import {ModalActions} from '@components/Modal/Global/ModalContext';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import {useSearchQueryContext} from '@components/Search/SearchContext';
import type {SearchQueryContextValue} from '@components/Search/types';

import useDeleteSavedSearch from '@hooks/useDeleteSavedSearch';

import {deleteSavedSearch} from '@libs/actions/Search';
import Navigation from '@libs/Navigation/Navigation';
import {savedSearchIDToSearchKey} from '@libs/SearchKeyUtils';
import {buildCannedSearchQuery} from '@libs/SearchQueryUtils';
import {getSuggestedSearches} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type {SaveSearch} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

const mockShowConfirmModal = jest.fn();

jest.mock('@hooks/useConfirmModal', () => () => ({showConfirmModal: mockShowConfirmModal}));
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@libs/actions/Search', () => ({deleteSavedSearch: jest.fn()}));
jest.mock('@libs/Navigation/Navigation', () => ({navigate: jest.fn()}));
jest.mock('@components/Search/SearchContext', () => ({useSearchQueryContext: jest.fn()}));

const OPEN_SAVED_SEARCH_ID = '12345';
const OTHER_SAVED_SEARCH_ID = '67890';
const LAST_EXPENSES_QUERY = 'type:expense merchant:Starbucks status:all';

const searchContext: SearchQueryContextValue = {
    currentSearchHash: -1,
    currentSimilarSearchHash: -1,
    currentSearchKey: undefined,
    currentSearchQueryJSON: undefined,
    currentDefaultSearchQueryJSON: undefined,
    currentDefaultSearchQueryFilterKeys: new Set(),
    suggestedSearches: getSuggestedSearches(),
    shouldResetSearchQuery: false,
};

function mockOpenSearch(savedSearchID: string | undefined) {
    jest.mocked(useSearchQueryContext).mockReturnValue({...searchContext, currentSearchKey: savedSearchID ? savedSearchIDToSearchKey(savedSearchID) : undefined});
}

describe('useDeleteSavedSearch', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CONFIRM});
        // Deleting marks the search pending delete without waiting, like the optimistic data of API.write
        jest.mocked(deleteSavedSearch).mockImplementation((savedSearchID: string) => {
            Onyx.merge(ONYXKEYS.SAVED_SEARCHES, {[savedSearchID]: {pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE}});
        });
        await Onyx.set(ONYXKEYS.BETAS, [CONST.BETAS.FLAT_NAV]);
        await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: LAST_EXPENSES_QUERY, timestamp: '2026-01-01 00:00:00'}});
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {
            [OPEN_SAVED_SEARCH_ID]: {name: 'Open', query: 'type:expense'},
            [OTHER_SAVED_SEARCH_ID]: {name: 'Other', query: 'type:report'},
        });
    });

    afterEach(async () => {
        await Onyx.clear();
        jest.clearAllMocks();
    });

    it('opens the last Expenses query after deleting the saved search that is open', async () => {
        // Given the saved search being deleted is the one currently open
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then it is deleted and the user lands on the Expenses query they last used
        expect(deleteSavedSearch).toHaveBeenCalledWith(OPEN_SAVED_SEARCH_ID);
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: LAST_EXPENSES_QUERY, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});
    });

    it('falls back to the default Expenses query when none was used before', async () => {
        // Given no last-used Expenses query exists and the saved search being deleted is open
        await Onyx.set(ONYXKEYS.SEARCH_FILTERS, null);
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the user lands on the default Expenses query
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: buildCannedSearchQuery(), searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});
    });

    it('opens the Saved empty state after deleting the last saved search while it is open', async () => {
        // Given the open saved search is the only one left
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[OPEN_SAVED_SEARCH_ID]: {name: 'Open', query: 'type:expense'}});
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then Saved shows its empty state, because there is no saved search left to open
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_SAVED, {forceReplace: true});
    });

    it('opens the Saved empty state when every other saved search waits to be deleted', async () => {
        // Given the only other saved search is already pending delete, so it cannot be opened
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {
            [OPEN_SAVED_SEARCH_ID]: {name: 'Open', query: 'type:expense'},
            [OTHER_SAVED_SEARCH_ID]: {name: 'Other', query: 'type:report', pendingAction: CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE},
        });
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the open saved search is deleted
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then Saved shows its empty state rather than Expenses
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_SAVED, {forceReplace: true});
    });

    it('opens the Saved empty state only once the saved search is marked pending delete', async () => {
        // Given the open saved search is the only one, and deleting it applies its optimistic data without waiting, as API.write does
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[OPEN_SAVED_SEARCH_ID]: {name: 'Open', query: 'type:expense'}});
        // A subscriber that is already connected, like the Saved empty state, holds what it was last told when the navigation happens
        let subscribedSavedSearches: OnyxEntry<SaveSearch>;
        const connection = Onyx.connectWithoutView({
            key: ONYXKEYS.SAVED_SEARCHES,
            callback: (savedSearches) => {
                subscribedSavedSearches = savedSearches;
            },
        });
        await waitForBatchedUpdatesWithAct();
        let pendingActionWhenNavigating: string | undefined;
        jest.mocked(Navigation.navigate).mockImplementation(() => {
            pendingActionWhenNavigating = subscribedSavedSearches?.[OPEN_SAVED_SEARCH_ID]?.pendingAction ?? undefined;
        });
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then Saved opens only after the search is pending delete, otherwise its empty state would reopen the search being deleted
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_SAVED, {forceReplace: true});
        expect(pendingActionWhenNavigating).toBe(CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE);
        connection.unsubscribe();
    });

    it('opens the last Expenses query after deleting the last saved search without flat nav', async () => {
        // Given flat nav is off, so the Spend menu hides Saved once it is empty, and the open saved search is the only one
        await Onyx.set(ONYXKEYS.BETAS, []);
        await Onyx.set(ONYXKEYS.SAVED_SEARCHES, {[OPEN_SAVED_SEARCH_ID]: {name: 'Open', query: 'type:expense'}});
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});
        await waitForBatchedUpdatesWithAct();

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the user lands on Expenses as before, since the Saved empty state has no entry outside flat nav
        expect(Navigation.navigate).toHaveBeenCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: LAST_EXPENSES_QUERY, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});
        expect(Navigation.navigate).not.toHaveBeenCalledWith(ROUTES.SEARCH_SAVED, expect.anything());
    });

    it('does not navigate when deleting a saved search that is not open', async () => {
        // Given another search is open
        mockOpenSearch(undefined);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the deletion is confirmed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then it is deleted and the user stays where they are
        expect(deleteSavedSearch).toHaveBeenCalledWith(OPEN_SAVED_SEARCH_ID);
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('does nothing when the deletion is cancelled', async () => {
        // Given the user cancels the confirmation
        mockShowConfirmModal.mockResolvedValue({action: ModalActions.CLOSE});
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});

        // When the modal is dismissed
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then nothing is deleted and nothing navigates
        expect(deleteSavedSearch).not.toHaveBeenCalled();
        expect(Navigation.navigate).not.toHaveBeenCalled();
    });

    it('does not rerender when a last-used query is written', async () => {
        // Given a rendered hook
        mockOpenSearch(undefined);
        let renders = 0;
        renderHook(() => {
            renders += 1;
            return useDeleteSavedSearch();
        });
        await waitForBatchedUpdatesWithAct();
        const rendersBeforeWrite = renders;

        // When the last-used Expenses query changes, which happens each time Expenses is visited
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: 'type:expense status:all', timestamp: '2026-01-02 00:00:00'}});
        });
        await waitForBatchedUpdatesWithAct();

        // Then the hook is left alone, because it only reads that query when a deletion is confirmed
        expect(renders).toBe(rendersBeforeWrite);
    });

    it('uses the last Expenses query written after the hook mounted', async () => {
        // Given the hook is mounted and a first deletion of the open saved search lands on the existing last-used query
        mockOpenSearch(OPEN_SAVED_SEARCH_ID);
        const {result} = renderHook(() => useDeleteSavedSearch(), {wrapper: OnyxListItemProvider});
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();
        expect(Navigation.navigate).toHaveBeenLastCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: LAST_EXPENSES_QUERY, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});

        // When a newer Expenses query is written after mounting, and another open saved search is deleted
        const newerQuery = 'type:expense merchant:Starbucks status:approved';
        await act(async () => {
            await Onyx.merge(ONYXKEYS.SEARCH_FILTERS, {[CONST.SEARCH.SEARCH_KEYS.EXPENSES]: {query: newerQuery, timestamp: '2026-01-02 00:00:00'}});
        });
        result.current.showDeleteModal(OPEN_SAVED_SEARCH_ID);
        await waitForBatchedUpdatesWithAct();

        // Then the newer query is used, because it is read when the deletion is confirmed
        expect(Navigation.navigate).toHaveBeenLastCalledWith(ROUTES.SEARCH_ROOT.getRoute({query: newerQuery, searchKey: CONST.SEARCH.SEARCH_KEYS.EXPENSES}), {forceReplace: true});
    });
});
