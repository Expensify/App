import {render} from '@testing-library/react-native';

import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import DatePickerModal from '@components/DatePicker/DatePickerModal';
import type PopoverWithMeasuredContentProps from '@components/PopoverWithMeasuredContent/types';

import CONST from '@src/CONST';

import React from 'react';

let mockIsSmallScreenWidth = false;
jest.mock('@hooks/useResponsiveLayout', () =>
    jest.fn(() => ({
        isSmallScreenWidth: mockIsSmallScreenWidth,
        shouldUseNarrowLayout: mockIsSmallScreenWidth,
        isInLandscapeMode: false,
    })),
);
jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));

// The container under test hands this option to the modal, which is what adds the history entry that Back removes.
let mockShouldHandleNavigationBack: boolean | undefined;
jest.mock('@components/PopoverWithMeasuredContent', () => (props: PopoverWithMeasuredContentProps) => {
    mockShouldHandleNavigationBack = props.shouldHandleNavigationBack;
    return null;
});

const anchorPosition = {horizontal: 0, vertical: 0};

const sheets = [
    {
        name: 'selection list',
        element: (
            <AnchoredSelectionListPopover
                isVisible
                onClose={() => {}}
                anchorPosition={anchorPosition}
                optionCount={3}
                isSearchable={false}
                title="Category"
                backButtonSentryLabel={CONST.SENTRY_LABEL.CATEGORY_PICKER_MODAL.BACK_BUTTON}
            >
                {null}
            </AnchoredSelectionListPopover>
        ),
    },
    {
        name: 'date',
        element: (
            <DatePickerModal
                inputID="date"
                isVisible
                onClose={() => {}}
                anchorPosition={anchorPosition}
            />
        ),
    },
];

describe('picker sheets and the Back button', () => {
    beforeEach(() => {
        mockShouldHandleNavigationBack = undefined;
    });

    it.each(sheets)('lets Back close the $name sheet on a small screen', ({element}) => {
        // Given a small screen, where the picker opens as a bottom sheet over the screen behind it
        mockIsSmallScreenWidth = true;

        // When the sheet is open
        render(element);

        // Then Back is bound to the sheet, so it does not leave the screen behind it
        expect(mockShouldHandleNavigationBack).toBe(true);
    });

    it.each(sheets)('keeps browser navigation as it is for the $name pop-over on a wide screen', ({element}) => {
        // Given a wide screen, where the picker opens as a pop-over next to its field
        mockIsSmallScreenWidth = false;

        // When the pop-over is open
        render(element);

        // Then it adds no history entry of its own
        expect(mockShouldHandleNavigationBack).toBeFalsy();
    });
});
