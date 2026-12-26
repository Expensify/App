import {act, render} from '@testing-library/react-native';

import CarouselItem from '@components/Attachments/AttachmentCarousel/CarouselItem';
import AttachmentCarouselPager from '@components/Attachments/AttachmentCarousel/Pager';
import {AttachmentCarouselPagerActionsContext, AttachmentCarouselPagerStateContext} from '@components/Attachments/AttachmentCarousel/Pager/AttachmentCarouselPagerContext';
import type {AttachmentCarouselPagerActionsContextType, AttachmentCarouselPagerStateContextType} from '@components/Attachments/AttachmentCarousel/Pager/types';

import React, {useContext} from 'react';
import {View} from 'react-native';

let pagerState: AttachmentCarouselPagerStateContextType | null = null;
let pagerActions: AttachmentCarouselPagerActionsContextType | null = null;

jest.mock('@components/Attachments/AttachmentCarousel/CarouselItem', () => jest.fn(() => null));
jest.mock('@components/Attachments/AttachmentCarousel/Pager/usePageScrollHandler', () => jest.fn());

const items = [{source: 'file:///receipts/page_1.jpg'}, {source: 'file:///receipts/page_2.jpg'}];

describe('AttachmentCarouselPager', () => {
    beforeEach(() => {
        // Each page reads the pager contexts, the same way the lightbox inside it does
        jest.mocked(CarouselItem).mockImplementation(() => {
            pagerState = useContext(AttachmentCarouselPagerStateContext);
            pagerActions = useContext(AttachmentCarouselPagerActionsContext);
            return <View />;
        });
    });

    function renderZoomedInPager() {
        const {rerender} = render(
            <AttachmentCarouselPager
                items={items}
                activeAttachmentID={items.at(0)?.source ?? ''}
                initialPage={0}
            />,
        );
        act(() => {
            pagerActions?.onScaleChanged?.(2);
        });
        return rerender;
    }

    it('lets the user swipe again after the arrows leave a zoomed-in page', () => {
        // Given a two-page pager whose first page is zoomed in, which turns swiping off
        const rerender = renderZoomedInPager();
        expect(pagerState?.isScrollEnabled.get()).toBe(false);

        // When an arrow moves to the second page, which drops the first page's zoom without reporting it
        rerender(
            <AttachmentCarouselPager
                items={items}
                activeAttachmentID={items.at(1)?.source ?? ''}
                initialPage={1}
            />,
        );

        // Then swiping is back on, because the page now on screen is at its default zoom
        expect(pagerState?.isScrollEnabled.get()).toBe(true);
    });

    it('lets the user swipe again after the zoomed-in photo is replaced by a rotated copy', () => {
        // Given a two-page pager whose first page is zoomed in, which turns swiping off
        const rerender = renderZoomedInPager();
        expect(pagerState?.isScrollEnabled.get()).toBe(false);

        // When the page is rotated, so its photo is a new file that opens at its default zoom without reporting it
        const rotatedItems = [{source: 'file:///receipts/page_1_rotated.jpg'}, ...items.slice(1)];
        rerender(
            <AttachmentCarouselPager
                items={rotatedItems}
                activeAttachmentID={rotatedItems.at(0)?.source ?? ''}
                initialPage={0}
            />,
        );

        // Then swiping is back on
        expect(pagerState?.isScrollEnabled.get()).toBe(true);
    });

    it('keeps swiping off while the same zoomed-in photo stays on screen', () => {
        // Given a two-page pager whose first page is zoomed in
        const rerender = renderZoomedInPager();

        // When the pager renders again with nothing changed on screen
        rerender(
            <AttachmentCarouselPager
                items={items}
                activeAttachmentID={items.at(0)?.source ?? ''}
                initialPage={0}
            />,
        );

        // Then a drag still pans the zoomed photo instead of swiping
        expect(pagerState?.isScrollEnabled.get()).toBe(false);
    });
});
