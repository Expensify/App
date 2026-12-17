import type {ScrollWithKeyboard} from '@hooks/useKeyboardDrivenScroll/types';

let mockIsLandscape = false;
let mockIsPhone = true;
let mockIsIOS = true;
jest.mock('@libs/isInLandscapeMode', () => ({
    __esModule: true,
    default: () => mockIsLandscape,
    get isMobilePhoneWeb() {
        return mockIsPhone;
    },
}));
jest.mock('@libs/Browser', () => ({isMobileWebKit: () => mockIsIOS}));

type ScrollToPromptInputModule = {default: (scrollWithKeyboard: ScrollWithKeyboard, promptTopOffset: number) => void};

// Jest resolves the native file, while this tests the web one
const scrollToPromptInput = jest.requireActual<ScrollToPromptInputModule>('@pages/settings/Agents/scrollToPromptInput/index.web.ts').default;

const PROMPT_TOP_OFFSET = 240;

describe('scrollToPromptInput on web', () => {
    const scrollWithKeyboard = jest.fn<void, [number]>();

    beforeEach(() => {
        mockIsLandscape = false;
        mockIsPhone = true;
        mockIsIOS = true;
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('scrolls the form to the prompt in portrait', () => {
        // Given an iPhone in portrait, where the page shrinks for the keyboard and the browser doesn't scroll the form's scroll view

        // When the focused prompt asks to be scrolled to
        scrollToPromptInput(scrollWithKeyboard, PROMPT_TOP_OFFSET);

        // Then the form scrolls to the prompt's top once the keyboard is open
        expect(scrollWithKeyboard).toHaveBeenCalledWith(PROMPT_TOP_OFFSET);
    });

    it('leaves the page to the browser in landscape', () => {
        // Given a phone in landscape, where the browser pans the page to the focused prompt
        mockIsLandscape = true;

        // When the prompt asks to be scrolled to
        scrollToPromptInput(scrollWithKeyboard, PROMPT_TOP_OFFSET);

        // Then the form doesn't scroll, so it keeps the position the browser panned to
        expect(scrollWithKeyboard).not.toHaveBeenCalled();
    });

    it.each([
        {browser: 'Android Chrome, which scrolls to the input itself', isPhone: true, isIOS: false},
        {browser: 'desktop web, which has no soft keyboard', isPhone: false, isIOS: false},
        {browser: 'iPad Safari', isPhone: false, isIOS: true},
    ])('leaves the page to the browser on $browser', ({isPhone, isIOS}) => {
        // Given a browser that keeps the input in view on its own, where a scroll would move the page under the user
        mockIsPhone = isPhone;
        mockIsIOS = isIOS;

        // When the prompt gets focus
        scrollToPromptInput(scrollWithKeyboard, PROMPT_TOP_OFFSET);

        // Then nothing scrolls
        expect(scrollWithKeyboard).not.toHaveBeenCalled();
    });
});
