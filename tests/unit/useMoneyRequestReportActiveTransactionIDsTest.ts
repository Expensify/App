import {renderHook} from '@testing-library/react-native';

import useMoneyRequestReportActiveTransactionIDs from '@components/MoneyRequestReportView/useMoneyRequestReportActiveTransactionIDs';

import {CAROUSEL_SOURCE, clearActiveTransactionIDsForSource, getActiveTransactionIDs, setActiveTransactionIDs} from '@libs/actions/TransactionThreadNavigation';
import {navigationRef} from '@libs/Navigation/Navigation';

import SCREENS from '@src/SCREENS';

import {findFocusedRoute, useFocusEffect} from '@react-navigation/native';

import createRandomTransaction from '../utils/collections/transaction';
import createMock from '../utils/createMock';

// Mock the TransactionThreadNavigation module
jest.mock('@libs/actions/TransactionThreadNavigation', () => ({
    setActiveTransactionIDs: jest.fn(() => Promise.resolve()),
    clearActiveTransactionIDsForSource: jest.fn(() => Promise.resolve()),
    getActiveTransactionIDs: jest.fn(() => ({ids: null, descriptors: null, source: null})),
    // The real sources, so the fixtures can't drift from the values the screens stamp
    CAROUSEL_SOURCE: jest.requireActual<{CAROUSEL_SOURCE: typeof CAROUSEL_SOURCE}>('@libs/actions/TransactionThreadNavigation').CAROUSEL_SOURCE,
}));

// Mock the navigation module
jest.mock('@libs/Navigation/Navigation', () => ({
    getActiveRouteWithoutParams: jest.fn(() => ''),
    isNavigationReady: jest.fn(() => Promise.resolve()),
    navigationRef: {
        getRootState: jest.fn(),
    },
}));

// Mock @react-navigation/native
jest.mock('@react-navigation/native', () => ({
    findFocusedRoute: jest.fn(),
    useFocusEffect: jest.fn(),
}));

const REPORT_ID = 'reportA';
const CAROUSEL_SOURCE_FOR_REPORT = CAROUSEL_SOURCE.report(REPORT_ID);

describe('useMoneyRequestReportActiveTransactionIDs', () => {
    const mockSetActiveTransactionIDs = jest.mocked(setActiveTransactionIDs);
    const mockClearActiveTransactionIDsForSource = jest.mocked(clearActiveTransactionIDsForSource);
    const mockGetActiveTransactionIDs = jest.mocked(getActiveTransactionIDs);
    const mockFindFocusedRoute = jest.mocked(findFocusedRoute);
    const mockUseFocusEffect = jest.mocked(useFocusEffect);
    const mockGetRootState = jest.spyOn(navigationRef, 'getRootState');

    beforeEach(() => {
        jest.clearAllMocks();
        mockGetActiveTransactionIDs.mockReturnValue({ids: null, descriptors: null, source: null, snapshotHash: null});
        mockGetRootState.mockReturnValue(createMock<NonNullable<ReturnType<typeof navigationRef.getRootState>>>({}));
    });

    it('should call setActiveTransactionIDs when focused route is SEARCH_REPORT', () => {
        // Given the focused route is SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        const transactionIDs = ['trans1', 'trans2', 'trans3'];

        // When the hook is rendered
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then setActiveTransactionIDs should be called with the transaction IDs, stamped with this report's source
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(transactionIDs, {source: CAROUSEL_SOURCE_FOR_REPORT});
    });

    it('should NOT call setActiveTransactionIDs when focused route is NOT SEARCH_REPORT', () => {
        // Given the focused route is something other than SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: 'SomeOtherRoute', key: 'test-key'});

        const transactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then setActiveTransactionIDs should NOT be called
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
    });

    it('should NOT call setActiveTransactionIDs when focused route is undefined', () => {
        // Given there is no focused route
        mockFindFocusedRoute.mockReturnValue(undefined);

        const transactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then setActiveTransactionIDs should NOT be called
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
    });

    // A report with one expense (or none) has nothing to page between. Seeding it would clobber the broader carousel
    // the user drilled in from, and leave the header rendering an empty expense carousel.
    it.each([
        ['a single transaction', ['trans1']],
        ['no transactions', [] as string[]],
    ])('should NOT seed the carousel for a report with %s', (_label, transactionIDs) => {
        // Given the focused route is SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        // When the hook is rendered for a report that has nothing to page between
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then nothing is written through
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
    });

    it('should release the carousel on unmount when route was SEARCH_REPORT', () => {
        // Given the focused route is SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        const transactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered and then unmounted
        const {unmount} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();

        unmount();

        // Then it should release only its own carousel, not whatever is active
        expect(mockClearActiveTransactionIDsForSource).toHaveBeenCalledTimes(1);
        expect(mockClearActiveTransactionIDsForSource).toHaveBeenCalledWith(CAROUSEL_SOURCE_FOR_REPORT);
    });

    it('should NOT release the carousel on unmount when route was NOT SEARCH_REPORT', () => {
        // Given the focused route is NOT SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: 'SomeOtherRoute', key: 'test-key'});

        const transactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered and then unmounted
        const {unmount} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        unmount();

        // Then nothing was seeded, so nothing should be released
        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();
    });

    it('should update active transaction IDs when the list changes', () => {
        // Given the focused route is SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        const initialTransactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered
        const {rerender} = renderHook(({ids}) => useMoneyRequestReportActiveTransactionIDs(ids, REPORT_ID), {
            initialProps: {ids: initialTransactionIDs},
        });

        expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);
        expect(mockSetActiveTransactionIDs).toHaveBeenLastCalledWith(initialTransactionIDs, {source: CAROUSEL_SOURCE_FOR_REPORT});

        // When the transaction IDs change
        const newTransactionIDs = ['trans1', 'trans2', 'trans3'];
        rerender({ids: newTransactionIDs});

        // Then setActiveTransactionIDs should be called again with the new IDs
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(2);
        expect(mockSetActiveTransactionIDs).toHaveBeenLastCalledWith(newTransactionIDs, {source: CAROUSEL_SOURCE_FOR_REPORT});
    });

    /**
     * Regression guard for https://github.com/Expensify/App/issues/99630: teardown used to be the seeding effect's
     * own cleanup, so React ran it on every re-seed. Any run that then bailed out at a guard left the carousel
     * cleared, and the arrows vanished after an action that changed the report's transactions (duplicating an
     * expense, for instance).
     */
    it('should NOT release the carousel while re-seeding it', () => {
        // Given the focused route is SEARCH_REPORT and the hook seeded the carousel
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        const {rerender} = renderHook(({ids}) => useMoneyRequestReportActiveTransactionIDs(ids, REPORT_ID), {
            initialProps: {ids: ['trans1', 'trans2']},
        });

        // When the rows change and the carousel is re-seeded
        rerender({ids: ['trans1', 'trans2', 'trans3']});

        // Then the carousel is never released in between, so the arrows stay on screen
        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();
    });

    it('should NOT re-fire when array reference changes but content is the same', () => {
        // Given the focused route is SEARCH_REPORT
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});

        const initialTransactionIDs = ['trans1', 'trans2'];

        // When the hook is rendered
        const {rerender} = renderHook(({ids}) => useMoneyRequestReportActiveTransactionIDs(ids, REPORT_ID), {
            initialProps: {ids: initialTransactionIDs},
        });

        expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);

        // When rerendering with a new array reference but same content
        const sameContentNewArray = ['trans1', 'trans2'];
        rerender({ids: sameContentNewArray});

        // Then the effect should NOT re-fire because the join(',') key hasn't changed.
        // This prevents overwriting IDs set by other callers (e.g. TransactionDuplicateReview.onPreviewPressed).
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);
        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();
    });

    it('should NOT take over a snapshot-backed carousel that already has sibling descriptors', () => {
        // Given the focused route is SEARCH_REPORT and a descriptor-backed carousel (e.g. Home "Recently added") is active
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({
            ids: ['recentlyAdded1', 'recentlyAdded2'],
            descriptors: {recentlyAdded1: {reportID: 'r1', transaction: {...createRandomTransaction(1), transactionID: 'recentlyAdded1'}}},
            source: 'home:recentlyAdded',
            snapshotHash: null,
        });

        const transactionIDs = ['trans1', 'trans2', 'trans3'];

        // When the hook is rendered and then unmounted
        const {unmount} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then it should neither overwrite nor clear the existing carousel context
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();

        unmount();

        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();
    });

    it('should keep an active seed that covers the same rows in a different order', () => {
        // Given the focused route is SEARCH_REPORT and a report preview press seeded the same rows in carousel order
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['trans3', 'trans1', 'trans2'], descriptors: null, source: null, snapshotHash: null});

        const transactionIDs = ['trans1', 'trans2', 'trans3'];

        // When the hook is rendered and then unmounted
        const {unmount} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then it should neither overwrite the carousel order nor clear it
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();

        unmount();

        expect(mockClearActiveTransactionIDsForSource).not.toHaveBeenCalled();
    });

    it('should re-seed a carousel it owns when the same rows are re-ordered', () => {
        // Given the focused route is SEARCH_REPORT and this report owns a seed holding exactly these rows, in the
        // order they were rendered before the user sorted a column
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['trans1', 'trans2', 'trans3'], descriptors: null, source: CAROUSEL_SOURCE_FOR_REPORT, snapshotHash: null});

        const sortedTransactionIDs = ['trans3', 'trans1', 'trans2'];

        // When the rows come back in a different order
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(sortedTransactionIDs, REPORT_ID));

        // Then the new order is written through: the arrows walk the rows the user is looking at, so a seed this
        // list owns has to follow the rendered order rather than stay frozen at the order it was first seeded in
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(sortedTransactionIDs, {source: CAROUSEL_SOURCE_FOR_REPORT});
    });

    it('should NOT take over a carousel it does not own with fewer than two rows', () => {
        // Given the focused route is SEARCH_REPORT, a broader carousel is active, and this report has one row left
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['spend1', 'spend2', 'spend3'], descriptors: null, source: 'search:1234', snapshotHash: 1234});

        // When the hook is rendered
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(['trans1'], REPORT_ID));

        // Then the broader carousel is left alone
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
    });

    it('should shrink a carousel it owns when the report drops below two rows', () => {
        // Given the focused route is SEARCH_REPORT and this report owns a two-entry carousel
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['trans1', 'trans2'], descriptors: null, source: CAROUSEL_SOURCE_FOR_REPORT, snapshotHash: null});

        // When one of the expenses leaves the report (e.g. it was moved to another report)
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(['trans1'], REPORT_ID));

        // Then the shorter list is written through, so the counter and arrows stop offering the expense that left
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(['trans1'], {source: CAROUSEL_SOURCE_FOR_REPORT});
    });

    it('should NOT write an empty list over a carousel it owns', () => {
        // Given the focused route is SEARCH_REPORT and this report owns the carousel
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['trans1', 'trans2'], descriptors: null, source: CAROUSEL_SOURCE_FOR_REPORT, snapshotHash: null});

        // When the report renders with no rows at all
        renderHook(() => useMoneyRequestReportActiveTransactionIDs([], REPORT_ID));

        // Then nothing is written: an empty list carries no information the header can act on
        expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
    });

    it('should re-seed when the active seed covers different rows', () => {
        // Given the focused route is SEARCH_REPORT and the active seed is missing one of the rows
        mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
        mockGetActiveTransactionIDs.mockReturnValue({ids: ['trans2', 'trans1'], descriptors: null, source: null, snapshotHash: null});

        const transactionIDs = ['trans1', 'trans2', 'trans3'];

        // When the hook is rendered
        renderHook(() => useMoneyRequestReportActiveTransactionIDs(transactionIDs, REPORT_ID));

        // Then setActiveTransactionIDs should be called with the visual order, stamped with this report's source
        expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(transactionIDs, {source: CAROUSEL_SOURCE_FOR_REPORT});
    });

    describe('when a row press opens one of the expenses', () => {
        const homeCarousel = {
            ids: ['trans1', 'homeExpense2'],
            descriptors: {homeExpense2: {reportID: 'r2', transaction: {...createRandomTransaction(2), transactionID: 'homeExpense2'}}},
            source: CAROUSEL_SOURCE.homeRecentlyAdded,
            snapshotHash: null,
        };
        const rowTransactionIDs = ['trans1'];
        const rowCarousel = {ids: rowTransactionIDs, descriptors: null, source: CAROUSEL_SOURCE.reportRow(REPORT_ID), snapshotHash: null};

        // Runs the focus effect the hook registered last, as the screen does when the user is back on the report
        const focusReport = () => {
            const focusEffect = mockUseFocusEffect.mock.calls.at(-1)?.at(0);
            focusEffect?.();
        };

        beforeEach(() => {
            // Given a one-expense report opened from Home's "Recently added", whose list drives the report's arrows
            mockFindFocusedRoute.mockReturnValue({name: SCREENS.RIGHT_MODAL.SEARCH_REPORT, key: 'test-key'});
            mockGetActiveTransactionIDs.mockReturnValue(homeCarousel);
        });

        it('should hand the carousel it replaced back once the report is focused again', () => {
            // Given the report is open
            const {result} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(rowTransactionIDs, REPORT_ID));

            // When a row press opens the expense with a carousel of only this report's rows, and the user then closes it
            result.current(rowTransactionIDs);
            mockGetActiveTransactionIDs.mockReturnValue(rowCarousel);
            focusReport();

            // Then Home's list drives the arrows again, so the report doesn't lose them after the expense closes
            expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);
            expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(homeCarousel.ids, {source: homeCarousel.source, snapshotHash: undefined, descriptors: homeCarousel.descriptors});
        });

        it('should hand back the carousel the first press replaced when the row is pressed twice before the expense opens', () => {
            // Given the report is open
            const {result} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(rowTransactionIDs, REPORT_ID));

            // When the row is pressed again, like a double click, while the first press's list is already active, and
            // the user then closes the expense
            result.current(rowTransactionIDs);
            mockGetActiveTransactionIDs.mockReturnValue(rowCarousel);
            result.current(rowTransactionIDs);
            focusReport();

            // Then Home's list comes back, not the first press's list
            expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);
            expect(mockSetActiveTransactionIDs).toHaveBeenCalledWith(homeCarousel.ids, {source: homeCarousel.source, snapshotHash: undefined, descriptors: homeCarousel.descriptors});
        });

        it('should NOT hand back the carousel when another screen has seeded it since the row press', () => {
            // Given the report is open
            const {result} = renderHook(() => useMoneyRequestReportActiveTransactionIDs(rowTransactionIDs, REPORT_ID));

            // When a row press opens the expense, and another screen seeds its own list before the user is back
            result.current(rowTransactionIDs);
            mockGetActiveTransactionIDs.mockReturnValue({ids: ['other1', 'other2'], descriptors: null, source: CAROUSEL_SOURCE.search(1234), snapshotHash: 1234});
            focusReport();

            // Then that screen keeps the carousel, because it owns it now
            expect(mockSetActiveTransactionIDs).not.toHaveBeenCalled();
        });

        it('should hand the carousel back only once', () => {
            // Given the carousel was handed back after the user closed an expense opened from a row
            renderHook(() => useMoneyRequestReportActiveTransactionIDs(rowTransactionIDs, REPORT_ID)).result.current(rowTransactionIDs);
            mockGetActiveTransactionIDs.mockReturnValue(rowCarousel);
            focusReport();

            // When the report is focused again without another row press, e.g. after a modal over it closes
            focusReport();

            // Then the carousel isn't written again, so a carousel set since then is left alone
            expect(mockSetActiveTransactionIDs).toHaveBeenCalledTimes(1);
        });
    });
});
