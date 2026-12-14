import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ReceiptPageNavigatorOverlay from '@components/ReportActionItem/ReceiptPageNavigatorOverlay';

import type {Dimensions} from '@src/types/utils/Layout';

import type {View} from 'react-native';

import React from 'react';

// Each photo's size is resolved by hand, so a test can look at the navigator while the next photo is still measured
const mockPendingSizes = new Map<string, (size: Dimensions) => void>();
jest.mock('react-native-image-size', () => ({
    getSize: (uri: string) =>
        new Promise<Dimensions>((resolve) => {
            mockPendingSizes.set(uri, resolve);
        }),
}));

jest.mock('@components/ReportActionItem/ReceiptPageNavigator', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return () => <MockView testID="receipt-page-navigator" />;
});

const VIEWER_AREA = {width: 400, height: 800};

async function resolveSize(uri: string, size: Dimensions) {
    await act(async () => {
        mockPendingSizes.get(uri)?.(size);
    });
}

// The nearest view above the navigator that has a style: the box that places it on the photo
function getPillBox() {
    let node = screen.getByTestId('receipt-page-navigator').parent;
    while (node && !node.props.style) {
        node = node.parent;
    }
    return node;
}

function renderOverlay(imageUri: string) {
    return (
        <ReceiptPageNavigatorOverlay
            imageUri={imageUri}
            page={1}
            pageCount={2}
            isLoading={false}
            onChangePage={jest.fn()}
        />
    );
}

describe('ReceiptPageNavigatorOverlay placement', () => {
    beforeEach(() => {
        mockPendingSizes.clear();
    });

    it('stays on the photo while the next page is measured', async () => {
        // Given page 1, a tall photo that leaves a 100 wide gap on each side of the 400 wide viewer
        const {rerender} = render(renderOverlay('file:///page-1.jpg'));
        const area = screen.UNSAFE_root.findAll((node) => typeof node.props.onLayout === 'function').at(0);
        if (!area) {
            throw new Error('overlay area not found');
        }
        fireEvent(area, 'layout', {nativeEvent: {layout: VIEWER_AREA}});
        await resolveSize('file:///page-1.jpg', {width: 200, height: 800});
        expect(getPillBox()).toHaveStyle({left: 100});

        // When the user flips to page 2, whose size isn't known yet
        rerender(renderOverlay('file:///page-2.jpg'));

        // Then the navigator keeps page 1's place instead of jumping to the viewer's corner
        expect(getPillBox()).toHaveStyle({left: 100});

        // And it moves onto page 2 once that photo is measured
        await resolveSize('file:///page-2.jpg', {width: 400, height: 400});
        expect(getPillBox()).toHaveStyle({left: 0, top: 200});
    });

    it('waits for the first photo to be measured before showing', async () => {
        // Given the viewer opens on a page whose photo isn't measured yet
        render(renderOverlay('file:///page-1.jpg'));
        const area = screen.UNSAFE_root.findAll((node) => typeof node.props.onLayout === 'function').at(0);
        if (!area) {
            throw new Error('overlay area not found');
        }
        fireEvent(area, 'layout', {nativeEvent: {layout: VIEWER_AREA}});

        // When nothing is known about the photo yet
        // Then the navigator isn't drawn, so it doesn't flash on the viewer's corner
        expect(screen.queryByTestId('receipt-page-navigator')).toBeNull();

        // And it shows on the photo once the size is known
        await resolveSize('file:///page-1.jpg', {width: 200, height: 800});
        expect(getPillBox()).toHaveStyle({left: 100});
    });
});
