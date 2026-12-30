import {render, screen} from '@testing-library/react-native';

import CONST from '@src/CONST';

import {NavigationRouteContext} from '@react-navigation/native';
import React from 'react';

jest.mock('@libs/NavigationFocusReturn', () => ({
    __esModule: true,
    registerPressable: () => () => {},
    notifyPressedTrigger: jest.fn(),
}));

jest.mock('@libs/Accessibility', () => ({
    __esModule: true,
    default: {
        useScreenReaderStatus: () => false,
        useScreenReaderState: () => 'disabled',
        useAutoHitSlop: () => [undefined, jest.fn()],
    },
}));

jest.mock('@hooks/useThemeStyles', () => () => new Proxy({}, {get: () => ({})}));
jest.mock('@hooks/useStyleUtils', () => () => new Proxy({}, {get: () => () => ({})}));
jest.mock('@hooks/useKeyboardShortcut', () => ({__esModule: true, default: () => {}}));
jest.mock('@libs/HapticFeedback', () => ({__esModule: true, default: {press: jest.fn(), longPress: jest.fn()}}));
jest.mock('@hooks/useSingleExecution', () => ({
    __esModule: true,
    default: () => ({isExecuting: false, singleExecution: (fn: (...args: unknown[]) => unknown) => fn}),
}));

const NativeGenericPressable = require<{default: React.ComponentType<Record<string, unknown>>}>('../../src/components/Pressable/GenericPressable/implementation/index.native').default;

const LABEL = 'Save';
const TEST_ID = 'save-pressable';

function renderPressable(props: Record<string, unknown>) {
    return render(
        <NavigationRouteContext.Provider value={{key: 'route-A', name: 'A', params: undefined}}>
            <NativeGenericPressable
                accessibilityLabel={LABEL}
                role={CONST.ROLE.BUTTON}
                testID={TEST_ID}
                onPress={() => {}}
                {...props}
            />
        </NavigationRouteContext.Provider>,
    );
}

describe('NativeGenericPressable accessibility hint', () => {
    it('does not copy the label into the hint', () => {
        // Given a native pressable with a label and no hint
        // When it renders
        renderPressable({});

        // Then it has no hint, because VoiceOver reads the hint after the label and would say the label twice
        const pressable = screen.getByTestId(TEST_ID);
        expect(pressable.props.accessibilityLabel).toBe(LABEL);
        expect(pressable.props.accessibilityHint).toBeUndefined();
    });

    it('keeps an explicit hint', () => {
        // Given a native pressable with a hint that adds information the label doesn't give
        const hint = 'Saves your changes';

        // When it renders
        renderPressable({accessibilityHint: hint});

        // Then the hint reaches the native view unchanged
        expect(screen.getByTestId(TEST_ID).props.accessibilityHint).toBe(hint);
    });
});
