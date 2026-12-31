import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';

import AutoGrowHeightInputContainer from '@components/AutoGrowHeightInputContainer';
import ScrollView from '@components/ScrollView';

import useKeyboardState from '@hooks/useKeyboardState';
import useSafeAreaInsets from '@hooks/useSafeAreaInsets';
import useWindowDimensions from '@hooks/useWindowDimensions';

import captureInputScrolledToEnd from '@libs/captureInputScrolledToEnd';
import measureAutoGrowContent from '@libs/measureAutoGrowContent';

import variables from '@styles/variables';

import type ReactNative from 'react-native';
import type {MeasureOnSuccessCallback} from 'react-native';

import React from 'react';
import {Platform, StyleSheet, View} from 'react-native';

const mockMeasureContent = jest.mocked(measureAutoGrowContent);
const mockUseKeyboardState = jest.mocked(useKeyboardState);
const mockUseSafeAreaInsets = jest.mocked(useSafeAreaInsets);
const mockUseWindowDimensions = jest.mocked(useWindowDimensions);

let platformReplaceProperty: jest.ReplaceProperty<string>;
let inputHeightReplaceProperty: jest.ReplaceProperty<number>;

jest.mock('@hooks/useKeyboardState', () =>
    jest.fn(() => ({
        isKeyboardShown: false,
        isKeyboardActive: false,
        keyboardHeight: 0,
        keyboardActiveHeight: 0,
        isKeyboardAnimatingRef: {current: false},
    })),
);
jest.mock('@libs/captureInputScrolledToEnd', () => jest.fn());
jest.mock('@libs/measureAutoGrowContent', () => jest.fn());
jest.mock('@hooks/useSafeAreaInsets', () => jest.fn(() => ({top: 0, right: 0, bottom: 0, left: 0})));
jest.mock('@hooks/useThemeStyles', () => () => ({flex1: {flex: 1}}));
jest.mock('@hooks/useWindowDimensions', () => jest.fn(() => ({windowWidth: 300, windowHeight: 800})));
jest.mock('@libs/getKeyboardHeight', () => ({
    __esModule: true,
    default: (height: number, bottomInset: number) => {
        const {Platform: nativePlatform} = jest.requireActual<typeof ReactNative>('react-native');
        return nativePlatform.OS === 'android' ? height - bottomInset : height;
    },
}));

describe('AutoGrowHeightInputContainer', () => {
    beforeEach(() => {
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'web');
        // The React Native Jest mock reports a font scale above 1, which raises the input height to its large font maximum. Model the default text size.
        inputHeightReplaceProperty = jest.replaceProperty(variables, 'inputHeight', variables.componentSizeLarge);
        mockUseKeyboardState.mockReset();
        mockUseKeyboardState.mockReturnValue({
            isKeyboardShown: false,
            isKeyboardActive: false,
            keyboardHeight: 0,
            keyboardActiveHeight: 0,
            isKeyboardAnimatingRef: {current: false},
        });
        mockUseSafeAreaInsets.mockReset();
        mockUseSafeAreaInsets.mockReturnValue({top: 0, right: 0, bottom: 0, left: 0});
        mockMeasureContent.mockReset();
        mockUseWindowDimensions.mockReset();
        mockUseWindowDimensions.mockReturnValue({
            windowWidth: 300,
            windowHeight: 800,
        });
    });

    afterEach(() => {
        platformReplaceProperty.restore();
        inputHeightReplaceProperty.restore();
    });

    it('keeps a fixed popup allocation when the web viewport changes but still responds to exact layout', () => {
        // Given a fixed-height popover that measures a 300px editor allocation.
        mockMeasureContent.mockImplementation((_content, callback) => callback(0));
        const input = () => (
            <AutoGrowHeightInputContainer shouldUseWebViewportHeightFallback={false}>
                {(height) => (
                    <View
                        testID="popup-height"
                        accessibilityLabel={String(height)}
                    />
                )}
            </AutoGrowHeightInputContainer>
        );
        const {rerender} = render(input());
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 300, width: 300}}});
        // When the viewport grows beyond the popup's unchanged size.
        mockUseWindowDimensions.mockReturnValue({windowWidth: 300, windowHeight: 1000});
        rerender(input());
        // Then the allocation stays measured rather than adding the 200px viewport delta.
        expect(screen.getByTestId('popup-height').props.accessibilityLabel).toBe('300');
        // When the actual popup allocation later shrinks, exact layout still takes effect.
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 180, width: 300}}});
        // Then the input adopts that actual available height.
        expect(screen.getByTestId('popup-height').props.accessibilityLabel).toBe('180');
    });

    it('includes a blurred editor when a validation error makes the settled content overflow', () => {
        // Given an editor that fills its slot, where a normal resize only follows the focused input
        mockMeasureContent.mockImplementationOnce((_content, callback) => callback(420));
        render(<AutoGrowHeightInputContainer>{() => <View testID="editor" />}</AutoGrowHeightInputContainer>);
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 420, width: 300}}});
        expect(jest.mocked(captureInputScrolledToEnd).mock.calls.at(-1)?.[1]).toBe(false);

        // When Save takes focus and the error adds 24px below the editor
        const content = screen.getByTestId('editor').parent;
        if (!content) {
            throw new Error('Expected the editor to have a content container');
        }
        mockMeasureContent.mockImplementationOnce((_content, callback) => callback(variables.componentSizeLarge + 24));
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 444, width: 300}}});

        // Then the container captures the end of the text even though the editor lost focus
        expect(jest.mocked(captureInputScrolledToEnd).mock.calls.at(-1)?.[1]).toBe(true);
    });

    it('measures reserved content after clamping and tracks layout changes', async () => {
        // Given an editor whose surrounding content can change height.
        const measuredContentHeights: number[] = [];
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(measuredContentHeights.shift() ?? 0);
        });

        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => (
                    <View
                        testID="measured-height"
                        accessibilityLabel={String(maxAutoGrowHeight)}
                    />
                )}
            </AutoGrowHeightInputContainer>,
        );

        const content = screen.getByTestId('measured-height').parent;
        if (!content) {
            throw new Error('Expected the measured input to have a content container');
        }
        const container = screen.UNSAFE_getByType(ScrollView);

        expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight));
        expect(container.props.keyboardShouldPersistTaps).toBe('handled');
        expect(container.props.nestedScrollEnabled).toBe(true);

        // When the editor first gets a 420px slot.
        measuredContentHeights.push(420);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 420}},
        });
        // Then it fills the slot until other content needs space.
        expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe('420');
        await waitFor(() => expect(mockMeasureContent).toHaveBeenCalledTimes(1));

        // When the content below the editor grows in two steps.
        measuredContentHeights.push(76);
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 444}}});
        await waitFor(() => expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe('396'));

        measuredContentHeights.push(100);
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 444}}});
        // Then the editor leaves room for all 48px of extra content.
        await waitFor(() => expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe('372'));

        // When that extra content disappears.
        measuredContentHeights.push(372);
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 372}}});
        // Then the editor can fill the slot again.
        await waitFor(() => expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe('420'));

        // When the slot shrinks and 24px is reserved below the editor.
        measuredContentHeights.push(284, 76);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 260}},
        });
        // Then the editor uses the remaining height.
        await waitFor(() => expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe('236'));

        // When the slot collapses.
        measuredContentHeights.push(76);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 0}}});
        // Then the editor keeps at least one row.
        await waitFor(() => expect(screen.getByTestId('measured-height').props.accessibilityLabel).toBe(String(variables.componentSizeLarge)));
        expect(mockMeasureContent).toHaveBeenCalled();
    });

    it('recomputes the cap across keyboard shrink, dismissal, and reopen without a reduced container layout', async () => {
        // Given a web editor with 24px of content below it.
        let currentWindowHeight = 800;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseWindowDimensions.mockImplementation(() => ({
            windowWidth: 300,
            windowHeight: currentWindowHeight,
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);

        // Establish the initial exact allocation, then let the input grow into it.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('keyboard-height').props.accessibilityLabel).toBe('776'));

        // When the keyboard shrinks the viewport without a new container layout.
        currentWindowHeight = 500;
        rerender(renderInput());
        // Then the editor follows the viewport on open, dismissal and reopen.
        await waitFor(() => expect(screen.getByTestId('keyboard-height').props.accessibilityLabel).toBe('476'));

        currentWindowHeight = 800;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('keyboard-height').props.accessibilityLabel).toBe('776'));

        currentWindowHeight = 500;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('keyboard-height').props.accessibilityLabel).toBe('476'));
    });

    it('uses an exact container layout as the baseline after a viewport fallback', async () => {
        // Given an 800px slot with 24px reserved below the input.
        let currentWindowHeight = 800;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseWindowDimensions.mockImplementation(() => ({
            windowWidth: 300,
            windowHeight: currentWindowHeight,
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="exact-layout-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('exact-layout-height').props.accessibilityLabel).toBe('776'));

        // When the viewport shrinks before the exact layout arrives.
        currentWindowHeight = 500;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('exact-layout-height').props.accessibilityLabel).toBe('476'));

        // Then the exact layout replaces the estimate without subtracting the keyboard twice.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('exact-layout-height').props.accessibilityLabel).toBe('476'));

        currentWindowHeight = 800;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('exact-layout-height').props.accessibilityLabel).toBe('776'));
    });

    it('recomputes the cap across native keyboard will-show, did-show, will-hide, and reopen without a reduced container layout', async () => {
        // Given an iOS editor measured before the keyboard opens.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let isKeyboardShown = false;
        let keyboardHeight = 0;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: false},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="native-keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('776'));

        // When the keyboard starts opening before its final height is reported.
        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        // Then the editor shrinks immediately and keeps that height until dismissal finishes.
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('476'));

        // keyboardDidShow must not apply the same height a second time.
        isKeyboardShown = true;
        keyboardHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('476'));

        // keyboardWillHide clears the active height before the native view has finished expanding.
        // Keep the settled keyboard height and ignore intermediate layouts until keyboardDidHide.
        isKeyboardActive = false;
        keyboardActiveHeight = 0;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('476'));

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 620, width: 300}},
        });
        expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('476');

        isKeyboardShown = false;
        keyboardHeight = 0;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('776'));

        // Reopening must shrink the already restored allocation again.
        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('native-keyboard-height').props.accessibilityLabel).toBe('476'));
    });

    it('ignores stale repeated native layouts while the keyboard fallback waits for the exact allocation', async () => {
        // Given an iOS editor that fills the available height above its footer.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: isKeyboardActive,
            isKeyboardActive,
            keyboardHeight: isKeyboardActive ? 300 : 0,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: false},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="stale-native-layout-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('776'));

        // When the keyboard opens before the slot reports its new size.
        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476'));

        // Then intermediate and stale layouts leave the keyboard estimate intact.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 620, width: 300}},
        });
        expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476');

        // A repeated pre-keyboard allocation must not undo the fallback shrink.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476');

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476'));

        isKeyboardActive = false;
        keyboardActiveHeight = 0;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('776'));

        // The same guard is required in the opposite direction while dismissal expands the slot.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('776');

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('776'));

        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476'));

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        expect(screen.getByTestId('stale-native-layout-height').props.accessibilityLabel).toBe('476');
    });

    it('adopts the real layout once the iOS keyboard settles when it differs from the keyboard estimate', async () => {
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let keyboardHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: keyboardHeight !== 0,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: true},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="settled-keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        // Given an input whose slot measured 800px before the keyboard opened
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        const nativeScrollViewElement = container.children.at(0);
        if (!nativeScrollViewElement || typeof nativeScrollViewElement === 'string') {
            throw new Error('Expected the container to render a native scroll view');
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test renderer types mounted instances as any, and this is React Native's mocked scroll view, whose native node the container measures once the keyboard settles
        const nativeScrollView = nativeScrollViewElement.instance as {getNativeScrollRef: jest.Mock};
        const mockNativeSlot = (height: number) => ({measure: (callback: MeasureOnSuccessCallback) => callback(0, 0, 300, height, 0, 0)});
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('settled-keyboard-height').props.accessibilityLabel).toBe('776'));

        // When a 335px keyboard opens but the form, which already reserves the bottom safe area, only gives up 311px
        isKeyboardActive = true;
        keyboardActiveHeight = 335;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('settled-keyboard-height').props.accessibilityLabel).toBe('441'));
        // The mocked native method is shared by every scroll view, so each settled measurement is mocked only once
        nativeScrollView.getNativeScrollRef.mockReturnValueOnce(mockNativeSlot(489));
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 489, width: 300}}});
        expect(screen.getByTestId('settled-keyboard-height').props.accessibilityLabel).toBe('441');
        keyboardHeight = 335;
        rerender(renderInput());

        // Then once the keyboard settles the cap follows the real 489px slot instead of staying on the 465px keyboard estimate
        await waitFor(() => expect(screen.getByTestId('settled-keyboard-height').props.accessibilityLabel).toBe('465'));

        // When the keyboard closes and the slot returns to 800px
        isKeyboardActive = false;
        keyboardActiveHeight = 0;
        rerender(renderInput());
        nativeScrollView.getNativeScrollRef.mockReturnValueOnce(mockNativeSlot(800));
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        keyboardHeight = 0;
        rerender(renderInput());

        // Then the cap returns to the full slot instead of an 824px estimate built on the old one
        await waitFor(() => expect(screen.getByTestId('settled-keyboard-height').props.accessibilityLabel).toBe('776'));
    });

    it('leaves the reserved bottom safe area out of the iOS keyboard estimate', async () => {
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let keyboardHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        const renderedCaps: number[] = [];
        mockUseSafeAreaInsets.mockReturnValue({top: 0, right: 0, bottom: 40, left: 0});
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: keyboardHeight !== 0,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: true},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    renderedCaps.push(maxAutoGrowHeight);
                    return (
                        <View
                            testID="inset-keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        // Given an input whose slot measured 800px before the keyboard opened, on an iOS device with a 40px bottom safe area, of which the form already reserves 70% (28px)
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        const nativeScrollViewElement = container.children.at(0);
        if (!nativeScrollViewElement || typeof nativeScrollViewElement === 'string') {
            throw new Error('Expected the container to render a native scroll view');
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test renderer types mounted instances as any, and this is React Native's mocked scroll view, whose native node the container measures once the keyboard settles
        const nativeScrollView = nativeScrollViewElement.instance as {getNativeScrollRef: jest.Mock};
        const mockNativeSlot = (height: number) => ({measure: (callback: MeasureOnSuccessCallback) => callback(0, 0, 300, height, 0, 0)});
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('inset-keyboard-height').props.accessibilityLabel).toBe('776'));

        // When a 335px keyboard starts opening, which covers that reserved padding and so only takes 307px from the slot
        isKeyboardActive = true;
        keyboardActiveHeight = 335;
        rerender(renderInput());

        // Then the cap already matches the 493px slot during the animation, so it does not change again once the keyboard settles
        await waitFor(() => expect(screen.getByTestId('inset-keyboard-height').props.accessibilityLabel).toBe('469'));
        // The mocked native method is shared by every scroll view, so each settled measurement is mocked only once
        nativeScrollView.getNativeScrollRef.mockReturnValueOnce(mockNativeSlot(493));
        keyboardHeight = 335;
        rerender(renderInput());
        expect(screen.getByTestId('inset-keyboard-height').props.accessibilityLabel).toBe('469');

        // When the keyboard closes and the slot returns to 800px
        renderedCaps.length = 0;
        isKeyboardActive = false;
        keyboardActiveHeight = 0;
        rerender(renderInput());
        nativeScrollView.getNativeScrollRef.mockReturnValueOnce(mockNativeSlot(800));
        keyboardHeight = 0;
        rerender(renderInput());

        // Then the cap never goes past the 800px slot on the way back, so a full input keeps its bottom border and last line
        await waitFor(() => expect(screen.getByTestId('inset-keyboard-height').props.accessibilityLabel).toBe('776'));
        expect(Math.max(...renderedCaps)).toBeLessThanOrEqual(800);
    });

    it('adopts the first iOS layout even while the previous keyboard is still hiding', async () => {
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: true,
            isKeyboardActive,
            keyboardHeight: 335,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: true},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="mid-hide-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        // Given a page that opens while the previous page's keyboard is hiding, as after saving the workspace name and opening its description
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);

        // When its first and only layout arrives before the keyboard settles
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 489, width: 300}}});

        // Then that layout becomes the slot, because no earlier layout exists to fall back on
        await waitFor(() => expect(screen.getByTestId('mid-hide-height').props.accessibilityLabel).toBe('465'));

        // When the autofocused input brings the same keyboard back, so keyboardDidHide never fires and the slot does not move again
        isKeyboardActive = true;
        keyboardActiveHeight = 335;
        rerender(renderInput());

        // Then the input keeps that slot instead of staying capped near the default height
        await waitFor(() => expect(screen.getByTestId('mid-hide-height').props.accessibilityLabel).toBe('465'));
    });

    it('does not reuse an unrelated settled layout for a coincident keyboard delta', async () => {
        // Given a slot that shrinks by 300px for a reason unrelated to the keyboard.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: isKeyboardActive,
            isKeyboardActive,
            keyboardHeight: isKeyboardActive ? 300 : 0,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: false},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="unrelated-layout-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('unrelated-layout-height').props.accessibilityLabel).toBe('776'));

        // A settled layout change unrelated to the keyboard must not become a future keyboard-transition baseline.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('unrelated-layout-height').props.accessibilityLabel).toBe('476'));

        // When a 300px keyboard opens a second later without another layout.
        const realDateNow = Date.now.bind(Date);
        const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => realDateNow() + 1000);
        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        // Then the keyboard still takes space from the smaller slot.
        await waitFor(() => expect(screen.getByTestId('unrelated-layout-height').props.accessibilityLabel).toBe('176'));
        dateNowSpy.mockRestore();
    });

    it('does not count the keyboard twice when an iOS slot shrinks by it just before the keyboard state updates', async () => {
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: isKeyboardActive,
            isKeyboardActive,
            keyboardHeight: isKeyboardActive ? 260 : 0,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: false},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="deep-link-keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        // Given a screen opened by a link with its input focused, whose slot first lays out at 435px
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 435, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('deep-link-keyboard-height').props.accessibilityLabel).toBe('411'));

        // When the slot shrinks by the keyboard's 260px before the keyboard animation is reported, and the keyboard state follows right after
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 175, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('deep-link-keyboard-height').props.accessibilityLabel).toBe('151'));
        isKeyboardActive = true;
        keyboardActiveHeight = 260;
        rerender(renderInput());

        // Then the keyboard is not subtracted again, so the input keeps the 175px slot instead of dropping to one row
        await waitFor(() => expect(screen.getByTestId('deep-link-keyboard-height').props.accessibilityLabel).toBe('151'));
        expect(screen.getByTestId('deep-link-keyboard-height').props.accessibilityLabel).not.toBe(String(variables.componentSizeLarge));
    });

    it('updates the exact baseline before recording a coincident keyboard layout', async () => {
        // Given a slot that grows from 500px to 800px before the keyboard opens.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardActive = false;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        const isKeyboardAnimatingRef = {current: false};
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: isKeyboardActive,
            isKeyboardActive,
            keyboardHeight: isKeyboardActive ? 300 : 0,
            keyboardActiveHeight,
            isKeyboardAnimatingRef,
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="coincident-keyboard-layout-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('coincident-keyboard-layout-height').props.accessibilityLabel).toBe('476'));

        // A settled non-keyboard resize establishes 800 as the current exact allocation.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('coincident-keyboard-layout-height').props.accessibilityLabel).toBe('776'));

        // When the keyboard brings the slot back to its original 500px height.
        isKeyboardAnimatingRef.current = true;
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('coincident-keyboard-layout-height').props.accessibilityLabel).toBe('476'));

        // Then the keyboard notification must not shrink the measured slot again.
        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('coincident-keyboard-layout-height').props.accessibilityLabel).toBe('476'));
    });

    it('keeps an exact contracted native layout authoritative when the keyboard state arrives afterward', async () => {
        // Given an iOS editor measured before the keyboard opens.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardShown = false;
        let isKeyboardActive = false;
        let keyboardHeight = 0;
        let keyboardActiveHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: true},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="contracted-native-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('contracted-native-height').props.accessibilityLabel).toBe('776'));

        // When the slot contracts before the keyboard controller reports the opening.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        // Then the measured height holds through both keyboard notifications.
        await waitFor(() => expect(screen.getByTestId('contracted-native-height').props.accessibilityLabel).toBe('476'));

        isKeyboardActive = true;
        keyboardActiveHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('contracted-native-height').props.accessibilityLabel).toBe('476'));

        isKeyboardShown = true;
        keyboardHeight = 300;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('contracted-native-height').props.accessibilityLabel).toBe('476'));
    });

    it('keeps an exact expanded native layout authoritative when keyboard dismissal arrives afterward', async () => {
        // Given an iOS editor with the keyboard already open.
        platformReplaceProperty.restore();
        platformReplaceProperty = jest.replaceProperty(Platform, 'OS', 'ios');

        let isKeyboardShown = true;
        let isKeyboardActive = true;
        let keyboardHeight = 300;
        let keyboardActiveHeight = 300;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight,
            isKeyboardAnimatingRef: {current: true},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });

        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="expanded-native-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );

        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 500, width: 300}},
        });
        await waitFor(() => expect(screen.getByTestId('expanded-native-height').props.accessibilityLabel).toBe('476'));

        // When the slot expands before the keyboard controller reports dismissal.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 800, width: 300}},
        });
        // Then the measured height holds through both dismissal notifications.
        await waitFor(() => expect(screen.getByTestId('expanded-native-height').props.accessibilityLabel).toBe('776'));

        isKeyboardActive = false;
        keyboardActiveHeight = 0;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('expanded-native-height').props.accessibilityLabel).toBe('776'));

        isKeyboardShown = false;
        keyboardHeight = 0;
        rerender(renderInput());
        await waitFor(() => expect(screen.getByTestId('expanded-native-height').props.accessibilityLabel).toBe('776'));
    });

    it('keeps an in-flight measurement valid when the same layout repeats', async () => {
        // Given a container whose measurement callbacks can finish out of order.
        const measurementCallbacks: Array<(contentHeight: number) => void> = [];
        mockMeasureContent.mockImplementation((_content, callback) => {
            measurementCallbacks.push(callback);
        });

        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => (
                    <View
                        testID="deferred-height"
                        accessibilityLabel={String(maxAutoGrowHeight)}
                    />
                )}
            </AutoGrowHeightInputContainer>,
        );

        const container = screen.UNSAFE_getByType(ScrollView);
        const content = screen.getByTestId('deferred-height').parent;
        if (!content) {
            throw new Error('Expected the deferred input to have a content container');
        }

        // When layout events repeat while earlier measurements are pending.
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 420, width: 300}},
        });
        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 420, width: 300}},
        });
        // Then identical layouts share a single measurement.
        await waitFor(() => expect(measurementCallbacks).toHaveLength(1));

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 420, width: 280}},
        });
        await waitFor(() => expect(measurementCallbacks).toHaveLength(2));

        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 430, width: 280}},
        });
        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 430, width: 280}},
        });
        await waitFor(() => expect(measurementCallbacks).toHaveLength(3));

        fireEvent(container, 'layout', {
            nativeEvent: {layout: {height: 260, width: 280}},
        });
        await waitFor(() => expect(measurementCallbacks).toHaveLength(4));
        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 284, width: 280}},
        });
        await waitFor(() => expect(measurementCallbacks).toHaveLength(5));
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe('260');

        act(() => {
            for (const callback of measurementCallbacks.slice(0, 4)) {
                callback(444);
            }
        });
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe('260');

        act(() => measurementCallbacks[4](260));
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe('260');

        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 284, width: 280}},
        });
        await waitFor(() => expect(measurementCallbacks).toHaveLength(6));
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe(String(variables.componentSizeLarge));

        // When the same content layout arrives twice during a new measurement.
        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 80, width: 280}},
        });
        fireEvent(content, 'layout', {
            nativeEvent: {layout: {height: 80, width: 280}},
        });
        // Then only the latest measurement can set the final height.
        await waitFor(() => expect(measurementCallbacks).toHaveLength(7));

        act(() => measurementCallbacks[5](100));
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe(String(variables.componentSizeLarge));

        act(() => measurementCallbacks[6](80));
        expect(screen.getByTestId('deferred-height').props.accessibilityLabel).toBe('232');
    });

    it('keeps the settled cap when Android re-emits an unchanged container layout', async () => {
        // Given an Android input whose content overflows, so the cap has settled below the container height through a clamp and a probe.
        platformReplaceProperty.replaceValue('android');
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="settled-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 420, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('settled-height').props.accessibilityLabel).toBe('396'));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When the native layout repeats the same allocation after the cap settles.
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 420, width: 300}}});

        // Then the input is not regrown to the full allocation, which is what starts the visible clamp and probe flicker loop.
        expect(screen.getByTestId('settled-height').props.accessibilityLabel).toBe('396');
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);
    });

    it('never drops a capped Android input to one row as the keyboard opens in steps', async () => {
        // Given a long input that fills its cap with another 24px reserved for helper text
        platformReplaceProperty.replaceValue('android');
        const renderedCaps: number[] = [];
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback((renderedCaps.at(-1) ?? variables.textInputAutoGrowMaxHeight) + 24);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedCaps.push(maxAutoGrowHeight);
                    return <View />;
                }}
            </AutoGrowHeightInputContainer>,
        );
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(renderedCaps.at(-1)).toBe(776));
        expect(renderedCaps).toContain(variables.componentSizeLarge);
        const initialRenderCount = renderedCaps.length;

        // When Android shrinks the available height twice while the keyboard opens
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 650, width: 300}}});
        await waitFor(() => expect(renderedCaps.at(-1)).toBe(626));
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 500, width: 300}}});
        await waitFor(() => expect(renderedCaps.at(-1)).toBe(476));

        // Then neither step repeats the initial one-row measurement, even for a single render
        expect(renderedCaps.slice(initialRenderCount)).not.toContain(variables.componentSizeLarge);
    });

    it('follows only exact layouts on Android so the keyboard is never counted twice', async () => {
        // Given an Android screen whose layout shrinks for the keyboard before the keyboard state updates.
        platformReplaceProperty.replaceValue('android');
        let isKeyboardActive = false;
        let isKeyboardShown = false;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown,
            isKeyboardActive,
            keyboardHeight: isKeyboardShown ? 300 : 0,
            keyboardActiveHeight: isKeyboardActive ? 300 : 0,
            isKeyboardAnimatingRef: {current: false},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="android-exact-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('android-exact-height').props.accessibilityLabel).toBe('776'));
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 500, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('android-exact-height').props.accessibilityLabel).toBe('476'));

        // When the keyboard state arrives after that layout.
        isKeyboardActive = true;
        isKeyboardShown = true;
        rerender(renderInput());

        // Then the height is not reduced a second time, which would leave the input stuck at its minimum.
        expect(screen.getByTestId('android-exact-height').props.accessibilityLabel).toBe('476');

        // When the keyboard starts hiding and the layout expands while the keyboard is still reported as shown.
        isKeyboardActive = false;
        rerender(renderInput());
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});

        // Then the input follows the exact layout rather than ignoring it until dismissal completes.
        await waitFor(() => expect(screen.getByTestId('android-exact-height').props.accessibilityLabel).toBe('776'));
    });

    it('sizes the input for the opening Android keyboard before the slot shrinks', async () => {
        // Given an Android input that fills an 800px slot, with 24px of content below it
        platformReplaceProperty.replaceValue('android');
        let isKeyboardActive = false;
        let keyboardHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: keyboardHeight !== 0,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight: isKeyboardActive ? 300 : 0,
            isKeyboardAnimatingRef: {current: isKeyboardActive && keyboardHeight === 0},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="android-opening-keyboard-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('android-opening-keyboard-height').props.accessibilityLabel).toBe('776'));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When a 300px keyboard starts to open, before Android shrinks the slot
        isKeyboardActive = true;
        rerender(renderInput());

        // Then the input already leaves room for the keyboard and the content below it, without measuring again,
        // because measuring grew it to the whole slot and then shrank it to one row before it settled
        expect(screen.getByTestId('android-opening-keyboard-height').props.accessibilityLabel).toBe('476');
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);

        // When Android emits the slot's old height again and a step of the shrink, and then shrinks it for the keyboard
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 650, width: 300}}});
        expect(screen.getByTestId('android-opening-keyboard-height').props.accessibilityLabel).toBe('476');
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 500, width: 300}}});
        keyboardHeight = 300;
        rerender(renderInput());

        // Then the input keeps the size it already has, so it does not grow back over the content below it
        expect(screen.getByTestId('android-opening-keyboard-height').props.accessibilityLabel).toBe('476');
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);

        // When the keyboard starts to hide and opens again before it has finished hiding, while the slot is still shrunk
        isKeyboardActive = false;
        rerender(renderInput());
        isKeyboardActive = true;
        rerender(renderInput());

        // Then the keyboard is not subtracted a second time from the slot it already shrank
        expect(screen.getByTestId('android-opening-keyboard-height').props.accessibilityLabel).toBe('476');
    });

    it('restores the input when the Android keyboard does not shrink its slot', async () => {
        // Given an Android input that fills an 800px slot, with 24px of content below it
        platformReplaceProperty.replaceValue('android');
        let isKeyboardActive = false;
        let keyboardHeight = 0;
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockUseKeyboardState.mockImplementation(() => ({
            isKeyboardShown: keyboardHeight !== 0,
            isKeyboardActive,
            keyboardHeight,
            keyboardActiveHeight: isKeyboardActive ? 300 : 0,
            isKeyboardAnimatingRef: {current: isKeyboardActive && keyboardHeight === 0},
        }));
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        const renderInput = () => (
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="android-not-resized-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>
        );
        const {rerender} = render(renderInput());
        const container = screen.UNSAFE_getByType(ScrollView);
        const nativeScrollViewElement = container.children.at(0);
        if (!nativeScrollViewElement || typeof nativeScrollViewElement === 'string') {
            throw new Error('Expected the container to render a native scroll view');
        }
        // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the test renderer types mounted instances as any; this is React Native's mocked scroll view, whose native node the container measures once the keyboard is shown
        const nativeScrollView = nativeScrollViewElement.instance as {getNativeScrollRef: jest.Mock};
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 800, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('android-not-resized-height').props.accessibilityLabel).toBe('776'));
        isKeyboardActive = true;
        rerender(renderInput());
        expect(screen.getByTestId('android-not-resized-height').props.accessibilityLabel).toBe('476');

        // When the keyboard is shown and the slot still measures 800px, so Android emitted no new layout
        nativeScrollView.getNativeScrollRef.mockReturnValueOnce({measure: (callback: MeasureOnSuccessCallback) => callback(0, 0, 300, 800, 0, 0)});
        keyboardHeight = 300;
        rerender(renderInput());

        // Then the input fills the slot again instead of staying sized for a keyboard that did not shrink it
        await waitFor(() => expect(screen.getByTestId('android-not-resized-height').props.accessibilityLabel).toBe('776'));
    });

    it('does not re-measure when settled content differs from the allocation only by rounding', async () => {
        // Given a settled input whose content layout rounds to a fraction above the allocation.
        platformReplaceProperty.replaceValue('android');
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? 76 : renderedMaxAutoGrowHeight + 24);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="rounded-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const content = screen.getByTestId('rounded-height').parent;
        if (!content) {
            throw new Error('Expected the rounded input to have a content container');
        }
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 339.84, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('rounded-height').props.accessibilityLabel).toBe('315.84'));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When the content reports a height a fraction of a pixel from the allocation.
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 340, width: 300}}});

        // Then the cap holds, because probing here would repeat forever and flicker.
        expect(screen.getByTestId('rounded-height').props.accessibilityLabel).toBe('315.84');
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);
    });

    it('settles a markdown input that is taller than one row at the largest font sizes', async () => {
        // Given the largest iOS text size, where a markdown input is never shorter than a 70px input height, more than the 52px one-row height,
        // and a long value with 24px of content below it
        platformReplaceProperty.replaceValue('ios');
        inputHeightReplaceProperty.replaceValue(70);
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(Math.max(renderedMaxAutoGrowHeight, 70) + 24);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="large-font-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const content = screen.getByTestId('large-font-height').parent;
        if (!content) {
            throw new Error('Expected the large font input to have a content container');
        }

        // When the slot is laid out at 400px
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 400, width: 300}}});

        // Then the input leaves exactly the 24px below it, because the probe measured it at its real one-row height
        await waitFor(() => expect(screen.getByTestId('large-font-height').props.accessibilityLabel).toBe('376'));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When the content lays out at that cap and fills the slot
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 400, width: 300}}});

        // Then nothing is measured again. A cap that settled short of the slot clamped and probed again on every layout, using a full CPU core while idle.
        expect(screen.getByTestId('large-font-height').props.accessibilityLabel).toBe('376');
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);
    });

    it('keeps the fixed cap when content below the input leaves less room, and lets that content scroll', async () => {
        // Given 250px of content below the input, like the approver list on Reject report, in a 300px slot (a short phone with the keyboard open)
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight + 250);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="floored-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const content = screen.getByTestId('floored-height').parent;
        if (!content) {
            throw new Error('Expected the floored input to have a content container');
        }

        // When the slot is measured
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 300, width: 300}}});

        // Then the input keeps the cap it had before it could grow, instead of the 50px left above the content, which would show one row
        await waitFor(() => expect(screen.getByTestId('floored-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When the content reports that it overflows the slot at that cap
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: variables.textInputAutoGrowMaxHeight + 250, width: 300}}});

        // Then nothing is measured again, because a probe would settle on the same cap and repeat on every layout
        expect(screen.getByTestId('floored-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight));
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);

        // When a deleted line makes the content shorter but it still overflows
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: variables.textInputAutoGrowMaxHeight + 200, width: 300}}});

        // Then the cap holds, because a probe would drop the filled input to one row for a frame
        expect(screen.getByTestId('floored-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight));
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);

        // When the content below the input gets shorter, so that everything fits in the slot again
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight === variables.componentSizeLarge ? variables.componentSizeLarge + 150 : renderedMaxAutoGrowHeight + 150);
        });
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: 260, width: 300}}});

        // Then the slot is measured again and the input grows into the space the content left
        await waitFor(() => expect(screen.getByTestId('floored-height').props.accessibilityLabel).toBe('150'));
    });

    it('grows the slot to hold its content with the input at the fixed cap, so the form scrolls instead of the slot', async () => {
        // Given 250px of content below the input, like the approver list on Reject report, in a 300px slot
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        let contentBelowInputHeight = 250;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight + contentBelowInputHeight);
        });
        render(
            <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="slot-minimum-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const container = screen.UNSAFE_getByType(ScrollView);
        const content = screen.getByTestId('slot-minimum-height').parent;
        if (!content) {
            throw new Error('Expected the input to have a content container');
        }

        // When the slot is measured
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 300, width: 300}}});

        // Then the input keeps the fixed cap, and the slot is at least as tall as all of its content, so the form scrolls as it did before the input could grow
        // and nothing hides inside the slot, which has no scrollbar
        await waitFor(() => expect(screen.getByTestId('slot-minimum-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(ScrollView).props.style)).toEqual(expect.objectContaining({minHeight: variables.textInputAutoGrowMaxHeight + 250}));

        // When an error appears under the input and the slot grows to hold it
        contentBelowInputHeight = 274;
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: variables.textInputAutoGrowMaxHeight + 274, width: 300}}});
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(ScrollView).props.style)).toEqual(expect.objectContaining({minHeight: variables.textInputAutoGrowMaxHeight + 274}));
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: variables.textInputAutoGrowMaxHeight + 274, width: 300}}});

        // Then the input stays at the fixed cap
        await waitFor(() => expect(screen.getByTestId('slot-minimum-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
        const measurementCount = mockMeasureContent.mock.calls.length;

        // When the error goes away again
        contentBelowInputHeight = 250;
        fireEvent(content, 'layout', {nativeEvent: {layout: {height: variables.textInputAutoGrowMaxHeight + 250, width: 300}}});

        // Then the slot follows the content down, so no empty space is left under it, without measuring again: a measurement renders the input at one row
        // for a frame on native
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(ScrollView).props.style)).toEqual(expect.objectContaining({minHeight: variables.textInputAutoGrowMaxHeight + 250}));
        expect(mockMeasureContent).toHaveBeenCalledTimes(measurementCount);
    });

    it('keeps the fixed cap in a slot held at its minimum, so a value pasted into an empty input does not fill the slot', async () => {
        // Given an empty input, one row tall whatever its cap, above 250px of content in a 300px slot
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(Math.min(renderedMaxAutoGrowHeight, variables.componentSizeLarge) + 250);
        });
        render(
            <AutoGrowHeightInputContainer shouldKeepMinimumHeight>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="held-slot-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 300, width: 300}}});
        await waitFor(() => expect(screen.getByTestId('held-slot-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(ScrollView).props.style)).toEqual(expect.objectContaining({minHeight: variables.componentSizeLarge + 250}));

        // When the slot grows to that minimum, so the content fits it exactly
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: variables.componentSizeLarge + 250, width: 300}}});

        // Then the input keeps the fixed cap instead of the whole slot, because a long paste would otherwise fill the slot for a frame and the page would
        // scroll after the caret
        await waitFor(() => expect(screen.getByTestId('held-slot-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
    });

    it('does not hold a slot minimum when the form does not keep one', async () => {
        // Given the same crowded slot in a form that lets the slot follow its parent
        let renderedMaxAutoGrowHeight: number = variables.textInputAutoGrowMaxHeight;
        mockMeasureContent.mockImplementation((_content, callback) => {
            callback(renderedMaxAutoGrowHeight + 250);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => {
                    renderedMaxAutoGrowHeight = maxAutoGrowHeight;
                    return (
                        <View
                            testID="no-slot-minimum-height"
                            accessibilityLabel={String(maxAutoGrowHeight)}
                        />
                    );
                }}
            </AutoGrowHeightInputContainer>,
        );

        // When the slot is measured
        fireEvent(screen.UNSAFE_getByType(ScrollView), 'layout', {nativeEvent: {layout: {height: 300, width: 300}}});

        // Then the input still keeps the fixed cap, but the slot gets no minimum height, because nothing in that form would scroll to reveal the rest
        await waitFor(() => expect(screen.getByTestId('no-slot-minimum-height').props.accessibilityLabel).toBe(String(variables.textInputAutoGrowMaxHeight)));
        expect(StyleSheet.flatten(screen.UNSAFE_getByType(ScrollView).props.style)).not.toHaveProperty('minHeight');
    });

    it('ignores a pending callback after a newer measurement starts', async () => {
        // Given a measurement whose callback has not arrived yet
        const measurementCallbacks: Array<(contentHeight: number) => void> = [];
        mockMeasureContent.mockImplementation((_content, callback) => {
            measurementCallbacks.push(callback);
        });
        render(
            <AutoGrowHeightInputContainer>
                {(maxAutoGrowHeight) => (
                    <View
                        testID="dependency-height"
                        accessibilityLabel={String(maxAutoGrowHeight)}
                    />
                )}
            </AutoGrowHeightInputContainer>,
        );
        const container = screen.UNSAFE_getByType(ScrollView);
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 420, width: 300}}});
        await waitFor(() => expect(measurementCallbacks).toHaveLength(1));

        // When a width change starts a newer measurement before the first callback arrives
        fireEvent(container, 'layout', {nativeEvent: {layout: {height: 420, width: 320}}});
        await waitFor(() => expect(measurementCallbacks).toHaveLength(2));

        // Then the stale callback cannot shrink the cap, because it measured a layout that no longer exists. Acting on it would start a probe and drop the cap to one row.
        act(() => measurementCallbacks[0](444));
        expect(screen.getByTestId('dependency-height').props.accessibilityLabel).toBe('420');

        // And the current callback still settles the measurement
        act(() => measurementCallbacks[1](420));
        expect(screen.getByTestId('dependency-height').props.accessibilityLabel).toBe('420');
    });
});
