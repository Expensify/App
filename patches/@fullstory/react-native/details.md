# `@fullstory/react-native` patches

### [@fullstory+react-native+1.11.0+001+hook-commands-of-all-view-descendants.patch](@fullstory+react-native+1.11.0+001+hook-commands-of-all-view-descendants.patch)

- Reason: iOS only. FullStory sends its own `setBatchProperties` view command to every view that carries FullStory attributes, and takes it over by replacing the view's `handleCommand:args:`. In 1.11.0 it does that for `RCTViewComponentView` and its direct subclasses only. A view class further down that handles commands itself is missed: the command reaches the class's own handler, which reports it as unsupported, and the attributes are not applied. `RNSScreenView` in `react-native-screens` 4.31.0 is such a class, which showed "RNSScreen received command setBatchProperties, which is not a supported command." on every screen. The patch is the upstream fix: FullStory replaces the handler of every descendant of `RCTViewComponentView` that defines one. Remove the patch when `@fullstory/react-native` is bumped to 1.11.1 or later, which includes the fix.
- Upstream PR/issue: https://github.com/fullstorydev/fullstory-react-native/pull/178
- E/App issue: https://github.com/Expensify/App/issues/96908
- PR introducing patch: https://github.com/Expensify/App/pull/109920
