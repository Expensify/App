import {act, fireEvent, render, screen} from '@testing-library/react-native';

import ActivityIndicator from '@components/ActivityIndicator';
import ComposeProviders from '@components/ComposeProviders';
import {LocaleContextProvider} from '@components/LocaleContextProvider';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {ConfirmButtonOptions, ListItem} from '@components/SelectionList/types';

import type {StartWithLoading} from '@hooks/usePressLoading';

import KeyboardShortcut from '@libs/KeyboardShortcut';
import Log from '@libs/Log';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';

import CONST from '@src/CONST';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import {createNavigationContainerRef, NavigationContainer} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

type TestStackParamList = {
    List: undefined;
    Next: undefined;
};

const Stack = createPlatformStackNavigator<TestStackParamList>();
const navigationRef = createNavigationContainerRef<TestStackParamList>();

const ROWS: ListItem[] = [{keyForList: 'row', text: 'Row'}];
const onConfirm = jest.fn<void | Promise<void>, [PressEvent | undefined, StartWithLoading | undefined]>();
const onSelectRow = jest.fn();

const renderFlatList = (confirmButtonOptions: ConfirmButtonOptions<ListItem>) => (
    <SelectionList
        data={ROWS}
        ListItem={SingleSelectListItem}
        onSelectRow={onSelectRow}
        confirmButtonOptions={confirmButtonOptions}
    />
);

const renderSectionedList = (confirmButtonOptions: ConfirmButtonOptions<ListItem>) => (
    <SelectionListWithSections
        sections={[{data: ROWS, sectionIndex: 0}]}
        ListItem={SingleSelectListItem}
        onSelectRow={onSelectRow}
        confirmButtonOptions={confirmButtonOptions}
    />
);

/** The list the screen shows, set by each test before it renders */
let renderCurrentList: () => React.ReactElement | null = () => null;

function ListScreen() {
    return renderCurrentList();
}

const isSpinning = () => screen.UNSAFE_queryByType(ActivityIndicator) !== null;

/** The spinner clears in the frame after the work, so wait for the work and then for that frame */
const waitForWorkAndNextFrame = async () => {
    await waitForBatchedUpdatesWithAct();
    await act(async () => {
        await new Promise<void>((resolve) => {
            requestAnimationFrame(() => resolve());
        });
    });
};

describe.each([
    ['SelectionList', renderFlatList],
    ['SelectionListWithSections', renderSectionedList],
])('%s confirm button', (_name, renderList) => {
    /** The Ctrl+Enter handlers that are subscribed right now, so a handler the list has dropped can't pass a test */
    let ctrlEnterHandlers: Array<Parameters<typeof KeyboardShortcut.subscribe>[1]> = [];

    const renderScreen = async (options: Partial<ConfirmButtonOptions<ListItem>> = {}) => {
        renderCurrentList = () => renderList({showButton: true, text: 'Save', onConfirm, ...options});
        render(
            <ComposeProviders components={[OnyxListItemProvider, LocaleContextProvider]}>
                <NavigationContainer ref={navigationRef}>
                    <Stack.Navigator>
                        <Stack.Screen
                            name="List"
                            component={ListScreen}
                        />
                        <Stack.Screen
                            name="Next"
                            component={View}
                        />
                    </Stack.Navigator>
                </NavigationContainer>
            </ComposeProviders>,
        );
        await waitForBatchedUpdatesWithAct();
    };

    const pressCtrlEnter = () => act(() => ctrlEnterHandlers.at(-1)?.());
    const pressButton = () => fireEvent.press(screen.getByText('Save'));

    beforeEach(() => {
        onConfirm.mockReset();
        onSelectRow.mockReset();
        ctrlEnterHandlers = [];
        const subscribe = KeyboardShortcut.subscribe;
        jest.spyOn(KeyboardShortcut, 'subscribe').mockImplementation((...args) => {
            const [key, handler, , modifiers] = args;
            const unsubscribe = subscribe(...args);
            if (key !== CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER.shortcutKey || modifiers !== CONST.KEYBOARD_SHORTCUTS.CTRL_ENTER.modifiers) {
                return unsubscribe;
            }
            ctrlEnterHandlers.push(handler);
            return () => {
                ctrlEnterHandlers = ctrlEnterHandlers.filter((current) => current !== handler);
                unsubscribe();
            };
        });
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    describe.each([
        ['the button', pressButton],
        ['Ctrl+Enter', pressCtrlEnter],
    ])('confirmed with %s', (_way, confirm) => {
        it('runs the handler right away without a spinner by default, because most lists are fast', async () => {
            // Given a list that didn't ask for the spinner
            await renderScreen();

            // When the user confirms
            confirm();

            // Then nothing is delayed for a spinner nobody needs
            expect(onConfirm).toHaveBeenCalledTimes(1);
            expect(isSpinning()).toBe(false);
        });

        it('shows the spinner before the handler runs and clears it when the user stays on the page', async () => {
            // Given a list with a slow confirm that asked for the spinner
            await renderScreen({shouldShowLoadingImmediatelyOnPress: true});

            // When the user confirms
            confirm();

            // Then the spinner is up before the slow work starts, because nothing can be drawn once it runs
            expect(isSpinning()).toBe(true);
            expect(onConfirm).not.toHaveBeenCalled();

            // And it clears after the work, so the button can be used again
            await waitForWorkAndNextFrame();
            expect(onConfirm).toHaveBeenCalledTimes(1);
            expect(isSpinning()).toBe(false);
        });

        it('clears the spinner when the handler fails, so the user can try again', async () => {
            // Given a confirm that fails the first time
            const alertSpy = jest.spyOn(Log, 'alert').mockImplementation(() => {});
            onConfirm.mockRejectedValueOnce(new Error('failed'));
            await renderScreen({shouldShowLoadingImmediatelyOnPress: true});

            // When the user confirms and it fails
            confirm();
            await waitForWorkAndNextFrame();

            // Then the failure is logged and the button is ready for a second try
            expect(alertSpy).toHaveBeenCalledTimes(1);
            expect(isSpinning()).toBe(false);
            confirm();
            await waitForWorkAndNextFrame();
            expect(onConfirm).toHaveBeenCalledTimes(2);
        });

        it('keeps the spinner while the next page opens and clears it when the user comes back', async () => {
            // Given a confirm that opens the next page
            onConfirm.mockImplementation(() => navigationRef.navigate('Next'));
            await renderScreen({shouldShowLoadingImmediatelyOnPress: true});

            // When the user confirms
            confirm();
            await waitForWorkAndNextFrame();

            // Then the button doesn't go back to its label while the page is leaving
            expect(isSpinning()).toBe(true);

            // When the user comes back
            act(() => navigationRef.goBack());
            await waitForBatchedUpdatesWithAct();

            // Then the spinner is gone and the button works again
            expect(isSpinning()).toBe(false);
            confirm();
            await waitForWorkAndNextFrame();
            expect(onConfirm).toHaveBeenCalledTimes(2);
        });

        it('lets the handler check the input before it starts the spinner', async () => {
            // Given a confirm that refuses the first press and accepts the second
            const save = jest.fn();
            onConfirm.mockImplementationOnce(() => {});
            onConfirm.mockImplementationOnce((event, startWithLoading) => startWithLoading?.(save));
            await renderScreen();

            // When the first press is refused
            confirm();

            // Then no spinner blinks, because there is nothing to wait for
            expect(isSpinning()).toBe(false);

            // When the second press is accepted
            confirm();

            // Then the spinner is up before the work starts
            expect(isSpinning()).toBe(true);
            expect(save).not.toHaveBeenCalled();
            await waitForWorkAndNextFrame();
            expect(save).toHaveBeenCalledTimes(1);
            expect(isSpinning()).toBe(false);
        });

        it('does nothing while the page itself reports that it is loading', async () => {
            // Given a page that is still sending the previous confirm
            await renderScreen({isLoading: true});

            // When the user confirms again
            confirm();
            await waitForWorkAndNextFrame();

            // Then the request isn't sent twice
            expect(onConfirm).not.toHaveBeenCalled();
        });
    });

    it.each([
        ['the button and then Ctrl+Enter', pressButton, pressCtrlEnter],
        ['Ctrl+Enter and then the button', pressCtrlEnter, pressButton],
        ['Ctrl+Enter twice', pressCtrlEnter, pressCtrlEnter],
    ])('saves once when the user presses %s', async (_order, first, second) => {
        // Given a list with a slow confirm
        await renderScreen({shouldShowLoadingImmediatelyOnPress: true});

        // When the second press arrives before the first one has done its work
        first();
        second();
        await waitForWorkAndNextFrame();

        // Then it is ignored, because running the same save twice can fail or send it twice
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });

    it('saves once when two Ctrl+Enter presses arrive before the first one is drawn', async () => {
        // Given a list with a slow confirm on a busy device
        await renderScreen({shouldShowLoadingImmediatelyOnPress: true});
        const pressCtrlEnterInSameBatch = ctrlEnterHandlers.at(-1);

        // When both presses are handled in one go, so the spinner of the first one can't block the second one yet
        act(() => {
            pressCtrlEnterInSameBatch?.();
            pressCtrlEnterInSameBatch?.();
        });
        await waitForWorkAndNextFrame();

        // Then the save still runs once
        expect(onConfirm).toHaveBeenCalledTimes(1);
    });
});
