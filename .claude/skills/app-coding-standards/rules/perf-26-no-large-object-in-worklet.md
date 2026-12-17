---
ruleId: PERF-26
title: Don't capture large objects inside worklets
---

## [PERF-26] Don't capture large objects inside worklets

### Reasoning

A worklet captures every outer identifier it reads, whole. Reading `styles.pt3`, `theme.success` or `CONST.ANIMATED_TRANSITION` inside a worklet puts all of `styles`, `theme` or `CONST` into its closure. On native, the UI runtime rebuilds the captured plain objects each time a new worklet instance is created, so every mount of the component pays for every key of those objects. `styles` has more than 5,000 keys and `CONST` more than 11,000. A screen that mounts several such components, for example a form with several text inputs, stalls the UI thread for tens to hundreds of milliseconds on a mid-range Android phone.

Read the value you need outside the worklet instead.

### Incorrect

```tsx
// BAD: captures the whole styles object on every mount
const wrapperStyle = useAnimatedStyle(() => ({
    ...styles.floatingMessageCounterWrapper,
    transform: [{translateY: translateY.get()}],
}));
```

```tsx
// BAD: captures the whole CONST object for one number
const animatedStyle = useAnimatedStyle(() => ({
    top: progress.get() * (displayHeight - CONST.RECEIPT.TRANSLATION_SCAN_LINE_HEIGHT),
}));
```

### Correct

```tsx
// GOOD: static styles go in JSX, the worklet captures only the shared value
const wrapperStyle = useAnimatedStyle(() => ({
    transform: [{translateY: translateY.get()}],
}));

return <Animated.View style={[styles.floatingMessageCounterWrapper, wrapperStyle]} />;
```

```tsx
// GOOD: module constants are read once at module scope
const TRANSLATION_SCAN_LINE_HEIGHT = CONST.RECEIPT.TRANSLATION_SCAN_LINE_HEIGHT;

// GOOD: theme values are read in render scope; the worklet captures two strings
const inactiveTrackColor = theme.icon;
const activeTrackColor = theme.success;
```

---

### Review Metadata

Flag when ALL of these are true:

- The code is inside a worklet: `useAnimatedStyle`, `useAnimatedProps`, `useDerivedValue`, `useAnimatedReaction`, `useAnimatedScrollHandler`, `withTiming` / `withSpring` callbacks, gesture callbacks without `runOnJS: true`, or any function containing `'worklet'`.
- The worklet body reads a property of `styles` (`useThemeStyles()`), `theme` (`useTheme()`), `CONST`, `variables` or `spacing`.
- The file runs on native (not a `.web.*` file).

**DO NOT flag** a local shared value or small object that shares one of these names, or a call to an existing worklet helper on `StyleUtils`. A worklet helper is unpacked once per runtime and then reused, so calling it does not rebuild the object on every mount.

**Fix:** hoist the needed primitive to module scope (`CONST`, `variables`, `spacing`), read it in render scope before the hook (`theme`, `styles`), or compose static styles in JSX. When a worklet helper lives on `styles`, move it to a standalone module-scope `'worklet'` function.
