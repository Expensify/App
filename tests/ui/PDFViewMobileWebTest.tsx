/** Verify mobile PDF rendering and zoom with canvas limits cached during receipt confirmation. */
import {act, fireEvent, render, screen} from '@testing-library/react-native';

import type {PDFViewProps} from '@components/PDFView/types';

import type * as Browser from '@libs/Browser';

import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

type PreviewProps = {
    maxCanvasWidth?: number;
    maxCanvasHeight?: number;
    maxCanvasArea?: number;
    contentContainerStyle: {touchAction?: string};
};

const mockPreview = jest.fn<null, [PreviewProps]>(() => null);
let mockScaleChanged: (scale: number) => void;

jest.mock('react-pdf', () => ({pdfjs: {PDFDataRangeTransport: class {}}}));
jest.mock('react-fast-pdf', () => ({PDFPreviewer: (props: PreviewProps) => mockPreview(props)}));
jest.mock('@userActions/CanvasSize', () => ({retrieveMaxCanvasArea: jest.fn(), retrieveMaxCanvasHeight: jest.fn(), retrieveMaxCanvasWidth: jest.fn()}));
jest.mock('@libs/Browser', () => ({...jest.requireActual<typeof Browser>('@libs/Browser'), isMobile: () => true}));
jest.mock('@components/MultiGestureCanvas', () => ({children, onScaleChanged}: {children: React.ReactNode; onScaleChanged: (scale: number) => void}) => {
    mockScaleChanged = onScaleChanged;
    return children;
});

const PDFView = jest.requireActual<{default: React.ComponentType<PDFViewProps>}>('@components/PDFView/index.web.tsx').default;

describe('PDFView on mobile web', () => {
    beforeAll(() => Onyx.init({keys: ONYXKEYS}));

    it('keeps tall pages within the browser limits while the area measurement is pending', async () => {
        // Given the browser has reported its dimensions but the worker has not returned the area yet
        await Onyx.multiSet({[ONYXKEYS.MAX_CANVAS_WIDTH]: 16384, [ONYXKEYS.MAX_CANVAS_HEIGHT]: 32768, [ONYXKEYS.MAX_CANVAS_AREA]: null});
        await waitForBatchedUpdates();

        // When a PDF opens before the measurement finishes
        render(
            <PDFView
                sourceURL="blob:https://dev.new.expensify.com/tall.pdf"
                onLoadComplete={jest.fn()}
            />,
        );

        // Then the renderer has all three limits without persisting the temporary area
        expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({maxCanvasWidth: 16384, maxCanvasHeight: 32768, maxCanvasArea: 4096 * 4096});
        expect(await Onyx.get(ONYXKEYS.MAX_CANVAS_AREA)).toBeFalsy();

        // When the worker finishes with a larger area
        await act(async () => {
            await Onyx.set(ONYXKEYS.MAX_CANVAS_AREA, 67108864);
            await waitForBatchedUpdates();
        });

        // Then the open preview can use the full measured area
        expect(mockPreview.mock.calls.at(-1)?.[0].maxCanvasArea).toBe(67108864);
    });

    it('uses the cached limits and keeps vertical scrolling available while zoomed', async () => {
        // Given a receipt that has already measured the browser limits on the confirmation screen
        await Onyx.multiSet({[ONYXKEYS.MAX_CANVAS_WIDTH]: 16384, [ONYXKEYS.MAX_CANVAS_HEIGHT]: 32768, [ONYXKEYS.MAX_CANVAS_AREA]: 67108864});
        await waitForBatchedUpdates();
        const onScaleChanged = jest.fn();
        render(
            <PDFView
                sourceURL="blob:https://dev.new.expensify.com/receipt.pdf"
                isUsedInAttachmentModal
                onLoadComplete={jest.fn()}
                onScaleChanged={onScaleChanged}
            />,
        );

        // When the attachment gets a usable layout and the user zooms in
        const canvas = screen.UNSAFE_root.find((node) => typeof node.props.onLayout === 'function');
        fireEvent(canvas, 'layout', {nativeEvent: {layout: {width: 390, height: 720}}});
        act(() => mockScaleChanged(2));

        // Then the renderer uses the prepared limits and allows scrolling to the next page
        expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({
            maxCanvasWidth: 16384,
            maxCanvasHeight: 32768,
            maxCanvasArea: 67108864,
            contentContainerStyle: {touchAction: 'pan-y'},
        });
        expect(onScaleChanged).toHaveBeenCalledWith(2);

        // When the user returns to normal size
        act(() => mockScaleChanged(1));

        // Then the viewer releases the zoom gesture and restores normal scrolling
        expect(onScaleChanged).toHaveBeenLastCalledWith(1);
        expect(mockPreview.mock.calls.at(-1)?.[0].contentContainerStyle.touchAction).toBeUndefined();
    });
});
