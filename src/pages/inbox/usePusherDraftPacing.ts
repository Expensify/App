import useOnyx from '@hooks/useOnyx';
import {useAllPersonalDetails} from '@hooks/usePersonalDetails';

import {getReportChannelName} from '@libs/actions/Report';
import {ACCELERATED_REMAINING_MS, easeOut, getRevealDurationMS, MIN_TRICKLE_TOKEN_COUNT, TICK_INTERVAL_MS, TRICKLE_HARD_CAP_MS} from '@libs/ConciergeRevealUtils';
import Log from '@libs/Log';
import Pusher from '@libs/Pusher';
import type {ConciergeDraftEvent, ConciergeDraftEventsEvent} from '@libs/Pusher/types';
import stripFollowupListFromHtml from '@libs/ReportActionFollowupUtils/stripFollowupListFromHtml';
import tokenizeForReveal, {EMPTY_REVEAL_STAGES, findRevealStage} from '@libs/ReportActionFollowupUtils/tokenizeForReveal';
import type {RevealStages} from '@libs/ReportActionFollowupUtils/tokenizeForReveal';
import {getReportActionHtml} from '@libs/ReportActionsUtils';
import Visibility from '@libs/Visibility';

import ONYXKEYS from '@src/ONYXKEYS';
import type {PersonalDetailsList, ReportAction} from '@src/types/onyx';

import type {Dispatch, SetStateAction} from 'react';

import {useEffect, useRef, useState} from 'react';

import type {ConciergeDraft} from './conciergeDraftState';

import {applyConciergeDraftEvent, CONCIERGE_DRAFT_STATUS, getCachedDraft, setCachedDraft} from './conciergeDraftState';

type MutableRef<T> = {
    current: T;
};

type PusherDraftPaceRefs = {
    finalRenderedHTMLRevealDurationRef: MutableRef<number>;
    finalRenderedHTMLRevealIntervalRef: MutableRef<ReturnType<typeof setInterval> | null>;
    finalRenderedHTMLRevealLastStageRef: MutableRef<number>;
    finalRenderedHTMLRevealStartedAtRef: MutableRef<number>;
    finalRenderedHTMLRevealTokensRef: MutableRef<RevealStages>;
    latestPusherDraftEventRef: MutableRef<ConciergeDraftEvent | null>;
    terminalPusherDraftEventRef: MutableRef<ConciergeDraftEvent | null>;
};

type PusherDraftPacingRuntime = PusherDraftPaceRefs & {
    personalDetailsListRef: MutableRef<PersonalDetailsList | undefined>;
    completedReportActionIDsRef: MutableRef<Set<string>>;
    currentDraftRef: MutableRef<ConciergeDraft | null>;
    reportID: string;
    setDraft: Dispatch<SetStateAction<ConciergeDraft | null>>;
    visibleSequenceRef: MutableRef<number>;
};

const MAX_INTERRUPTED_DRAFTS = 100;
// Keep recent endings across chat remounts so a delayed start cannot reopen a draft.
const interruptedDraftSequences = new Map<string, number>();
const PUSHER_DRAFT_EVENT_TYPES = [
    Pusher.TYPE.CONCIERGE_DRAFT_STARTED,
    Pusher.TYPE.CONCIERGE_DRAFT_UPDATED,
    Pusher.TYPE.CONCIERGE_DRAFT_COMPLETED,
    Pusher.TYPE.CONCIERGE_DRAFT_FAILED,
    Pusher.TYPE.CONCIERGE_DRAFT_CLEARED,
] as const;

function buildPusherDraftEventFromCachedDraft(
    reportID: string,
    draft: ConciergeDraft | null,
    status: ConciergeDraftEvent['status'] = CONCIERGE_DRAFT_STATUS.UPDATED,
): ConciergeDraftEvent | null {
    if (!draft?.pusherTargetFinalRenderedHTML) {
        return null;
    }

    return {
        reportID,
        reportActionID: draft.reportAction.reportActionID,
        streamSessionID: draft.streamSessionID,
        sequence: draft.pusherTargetSequence ?? 0,
        status,
        created: draft.reportAction.created,
        finalRenderedHTML: draft.pusherTargetFinalRenderedHTML,
        bodyHTML: draft.isPusherTargetDraftUpdate ? draft.pusherTargetFinalRenderedHTML : undefined,
        terminalReason: draft.terminalReason,
    };
}

function stopFinalRenderedHTMLReveal(runtime: PusherDraftPaceRefs) {
    const {finalRenderedHTMLRevealIntervalRef} = runtime;

    if (!finalRenderedHTMLRevealIntervalRef.current) {
        return;
    }

    clearInterval(finalRenderedHTMLRevealIntervalRef.current);
    finalRenderedHTMLRevealIntervalRef.current = null;
}

function resetPusherDraftPace(runtime: PusherDraftPaceRefs) {
    const {
        finalRenderedHTMLRevealDurationRef,
        finalRenderedHTMLRevealLastStageRef,
        finalRenderedHTMLRevealStartedAtRef,
        finalRenderedHTMLRevealTokensRef,
        latestPusherDraftEventRef,
        terminalPusherDraftEventRef,
    } = runtime;

    stopFinalRenderedHTMLReveal(runtime);
    latestPusherDraftEventRef.current = null;
    terminalPusherDraftEventRef.current = null;
    finalRenderedHTMLRevealDurationRef.current = 0;
    finalRenderedHTMLRevealTokensRef.current = EMPTY_REVEAL_STAGES;
    finalRenderedHTMLRevealStartedAtRef.current = 0;
    finalRenderedHTMLRevealLastStageRef.current = 0;
}

function clearCachedPusherDraft(runtime: PusherDraftPaceRefs & Pick<PusherDraftPacingRuntime, 'completedReportActionIDsRef' | 'currentDraftRef' | 'reportID' | 'setDraft'>) {
    const {completedReportActionIDsRef, currentDraftRef, reportID, setDraft} = runtime;

    // Clearing the display must not let delayed Pusher events restart a completed reply.
    // Unfinished drafts cleared on reconnect can still resume.
    if (currentDraftRef.current?.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
        completedReportActionIDsRef.current.add(currentDraftRef.current.reportAction.reportActionID);
    }

    resetPusherDraftPace(runtime);
    currentDraftRef.current = null;
    setCachedDraft(reportID, null);
    setDraft(null);
}

function cacheDraftWithPusherPaceState(runtime: PusherDraftPacingRuntime, nextDraft: ConciergeDraft | null): ConciergeDraft | null {
    const {currentDraftRef, latestPusherDraftEventRef, reportID, terminalPusherDraftEventRef} = runtime;

    if (!nextDraft) {
        currentDraftRef.current = null;
        setCachedDraft(reportID, null);
        return null;
    }

    const latestPusherDraftEvent = latestPusherDraftEventRef.current;
    let nextDraftWithPusherPaceState = nextDraft;
    if (latestPusherDraftEvent?.finalRenderedHTML && nextDraft.status !== CONCIERGE_DRAFT_STATUS.COMPLETED) {
        nextDraftWithPusherPaceState = {
            ...nextDraft,
            pusherTargetFinalRenderedHTML: latestPusherDraftEvent.finalRenderedHTML,
            isPusherTargetDraftUpdate: !!latestPusherDraftEvent.bodyHTML,
            pusherTargetSequence: latestPusherDraftEvent.sequence,
            pusherTerminalEvent: terminalPusherDraftEventRef.current ?? undefined,
        };
    } else if (terminalPusherDraftEventRef.current) {
        nextDraftWithPusherPaceState = {
            ...nextDraftWithPusherPaceState,
            pusherTerminalEvent: terminalPusherDraftEventRef.current,
        };
    }

    currentDraftRef.current = nextDraftWithPusherPaceState;
    setCachedDraft(reportID, nextDraftWithPusherPaceState);
    return nextDraftWithPusherPaceState;
}

function publishVisibleEvent(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent, status?: ConciergeDraftEvent['status'], finalRenderedHTML?: string) {
    const {personalDetailsListRef, reportID, setDraft, visibleSequenceRef} = runtime;

    // Local optimistic reveals also advance the draft sequence. Reconciliation must
    // publish a newer event even when the Pusher pacer has not emitted those stages.
    visibleSequenceRef.current = Math.max(visibleSequenceRef.current, runtime.currentDraftRef.current?.sequence ?? 0) + 1;
    const visibleStatus = status ?? event.status;
    const visibleEvent = {
        ...event,
        ...(finalRenderedHTML !== undefined ? {finalRenderedHTML} : {}),
        sequence: visibleSequenceRef.current,
        status: visibleStatus,
    };
    setDraft((currentDraft) => {
        const next = applyConciergeDraftEvent(currentDraft, visibleEvent, reportID, personalDetailsListRef.current);
        return cacheDraftWithPusherPaceState(runtime, next);
    });
}

function getRevealStageForCurrentDraft(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent, tokens: RevealStages): number {
    const {currentDraftRef} = runtime;
    const currentDraft = currentDraftRef.current;
    if (!currentDraft || currentDraft.streamSessionID !== event.streamSessionID) {
        return 0;
    }

    const currentHTML = stripFollowupListFromHtml(getReportActionHtml(currentDraft.reportAction));
    if (!currentHTML) {
        return 0;
    }

    const stage = findRevealStage(tokens, currentHTML);
    if (stage !== -1) {
        return stage;
    }

    // A finished reveal shows the server's HTML, and serializing it into stages changes some characters into entities, like ’ into &rsquo;.
    const serializedStage = findRevealStage(tokens, tokenizeForReveal(currentHTML).at(-1) ?? '');

    // When the HTML on screen came from another renderer, show the whole reply at once so it does not start over.
    return serializedStage === -1 ? tokens.length - 1 : serializedStage;
}

/** Returns the event to reveal, using the server's HTML of a draft update when it has one, so the draft matches the saved reply. */
function getDraftEventToReveal(event: ConciergeDraftEvent): ConciergeDraftEvent {
    if (!event.bodyHTML) {
        return event;
    }

    return {...event, finalRenderedHTML: event.bodyHTML};
}

/** A draft update ends its reveal still updating until the server sends the completion that follows it. */
function getFinalRenderedHTMLRevealEndStatus(runtime: PusherDraftPaceRefs, event: ConciergeDraftEvent): ConciergeDraftEvent['status'] {
    const terminalEvent = runtime.terminalPusherDraftEventRef.current;
    const isCompletedByServer = terminalEvent?.streamSessionID === event.streamSessionID && terminalEvent.sequence > event.sequence;
    return !event.bodyHTML || isCompletedByServer ? CONCIERGE_DRAFT_STATUS.COMPLETED : CONCIERGE_DRAFT_STATUS.UPDATED;
}

function tickFinalRenderedHTMLReveal(runtime: PusherDraftPacingRuntime) {
    const {finalRenderedHTMLRevealDurationRef, finalRenderedHTMLRevealLastStageRef, finalRenderedHTMLRevealStartedAtRef, finalRenderedHTMLRevealTokensRef, latestPusherDraftEventRef} =
        runtime;
    const event = latestPusherDraftEventRef.current;
    const finalRenderedHTML = event?.finalRenderedHTML ?? '';
    const tokens = finalRenderedHTMLRevealTokensRef.current;

    if (!event || !finalRenderedHTML || tokens.length <= 1) {
        stopFinalRenderedHTMLReveal(runtime);
        return;
    }

    const lastIndex = tokens.length - 1;
    const elapsed = Date.now() - finalRenderedHTMLRevealStartedAtRef.current;
    const effectiveDuration = finalRenderedHTMLRevealDurationRef.current || getRevealDurationMS(tokens.length);
    const progress = easeOut(elapsed / effectiveDuration);
    const stage = Math.min(lastIndex, Math.ceil(progress * lastIndex));
    const shouldComplete = progress >= 1 || elapsed >= TRICKLE_HARD_CAP_MS;

    if (shouldComplete) {
        publishVisibleEvent(runtime, event, getFinalRenderedHTMLRevealEndStatus(runtime, event), finalRenderedHTML);
        stopFinalRenderedHTMLReveal(runtime);
        return;
    }

    if (stage <= finalRenderedHTMLRevealLastStageRef.current) {
        return;
    }

    finalRenderedHTMLRevealLastStageRef.current = stage;
    publishVisibleEvent(runtime, event, CONCIERGE_DRAFT_STATUS.UPDATED, tokens.at(stage) ?? '');
}

function startFinalRenderedHTMLReveal(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent, remainingDurationMS?: number) {
    const {
        finalRenderedHTMLRevealDurationRef,
        finalRenderedHTMLRevealIntervalRef,
        finalRenderedHTMLRevealLastStageRef,
        finalRenderedHTMLRevealStartedAtRef,
        finalRenderedHTMLRevealTokensRef,
        latestPusherDraftEventRef,
    } = runtime;
    const finalRenderedHTML = event.finalRenderedHTML ?? '';
    if (!finalRenderedHTML) {
        return;
    }

    // Followups include hidden pregenerated answers. Reveal only the visible answer body,
    // then publish the complete original HTML so buttons never expose partial responses.
    const tokens = tokenizeForReveal(stripFollowupListFromHtml(finalRenderedHTML) ?? '');
    stopFinalRenderedHTMLReveal(runtime);
    latestPusherDraftEventRef.current = event;

    const currentStage = getRevealStageForCurrentDraft(runtime, event, tokens);

    // A draft update starts small and grows, so it trickles even while it is short.
    if ((!event.bodyHTML && tokens.length < MIN_TRICKLE_TOKEN_COUNT) || currentStage === tokens.length - 1) {
        finalRenderedHTMLRevealDurationRef.current = 0;
        finalRenderedHTMLRevealTokensRef.current = EMPTY_REVEAL_STAGES;
        finalRenderedHTMLRevealStartedAtRef.current = 0;
        finalRenderedHTMLRevealLastStageRef.current = 0;
        publishVisibleEvent(runtime, event, getFinalRenderedHTMLRevealEndStatus(runtime, event), finalRenderedHTML);
        return;
    }

    const lastIndex = tokens.length - 1;
    const initialStage = Math.max(1, Math.min(lastIndex, currentStage));
    const initialProgress = initialStage / lastIndex;
    const initialElapsedRatio = 1 - Math.sqrt(1 - initialProgress);
    const effectiveDuration = remainingDurationMS ? remainingDurationMS / Math.max(0.001, 1 - initialElapsedRatio) : getRevealDurationMS(tokens.length);
    const elapsedOffset = initialElapsedRatio * effectiveDuration;

    finalRenderedHTMLRevealDurationRef.current = effectiveDuration;
    finalRenderedHTMLRevealTokensRef.current = tokens;
    finalRenderedHTMLRevealStartedAtRef.current = Date.now() - elapsedOffset;
    finalRenderedHTMLRevealLastStageRef.current = initialStage;
    publishVisibleEvent(runtime, event, event.status === CONCIERGE_DRAFT_STATUS.STARTED ? CONCIERGE_DRAFT_STATUS.STARTED : CONCIERGE_DRAFT_STATUS.UPDATED, tokens.at(initialStage) ?? '');

    if (finalRenderedHTMLRevealIntervalRef.current) {
        return;
    }

    finalRenderedHTMLRevealIntervalRef.current = setInterval(() => tickFinalRenderedHTMLReveal(runtime), TICK_INTERVAL_MS);
}

function getNewestPusherDraftLifecycleEvent(runtime: PusherDraftPacingRuntime): ConciergeDraftEvent | null {
    const target = runtime.latestPusherDraftEventRef.current;
    const terminalEvent = runtime.terminalPusherDraftEventRef.current;

    if (!target) {
        return terminalEvent;
    }

    if (!terminalEvent || target.streamSessionID !== terminalEvent.streamSessionID) {
        return target;
    }

    return terminalEvent.sequence > target.sequence ? terminalEvent : target;
}

function isContentFreeTerminalEvent(event: ConciergeDraftEvent | null): boolean {
    return event?.status === CONCIERGE_DRAFT_STATUS.COMPLETED && !event.finalRenderedHTML;
}

/** Completes the visible draft when the server's completion arrives after its reveal finished. */
function completeRevealedDraft(runtime: PusherDraftPacingRuntime) {
    const {currentDraftRef, finalRenderedHTMLRevealIntervalRef, latestPusherDraftEventRef, terminalPusherDraftEventRef} = runtime;
    const terminalEvent = terminalPusherDraftEventRef.current;
    const currentDraft = currentDraftRef.current;
    if (!terminalEvent || currentDraft?.streamSessionID !== terminalEvent.streamSessionID || currentDraft.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
        return;
    }

    // A running reveal completes on its last step. Caching the completion now keeps it if the chat remounts first.
    if (finalRenderedHTMLRevealIntervalRef.current) {
        cacheDraftWithPusherPaceState(runtime, currentDraft);
        return;
    }

    const latestEvent = latestPusherDraftEventRef.current;
    publishVisibleEvent(runtime, latestEvent ?? terminalEvent, CONCIERGE_DRAFT_STATUS.COMPLETED, latestEvent?.finalRenderedHTML);
}

function isDraftInterruption(event: ConciergeDraftEvent): boolean {
    return event.status === CONCIERGE_DRAFT_STATUS.FAILED || event.status === CONCIERGE_DRAFT_STATUS.CLEARED;
}

function isStalePusherDraftEventAgainstTarget(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent, latestEvent: ConciergeDraftEvent | null): boolean {
    const {completedReportActionIDsRef, currentDraftRef, reportID} = runtime;

    if (event.reportID !== reportID || completedReportActionIDsRef.current.has(event.reportActionID)) {
        return true;
    }

    const interruptedSequence = interruptedDraftSequences.get(event.streamSessionID);
    // Each mounted view needs to apply the ending to its own draft.
    if (interruptedSequence !== undefined && (event.sequence < interruptedSequence || (event.sequence === interruptedSequence && !isDraftInterruption(event)))) {
        return true;
    }

    if (latestEvent?.streamSessionID === event.streamSessionID && event.sequence <= latestEvent.sequence) {
        return true;
    }

    const activeStreamSessionID = isContentFreeTerminalEvent(latestEvent)
        ? currentDraftRef.current?.streamSessionID
        : (latestEvent?.streamSessionID ?? currentDraftRef.current?.streamSessionID);
    return !!activeStreamSessionID && activeStreamSessionID !== event.streamSessionID && event.status !== CONCIERGE_DRAFT_STATUS.STARTED && event.status !== CONCIERGE_DRAFT_STATUS.UPDATED;
}

function isStalePusherDraftEvent(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent): boolean {
    return isStalePusherDraftEventAgainstTarget(runtime, event, getNewestPusherDraftLifecycleEvent(runtime));
}

function retireInterruptedPusherDraft(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent, latestEvent: ConciergeDraftEvent | null): boolean {
    if (event.reportID !== runtime.reportID) {
        return false;
    }

    const shouldIgnore = isStalePusherDraftEventAgainstTarget(runtime, event, latestEvent);

    // A failed or cleared event can overtake the start, even while a different reply is visible.
    if (event.sequence > (interruptedDraftSequences.get(event.streamSessionID) ?? 0)) {
        // Reinserting moves the entry to the end of the map so eviction keeps the most recently updated endings.
        interruptedDraftSequences.delete(event.streamSessionID);
        interruptedDraftSequences.set(event.streamSessionID, event.sequence);
        if (interruptedDraftSequences.size > MAX_INTERRUPTED_DRAFTS) {
            const oldestStreamSessionID = interruptedDraftSequences.keys().next().value;
            if (oldestStreamSessionID !== undefined) {
                interruptedDraftSequences.delete(oldestStreamSessionID);
            }
        }
    }
    if (shouldIgnore) {
        return false;
    }

    resetPusherDraftPace(runtime);
    publishVisibleEvent(runtime, event, event.status);
    return true;
}

function handlePusherDraftEvent(runtime: PusherDraftPacingRuntime, event: ConciergeDraftEvent) {
    const {terminalPusherDraftEventRef} = runtime;

    if (isDraftInterruption(event)) {
        retireInterruptedPusherDraft(runtime, event, getNewestPusherDraftLifecycleEvent(runtime));
        return;
    }

    if (isStalePusherDraftEvent(runtime, event)) {
        return;
    }

    if (event.finalRenderedHTML) {
        startFinalRenderedHTMLReveal(runtime, event);
        return;
    }

    if (event.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
        terminalPusherDraftEventRef.current = event;
        completeRevealedDraft(runtime);
    }
}

function handlePusherDraftEvents(runtime: PusherDraftPacingRuntime, eventData: ConciergeDraftEventsEvent) {
    const {terminalPusherDraftEventRef} = runtime;
    let latestAcceptedEvent: ConciergeDraftEvent | null = null;
    let completedEvent: ConciergeDraftEvent | null = null;
    let finalRenderedHTMLEvent: ConciergeDraftEvent | null = null;

    for (const event of eventData.events) {
        const latestEvent = latestAcceptedEvent ?? getNewestPusherDraftLifecycleEvent(runtime);
        if (isDraftInterruption(event)) {
            if (retireInterruptedPusherDraft(runtime, event, latestEvent)) {
                return;
            }
            continue;
        }

        if (isStalePusherDraftEventAgainstTarget(runtime, event, latestEvent)) {
            continue;
        }

        if (event.finalRenderedHTML) {
            finalRenderedHTMLEvent = event;
        }

        if (event.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
            completedEvent = event;
        }

        if (event.finalRenderedHTML || event.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
            latestAcceptedEvent = event;
        }
    }

    if (isContentFreeTerminalEvent(completedEvent)) {
        terminalPusherDraftEventRef.current = completedEvent;
    }

    if (finalRenderedHTMLEvent) {
        startFinalRenderedHTMLReveal(runtime, finalRenderedHTMLEvent);
    } else if (isContentFreeTerminalEvent(completedEvent)) {
        completeRevealedDraft(runtime);
    }
}

function resumeCachedPusherDraftPace(runtime: PusherDraftPacingRuntime) {
    const latestEvent = runtime.latestPusherDraftEventRef.current;
    if (latestEvent?.finalRenderedHTML) {
        startFinalRenderedHTMLReveal(runtime, latestEvent);
    }
}

function usePusherDraftPacing(reportID: string, isActive: boolean) {
    // Lazy-init from the module-level cache so a remount (ReportScreen
    // unmount/remount on chat-switch) restores the in-progress draft on the
    // first paint instead of flashing the synthetic bubble away.
    const [draft, setDraft] = useState<ConciergeDraft | null>(() => getCachedDraft(reportID));
    const currentDraftRef = useRef<ConciergeDraft | null>(draft);
    const completedReportActionIDsRef = useRef(new Set<string>());
    const visibleSequenceRef = useRef(draft?.sequence ?? 0);
    const latestPusherDraftEventRef = useRef<ConciergeDraftEvent | null>(buildPusherDraftEventFromCachedDraft(reportID, draft));
    const terminalPusherDraftEventRef = useRef<ConciergeDraftEvent | null>(draft?.pusherTerminalEvent ?? null);
    const finalRenderedHTMLRevealDurationRef = useRef(0);
    const finalRenderedHTMLRevealIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const finalRenderedHTMLRevealTokensRef = useRef<RevealStages>(EMPTY_REVEAL_STAGES);
    const finalRenderedHTMLRevealStartedAtRef = useRef(0);
    const finalRenderedHTMLRevealLastStageRef = useRef(0);
    // The processing indicator can clear before the saved reply arrives. Keep pacing until the list reconciles the draft.
    const shouldSubscribe = isActive || !!draft;
    // Omitting the selector avoids deep comparisons of the full list. Inactive chats ignore personal details updates.
    const [personalDetailsList] = useAllPersonalDetails(shouldSubscribe ? undefined : () => undefined);
    const personalDetailsListRef = useRef(personalDetailsList);
    useEffect(() => {
        personalDetailsListRef.current = personalDetailsList;
    }, [personalDetailsList]);
    const [pendingLocalReportActionID] = useOnyx(`${ONYXKEYS.COLLECTION.PENDING_CONCIERGE_RESPONSE}${reportID}`, {
        selector: (pendingResponse) => pendingResponse?.reportAction.reportActionID,
    });

    const clearDraft = () => {
        clearCachedPusherDraft({
            completedReportActionIDsRef,
            currentDraftRef,
            finalRenderedHTMLRevealDurationRef,
            finalRenderedHTMLRevealIntervalRef,
            finalRenderedHTMLRevealLastStageRef,
            finalRenderedHTMLRevealStartedAtRef,
            finalRenderedHTMLRevealTokensRef,
            latestPusherDraftEventRef,
            terminalPusherDraftEventRef,
            reportID,
            setDraft,
        });
    };

    const dispatchLocalDraftEvent = (event: ConciergeDraftEvent) => {
        resetPusherDraftPace({
            finalRenderedHTMLRevealDurationRef,
            finalRenderedHTMLRevealIntervalRef,
            finalRenderedHTMLRevealLastStageRef,
            finalRenderedHTMLRevealStartedAtRef,
            finalRenderedHTMLRevealTokensRef,
            latestPusherDraftEventRef,
            terminalPusherDraftEventRef,
        });
        setDraft((currentDraft) => {
            const next = applyConciergeDraftEvent(currentDraft, event, reportID, personalDetailsListRef.current);
            currentDraftRef.current = next;
            setCachedDraft(reportID, next);
            return next;
        });
    };

    const revealDraftFromReportAction = (reportAction: ReportAction) => {
        const currentDraft = currentDraftRef.current;
        const finalRenderedHTML = getReportActionHtml(reportAction);

        if (!currentDraft || currentDraft.reportAction.reportActionID !== reportAction.reportActionID || !finalRenderedHTML) {
            return;
        }

        // A completed reply belongs to the persisted action. Followup selection or other
        // later edits must not turn it back into a streaming draft.
        if (currentDraft.status === CONCIERGE_DRAFT_STATUS.COMPLETED) {
            clearDraft();
            return;
        }

        // The local reveal already accelerates when this saved action arrives. Let it
        // finish before reconciliation takes over, so two timers cannot advance the same draft.
        if (pendingLocalReportActionID === reportAction.reportActionID) {
            return;
        }

        const latestPusherDraftEvent = latestPusherDraftEventRef.current;
        // A reveal of the finished reply completes on its own. A streamed draft update needs the saved reply to complete.
        if (latestPusherDraftEvent?.reportActionID === reportAction.reportActionID && !latestPusherDraftEvent.bodyHTML && latestPusherDraftEvent.finalRenderedHTML === finalRenderedHTML) {
            return;
        }

        const sequence = Math.max(currentDraft.sequence, latestPusherDraftEvent?.sequence ?? 0, visibleSequenceRef.current) + 1;
        startFinalRenderedHTMLReveal(
            {
                personalDetailsListRef,
                completedReportActionIDsRef,
                currentDraftRef,
                finalRenderedHTMLRevealDurationRef,
                finalRenderedHTMLRevealIntervalRef,
                finalRenderedHTMLRevealLastStageRef,
                finalRenderedHTMLRevealStartedAtRef,
                finalRenderedHTMLRevealTokensRef,
                latestPusherDraftEventRef,
                terminalPusherDraftEventRef,
                reportID,
                setDraft,
                visibleSequenceRef,
            },
            {
                reportID,
                reportActionID: reportAction.reportActionID,
                streamSessionID: latestPusherDraftEvent?.streamSessionID ?? currentDraft.streamSessionID,
                sequence,
                status: CONCIERGE_DRAFT_STATUS.COMPLETED,
                created: reportAction.created,
                actorAccountID: reportAction.actorAccountID,
                finalRenderedHTML,
            },
            ACCELERATED_REMAINING_MS,
        );
    };

    useEffect(() => {
        if (!shouldSubscribe) {
            return;
        }

        const runtime = {
            personalDetailsListRef,
            completedReportActionIDsRef,
            currentDraftRef,
            finalRenderedHTMLRevealDurationRef,
            finalRenderedHTMLRevealIntervalRef,
            finalRenderedHTMLRevealLastStageRef,
            finalRenderedHTMLRevealStartedAtRef,
            finalRenderedHTMLRevealTokensRef,
            latestPusherDraftEventRef,
            terminalPusherDraftEventRef,
            reportID,
            setDraft,
            visibleSequenceRef,
        };
        const channelName = getReportChannelName(reportID);
        const unregisterResubscribe = Pusher.onChannelResubscribe(channelName, () => {
            clearCachedPusherDraft(runtime);
        });

        const draftEventSubscriptions = [
            {
                eventType: Pusher.TYPE.CONCIERGE_DRAFT_EVENTS,
                listener: Pusher.subscribe(channelName, Pusher.TYPE.CONCIERGE_DRAFT_EVENTS, (eventData: ConciergeDraftEventsEvent) => {
                    handlePusherDraftEvents(runtime, {...eventData, events: eventData.events.map(getDraftEventToReveal)});
                }),
            },
            ...PUSHER_DRAFT_EVENT_TYPES.map((eventType) => ({
                eventType,
                listener: Pusher.subscribe(channelName, eventType, (eventData: ConciergeDraftEvent) => {
                    handlePusherDraftEvent(runtime, getDraftEventToReveal(eventData));
                }),
            })),
        ];

        const subscriptions = draftEventSubscriptions.map(({eventType, listener}) => {
            listener.catch((error: unknown) => {
                Log.hmmm('Failed to subscribe to Pusher concierge draft events', {eventType, reportID, error});
            });

            return listener;
        });

        resumeCachedPusherDraftPace(runtime);
        const unsubscribeVisibility = Visibility.onVisibilityChange(() => {
            if (!Visibility.isVisible() || !finalRenderedHTMLRevealIntervalRef.current) {
                return;
            }

            tickFinalRenderedHTMLReveal(runtime);
        });

        return () => {
            unsubscribeVisibility();
            stopFinalRenderedHTMLReveal(runtime);
            unregisterResubscribe();
            for (const subscription of subscriptions) {
                subscription.unsubscribe();
            }
        };
    }, [reportID, shouldSubscribe]);

    return {clearDraft, dispatchLocalDraftEvent, draft, revealDraftFromReportAction};
}

export default usePusherDraftPacing;
