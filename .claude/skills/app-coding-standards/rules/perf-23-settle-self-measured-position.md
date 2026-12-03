---
ruleId: PERF-23
title: A node positioned from its own measured size must settle
---

## [PERF-23] A node positioned from its own measured size must settle

### Reasoning

On native, Yoga rounds every edge of a node to the pixel grid, so the width `onLayout` reports is `round(right edge) - round(left edge)`. For the same content that is one of two neighbouring pixel values, and which one depends on where the node sits between two pixels. When a component stores that width and uses it to set its own `left`, for example to centre itself, a one-pixel change in width moves the node by half a pixel, which can change the width back. A handler that stores every difference then lays the node out again on every frame: the JS thread stays busy while nothing changes on screen. Heights and `top` behave the same way.

### Incorrect

```tsx
function Bubble({anchorX, children}: BubbleProps) {
    const styles = useThemeStyles();
    const [width, setWidth] = useState(0);

    return (
        <View
            style={[styles.pAbsolute, {left: anchorX - width / 2}]}
            // The measured width sets `left`, and `left` can change the measured width
            onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        >
            {children}
        </View>
    );
}
```

### Correct (ignore a change of one device pixel or less)

```tsx
function Bubble({anchorX, children}: BubbleProps) {
    const styles = useThemeStyles();
    const [width, setWidth] = useState(0);

    const storeWidth = (event: LayoutChangeEvent) => {
        const measuredWidth = event.nativeEvent.layout.width;
        // For the same content Yoga reports one of two neighbouring pixel widths, so a one-pixel change is not a real change
        if (Math.abs(PixelRatio.getPixelSizeForLayoutSize(measuredWidth) - PixelRatio.getPixelSizeForLayoutSize(width)) <= 1) {
            return;
        }
        setWidth(measuredWidth);
    };

    return (
        <View
            style={[styles.pAbsolute, {left: anchorX - width / 2}]}
            onLayout={storeWidth}
        >
            {children}
        </View>
    );
}
```

### Correct (apply the offset as a transform)

```tsx
<View
    // A transform does not enter layout, so the measured width cannot depend on it
    style={[styles.pAbsolute, {left: anchorX, transform: [{translateX: -width / 2}]}]}
    onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
>
    {children}
</View>
```

---

### Review Metadata

Flag ONLY when ALL of these are true:

- A measurement of a node's own layout (`onLayout`, `measure`, `measureInWindow`, `measureLayout`) is stored in state or a shared value
- The stored value is used to compute where that same node sits: `left`, `top`, `right`, `bottom` or a margin of the measured node or of one of its ancestors, directly or through a style helper, `useMemo` or `useAnimatedStyle`. A `width` or `height` of the measured node set to its measured value plus an offset counts too
- The handler stores the new value whenever it differs from the last one: an exact `===` or `!==` compare, or no compare at all
- The code runs on native: a shared file, or an `index.native.tsx`, `.ios.tsx` or `.android.tsx` file

**DO NOT flag if:**

- The measured value only sizes or positions other nodes: children of the measured node, siblings, or a separate overlay (measuring a container to size its content, measuring an anchor to place a popover)
- The value reaches the measured node only through `transform` or `opacity`
- The handler ignores a change of one device pixel or less before storing
- The measurement is stored once and later layout events are not stored (a layout effect with an empty dependency array, or a "measured" flag)
- The file is web only
- The value only sets the height or width of a container around the measured content, and nothing positions that container from its own size

**Search Patterns** (hints for reviewers):
- `onLayout`
- `nativeEvent.layout`
- `measureInWindow`
- `useAnimatedStyle`
- `left:`
- `top:`
