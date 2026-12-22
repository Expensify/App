import {act, render} from '@testing-library/react-native';

import EmojiPicker from '@components/EmojiPicker/EmojiPicker';
import PopoverWithMeasuredContent from '@components/PopoverWithMeasuredContent';
import type PopoverWithMeasuredContentProps from '@components/PopoverWithMeasuredContent/types';

import type * as ViewportOffsetTopModule from '@hooks/useViewportOffsetTop';

import type * as Browser from '@libs/Browser';
import type * as VisualViewportModule from '@libs/VisualViewport';

import React from 'react';

const mockWindowHeight = 384;

// A phone in mobile Safari, where the picker opens as a bottom sheet sized to the visual viewport
jest.mock('@libs/Browser', () => ({...jest.requireActual<typeof Browser>('@libs/Browser'), isMobile: () => true}));
jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 390, windowHeight: mockWindowHeight})));

// Jest resolves the native files, which have no visual viewport, so the web ones are loaded directly
jest.mock('@hooks/useViewportOffsetTop', () => jest.requireActual<typeof ViewportOffsetTopModule>('@hooks/useViewportOffsetTop/index.web.ts'));
jest.mock('@libs/VisualViewport', () => jest.requireActual<typeof VisualViewportModule>('@libs/VisualViewport/index.web.ts'));

// Only the sheet's outer style is under test
jest.mock('@components/PopoverWithMeasuredContent', () => jest.fn(() => null));
jest.mock('@components/ActionSheetAwareScrollView');
jest.mock('@hooks/useKeyboardState', () => jest.fn(() => ({isKeyboardActive: false})));
jest.mock('@hooks/useBottomSafeSafeAreaPaddingStyle', () => jest.fn(() => ({})));

class FakeVisualViewport extends EventTarget {
    offsetTop = 0;
}

const visualViewport = new FakeVisualViewport();
Object.defineProperty(window, 'visualViewport', {configurable: true, value: visualViewport});

function moveViewport(type: 'resize' | 'scroll', offsetTop: number) {
    act(() => {
        visualViewport.offsetTop = offsetTop;
        visualViewport.dispatchEvent(new Event(type));
    });
}

function getOuterStyle() {
    const props: PopoverWithMeasuredContentProps | undefined = jest.mocked(PopoverWithMeasuredContent).mock.calls.at(-1)?.[0];
    return props?.outerStyle;
}

describe('EmojiPicker viewport offset', () => {
    beforeEach(() => {
        visualViewport.offsetTop = 0;
    });

    it('moves the sheet down with the visual viewport when Safari pans the page after the resize', () => {
        // Given the emoji picker on a phone in mobile Safari
        render(<EmojiPicker />);

        // When the keyboard opens and Safari fires a resize before it pans the page, then only a scroll once it has
        moveViewport('resize', 0);
        moveViewport('scroll', 86);

        // Then the sheet is pushed down by the pan, so its search box doesn't stay at the top edge of the screen
        expect(getOuterStyle()).toEqual({marginTop: 86, maxHeight: mockWindowHeight});
    });

    it('moves the sheet back to the top when the keyboard closes', () => {
        // Given the emoji picker pushed down under an open keyboard
        render(<EmojiPicker />);
        moveViewport('scroll', 86);

        // When the keyboard closes and the page pans back
        moveViewport('resize', 0);

        // Then the sheet loses the margin, so it doesn't float in the middle of the screen
        expect(getOuterStyle()).toEqual({marginTop: 0, maxHeight: mockWindowHeight});
    });
});
