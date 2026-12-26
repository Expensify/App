import Log from '@libs/Log';

import FontUtils from '@styles/utils/FontUtils';
import variables from '@styles/variables';

import type {NativeBottomTabIcon, NativeBottomTabNavigationOptions} from '@react-navigation/bottom-tabs/unstable';
import type {SkCanvas, SkParagraph, SkPath} from 'react-native-skia';

import {PixelRatio} from 'react-native';
// The package root also loads Skia's renderer and views, which the icons don't use, so its native setup is imported on its own.
import 'react-native-skia/lib/module/skia/NativeSetup';
import {Skia} from 'react-native-skia/lib/module/skia/Skia';
import {BlendMode, FillType, FontWeight, ImageFormat, PaintStyle, StrokeJoin, TextAlign} from 'react-native-skia/lib/module/skia/types';

import type {NativeTabGlyph, NativeTabGlyphName} from './NATIVE_TAB_GLYPHS';

import NATIVE_TAB_GLYPHS from './NATIVE_TAB_GLYPHS';

type TabIconLayout = {
    /** Side of a glyph's box. */
    glyphSize: number;
    /** Side of the box that aligns a glyph with its label. */
    iconBoxSize: number;
    /** Whether the label is drawn under the glyph or beside it, as UIKit lays out a tab in landscape. */
    direction: 'stacked' | 'inline';
    /** Transparent space after the label of an inline icon. */
    trailingInset?: number;
    /**
     * Where an accessory glyph goes: beside the glyph, which widens the icon, over the glyph's bottom right corner, for a
     * bar that squeezes a wider icon into a square slot, or at the right edge of the selected pill, for a bar whose pill
     * is wider than the glyph. Defaults to beside.
     */
    accessoryPlacement?: 'beside' | 'corner' | 'pillEdge';
    /** Width of the selected pill, which an icon with its accessory at the pill's edge spans. */
    pillWidth?: number;
};

type TabIconLabel = {
    text: string;
    color: string;
    isBold: boolean;
    fontSize: number;
    /** Gap between the glyph box and the label. */
    gap: number;
    /** Width past which the label is truncated with an ellipsis. Without it, the label is never truncated. */
    maxWidth?: number;
};

type LabelParagraphParams = Pick<TabIconLabel, 'text' | 'isBold' | 'fontSize' | 'maxWidth'> & Partial<Pick<TabIconLabel, 'color'>>;

type MeasuredLabel = {
    paragraph: SkParagraph;
    /** At the wider of its two weights, in canvas pixels. */
    width: number;
    /** At the taller of its two weights, in canvas pixels. */
    height: number;
};

type TabIconAccessory = {
    name: NativeTabGlyphName;
    color: string;
};

type TabIconParams = {
    name: NativeTabGlyphName;
    color: string;
    dotColor?: string;
    label?: TabIconLabel;
    /** A smaller glyph drawn with the main one, where the layout's `accessoryPlacement` says. The main glyph stays centered over its label. */
    accessory?: TabIconAccessory;
    /** Frames the icon as if it had an accessory, so an item that shows one only some of the time keeps its width in the bar. */
    reservesAccessory?: boolean;
};

/** What sets an icon's size. */
type TabIconContent = Pick<TabIconParams, 'accessory' | 'reservesAccessory'> & {
    label?: LabelParagraphParams & Pick<TabIconLabel, 'gap'>;
};

type TabIconMeasureParams = Pick<TabIconParams, 'accessory' | 'reservesAccessory'> & {
    label: Pick<TabIconLabel, 'text' | 'fontSize' | 'gap'>;
};

type TabIconSize = {
    /** Width of the icon, in points. */
    iconWidth: number;
    /** Width the icon keeps however narrow its label gets, in points. */
    minWidth: number;
    /** Width of its label, untruncated, in points. */
    labelWidth: number;
};

/** Side of an accessory glyph's box, relative to the main glyph. */
const ACCESSORY_GLYPH_SCALE = 0.5;

/**
 * Upper bound on cached icons, enough for every tab and every glyph of the More item in both selection states, in both
 * orientations, across a few status and theme changes. Reaching it clears the cache, so every icon is drawn again.
 */
const MAX_CACHED_ICONS = 128;

/** Drawn icons by key, replaced rather than changed in place, so a component that reads them renders again. */
type TabIcons = ReadonlyMap<string, NativeBottomTabIcon | undefined>;

let tabIcons: TabIcons = new Map();
/** Icons waiting for the rest of their batch before they are published. */
const drawnIcons = new Map<string, NativeBottomTabIcon | undefined>();
const iconKeysBeingDrawn = new Set<string>();
const tabIconsListeners = new Set<() => void>();
const lastTabBarIcons = new Map<string, NativeBottomTabNavigationOptions['tabBarIcon']>();
const glyphPathCache = new Map<NativeTabGlyphName, SkPath[]>();
const iconSizeCache = new Map<string, TabIconSize>();

function getGlyphPaths(name: NativeTabGlyphName): SkPath[] {
    const cachedPaths = glyphPathCache.get(name);
    if (cachedPaths) {
        return cachedPaths;
    }
    const paths: SkPath[] = [];
    const glyph: NativeTabGlyph = NATIVE_TAB_GLYPHS[name];
    for (const {d, isEvenOdd} of glyph.paths) {
        const path = Skia.Path.MakeFromSVGString(d);
        // Paths are immutable since react-native-skia 2.15, so the fill type is set on a copy made through a builder.
        paths.push(isEvenOdd ? Skia.PathBuilder.MakeFromPath(path).setFillType(FillType.EvenOdd).detach() : path);
    }
    glyphPathCache.set(name, paths);
    return paths;
}

/** A paragraph rather than a single font, because only a paragraph falls back to a system font for scripts Expensify Neue lacks. */
function makeLabelParagraph({text, color, isBold, fontSize}: Omit<LabelParagraphParams, 'maxWidth'>, scale: number): SkParagraph {
    const paragraph = Skia.ParagraphBuilder.Make({maxLines: 1, textAlign: TextAlign.Left})
        .pushStyle({
            ...(color && {color: Skia.Color(color)}),
            fontFamilies: [FontUtils.fontFamily.single.EXP_NEUE.fontFamily],
            fontSize: fontSize * scale,
            fontStyle: {weight: isBold ? FontWeight.Bold : FontWeight.Normal},
        })
        .addText(text)
        .build();
    paragraph.layout(Number.MAX_SAFE_INTEGER);
    return paragraph;
}

const ELLIPSIS = '…';

/**
 * The longest start of the label that fits its max width in bold, followed by an ellipsis. Cut in the wider weight and
 * shared by both, so the label reads the same whether its tab is selected or not.
 */
function truncateLabelText({text, fontSize, maxWidth}: LabelParagraphParams, scale: number): string {
    if (maxWidth === undefined) {
        return text;
    }
    const fits = (candidate: string) => {
        const paragraph = makeLabelParagraph({text: candidate, isBold: true, fontSize}, scale);
        const width = paragraph.getLongestLine();
        paragraph.dispose();
        return width <= maxWidth * scale;
    };
    if (fits(text)) {
        return text;
    }
    // Code points, so a cut never splits a surrogate pair.
    const characters = Array.from(text);
    let fittingLength = 0;
    let tooLongLength = characters.length;
    while (tooLongLength - fittingLength > 1) {
        const length = Math.floor((fittingLength + tooLongLength) / 2);
        if (fits(`${characters.slice(0, length).join('')}${ELLIPSIS}`)) {
            fittingLength = length;
        } else {
            tooLongLength = length;
        }
    }
    return `${characters.slice(0, fittingLength).join('')}${ELLIPSIS}`;
}

/** The label is bold only when selected, so it is sized for the wider weight and the glyph stays put. */
function measureLabel(label: LabelParagraphParams, scale: number): MeasuredLabel {
    const text = truncateLabelText(label, scale);
    const paragraph = makeLabelParagraph({...label, text}, scale);
    const otherWeightParagraph = makeLabelParagraph({...label, text, isBold: !label.isBold}, scale);
    const width = Math.max(paragraph.getLongestLine(), otherWeightParagraph.getLongestLine());
    const height = Math.max(paragraph.getHeight(), otherWeightParagraph.getHeight());
    otherWeightParagraph.dispose();
    return {paragraph, width, height};
}

/**
 * @param cutout - width of the ring cleared around the glyph's outline, in canvas pixels, so a glyph drawn over another
 * stays readable, as the status dot's cutout does
 */
function drawGlyph(canvas: SkCanvas, name: NativeTabGlyphName, left: number, top: number, size: number, color: string, cutout = 0) {
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    const viewBoxScale = size / NATIVE_TAB_GLYPHS[name].viewBoxSize;
    const paths = getGlyphPaths(name);

    canvas.save();
    canvas.translate(left, top);
    canvas.scale(viewBoxScale, viewBoxScale);
    if (cutout) {
        paint.setBlendMode(BlendMode.Clear);
        paint.setStyle(PaintStyle.Stroke);
        paint.setStrokeJoin(StrokeJoin.Round);
        // The stroke is centered on the outline and drawn in viewBox units, so it is twice the cutout, scaled back.
        paint.setStrokeWidth((2 * cutout) / viewBoxScale);
        for (const path of paths) {
            canvas.drawPath(path, paint);
        }
        paint.setBlendMode(BlendMode.SrcOver);
        paint.setStyle(PaintStyle.Fill);
    }
    paint.setColor(Skia.Color(color));
    for (const path of paths) {
        canvas.drawPath(path, paint);
    }
    canvas.restore();
    paint.dispose();
}

/**
 * Narrowest sliver of the glyph, in points, that survives the status dot's cutout. A cutout that grazes a stroke leaves a
 * wedge thinner than this, which reads as a hairline around the gap.
 */
const DOT_CUTOUT_MIN_SLIVER = 0.5;

function getStatusDotCenter(right: number, top: number, scale: number) {
    const radius = variables.nativeTabIconDotRadius * scale;
    return {centerX: right - radius, centerY: top + radius, radius};
}

/**
 * Opens a layer for everything under the status dot. Restoring it erodes and dilates the layer, which drops the slivers
 * the cutout leaves and keeps every stroke wider than them, so the gap stays a clean ring.
 */
function saveStatusDotCutoutLayer(canvas: SkCanvas, scale: number) {
    const sliverRadius = (DOT_CUTOUT_MIN_SLIVER * scale) / 2;
    const paint = Skia.Paint();
    paint.setImageFilter(Skia.ImageFilter.MakeDilate(sliverRadius, sliverRadius, Skia.ImageFilter.MakeErode(sliverRadius, sliverRadius, null)));
    canvas.saveLayer(paint);
    paint.dispose();
}

/** A cutout rather than a border in the bar's color, because the iOS 26 bar is glass and has no single color. */
function clearStatusDotCutout(canvas: SkCanvas, right: number, top: number, scale: number) {
    const {centerX, centerY, radius} = getStatusDotCenter(right, top, scale);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setBlendMode(BlendMode.Clear);
    canvas.drawCircle(centerX, centerY, radius + variables.nativeTabIconDotCutout * scale, paint);
    paint.dispose();
}

function drawStatusDot(canvas: SkCanvas, right: number, top: number, scale: number, color: string) {
    const {centerX, centerY, radius} = getStatusDotCenter(right, top, scale);
    const paint = Skia.Paint();
    paint.setAntiAlias(true);
    paint.setColor(Skia.Color(color));
    canvas.drawCircle(centerX, centerY, radius, paint);
    paint.dispose();
}

type TabIconFrame = {
    canvasWidth: number;
    /** Width the canvas keeps however narrow its label gets. */
    minCanvasWidth: number;
    canvasHeight: number;
    contentLeft: number;
    contentTop: number;
    labelLeft: number;
    labelTop: number;
};

/** Sizes in canvas pixels. */
type TabIconFrameParams = {
    /** Side of the glyph. */
    contentSize: number;
    /** Width the accessory adds on each side of the glyph. */
    accessoryWidth: number;
    /** Without a label, the icon is framed around its glyph alone. */
    label?: {gap: number; width: number; height: number};
};

/**
 * With a label, every tab gives its glyph the same box, so every label starts at the same place:
 * under that box, or beside it in landscape.
 */
function getTabIconFrame(layout: TabIconLayout, {contentSize, accessoryWidth, label}: TabIconFrameParams, scale: number): TabIconFrame {
    const hasLabel = !!label;
    const labelGap = label?.gap ?? 0;
    const labelWidth = label?.width ?? 0;
    const labelHeight = label?.height ?? 0;
    const boxSize = hasLabel ? Math.max(layout.glyphSize, layout.iconBoxSize) * scale : contentSize;

    if (layout.direction === 'inline') {
        const canvasHeight = Math.ceil(Math.max(boxSize, labelHeight));
        // The label of every tab starts after the glyph's box, so the accessory pushes only its own label further.
        const labelLeft = boxSize + accessoryWidth + labelGap;
        const minCanvasWidth = hasLabel ? labelLeft + (layout.trailingInset ?? 0) * scale : boxSize + accessoryWidth;
        return {
            canvasWidth: Math.ceil(minCanvasWidth + labelWidth),
            minCanvasWidth,
            canvasHeight,
            contentLeft: (boxSize - contentSize) / 2,
            contentTop: (canvasHeight - contentSize) / 2,
            labelLeft,
            labelTop: (canvasHeight - labelHeight) / 2,
        };
    }

    // The canvas grows by the accessory on both sides, so the glyph stays centered over the label and in the bar item.
    const minCanvasWidth = contentSize + 2 * accessoryWidth;
    const canvasWidth = Math.ceil(Math.max(minCanvasWidth, labelWidth));
    const labelTop = (boxSize + layout.glyphSize * scale) / 2 + labelGap;
    const contentTop = (boxSize - contentSize) / 2;
    return {
        canvasWidth,
        minCanvasWidth,
        canvasHeight: Math.ceil(hasLabel ? Math.max(labelTop + labelHeight, contentTop + contentSize) : boxSize),
        contentLeft: (canvasWidth - contentSize) / 2,
        contentTop,
        labelLeft: (canvasWidth - labelWidth) / 2,
        labelTop,
    };
}

/** Width the accessory adds on each side of the glyph, so the glyph stays centered. */
function getAccessoryWidth(layout: TabIconLayout, contentSize: number, scale: number): number {
    switch (layout.accessoryPlacement ?? 'beside') {
        case 'beside':
            return variables.nativeTabIconAccessoryGap * scale + contentSize * ACCESSORY_GLYPH_SCALE;
        case 'pillEdge':
            return Math.max(0, ((layout.pillWidth ?? 0) * scale - contentSize) / 2);
        default:
            return 0;
    }
}

/** Sizes an icon for both drawing and measuring, so the two never disagree. */
function layOutTabIcon(
    layout: TabIconLayout,
    {label, accessory, reservesAccessory}: TabIconContent,
    scale: number,
): {frame: TabIconFrame; contentSize: number; measuredLabel?: MeasuredLabel} {
    const contentSize = layout.glyphSize * scale;
    const measuredLabel = label ? measureLabel(label, scale) : undefined;
    const frame = getTabIconFrame(
        layout,
        {
            contentSize,
            accessoryWidth: accessory || reservesAccessory ? getAccessoryWidth(layout, contentSize, scale) : 0,
            label: label && measuredLabel ? {gap: label.gap * scale, width: measuredLabel.width, height: measuredLabel.height} : undefined,
        },
        scale,
    );
    return {frame, contentSize, measuredLabel};
}

/** Icon and untruncated label widths, measured before drawing so the bar's width can be shared out between icons. */
function measureTabIcon(layout: TabIconLayout, {label, accessory, reservesAccessory}: TabIconMeasureParams): TabIconSize {
    const hasAccessory = !!accessory || !!reservesAccessory;
    // The label's font is fixed per platform, so it is left out of the key.
    const key = [layout.direction, layout.accessoryPlacement, hasAccessory, label.text].join('|');
    const cachedSize = iconSizeCache.get(key);
    if (cachedSize) {
        return cachedSize;
    }
    if (iconSizeCache.size >= MAX_CACHED_ICONS) {
        iconSizeCache.clear();
    }
    const scale = PixelRatio.get();
    // measureLabel sizes both weights, so the starting one doesn't matter.
    const {frame, measuredLabel} = layOutTabIcon(layout, {label: {...label, isBold: false}, reservesAccessory: hasAccessory}, scale);
    measuredLabel?.paragraph.dispose();
    const size = {iconWidth: frame.canvasWidth / scale, minWidth: frame.minCanvasWidth / scale, labelWidth: (measuredLabel?.width ?? 0) / scale};
    iconSizeCache.set(key, size);
    return size;
}

function drawAccessory(
    canvas: SkCanvas,
    accessory: TabIconAccessory,
    placement: NonNullable<TabIconLayout['accessoryPlacement']>,
    contentLeft: number,
    contentTop: number,
    contentSize: number,
    canvasWidth: number,
    scale: number,
) {
    if (placement === 'corner') {
        const accessorySize = contentSize * ACCESSORY_GLYPH_SCALE;
        drawGlyph(
            canvas,
            accessory.name,
            contentLeft + contentSize - accessorySize,
            contentTop + contentSize - accessorySize,
            accessorySize,
            accessory.color,
            variables.nativeTabIconDotCutout * scale,
        );
        return;
    }
    const accessorySize = placement === 'pillEdge' ? variables.nativeTabIconPillEdgeAccessorySize * scale : contentSize * ACCESSORY_GLYPH_SCALE;
    const accessoryLeft =
        placement === 'pillEdge'
            ? canvasWidth - variables.nativeTabIconPillEdgeAccessoryInset * scale - accessorySize
            : contentLeft + contentSize + variables.nativeTabIconAccessoryGap * scale;
    drawGlyph(canvas, accessory.name, accessoryLeft, contentTop + (contentSize - accessorySize) / 2, accessorySize, accessory.color);
}

async function drawTabIcon(layout: TabIconLayout, params: TabIconParams): Promise<NativeBottomTabIcon> {
    const {name, color, dotColor, accessory} = params;
    const scale = PixelRatio.get();
    const accessoryPlacement = layout.accessoryPlacement ?? 'beside';
    const {frame, contentSize, measuredLabel} = layOutTabIcon(layout, params, scale);
    const {canvasWidth, canvasHeight, contentLeft, contentTop, labelLeft, labelTop} = frame;

    const surface = Skia.Surface.MakeRaster(canvasWidth, canvasHeight);
    try {
        const canvas = surface.getCanvas();
        if (dotColor) {
            saveStatusDotCutoutLayer(canvas, scale);
        }
        drawGlyph(canvas, name, contentLeft, contentTop, contentSize, color);
        if (accessory) {
            drawAccessory(canvas, accessory, accessoryPlacement, contentLeft, contentTop, contentSize, canvasWidth, scale);
        }
        if (dotColor) {
            clearStatusDotCutout(canvas, contentLeft + contentSize, contentTop, scale);
            canvas.restore();
            drawStatusDot(canvas, contentLeft + contentSize, contentTop, scale, dotColor);
        }
        if (measuredLabel) {
            const {paragraph, width: labelWidth, height: labelHeight} = measuredLabel;
            // Centers the label in its bold-sized box: horizontally under the icon, vertically beside it.
            const isStacked = layout.direction === 'stacked';
            const centeringOffsetX = isStacked ? (labelWidth - paragraph.getLongestLine()) / 2 : 0;
            const centeringOffsetY = isStacked ? 0 : (labelHeight - paragraph.getHeight()) / 2;
            paragraph.paint(canvas, labelLeft + centeringOffsetX, labelTop + centeringOffsetY);
        }

        surface.flush();
        const snapshot = surface.makeImageSnapshot();
        try {
            const base64 = await snapshot.encodeToBase64(ImageFormat.PNG, 100);
            return {
                type: 'image',
                source: {uri: `data:image/png;base64,${base64}`, width: canvasWidth / scale, height: canvasHeight / scale, scale},
                tinted: false,
            };
        } finally {
            snapshot.dispose();
        }
    } finally {
        measuredLabel?.paragraph.dispose();
        surface.dispose();
    }
}

function getTabIconsSnapshot(): TabIcons {
    return tabIcons;
}

function subscribeToTabIcons(listener: () => void): () => void {
    tabIconsListeners.add(listener);
    return () => {
        tabIconsListeners.delete(listener);
    };
}

function publishDrawnIcons() {
    const keptIcons = tabIcons.size + drawnIcons.size > MAX_CACHED_ICONS ? [] : tabIcons;
    tabIcons = new Map([...keptIcons, ...drawnIcons]);
    drawnIcons.clear();
    for (const listener of tabIconsListeners) {
        listener();
    }
}

async function requestTabIcon(key: string, layout: TabIconLayout, params: TabIconParams) {
    if (tabIcons.has(key) || drawnIcons.has(key) || iconKeysBeingDrawn.has(key)) {
        return;
    }
    iconKeysBeingDrawn.add(key);
    let icon: NativeBottomTabIcon | undefined;
    try {
        icon = await drawTabIcon(layout, params);
    } catch (error: unknown) {
        Log.hmmm('[NativeTabNavigator] Failed to draw a tab icon', {name: params.name, error: error instanceof Error ? error.message : String(error)});
    }
    iconKeysBeingDrawn.delete(key);
    // A failed icon is kept as undefined, so it isn't drawn again on every render.
    drawnIcons.set(key, icon);
    // A theme or language change redraws every icon, so they are published together for the whole bar to change at once.
    if (iconKeysBeingDrawn.size === 0) {
        publishDrawnIcons();
    }
}

function getTabIconKey(layout: TabIconLayout, params: TabIconParams): string {
    const {name, color, dotColor, label, accessory, reservesAccessory} = params;
    // The label's font is fixed per platform, so it is left out of the key.
    return [
        layout.direction,
        name,
        color,
        dotColor,
        label?.text,
        label?.color,
        label?.isBold,
        label?.maxWidth,
        accessory?.name,
        accessory?.color,
        reservesAccessory,
        layout.accessoryPlacement,
    ].join('|');
}

/**
 * Finds a tab icon among the drawn ones, and starts drawing it when it isn't there. Skia encodes images only
 * asynchronously, so a new icon is undefined until `useTabIcons` returns the icons that include it. An icon is reused for
 * as long as everything drawn into it stays the same, so a status, theme or language change redraws only the icons it reaches.
 */
function getTabIcon(icons: TabIcons, layout: TabIconLayout, params: TabIconParams): NativeBottomTabIcon | undefined {
    const key = getTabIconKey(layout, params);
    if (!icons.has(key)) {
        requestTabIcon(key, layout, params);
    }
    return icons.get(key);
}

/**
 * Both selection states as images, given as a function, because React Navigation derives the selected icon only from a
 * function. While either is being drawn, the tab keeps the icons it had, so a status or theme change never blanks it.
 */
function getTabBarIcon(icons: TabIcons, routeName: string, layout: TabIconLayout, getParams: (isSelected: boolean) => TabIconParams): NativeBottomTabNavigationOptions['tabBarIcon'] {
    const inactiveParams = getParams(false);
    const activeParams = getParams(true);
    const inactiveIcon = getTabIcon(icons, layout, inactiveParams);
    const activeIcon = getTabIcon(icons, layout, activeParams);
    if (!icons.has(getTabIconKey(layout, inactiveParams)) || !icons.has(getTabIconKey(layout, activeParams))) {
        return lastTabBarIcons.get(routeName);
    }
    const tabBarIcon: NativeBottomTabNavigationOptions['tabBarIcon'] = inactiveIcon && activeIcon ? ({focused}) => (focused ? activeIcon : inactiveIcon) : undefined;
    lastTabBarIcons.set(routeName, tabBarIcon);
    return tabBarIcon;
}

export default getTabBarIcon;
export {getAccessoryWidth, getTabIcon, getTabIconFrame, getTabIconsSnapshot, measureTabIcon, subscribeToTabIcons};
export type {TabIcons, TabIconLayout, TabIconSize};
