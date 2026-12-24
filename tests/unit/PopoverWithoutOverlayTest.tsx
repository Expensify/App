import {render} from '@testing-library/react-native';

import Popover from '@components/Popover';
import type * as PopoverWeb from '@components/Popover/index.web.tsx';
import type {AnchorType} from '@components/PopoverProvider/types';

import type * as ReactDOM from 'react-dom';

import React from 'react';
import {View} from 'react-native';

// Only the web popover switches between the overlay and overlay-free variants, and jest resolves the native one by default
jest.mock('@components/Popover', () => jest.requireActual<typeof PopoverWeb>('@components/Popover/index.web.tsx'));

// The overlay-free popover is portalled to the document body, which is outside the rendered tree
jest.mock('react-dom', () => ({...jest.requireActual<typeof ReactDOM>('react-dom'), createPortal: (children: React.ReactNode) => children}));

// A wide layout, where the popover can use the overlay-free variant
jest.mock('@hooks/useResponsiveLayout', () => jest.fn(() => ({isSmallScreenWidth: false, shouldUseNarrowLayout: false})));

// No side panel animation, which would close the popover
jest.mock('@hooks/useSidePanelState', () => jest.fn(() => ({isSidePanelTransitionEnded: true})));

// A stub is enough for the overlay variant: these tests only need it as the variant the popover switches away from
jest.mock('@components/Modal', () => () => null);

const anchorRef = React.createRef<AnchorType>();

type PopoverUnderTestProps = {
    isVisible: boolean;
    withoutOverlay: boolean;
    onModalShow: () => void;
    onModalHide: () => void;
};

function PopoverUnderTest({isVisible, withoutOverlay, onModalShow, onModalHide}: PopoverUnderTestProps) {
    return (
        <Popover
            isVisible={isVisible}
            onClose={() => {}}
            fullscreen
            withoutOverlay={withoutOverlay}
            anchorPosition={{left: 0, top: 0}}
            anchorRef={anchorRef}
            onModalShow={onModalShow}
            onModalHide={onModalHide}
        >
            <View />
        </Popover>
    );
}

describe('PopoverWithoutOverlay close callbacks', () => {
    it('does not report a close when a shared popover switches from the overlay variant while hidden', () => {
        // Given a hidden shared popover in its overlay variant, like the chat context menu after a chat list row's menu closed
        const onModalShow = jest.fn();
        const onModalHide = jest.fn();
        const {rerender} = render(
            <PopoverUnderTest
                isVisible={false}
                withoutOverlay={false}
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // When its next opening asks for no overlay before it is shown, which mounts the overlay-free variant hidden
        rerender(
            <PopoverUnderTest
                isVisible={false}
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // Then no close is reported, because the close callback would clear what the caller set up for that opening
        expect(onModalHide).not.toHaveBeenCalled();
    });

    it('reports a close once the popover is hidden after being shown', () => {
        // Given an overlay-free popover that is open, like a message's context menu
        const onModalShow = jest.fn();
        const onModalHide = jest.fn();
        const {rerender} = render(
            <PopoverUnderTest
                isVisible
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // When it is hidden after being shown, which is a real close the hidden-mount check must let through
        rerender(
            <PopoverUnderTest
                isVisible={false}
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // Then one show and one close are reported, because callers rely on the close to reset what they set up for that opening
        expect(onModalShow).toHaveBeenCalledTimes(1);
        expect(onModalHide).toHaveBeenCalledTimes(1);
    });

    it('reports the close of a popover that mounted hidden and was then shown in place', () => {
        // Given an overlay-free popover that mounts hidden, like the emoji picker after it switches overlay mode
        const onModalShow = jest.fn();
        const onModalHide = jest.fn();
        const {rerender} = render(
            <PopoverUnderTest
                isVisible={false}
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // When it opens in place and is then dismissed, like the emoji picker's normal open and close after the switch
        rerender(
            <PopoverUnderTest
                isVisible
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );
        rerender(
            <PopoverUnderTest
                isVisible={false}
                withoutOverlay
                onModalShow={onModalShow}
                onModalHide={onModalHide}
            />,
        );

        // Then it reports one show and one close, so skipping the hidden mount never swallows a real close
        expect(onModalShow).toHaveBeenCalledTimes(1);
        expect(onModalHide).toHaveBeenCalledTimes(1);
    });
});
