import {act, renderHook} from '@testing-library/react-native';

import type {MoneyRequestReportPreviewStyleType} from '@components/ReportActionItem/MoneyRequestReportPreview/types';
import useReportPreviewCarousel from '@components/ReportActionItem/MoneyRequestReportPreview/useReportPreviewCarousel';
import ScreenVisibilityProvider from '@components/ScreenWrapper/ScreenVisibilityProvider';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Transaction} from '@src/types/onyx';

import type {FlashListRef} from '@shopify/flash-list';
import type {ReactNode} from 'react';

import React, {useEffect, useState} from 'react';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

const TRANSACTIONS = ['1', '2', '3'].map((transactionID, index) => createMock<Transaction>({transactionID, reportID: 'report', created: `2026-09-0${index + 1}`}));
const NEW_TRANSACTION_ID = '3';
const NEW_TRANSACTION_INDEX = 2;
const TRANSACTIONS_WITHOUT_NEW = TRANSACTIONS.filter(({transactionID}) => transactionID !== NEW_TRANSACTION_ID);

let setChatVisible: (isVisible: boolean) => void = () => {};
const scrollToIndex = jest.fn();

// A real compare, so the carousel sorts cards by date as it does in the app.
jest.mock('@hooks/useLocalize', () => ({
    __esModule: true,
    default: () => ({translate: (key: string) => key, localeCompare: (first: string, second: string) => first.localeCompare(second)}),
}));

function Chat({isInitiallyVisible, children}: {isInitiallyVisible: boolean; children: ReactNode}) {
    const [isVisible, setIsVisible] = useState(isInitiallyVisible);
    useEffect(() => {
        setChatVisible = setIsVisible;
    }, []);
    return <ScreenVisibilityProvider isVisible={isVisible}>{children}</ScreenVisibilityProvider>;
}

function renderCarousel(newTransactionIDs: Set<string>, {isChatVisible = true, isCarouselMounted = true}: {isChatVisible?: boolean; isCarouselMounted?: boolean} = {}) {
    const wrapper = ({children}: {children: ReactNode}) => <Chat isInitiallyVisible={isChatVisible}>{children}</Chat>;
    const params = {
        transactionViolations: undefined,
        iouReport: undefined,
        policy: undefined,
        shouldShowAccessPlaceHolder: false,
        reportPreviewStyles: createMock<MoneyRequestReportPreviewStyleType>({transactionPreviewCarouselStyle: {width: 300}}),
        currentWidth: 400,
        renderTransactionItem: () => null,
    };
    const {result, rerender} = renderHook(
        ({ids, transactions}: {ids: Set<string>; transactions: Transaction[]}) => useReportPreviewCarousel({...params, transactions, newTransactionIDs: ids}),
        {wrapper, initialProps: {ids: newTransactionIDs, transactions: TRANSACTIONS}},
    );
    const mountCarousel = () =>
        act(() => {
            result.current.setCarouselRef(createMock<FlashListRef<Transaction>>({scrollToIndex}));
        });
    if (isCarouselMounted) {
        mountCarousel();
    }
    const showReport = (ids: Set<string>, transactions: Transaction[] = TRANSACTIONS) => rerender({ids, transactions});
    return {mountCarousel, showReport};
}

const waitForScrollDelay = () => act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY));
const scrolledIndexes = () => scrollToIndex.mock.calls.map(([{index}]: [{index: number}]) => index);

describe('useReportPreviewCarousel', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    beforeEach(async () => {
        jest.useFakeTimers();
        scrollToIndex.mockClear();
        await waitForBatchedUpdates();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('shows expenses with an RBR first, then the rest from oldest to newest', () => {
        // Given a report, listed newest first, whose newest expense is on hold and whose second oldest has a violation, which both show an RBR
        const base = {reportID: 'report', amount: 1000, merchant: 'Coffee shop'};
        const transactions = [
            createMock<Transaction>({...base, transactionID: 'held', created: '2026-09-04', comment: {hold: 'true'}}),
            createMock<Transaction>({...base, transactionID: 'clean3', created: '2026-09-03', comment: {}}),
            createMock<Transaction>({...base, transactionID: 'violation', created: '2026-09-02', comment: {}}),
            createMock<Transaction>({...base, transactionID: 'clean1', created: '2026-09-01', comment: {}}),
        ];
        const transactionViolations = {
            [`${ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS}violation`]: [{name: CONST.VIOLATIONS.MISSING_CATEGORY, type: CONST.VIOLATION_TYPES.VIOLATION, showInReview: true}],
        };

        // When the carousel orders the report's expenses
        const {result} = renderHook(
            () =>
                useReportPreviewCarousel({
                    transactions,
                    transactionViolations,
                    iouReport: undefined,
                    policy: undefined,
                    shouldShowAccessPlaceHolder: false,
                    reportPreviewStyles: createMock<MoneyRequestReportPreviewStyleType>({transactionPreviewCarouselStyle: {width: 300}}),
                    currentWidth: 400,
                    renderTransactionItem: () => null,
                }),
            {wrapper: ({children}: {children: ReactNode}) => <Chat isInitiallyVisible>{children}</Chat>},
        );

        // Then the expenses with an RBR come first, so the user sees what needs fixing before the others, and each group goes from oldest to newest
        expect(result.current.carouselTransactions.map(({transactionID}) => transactionID)).toEqual(['violation', 'held', 'clean1', 'clean3']);
    });

    it('scrolls to a new expense once the scroll delay passes when the chat can be seen', () => {
        // Given a chat the user can see
        // When an expense in its preview becomes new
        renderCarousel(new Set([NEW_TRANSACTION_ID]));
        waitForScrollDelay();

        // Then the carousel scrolls to it
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('scrolls to an expense that became new while the chat was covered once the chat is uncovered', () => {
        // Given a chat covered by another screen for longer than the scroll delay
        renderCarousel(new Set([NEW_TRANSACTION_ID]), {isChatVisible: false});
        waitForScrollDelay();
        expect(scrolledIndexes()).toEqual([]);

        // When the screen on top closes
        act(() => setChatVisible(true));
        waitForScrollDelay();

        // Then the carousel scrolls to the new expense, whose highlight plays now
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('does not scroll when the chat is covered again before the scroll delay passes, and scrolls when it is next uncovered', () => {
        // Given a chat the user can see, with an expense that has just become new
        renderCarousel(new Set([NEW_TRANSACTION_ID]));

        // When another screen covers the chat before the delay passes
        act(() => setChatVisible(false));
        waitForScrollDelay();

        // Then nothing scrolls under the cover
        expect(scrolledIndexes()).toEqual([]);

        // When the chat is uncovered
        act(() => setChatVisible(true));
        waitForScrollDelay();

        // Then it scrolls
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('waits the whole scroll delay from the moment the chat is uncovered, and scrolls once', () => {
        // Given an expense that became new while the chat was covered
        renderCarousel(new Set([NEW_TRANSACTION_ID]), {isChatVisible: false});

        // When the chat is uncovered partway through the delay that started under the cover
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));
        act(() => setChatVisible(true));
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then nothing has scrolled yet
        expect(scrolledIndexes()).toEqual([]);

        // When the rest of the delay passes
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then it scrolls, once
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('scrolls once the scroll delay passes even when the report updates during it, without restarting the delay', () => {
        // Given a chat the user can see, with an expense that has just become new
        const {showReport} = renderCarousel(new Set([NEW_TRANSACTION_ID]));

        // When a write to the report's transactions arrives partway through the delay, which rebuilds the set of new IDs with the same contents
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));
        showReport(new Set([NEW_TRANSACTION_ID]), [...TRANSACTIONS]);
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then it scrolls on time, since writes that keep arriving would otherwise hold the scroll back until the flag is swept
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('scrolls to where a new expense is when the delay ends, even if the carousel reordered during the delay', () => {
        // Given a chat the user can see, with the newest expense just added as the last card
        const {showReport} = renderCarousel(new Set([NEW_TRANSACTION_ID]));

        // When an update during the delay moves that expense's date before the others, which sorts it to the first card
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));
        const transactionsWithEarlierNewExpense = TRANSACTIONS.map((transaction) =>
            transaction.transactionID === NEW_TRANSACTION_ID ? {...transaction, created: '2026-08-01'} : transaction,
        );
        showReport(new Set([NEW_TRANSACTION_ID]), transactionsWithEarlierNewExpense);
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then the carousel scrolls to the first card, where the expense is now, instead of skipping the scroll because it moved
        expect(scrolledIndexes()).toEqual([0]);
    });

    it('does not scroll to an expense that became new after an earlier delay started, until its own delay passes', () => {
        // Given a chat the user can see, with an expense that has just become new
        const {showReport} = renderCarousel(new Set([NEW_TRANSACTION_ID]));

        // When that expense stops being new partway through the delay and another one becomes new
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));
        showReport(new Set(['2']));
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then the first delay ends without a scroll, since the other expense has been new for only half a delay
        expect(scrolledIndexes()).toEqual([]);

        // When the other expense's own delay passes
        act(() => jest.advanceTimersByTime(CONST.PENDING_TRANSACTION_SCROLL_DELAY / 2));

        // Then the carousel scrolls to it
        expect(scrolledIndexes()).toEqual([1]);
    });

    it('scrolls to a new expense only once, however often the chat is covered and uncovered while it is still new', () => {
        // Given a chat that has already scrolled its carousel to a new expense
        renderCarousel(new Set([NEW_TRANSACTION_ID]));
        waitForScrollDelay();
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);

        // When the chat is covered and uncovered twice, faster than the scroll delay
        act(() => setChatVisible(false));
        act(() => setChatVisible(true));
        act(() => setChatVisible(false));
        act(() => setChatVisible(true));
        waitForScrollDelay();

        // Then the carousel is not pulled back to it
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('still scrolls to a new expense whose first scroll found no carousel, the next time the chat is uncovered', () => {
        // Given a new expense whose scroll delay passes before the carousel has mounted
        const {mountCarousel} = renderCarousel(new Set([NEW_TRANSACTION_ID]), {isCarouselMounted: false});
        waitForScrollDelay();
        expect(scrolledIndexes()).toEqual([]);

        // When the carousel mounts and the chat is then covered and uncovered
        mountCarousel();
        act(() => setChatVisible(false));
        act(() => setChatVisible(true));
        waitForScrollDelay();

        // Then the carousel scrolls to the expense, since the first attempt never scrolled and so must not count as done
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);
    });

    it('scrolls to an expense again when it leaves the report and comes back as new', () => {
        // Given a carousel that has already scrolled to a new expense
        const {showReport} = renderCarousel(new Set([NEW_TRANSACTION_ID]));
        waitForScrollDelay();
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX]);

        // When the expense is moved out of the report and later moved back in, which makes it new again
        showReport(new Set(), TRANSACTIONS_WITHOUT_NEW);
        showReport(new Set([NEW_TRANSACTION_ID]));
        waitForScrollDelay();

        // Then the carousel scrolls to it again, since this is a new addition and its highlight would otherwise play out of view
        expect(scrolledIndexes()).toEqual([NEW_TRANSACTION_INDEX, NEW_TRANSACTION_INDEX]);
    });

    it('does not scroll to an expense that stopped being new before the scroll delay passed', () => {
        // Given an expense that has just become new
        const {showReport} = renderCarousel(new Set([NEW_TRANSACTION_ID]));

        // When it stops being new before the delay passes, while still in the report
        showReport(new Set());
        waitForScrollDelay();

        // Then nothing scrolls, so the carousel never remembers a scroll for an expense that is no longer new
        expect(scrolledIndexes()).toEqual([]);
    });
});
