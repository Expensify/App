import {clearAgentZeroProcessingIndicator, getNewerActions} from '@libs/actions/Report';
import AgentZeroOptimisticStore, {MAX_AGE_MS as OPTIMISTIC_MAX_AGE_MS} from '@libs/AgentZeroOptimisticStore';
import type {PendingTurn} from '@libs/AgentZeroOptimisticStore';
import AgentZeroReasoningStore from '@libs/AgentZeroReasoningStore';
import type {ReasoningEntry} from '@libs/AgentZeroReasoningStore';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportNameValuePairs} from '@src/types/onyx';

import type {NewestReportAction} from '@selectors/ReportAction';
import type {OnyxEntry} from 'react-native-onyx';

import {answeredTurnQuestionIDsSelector, getNewestReportActionSelector} from '@selectors/ReportAction';
import {getAgentZeroProcessingLabel, hasPersistedAgentZeroProcessingLabelSelector} from '@selectors/ReportNameValuePairs';
import {useEffect, useRef, useState, useSyncExternalStore} from 'react';

import useLocalize from './useLocalize';
import useNetwork from './useNetwork';
import useOnyx from './useOnyx';

type AgentZeroStatusState = {
    isProcessing: boolean;
    reasoningHistory: ReasoningEntry[];
    statusLabel: string;
};

/**
 * Maximum duration the indicator stays active before we hard-clear it as a safety net.
 *
 * Recovery for missed Pusher events relies on Pusher's own reconnect-and-replay buffer
 * (most cases) plus the one-shot `getNewerActions` fetch fired by `useNetwork` on HTTP
 * reconnect. If neither delivers within this window, the safety timeout clears the
 * stuck local state.
 *
 * Shared with `AgentZeroOptimisticStore` so the cross-mount remaining window stays
 * consistent — a remount mid-thinking resumes the same cap from the original kickoff.
 */
const MAX_INDICATOR_DURATION_MS = OPTIMISTIC_MAX_AGE_MS;

// Minimum time to display a label before allowing change (prevents rapid flicker)
const MIN_DISPLAY_TIME = 300; // ms
// Debounce delay for server label updates
const DEBOUNCE_DELAY = 150; // ms

/**
 * Finishes each sent message once its reply is saved under the ID the client reserved for it, so an older reply
 * never finishes a newer message and a missed completion event does not leave the message waiting. Reading the
 * reply from Onyx also covers a reply that arrived while this tab was offline. Returns how many pending turns
 * already have a saved reply so callers can hide the indicator during render instead of waiting for the effect.
 */
function useCompleteAnsweredTurns(reportID: string | undefined, agentAccountID: number | undefined, pendingTurns: PendingTurn[] | undefined): number {
    const shouldTrack = !!reportID && agentAccountID !== undefined && !!pendingTurns?.length;
    const [answeredQuestionIDs] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${shouldTrack ? reportID : undefined}`, {
        selector: answeredTurnQuestionIDsSelector(pendingTurns, agentAccountID),
    });
    useEffect(() => {
        for (const questionReportActionID of answeredQuestionIDs ?? []) {
            AgentZeroOptimisticStore.completeTurn(questionReportActionID);
        }
    }, [answeredQuestionIDs]);
    return answeredQuestionIDs?.length ?? 0;
}

/**
 * Subscribes to one agent's optimistic entry in a report and reconciles any turns whose saved
 * reply is already present in Onyx, returning counts that treat answered turns as done during render.
 */
function useOptimisticAgentZeroEntry(reportID: string | undefined, agentAccountID: number | undefined, shouldCompleteAnsweredTurns = true) {
    const subscribeToOptimisticStore = (onStoreChange: () => void) =>
        reportID && agentAccountID !== undefined ? AgentZeroOptimisticStore.subscribeToEntry(reportID, agentAccountID, onStoreChange) : () => {};
    const getOptimisticSnapshot = () => (reportID && agentAccountID !== undefined ? AgentZeroOptimisticStore.getEntry(reportID, agentAccountID) : undefined);
    const optimisticEntry = useSyncExternalStore(subscribeToOptimisticStore, getOptimisticSnapshot, getOptimisticSnapshot);
    const pendingTurns = optimisticEntry?.turns;
    const answeredTurnCount = useCompleteAnsweredTurns(shouldCompleteAnsweredTurns ? reportID : undefined, agentAccountID, pendingTurns);
    const pendingOptimisticRequests = Math.max(0, AgentZeroOptimisticStore.getPendingCount(optimisticEntry) - answeredTurnCount);
    const hasPendingTurns = (pendingTurns?.length ?? 0) > answeredTurnCount;

    return {
        optimisticEntry,
        pendingOptimisticRequests,
        hasPendingTurns,
    };
}

/**
 * Hook to manage the AgentZero status indicator for a single agent in a chat where AgentZero
 * responds. One instance runs per actively-thinking agent (a room can hold several), so all
 * its state — server label, optimistic store, reasoning store — is keyed by `(reportID,
 * agentAccountID)`. The reasoning Pusher subscription is owned by `AgentZeroStatusProvider`
 * (one per report), not here.
 *
 * @param reportID - The report ID to monitor
 * @param agentAccountID - The agent this indicator tracks (Concierge for Concierge/admin chats;
 *   the custom agent's accountID otherwise). Used to read this agent's server label and to
 *   decide when its final reply has landed: the indicator only clears once the newest
 *   reportAction's actorAccountID matches this agent AND the server NVP signals done.
 */
function useAgentZeroStatusIndicator(reportID: string, agentAccountID: number = CONST.ACCOUNT_ID.CONCIERGE): AgentZeroStatusState {
    // Server-driven processing label for this agent, from report name-value pairs (e.g. "Looking
    // up categories..."). The selector narrows to this agent's slot so the hook only re-renders
    // when its own label changes.
    const serverLabelSelector = (reportNameValuePairs: OnyxEntry<ReportNameValuePairs>) => getAgentZeroProcessingLabel(reportNameValuePairs, agentAccountID);
    const [serverLabel] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: serverLabelSelector});

    // A label the server saved on the report, such as the escalation notice, is cleared only by the server and comes
    // back on the next OpenReport. The local safety clears read this through a ref because they run from a timer.
    const [hasPersistedLabel] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_NAME_VALUE_PAIRS}${reportID}`, {selector: hasPersistedAgentZeroProcessingLabelSelector});
    const hasPersistedLabelRef = useRef<boolean>(!!hasPersistedLabel);
    useEffect(() => {
        hasPersistedLabelRef.current = !!hasPersistedLabel;
    }, [hasPersistedLabel]);

    // Track the newest report action so we can fetch missed actions and detect actual Concierge replies.
    const [newestReportAction] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`, {selector: getNewestReportActionSelector});
    const newestReportActionRef = useRef<NewestReportAction | undefined>(newestReportAction);
    useEffect(() => {
        newestReportActionRef.current = newestReportAction;
    }, [newestReportAction]);

    // Track pending optimistic requests in a module-level store so the state survives
    // ReportScreen remounts (switching chats and coming back). Messages sent to Concierge are
    // tracked one by one and clear on their own reply or completion, so an older reply cannot
    // clear a newer message. Other kickoffs are counted and clear on the agent's next reply
    // or the safety timeout.
    const {optimisticEntry, pendingOptimisticRequests, hasPendingTurns} = useOptimisticAgentZeroEntry(reportID, agentAccountID);
    // Included in the label-sync effect deps below so restarting a queued turn's window rearms
    // the safety timer even when pendingOptimisticRequests stays unchanged.
    const optimisticStartedAt = optimisticEntry?.startedAt;
    // Debounced label shown to the user — smooths rapid server label changes.
    // displayedLabelRef mirrors state so the label-sync effect can read the current value
    // without including displayedLabel in its dependency array (avoids extra effect cycles).
    const displayedLabelRef = useRef<string>('');
    const [displayedLabel, setDisplayedLabel] = useState<string>('');
    const {translate} = useLocalize();
    const prevServerLabelRef = useRef<string>(serverLabel ?? '');
    const updateTimerRef = useRef<NodeJS.Timeout | null>(null);
    const lastUpdateTimeRef = useRef<number>(0);
    const safetyTimerRef = useRef<NodeJS.Timeout | null>(null);
    const isOfflineRef = useRef<boolean>(false);
    // Newest reportActionID at the moment the indicator became active (raw state, ignoring
    // offline). Lets us distinguish "a pre-existing Concierge action was already the newest"
    // (common in Concierge DMs, where the previous reply is still the latest action) from
    // "a new Concierge reply arrived after the indicator started." Without this, sending a
    // message in a Concierge DM would immediately clear the just-activated indicator.
    //
    // Seeded from the optimistic store so a remount mid-thinking (chat switch) restores the
    // original baseline instead of capturing the current newest action — otherwise a reply
    // that landed while the provider was unmounted would be adopted as the baseline and go
    // undetected. `initialRestoredEntry` is read on every render (cheap Map lookup), but the
    // refs only consume the first-render value.
    const initialRestoredEntry = AgentZeroOptimisticStore.getEntry(reportID, agentAccountID);
    const restoredOptimisticOnMountRef = useRef<ReturnType<typeof AgentZeroOptimisticStore.getEntry>>(initialRestoredEntry);
    const indicatorBaselineActionIDRef = useRef<string | null>(initialRestoredEntry?.baselineActionID ?? null);
    const wasIndicatorActiveRef = useRef<boolean>(!!initialRestoredEntry);

    /**
     * Clear the safety timer. Called when the indicator clears normally, when a new
     * processing cycle starts (renewing the cap), or when the component unmounts.
     *
     * Kept in useCallback because it's referenced in several useEffect dep arrays below. The
     * react-compiler-compat ESLint processor (which would otherwise suppress the exhaustive-deps
     * false positive) only runs on .tsx/.jsx files, not .ts.
     */
    const clearSafetyTimer = () => {
        if (!safetyTimerRef.current) {
            return;
        }
        clearTimeout(safetyTimerRef.current);
        safetyTimerRef.current = null;
    };

    /**
     * Hard-clear the indicator by resetting local state and clearing the Onyx NVP.
     * Called as a safety net after MAX_INDICATOR_DURATION_MS if no response has arrived.
     * A label the server saved on the report is left alone, because only the server ends it.
     */
    const hardClearIndicator = () => {
        // If offline, don't clear — the response may arrive when reconnected
        if (isOfflineRef.current) {
            return;
        }
        clearSafetyTimer();
        AgentZeroOptimisticStore.clear(reportID, agentAccountID);
        if (!hasPersistedLabelRef.current) {
            displayedLabelRef.current = '';
            setDisplayedLabel('');
            clearAgentZeroProcessingIndicator(reportID, agentAccountID);
        }
        getNewerActions(reportID, newestReportActionRef.current?.reportActionID);
    };

    /**
     * (Re)arm the safety timer. Called when processing becomes active or the server label
     * changes (renewing the cap). The timer fires `hardClearIndicator` after
     * `safetyDurationMs` if nothing has cleared the indicator by then.
     *
     * Recovery itself is delegated upstream: Pusher's own reconnect-and-replay buffer
     * delivers missed events on most drops, and `useNetwork().onReconnect` fires a
     * one-shot `getNewerActions` on HTTP reconnect. The safety timer is the backstop
     * for the long tail.
     */
    const startSafetyTimer = (safetyDurationMs: number = MAX_INDICATOR_DURATION_MS) => {
        clearSafetyTimer();

        if (safetyDurationMs <= 0) {
            // Entry is already past the safety window (e.g. remount after >2 min) —
            // hard-clear immediately rather than rearming a timer that would fire at zero.
            hardClearIndicator();
            return;
        }

        safetyTimerRef.current = setTimeout(() => {
            hardClearIndicator();
        }, safetyDurationMs);
    };

    // On reconnect, defensively clear any stale NVP, refetch missed actions, and rearm the
    // safety timer so the cap measures from reconnect rather than the original kickoff.
    //
    // If the server SET+CLEARED the NVP while Pusher was disconnected, Onyx sync can deliver
    // only the stale SET on reconnect. Clearing the NVP locally when we were optimistic-only
    // prevents a stuck label.
    const {isOffline} = useNetwork({
        onReconnect: () => {
            const wasOptimistic = pendingOptimisticRequests > 0;

            // Only clear the NVP when no live or persisted server label is active, so a brief
            // disconnect mid-run does not wipe the current status label and reasoning history.
            if (wasOptimistic && !serverLabel && !hasPersistedLabelRef.current) {
                clearAgentZeroProcessingIndicator(reportID, agentAccountID);
            }

            // Fetch missed actions so a reply that landed while offline can finish its message.
            getNewerActions(reportID, newestReportActionRef.current?.reportActionID);

            if (serverLabel || wasOptimistic) {
                startSafetyTimer();
            }
        },
    });

    // Subscribe to AgentZeroReasoningStore using useSyncExternalStore for correct
    // synchronization with React's render cycle. React Compiler memoizes these closures
    // based on reportID, so useSyncExternalStore doesn't unsubscribe/resubscribe on every render.
    const subscribeToReasoningStore = (onStoreChange: () => void) => {
        const unsubscribe = AgentZeroReasoningStore.subscribe((updatedReportID, updatedAgentAccountID) => {
            if (updatedReportID !== reportID || updatedAgentAccountID !== agentAccountID) {
                return;
            }
            onStoreChange();
        });
        return unsubscribe;
    };
    const getReasoningSnapshot = () => AgentZeroReasoningStore.getReasoningHistory(reportID, agentAccountID);
    const reasoningHistory = useSyncExternalStore(subscribeToReasoningStore, getReasoningSnapshot, getReasoningSnapshot);

    // Synchronize the displayed label with debounce and minimum display time.
    // displayedLabelRef mirrors state so the effect can check the current value without depending on displayedLabel.
    useEffect(() => {
        const hadServerLabel = !!prevServerLabelRef.current;
        const hasServerLabel = !!serverLabel;

        let targetLabel = '';
        const thinkingLabel = translate(agentAccountID === CONST.ACCOUNT_ID.CONCIERGE ? 'common.thinking' : 'common.agentThinking');
        if (hasServerLabel) {
            targetLabel = serverLabel ?? '';
        } else if (pendingOptimisticRequests > 0) {
            targetLabel = thinkingLabel;
        }

        // (Re)arm the safety timer whenever this agent is active — a server label arrived (lease
        // renewal) or an optimistic kickoff is pending. Keep the optimistic store entry alive —
        // the server NVP can briefly go truthy→falsy→truthy between processing phases (e.g.,
        // "thinking..." → (gap) → "searching documentation..."), and clearing the optimistic
        // floor here means a chat-switch during the gap lands on "no optimistic, no serverLabel
        // → no indicator." The optimistic entry is cleared by a matching turn completion,
        // legacy reply detection, the 120s safety timeout, or the onReconnect handler.
        if (hasServerLabel || pendingOptimisticRequests > 0) {
            startSafetyTimer();
        }
        // Clear the safety timer when processing ends
        else {
            clearSafetyTimer();
            if (hadServerLabel && reasoningHistory.length > 0) {
                AgentZeroReasoningStore.clearReasoning(reportID, agentAccountID);
            }
        }

        // Use ref to check current value without depending on displayedLabel in deps
        if (displayedLabelRef.current === targetLabel) {
            prevServerLabelRef.current = serverLabel ?? '';
            return;
        }

        const now = Date.now();
        const timeSinceLastUpdate = now - lastUpdateTimeRef.current;
        const remainingMinTime = Math.max(0, MIN_DISPLAY_TIME - timeSinceLastUpdate);

        if (updateTimerRef.current) {
            clearTimeout(updateTimerRef.current);
            updateTimerRef.current = null;
        }

        // Immediate update when enough time has passed or when clearing the label
        if (remainingMinTime === 0 || targetLabel === '') {
            displayedLabelRef.current = targetLabel;
            setDisplayedLabel(targetLabel);
            lastUpdateTimeRef.current = now;
        } else {
            // Schedule update after debounce + remaining min display time
            const delay = DEBOUNCE_DELAY + remainingMinTime;
            updateTimerRef.current = setTimeout(() => {
                displayedLabelRef.current = targetLabel;
                setDisplayedLabel(targetLabel);
                lastUpdateTimeRef.current = Date.now();
                updateTimerRef.current = null;
            }, delay);
        }

        prevServerLabelRef.current = serverLabel ?? '';

        return () => {
            if (!updateTimerRef.current) {
                return;
            }
            clearTimeout(updateTimerRef.current);
        };
    }, [serverLabel, reasoningHistory.length, reportID, agentAccountID, pendingOptimisticRequests, optimisticStartedAt, translate, startSafetyTimer, clearSafetyTimer]);

    useEffect(() => {
        isOfflineRef.current = isOffline;
    }, [isOffline]);

    // Clean up safety timer on unmount (and if clearSafetyTimer identity changes — no-op
    // when no timer).
    useEffect(
        () => () => {
            clearSafetyTimer();
        },
        [clearSafetyTimer],
    );

    // If we restored optimistic state from a previous mount (e.g. user switched chats and
    // came back mid-thinking), rearm the safety timer with whatever time remains on the
    // window. If a server label is also present on mount, the label-sync effect runs in
    // the same commit and rearms with a fresh window — `startSafetyTimer` clears any
    // prior timer, so that restart wins naturally.
    //
    // `startSafetyTimer` is stable for the lifetime of the mount (no reportID dep), so
    // this effect runs once per mount and doesn't re-fire on unrelated renders.
    useEffect(() => {
        const restored = restoredOptimisticOnMountRef.current;
        if (!restored) {
            return;
        }
        const elapsed = Date.now() - restored.startedAt;
        const remaining = MAX_INDICATOR_DURATION_MS - elapsed;
        startSafetyTimer(remaining);
    }, [startSafetyTimer]);

    // Capture the newest reportActionID as a baseline whenever the indicator transitions
    // from inactive to active (serverLabel or optimistic). The baseline survives offline
    // cycles (it tracks raw active state, not UI-visible isProcessing) so a new agent
    // reply that arrives during offline → online is still detected as "new" on reconnect.
    const isIndicatorActive = !!serverLabel || pendingOptimisticRequests > 0;
    useEffect(() => {
        if (isIndicatorActive && !wasIndicatorActiveRef.current) {
            indicatorBaselineActionIDRef.current = newestReportActionRef.current?.reportActionID ?? null;
        } else if (!isIndicatorActive) {
            indicatorBaselineActionIDRef.current = null;
        }
        wasIndicatorActiveRef.current = isIndicatorActive;
    }, [isIndicatorActive]);

    // Clear the indicator when this agent has *actually completed* processing. A newer
    // action from the agent alone isn't enough: during processing, the agent can post
    // intermediate actions (reasoning dumps, status updates) that aren't the final reply,
    // and clearing on those makes the indicator flicker away mid-stream. Only treat the
    // combination as the real "done" signal: a new action from this agent *and* the server
    // has cleared its NVP slot (serverLabel falsy). Safety nets for server-side misses:
    //   - 120s safety timeout (hardClearIndicator) catches a stuck optimistic entry.
    //   - onReconnect defensively clears the NVP when optimistic-only.
    const newestActorAccountID = newestReportAction?.actorAccountID;
    const newestActionID = newestReportAction?.reportActionID;
    useEffect(() => {
        // The newest reply can answer an older message. Tracked messages wait for their own reply or completion instead.
        if (hasPendingTurns) {
            return;
        }
        if (newestActorAccountID !== agentAccountID) {
            return;
        }
        if (pendingOptimisticRequests === 0 && !serverLabel) {
            return;
        }
        if (!newestActionID || newestActionID === indicatorBaselineActionIDRef.current) {
            return;
        }
        // Server hasn't signaled done yet — this is an intermediate agent action, not
        // the final reply. Wait for the NVP to clear before tearing everything down.
        if (serverLabel) {
            return;
        }
        clearAgentZeroProcessingIndicator(reportID, agentAccountID);
        clearSafetyTimer();
        AgentZeroOptimisticStore.clear(reportID, agentAccountID);
    }, [newestActorAccountID, newestActionID, serverLabel, pendingOptimisticRequests, reportID, clearSafetyTimer, agentAccountID, hasPendingTurns]);

    const isProcessing = !isOffline && isIndicatorActive;

    return {
        isProcessing,
        reasoningHistory,
        statusLabel: displayedLabel,
    };
}

export default useAgentZeroStatusIndicator;
export {useOptimisticAgentZeroEntry};
