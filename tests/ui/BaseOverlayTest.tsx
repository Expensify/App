import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ComposeProviders from '@components/ComposeProviders';
import FormProvider from '@components/Form/FormProvider';
import InputWrapper from '@components/Form/InputWrapper';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import TextInput from '@components/TextInput';

import type * as GetElementIDModule from '@libs/getElementID';
import BaseOverlay from '@libs/Navigation/AppNavigator/Navigators/Overlay/BaseOverlay';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import INPUT_IDS from '@src/types/form/NewRoomForm';

import type * as NativeNavigation from '@react-navigation/native';

import {CardAnimationContext} from '@react-navigation/stack';
import React from 'react';
// eslint-disable-next-line no-restricted-imports -- the navigation card progress uses react-native's Animated
import {Animated} from 'react-native';
import Onyx from 'react-native-onyx';

import createMock from '../utils/createMock';
import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

jest.mock('@react-navigation/native', () => ({
    ...jest.requireActual<typeof NativeNavigation>('@react-navigation/native'),
    useIsFocused: jest.fn(() => true),
    useFocusEffect: jest.fn(),
    useNavigation: jest.fn(() => ({isFocused: () => true, addListener: jest.fn(() => jest.fn())})),
    useRoute: jest.fn(() => ({key: '', name: '', params: {}})),
}));

// Only the web form reads which element receives the focus, and Jest resolves the bare path to the native no-op
jest.mock('@libs/getElementID', () => jest.requireActual<typeof GetElementIDModule>('@libs/getElementID/index.web'));

const REQUIRED_ERROR = 'Enter a room name';

const cardAnimation = createMock<React.ContextType<typeof CardAnimationContext>>({current: {progress: new Animated.Value(1)}});

function renderFormInPane(onOverlayPress = jest.fn()) {
    render(
        <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
            <CardAnimationContext.Provider value={cardAnimation}>
                <BaseOverlay onPress={onOverlayPress} />
            </CardAnimationContext.Provider>
            <FormProvider
                formID={ONYXKEYS.FORMS.NEW_ROOM_FORM}
                submitButtonText="Save"
                onSubmit={jest.fn()}
                validate={(values) => (values[INPUT_IDS.ROOM_NAME] ? {} : {[INPUT_IDS.ROOM_NAME]: REQUIRED_ERROR})}
            >
                <InputWrapper
                    InputComponent={TextInput}
                    inputID={INPUT_IDS.ROOM_NAME}
                    label="Room name"
                    accessibilityLabel="Room name"
                    role={CONST.ROLE.PRESENTATION}
                />
            </FormProvider>
        </ComposeProviders>,
    );
}

/** The overlay is hidden from assistive technology, so its button is not found by default. */
function getOverlayButton() {
    return screen.getByLabelText('Close', {includeHiddenElements: true});
}

/** The form validates a field that lost focus after a delay, so this also runs the timer. */
function leaveRoomNameFor(relatedTarget: HTMLElement | null) {
    jest.useFakeTimers();
    fireEvent(screen.getByLabelText('Room name'), 'blur', {nativeEvent: {relatedTarget}});
    act(() => {
        jest.runOnlyPendingTimers();
    });
}

describe('BaseOverlay', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    afterEach(async () => {
        jest.useRealTimers();
        await act(async () => {
            await Onyx.clear();
        });
    });

    it('closes the pane when the area beside it is pressed', async () => {
        // Given an open pane, because the dimmed area beside it only exists while a pane is open
        const onOverlayPress = jest.fn();
        renderFormInPane(onOverlayPress);
        await waitForBatchedUpdatesWithAct();

        // When the user presses the area beside it, which must be a single button so that every part of it works the same
        fireEvent.press(getOverlayButton());

        // Then the pane closes once, because a second call could also close the screen below it
        expect(onOverlayPress).toHaveBeenCalledTimes(1);
    });

    it('does not mark an empty required field when the pane is closed by a press beside it', async () => {
        // Given an open pane with an empty required field, because only an invalid field can show an error
        renderFormInPane();
        await waitForBatchedUpdatesWithAct();

        // When the field loses focus to the area beside the pane, because a press there moves the focus before it closes the pane
        const overlayElement = document.createElement('button');
        overlayElement.id = String(getOverlayButton().props.id);
        leaveRoomNameFor(overlayElement);

        // Then no error appears, because it would flash while the pane closes
        expect(screen.queryByText(REQUIRED_ERROR)).not.toBeOnTheScreen();

        // When the field loses focus without a press beside the pane, because the user is then still filling in the form
        leaveRoomNameFor(null);

        // Then the error appears, which also proves that the form validates and the check above can fail
        expect(screen.getByText(REQUIRED_ERROR)).toBeOnTheScreen();
    });
});
