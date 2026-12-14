import {fireEvent, render, screen, within} from '@testing-library/react-native';

import OptionsListSkeletonView from '@components/OptionsListSkeletonView';
import SkeletonViewLines from '@components/ReportActionsSkeletonView/SkeletonViewLines';
import ScreenVisibilityProvider from '@components/ScreenWrapper/ScreenVisibilityProvider';
import Skeleton from '@components/Skeleton';
import {getSkeletonRadius, resolveSkeletonDimension} from '@components/Skeleton/geometry';
import ItemListSkeletonView from '@components/Skeletons/ItemListSkeletonView';
import SearchFiltersSkeleton from '@components/Skeletons/SearchFiltersSkeleton';
import SkeletonTextLine from '@components/Skeletons/SkeletonTextLine';

import Accessibility from '@libs/Accessibility';

import {lineHeightScale} from '@styles/typography';

import React from 'react';
import {StyleSheet, View} from 'react-native';

jest.mock('@hooks/useThemeStyles', () => () => ({
    pAbsolute: {position: 'absolute'},
    pRelative: {position: 'relative'},
    overflowHidden: {overflow: 'hidden'},
    w100: {width: '100%'},
    mr5: {marginRight: 20},
    flex1: {flex: 1},
    pointerEventsNone: {pointerEvents: 'none'},
}));
jest.mock('@hooks/useTheme', () => () => ({skeletonLHNIn: '#111111', skeletonLHNOut: '#333333', hoverComponentBG: '#444444', buttonHoveredBG: '#555555'}));
jest.mock('@libs/Accessibility', () => ({useReducedMotion: jest.fn(() => false)}));

const DEFAULT_WINDOW_HEIGHT = 1000;
let mockWindowHeight = DEFAULT_WINDOW_HEIGHT;
jest.mock('@hooks/useWindowDimensions', () => () => ({windowWidth: 400, windowHeight: mockWindowHeight}));

const palette = {backgroundColor: '#111111', foregroundColor: '#333333'};

function getStyle(testID: string): unknown {
    const style: unknown = StyleSheet.flatten(screen.getByTestId(testID, {includeHiddenElements: true}).props.style);
    return style;
}

function Shapes() {
    return (
        <>
            <Skeleton.Rect
                testID="bar"
                x={72}
                y={12.5}
                width="100%"
                height={8}
            />
            <Skeleton.Circle
                testID="circle"
                x={8}
                y={4}
                diameter={40}
            />
        </>
    );
}

describe('Skeleton', () => {
    beforeEach(() => jest.mocked(Accessibility.useReducedMotion).mockReturnValue(false));

    it('pauses a hidden foreground and resumes the same layer when visible', () => {
        // Given an initially hidden screen with an eligible animation.
        const loader = (isVisible: boolean) => (
            <ScreenVisibilityProvider isVisible={isVisible}>
                <Skeleton
                    {...palette}
                    height={64}
                    testID="loader"
                >
                    <Shapes />
                </Skeleton>
            </ScreenVisibilityProvider>
        );
        const view = render(loader(false));
        const foreground = screen.getByTestId('loader-pulse', {includeHiddenElements: true});
        expect(getStyle('loader-pulse')).toMatchObject({animationPlayState: 'paused'});
        // When the same screen is revealed, covered and revealed again.
        view.rerender(loader(true));
        expect(getStyle('loader-pulse')).toMatchObject({animationPlayState: 'running'});
        view.rerender(loader(false));
        expect(getStyle('loader-pulse')).toMatchObject({animationPlayState: 'paused'});
        view.rerender(loader(true));
        // Then resuming does not remount the foreground or discard its animation timeline.
        expect(getStyle('loader-pulse')).toMatchObject({animationPlayState: 'running'});
        expect(screen.getByTestId('loader-pulse', {includeHiddenElements: true})).toBe(foreground);
    });

    it('preserves whole-canvas percentages, fractional offsets, clipping and corner radii', () => {
        // Given shapes that extend beyond the canvas after translation.
        render(
            <Skeleton
                {...palette}
                width={200}
                height={64}
                testID="loader"
            >
                <Shapes />
            </Skeleton>,
        );
        // When resolving their View geometry.
        const bar = getStyle('bar');
        // Then percentages do not shrink to the remaining width, and clipping stays explicit.
        expect(bar).toMatchObject({left: 72, top: 12.5, width: '100%', height: 8, borderRadius: 2, overflow: 'hidden'});
        expect(getStyle('circle')).toMatchObject({left: 8, top: 4, width: 40, height: 40, borderRadius: 20});
        expect(getStyle('loader')).toMatchObject({overflow: 'hidden', height: 64});
    });

    it('keeps shape dimensions responsive when styles override the declared canvas width', () => {
        // Given a canvas whose actual width is changed by its caller's style.
        render(
            <Skeleton
                {...palette}
                testID="loader"
                width={200}
                height={64}
                style={{width: 150}}
            >
                <Shapes />
            </Skeleton>,
        );
        // When the caller's style overrides the canvas, without any measurement.
        const canvas = getStyle('loader');
        // Then shapes remain responsive to the overridden viewport.
        expect(getStyle('bar')).toMatchObject({width: '100%'});
        expect(canvas).toMatchObject({width: 150});
    });

    it('removes animation immediately for static mode and live reduced-motion changes', () => {
        // Given an animated loader with a non-default speed.
        const loader = (shouldAnimate: boolean) => (
            <Skeleton
                {...palette}
                shouldAnimate={shouldAnimate}
                speed={3}
                width={200}
                height={64}
                testID="loader"
            >
                <Shapes />
            </Skeleton>
        );
        const view = render(loader(true));
        expect(getStyle('loader-pulse')).toMatchObject({animationDuration: 3000});
        // When disabled by the caller, and then by the accessibility setting.
        view.rerender(loader(false));
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
        view.rerender(loader(true));
        jest.mocked(Accessibility.useReducedMotion).mockReturnValue(true);
        view.rerender(loader(true));
        // Then shapes retain their base color without an animated foreground layer.
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
        expect(getStyle('bar')).toMatchObject({backgroundColor: palette.backgroundColor});
    });

    it('fades a foreground shape group rather than the entire canvas', () => {
        // Given the pulse loader with two shapes.
        render(
            <Skeleton
                {...palette}
                width={200}
                height={64}
                testID="loader"
            >
                <Shapes />
            </Skeleton>,
        );
        // When it renders both color layers.
        const pulseStyle = getStyle('loader-pulse');
        const foregroundShapes = within(screen.getByTestId('loader-pulse', {includeHiddenElements: true})).UNSAFE_getAllByType(Skeleton.Rect);
        // Then only the foreground group animates and shape identifiers remain unique.
        expect(screen.getAllByTestId('bar', {includeHiddenElements: true})).toHaveLength(1);
        expect(getStyle('bar')).not.toHaveProperty('animationName');
        expect(getStyle('circle')).not.toHaveProperty('animationName');
        expect(pulseStyle).toMatchObject({animationIterationCount: 'infinite'});
        expect(getStyle('loader')).not.toHaveProperty('animationName');
        expect(getStyle('bar')).toMatchObject({backgroundColor: palette.backgroundColor});
        expect(foregroundShapes).toHaveLength(2);
        for (const shape of foregroundShapes) {
            expect(StyleSheet.flatten(within(shape).UNSAFE_getByType(View).props.style)).toMatchObject({backgroundColor: palette.foregroundColor});
        }
    });

    it.each([0, NaN])('keeps base geometry static when speed is %s', (speed) => {
        // Given a loader with a speed that cannot run an animation.
        render(
            <Skeleton
                {...palette}
                height={64}
                speed={speed}
                testID="loader"
            >
                <Shapes />
            </Skeleton>,
        );
        // When the shapes render.
        const bar = getStyle('bar');
        // Then base geometry stays visible without an animated foreground layer.
        expect(bar).toMatchObject({width: '100%', height: 8, backgroundColor: palette.backgroundColor});
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
    });

    it('renders list callbacks as Views while retaining layout and single-row opacity', () => {
        // Given a fixed-count list using the sole geometry callback.
        const onLayout = jest.fn();
        const view = render(
            <ItemListSkeletonView
                fixedNumItems={1}
                gradientOpacityEnabled
                shouldAnimate={false}
                onLayout={onLayout}
                itemViewStyle={{width: 200}}
                renderSkeletonItem={() => <Shapes />}
            />,
        );
        // When the callback's new loader receives its actual layout.
        const loader = view.UNSAFE_getByType(Skeleton);
        // Then row fading never divides by zero and height reservation remains intact.
        expect(StyleSheet.flatten(loader.props.style)).toMatchObject({opacity: 1, minHeight: 64, marginRight: 20});
        expect(screen.getByTestId('bar', {includeHiddenElements: true})).toBeTruthy();
        expect(view.UNSAFE_getAllByType(Skeleton.Rect)).toHaveLength(2);
    });

    it('fills the available list height and forwards the layout callback', () => {
        // Given a View list that derives its row count from available height.
        const onLayout = jest.fn();
        const view = render(
            <ItemListSkeletonView
                shouldAnimate={false}
                onLayout={onLayout}
                renderSkeletonItem={() => <Shapes />}
            />,
        );
        const event = {nativeEvent: {layout: {width: 200, height: 130, x: 0, y: 0}}};
        // When the outer list is measured.
        fireEvent(view.UNSAFE_getAllByType(View)[0], 'layout', event);
        // Then a partial final row is reserved and callers still receive the measurement.
        expect(onLayout).toHaveBeenCalledWith(event);
        expect(screen.getAllByTestId('bar', {includeHiddenElements: true})).toHaveLength(3);
    });

    it('stops adding rows once they fill a parent that grows with its content', () => {
        // Given 100px rows with a 1px bottom border, like the Search row skeleton, in a window tall enough that the cap doesn't apply
        mockWindowHeight = 5000;
        const view = render(
            <ItemListSkeletonView
                shouldAnimate={false}
                itemViewHeight={100}
                itemContainerStyle={{borderBottomWidth: 1}}
                renderSkeletonItem={() => <Shapes />}
            />,
        );
        const list = view.UNSAFE_getAllByType(View)[0];
        fireEvent(list, 'layout', {nativeEvent: {layout: {width: 200, height: 1000, x: 0, y: 0}}});
        const rowCount = screen.getAllByTestId('bar', {includeHiddenElements: true}).length;

        // When a parent like a ScrollView grows to the height of the rows and measures the list again
        fireEvent(list, 'layout', {nativeEvent: {layout: {width: 200, height: rowCount * 100 + rowCount - 1, x: 0, y: 0}}});

        // Then the count stays the same, because the borders are part of the row height
        expect(screen.getAllByTestId('bar', {includeHiddenElements: true})).toHaveLength(rowCount);
        mockWindowHeight = DEFAULT_WINDOW_HEIGHT;
    });

    it('never renders more rows than fit in the window', () => {
        // Given an 800px tall window and 100px rows
        mockWindowHeight = 800;
        const view = render(
            <ItemListSkeletonView
                shouldAnimate={false}
                itemViewHeight={100}
                renderSkeletonItem={() => <Shapes />}
            />,
        );

        // When the list is measured much taller than the window
        fireEvent(view.UNSAFE_getAllByType(View)[0], 'layout', {nativeEvent: {layout: {width: 200, height: 50000, x: 0, y: 0}}});

        // Then it renders only the rows that fit in the window
        expect(screen.getAllByTestId('bar', {includeHiddenElements: true})).toHaveLength(8);
        mockWindowHeight = DEFAULT_WINDOW_HEIGHT;
    });

    it.each([undefined, '100%'] as const)('lays out percentage shapes without measurement with canvas width %s', (width) => {
        // Given a responsive loader with no numeric canvas dimensions.
        const loader = (shouldAnimate: boolean) => (
            <Skeleton
                {...palette}
                width={width}
                height="100%"
                shouldAnimate={shouldAnimate}
                testID="loader"
            >
                <Skeleton.Rect
                    testID="responsive"
                    x={12.5}
                    width="100%"
                    height="50%"
                />
            </Skeleton>
        );
        const view = render(loader(true));
        // When no measurement is available, and then animation is disabled by either mechanism.
        expect(getStyle('responsive')).toMatchObject({left: 12.5, width: '100%', height: '50%'});
        expect(screen.getByTestId('loader-pulse', {includeHiddenElements: true})).toBeTruthy();
        view.rerender(loader(false));
        // Then static geometry never depends on an onLayout callback having fired.
        expect(getStyle('responsive')).toMatchObject({width: '100%', height: '50%'});
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
        jest.mocked(Accessibility.useReducedMotion).mockReturnValue(true);
        view.rerender(loader(true));
        expect(getStyle('responsive')).toMatchObject({width: '100%', height: '50%'});
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
    });

    it.each(['disabled', 'reduced-motion'])('starts pulse after initially %s motion is enabled without a resize', (mode) => {
        // Given a responsive loader with motion initially off.
        jest.mocked(Accessibility.useReducedMotion).mockReturnValue(mode === 'reduced-motion');
        const loader = (shouldAnimate: boolean) => (
            <Skeleton
                {...palette}
                height={64}
                shouldAnimate={shouldAnimate}
                testID="loader"
            >
                <Shapes />
            </Skeleton>
        );
        const view = render(loader(mode !== 'disabled'));
        expect(screen.queryByTestId('loader-pulse', {includeHiddenElements: true})).toBeNull();
        // When motion is enabled without another layout event.
        jest.mocked(Accessibility.useReducedMotion).mockReturnValue(false);
        view.rerender(loader(true));
        // Then pulse starts without waiting for layout and static geometry remains unchanged.
        expect(getStyle('loader-pulse')).toMatchObject({animationIterationCount: 'infinite'});
        expect(getStyle('bar')).toMatchObject({width: '100%'});
    });

    it('preserves base geometry through resize and motion changes', () => {
        // Given mounted geometry inside a responsive loader.
        const loader = (shouldAnimate: boolean, speed = 1.2, width = 200) => (
            <Skeleton
                {...palette}
                height={64}
                shouldAnimate={shouldAnimate}
                speed={speed}
                testID="loader"
                width={width}
            >
                <Shapes />
            </Skeleton>
        );
        const view = render(loader(true));
        const baseShape = screen.getByTestId('bar', {includeHiddenElements: true});
        // When the canvas resizes and motion settings change.
        view.rerender(loader(true, 1.2, 320));
        expect(screen.getByTestId('bar', {includeHiddenElements: true})).toBe(baseShape);
        view.rerender(loader(false));
        view.rerender(loader(true, 3));
        jest.mocked(Accessibility.useReducedMotion).mockReturnValue(true);
        view.rerender(loader(true, 3));
        // Then the base shape remains mounted while the animated foreground comes and goes.
        expect(screen.getByTestId('bar', {includeHiddenElements: true})).toBe(baseShape);
    });

    it('keeps the loader non-interactive and hidden from accessibility', () => {
        // Given caller styles that would otherwise accept pointer events.
        render(
            <Skeleton
                {...palette}
                height={64}
                style={{pointerEvents: 'auto'}}
                testID="loader"
            >
                <Shapes />
            </Skeleton>,
        );
        // When the loader is rendered.
        const bar = screen.getByTestId('bar', {includeHiddenElements: true});
        // Then it neither intercepts interaction nor exposes decorative geometry to accessibility.
        expect(getStyle('loader')).toMatchObject({pointerEvents: 'none'});
        expect(screen.getByTestId('loader', {includeHiddenElements: true})).toHaveProp('aria-hidden', true);
        expect(bar).toBeTruthy();
        expect(screen.queryByTestId('bar')).toBeNull();
    });

    it('renders real options-list geometry with compound circles and percentage bars', () => {
        // Given the real options-list caller rather than a synthetic opt-in callback.
        const view = render(
            <OptionsListSkeletonView
                fixedNumItems={3}
                shouldAnimate={false}
            />,
        );
        // When its row callbacks are rendered by the single View loader path.
        const rectangles = view.UNSAFE_getAllByType(Skeleton.Rect);
        // Then every row uses a circle and View geometry.
        expect(view.UNSAFE_getAllByType(Skeleton)).toHaveLength(3);
        expect(view.UNSAFE_getAllByType(Skeleton.Circle)).toHaveLength(3);
        expect(rectangles[0].props).toMatchObject({x: 20, y: 12, width: 40, height: 40, borderRadius: 20});
        expect(rectangles.filter((rect) => rect.props.y === 38).map((rect): unknown => rect.props.width)).toEqual(['100%', '50%', '25%']);
    });

    it('keeps the chat full-width bar translated and clipped at the canvas edge', () => {
        // Given the real chat skeleton with three lines.
        const view = render(
            <SkeletonViewLines
                numberOfRows={3}
                shouldAnimate={false}
            />,
        );
        // When the loader renders its circle and bars without animation.
        const bar = view.UNSAFE_getAllByType(Skeleton.Rect).find((rect) => rect.props.y === 31);
        const canvas = view.UNSAFE_getAllByType(View)[0];
        // Then 100% remains the whole canvas width before the 72px offset, and overflow is clipped.
        expect(bar?.props).toMatchObject({x: 72, y: 31, width: '100%', height: 8});
        expect(StyleSheet.flatten(canvas.props.style)).toMatchObject({overflow: 'hidden', marginRight: 20});
        expect(view.UNSAFE_getByType(Skeleton.Circle).props).toMatchObject({x: 20, y: 6, diameter: 40});
    });

    it('reserves scrollable space for every filter pill and its independently colored overlay', () => {
        // Given five filter placeholders overlaid with their text bars.
        const view = render(<SearchFiltersSkeleton shouldAnimate={false} />);
        // When both independently colored loaders render their geometry.
        const loaders = view.UNSAFE_getAllByType(Skeleton);
        const pills = within(loaders[0]).UNSAFE_getAllByType(Skeleton.Rect);
        const bars = within(loaders[1]).UNSAFE_getAllByType(Skeleton.Rect);
        const baseCanvas = within(loaders[0]).UNSAFE_getAllByType(View)[0];
        const overlayCanvas = within(loaders[1]).UNSAFE_getAllByType(View)[0];
        const row = view.UNSAFE_getAllByType(View)[0];
        // Then the full 444px row participates in layout instead of painting past an 84px wrapper.
        expect(loaders).toHaveLength(2);
        expect(StyleSheet.flatten(row.props.style)).toMatchObject({width: 444});
        expect(loaders[0].props).toMatchObject({width: 444, height: 28, ...palette});
        expect(StyleSheet.flatten(baseCanvas.props.style)).toMatchObject({width: 444, overflow: 'hidden'});
        expect(StyleSheet.flatten(overlayCanvas.props.style)).toMatchObject({overflow: 'hidden'});
        expect(pills).toHaveLength(5);
        expect(pills.find((rect) => rect.props.x === 360)?.props).toMatchObject({width: 84, height: 28, borderRadius: 14});
        expect(loaders[1].props).toMatchObject({height: 28, backgroundColor: '#444444', foregroundColor: '#555555'});
        expect(bars.find((rect) => rect.props.x === 372)?.props).toMatchObject({y: 10, width: 60, height: 8});
    });

    it.each([
        [0, 84, 0],
        [1, 84, 84],
        [3, 120, 300],
    ])('sizes %s filter pills of width %s as a %s-wide row', (itemCount, width, expectedWidth) => {
        // Given an empty, single-pill, or custom-width filter row.
        const view = render(
            <SearchFiltersSkeleton
                shouldAnimate={false}
                itemCount={itemCount}
                width={width}
            />,
        );
        // When the wrapper and base loader reserve their width.
        const row = view.UNSAFE_getAllByType(View)[0];
        const baseLoader = view.UNSAFE_getAllByType(Skeleton)[0];
        const pills = within(baseLoader).UNSAFE_queryAllByType(Skeleton.Rect);
        // Then pill count and width remain independent of the full scrollable canvas width.
        expect(StyleSheet.flatten(row.props.style)).toMatchObject({width: expectedWidth});
        expect(baseLoader.props.width).toBe(expectedWidth);
        expect(pills).toHaveLength(itemCount);
        for (const pill of pills) {
            expect(pill.props.width).toBe(width);
        }
    });

    it('gives text lines intrinsic canvas width even in a content-sized parent', () => {
        // Given a text placeholder in a parent without a stretching width, such as the Concierge overlay.
        const view = render(
            <SkeletonTextLine
                barWidth={200}
                lineHeight={lineHeightScale.text}
            />,
        );
        // When the loader reserves the line box around its absolute shapes.
        const loader = view.UNSAFE_getByType(Skeleton);
        // Then its width does not collapse and the 12px bar stays vertically centered.
        expect(loader.props).toMatchObject({width: 200, height: lineHeightScale.text});
        expect(view.UNSAFE_getAllByType(Skeleton.Rect)[0].props).toMatchObject({y: (lineHeightScale.text - 12) / 2, width: 200, height: 12});
    });
});

describe('Skeleton geometry', () => {
    it.each([
        [8, 2],
        [9, 4],
        ['50%', 4],
        [NaN, 4],
        [-1, 2],
    ] as const)('uses radius %s → %s for View heights', (height, expectedRadius) => {
        // Given a numeric or percentage bar height, including invalid values.
        // When choosing the shared corner radius.
        const radius = getSkeletonRadius(height);
        // Then the small-bar boundary remains at 8.
        expect(radius).toBe(expectedRadius);
    });

    it.each([
        [8, 8],
        [9, 9],
        ['50%', '50%'],
        [NaN, 0],
        [-8, 0],
    ] as const)('resolves dimension %s → %s without measuring a parent', (dimension, expectedDimension) => {
        // Given a numeric or percentage dimension.
        // When resolving it for a View style.
        const resolved = resolveSkeletonDimension(dimension);
        // Then percentages remain declarative and invalid or negative pixel sizes collapse to zero.
        expect(resolved).toBe(expectedDimension);
    });
});
