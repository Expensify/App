import getNativeAutoGrowHeightInputContainerStyles from '@src/styles/utils/autoGrowHeightInputContainerStyles/index.native';
import type GetAutoGrowHeightInputContainerStyles from '@src/styles/utils/autoGrowHeightInputContainerStyles/types';
import variables from '@src/styles/variables';

// Jest resolves platform files first, so the web file is loaded by its explicit path
const getWebAutoGrowHeightInputContainerStyles = jest.requireActual<{
    default: GetAutoGrowHeightInputContainerStyles;
}>('@src/styles/utils/autoGrowHeightInputContainerStyles/index.ts').default;

describe('getAutoGrowHeightInputContainerStyles', () => {
    it.each([false, true])('starts the native slot at one input row and lets it grow (minimum opted in: %s)', (shouldKeepMinimumHeight) => {
        // Given the iOS and Android slot style, used inside a form scroll view that sizes a `flex: 1` slot from its content
        // When the style is read
        const style = getNativeAutoGrowHeightInputContainerStyles(shouldKeepMinimumHeight);

        // Then it starts from one input row instead of the input's content, so a tall input cannot make the form taller,
        // and it can still grow into free space but never shrink below that row on a short screen
        expect(style).toEqual({
            flexGrow: 1,
            height: variables.componentSizeLarge,
        });
        expect(style).not.toHaveProperty('flex');
        expect(style).not.toHaveProperty('flexShrink');
    });

    it.each([
        [false, undefined],
        [true, variables.componentSizeLarge],
    ])('fills the web form and keeps one input row only when opted in (minimum opted in: %s)', (shouldKeepMinimumHeight, expectedMinimum) => {
        // Given a web form that bounds its content to the viewport, where Search keeps the default slot and editor forms opt into a minimum
        // When the web slot style is read
        const style = getWebAutoGrowHeightInputContainerStyles(shouldKeepMinimumHeight);

        // Then the slot fills its form, and only the opted-in slot keeps one input row on a very short viewport
        expect(style.flex).toBe(1);
        expect(style.minHeight).toBe(expectedMinimum);
    });
});
