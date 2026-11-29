import {fireEvent, render} from '@testing-library/react-native';

import AccountSwitcherSkeletonView from '@components/AccountSwitcherSkeletonView';
import ComposeProviders from '@components/ComposeProviders';
import SkeletonLoader from '@components/SkeletonLoader';
import ThemeProvider from '@components/ThemeProvider';
import ThemeStylesProvider from '@components/ThemeStylesContextProvider';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import createThemeStyles from '@src/styles';
import {defaultTheme} from '@src/styles/theme';
import createStyleUtils from '@src/styles/utils';

import React from 'react';
import {View} from 'react-native';

const styles = createThemeStyles(defaultTheme);
const {getAvatarSize} = createStyleUtils(defaultTheme, styles);

function ThemeProviderWithLight({children}: {children: React.ReactNode}) {
    return <ThemeProvider theme="light">{children}</ThemeProvider>;
}

function getHeight(style: unknown): number | undefined {
    if (typeof style !== 'object' || style === null || !('height' in style)) {
        return undefined;
    }

    const {height} = style;
    return typeof height === 'number' ? height : undefined;
}

/**
 * Renders the stacked skeleton without a `width`, which is the branch that reserves the final height in a plain
 * `View` while it waits to be measured. Returns that reserved height.
 */
function getReservedStackedHeight(shouldShowSwitchButton: boolean): number {
    const {toJSON} = render(
        <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider]}>
            <AccountSwitcherSkeletonView
                shouldAnimate={false}
                avatarSize={CONST.AVATAR_SIZE.XXXX_LARGE}
                shouldStackHeader
                shouldShowSwitchButton={shouldShowSwitchButton}
            />
        </ComposeProviders>,
    );

    const tree = toJSON();
    const placeholder = !tree || Array.isArray(tree) ? undefined : tree.children?.at(0);
    const height = typeof placeholder === 'object' ? getHeight(placeholder.props.style) : undefined;

    if (height === undefined) {
        throw new Error('Expected the skeleton to render a height-reserving View');
    }

    return height;
}

/**
 * Renders the stacked skeleton at a fixed `width`, which skips measurement and draws the real shapes.
 * Returns the props of the rect standing in for the "Switch accounts" button.
 */
function getSwitchButtonRectProps(): Record<string, unknown> {
    const view = render(
        <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider]}>
            <AccountSwitcherSkeletonView
                shouldAnimate={false}
                avatarSize={CONST.AVATAR_SIZE.XXXX_LARGE}
                width={320}
                shouldStackHeader
                shouldShowSwitchButton
            />
        </ComposeProviders>,
    );

    const buttonRect = view.UNSAFE_getAllByType(SkeletonLoader.Rect).find((rect) => rect.props.height === variables.componentSizeSmall);

    if (!buttonRect) {
        throw new Error('Expected the skeleton to render a rect at the button height');
    }

    return buttonRect.props as Record<string, unknown>;
}

describe('AccountSwitcherSkeletonView', () => {
    it('reserves the avatar, name and login lines for the stacked layout', () => {
        // Given a stacked header before its width is measured.
        const expectedHeight = getAvatarSize(CONST.AVATAR_SIZE.XXXX_LARGE) + styles.gap3.gap + variables.lineHeightSizeH1 + styles.gap1.gap + variables.lineHeightNormal;
        // When the skeleton reserves its initial space.
        const height = getReservedStackedHeight(false);
        // Then it matches the avatar and both text line boxes.
        expect(height).toBe(expectedHeight);
    });

    it('also reserves the "Switch accounts" button row when the header will render one', () => {
        // Given stacked headers with and without the switch button.
        // When their initial reserved heights are compared.
        const heightWithoutButton = getReservedStackedHeight(false);
        const heightWithButton = getReservedStackedHeight(true);

        // Then the extra space matches the button row and its gap.
        expect(heightWithButton - heightWithoutButton).toBe(styles.gap4.gap + variables.componentSizeSmall);
    });

    it('draws the "Switch accounts" button as a pill rather than an ellipse', () => {
        // Given a measured stacked header with its switch button.
        // When the View button geometry is rendered.
        const {width, height, borderRadius} = getSwitchButtonRectProps();
        // Then its radius is large enough to remain a pill regardless of the chosen token.
        expect(width).toBe(96);
        expect(height).toBe(variables.componentSizeSmall);
        if (typeof height !== 'number') {
            throw new Error('Expected a numeric button height');
        }
        expect(borderRadius).toBeGreaterThanOrEqual(height / 2);
    });

    it('centers stacked geometry after measuring the container', () => {
        // Given an unmeasured stacked header, including the switch button.
        const view = render(
            <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider]}>
                <AccountSwitcherSkeletonView
                    shouldAnimate={false}
                    avatarSize={CONST.AVATAR_SIZE.XXXX_LARGE}
                    shouldStackHeader
                    shouldShowSwitchButton
                />
            </ComposeProviders>,
        );
        // When the container reports its width.
        fireEvent(view.UNSAFE_getAllByType(View)[0], 'layout', {nativeEvent: {layout: {width: 320, height: 240, x: 0, y: 0}}});
        const circle = view.UNSAFE_getByType(SkeletonLoader.Circle);
        const bars = view.UNSAFE_getAllByType(SkeletonLoader.Rect);
        const size = getAvatarSize(CONST.AVATAR_SIZE.XXXX_LARGE);
        const nameLineTop = size + styles.gap3.gap;
        const loginLineTop = nameLineTop + variables.lineHeightSizeH1 + styles.gap1.gap;
        const nameBarY = nameLineTop + (variables.lineHeightSizeH1 - 8) / 2;
        const loginBarY = loginLineTop + (variables.lineHeightNormal - 8) / 2;
        const buttonY = loginLineTop + variables.lineHeightNormal + styles.gap4.gap;
        // Then avatar, text and button retain their centered geometry rather than SVG transforms.
        expect(circle.props).toMatchObject({x: (320 - size) / 2, y: 0, diameter: size});
        expect(bars.find((rect) => rect.props.y === nameBarY && rect.props.height === 8)?.props).toMatchObject({x: (320 - 320 * 0.45) / 2, width: 320 * 0.45});
        expect(bars.find((rect) => rect.props.y === loginBarY && rect.props.height === 8)?.props).toMatchObject({x: (320 - 320 * 0.55) / 2, width: 320 * 0.55});
        expect(bars.find((rect) => rect.props.y === buttonY && rect.props.height === variables.componentSizeSmall)?.props).toMatchObject({x: (320 - 96) / 2, width: 96});
    });

    it('keeps the horizontal avatar and whole-canvas percentage bars aligned', () => {
        // Given a horizontal account header at a fixed width.
        const view = render(
            <ComposeProviders components={[ThemeProviderWithLight, ThemeStylesProvider]}>
                <AccountSwitcherSkeletonView
                    shouldAnimate={false}
                    width={320}
                />
            </ComposeProviders>,
        );
        // When its circle and text bars are rendered.
        const size = getAvatarSize(CONST.AVATAR_SIZE.DEFAULT);
        const bars = view.UNSAFE_getAllByType(SkeletonLoader.Rect);
        // Then the bars keep the original offsets and percentages relative to the entire loader.
        expect(view.UNSAFE_getByType(SkeletonLoader.Circle).props).toMatchObject({x: 0, y: 0, diameter: size});
        expect(bars.find((rect) => rect.props.y === 6 && rect.props.height === 8)?.props).toMatchObject({x: size + styles.gap3.gap, width: '45%'});
        expect(bars.find((rect) => rect.props.y === 26 && rect.props.height === 8)?.props).toMatchObject({x: size + styles.gap3.gap, width: '55%'});
    });
});
