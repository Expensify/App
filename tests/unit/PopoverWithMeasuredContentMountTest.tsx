import {fireEvent, render, screen} from '@testing-library/react-native';

import type {PopoverAnchorPosition} from '@components/Modal/types';
import PopoverWithMeasuredContentBase from '@components/PopoverWithMeasuredContent/PopoverWithMeasuredContentBase';

import CONST from '@src/CONST';
import type {Dimensions} from '@src/types/utils/Layout';

import type {ComponentRef, ReactNode} from 'react';

import React, {createRef, useEffect} from 'react';
import {PixelRatio, View} from 'react-native';

const mockWindowDimensions = {windowWidth: 1000, windowHeight: 600};
const ANCHOR = {horizontal: 500, vertical: 500};
const CONTENT_TEST_ID = 'popover-content';

const mockPositions: PopoverAnchorPosition[] = [];
const onContentMount = jest.fn();
let mockShouldKeepContentMounted = false;
let mockPopoverHeightInChat: number | undefined;

jest.mock('@hooks/useWindowDimensions', () => () => mockWindowDimensions);

// Keeps the last height that the popover sent, like the scroll state of the chat
jest.mock('@components/ActionSheetAwareScrollView', () => ({
    Actions: {MEASURE_POPOVER: 'MEASURE_POPOVER'},
    useActionSheetAwareScrollViewState: () => ({currentActionSheetState: {get: () => ({current: {payload: {popoverHeight: mockPopoverHeightInChat}}})}}),
    useActionSheetAwareScrollViewActions: () => ({
        transitionActionSheetState: ({payload}: {payload: {popoverHeight: number}}) => {
            mockPopoverHeightInChat = payload.popoverHeight;
        },
    }),
}));

// Mounts and unmounts its children from an effect, like the real modal, unless a test keeps them mounted, and records the position of each commit
jest.mock('@components/Popover', () => {
    const {useEffect: useMockEffect, useLayoutEffect, useState} = jest.requireActual<typeof React>('react');
    function MockPopover({isVisible, anchorPosition, children}: {isVisible: boolean; anchorPosition: PopoverAnchorPosition; children: ReactNode}) {
        useLayoutEffect(() => {
            mockPositions.push(anchorPosition);
        });
        const [isContentMounted, setIsContentMounted] = useState(false);
        useMockEffect(() => {
            setIsContentMounted((wasContentMounted) => isVisible || (wasContentMounted && mockShouldKeepContentMounted));
        }, [isVisible]);
        return isContentMounted ? children : null;
    }
    return MockPopover;
});

function Content() {
    useEffect(() => {
        onContentMount();
    }, []);
    return <View testID={CONTENT_TEST_ID} />;
}

/** The popover's bottom right corner sits on the anchor */
function buildPopover(isVisible: boolean, popoverDimensions?: Dimensions) {
    return (
        <PopoverWithMeasuredContentBase
            isVisible={isVisible}
            popoverDimensions={popoverDimensions}
            onClose={() => {}}
            anchorRef={createRef<ComponentRef<typeof View>>()}
            anchorPosition={ANCHOR}
            anchorAlignment={{horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT, vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM}}
        >
            <Content />
        </PopoverWithMeasuredContentBase>
    );
}

/** The event bubbles up to the view that measures the content */
function layOutContent(width: number, height: number) {
    const content = screen.queryByTestId(CONTENT_TEST_ID, {includeHiddenElements: true});
    if (!content) {
        return;
    }
    fireEvent(content, 'layout', {nativeEvent: {layout: {x: 0, y: 0, width, height}}});
}

function getViewPrototype() {
    const viewPrototype: unknown = View.prototype;
    if (!viewPrototype || typeof viewPrototype !== 'object') {
        throw new Error('View is not mocked as a class');
    }
    return viewPrototype;
}

/** Sets the size that can be read from a view before any layout event */
function mockElementSize(width: number, height: number) {
    const viewPrototype = getViewPrototype();
    Object.defineProperty(viewPrototype, 'offsetWidth', {configurable: true, get: () => width});
    Object.defineProperty(viewPrototype, 'offsetHeight', {configurable: true, get: () => height});
}

describe('PopoverWithMeasuredContentBase content mounting', () => {
    beforeEach(() => {
        onContentMount.mockClear();
        mockPositions.length = 0;
        mockShouldKeepContentMounted = false;
        mockPopoverHeightInChat = undefined;
    });

    afterEach(() => {
        Reflect.deleteProperty(getViewPrototype(), 'offsetWidth');
        Reflect.deleteProperty(getViewPrototype(), 'offsetHeight');
    });

    it('does not mount the content while the popover is closed', () => {
        // Given a popover that a screen keeps mounted for later
        render(buildPopover(false));

        // When it gets the layout event it would measure hidden content with
        layOutContent(200, 100);

        // Then the content was never mounted, because a menu that nobody opened should cost nothing
        expect(onContentMount).not.toHaveBeenCalled();
    });

    it('mounts the content once for each opening', () => {
        // Given an open popover whose content has been laid out
        const {rerender} = render(buildPopover(true));
        layOutContent(200, 100);

        // Then the content mounted once, because a second mount repeats all of its work
        expect(onContentMount).toHaveBeenCalledTimes(1);

        // When it is closed and opened again
        rerender(buildPopover(false));
        rerender(buildPopover(true));
        layOutContent(200, 100);

        // Then only the new opening mounted the content again
        expect(onContentMount).toHaveBeenCalledTimes(2);
    });

    it('is at its final position before the first layout event', () => {
        // Given content that is 200 by 100 once it is mounted
        mockElementSize(200, 100);

        // When the popover opens
        render(buildPopover(true));

        // Then it is already placed by that size, because the layout event only comes after the first paint
        expect(mockPositions.at(-1)).toEqual({left: ANCHOR.horizontal - 200, bottom: mockWindowDimensions.windowHeight - ANCHOR.vertical});
    });

    it('measures the content in the corner of the window', () => {
        // Given content that is 200 by 100 once it is mounted
        mockElementSize(200, 100);

        // When the popover opens
        render(buildPopover(true));

        // Then its first position is the corner, because next to the right edge the content would wrap and measure too narrow
        expect(mockPositions.at(0)).toEqual({left: 0, top: 0});
    });

    it('stays where it is while it closes', () => {
        // Given an open popover that is placed by the size of its content
        mockElementSize(200, 100);
        const {rerender} = render(buildPopover(true));
        const openPosition = {left: ANCHOR.horizontal - 200, bottom: mockWindowDimensions.windowHeight - ANCHOR.vertical};
        expect(mockPositions.at(-1)).toEqual(openPosition);

        // When it closes
        mockPositions.length = 0;
        rerender(buildPopover(false));

        // Then every position it gets is still the open one, because it is visible until its closing animation ends
        expect(mockPositions.length).toBeGreaterThan(0);
        expect(mockPositions.every((position) => position.left === openPosition.left && position.bottom === openPosition.bottom)).toBe(true);
    });

    it('measures the content again when it reopens with another size', () => {
        // Given a popover that was open with a 200px wide content
        mockElementSize(200, 100);
        const {rerender} = render(buildPopover(true));
        rerender(buildPopover(false));

        // When it reopens with a content that is wider now
        mockElementSize(300, 100);
        rerender(buildPopover(true));

        // Then it is placed by the new width, because the old one would leave its right edge past the anchor
        expect(mockPositions.at(-1)?.left).toBe(ANCHOR.horizontal - 300);
    });

    it('measures the content again when it reopens before the content is unmounted', () => {
        // Given a popover that closes while its opening animation still runs, so the modal keeps the content mounted
        mockShouldKeepContentMounted = true;
        mockElementSize(200, 100);
        const {rerender} = render(buildPopover(true));
        rerender(buildPopover(false));

        // When it reopens and the same content is measured again
        rerender(buildPopover(true));

        // Then it is back at the anchor, because no layout event comes for an unchanged size and it would stay in the corner
        expect(mockPositions.at(-1)).toEqual({left: ANCHOR.horizontal - 200, bottom: mockWindowDimensions.windowHeight - ANCHOR.vertical});
        expect(onContentMount).toHaveBeenCalledTimes(1);
    });

    it('follows a content that changes size while it is open', () => {
        // Given an open popover that is placed by the size of its content
        mockElementSize(200, 100);
        render(buildPopover(true));
        expect(mockPositions.at(-1)?.left).toBe(ANCHOR.horizontal - 200);

        // When its content gets wider, for example after its data has loaded
        layOutContent(300, 100);

        // Then the popover moves so its right edge stays on the anchor
        expect(mockPositions.at(-1)?.left).toBe(ANCHOR.horizontal - 300);
    });

    it('does not move when the content measures one device pixel more', () => {
        // Given an open popover, on a screen with two device pixels per layout pixel
        expect(PixelRatio.get()).toBe(2);
        mockElementSize(200, 100);
        render(buildPopover(true));
        const commitCount = mockPositions.length;

        // When the layout event reports one device pixel more in both directions
        layOutContent(200.5, 100.5);

        // Then nothing is committed, because the same content can measure one pixel more after it moves, and following that may never settle
        expect(mockPositions).toHaveLength(commitCount);

        // When the layout event reports two device pixels more
        layOutContent(201, 100);

        // Then the popover moves, because the content really changed
        expect(mockPositions.at(-1)?.left).toBe(ANCHOR.horizontal - 201);
    });

    it('sends its height to the chat only when it changes by more than one device pixel', () => {
        // Given an open popover in a chat, which scrolls to keep the message above its menu
        mockElementSize(200, 100);
        render(buildPopover(true));
        layOutContent(200, 100);
        expect(mockPopoverHeightInChat).toBe(100);

        // When the same content is reported with a rounding difference
        layOutContent(200, 99.99997);

        // Then the chat keeps the first height, because a new one would restart its scroll animation
        expect(mockPopoverHeightInChat).toBe(100);

        // When the content really gets taller
        layOutContent(200, 120.5);

        // Then the chat gets the new height, because it has to scroll further
        expect(mockPopoverHeightInChat).toBe(120.5);
    });

    it('is placed by its fixed size, whatever its content measures', () => {
        // Given a popover with a fixed size, whose content is smaller
        mockElementSize(200, 100);
        render(buildPopover(true, {width: 320, height: 240}));
        const commitCount = mockPositions.length;

        // When the layout event reports the size of the content
        layOutContent(200, 100);

        // Then every position used the fixed width and nothing more is committed, because the caller already reserved that space
        expect(mockPositions.every(({left}) => left === ANCHOR.horizontal - 320)).toBe(true);
        expect(mockPositions).toHaveLength(commitCount);
    });

    it('is placed by the default width while its content is empty', () => {
        // Given content that is empty until its data has loaded, so it measures 0 by 0
        mockElementSize(0, 0);

        // When the popover opens
        render(buildPopover(true));

        // Then it is placed by the default width, because with a width of 0 it would start at the anchor and reach past it
        expect(mockPositions.at(-1)?.left).toBe(ANCHOR.horizontal - CONST.POPOVER_DROPDOWN_WIDTH);
    });
});
