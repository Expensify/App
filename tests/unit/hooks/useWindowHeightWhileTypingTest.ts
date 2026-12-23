import {act, renderHook} from '@testing-library/react-native';

import type * as Browser from '@libs/Browser';

type HookModule = {default: (windowHeight: number) => number};

jest.mock('@libs/Browser', () => ({...jest.requireActual<typeof Browser>('@libs/Browser'), isMobileSafari: () => true}));

// Jest resolves the native file, which has no browser bars, so the web one is loaded directly
const useWindowHeightWhileTyping = jest.requireActual<HookModule>('@hooks/useWindowHeightWhileTyping/index.web.ts').default;

const FULL_HEIGHT = 714;
const KEYBOARD_OPEN_HEIGHT = 384;
const ADDRESS_PILL_COLLAPSED_HEIGHT = 484;

function renderWithFocusedInput() {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const view = renderHook(({windowHeight}: {windowHeight: number}) => useWindowHeightWhileTyping(windowHeight), {initialProps: {windowHeight: FULL_HEIGHT}});
    act(() => input.focus());
    view.rerender({windowHeight: KEYBOARD_OPEN_HEIGHT});
    return {input, ...view};
}

describe('useWindowHeightWhileTyping', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('keeps the keyboard-open height when Safari collapses its address pill', () => {
        // Given a focused input with the keyboard open in iOS Safari
        const {result, rerender} = renderWithFocusedInput();
        expect(result.current).toBe(KEYBOARD_OPEN_HEIGHT);

        // When Safari reports a slightly taller viewport while the input is still focused
        rerender({windowHeight: ADDRESS_PILL_COLLAPSED_HEIGHT});

        // Then the height stays, so a sheet's bottom button doesn't slide under Safari's form bar
        expect(result.current).toBe(KEYBOARD_OPEN_HEIGHT);
    });

    it('follows the viewport again once the input loses focus', () => {
        // Given a held height after Safari collapsed its address pill
        const {input, result, rerender} = renderWithFocusedInput();
        rerender({windowHeight: ADDRESS_PILL_COLLAPSED_HEIGHT});

        // When the input loses focus and the keyboard closes
        act(() => input.blur());
        rerender({windowHeight: FULL_HEIGHT});

        // Then the full height is back, so the sheet returns to the bottom of the screen
        expect(result.current).toBe(FULL_HEIGHT);
    });

    it('follows a change too big to be the bars, like a hardware keyboard replacing the on-screen one', () => {
        // Given a focused input with the keyboard open
        const {result, rerender} = renderWithFocusedInput();

        // When the viewport grows by far more than Safari's bars take
        rerender({windowHeight: FULL_HEIGHT});

        // Then the height follows, so the sheet isn't left floating above an empty area
        expect(result.current).toBe(FULL_HEIGHT);
    });
});
