/** Verifies that Escape cancels a destination pre-mount before dismissing its RHP, and closes wide RHP screens down to the one they cover. */
import {act, render} from '@testing-library/react-native';

import useOnyx from '@hooks/useOnyx';

import EscapeHandler from '@libs/Navigation/AppNavigator/KeyboardShortcutsHandler/EscapeHandler';
import {setIsMfaModalVisible} from '@libs/Navigation/helpers/mfaModalVisibility';
import Navigation from '@libs/Navigation/Navigation';

import NAVIGATORS from '@src/NAVIGATORS';
import SCREENS from '@src/SCREENS';

let mockTopRouteName: string = NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
let mockEscapeCallback: (() => void) | undefined;
const mockGetRHPScreenCountToClose = jest.fn(() => 0);

jest.mock('@components/WideRHPContextProvider', () => ({
    useWideRHPState: () => ({}),
    useWideRHPActions: () => ({getRHPScreenCountToClose: mockGetRHPScreenCountToClose}),
}));

jest.mock('@hooks/useOnyx', () => ({
    __esModule: true,
    default: jest.fn(() => [undefined]),
}));

jest.mock('@libs/KeyboardShortcut', () => ({
    __esModule: true,
    default: {
        subscribe: (_shortcut: string, callback: () => void) => {
            mockEscapeCallback = callback;
            return () => {
                mockEscapeCallback = undefined;
            };
        },
    },
}));

jest.mock('@libs/Navigation/Navigation', () => ({
    __esModule: true,
    default: {
        removePreInsertedFullscreenIfNeeded: jest.fn(),
        dismissModal: jest.fn(),
        closeRHPFlow: jest.fn(),
    },
    navigationRef: {
        getRootState: () => ({routes: [{key: 'top', name: mockTopRouteName}]}),
    },
}));

describe('EscapeHandler', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        setIsMfaModalVisible(false);
        mockGetRHPScreenCountToClose.mockReturnValue(0);
        mockTopRouteName = NAVIGATORS.RIGHT_MODAL_NAVIGATOR;
        jest.mocked(useOnyx).mockReturnValue([undefined, {status: 'loaded'}]);
    });

    it('restores the original tab before dismissing the RHP', () => {
        // Given an open RHP whose pre-mounted destination must not become the visible tab on cancellation
        const calls: string[] = [];
        jest.mocked(Navigation.removePreInsertedFullscreenIfNeeded).mockImplementation(() => calls.push('restore'));
        jest.mocked(Navigation.dismissModal).mockImplementation(() => {
            calls.push('dismiss');
        });
        render(<EscapeHandler />);

        // When Escape cancels the flow without submitting
        act(() => mockEscapeCallback?.());

        // Then restoration happens while the RHP still covers the destination, not during later unmount cleanup
        expect(calls).toEqual(['restore', 'dismiss']);
    });

    it('does not start pre-mount cleanup when Escape is pressed outside an RHP', () => {
        // Given a root screen with no side modal to cancel
        mockTopRouteName = SCREENS.HOME;
        render(<EscapeHandler />);

        // When Escape is pressed
        act(() => mockEscapeCallback?.());

        // Then it does not restore a saved tab belonging to some other flow
        expect(Navigation.removePreInsertedFullscreenIfNeeded).not.toHaveBeenCalled();
    });

    it('closes only the wide RHP screens above the narrow one', () => {
        // Given two wide RHP screens on a narrow one
        mockGetRHPScreenCountToClose.mockReturnValue(2);
        render(<EscapeHandler />);

        // When Escape is pressed
        act(() => mockEscapeCallback?.());

        // Then both wide RHP screens close to reveal the narrow one, instead of the whole RHP
        expect(Navigation.closeRHPFlow).toHaveBeenCalledWith(2);
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });

    it('leaves the wide RHP screens open while the MFA modal covers them', () => {
        // Given wide RHP screens under the MFA modal, which handles Escape with its own shortcut
        mockGetRHPScreenCountToClose.mockReturnValue(2);
        setIsMfaModalVisible(true);
        render(<EscapeHandler />);

        // When Escape is pressed
        act(() => mockEscapeCallback?.());

        // Then the page that started the MFA flow doesn't close underneath it
        expect(Navigation.closeRHPFlow).not.toHaveBeenCalled();
        expect(Navigation.dismissModal).not.toHaveBeenCalled();
    });
});
