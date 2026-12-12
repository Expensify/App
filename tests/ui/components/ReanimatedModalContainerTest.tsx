import {render} from '@testing-library/react-native';

import Container from '@components/Modal/ReanimatedModal/Container';

import CONST from '@src/CONST';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

function getAnimatedWrapperPointerEvents(type: ValueOf<typeof CONST.MODAL.MODAL_TYPE>) {
    const {UNSAFE_root: root} = render(
        <Container
            type={type}
            animationIn="slideInUp"
            animationOut="slideOutDown"
            onOpenCallBack={jest.fn()}
            onCloseCallBack={jest.fn()}
        >
            <View testID="modalContent" />
        </Container>,
    );

    // The animated wrapper is the element that carries the entering animation
    return root.findAll((node) => node.props.entering !== undefined).at(0)?.props.pointerEvents as unknown;
}

describe('ReanimatedModal Container', () => {
    it('lets a tap beside a bottom docked modal reach the backdrop', () => {
        // Given a bottom docked modal, which a wide window shows as a card narrower than the modal's wrapper
        // When the modal is rendered
        const pointerEvents = getAnimatedWrapperPointerEvents(CONST.MODAL.MODAL_TYPE.BOTTOM_DOCKED);

        // Then the wrapper passes a tap beside the card through to the backdrop, so it closes the modal like a tap above it
        expect(pointerEvents).toBe('box-none');
    });

    it.each([CONST.MODAL.MODAL_TYPE.CONFIRM, CONST.MODAL.MODAL_TYPE.CENTERED_SMALL, CONST.MODAL.MODAL_TYPE.CENTERED])('keeps catching taps beside a %s modal', (type) => {
        // Given a modal that isn't bottom docked, whose wrapper spans the window
        // When the modal is rendered
        const pointerEvents = getAnimatedWrapperPointerEvents(type);

        // Then the wrapper still catches a tap beside the modal, so such a tap doesn't close it
        expect(pointerEvents).toBe('auto');
    });
});
