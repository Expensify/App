#!/bin/sh
# Same-code noise study used for REPORT.md: arms A-D interleaved per repeat, on the render and perf-local subsets.
# Usage: tests/perf-icount-spike/noiseStudy.sh <outDir> [repeats] [arms] [suites]
set -u
cd "$(dirname "$0")/../.."
OUT="$1"
REPEATS="${2:-6}"
ARMS="${3:-A,B,C,D}"
SUITES="${4:-render local}"
RENDER="AttendeesCellPersonalDetailsWrites DomainMembersPagePersonalDetailsWrites DynamicReportDetailsPage MoneyRequestReportActionsList ReplaceOptimisticAgentWithActualAgent ReportActionCompose ReportActionsList\\. SearchRouter SelectionList SidebarLinks\\. SidebarLinksCurrentReportChange SidebarLinksPersonalDetailsWrites SidebarLinksRowWrites WorkspaceInitialPagePersonalDetailsWrites WorkspaceMembersPagePersonalDetailsWrites WorkspaceWorkflowsApprovalsPersonalDetailsWrites useAdvancedSearchFilters useFilterFormValues"
LOCAL="CategoryOptionListUtils GooglePlacesUtils ModifiedExpenseMessage MoneyRequestReportUtils OnyxUpdateReconnectApp OptionsListChatPreview OptionsListUtils PersonalDetailOptionsListUtils PolicyUtils ReportAttributes ReportUtils SidebarUtils WorkflowUtils isReportMessageAttachment tokenizeForReveal useAdvancedSearchFilters useFilterFormValues"
render_patterns=""
for name in $RENDER; do render_patterns="$render_patterns tests/perf-test/$name"; done
local_patterns=""
for name in $LOCAL; do local_patterns="$local_patterns tests/perf-local/$name"; done
repeat=1
while [ "$repeat" -le "$REPEATS" ]; do
    for suite in $SUITES; do
        if [ "$suite" = render ]; then patterns="$render_patterns"; else patterns="$local_patterns"; fi
        # shellcheck disable=SC2086
        node tests/perf-icount-spike/run.mjs --arms "$ARMS" --suite "$suite" --start "$repeat" --repeats 1 --timeout 1800 --out "$OUT" $patterns
    done
    repeat=$((repeat + 1))
done
