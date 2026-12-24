# Observability Metrics

This document lists all implemented telemetry metrics in the Expensify App.

## Performance Metrics

### App Startup

**Constant**: `CONST.TELEMETRY.SPAN_APP_STARTUP`
**Sentry Name**: `ManualAppStartup`
**Threshold**: 3s (P90)
**What's Measured**: Time from app initialization to splash screen hidden. On iOS and web this only measures JS thread time, not native thread time.
**Android**: The span is a child of Sentry's own app start transaction (`app.start`) and has the same start and end, see [`src/libs/telemetry/appStart/index.android.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/appStart/index.android.ts). It starts when the process starts, or when the Activity is created if the process was already running. The `startup_start_point` attribute is `native_app_start`; spans from older versions, which started at Activity creation, don't have it. Don't use Sentry's cold/warm type to tell the start points apart: on Android 15+ it can say warm for an app start that is measured from process start. Queries that filter on `is_transaction:true` don't match it. Entries to NewDot from Classic are not recorded, see OD → ND Transition for those.
**Start**: App initialization ([`src/setup/telemetry/index.ts`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/setup/telemetry/index.ts#L29))
**End**: Splash screen hidden ([`src/Expensify.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/Expensify.tsx#L218))

### OD → ND Transition

**Constant**: `CONST.TELEMETRY.SPAN_OD_ND_TRANSITION`
**Sentry Name**: `ManualOdNdTransition`
**Threshold**: 3s (P90)
**What's Measured**: Time to transition from OldDot to NewDot in HybridApp
**Start**: Transition initiated with timestamp from HybridApp settings ([`src/HybridAppHandler.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/HybridAppHandler.tsx#L49))
**End**:
- User sees: NewDot interface fully loaded
- Technical: Transition finalized after setup ([`src/HybridAppHandler.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/HybridAppHandler.tsx#L28))

### Open Report

**Constant**: `CONST.TELEMETRY.SPAN_OPEN_REPORT`
**Sentry Name**: `ManualOpenReport`
**Threshold**: 1s (P90)
**What's Measured**: Time from navigating to report page to report fully rendered
**Start**:
- Automatically via React Navigation integration for all navigations to report screens
- Manually started with custom context in:
  - LHN report click ([`src/components/LHNOptionsList/OptionRowLHN.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/LHNOptionsList/OptionRowLHN.tsx#L180)) - name: `OptionRowLHN`
  - Money request preview ([`src/components/ReportActionItem/MoneyRequestReportPreview/index.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/ReportActionItem/MoneyRequestReportPreview/index.tsx#L109)) - name: `MoneyRequestReportPreview`
  - Money request preview content ([`src/components/ReportActionItem/MoneyRequestReportPreview/MoneyRequestReportPreviewContent.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/ReportActionItem/MoneyRequestReportPreview/MoneyRequestReportPreviewContent.tsx#L516)) - name: `MoneyRequestReportPreviewContent`
  - Search results ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Search/index.tsx#L786))
**End**:
- User sees: Report messages/content displayed
- Technical: Report actions list rendered (onLayout event)
  - Report data loaded from Onyx (reportID, type, chatType)
  - Report actions list layout complete (we are waiting for the first page data render, so if there is any data in the Onyx, we'll not wait for the API)
  - Called in the list body `src/pages/inbox/report/ReportActionsList.tsx`
**Span ID**: `${CONST.TELEMETRY.SPAN_OPEN_REPORT}_${reportID}`
**Attributes**: `is_transaction_thread`, `is_one_transaction_report`, `report_type`, `chat_type`

### Navigate to Reports Tab

**Constant**: `CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS`
**Sentry Name**: `ManualNavigateToReports`
**Threshold**: 400ms (P90)
**What's Measured**: Time from clicking search tab to results rendered (either list or skeleton)
**Start**: User clicks search/reports tab ([`src/components/Navigation/NavigationTabBar/SearchTabButton.tsx`](https://github.com/Expensify/App/blob/42c42d7fb1984adde1d96ef2285d3c8e1177a4aa/src/components/Navigation/NavigationTabBar/SearchTabButton.tsx#L47))
**End**:
- User sees: Search results list displayed (warm)
- Technical: Search results layout complete (onLayout event)
  - Search results data loaded from Onyx
  - Results sorted and sectioned
  - List layout rendered ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Search/index.tsx#L961))

- User sees: Search skeleton displayed (cold)
- Technical: Search skeleton layout complete (onLayoutSkeleton event)
  - Skeleton layout rendered ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/e8d4f62021987e5821d69ce483349562918a948a/src/components/Search/index.tsx#L1162))

### Navigate to Reports Tab (First Paint)

**Constant**: `CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS_FIRST_PAINT`
**Sentry Name**: `ManualNavigateToReportsFirstPaint`
**Threshold**: 400ms (P90)
**What's Measured**: Time from clicking the reports tab to the first visible paint - skeleton on a cold start, content on a warm start. Runs alongside the legacy `ManualNavigateToReports` span and ends at the same moment ([`src/libs/telemetry/navigateToReportsSpans.ts`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts))
**Start**: User clicks search/reports tab, started via `startNavigateToReportsSpans()` ([`src/libs/telemetry/navigateToReportsSpans.ts`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts#L42))
**End**:
- User sees: First visible paint (cold skeleton or warm content)
- Technical: First paint layout complete via [`endNavigateToReportsFirstPaint()`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts#L48) (first call wins)
  - Cold start: skeleton layout complete, tagged `start_type: cold` ([`SearchLoadingSkeleton.tsx`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/SearchLoadingSkeleton.tsx#L27))
  - Warm start: content or chart layout complete, tagged `start_type: warm_first` ([list](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1550), [chart](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1596), [deferred-mount skeleton](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/SearchWithNavigationDeferredMount.tsx#L17))
  - Cached re-visit: screen re-focus, tagged `start_type: warm_subsequent` ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1626))
**Attributes**: `start_type` (`cold` | `warm_first` | `warm_subsequent`), `search_type`, `search_view`, `search_group_by`

### Navigate to Reports Tab (Content Load)

**Constant**: `CONST.TELEMETRY.SPAN_NAVIGATE_TO_REPORTS_CONTENT_LOAD`
**Sentry Name**: `ManualNavigateToReportsContentLoad`
**Threshold**: 1000ms (P90)
**What's Measured**: Time from clicking the reports tab to the real content paint (list or chart), ignoring any skeleton shown in between. Runs alongside the legacy `ManualNavigateToReports` span ([`src/libs/telemetry/navigateToReportsSpans.ts`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts))
**Start**: User clicks search/reports tab, started via `startNavigateToReportsSpans()` ([`src/libs/telemetry/navigateToReportsSpans.ts`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts#L42))
**End**:
- User sees: Real search content displayed (list or chart, never the skeleton)
- Technical: Content layout complete via [`endNavigateToReportsContentLoad()`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/libs/telemetry/navigateToReportsSpans.ts#L61) (first call wins)
  - Content layout complete ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1551))
  - Chart layout complete ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1597))
  - Cached re-visit: screen re-focus ([`src/components/Search/index.tsx`](https://github.com/Expensify/App/blob/c6476c33675cc5620c090234869cd04125878e48/src/components/Search/index.tsx#L1627))
**Attributes**: `start_type` (copied from First Paint; `unknown` is a fallback that signals First Paint did not run), `search_type`, `search_view`, `search_group_by`

### Navigate to Inbox Tab

**Constant**: `CONST.TELEMETRY.SPAN_NAVIGATE_TO_INBOX_TAB`
**Sentry Name**: `ManualNavigateToInboxTab`
**Threshold**: 400ms (P90)
**What's Measured**: Time from clicking inbox tab to sidebar rendered
**Start**: User clicks inbox/home tab ([`src/components/Navigation/NavigationTabBar/index.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Navigation/NavigationTabBar/index.tsx#L160))
**End**:
- User sees: Chat list displayed
- Technical: Sidebar layout complete via `onLayout` or screen focus via `useFocusEffect` ([`src/pages/inbox/sidebar/SidebarLinksData.tsx`](https://github.com/Expensify/App/blob/main/src/pages/inbox/sidebar/SidebarLinksData.tsx))

### Navigate to Insights Tab

**Constant**: `CONST.TELEMETRY.SPAN_NAVIGATE_TO_INSIGHTS_TAB`
**Sentry Name**: `ManualNavigateToInsightsTab`
**What's Measured**: Time from clicking the Insights tab to the dashboard it opens showing its charts or a confirmed empty state. AI insight cards do not delay the end
**Start**: User clicks the Insights tab, started via `startNavigateToInsightsTabSpan()` ([`src/libs/telemetry/startTabNavigationSpans.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/startTabNavigationSpans.ts))
**End**:
- User sees: Every chart of the dashboard with its data, including the data the selected compare mode adds, or the empty or no-expenses state
- Technical: First commit in which the dashboard has the data of every chart, or a response confirmed there is nothing to show ([`src/pages/Insights/useInsightsDashboardSpans.ts`](https://github.com/Expensify/App/blob/main/src/pages/Insights/useInsightsDashboardSpans.ts))
- Canceled when the user leaves the tab, makes a selection that starts the content load span below, or the dashboard shows the error, stale or upsell state, or is offline without its data. An error or stale state left by an earlier request does not cancel it while the request that replaces it is running
**Attributes**: `dashboard` (`spend`, `compliance` or `efficiency`), `start_type` (`cold` when the dashboard had to load first, `warm_first` when a newly mounted dashboard had its data at once, `warm_subsequent` on a re-visit of a dashboard that still has its data), `lazy_tab_fallback_shown` (`true` when the tab's lazy-loaded code was not loaded yet and the loading fallback was shown, unset otherwise. It tells a navigation slowed by the chunk fetch from one slowed by the screen render)

### Insights Dashboard Content Load

**Constant**: `CONST.TELEMETRY.SPAN_INSIGHTS_DASHBOARD_CONTENT_LOAD`
**Sentry Name**: `Insights.DashboardContentLoad`
**What's Measured**: Time from selecting a dashboard or changing a filter to the dashboard showing its charts or a confirmed empty state. AI insight cards do not delay the end
**Start**: User selects a dashboard, changes a filter or a chart's violation or handled by stage, or applies a changed list in a chart's exclude panel, started via `startInsightsDashboardContentLoadSpan()` ([`src/libs/telemetry/insightsDashboardSpans.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/insightsDashboardSpans.ts)). A selection that changes nothing, or that sends no request while the charts are still loading (such as the compare mode), starts nothing
**End**:
- User sees: Every chart of the dashboard with its data, including the data the selected compare mode adds, or the empty or no-expenses state
- Technical: First commit of the selected load in which the dashboard has the data of every chart ([`src/pages/Insights/useInsightsDashboardSpans.ts`](https://github.com/Expensify/App/blob/main/src/pages/Insights/useInsightsDashboardSpans.ts)). When Onyx already has the data, that is the cached render, even while the request is still running
- Canceled when the user makes another selection that starts this span, leaves the tab, another dashboard opens without a selection (such as from a link), or the dashboard shows the error, stale or upsell state, or is offline without its data. An error or stale state left by an earlier request does not cancel it while the request that replaces it is running
**Attributes**: `dashboard` (`spend`, `compliance` or `efficiency`), `cache_state` (`warm` when the data was in Onyx at the first render after the selection, `cold` when the dashboard waited for it)

### Open Search Modal

**Constant**: `CONST.TELEMETRY.SPAN_OPEN_SEARCH_ROUTER`
**Sentry Name**: `ManualOpenSearchRouter`
**Threshold**: 400ms (P90)
**What's Measured**: Time from opening search to autocomplete ready
**Start**: Search button pressed or CMD+K triggered ([`src/components/Search/SearchRouter/SearchButton.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Search/SearchRouter/SearchButton.tsx#L44), [`src/components/Search/SearchRouter/SearchRouterContext.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Search/SearchRouter/SearchRouterContext.tsx#L98))
**End**:
- User sees: Search input and autocomplete suggestions
- Technical: Autocomplete list finalized ([`src/components/Search/SearchAutocompleteList.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/components/Search/SearchAutocompleteList.tsx#L126))
**Attributes**: `trigger: 'keyboard'` when opened via keyboard shortcut

### Search Router Keystroke

**Constant**: `CONST.TELEMETRY.SPAN_SEARCH_ROUTER_QUERY`
**Sentry Name**: `ManualSearchRouterQuery`
**Threshold**: None yet. P90 is set after about 2 weeks of baseline data, per `SIZE_TIER`. Compare before and after changes such as removing the input debounce per `query_length_bucket` (ideally also per `query_ordinal`), not as a single overall P90, because without the debounce the measured attempts shift toward short prefixes and `query_ordinal` counts different queries.
**What's Measured**: Time from an input keystroke that produced a query to the autocomplete list committing updated suggestions while the Search Router is open. Rapid keystrokes coalesce so that each evaluation is measured from the keystroke that actually produced the query. Only typed queries are measured, and at most `CONST.TELEMETRY.SEARCH_ROUTER_MAX_MEASURED_QUERIES_PER_OPEN` query attempts are started per open session (see Notes for what is left out).
**Start**: The input keystroke that produced the query. The span starts at the input change event's timestamp (native/DOM event time, on the same clock as `performance.now()`), so time the event spent waiting for a busy JS thread is included. `onSearchQueryChange` falls back to `performance.now()` when the timestamp is unavailable or invalid (missing, in the future, or older than `SEARCH_ROUTER_QUERY_MAX_DURATION_MS`). Note: On mWeb (e.g. Chrome on Android with predictive virtual keyboards), text entry often runs through IME composition where the live-markdown web input fires `onChangeText` without `onChange`, so the timestamp is unavailable and falls back to `performance.now()`; mWeb numbers should not be compared 1:1 with desktop or native. The span starts at that timestamp once the query settles for evaluation ([`src/components/Search/SearchRouter/SearchRouter.tsx`](https://github.com/Expensify/App/blob/main/src/components/Search/SearchRouter/SearchRouter.tsx), [`src/libs/telemetry/searchRouterQuerySpans.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/searchRouterQuerySpans.ts))
**End**:
- User sees: Autocomplete list committed with suggestions for the typed query (measured before paint; on-screen presentation may lag slightly)
- Technical: Layout effect after the commit for that query via `markSearchRouterQueryCommitted()` ([`src/components/Search/SearchAutocompleteList.tsx`](https://github.com/Expensify/App/blob/main/src/components/Search/SearchAutocompleteList.tsx), [`src/libs/telemetry/searchRouterQuerySpans.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/searchRouterQuerySpans.ts)). The list's first commit after the recent-searches loading skeleton cancels the span as `list_mount` so initial open latency is left to `ManualOpenSearchRouter`.
**Attributes**:
- `query_length_bucket`: bucketed free-text character length with syntax filters stripped (`0-empty`: 0 chars, `1-short`: 1–2 chars, `2-medium`: 3–5 chars, `3-long`: 6–12 chars, `4-very-long`: >12 chars). Prefixed with numbers so Sentry sorts them in order; query text is never recorded
- `has_filter`: boolean indicating whether the query contains syntax filters or autocomplete tokens (even when multiple filters like `from:` and `in:` are combined in the same query)
- `autocomplete_key`: single syntax filter key currently being actively autocompleted under the cursor (e.g. `to`, `in`, normalized `reportField` for dynamic fields) or `'none'`. Only one filter can be actively autocompleted at a time; queries combining multiple filters are captured by `has_filter`
- `query_ordinal`: 1-indexed attempt number in the current session (up to `CONST.TELEMETRY.SEARCH_ROUTER_MAX_MEASURED_QUERIES_PER_OPEN`)
- `local_result_count`: number of local matches from `getSearchOptions` before ordering (`recentReports` + `personalDetails`); excludes autocomplete suggestions, `userToInvite` and server search results, so it can differ from the rows shown
- `options_rebuilt`: whether the option list (`listOptions`) was rebuilt for this commit (e.g. first query after open/clear, when the cache is skipped and contacts are built, or after an Onyx update) instead of being reused; compare samples split by it
- `render_duration_ms`: milliseconds from the debounced query being applied (state update scheduled) to the autocomplete list's layout-effect commit. Includes React scheduling, rendering of the SearchRouter subtree (option filtering, autocomplete suggestions, sections) and any other JS work in between; excludes the input/debounce wait.
- `cancel_reason`: cancellation reason when cancelled (`superseded`, `cleared`, `closed`, `unmounted`, `list_mount`, `timed_out`, `options_not_ready`). A span running longer than `CONST.TELEMETRY.SEARCH_ROUTER_QUERY_MAX_DURATION_MS`, measured from its input start, is cancelled as `timed_out`, including when a slow or late render commits the list after that.
**Notes**:
- Keystrokes that don't outlast the debounce are never measured on their own, including retyping the last evaluated query right after clearing the input.
- Queries set without typing, such as by picking a contextual or autocomplete suggestion, are not measured and don't count toward the cap.
- Changing the query while the list is still evaluating the previous one cancels that span as `superseded`, or as `cleared` when the input is cleared.
- A keystroke that reaches JS only after the list committed can't be detected, so that span still ends. This applies on every platform: the list render, its commit and the layout effect that ends the span run in one JS task, so a keystroke typed during a slow render waits in the event queue until the span has already ended.

### Open Create Expense

**Constant**: `CONST.TELEMETRY.SPAN_OPEN_CREATE_EXPENSE`
**Sentry Name**: `ManualOpenCreateExpense`
**Threshold**: 400ms (P90)
**What's Measured**: Time from initiating money request to first step rendered
**Start**: Money request initiated ([`src/libs/actions/IOU/index.ts`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/actions/IOU/index.ts#L1204))
**End**:
- User sees: Expense creation form displayed
- Technical: Request step page mounted ([`src/pages/iou/request/IOURequestStartPage.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/pages/iou/request/IOURequestStartPage.tsx#L143), [`src/pages/iou/request/DistanceRequestStartPage.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/pages/iou/request/DistanceRequestStartPage.tsx#L96), [`src/pages/iou/request/step/IOURequestStepParticipants.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/pages/iou/request/step/IOURequestStepParticipants.tsx#L141), [`src/pages/iou/request/step/IOURequestStepConfirmation.tsx`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/pages/iou/request/step/IOURequestStepConfirmation.tsx#L320))
**Span ID**: Based on reportID
**Attributes**: `iou_type`, `iou_request_type`, `report_id`, `route_from`

### Open Share Submit Flow

**Constant**: `CONST.TELEMETRY.SPAN_SHARE_EXTENSION_OPEN_SUBMIT_FLOW`
**Sentry Name**: `ShareExtensionOpenSubmitFlow`
**Threshold**: 1s (P90)
**What's Measured**: Time from selecting a recipient in the Share Submit flow to the submit-details (confirm) screen rendering
**Start**: Recipient selected in the in-app Share participants selector, using an existing report or an account that requires an optimistic DM (`src/components/Share/ShareTabParticipantsSelector.tsx`, `onParticipantsAdded`).
**End**:
- User sees: Confirm-details screen
- Technical: Confirm-details container layout complete (onLayout event)
**Attributes**: `report_id`, `route_from`
**Notes**: The flow enters through a native OS share surface (the iOS Share Extension or Android share intent) and continues in the loaded app’s participant selector. It is scoped to the submit flow only (route `SHARE_SUBMIT_DETAILS`); the shared selector's track/share flow (`SHARE_DETAILS`) is not instrumented. Abandoned attempts (user backs out before the screen renders) are canceled on unmount and tagged `canceled`. The existing `ShareExtensionOpenSubmitFlow` name is retained for Sentry historical continuity.

### Submit Expense to Destination Visible

**Constant**: `CONST.TELEMETRY.SPAN_SUBMIT_TO_DESTINATION_VISIBLE`
**Sentry Name**: `ManualSubmitToDestinationVisible`
**Threshold**: 400ms (P90)
**What's Measured**: Time from submitting an expense to its destination (the report or Search) being on screen
**Start**: The user submits an expense, from the confirmation step or a flow that skips it (`startTracking` in `src/libs/telemetry/submitFollowUpAction.ts`, called from `SubmitExpenseOrchestrator.tsx`, `submitWithDismissFirst.ts`, `SendMoney.ts` and `DynamicIOURequestStepCompanyInfo.tsx`)
**End**:
- User sees: The destination report or Search, possibly with deferred parts still showing placeholders
- Technical: Destination focus or layout, depending on the follow-up action (`useSubmitToDestinationVisible`, `useEndSubmitNavigationSpans`, the deferred Search skeleton layout in `SearchWithNavigationDeferredMount.tsx`). For `dismiss_modal_only`, some dismiss paths end the span in their `afterTransition` callback (`submitDismissStrategies.ts`, `dismissModalAndOpenReportInInboxTab.ts`). The rest, e.g. dismissing a super-wide RHP, leave it to the destination report, which ends it on focus or layout (`ReportScreen.tsx`, `SearchMoneyRequestReportPage.tsx`)
**Attributes**: `scenario`, `iou_type`, `iou_request_type`, `has_receipt`, `is_from_global_create`, `submit_follow_up_action`, `report_id`, `fast_path_handler`, `is_warm`, `was_list_empty`, `canceled`
**Notes**: Measures perceived ready, not fully mounted. See [DEFER_AFTER_PAINT.md](DEFER_AFTER_PAINT.md#telemetry) for how deferred and pre-mounted destinations affect it. Spans still open after 60s are canceled and not sent.

### Send Message

**Constant**: `CONST.TELEMETRY.SPAN_SEND_MESSAGE_VISIBLE`
**Sentry Name**: `ManualSendMessageVisible`
**Threshold**: 300ms (P90)
**What's Measured**: Time from submitting a message to the message actually laid out on screen (`onLayout`), i.e. user-perceived send latency
**Start**: Message submitted in composer, only when scrolled to bottom ([`src/pages/inbox/report/ReportActionCompose/useComposerSubmit.ts`](https://github.com/Expensify/App/blob/main/src/pages/inbox/report/ReportActionCompose/useComposerSubmit.ts))
**End**:
- User sees: Their message appears in chat
- Technical: Message layout complete (`onLayout` event) in [`src/pages/inbox/report/comment/TextCommentFragment.tsx`](https://github.com/Expensify/App/blob/main/src/pages/inbox/report/comment/TextCommentFragment.tsx), or in [`AttachmentCommentFragment.tsx`](https://github.com/Expensify/App/blob/main/src/pages/inbox/report/comment/AttachmentCommentFragment.tsx) when the sent text parses to an attachment-only message (markdown video). Both use `useSendMessageSpanMarks`.
**Span ID**: `${CONST.TELEMETRY.SPAN_SEND_MESSAGE_VISIBLE}_${reportActionID}` (optimistic report action ID)
**Attributes**: `report_id`, `message_length`, `canceled_by_skeleton`, `send_message_source`, `report_action_count`, `money_request_preview_count`
**Cancellation (report-actions skeleton)**: While a report-actions skeleton is on screen, we listen for `ManualSendMessageVisible` spans started for that report and cancel them immediately, tagging `canceled: true` plus `canceled_by_skeleton` with the skeleton that caused it. Its child phase spans (below) are cancelled first.
- `canceled_by_skeleton` values (`CONST.TELEMETRY.CANCELED_BY_SKELETON`) based on skeleton condition
**Cancellation (report unmount / navigate away)**: If the user leaves the report before their message renders, any pending `ManualSendMessageVisible` span is cancelled via `cancelSpansByPrefix()` to avoid orphaned spans. Cancelled this way the span gets `canceled: true` but **no** `canceled_by_skeleton` (a blanket cancel by span-id prefix, not scoped to one `report_id`).
**Notes**: `send_message_source` = `<tab>_<scenario>` (+ `_rhp` in the RHP, + `_from_report` when drilled in from a report) — slice the metric by send path.
`report_action_count` / `money_request_preview_count` — how many renderable actions the chat's list holds and how many of them are `REPORT_PREVIEW` items — slice the metric by list weight (e.g. chats with many `MoneyRequestReportPreview` items).

### Send Message (Propagate)

**Constant**: `CONST.TELEMETRY.SPAN_SEND_MESSAGE_PHASE.PROPAGATE`
**Sentry Name**: `ManualSendMessagePropagate`
**Threshold**: none, read as a slice of `ManualSendMessageVisible`
**What's Measured**: Time from queueing the optimistic write to React committing the sent row: Onyx applying the merge, notifying subscribers, and React rendering and committing up to that row
**Start**: `API.write` returns in `addActions` ([`src/libs/actions/Report/index.ts`](https://github.com/Expensify/App/blob/main/src/libs/actions/Report/index.ts))
**End**: The sent row's layout effect ([`src/libs/telemetry/useSendMessageSpanMarks.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/useSendMessageSpanMarks.ts))
**Span ID**: `${CONST.TELEMETRY.SPAN_SEND_MESSAGE_PHASE.PROPAGATE}_${reportActionID}`, child of the `ManualSendMessageVisible` span with the same `reportActionID`
**Notes**: Layout effects run inside the commit and innermost component first, so this ends mid-commit. The time before it starts is the submit itself, which has no span.

### Send Message (Post Commit)

**Constant**: `CONST.TELEMETRY.SPAN_SEND_MESSAGE_PHASE.POST_COMMIT`
**Sentry Name**: `ManualSendMessagePostCommit`
**Threshold**: none, read as a slice of `ManualSendMessageVisible`
**What's Measured**: Time from React committing the sent row to the platform laying it out: the rest of the commit, passive effects, derived recomputes and the re-renders their writes cause, then platform layout
**Start**: The sent row's layout effect ([`src/libs/telemetry/useSendMessageSpanMarks.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/useSendMessageSpanMarks.ts))
**End**: `onLayout` on the sent row, the same event that ends the parent
**Span ID**: `${CONST.TELEMETRY.SPAN_SEND_MESSAGE_PHASE.POST_COMMIT}_${reportActionID}`, child of the `ManualSendMessageVisible` span with the same `reportActionID`
**Notes**: Excludes the sent row's own render, which happened in `Propagate`. Both phases live in [`src/libs/telemetry/sendMessageSpans.ts`](https://github.com/Expensify/App/blob/main/src/libs/telemetry/sendMessageSpans.ts): they no-op unless the parent is active, and are closed before it, since Sentry discards a child still running when the root span becomes a transaction.

### Onyx Derived Compute

**Constant**: `CONST.TELEMETRY.SPAN_ONYX_DERIVED_COMPUTE`
**Sentry Name**: `OnyxDerivedCompute`
**Threshold**: none, read as a slice of its parent
**What's Measured**: One derived-value recompute, from the compute function to its `setDerivedValue` write. Excludes the re-render that write causes in subscribers
**Start**: Before the compute function runs ([`src/libs/actions/OnyxDerived/index.ts`](https://github.com/Expensify/App/blob/main/src/libs/actions/OnyxDerived/index.ts))
**End**: After `setDerivedValue` writes the result
**Attributes**: `derivedKey` (which value recomputed), `triggeredKeys` (which dependencies fired it), `is_startup`
**Notes**: Recorded only when a parent span is open: app startup, or a send when exactly one `ManualSendMessageVisible` is active. The engine coalesces a dependency burst into one compute per key, so with two sends in flight the compute gets no parent rather than a guessed one. Which phase a compute lands in varies between sends, so read these for cost and cause, not for position.

## Failure Rates

### 404 Pages

**Constant**: `CONST.TELEMETRY.SPAN_NOT_FOUND_PAGE`
**Sentry Name**: `ManualNotFoundPage`
**What's Measured**: Tracks when users land on 404 pages
**Start**: 404 page detected ([`src/libs/telemetry/useAbsentPageSpan.ts`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/telemetry/useAbsentPageSpan.ts#L30))
**End**: Immediately after start (tracking occurrence, not duration) ([`src/libs/telemetry/useAbsentPageSpan.ts`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/telemetry/useAbsentPageSpan.ts#L39))
**Attributes**: `url`, `navigationSource: 'deeplink' | 'button'`

### Authentication Failures

**Constants**: `CONST.TELEMETRY.TAGS.AUTHENTICATION_FUNCTION`, `CONST.TELEMETRY.TAGS.AUTHENTICATION_ERROR_TYPE`, `CONST.TELEMETRY.TAGS.AUTHENTICATION_JSON_CODE` ([`src/CONST/index.ts`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/CONST/index.ts#L1700-L1702))
**What's Measured**: Number of authentication failures tracked via `Sentry.captureException()` using [`trackAuthenticationError()`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/telemetry/trackAuthenticationError.ts#L23)
**Error Types**:
- `missing_params`: Missing required auth parameters ([`Authentication.ts:66`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/Authentication.ts#L66))
- `network_retry`: Network failure during reauthentication ([`Authentication.ts:158`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/Authentication.ts#L158))
- `auth_failure`: Non-200 response from auth request ([`Authentication.ts:171`](https://github.com/Expensify/App/blob/8f123f449f1a4533830b18a1040c9a5f1949821d/src/libs/Authentication.ts#L171))

**Tags**: `authentication_function`, `authentication_error_type`, `authentication_json_code`
**Context**: Command name, error message, provided parameters

### ANRs (Application Not Responding) - Android only

**Goal**: Track error conditions for trend analysis to identify when the app becomes unresponsive.
**Status**: ANRs are tracked automatically with a default Sentry configuration. 
**What's Measured**: Number of "Application Not Responding" errors

### Watchdog Terminations - iOS only

**Goal**: Track error conditions for trend analysis to identify when the app becomes unresponsive and is terminated by the OS.
**Status**: Watchdog Terminations are tracked automatically with a default Sentry configuration.
**What's Measured**: Number of "WatchdogTermination" errors

## Feature Health

### Create Expense Flow

**Goal**: Monitor end-to-end flow for critical expense creation features (manual entry, scan, distance).
**Status**: The dashboard to observe this feature can be found [here](https://expensify.sentry.io/dashboard/259520/?environment=production&statsPeriod=7d).
**What's Measured**:

We measure time from initiating an action to render of next screen for these actions:
- Open create an expense flow
- Switch tabs (manual / scan)
- "Next step" actions
    - Change amount
    - Change category
    - Change date
    - Change merchant
    - Confirmation screen
- Submit expense (redirect to report)
