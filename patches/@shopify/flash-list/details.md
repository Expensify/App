# `@shopify/flash-list` patches

### [@shopify+flash-list+2.3.2+001+fix-horizontal-height-normalization.patch](@shopify+flash-list+2.3.2+001+fix-horizontal-height-normalization.patch)

- Reason: Fixes height normalization in horizontal FlashList when items change. `LinearLayoutManager.normalizeLayoutHeights` had three issues:
  1. **Screen resize / item shrink**: When items shrink, `tallestItemHeight` was updated prematurely, causing the next cycle to skip re-normalization. Fixed by resetting tallest item tracking when `targetMinHeight === 0` so the next repaint re-detects the tallest item.
  2. **Tallest item removed**: When the tallest item is deleted from the list, all remaining items kept the old `minHeight` forever because no item could pass the `height > minHeight` check. Fixed by detecting when `tallestItem` is no longer in `this.layouts` and resetting tracking with a repaint.
  3. **New smaller item added**: When the tallest item is already tracked, newly added items never got `minHeight` applied because there was no code path to normalize them. Fixed by applying `minHeight`/`height` to any unnormalized items when a tallest item is already tracked.
- Upstream PR/issue: https://github.com/Shopify/flash-list/pull/2096
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/81566

### [@shopify+flash-list+2.3.2+002+skip-layout-when-hidden.patch](@shopify+flash-list+2.3.2+002+skip-layout-when-hidden.patch)

- Reason: Prevents FlashList from losing its render state when a navigation stack hides the parent container with `display: none`. Seven guards in total — two in `RecyclerView` to skip layout processing while hidden, two in `useRecyclerViewController` to make scroll methods safe while hidden, and three in the viewability path to make native scroll events safe before the first layout:
  1. **First `useLayoutEffect`** in `RecyclerView` (measures parent container): After calling `measureParentSize()`, if both width and height are 0, return early before calling `updateLayoutParams()` or updating `containerViewSizeRef`. This preserves the last known valid window size and prevents the layout manager from receiving zero dimensions.
  2. **Second `useLayoutEffect`** in `RecyclerView` (measures individual items): If `containerViewSizeRef.current` is 0x0 (because the first effect bailed out), return early before calling `modifyChildrenLayout()`. This prevents item measurements taken under `display: none` (also 0) from corrupting stored layouts.
  3. **`scrollToIndex`** in `useRecyclerViewController`: When the list is hidden, guards 1/2 leave `layoutManager` undefined. Any `scrollToIndex` call (also reached via `scrollToEnd`, `scrollToItem`, `scrollToTop`) would then throw "LayoutManager is not initialized, window size is unavailable" from `recyclerViewManager.getWindowSize()`. Early-return a resolved Promise when `!recyclerViewManager.hasLayout()` so the call becomes a safe no-op; the list will scroll correctly on its next layout pass.
  4. **`scrollToOffset` RTL+horizontal branch** in `useRecyclerViewController`: Only the `I18nManager.isRTL && horizontal` branch reads `getChildContainerDimensions()` and `getWindowSize()`, both of which throw when `layoutManager` is undefined. Gate the branch on `recyclerViewManager.hasLayout()` so the RTL math is skipped while hidden; the non-RTL / vertical paths are unaffected and continue using the underlying `scrollViewRef.scrollTo()` directly.
  5. **`ViewabilityManager.updateViewableItems`**: A list that first mounts at 0x0 never creates a `layoutManager` (guard 1), so a native scroll event that arrives before the first real layout (for example, iOS adjusting the content inset with no user touch) reaches `RecyclerView`'s `onScroll` → `recordInteraction()` → `updateViewableItems()`. Upstream reads `getWindowSize()` before checking `shouldListenToVisibleIndices`, so even lists with no viewability callbacks threw "LayoutManager is not initialized, window size is unavailable" (Sentry `APP-MHA`). Return early when there are no viewability listeners or `!rvManager.hasLayout()`, before calling `getWindowSize()`. The upstream `!this.shouldListenToVisibleIndices` check after `getWindowSize()` is now redundant but is left untouched for easier rebases; when bumping FlashList, keep this earlier guard or the crash returns.
  6. **`RecyclerViewManager.recordInteraction`**: Return early when `!hasLayout()`. This also keeps `hasInteracted` unset until the list can measure anything, so `viewabilityConfig.waitForInteraction` still works on the next scroll.
  7. **`RecyclerViewManager.computeItemViewability`**: Return early when `!hasLayout()`. Lists with `onViewableItemsChanged` would otherwise throw "LayoutManager is not initialized, visible indices are not unavailable" from `computeVisibleIndices()` on the same scroll event.
  When the container becomes visible again, `onLayout` fires (React Native Web uses ResizeObserver), triggering a re-render with correct dimensions so FlashList resumes normally without re-initialization.
- Files changed: `dist/recyclerview/RecyclerView.js`, `dist/recyclerview/RecyclerViewManager.js`, `dist/recyclerview/hooks/useRecyclerViewController.js`, and `dist/recyclerview/viewability/ViewabilityManager.js`.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/83976 (original), https://github.com/Expensify/App/issues/90756 (scroll-while-hidden follow-up), https://github.com/Expensify/App/issues/104502 (scroll-before-first-layout follow-up)
- PR introducing patch: https://github.com/Expensify/App/pull/84887

### [@shopify+flash-list+2.3.2+003+fix-inverted-scroll-direction-on-web.patch](@shopify+flash-list+2.3.2+003+fix-inverted-scroll-direction-on-web.patch)

- Reason: Fixes inverted scroll direction on web. FlashList uses `scaleY: -1` / `scaleX: -1` CSS transform to visually invert the list, but the browser's native wheel scroll doesn't flip accordingly — scrolling down visually scrolls up and vice versa. This patch adds a `useEffect` in `RecyclerView` that attaches a `wheel` event listener on web when `inverted` is true, intercepting the event, negating the scroll delta, and manually adjusting `scrollTop`/`scrollLeft`. Mirrors the same fix applied in react-native-web's `VirtualizedList`.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/85114

### [@shopify+flash-list+2.3.2+004+fix-inverted-first-item-offset.patch](@shopify+flash-list+2.3.2+004+fix-inverted-first-item-offset.patch)

- Reason: Fixes inverted lists rendering only a few items with white space on scroll. FlashList's `RecyclerView` measures `firstItemOffset` by calling `measureFirstChildLayout` relative to the outer container. When `inverted` is true, the outer container has `scaleY: -1`, which flips the coordinate system — causing the measured y-offset to equal the container height instead of 0. This makes all scroll offsets negative after adjustment (`adjustedOffset = scrollOffset - firstItemOffset`), so the viewport thinks it's in negative space where no items exist. Only items caught by the draw-distance buffer render. The fix forces `firstItemOffset` to 0 for inverted lists, since the transform already handles visual inversion.
- Upstream PR/issue: https://github.com/Shopify/flash-list/pull/2300
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/85114

### [@shopify+flash-list+2.3.2+005+fix-pending-children-blocking-measurements.patch](@shopify+flash-list+2.3.2+005+fix-pending-children-blocking-measurements.patch)

- Reason: Fixes items overlapping on initial load when a list contains nested FlashLists (e.g. a horizontal list inside a chat message). The `RecyclerView` layout measurement `useLayoutEffect` had an early return when `pendingChildIds.size > 0` — while any nested FlashList was still doing its progressive first layout, the parent list skipped ALL measurement processing. This meant newly added items stayed at estimated positions (wrong heights/y-offsets) while being visible (`opacity: 1`), causing overlap. The fix moves the `pendingChildIds` check so that measurements are always collected and processed by the layout manager, but when children are pending, `commitLayout()` is called instead of `setRenderId()`. This updates item positions in `ViewHolderCollection` without triggering a full `RecyclerView` re-render, avoiding the cascading `setState` calls that the original guard was meant to prevent.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/85114

### [@shopify+flash-list+2.3.2+006+fix-inverted-mvcp-android.patch](@shopify+flash-list+2.3.2+006+fix-inverted-mvcp-android.patch)

- Reason: Fixes `maintainVisibleContentPosition` not working on Android for inverted lists when items are prepended (e.g. new messages arriving, or `useFlashListScrollKey` switching from sliced to full data). FlashList's offset correction uses a `ScrollAnchor` component — an invisible absolutely-positioned element whose `top` changes to trigger the native `maintainVisibleContentPosition` on the ScrollView. On Android, where inversion uses `rotate: 180deg` (vs `scaleY: -1` on iOS), this mechanism silently fails: the anchor position changes but the native ScrollView does not adjust its scroll offset. The fix detects the specific case (`inverted && Platform.OS === 'android' && hasDataChanged`) and bypasses `ScrollAnchor` in favor of a deferred `scrollTo` via `requestAnimationFrame`, which fires after the native layout has committed the new content size. Non-inverted lists, iOS, web, and layout-only corrections (no data change) are unaffected and continue using the original code paths.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/85114

### [@shopify+flash-list+2.3.2+007+fix-scroll-anchor-unmount-on-ios.patch](@shopify+flash-list+2.3.2+007+fix-scroll-anchor-unmount-on-ios.patch)

- Reason: Fixes a scroll position reset on iOS when `maintainVisibleContentPosition.disabled` toggles from `true` to `false` (e.g. when `shouldMaintainVisibleContentPosition` changes based on scroll offset). Root cause: `ScrollAnchor` was conditionally rendered based on `shouldMaintainVisibleContentPosition()`. When MVCP was disabled, the anchor unmounted, which made the native Fabric `_firstVisibleView` weak-ref become nil. When MVCP was re-enabled, the anchor remounted at `top: 1,000,000` (its initial position), but `_prevFirstVisibleFrame` was stale at `1,000,000 + X` from the prior anchor instance. `_adjustForMaintainVisibleContentPosition` then computed `deltaY = 0 - (1,000,000 + X)` — a massive negative offset — causing the list to jump to the start. The fix decouples anchor lifetime from the `disabled` flag: `ScrollAnchor` is now always mounted (and `maintainVisibleContentPositionInternal` always non-null) whenever `maintainVisibleContentPosition` prop is defined. The `disabled` flag continues to gate JS-level `scrollBy` corrections in `applyOffsetCorrection` (via `shouldMaintainVisibleContentPosition()`), so the anchor stays in place when MVCP is logically off — the native side always has a live `_firstVisibleView` and a fresh `_prevFirstVisibleFrame` to diff against.
- Files changed: Both `src/recyclerview/RecyclerView.tsx` and `dist/recyclerview/RecyclerView.js`.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/33725
- PR introducing patch: https://github.com/Expensify/App/pull/88923

### [@shopify+flash-list+2.3.2+008+increase-timeout.patch](@shopify+flash-list+2.3.2+008+increase-timeout.patch)

- Reason: Fixes an initial-render scroll jump on iOS for inverted lists using `initialScrollIndex`. The existing 100 ms `pauseOffsetCorrection` window in `applyInitialScrollIndex` wasn't long enough — MVCP resumed before the corrective `scrollToOffset` had settled, exposing the jump. Bumped to 500 ms.
- Files changed: `dist/recyclerview/hooks/useRecyclerViewController.js` only.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/89768
- PR introducing patch: https://github.com/Expensify/App/pull/90218

### [@shopify+flash-list+2.3.2+009+ignore-stale-viewholder-layout.patch](@shopify+flash-list+2.3.2+009+ignore-stale-viewholder-layout.patch)

- Reason: Prevents stale `ViewHolder.onLayout` callbacks from crashing FlashList after the list data/layout table has changed. `validateItemSize` previously read the stored layout with `recyclerViewManager.getLayout(index)`, which throws when the callback's render-time index is no longer present in the layout manager. The patch uses `recyclerViewManager.tryGetLayout(index)` and returns early when the layout is missing, so obsolete measurements are ignored while current indexes continue through the existing width/height comparison.
- Files changed: Both `src/recyclerview/RecyclerView.tsx` and `dist/recyclerview/RecyclerView.js`.
- Upstream PR/issue: https://github.com/Shopify/flash-list/issues/2291
- E/App issue: https://github.com/Expensify/App/issues/89933
- PR introducing patch: https://github.com/Expensify/App/pull/91248

### [@shopify+flash-list+2.3.2+010+fix-web-subpixel-rounding.patch](@shopify+flash-list+2.3.2+010+fix-web-subpixel-rounding.patch)

- Reason: Fixes a "Maximum update depth exceeded" infinite render loop on web (mostly Windows with fractional display scaling). `roundOffPixel` on web was a no-op, so subpixel drift in the child container's `getBoundingClientRect()` width re-triggered `ViewHolderCollection`'s `[fixedContainerSize]` layout effect on every measurement. The patch implements `roundOffPixel` to snap to the device-pixel grid (`Math.round(value * devicePixelRatio) / devicePixelRatio`), matching native `PixelRatio.roundToNearestPixel`. Two measurements that paint the same physical pixel now collapse to the same JS value, breaking the loop.
- Files changed: `dist/recyclerview/utils/measureLayout.web.js` only.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/91584
- Sentry: https://expensify.sentry.io/issues/APP-DQ2
- PR introducing patch: https://github.com/Expensify/App/pull/91799

### [@shopify+flash-list+2.3.2+011+sort-for-natural-DOM-order.patch](@shopify+flash-list+2.3.2+011+sort-for-natural-DOM-order.patch)

- Reason: Fixes scrambled DOM order in virtualized list items on web. FlashList uses `position: absolute` to position items, so visual order is determined by CSS `top`/`left` values rather than DOM order. Due to recycling (reusing ViewHolder components for different data items), the DOM order reflects Map insertion order rather than data index order. This causes three web-specific issues:

  1. **Screen reader reading order**: Assistive technologies follow DOM order, so items are read in a scrambled sequence that doesn't match the visual layout.
  2. **Keyboard Tab navigation**: Tab key follows DOM order, so focus jumps unpredictably between items instead of following the visual top-to-bottom sequence.
  3. **Cross-item text selection**: Selecting text across multiple list items selects them in DOM order rather than visual order, producing garbled selections.

  **How it works:**

  1. **Stable render order during scroll**: Render entries are maintained in a ref (`renderEntriesRef`) that preserves its order across renders. On each render, a reconcile step removes keys that left the render stack and appends new keys. Because FlashList's recycling mutates index values in place on shared object references (`keyInfo.index = newIndex`), the entries in the ref always have current index values without needing updates — only the array order can be stale. This means during normal scrolling, React sees children in the same order and produces zero `insertBefore` calls, avoiding any DOM reordering.

  2. **Deferred sort after scroll** (default `SORT_DELAY_MS` = 1000ms): After scrolling pauses, a single-slot `setTimeout` (armed by `schedulePendingSort`, with the handle held inside `useDeferredCallback`) sorts the ref by data index and triggers a re-render. This is the only moment React reorders DOM nodes via `insertBefore`. The delay gives the browser time to process queued pointer events (hover state cleanup) from CSS position changes before the structural DOM reorder occurs. When the timer fires, it re-checks scroll state via `isScrolling()` — if any scroll is still in progress (a freshly started mousewheel, a continued momentum scroll, etc.), the timer reschedules itself rather than committing, so a long-running scroll never lets a stale timer fire in the middle of motion. The sort uses a separate, sort-only re-render trigger (`bumpSortVersion` from a `useReducer` counter) instead of reusing FlashList's `renderId`, so the sort does not fire lifecycle callbacks (`onCommitLayoutEffect`, `onCommitEffect`) that would cause duplicate `onViewableItemsChanged` or `onEndReached` calls.

  3. **Focus-aware sort triggering**: Tab navigation walks DOM order on web, so an out-of-date order makes the next Tab press land on the wrong row. A `focusin` event listener on the container resolves which logical row received focus by reading a `data-flashlist-index` DOM marker that each `ViewHolder` renders alongside its children, and routes real focus changes to `maybeDoSortOnFocus`. Spurious refocus events caused by recycling and React's mutation-phase selection-preservation are filtered out so they don't trigger a sort cascade — see [viewholder-marker-and-focus-filter.md](viewholder-marker-and-focus-filter.md) for the full filter design. Tab itself doesn't scroll, but tabbing to a row that's outside the viewport makes the browser auto-scroll to bring it into view; that scroll re-renders the list and runs a separate `maybeDoSortOnScroll` callback. The actual synchronous sort during Tab navigation happens in the scroll callback (see #4); the focus callback typically just schedules a deferred sort.

  4. **Two `maybeDoSort` callbacks + programmatic-scroll gating**: The focus path and the scroll path have different decisions to make, so the original single `maybeDoSort` is split into two callbacks that cooperate via a one-shot flag (`shouldSortOnNextFocusRef`):

     - **`maybeDoSortOnScroll`** runs from the effect that fires on `renderStack` / `renderId` changes — i.e. whenever recycling produced a new layout. It arms `shouldSortOnNextFocusRef`, evicts any pending-sort timer (a stale timer from a previous scroll's drain cannot fire mid-motion during rapid arrow-key repeats), then picks one of three branches:
       - *Programmatic scroll queued or in flight* (`isScrollingProgrammatically()` is true): hand off via `runAfterProgrammaticScroll` → `schedulePendingSort`. Once the scroll settles we still wait an additional `SORT_DELAY_MS` for queued pointer/focus events to land before committing. The flag stays armed.
       - *In-motion scroll caused by a recent focus* (`isScrolling()` is true and the last `scroll` event landed within `FOCUS_INDUCED_SCROLL_WINDOW_MS` = 30 ms after the last `focusin`): call `sortItems` synchronously and reset the flag. This is the browser's auto-scroll-into-view from a Tab/focus on an off-viewport row — keeping DOM order synced is critical for the next Tab to land on the right row, even at the cost of perturbing the auto-scroll. **This is the path that does the sync sort during Tab navigation.**
       - *Anything else* (user mousewheel/scrollbar/touch, or a quiet list): schedule the deferred sort. The flag stays armed for the next focusin to consume.

     - **`maybeDoSortOnFocus`** runs from the `focusin` listener. It evicts any pending-sort timer; if `shouldSortOnNextFocusRef` is armed it consumes the flag and commits `sortItems` synchronously; either way it then schedules a fresh deferred sort. In the common Tab → auto-scroll flow, `maybeDoSortOnScroll`'s focus-induced branch has already done the sync sort and reset the flag *before* the next focusin gets here, so the sync-sort path inside this callback is mainly a safety net for scroll-less re-renders and for the programmatic-scroll branch (where the flag was armed but no sync sort fired).

     The deferred-sort timer is provided by `useDeferredCallback`, a small inline hook that wraps a single-slot `setTimeout` with a fire-time `shouldDefer` predicate. When the timer expires it re-checks `isScrolling()` and reschedules itself if a scroll is still in progress, so a long-running scroll never lets a stale timer fire in the middle of motion. The "scroll has truly ended" signal driving the programmatic-defer drain is FlashList's existing `isMomentumEnd`, fired by `VelocityTracker` ~100 ms after the last `scroll` event — distance-independent and naturally overlap-safe (the browser merges overlapping smooth scrolls into one).

  5. **Pre-scroll announcement (`announceProgrammaticScroll`)**: A new public method on `FlashListRef` lets the consumer announce an imminent programmatic scroll *before* `scrollToIndex` is actually called. It flips an "is queued" ref that `isScrollingProgrammatically()` already ORs in, so any sort triggered by an intervening event (notably the `focusin` that fires when the consumer focuses the target row first and only then calls `scrollToIndex`) is correctly held off rather than committing immediately and cancelling the upcoming smooth scroll. The queued flag is handed off to the in-flight ref at `scrollToIndex` entry and finally cleared when the scroll settles, so it cannot get stuck on.

  **Why the deferred approach is necessary:**

  Two distinct web-only hazards make immediate, mid-scroll DOM reordering wrong:

  1. **Hover/pointer state loss**: When recycling moves items to new CSS positions, the browser queues `mouseleave`/`pointerleave` events for elements that are no longer under the pointer. However, if `insertBefore` executes before the browser has processed those queued pointer events, the structural DOM move interferes with the browser's hover tracking — the pending `mouseleave` is effectively lost, and recycled items retain stale hover/tooltip states. Keeping the array order stable during scrolling and only committing after the list goes idle gives the browser time to drain those events before any reorder.

  2. **Smooth-scroll cancellation**: When a list row is focused and a sort commit lands during an in-flight smooth `scrollToIndex`, React's commit-time selection-preservation logic saves and writes back `scrollTop` on every scrollable ancestor of the focused element (including the FlashList scroll container). Per CSSOM, writing `scrollTop` performs an instant scroll, which aborts any in-flight `behavior: 'smooth'` animation on that element — the visible "scroll starts then freezes" symptom on long arrow-key navigations. The programmatic-scroll gating in both `maybeDoSort*` callbacks keeps commits out of the smooth-scroll window, so a `scrollToIndex` animation lands only after it has truly ended (`isMomentumEnd`). Browser auto-scroll-into-view triggered by Tab focusing an off-viewport row is intentionally *not* gated this way (see #4 above) — Tab-navigation correctness takes priority over preserving that auto-scroll's centring.

  **Platform gating:**

  On web: render entries are held in the order-preserving ref, the deferred sort fires after scrolling pauses, the `focusin` listener (filtered via the `data-flashlist-index` marker) routes real focus changes through `maybeDoSortOnFocus`, and `maybeDoSortOnScroll` decides per-render whether to sort synchronously, defer until momentum-end, or defer the standard `SORT_DELAY_MS`. The deferred path itself reschedules until any scroll has settled, via `useDeferredCallback`'s timer-fire `isScrolling()` re-check.
  On non-web: the ref is set to a fresh `Array.from(renderStack.entries())` on every render, preserving original behavior identically. The marker JSX, the focusin listener, and both `maybeDoSort*` callbacks are gated to web only.

- Upstream PR/issue: https://github.com/Shopify/flash-list/issues/1955
- E/App issue: https://github.com/Expensify/App/issues/86126
- PR introducing patch: https://github.com/Expensify/App/pull/85825

### [@shopify+flash-list+2.3.2+012+fix-scrollbar-oscillation-crash.patch](@shopify+flash-list+2.3.2+012+fix-scrollbar-oscillation-crash.patch)

- Reason: Fixes a "Maximum update depth exceeded" (#185) infinite render loop on web with classic (non-overlay) scrollbars — i.e. Windows/Linux Chrome and macOS with "Always show scroll bars".

  A vertical list gets its width from `firstChildViewLayout.width`, the scroll viewport's **client** width, which leaves out the scrollbar. So every time the scrollbar shows or hides, the width changes by about 15px. That relayouts, which changes the content height, which toggles the scrollbar again, and it never settles.

  This only happens on lists that get **shorter as they get narrower**. If narrowing made them taller, the scrollbar would stay put after one toggle and the layout would settle on its own. That matters for how the lock is released below.

  `LinearLayoutManager.updateLayoutParams` sends the measured size through `settleScrollbarOscillation` (web only, since native scrollbars overlay the content). We only call it a flicker when all of these are true, so a real resize is never mistaken for one:

  1. **Two distinct values** in the last 8 rounded size changes. A repeat of the last width does not advance the history, so a nested list that measures each width several times per commit still shows its flips. A width that holds for 8 renders in a row forgets the history, so toggles minutes apart never add up to a lock. A drag passes through many widths, and rounding absorbs subpixel drift.
  2. **At least 3 flips** between them, which is 4 entries since neighbours always differ. One toggle only flips twice. Repeated measurements such as `A,A,A,B,B,B,A,A,A,B` count as `A,B,A,B`.
  3. **A scrollbar-sized gap**, at most 25px. Classic scrollbars are ~15-17px.
  4. **The current frame is on the smaller value**, so we lock to the width that's actually on screen.

  Then we lock `boundedSize` to the smaller value, which already leaves room for the scrollbar, so rows never overflow.

  **Releasing.** Once we lock, the scrollbar disappears and the next frame measures the wider width again. Releasing as soon as we see it doesn't end the loop, it just makes each round slower. So:

  - The **smaller** value keeps the lock.
  - The **larger** value gives the real width back `MAX_LOCK_RELEASE_CYCLES` (1) time, then the lock holds. The counter isn't reset when the same pair locks again, or a flicker would top it up forever.
  - Anything **outside the pair** is a real resize, so release and reset.

  With the lock held, `boundedSize` stops changing, `recomputeLayouts` stops running and the re-renders stop. The trade-off: the flicker usually uses up the one allowed release, so the width stays put until the next real resize. A list that later stops needing a scrollbar keeps about 15px of empty space on the right. Patch 017 releases this stale lock when the footer changes height independently of width, while preserving the guard across parent renders, including recreated JSX.
- Files changed: `dist/recyclerview/layout-managers/LinearLayoutManager.js` only.
- Upstream PR/issue: [Scrollbar-induced layout loop](https://github.com/Shopify/flash-list/issues/2334), [upstream scrollbar oscillation guard](https://github.com/Shopify/flash-list/pull/2361)
- E/App issue: https://github.com/Expensify/App/issues/91584, https://github.com/Expensify/App/issues/92263, https://github.com/Expensify/App/issues/95719
- PR introducing patch: https://github.com/Expensify/App/pull/92520 (hardened for #95719)

### [@shopify+flash-list+2.3.2+013+improve-scroll-key-handling.patch](@shopify+flash-list+2.3.2+013+improve-scroll-key-handling.patch)

- Reason: Adds `viewPosition` support to `initialScrollIndexParams` (0 = start, 0.5 = center, 1 = end — same semantics as `scrollToIndex`'s `viewPosition`). Six changes:
  1. **`applyInitialScrollIndex`** in `useRecyclerViewController.js`: the corrective scroll for `initialScrollIndex` now shifts the target offset by `(containerSize - itemSize) * viewPosition` (clamped to ≥ 0, and skipped while the container is unmeasured), mirroring `scrollToIndex`'s math.
  2. **`applyInitialScrollAdjustment`** in `RecyclerViewManager.js`: the initial render window is anchored with the same `viewPosition` adjustment, so the very first painted frame already renders the items around the centered position — without this, the first frame renders items from the target's raw offset (target at the viewport edge) and visibly jumps once the first corrective scroll lands.
  3. **Bottom crop** in `applyInitialScrollIndex` (`useRecyclerViewController.js`): for inverted vertical lists positioned via `viewPosition`, when the bottom-most visible item is flush against the bottom edge and another item exists underneath it, the offset is nudged up so the current bottom item is cropped by a few pixels — signaling there is more content below.
  4. **`recomputeLayouts` range** in `applyInitialScrollAdjustment` (`RecyclerViewManager.js`): the recompute that precedes reading the target offset is widened from `recomputeLayouts(0, initialScrollIndex)` to `recomputeLayouts(0, this.getDataLength() - 1)`, so every item gets a measured/re-estimated layout before the positioning.
  5. **Deferred re-scroll reads the latest offset** in `applyInitialScrollIndex` (`useRecyclerViewController.js`): the `setTimeout(0)` re-scroll used to close over the `offset` from its own commit. When a later commit recomputed a newer offset before that timeout fired, the stale timeout snapped the list back to the outdated offset — a visible jump. The offset is now stored in `latestInitialScrollOffsetRef` and read at fire-time, so any pending re-scroll targets the current offset instead of a stale one.
  6. **Progressive render covers the drawDistance buffer** in `renderProgressively` (`RecyclerViewManager.js`): with an explicit `initialScrollIndex`, the drawDistance buffer used to mount right after first paint; its measurements re-estimated every still-unmeasured item before the target, which could collapse the content height below the applied scroll offset and make the native ScrollView clamp. Now the progressive-render phase also waits for the buffer around the viewport to be measured, so the layout converges before anything is painted. Applies only to a **positive** `initialScrollIndex`. The `-1` sentinel that the selection lists synthesize for "nothing focused" scrolls nowhere, and index `0` offsets by at most the `ListHeaderComponent` height, so both keep stock progressive render (they used to trip this branch, because `-1 !== undefined`).
- Files changed: `dist/FlashListProps.d.ts`, `dist/recyclerview/hooks/useRecyclerViewController.js`, `dist/recyclerview/RecyclerViewManager.js`.
- Upstream PR/issue: https://github.com/Shopify/flash-list/pull/2318 (for point 4)
- E/App issue: https://github.com/Expensify/App/issues/92152
- PR introducing patch: https://github.com/Expensify/App/pull/93403

### [@shopify+flash-list+2.3.2+014+external-window-size.patch](@shopify+flash-list+2.3.2+014+external-window-size.patch)

- Reason: Adds an **`overrideWindowSize`** prop that lets a list declare its visible window (`{width, height}`) instead of deriving it from `measureParentSize(internalViewRef)`. Needed for an *externally-driven* list — one whose `renderScrollComponent` is a non-scrolling `View` that grows to the full content height and receives synthetic scroll events from a parent scroller. Without this, FlashList measures the outer container (as tall as all content) as its viewport and renders every row, defeating virtualization. The change is minimal: `measureParentSize` is still assigned to `outerViewSize` and used for `containerViewSizeRef` (layout-change detection) and the 0×0 hidden-guard from patch 002; only the `windowSize` fed to `updateLayoutParams` is `overrideWindowSize ?? outerViewSize`. Fully backward compatible — when the prop is unset, `windowSize === outerViewSize` and behavior is byte-identical. Used by `MoneyRequestReportView`'s horizontally-scrollable transaction table (`ExternalScrollFlashListTable`), which windows its rows against the unified list's vertical scroll.
- Files changed: `src/FlashListProps.ts`, `src/recyclerview/RecyclerView.tsx`, `dist/FlashListProps.d.ts`, `dist/recyclerview/RecyclerView.js`.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/91425
- PR introducing patch: https://github.com/Expensify/App/pull/91422

### [@shopify+flash-list+2.3.2+015+mvcp-header-aware.patch](@shopify+flash-list+2.3.2+015+mvcp-header-aware.patch)

- Reason: Makes `maintainVisibleContentPosition` aware of the `ListHeaderComponent`. Item layouts are header-relative, so MVCP was blind to the header in two symmetric ways:
  1. **Header resize was never corrected**: when the header changes height after layout (e.g. a nested virtualized table settling from estimated to measured row heights, ~400px on a 207-row table), every data item shifts on screen but no tracked `x`/`y` changes — the anchored item (e.g. a deep-linked report action positioned via `initialScrollIndex`) drifts out of the viewport with no correction. Fixed by capturing `firstItemOffset` alongside the anchor layout (`firstVisibleItemFirstItemOffset`) and including its delta in the correction diff. On the `ScrollAnchor.scrollBy` path (iOS/Android) the full diff is applied; on the `scrollTo` fallback paths (web, Android inverted) only the layout diff is added, because `getAbsoluteLastScrollOffset()` already reflects the current `firstItemOffset` (the tracker's relative offset only resyncs on scroll events), so the header delta is already embedded in it.
  2. **Wrong anchor while viewing the header**: `computeFirstVisibleIndexForOffsetCorrection` clamps the anchor to `Math.max(0, startIndex)`, so with the viewport over the header it tracked item 0 — possibly far below the fold — and "maintained" that off-screen item's position through data prepends/header growth, yanking the viewport away from the header (report opening at the top visibly jumped down to the chat). Fixed by dropping the anchor (`firstVisibleItemKey = undefined`) whenever the absolute scroll offset is smaller than `firstItemOffset`: the header is the user's visual anchor then, and its top never moves, so the correct correction is none.
  Additionally, `RecyclerView` now observes the header wrapper's `onLayout` (main-axis size only, skipped for inverted lists where `firstItemOffset` is forced to 0) and triggers `recyclerViewContext.layout()` on change. Without this, a header that resizes from a commit inside its own subtree (the nested table settling) never causes the parent list to re-measure `firstItemOffset`, so items keep stale positions and `applyOffsetCorrection` never sees the delta.
  Used by `MoneyRequestReportView`'s horizontally-scrollable transaction table, where the whole table is the unified list's `ListHeaderComponent`: deep links into the report actions below the table now stay anchored while the table settles, and MVCP could be re-enabled for that mode (the `{disabled: true}` workaround is removed).
- Files changed: `src/recyclerview/RecyclerView.tsx`, `src/recyclerview/hooks/useRecyclerViewController.tsx`, `src/recyclerview/hooks/useSecondaryProps.tsx`, and their `dist` counterparts.
- Upstream PR/issue: TBD
- E/App issue: https://github.com/Expensify/App/issues/91425
- PR introducing patch: https://github.com/Expensify/App/pull/91422

### [@shopify+flash-list+2.3.2+016+ignore-stale-viewholder-render-layout.patch](@shopify+flash-list+2.3.2+016+ignore-stale-viewholder-render-layout.patch)

- Reason: Prevents an `index out of bounds, not enough layouts` crash thrown while `ViewHolderCollection` renders. This is the render-path sibling of patch `009`, which only guarded the `validateItemSize` measurement callback. The crash originates in upstream flash-list and reproduces on **every platform** (native crash: `APP-8PG`), not just web. The render stack (`RenderStackManager.keyMap`, returned by `RecyclerViewManager.getRenderStack()`) can hold an entry whose stored `index` exceeds the current `layouts` length when the list `data` shrinks between renders (e.g. deleting a report action, IOU actions being filtered once transactions load, or a Concierge draft being removed). This is a timing gap inside flash-list's own update pipeline: on a data shrink `LayoutManager.modifyLayout` truncates `this.layouts` synchronously (`getLayoutCount()` drops immediately), but the render stack is pruned of the now-out-of-bounds keys only later, when `RenderStackManager.sync()` runs. Any render committed in that gap iterates a `keyMap` still carrying a pre-shrink `index` against the already-shortened `layouts`, so the unguarded `getLayout(index)` wired at `RecyclerView` → `LayoutManager.getLayout` throws. Upstream already guards this same staleness on the measurement path — `modifyLayout` filters stale `layoutInfo` with the comment _"layoutInfo may contain stale indices from ViewHolders that were rendered before the data shrunk"_ — but left the render path unguarded. The patch wires `ViewHolderCollection`'s `getLayout` prop to the bounds-safe `recyclerViewManager.tryGetLayout(index)` and skips (returns `null` for) any render entry whose layout is `undefined`, so a stale index is dropped for that render instead of crashing. Because `keyMap`/`LayoutManager` are shared, platform-agnostic state, the guard applies on both render branches — web's `renderEntriesRef.current.map` and native's `Array.from(renderStack.entries())`. Patch `011` (which introduces web's `renderEntriesRef` copy) only carries the index forward; it is not the source of the stale index.
- Files changed: `src/recyclerview/RecyclerView.tsx`, `src/recyclerview/ViewHolderCollection.tsx`, and their `dist` counterparts (`dist/recyclerview/RecyclerView.js`, `dist/recyclerview/ViewHolderCollection.js`, `dist/recyclerview/ViewHolderCollection.d.ts`).
- Upstream PR/issue: https://github.com/Shopify/flash-list/issues/2440
- E/App issue: https://github.com/Expensify/App/issues/97472
- Sentry: https://expensify.sentry.io/issues/APP-8PG
- PR introducing patch: https://github.com/Expensify/App/pull/98015

### [@shopify+flash-list+2.3.2+017+reset-scrollbar-lock-on-content-change.patch](@shopify+flash-list+2.3.2+017+reset-scrollbar-lock-on-content-change.patch)

- Reason: Patch 012 retained its exhausted release budget after loading content changed. Cells could stay locked to the smaller width even after the scrollbar disappeared, while the header returned to full width.
- Changes: Adds `resetScrollbarOscillation`, which returns true only when an active width lock was released. A vertical web footer reports layout changes; when its height changes at the same width, it attempts to release the lock and requests a new layout pass only if a lock existed. Loading skeleton exit animations can therefore finish before the actual viewport width is measured again.
- Width measurements: The inner bounded-size measuring view reports width changes, since scrollbar visibility can resize it without changing the outer viewport. It compares against the last measured window width, preserving any intentional cell-width lock.
- Files changed: `dist/recyclerview/RecyclerView.js`, `dist/recyclerview/RecyclerViewManager.js`, `dist/recyclerview/RecyclerViewManager.d.ts`, `dist/recyclerview/hooks/useSecondaryProps.js`, `dist/recyclerview/layout-managers/LinearLayoutManager.js`, and `dist/recyclerview/layout-managers/LinearLayoutManager.d.ts`.
- Upstream PR/issue: https://github.com/Shopify/flash-list/issues/2334 (tracks the underlying web scrollbar oscillation addressed by patch 012; this patch releases the stale width lock after content changes).
- E/App issue: https://github.com/Expensify/App/issues/103719
- PR introducing patch: https://github.com/Expensify/App/pull/104066

### [@shopify+flash-list+2.3.2+018+fix-inverted-mvcp-android-page-jump.patch](@shopify+flash-list+2.3.2+018+fix-inverted-mvcp-android-page-jump.patch)

- Reason: Fixes inverted lists on Android jumping by about a page when newer items land after the list opened at `initialScrollIndex` (e.g. a chat opened at the unread marker or at a linked message while newer messages load). Patch `006` keeps the position for those items with a deferred `scrollTo`, and four gaps undid it:
  1. **Skip flag left set by the initial scroll**: `scrollToOffset` sets `skipNextAndroidInvertedCorrection`, so the next data change after a caller's scroll is not corrected. `applyInitialScrollIndex` scrolls through `scrollToOffset` too, so the flag was still set when the first page landed after the initial scroll, and that page was not corrected. The initial scroll now restores the flag to its previous value.
  2. **Stale re-scroll**: the `setTimeout(0)` re-scroll in `applyInitialScrollIndex` could fire after a page landed, cancel that page's correction and scroll back to the offset computed before it. It now does nothing when the data length changed since the offset was computed.
  3. **Clamped scroll**: Android clamps `scrollTo` to the content that is mounted when it runs, so a correction or an initial scroll that runs before the new items are mounted stops at the end of the old content. The target is now kept until the next scroll event, and if that event stops at the end of the content short of the target, the scroll is repeated on the next frame (at most 3 times). `RecyclerView`'s scroll handler passes each event to the new `retryClampedAndroidInvertedScroll` before the `ignoreScrollEvents` check, since that window covers the correction's own scroll event.
  4. **Anchor dropped by an overscroll**: patch `015` drops the anchor while the offset is smaller than `firstItemOffset`, which is always 0 for inverted lists. A fling that reaches the newest item overshoots to a negative offset for a moment, so the anchor was dropped there, and a page that landed before the anchor was taken again was not corrected. The check now counts a negative offset as 0.
  Changes 1, 3 and 4 only run for inverted lists on Android. Change 2 runs on every platform, but it only skips a re-scroll whose offset no longer matches the data.
- Files changed: `dist/recyclerview/RecyclerView.js`, `dist/recyclerview/hooks/useRecyclerViewController.js`, `dist/recyclerview/hooks/useRecyclerViewController.d.ts`
- Upstream PR/issue: N/A, changes 1 and 3 fix the Android fallback added by patch `006`, and change 4 fixes the header check added by patch `015`
- E/App issue: https://github.com/Expensify/App/issues/108656
- PR introducing patch: https://github.com/Expensify/App/pull/108742

### [@shopify+flash-list+2.3.2+019+drop-pending-autoscroll-without-threshold.patch](@shopify+flash-list+2.3.2+019+drop-pending-autoscroll-without-threshold.patch)

- Reason: Lets a list turn `maintainVisibleContentPosition.autoscrollToBottomThreshold` off while an autoscroll is pending. `useBoundDetection` sets `pendingAutoscrollToBottom` while the list is within the threshold of its end, and scrolls to the end on the next data or size change. It only updated that flag while the threshold was `>= 0`, so a list that removed the threshold with the flag set still scrolled to the end once more, and nothing outside FlashList could clear the flag. The report list of an expense report sits at its end (the report's top, as the list is inverted) with the flag set, and has to stop the autoscroll while the keyboard opens for an input in the list: the list shrinks on every frame, its content moves up with the keyboard, and each autoscroll, which runs a frame or more later from JS, threw the content back down. `runAutoScrollToBottomCheck`, the only place that reads the flag, now clears it and returns when there is no threshold. A list that never sets a threshold never has the flag set, so nothing changes for it.
- Files changed: `dist/recyclerview/hooks/useBoundDetection.js`
- Upstream PR/issue: https://github.com/Shopify/flash-list/pull/2466
- E/App issue: https://github.com/Expensify/App/issues/108934
- PR introducing patch: https://github.com/Expensify/App/pull/109435

### [@shopify+flash-list+2.3.2+020+refocus-only-the-item-focused-before-sort.patch](@shopify+flash-list+2.3.2+020+refocus-only-the-item-focused-before-sort.patch)

- Reason: Patch `011` gives focus back to the focused element after a sort moves it with `appendChild`. During a scroll the list can reuse that element for another item before the sort runs, and focusing it again fires its `onFocus`, so the app treats that item as the one the user focused. In Search, pressing an arrow key after scrolling away from the focused row moved the focus many rows away from it.
- Changes: `ViewHolderCollection` records the element that last took focus with the key of the item it showed, from the new `getDataKey` prop (`RecyclerViewManager.getDataKey`, which uses `keyExtractor` and falls back to the index, and returns `null` for an index outside the data). After a sort it doesn't focus that element again if it now shows another item. The element stays blurred, and the app gives focus back when the focused item renders (Search does it with `useSyncFocus`). Comparing keys rather than indexes keeps focus on an item whose index changed because the data around it changed. The sort also no longer takes focus from an element in the list that took it after the sorted one. Focus moving outside the list in that window is still pulled back, as before.
- Refocus by React: React gives focus back to a moved focused element after the commit. A `focusin` that only gives focus back to the recorded element keeps the key it was recorded with. Otherwise React's refocus of a reused element would record the other item, and a later sort would focus it again. Browsers drop focus from a moved element in different ways, so FlashList treats a `focusin` on the recorded element as a refocus in either of two cases:
  - Chromium fires `focusout` for the move, and React's refocus comes in the same task, before its microtasks run. A `focusin` on the element that fired `focusout` in the same task is a refocus.
  - Firefox and Safari drop focus without firing `focusout` (see [the Blink intent to stop firing blur on removal](https://groups.google.com/a/chromium.org/g/blink-dev/c/L1aI9JZTrBs)). A `focusin` with no `relatedTarget`, on an element that hasn't fired `focusout` since it was recorded, is a refocus. A real blur fires `focusout` in every browser, so focus that leaves the element and comes back records the new key.
- Limitation: FlashList can't tell a reused element from one the app moved focus to, for example when the newly focused item renders into the element that held the previously focused one. That element also loses focus after the next sort, and the app has to give it back.
- Files changed: `dist/recyclerview/RecyclerView.js`, `dist/recyclerview/ViewHolderCollection.js`, `dist/recyclerview/ViewHolderCollection.d.ts`
- Upstream PR/issue: N/A, fixes the focus restore added by patch `011`
- E/App issue: https://github.com/Expensify/App/issues/107007
- PR introducing patch: https://github.com/Expensify/App/pull/109241

### [@shopify+flash-list+2.3.2+021+stop-layout-update-loops.patch](@shopify+flash-list+2.3.2+021+stop-layout-update-loops.patch)

- Reason: Ports the upstream `LayoutPassGuard` to stop synchronous layout loops that patch 012 cannot settle, including wider jumps and more than two sizes. After 10 consecutive passes that add no rows, it stops remeasurement and allows one final layout commit. Progressive drawing that adds rows and new data reset the budget; a promise microtask resets it after the synchronous chain yields, even with fake timers. Both recycler re-renders and context layout requests are guarded; a layout request that arrives while the guard is tripped is dropped rather than queued, so a header resize or a nested child finishing in that window waits for the next layout trigger, as upstream does. The existing pending-child handling from patch 005 is preserved.
- Files changed: `dist/recyclerview/RecyclerView.js`, `dist/recyclerview/helpers/LayoutPassGuard.js`, `dist/recyclerview/helpers/LayoutPassGuard.d.ts`, `src/recyclerview/RecyclerView.tsx`, `src/recyclerview/helpers/LayoutPassGuard.ts`.
- Upstream PR/issue: [Layout loop with the same stack](https://github.com/Shopify/flash-list/issues/2573), [LayoutPassGuard implementation](https://github.com/Shopify/flash-list/pull/2574) (ported from `b553f5b28e5e580fdc4259a66ca4f909103d59bd` while the PR was still open, so check what merged before the next bump). Related: [scrollbar-induced layout loop](https://github.com/Shopify/flash-list/issues/2334), [scrollbar oscillation guard](https://github.com/Shopify/flash-list/pull/2361).
- E/App issue: https://github.com/Expensify/App/issues/110060
- PR introducing patch: https://github.com/Expensify/App/pull/111706
