import {renderHook} from '@testing-library/react-native';

import useBackButtonHandler from '@components/Modal/ReanimatedModal/useBackButtonHandler/index.web';

/** Releases a key on an element inside the page, so the event reaches body in the capture phase first, like a real key release. */
function releaseKey(target: Element, key: string) {
    target.dispatchEvent(new KeyboardEvent('keyup', {key, bubbles: true}));
}

describe('useBackButtonHandler on web', () => {
    const input = document.createElement('input');
    const onInputKeyUp = jest.fn();

    beforeAll(() => {
        document.body.append(input);
        input.addEventListener('keyup', onInputKeyUp);
    });

    beforeEach(() => {
        onInputKeyUp.mockClear();
    });

    afterAll(() => {
        input.remove();
    });

    it('stops Escape once the handler used it', () => {
        // Given a modal that closes on back, with a second modal's listener added after it
        const onBackButtonPress = jest.fn(() => true);
        const onLaterBackButtonPress = jest.fn(() => true);
        renderHook(() => useBackButtonHandler(onBackButtonPress));
        renderHook(() => useBackButtonHandler(onLaterBackButtonPress));

        // When Escape is released in a field on the page
        releaseKey(input, 'Escape');

        // Then only the first modal closes, because one Escape must not close two modals or reach the field
        expect(onBackButtonPress).toHaveBeenCalledTimes(1);
        expect(onLaterBackButtonPress).not.toHaveBeenCalled();
        expect(onInputKeyUp).not.toHaveBeenCalled();
    });

    it('lets Escape through when the handler did not use it', () => {
        // Given a hidden modal, whose handler ignores back
        const onBackButtonPress = jest.fn(() => false);
        renderHook(() => useBackButtonHandler(onBackButtonPress));

        // When Escape is released
        releaseKey(input, 'Escape');

        // Then the page still gets it, because every mounted modal listens, including the hidden ones
        expect(onBackButtonPress).toHaveBeenCalledTimes(1);
        expect(onInputKeyUp).toHaveBeenCalledTimes(1);
    });

    it('ignores other keys', () => {
        // Given an open modal
        const onBackButtonPress = jest.fn(() => true);
        renderHook(() => useBackButtonHandler(onBackButtonPress));

        // When another key is released
        releaseKey(input, 'Enter');

        // Then the modal stays open and typing in it keeps working
        expect(onBackButtonPress).not.toHaveBeenCalled();
        expect(onInputKeyUp).toHaveBeenCalledTimes(1);
    });

    it('calls the latest handler, and none after unmount', () => {
        // Given a modal whose handler changed on a later render, as it does when the modal opens
        const onFirstBackButtonPress = jest.fn(() => true);
        const onLatestBackButtonPress = jest.fn(() => true);
        const {rerender, unmount} = renderHook(({onBackButtonPress}) => useBackButtonHandler(onBackButtonPress), {initialProps: {onBackButtonPress: onFirstBackButtonPress}});
        rerender({onBackButtonPress: onLatestBackButtonPress});

        // When Escape is released while the modal is mounted, and again after it unmounts
        releaseKey(input, 'Escape');
        unmount();
        releaseKey(input, 'Escape');

        // Then only the latest handler runs, once, because a leaked listener would keep closing a modal that is gone
        expect(onFirstBackButtonPress).not.toHaveBeenCalled();
        expect(onLatestBackButtonPress).toHaveBeenCalledTimes(1);
        expect(onInputKeyUp).toHaveBeenCalledTimes(1);
    });
});
