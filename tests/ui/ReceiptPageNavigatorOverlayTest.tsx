import {fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import ReceiptPageNavigatorOverlay from '@components/ReportActionItem/ReceiptPageNavigatorOverlay';

import type {View} from 'react-native';

import React from 'react';

jest.mock('react-native-image-size', () => ({getSize: jest.fn(() => Promise.resolve({width: 50, height: 1000}))}));

jest.mock('@components/ReportActionItem/ReceiptPageNavigator', () => {
    const {View: MockView} = jest.requireActual<{View: typeof View}>('react-native');
    return () => <MockView testID="receipt-page-navigator" />;
});

// The nearest view above the navigator that has a style: the box that places it on the photo
function getPillBox() {
    let node = screen.getByTestId('receipt-page-navigator').parent;
    while (node && !node.props.style) {
        node = node.parent;
    }
    return node;
}

describe('ReceiptPageNavigatorOverlay', () => {
    it('lets the pill reach past a narrow photo instead of squeezing it to the photo width', async () => {
        // Given a photo cropped to a thin strip, shown in a 400x800 viewer area
        render(
            <ReceiptPageNavigatorOverlay
                imageUri="file:///narrow.jpg"
                page={1}
                pageCount={2}
                isLoading={false}
                onChangePage={jest.fn()}
            />,
        );
        const area = screen.UNSAFE_root.findAll((node) => typeof node.props.onLayout === 'function').at(0);
        if (!area) {
            throw new Error('overlay area not found');
        }

        // When the area is measured
        fireEvent(area, 'layout', {nativeEvent: {layout: {width: 400, height: 800}}});

        // Then the box that holds the pill starts at the photo's left edge but runs to the viewer's right edge,
        // so the pill keeps its full width (the photo is 40 wide, so a right inset would leave the pill 40 wide)
        await waitFor(() => {
            expect(getPillBox()).toHaveStyle({left: 180, right: 0});
        });
    });
});
