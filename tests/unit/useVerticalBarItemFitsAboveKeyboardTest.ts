import {renderHook} from '@testing-library/react-native';

import useVerticalBarItemFitsAboveKeyboard from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/VerticalBarActionItems/useVerticalBarItemFitsAboveKeyboard';

import type {WindowFrame} from '@expensify/nitro-utils';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

// The create item on the cover panel of the iPhone Duo in portrait (466x678) with a live activity running, where UIKit
// puts it as measured on the simulator.
const CREATE_ITEM_FRAME: WindowFrame = {x: 394, y: 329.33, width: 48, height: 38};
const ITEM_NATIVE_ID = 'createItem';
// Keyboards on that panel: with a row of suggestions, as for a composer, and without one, as for a search field.
const KEYBOARD_WITH_SUGGESTIONS_HEIGHT = 304;
const KEYBOARD_WITHOUT_SUGGESTIONS_HEIGHT = 266;

let mockKeyboardState = {isKeyboardShown: false, isKeyboardActive: false, keyboardActiveHeight: 0};
let mockWindow = {windowWidth: 466, windowHeight: 678};
const mockGetFrameInWindow = jest.fn<Promise<WindowFrame | undefined>, [string]>();

jest.mock('@hooks/useKeyboardState', () => () => mockKeyboardState);
jest.mock('@hooks/useWindowDimensions', () => () => mockWindow);
jest.mock('@expensify/nitro-utils', () => ({
    WindowBarsNitroModule: {getFrameInWindow: (nativeID: string) => mockGetFrameInWindow(nativeID)},
}));

/** Renders the hook, then lets a keyboard of this height start to open and waits for the item to be looked up. */
async function openKeyboard(keyboardHeight: number, isBarShown = true) {
    const hook = renderHook((props: {isBarShown: boolean}) => useVerticalBarItemFitsAboveKeyboard(ITEM_NATIVE_ID, props.isBarShown), {initialProps: {isBarShown}});
    mockKeyboardState = {isKeyboardShown: false, isKeyboardActive: true, keyboardActiveHeight: keyboardHeight};
    hook.rerender({isBarShown});
    await waitForBatchedUpdatesWithAct();
    return hook;
}

describe('useVerticalBarItemFitsAboveKeyboard', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockKeyboardState = {isKeyboardShown: false, isKeyboardActive: false, keyboardActiveHeight: 0};
        mockWindow = {windowWidth: 466, windowHeight: 678};
        mockGetFrameInWindow.mockResolvedValue(CREATE_ITEM_FRAME);
    });

    it('keeps the item for a keyboard that ends well below it', async () => {
        // Given the create item where UIKit puts it below the status items of a live activity

        // When a keyboard without a row of suggestions opens, whose top is at 412
        const {result} = await openKeyboard(KEYBOARD_WITHOUT_SUGGESTIONS_HEIGHT);

        // Then the item, which ends at 367 and needs some room below that, still fits, so the buttons stay in the bar,
        // and the item was looked up by the ID it was given
        expect(result.current).toBe(true);
        expect(mockGetFrameInWindow).toHaveBeenCalledWith(ITEM_NATIVE_ID);
    });

    it('gives the item up for a keyboard that reaches it, until that keyboard starts to close', async () => {
        // Given the create item where UIKit puts it below the status items of a live activity

        // When a keyboard with a row of suggestions opens, whose top is at 374, then gets shorter for a moment, as it
        // does when a menu opens over it, and then starts to close
        const {result, rerender} = await openKeyboard(KEYBOARD_WITH_SUGGESTIONS_HEIGHT);
        const fitsBesideOpenKeyboard = result.current;
        // Something else has taken the item's place by then, so the window no longer holds the item's view.
        mockGetFrameInWindow.mockResolvedValue(undefined);
        mockKeyboardState = {isKeyboardShown: true, isKeyboardActive: true, keyboardActiveHeight: KEYBOARD_WITHOUT_SUGGESTIONS_HEIGHT};
        rerender({isBarShown: true});
        await waitForBatchedUpdatesWithAct();
        const fitsBesideShorterKeyboard = result.current;
        mockKeyboardState = {isKeyboardShown: true, isKeyboardActive: false, keyboardActiveHeight: 0};
        rerender({isBarShown: true});

        // Then the item didn't fit while the keyboard was open, as UIKit would fold it into a "more" button that does
        // nothing, and a menu opened in its place would close if the item came back meanwhile. It is back as soon as the
        // keyboard starts to close, without waiting for the keyboard to slide away
        expect(fitsBesideOpenKeyboard).toBe(false);
        expect(fitsBesideShorterKeyboard).toBe(false);
        expect(result.current).toBe(true);
    });

    it('gives the item up when the window no longer holds it', async () => {
        // Given an item that UIKit has already folded into its own "more" button, so the window doesn't hold its view
        mockGetFrameInWindow.mockResolvedValue(undefined);

        // When a keyboard without a row of suggestions opens
        const {result} = await openKeyboard(KEYBOARD_WITHOUT_SUGGESTIONS_HEIGHT);

        // Then the item doesn't fit, so something that works takes its place
        expect(result.current).toBe(false);
    });

    it('looks the item up again when the window changes while a keyboard is open', async () => {
        // Given the item looked up beside a keyboard it fits above
        const {result, rerender} = await openKeyboard(KEYBOARD_WITHOUT_SUGGESTIONS_HEIGHT);

        // When the phone turns to landscape while the keyboard stays open, which leaves the keyboard's top at 200
        mockWindow = {windowWidth: 678, windowHeight: 466};
        rerender({isBarShown: true});
        await waitForBatchedUpdatesWithAct();

        // Then the item is looked up in the new window, where the keyboard reaches it
        expect(mockGetFrameInWindow).toHaveBeenCalledTimes(2);
        expect(result.current).toBe(false);
    });

    it('leaves the item alone while its screen is covered, and looks it up once the screen is shown again', async () => {
        // Given a screen pushed over the one whose bar holds the item, so UIKit has taken the item out of the window
        mockGetFrameInWindow.mockResolvedValue(undefined);

        // When a keyboard with a row of suggestions opens on the pushed screen
        const {result, rerender} = await openKeyboard(KEYBOARD_WITH_SUGGESTIONS_HEIGHT, false);

        // Then the item is not looked up and still counts as fitting, because a missing view says nothing about a bar
        // that isn't shown, and changing the items of a covered bar for every keyboard would only make UIKit lay them out
        expect(mockGetFrameInWindow).not.toHaveBeenCalled();
        expect(result.current).toBe(true);

        // When the pushed screen closes while the keyboard stays open, and UIKit puts the item back where it was
        mockGetFrameInWindow.mockResolvedValue(CREATE_ITEM_FRAME);
        rerender({isBarShown: true});
        await waitForBatchedUpdatesWithAct();

        // Then the item is looked up now, and the keyboard reaches it, so it gives way
        expect(mockGetFrameInWindow).toHaveBeenCalledTimes(1);
        expect(result.current).toBe(false);
    });
});
