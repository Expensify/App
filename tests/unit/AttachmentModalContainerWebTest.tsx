/** Checks that the web attachment modal starts to hide as soon as its screen starts to close, so Back does not leave it on the screen until the screen's animation ends. */
import {act, render, screen} from '@testing-library/react-native';

import type AttachmentModalContainerModule from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';

import type SCREENS from '@src/SCREENS';

import React from 'react';
import {View as MockView} from 'react-native';

type TransitionStartListener = (event: {data: {closing: boolean}}) => void;

// Jest resolves the native file by default, so the web version is loaded by its path
const WebAttachmentModalContainer = jest.requireActual<{
    default: typeof AttachmentModalContainerModule;
}>('@pages/media/AttachmentModalScreen/AttachmentModalContainer/index.tsx').default;

// Only the visibility the container asks for matters here, not the modal's own animation
jest.mock('@components/Modal', () => ({isVisible}: {isVisible: boolean}) => <MockView testID={isVisible ? 'visible-modal' : 'hidden-modal'} />);
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalBaseContent', () => () => null);
jest.mock(
    '@pages/media/AttachmentModalScreen/AttachmentModalBaseContent/AttachmentStateContextProvider',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {dismissModal: jest.fn()},
}));

let transitionStartListeners: TransitionStartListener[] = [];
const removeTransitionStartListener = jest.fn();

// eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the container only calls addListener, so a partial navigation is enough
const navigation = {
    addListener: (type: string, listener: TransitionStartListener) => {
        if (type === 'transitionStart') {
            transitionStartListeners.push(listener);
        }
        return removeTransitionStartListener;
    },
} as unknown as AttachmentModalContainerProps<typeof SCREENS.REPORT_ATTACHMENTS>['navigation'];

function startTransition(closing: boolean) {
    act(() => {
        for (const listener of transitionStartListeners) {
            listener({data: {closing}});
        }
    });
}

function renderContainer() {
    return render(
        <WebAttachmentModalContainer<typeof SCREENS.REPORT_ATTACHMENTS>
            navigation={navigation}
            contentProps={{}}
        />,
    );
}

describe('AttachmentModalContainer on web', () => {
    beforeEach(() => {
        transitionStartListeners = [];
        removeTransitionStartListener.mockClear();
    });

    it('hides the modal when its screen starts to close', () => {
        // Given an attachment modal that is open
        renderContainer();
        expect(screen.getByTestId('visible-modal')).toBeOnTheScreen();

        // When its screen starts the closing animation, for example after the browser's Back
        startTransition(true);

        // Then the modal starts to hide at once instead of waiting until the screen is removed at the end of the animation
        expect(screen.getByTestId('hidden-modal')).toBeOnTheScreen();
    });

    it('keeps the modal visible when its screen starts to open', () => {
        // Given an attachment modal that is open
        renderContainer();

        // When its screen starts the opening animation
        startTransition(false);

        // Then the modal stays visible, so opening an attachment is unchanged
        expect(screen.getByTestId('visible-modal')).toBeOnTheScreen();
    });

    it('stops listening when it unmounts', () => {
        // Given an attachment modal that listens to its screen's transitions
        const {unmount} = renderContainer();

        // When it unmounts
        unmount();

        // Then the listener is removed, so a closed modal does not react to later transitions
        expect(removeTransitionStartListener).toHaveBeenCalled();
    });
});
