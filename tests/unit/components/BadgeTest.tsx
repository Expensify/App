import {render} from '@testing-library/react-native';

import Badge from '@components/Badge';

import CONST from '@src/CONST';

import React from 'react';

type CapturedPressableProps = {
    role?: string;
    accessibilityLabel?: string;
    accessible?: boolean;
    style?: (state: {pressed: boolean; hovered: boolean}) => unknown[];
};

/** The outermost host element of a render, without naming the deprecated react-test-renderer types. */
type RenderedElement = ReturnType<typeof render>['root'];

const capturedPressableProps: {current: CapturedPressableProps | null} = {current: null};

jest.mock('@components/Pressable/PressableWithoutFeedback', () => ({
    __esModule: true,
    default: (props: CapturedPressableProps) => {
        capturedPressableProps.current = props;
        return null;
    },
}));
jest.mock('@components/Icon', () => ({__esModule: true, default: () => null}));
// Each style is tagged with its name, so a test can tell which ones a badge applies
jest.mock('@hooks/useThemeStyles', () => ({__esModule: true, default: jest.fn(() => new Proxy({}, {get: (_target, name) => ({styleName: name})}))}));
jest.mock('@hooks/useStyleUtils', () => ({__esModule: true, default: jest.fn(() => new Proxy({}, {get: () => () => ({})}))}));

/** Renders a badge and returns the element wrapping its icon. */
function renderIconContainer(element: React.ReactElement): RenderedElement {
    const iconContainer = render(element).root.children.at(0);
    if (!iconContainer || typeof iconContainer === 'string') {
        throw new Error('Expected the badge to render an icon container');
    }
    return iconContainer;
}

describe('Badge accessibility', () => {
    beforeEach(() => {
        capturedPressableProps.current = null;
    });

    it('does not put an accessible name on the presentational wrapper, so it collapses out of the accessibility tree', () => {
        const wrapper = render(<Badge text="Default" />).root;

        expect(wrapper.props.role).toBe(CONST.ROLE.PRESENTATION);
        expect(wrapper.props['aria-label']).toBeUndefined();
        expect(wrapper.props.accessibilityLabel).toBeUndefined();
    });

    it('hides the icon from assistive tech when the badge has text to name it', () => {
        const iconContainer = renderIconContainer(
            <Badge
                text="Done"
                icon={{}}
            />,
        );

        expect(iconContainer.props['aria-hidden']).toBe(true);
    });

    it('leaves an icon-only badge exposed, since it has no text to name it', () => {
        const iconContainer = renderIconContainer(
            <Badge
                text=""
                icon={{}}
            />,
        );

        expect(iconContainer.props['aria-hidden']).toBeUndefined();
    });

    it('keeps the accessible name on a pressable badge', () => {
        render(
            <Badge
                text="Upgrade"
                pressable
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );

        expect(capturedPressableProps.current?.role).toBe(CONST.ROLE.BUTTON);
        expect(capturedPressableProps.current?.accessibilityLabel).toBe('Upgrade');
    });

    it('lets assistive tech and the keyboard reach a pressable badge', () => {
        // Given a pressable badge, like "Add a name" on the member profile
        render(
            <Badge
                text="Add a name"
                pressable
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />,
        );

        // When it renders
        // Then it is an accessible element, so VoiceOver announces it as a button and Tab reaches it on web
        expect(capturedPressableProps.current?.accessible).not.toBe(false);
    });
});

describe('Badge hover', () => {
    beforeEach(() => {
        capturedPressableProps.current = null;
    });

    /** Renders a pressable badge and returns whether it applies the active style in the given state. */
    function hasActiveStyle(element: React.ReactElement, state: {pressed: boolean; hovered: boolean}): boolean {
        render(element);
        return !!capturedPressableProps.current?.style?.(state).some((style) => !!style && typeof style === 'object' && 'styleName' in style && style.styleName === 'badgeDefaultActive');
    }

    it('highlights a pressable default badge while it is hovered or pressed', () => {
        // Given a pressable badge with the default colors, like "Add a name" on the member profile
        const badge = (
            <Badge
                text="Add a name"
                pressable
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />
        );

        // When it is hovered, pressed, or neither
        // Then it shows the active color only while hovered or pressed, so it reads as clickable
        expect(hasActiveStyle(badge, {pressed: false, hovered: true})).toBe(true);
        expect(hasActiveStyle(badge, {pressed: true, hovered: false})).toBe(true);
        expect(hasActiveStyle(badge, {pressed: false, hovered: false})).toBe(false);
    });

    it('keeps the success colors of a hovered success badge', () => {
        // Given a pressable success badge, which has its own colors
        const badge = (
            <Badge
                text="Done"
                success
                pressable
                sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
            />
        );

        // When it is hovered
        // Then the default active color doesn't replace its success colors
        expect(hasActiveStyle(badge, {pressed: false, hovered: true})).toBe(false);
    });
});
