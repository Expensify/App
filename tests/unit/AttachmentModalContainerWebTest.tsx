/** Checks that the web attachment screen draws its content in the screen itself, and that every way to close it closes only that screen. */
import {fireEvent, render, screen} from '@testing-library/react-native';

import Navigation from '@libs/Navigation/Navigation';

import type AttachmentModalContainerModule from '@pages/media/AttachmentModalScreen/AttachmentModalContainer';
import type AttachmentModalContainerProps from '@pages/media/AttachmentModalScreen/AttachmentModalContainer/types';

import type SCREENS from '@src/SCREENS';

import type * as ReactNavigationNative from '@react-navigation/native';

import React from 'react';
// The mocks below only need a plain pressable element, without the app's feedback and hover styles.
// eslint-disable-next-line no-restricted-imports
import {Pressable as MockPressable, View as MockView} from 'react-native';

import createMock from '../utils/createMock';

const ROUTE_KEY = 'ReportAttachments-1';

// Jest resolves the native file by default, so the web version is loaded by its path
const WebAttachmentModalContainer = jest.requireActual<{
    default: typeof AttachmentModalContainerModule;
}>('@pages/media/AttachmentModalScreen/AttachmentModalContainer/index.tsx').default;

jest.mock('@hooks/useLocalize', () => () => ({translate: (key: string) => key}));
jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof ReactNavigationNative>('@react-navigation/native'),
    useRoute: () => ({key: 'ReportAttachments-1'}),
}));
jest.mock('@components/DismissibleBackdrop', () => ({onDismiss, children}: {onDismiss: () => void; children: React.ReactNode}) => (
    <MockView>
        <MockPressable
            testID="backdrop"
            onPress={onDismiss}
        />
        {children}
    </MockView>
));
jest.mock(
    '@components/ScreenWrapper',
    () =>
        ({children}: {children: React.ReactNode}) =>
            children,
);
jest.mock('@pages/media/AttachmentModalScreen/AttachmentModalBaseContent', () => ({onClose}: {onClose: () => void}) => (
    <MockPressable
        testID="close-button"
        onPress={onClose}
    />
));
jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {dismissModal: jest.fn(), removeScreenByKey: jest.fn()},
}));

const mockIsFocused = jest.fn(() => true);
const navigation = createMock<AttachmentModalContainerProps<typeof SCREENS.REPORT_ATTACHMENTS>['navigation']>({isFocused: mockIsFocused});

function renderContainer(onClose?: () => void) {
    return render(
        <WebAttachmentModalContainer<typeof SCREENS.REPORT_ATTACHMENTS>
            navigation={navigation}
            contentProps={{headerTitle: 'Receipt'}}
            onClose={onClose}
        />,
    );
}

describe('AttachmentModalContainer on web', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockIsFocused.mockReturnValue(true);
    });

    it('is announced as a dialog with the title of the attachment', () => {
        // Given a screen that no longer gets its dialog semantics from the Modal component
        renderContainer();

        // When a screen reader reaches the card
        const card = screen.getByLabelText('Receipt');

        // Then it is still a dialog, so the page behind it stays out of reach
        expect(card.props.role).toBe('dialog');
        expect(card.props['aria-modal']).toBe(true);
    });

    it('dismisses its screen and reports the close when the close button is pressed', () => {
        // Given an open attachment that is the top screen
        const onClose = jest.fn();
        renderContainer(onClose);

        // When it is closed from its header
        fireEvent.press(screen.getByTestId('close-button'));

        // Then only the screen has to close, because the content is part of it
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(Navigation.removeScreenByKey).not.toHaveBeenCalled();
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('keeps the screen below open when Escape is pressed again during the closing animation', () => {
        // Given an attachment above another modal screen, for example an expense
        renderContainer();

        // When it is dismissed twice, the second time while it is no longer the focused screen
        // (the backdrop is outside the dialog, so it is hidden from screen readers)
        const backdrop = screen.getByTestId('backdrop', {includeHiddenElements: true});
        fireEvent.press(backdrop);
        mockIsFocused.mockReturnValue(false);
        fireEvent.press(backdrop);

        // Then the second dismissal does nothing, because it would close the expense
        expect(Navigation.dismissModal).toHaveBeenCalledTimes(1);
        expect(Navigation.removeScreenByKey).not.toHaveBeenCalled();
    });

    it('removes the preview by its key when sending already opened another screen above it', () => {
        // Given a file preview whose Send opened the Concierge chat before the preview closes
        renderContainer();
        mockIsFocused.mockReturnValue(false);

        // When the preview closes
        fireEvent.press(screen.getByTestId('close-button'));

        // Then the preview is taken out from below the chat, so Back from the chat does not show the sent file again
        expect(Navigation.removeScreenByKey).toHaveBeenCalledWith(ROUTE_KEY);
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('reports the close when the browser removes the screen', () => {
        // Given an open attachment
        const onClose = jest.fn();
        const {unmount} = renderContainer(onClose);

        // When Back removes the screen without going through the close button
        unmount();

        // Then the opener is still told about it, because it may be waiting to give the focus back
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});
