import {act, render} from '@testing-library/react-native';

import type AttachmentCarouselPager from '@components/Attachments/AttachmentCarousel/Pager';
import type ReceiptPagePagerNative from '@components/ReceiptPagePager/index.native';

import {finish, recordUpgrade, start} from '@libs/ReceiptStorage/receiptUpgrades';

import type {ReceiptPage} from '@src/types/onyx/Transaction';

import type {ComponentProps} from 'react';

import React from 'react';

import createMock from '../utils/createMock';

type PagerProps = ComponentProps<typeof AttachmentCarouselPager>;

const mockSetPage = jest.fn();
const mockRenderPager = jest.fn<void, [PagerProps]>();

// The native pager can't run in Jest, so the double records what the receipt pager asks of it
jest.mock('@components/Attachments/AttachmentCarousel/Pager', () => {
    const ReactModule = jest.requireActual<typeof React>('react');
    function MockPager({ref, ...props}: PagerProps) {
        mockRenderPager(props);
        ReactModule.useImperativeHandle(ref, () => ({setPage: mockSetPage}), []);
        return null;
    }
    return {__esModule: true, default: MockPager};
});

/** The props the pager was last rendered with */
function getPagerProps(): Omit<PagerProps, 'ref'> | undefined {
    return mockRenderPager.mock.calls.at(-1)?.at(0);
}

jest.mock('@libs/ReceiptStorage', () => ({__esModule: true, default: {resolve: (source: unknown) => source}}));

const ReceiptPagePager = jest.requireActual<{default: typeof ReceiptPagePagerNative}>('@components/ReceiptPagePager/index.native').default;

const FOLDER = 'file:///receipts';
const pages: ReceiptPage[] = [1, 2, 3].map((page) => ({source: `${FOLDER}/swipe_page_${page}.jpg`, filename: `swipe_page_${page}.jpg`, type: 'image/jpeg'}));

function swipeTo(pageIndex: number) {
    act(() => {
        getPagerProps()?.onPageSelected?.(createPageSelectedEvent(pageIndex));
    });
}

function createPageSelectedEvent(position: number): Parameters<NonNullable<PagerProps['onPageSelected']>>[0] {
    // Only nativeEvent is read, so the rest of the synthetic event is left out
    return createMock<Parameters<NonNullable<PagerProps['onPageSelected']>>[0]>({nativeEvent: {position}});
}

describe('ReceiptPagePager', () => {
    beforeEach(() => {
        mockSetPage.mockClear();
        mockRenderPager.mockClear();
    });

    it('opens on the page shown, with every page of the receipt to swipe to', () => {
        // Given a three-page receipt shown on its second page
        // When the receipt opens on it
        render(
            <ReceiptPagePager
                pages={pages}
                page={2}
                isLoading={false}
                onChangePage={jest.fn()}
            />,
        );

        // Then the pager holds all three pages in order and starts on the second
        expect(getPagerProps()?.items.map((item) => item.source)).toEqual(pages.map((page) => page.source));
        expect(getPagerProps()?.initialPage).toBe(1);
        expect(getPagerProps()?.isSwipeEnabled).toBe(true);
    });

    it('reports the page a swipe lands on without moving the pager again', () => {
        // Given a three-page receipt on its first page
        const onChangePage = jest.fn();
        const {rerender} = render(
            <ReceiptPagePager
                pages={pages}
                page={1}
                isLoading={false}
                onChangePage={onChangePage}
            />,
        );

        // When the user swipes to the second page and the screen shows it
        swipeTo(1);
        rerender(
            <ReceiptPagePager
                pages={pages}
                page={2}
                isLoading={false}
                onChangePage={onChangePage}
            />,
        );

        // Then the page counter is told about page 2, and the pager, already there, isn't sent to it again
        expect(onChangePage).toHaveBeenCalledWith(2);
        expect(mockSetPage).not.toHaveBeenCalled();
    });

    it('follows the page arrows', () => {
        // Given a three-page receipt on its first page
        const {rerender} = render(
            <ReceiptPagePager
                pages={pages}
                page={1}
                isLoading={false}
                onChangePage={jest.fn()}
            />,
        );

        // When the next arrow moves the receipt to page 2
        rerender(
            <ReceiptPagePager
                pages={pages}
                page={2}
                isLoading={false}
                onChangePage={jest.fn()}
            />,
        );

        // Then the pager slides to that page too
        expect(mockSetPage).toHaveBeenCalledWith(1);
    });

    it('stops swiping while the page on screen is saving', () => {
        // Given a page that is being rotated, which also disables the page arrows
        // When the receipt shows it
        render(
            <ReceiptPagePager
                pages={pages}
                page={1}
                isLoading
                onChangePage={jest.fn()}
            />,
        );

        // Then swiping is off, so the edit lands on the page it started on
        expect(getPagerProps()?.isSwipeEnabled).toBe(false);
    });

    it('reloads a page that is off screen once its full-resolution photo replaces the snapshot', () => {
        // Given a three-page receipt shown on its first page
        render(
            <ReceiptPagePager
                pages={pages}
                page={1}
                isLoading={false}
                onChangePage={jest.fn()}
            />,
        );

        // When the third page's photo is upgraded under the same path
        act(() => {
            start('swipe_page_3.jpg');
            recordUpgrade('swipe_page_3.jpg');
            finish('swipe_page_3.jpg');
        });

        // Then only that page gets a new source, so the pager decodes the new photo instead of a cached snapshot
        expect(getPagerProps()?.items.map((item) => item.source)).toEqual([pages.at(0)?.source, pages.at(1)?.source, `${pages.at(2)?.source}#upgraded1`]);
    });
});
