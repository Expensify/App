import getTabBarIcon, {
    getAccessoryWidth,
    getTabIcon,
    getTabIconFrame,
    getTabIconsSnapshot,
    subscribeToTabIcons,
} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';
import type {TabIconLayout} from '@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer';

import variables from '@styles/variables';

import SCREENS from '@src/SCREENS';

import waitForBatchedUpdates from '../utils/waitForBatchedUpdates';

// jest/setup.ts mocks the rasterizer for every hook that draws tab icons, and the frame maths needs the real module.
jest.unmock('@libs/Navigation/AppNavigator/Navigators/NativeTabNavigator/tabIconRasterizer');

const mockEncodeToBase64 = jest.fn<Promise<string>, []>();

jest.mock('react-native-skia/lib/module/skia/Skia', () => {
    const canvas = new Proxy({}, {get: () => () => undefined});
    const chainable: unknown = new Proxy(() => chainable, {get: () => () => chainable});
    return {
        Skia: {
            Surface: {
                MakeRaster: () => ({
                    getCanvas: () => canvas,
                    flush: () => {},
                    makeImageSnapshot: () => ({encodeToBase64: mockEncodeToBase64, dispose: () => {}}),
                    dispose: () => {},
                }),
            },
            Path: {MakeFromSVGString: () => chainable},
            PathBuilder: {MakeFromPath: () => chainable},
            ImageFilter: {MakeDilate: () => chainable, MakeErode: () => chainable},
            Paint: () => chainable,
            Color: (color: string) => color,
        },
    };
});

const GLYPH_SIZE = 24;
const ICON_BOX_SIZE = 28;
const ACCESSORY_WIDTH = 16;
const LABEL_GAP = 2;
const LABEL_WIDTH = 30;
const LABEL_HEIGHT = 12;
const SCALE = 1;

const STACKED_LAYOUT: TabIconLayout = {glyphSize: GLYPH_SIZE, iconBoxSize: ICON_BOX_SIZE, direction: 'stacked'};
const INLINE_LAYOUT: TabIconLayout = {glyphSize: GLYPH_SIZE, iconBoxSize: ICON_BOX_SIZE, direction: 'inline'};

describe('getTabIconFrame', () => {
    it('should keep the glyph centered over its label when an accessory widens a stacked icon', () => {
        // Given a stacked tab with a label and an accessory beside its glyph, as the More item of the iOS 26 bar
        const accessoryWidth = ACCESSORY_WIDTH;

        // When its frame is laid out
        const frame = getTabIconFrame(STACKED_LAYOUT, {contentSize: GLYPH_SIZE, accessoryWidth, label: {gap: LABEL_GAP, width: LABEL_WIDTH, height: LABEL_HEIGHT}}, SCALE);

        // Then the canvas makes room for the accessory on both sides, so the glyph stays in the middle of the bar item,
        // centered over the label like every other tab
        expect(frame.canvasWidth).toBe(GLYPH_SIZE + 2 * ACCESSORY_WIDTH);
        expect(frame.contentLeft + GLYPH_SIZE / 2).toBe(frame.canvasWidth / 2);
        expect(frame.labelLeft + LABEL_WIDTH / 2).toBe(frame.canvasWidth / 2);
    });

    it('should frame a stacked icon with no accessory as wide as its glyph or label', () => {
        // Given a stacked tab with a label and no accessory, as every item but More, or More over a corner accessory
        const accessoryWidth = 0;

        // When its frame is laid out
        const frame = getTabIconFrame(STACKED_LAYOUT, {contentSize: GLYPH_SIZE, accessoryWidth, label: {gap: LABEL_GAP, width: LABEL_WIDTH, height: LABEL_HEIGHT}}, SCALE);

        // Then the canvas is as wide as the wider of the two, so the icon is not widened for an accessory it does not draw
        expect(frame.canvasWidth).toBe(Math.max(GLYPH_SIZE, LABEL_WIDTH));
    });

    it('should move the label of an inline icon past its accessory', () => {
        // Given an inline tab with a label and an accessory beside its glyph, as the More item in iOS 26 landscape
        const accessoryWidth = ACCESSORY_WIDTH;

        // When its frame is laid out
        const frame = getTabIconFrame(INLINE_LAYOUT, {contentSize: GLYPH_SIZE, accessoryWidth, label: {gap: LABEL_GAP, width: LABEL_WIDTH, height: LABEL_HEIGHT}}, SCALE);

        // Then the glyph keeps the box every tab gives it and the label starts after the accessory, so the two never overlap
        expect(frame.contentLeft).toBe((ICON_BOX_SIZE - GLYPH_SIZE) / 2);
        expect(frame.labelLeft).toBe(ICON_BOX_SIZE + ACCESSORY_WIDTH + LABEL_GAP);
        expect(frame.canvasWidth).toBe(ICON_BOX_SIZE + ACCESSORY_WIDTH + LABEL_GAP + LABEL_WIDTH);
    });

    it('should widen an inline icon with no label by its accessory alone', () => {
        // Given an inline tab with no label and an accessory beside its glyph
        const accessoryWidth = ACCESSORY_WIDTH;

        // When its frame is laid out
        const frame = getTabIconFrame(INLINE_LAYOUT, {contentSize: GLYPH_SIZE, accessoryWidth}, SCALE);

        // Then the canvas holds the glyph and the accessory only, with no room left for a label gap
        expect(frame.canvasWidth).toBe(GLYPH_SIZE + ACCESSORY_WIDTH);
    });

    it('should frame an icon with its accessory at the pill edge as wide as the pill', () => {
        // Given the Android More item, whose chevron sits at the right edge of a pill wider than the glyph, with no label
        const pillWidth = variables.androidNativeTabBarActiveIndicatorWidth;
        const layout: TabIconLayout = {glyphSize: GLYPH_SIZE, iconBoxSize: GLYPH_SIZE, direction: 'stacked', accessoryPlacement: 'pillEdge', pillWidth};

        // When its frame is laid out
        const frame = getTabIconFrame(layout, {contentSize: GLYPH_SIZE, accessoryWidth: getAccessoryWidth(layout, GLYPH_SIZE, SCALE)}, SCALE);

        // Then the icon spans the pill with the glyph in its middle, so the glyph stays where every other item draws its own
        expect(frame.canvasWidth).toBe(pillWidth);
        expect(frame.contentLeft + GLYPH_SIZE / 2).toBe(pillWidth / 2);
    });
});

describe('getTabBarIcon', () => {
    const readIconSources = (tabBarIcon: ReturnType<typeof getTabBarIcon>) =>
        [false, true].map((focused) => {
            const icon = typeof tabBarIcon === 'function' ? tabBarIcon({focused}) : undefined;
            return icon?.type === 'image' ? icon.source : undefined;
        });
    const drawHomeIcon = (dotColor?: string) =>
        getTabBarIcon(getTabIconsSnapshot(), SCREENS.HOME, STACKED_LAYOUT, (isSelected) => ({name: SCREENS.HOME, color: isSelected ? '#ffffff' : '#888888', dotColor}));

    it('should keep the icons of a tab until both of its new ones are drawn', async () => {
        // Given a Home tab whose two icons are drawn, which Skia only finishes asynchronously
        const listener = jest.fn();
        const unsubscribe = subscribeToTabIcons(listener);
        mockEncodeToBase64.mockResolvedValue('plain');
        expect(drawHomeIcon()).toBeUndefined();
        await waitForBatchedUpdates();
        expect(listener).toHaveBeenCalledTimes(1);
        const plainIcons = readIconSources(drawHomeIcon());
        expect(plainIcons).toEqual([expect.objectContaining({uri: 'data:image/png;base64,plain'}), expect.objectContaining({uri: 'data:image/png;base64,plain'})]);

        // When a status dot appears, and only one of the two new icons is encoded
        const finishEncoding: Array<(base64: string) => void> = [];
        mockEncodeToBase64.mockImplementation(
            () =>
                new Promise((resolve) => {
                    finishEncoding.push(resolve);
                }),
        );
        expect(readIconSources(drawHomeIcon('#ff0000'))).toEqual(plainIcons);
        finishEncoding.at(0)?.('dotted');
        await waitForBatchedUpdates();

        // Then the tab still shows its old icons rather than a blank or a mismatched pair
        expect(listener).toHaveBeenCalledTimes(1);
        expect(readIconSources(drawHomeIcon('#ff0000'))).toEqual(plainIcons);

        // And once the second one is encoded, both change in a single update, without being drawn again
        finishEncoding.at(1)?.('dotted');
        await waitForBatchedUpdates();
        expect(listener).toHaveBeenCalledTimes(2);
        expect(readIconSources(drawHomeIcon('#ff0000'))).toEqual([
            expect.objectContaining({uri: 'data:image/png;base64,dotted'}),
            expect.objectContaining({uri: 'data:image/png;base64,dotted'}),
        ]);
        expect(finishEncoding).toHaveLength(2);
        unsubscribe();
    });

    it('should keep the icons of a tab when its new ones cannot be drawn', async () => {
        // Given a Home tab whose two icons are drawn
        mockEncodeToBase64.mockReset();
        mockEncodeToBase64.mockResolvedValue('plain');
        drawHomeIcon('#aaaaaa');
        await waitForBatchedUpdates();
        const plainIcons = readIconSources(drawHomeIcon('#aaaaaa'));
        expect(plainIcons).toEqual([expect.objectContaining({uri: 'data:image/png;base64,plain'}), expect.objectContaining({uri: 'data:image/png;base64,plain'})]);

        // When its status dot changes and Skia can encode only one of the two new icons
        mockEncodeToBase64.mockRejectedValueOnce(new Error('Could not encode the image'));
        drawHomeIcon('#bbbbbb');
        await waitForBatchedUpdates();

        // Then the tab keeps its old icons, because on iOS 26 the label is part of them and a blank tab could not be read
        expect(readIconSources(drawHomeIcon('#bbbbbb'))).toEqual(plainIcons);
    });

    it('should redraw a tab without blanking it after the cache limit drops its icons', async () => {
        // Given a Home tab whose two icons are drawn
        mockEncodeToBase64.mockReset();
        mockEncodeToBase64.mockResolvedValue('first');
        drawHomeIcon('#cccccc');
        await waitForBatchedUpdates();
        const firstIcons = readIconSources(drawHomeIcon('#cccccc'));
        expect(firstIcons).toEqual([expect.objectContaining({uri: 'data:image/png;base64,first'}), expect.objectContaining({uri: 'data:image/png;base64,first'})]);

        // When enough other icons are drawn to pass the limit of 128, which drops the earlier ones
        for (let index = 0; index < 128; index++) {
            getTabIcon(getTabIconsSnapshot(), STACKED_LAYOUT, {name: SCREENS.INSIGHTS, color: `limit-${index}`});
        }
        await waitForBatchedUpdates();
        mockEncodeToBase64.mockClear();
        mockEncodeToBase64.mockResolvedValue('second');

        // Then the tab still shows its icons while they are drawn again, and gets the new ones once they are ready
        expect(readIconSources(drawHomeIcon('#cccccc'))).toEqual(firstIcons);
        await waitForBatchedUpdates();
        expect(mockEncodeToBase64).toHaveBeenCalledTimes(2);
        expect(readIconSources(drawHomeIcon('#cccccc'))).toEqual([
            expect.objectContaining({uri: 'data:image/png;base64,second'}),
            expect.objectContaining({uri: 'data:image/png;base64,second'}),
        ]);
    });

    it('should not draw a failed icon again on every render', async () => {
        // Given an icon Skia cannot encode
        mockEncodeToBase64.mockReset();
        mockEncodeToBase64.mockRejectedValue(new Error('Could not encode the image'));
        const drawIcon = () => getTabIcon(getTabIconsSnapshot(), STACKED_LAYOUT, {name: SCREENS.INSIGHTS, color: '#123456'});
        drawIcon();
        await waitForBatchedUpdates();

        // When the component that asked for it renders again
        const icon = drawIcon();
        await waitForBatchedUpdates();

        // Then it gets no icon and Skia is not asked again, which would render the component in a loop
        expect(icon).toBeUndefined();
        expect(mockEncodeToBase64).toHaveBeenCalledTimes(1);
    });
});
