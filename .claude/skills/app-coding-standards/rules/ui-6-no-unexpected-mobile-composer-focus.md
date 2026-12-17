---
ruleId: UI-6
title: Avoid unexpected mobile composer focus
---

## [UI-6] Avoid unexpected mobile composer focus

### Reasoning

Opening a report, returning to it, closing an overlay, or bringing the app back from the background should not open the software keyboard on its own. On mobile, the keyboard covers part of the report and moves the content the user was reading. An input can still report itself as focused after the keyboard was dismissed, so a call that explicitly reopens the keyboard can cause this even without a change in focus.

### Incorrect

These examples bypass the report composer's focus checks on mount or request focus on app resume:

```tsx
<Composer autoFocus />;
```

```tsx
useAppFocusEvent(() => {
    composerRef.current?.focus();
});
```

Dropping the second argument in the composer's mount effect also bypasses the guard: the iOS implementation of `updateMultilineInputRange` defaults it to `true` and calls `.focus()`.

```tsx
useEffect(() => {
    updateMultilineInputRange(composerRef.current);
}, []);
```

### Correct

Keep the existing mount conditions in `ComposerWithSuggestions`: `canFocusInputOnScreenFocus()` is false on native and on touch web, and the separate nonempty draft case still checks that the report is focused, modals are hidden, and autofocus is allowed for that route.

```tsx
const shouldAutoFocus = !shouldSkipAutoFocus && (shouldFocusInputOnScreenFocus || !!text) && areAllModalsHidden() && isFocused;

// Inside the component's return:
<Composer autoFocus={!!shouldAutoFocus && !shouldDelayAutoFocus} />;
```

Keep the same autofocus check in the mount effect:

```tsx
updateMultilineInputRange(composerRef.current, !!shouldAutoFocus);
```

Leave the composer alone on ordinary app resume. Keep focus requests tied to interactions that call for typing. For example, `ComposerWithSuggestions` uses `focus(true, undefined, editingState === CONST.REPORT_ACTION_EDIT_MESSAGE_STATE.EDITING)` in `handleEditFocus`, so entering edit mode can request the keyboard even when the composer already has focus.

---

### Review Metadata

Flag ONLY when ALL of these are true:

- The diff adds or broadens a focus or keyboard request (including by removing a guard) for a report message composer on native or mobile web.
- The request can run because the composer mounts or remounts, navigation opens or refocuses the report, the app returns to the foreground, or state changes while the composer stays mounted (for example, a modal closes). Trace the changed prop, call, or guard to the trigger and the composer. For changes inside a registered `ReportActionComposeFocusManager.onComposerFocus` callback, check the existing callers of `ReportActionComposeFocusManager.focus()` for those triggers. A delay or transition callback does not change the trigger.
- The changed path can focus the composer or open the keyboard on one of those triggers alone, without an interaction that calls for typing or a guard that limits it to an intended case. A non-null ref, focused route, or `AppState` becoming `active` only establishes readiness.

**DO NOT flag if:**

- A user explicitly starts or continues text entry (such as tapping the composer or choosing Edit Message), including a focus request deferred as part of that action. A tap that only opens a report does not count.
- The code preserves intentional guarded behavior, such as the existing draft autofocus on report entry or restoring focus to the composer after a user-opened modal with a saved focus target. A draft or a focused input alone is not a reason to reopen the keyboard on app resume.
- The change only records focus state, registers a callback without adding or broadening focus behavior, dismisses the keyboard, or affects accessibility focus without requesting text input. Skip desktop-only paths and cases where the code does not establish that a mobile composer is affected.

**Search Patterns** (hints for reviewers):
- `autoFocus`, `shouldAutoFocus`, `canFocusInputOnScreenFocus`
- `useEffect`, `useFocusEffect`, `navigation.addListener('focus'`, `AppState`, `useAppFocusEvent`, `onModalHide`, `prevIsModalVisible`
- `.focus(`, `ReportActionComposeFocusManager.focus`, `ReportActionComposeFocusManager.onComposerFocus`, `focusComposerWithDelay`, `forceKeyboardIfAlreadyFocused`, `KeyboardController.setFocusTo`, `updateMultilineInputRange`
