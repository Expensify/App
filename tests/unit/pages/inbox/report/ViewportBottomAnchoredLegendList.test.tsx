import {act, render} from '@testing-library/react-native';

import type {ViewportBottomAnchor} from '@pages/inbox/report/ReportActionsList/useViewportBottomAnchor/types';
import type {ViewportBottomAnchoredLegendListProps} from '@pages/inbox/report/ReportActionsList/ViewportBottomAnchoredLegendList';
import ViewportBottomAnchoredLegendList from '@pages/inbox/report/ReportActionsList/ViewportBottomAnchoredLegendList';

import type {LegendListRef} from '@legendapp/list/react-native';
import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent} from 'react-native';

import React from 'react';

import createMock from '../../../../utils/createMock';

type ScrollEvent = NativeSyntheticEvent<NativeScrollEvent>;

/** The props of LegendList that the tests read. */
type ListProps = Pick<ViewportBottomAnchoredLegendListProps, 'onReady' | 'onScroll' | 'onLayout'> & Pick<ViewportBottomAnchor, 'renderScrollComponent'>;

const mockRenderList = jest.fn<void, [ListProps]>();
const mockMountList = jest.fn();

// LegendList needs native layout. The tests call its callbacks themselves and count how often it mounts.
jest.mock('@legendapp/list/react-native', () => {
    const ReactActual = jest.requireActual<typeof React>('react');
    function MockLegendList(props: ListProps) {
        mockRenderList(props);
        ReactActual.useEffect(() => {
            mockMountList();
        }, []);
        return null;
    }
    return {LegendList: MockLegendList};
});

const getListProps = () => {
    const props = mockRenderList.mock.lastCall?.at(0);
    if (!props) {
        throw new Error('LegendList has not rendered');
    }
    return props;
};

const getScrollViewHeight = () => {
    // The element is the bottom-pinned scroll view, whose props carry the height the list gives it.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion
    const scrollViewProps = getListProps().renderScrollComponent?.({}).props as {height: number | undefined} | undefined;
    return scrollViewProps?.height;
};

const layOutList = (height: number) => act(() => getListProps().onLayout?.(createMock<LayoutChangeEvent>({nativeEvent: {layout: {x: 0, y: 0, width: 300, height}}})));

const scrollList = (offset: number, viewportHeight: number) =>
    act(() =>
        getListProps().onScroll?.(
            createMock<ScrollEvent>({
                nativeEvent: {contentOffset: {x: 0, y: offset}, contentSize: {height: 2000, width: 300}, layoutMeasurement: {height: viewportHeight, width: 300}},
            }),
        ),
    );

function createListRef() {
    const listState = {scroll: 900, scrollLength: 500, contentLength: 2000};
    return {
        current: createMock<LegendListRef>({
            getState: () => createMock<ReturnType<LegendListRef['getState']>>(listState),
            scrollToOffset: jest.fn(),
            setVisibleContentAnchorOffset: jest.fn(),
        }),
    };
}

function AnchoredList(props: Partial<ViewportBottomAnchoredLegendListProps> & Pick<ViewportBottomAnchoredLegendListProps, 'ref'>) {
    return (
        <ViewportBottomAnchoredLegendList
            data={[]}
            renderItem={() => null}
            shouldBeAlignedToTop={false}
            // eslint-disable-next-line react/jsx-props-no-spreading -- Each test overrides only the props it is about.
            {...props}
        />
    );
}

describe('ViewportBottomAnchoredLegendList', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('starts a list remounted with a new key without the pinned height of the list it replaces', () => {
        // Given an end-aligned list that LegendList has positioned, so its scroll view keeps the measured height.
        const ref = createListRef();
        const {rerender} = render(
            <AnchoredList
                key="report"
                ref={ref}
            />,
        );
        act(() => getListProps().onReady?.());
        expect(getScrollViewHeight()).toBe(500);

        // When the hydrated report gives the list a new key.
        rerender(
            <AnchoredList
                key="hydrated report"
                ref={ref}
            />,
        );

        // Then the new list's scroll view fills its container until LegendList has positioned that list too.
        expect(mockMountList).toHaveBeenCalledTimes(2);
        expect(getScrollViewHeight()).toBeUndefined();
        act(() => getListProps().onReady?.());
        expect(getScrollViewHeight()).toBe(500);
    });

    it('holds back scroll events that predate a resize correction and reports the distance from the end', () => {
        // Given a top-aligned list, which corrects its offset by scrolling once the viewport has resized.
        const ref = createListRef();
        const trackScroll = jest.fn<void, [ScrollEvent]>();
        const preserveScrollOffset = jest.fn();
        render(
            <AnchoredList
                ref={ref}
                shouldBeAlignedToTop
                onScroll={trackScroll}
                onViewportBottomPreserved={preserveScrollOffset}
            />,
        );

        // When the viewport resizes before LegendList has positioned the list, it is the list's own first layout.
        layOutList(400);

        // Then nothing is corrected yet.
        expect(ref.current.scrollToOffset).not.toHaveBeenCalled();
        expect(preserveScrollOffset).not.toHaveBeenCalled();

        // When the list is positioned and the keyboard then shrinks the viewport.
        act(() => getListProps().onReady?.());
        layOutList(300);

        // Then the content at the bottom edge stays there and the caller learns the new distance from the end.
        expect(ref.current.scrollToOffset).toHaveBeenCalledWith({offset: 1100, animated: false});
        expect(preserveScrollOffset).toHaveBeenCalledWith(600);

        // When native reports an offset from before the correction, and then the correction itself.
        scrollList(900, 500);
        expect(trackScroll).not.toHaveBeenCalled();
        scrollList(1100, 300);

        // Then only the corrected position reaches the caller.
        expect(trackScroll).toHaveBeenCalledTimes(1);
        expect(trackScroll.mock.calls.at(0)?.at(0)).toMatchObject({nativeEvent: {contentOffset: {y: 1100}}});
    });

    it('keeps the same list mounted when the alignment changes', () => {
        // Given a positioned report whose parent action has not identified it as an expense thread yet.
        const ref = createListRef();
        const {rerender} = render(<AnchoredList ref={ref} />);
        act(() => getListProps().onReady?.());

        // When the parent action loads and aligns the list to the top under the same key.
        rerender(
            <AnchoredList
                ref={ref}
                shouldBeAlignedToTop
            />,
        );

        // Then the list stays mounted, so the native scroll view keeps its offset.
        expect(mockMountList).toHaveBeenCalledTimes(1);
    });
});
