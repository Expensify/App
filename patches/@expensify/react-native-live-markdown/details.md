# `@expensify/react-native-live-markdown` patches

### [@expensify+react-native-live-markdown+0.1.374+001+register-parser-worklet-in-insertion-effect.patch](@expensify+react-native-live-markdown+0.1.374+001+register-parser-worklet-in-insertion-effect.patch)

- Reason: `MarkdownTextInput` registered its parser worklet during render (`useMemo`) and unregistered it in an effect cleanup. React runs that cleanup without unmounting the component under StrictMode and whenever a hidden `<Activity>` disconnects effects, so the native view kept a parser id that pointed at nothing and the input silently stopped formatting markdown. The patch moves the registration into `useInsertionEffect` in a new `useParserId` hook, chooses the id in JS (one per mounted input, a fresh one on every `parser` change) and turns the native registry into a plain map. A parse for an id with no registered worklet logs a warning and returns no ranges without caching them, so the next parse picks the parser up once it is registered. It carries the `src/`, `lib/` and native (`cpp/`, `apple/`, `android/`) parts of the upstream PR.
- Depends on: the renderer running the insertion-effect cleanup for a component removed inside a hidden `<Activity>`, which the React 19.3 renderer bundled with React Native 0.88 does unconditionally. On an older renderer the worklet would leak in the native registry; formatting stays correct either way because ids are never reused.
- Upstream PR/issue: https://github.com/Expensify/react-native-live-markdown/pull/776 (on hold until the library can rely on React Native 0.88; drop this patch once the app upgrades to a release that contains it)
- E/App issue: https://github.com/Expensify/App/issues/98254
- PR introducing patch: https://github.com/Expensify/App/pull/102415

### [@expensify+react-native-live-markdown+0.1.374+002+web-input-class-name.patch](@expensify+react-native-live-markdown+0.1.374+002+web-input-class-name.patch)

- Reason: On web, `MarkdownTextInput` only passes its own props down to the editable element, so the app can't give it a class. FullStory's input rules match the input element itself, so the composer, the search bar and the Concierge prompt box couldn't get the `fs-mask` / `fs-unmask` class the app gives them. The patch adds a web-only `className` prop, added after the input's own class. Native ignores it.
- Upstream PR/issue: https://github.com/Expensify/react-native-live-markdown/pull/838 (drop this patch once the app upgrades to a release that contains it)
- E/App issue: https://github.com/Expensify/Expensify/issues/693315
- PR introducing patch: https://github.com/Expensify/App/pull/109461
