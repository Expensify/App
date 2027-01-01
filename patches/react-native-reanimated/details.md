# `react-native-reanimated` patches

### [react-native-reanimated+4.8.1+001+apply-keyboard-start-with-its-animation.patch](react-native-reanimated+4.8.1+001+apply-keyboard-start-with-its-animation.patch)

- Reason:
  
    ```
    iOS animates every view update made while it announces that the keyboard is about to move, with the keyboard's own curve. KeyboardAvoidingView with the "translate-with-padding" behavior relies on that: it moves the view once and iOS animates it. Reanimated skips its commits while React is committing and leaves its updates to React's commit, which comes too late to be animated. The report then jumped to its final position while the keyboard was still at the bottom, in 8 of 50 keyboard openings on a simulator. The patch lets the event that starts the keyboard's movement commit right away, once per movement. The DISABLE_COMMIT_PAUSING_MECHANISM flag fixes it too, but for every animation, so looping ones could keep React from committing.
    ```
  
- Upstream PR/issue: Not filed yet, because the change is still being tested in the App. Remove this patch once an upstream fix is released.
- E/App issue: https://github.com/Expensify/App/issues/111215
- PR introducing patch: https://github.com/Expensify/App/pull/111105
