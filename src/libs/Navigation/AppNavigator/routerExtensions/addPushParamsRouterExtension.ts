import compoundParamsKey from '@libs/compoundParamsKey';
import type {PlatformStackNavigationState, PlatformStackRouterFactory, PlatformStackRouterOptions} from '@libs/Navigation/PlatformStackNavigation/types';
import type {GoBackAction, SetParamsAction} from '@libs/Navigation/types';
import {cancelPendingFocusRestore, notifyPushParamsBackward, notifyPushParamsForward} from '@libs/NavigationFocusReturn';
import {isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';

import type {ParamListBase, PartialState, Router, RouterConfigOptions, StackActionType} from '@react-navigation/native';

import {CommonActions} from '@react-navigation/native';

import type {PushParamsActionType, PushParamsNavigationState, PushParamsRouterAction} from './types';

import {enhanceStateWithHistory} from './utils';

function preserveHistoryForRoutes(oldHistory: unknown[], routes: Array<{key?: string}>): unknown[] {
    const remainingKeys = new Set(routes.map((r) => r.key));
    // Keep string history markers and anything else that is not a route snapshot; drop only route snapshots whose route is gone.
    return oldHistory.filter((entry) => !isRecord(entry) || typeof entry.key !== 'string' || remainingKeys.has(entry.key));
}

// noop=match at cursor; backward/forward=move cursor to match; ambiguous=same compound at cursor±1 (see ambiguous branch); unknown=target not in history.
type ResetOutcome = {type: 'noop'; cursor: number} | {type: 'backward'; cursor: number} | {type: 'forward'; cursor: number} | {type: 'ambiguous'; cursor: number} | {type: 'unknown'};

/**
 * Classifies a RESET's target against our PUSH_PARAMS history + cursor so the caller fires the right focus-return notification and updates the cursor.
 * Without the 'noop' branch, `useNavigationResetOnLayoutChange`'s reflexive `reset(getState())` on window resize would be treated as a real navigation — cancelling any pending Esc-triggered focus restore so focus never returns to the trigger.
 */
function resolveCursorForReset(history: unknown[], currentCursor: number, newFocused: {key: string; params: unknown}): ResetOutcome {
    const inRange = currentCursor >= 0 && currentCursor < history.length;
    // Snapped cursor drives direction inference only; adjacent probes are gated on inRange.
    const cursor = inRange ? currentCursor : history.length - 1;
    const newCompound = compoundParamsKey(newFocused.key, newFocused.params);

    const matchAt = (index: number): boolean => {
        if (index < 0 || index >= history.length) {
            return false;
        }
        const entry = history.at(index);
        if (!isRecord(entry) || entry.key !== newFocused.key) {
            return false;
        }
        return compoundParamsKey(entry.key, entry.params) === newCompound;
    };

    if (inRange) {
        if (matchAt(cursor)) {
            // Same compound at cursor (e.g. useNavigationResetOnLayoutChange).
            return {type: 'noop', cursor};
        }
        const forwardMatches = matchAt(cursor + 1);
        const backwardMatches = matchAt(cursor - 1);
        if (forwardMatches && backwardMatches) {
            // Direction unknowable from state — cursor forward (keeps goBack alive), caller fires backward notify (WCAG 2.4.3).
            return {type: 'ambiguous', cursor: cursor + 1};
        }
        if (forwardMatches) {
            return {type: 'forward', cursor: cursor + 1};
        }
        if (backwardMatches) {
            return {type: 'backward', cursor: cursor - 1};
        }
    }
    // Non-adjacent jump or out-of-range cursor: scan for the NEAREST match to cursor. Forward wins on distance ties.
    let bestIndex = -1;
    let bestDistance = Infinity;
    for (let index = 0; index < history.length; index += 1) {
        if (!matchAt(index)) {
            continue;
        }
        const distance = Math.abs(index - cursor);
        if (distance < bestDistance || (distance === bestDistance && index > cursor)) {
            bestIndex = index;
            bestDistance = distance;
        }
    }
    if (bestIndex === -1) {
        return {type: 'unknown'};
    }
    return bestIndex < cursor ? {type: 'backward', cursor: bestIndex} : {type: 'forward', cursor: bestIndex};
}

/**
 * The last history index is ambiguous when params repeat (A, B, then A again), so the position in history is tracked explicitly.
 * It is stored in the state because React Navigation evaluates actions it never commits: `canGoBack()` runs GO_BACK through
 * the router, and that evaluation must not move the position. A state without a stored position shows its last history entry.
 */
function getHistoryPosition(state: PushParamsNavigationState): number {
    return state.pushParamsHistoryPosition ?? (state.history?.length ?? 0) - 1;
}

/** Rebuilds history with one entry per route. The position moves to the last entry, because the one the state carried belonged to the replaced history. */
function rebuildHistoryFromRoutes(state: PlatformStackNavigationState<ParamListBase>) {
    const stateWithHistory = enhanceStateWithHistory(state);
    return {...stateWithHistory, pushParamsHistoryPosition: stateWithHistory.history.length - 1};
}

function isSetParamsAction(action: PushParamsRouterAction): action is SetParamsAction {
    return action.type === CONST.NAVIGATION.ACTION_TYPE.SET_PARAMS;
}

function isPushParamsAction(action: PushParamsRouterAction): action is PushParamsActionType {
    return action.type === CONST.NAVIGATION.ACTION_TYPE.PUSH_PARAMS;
}

function isGoBackAction(action: PushParamsRouterAction): action is GoBackAction {
    return action.type === CONST.NAVIGATION.ACTION_TYPE.GO_BACK;
}

function isPopAction(action: PushParamsRouterAction): boolean {
    return action.type === CONST.NAVIGATION.ACTION_TYPE.POP;
}

/**
 * Higher-order function that extends a stack router with push-params history functionality.
 * It maintains a separate history stack of route snapshots that can diverge from the routes array,
 * enabling back-navigation through param changes (via PUSH_PARAMS) without requiring additional routes.
 *
 * This extension handles:
 * - PUSH_PARAMS: sets params on the focused route and appends a snapshot to history
 * - GO_BACK/POP: reverts params to the previous snapshot when surplus history exists for the same route
 * - SET_PARAMS: preserves existing history unchanged
 * - RESET: preserves history entries for routes that survive the reset
 *
 * TODO: Remove this custom history extension after upgrading to React Navigation 8,
 * which has built-in support for a PUSH_PARAMS-like action.
 *
 * NOTE: The PUSH_PARAMS approach is heuristic and only works in the current setup for the
 * SearchFullscreenNavigator. It may break if new screens are added to that navigator or if
 * other structural changes are made to the navigation hierarchy.
 */
function addPushParamsRouterExtension<RouterOptions extends PlatformStackRouterOptions = PlatformStackRouterOptions>(
    originalRouter: PlatformStackRouterFactory<ParamListBase, RouterOptions>,
) {
    return (options: RouterOptions): Router<PlatformStackNavigationState<ParamListBase>, PushParamsRouterAction> => {
        const router = originalRouter(options);

        const getInitialState = (configOptions: RouterConfigOptions) => {
            const state = router.getInitialState(configOptions);
            return rebuildHistoryFromRoutes(state);
        };

        const getRehydratedState = (
            partialState: PartialState<PlatformStackNavigationState<ParamListBase>> | PlatformStackNavigationState<ParamListBase>,
            configOptions: RouterConfigOptions,
        ) => {
            const state = router.getRehydratedState(partialState, configOptions);
            return rebuildHistoryFromRoutes(state);
        };

        const getStateForAction = (state: PushParamsNavigationState, action: CommonActions.Action | StackActionType | PushParamsRouterAction, configOptions: RouterConfigOptions) => {
            const pushParamsHistoryPosition = getHistoryPosition(state);

            if (isPushParamsAction(action)) {
                const setParamsAction = CommonActions.setParams(action.payload.params);
                const stateWithUpdatedParams = router.getStateForAction(state, setParamsAction, configOptions);

                if (!stateWithUpdatedParams?.history) {
                    // Skip capture — the update didn't commit usable history, so any captured trigger would be orphan.
                    return stateWithUpdatedParams;
                }

                // setParams targets routes[state.index]; capture must follow or GO_BACK's compound-key lookup misses when focus is non-terminal (post-RESET).
                const outgoingRoute = state.routes.at(state.index) ?? state.routes.at(-1);
                if (outgoingRoute?.key) {
                    notifyPushParamsForward(outgoingRoute.key, outgoingRoute.params);
                }

                // `index` is typed optional on partial state — at(-1) fallback recovers the last route.
                const focusedRoute = stateWithUpdatedParams.routes.at(stateWithUpdatedParams.index ?? -1) ?? stateWithUpdatedParams.routes.at(-1);

                if (focusedRoute) {
                    // Mirror window.history.pushState: pushing mid-cursor discards forward entries.
                    const existingHistory = stateWithUpdatedParams.history;
                    const baseHistory =
                        pushParamsHistoryPosition >= 0 && pushParamsHistoryPosition < existingHistory.length - 1 ? existingHistory.slice(0, pushParamsHistoryPosition + 1) : existingHistory;
                    // No FIFO cap — useLinking decides push/replace by history.length delta; a fixed cap forces replaceState past the bound.
                    const newHistory = [...baseHistory, focusedRoute];
                    return {...stateWithUpdatedParams, history: newHistory, pushParamsHistoryPosition: newHistory.length - 1};
                }

                return stateWithUpdatedParams;
            }

            // No browser history on native — intercept GO_BACK/POP to revert params to the prior snapshot (what the browser does via popstate on web).
            if ((isGoBackAction(action) || isPopAction(action)) && state.history) {
                const routeHistoryEntries = state.history.filter((entry) => typeof entry !== 'string');

                if (routeHistoryEntries.length > state.routes.length) {
                    // Index-based, not at(-1) — must match the key PUSH_PARAMS captured under.
                    const focusedRoute = state.routes.at(state.index) ?? state.routes.at(-1);
                    if (focusedRoute) {
                        // Cursor-relative, not last-two: last-two drifts out of sync after a mid-cursor browser-back RESET.
                        const history = state.history;
                        const currentIdx = pushParamsHistoryPosition >= 0 && pushParamsHistoryPosition < history.length ? pushParamsHistoryPosition : history.length - 1;
                        const currentEntry = history.at(currentIdx);

                        if (isRecord(currentEntry) && currentEntry.key === focusedRoute.key) {
                            let prevIdx = -1;
                            for (let i = currentIdx - 1; i >= 0; i -= 1) {
                                const e = history.at(i);
                                if (isRecord(e) && e.key === focusedRoute.key) {
                                    prevIdx = i;
                                    break;
                                }
                            }

                            const prevEntry = history.at(prevIdx);
                            // React Navigation types history entries as unknown, so check that the snapshot's params are valid route params before restoring them.
                            if (prevIdx >= 0 && isRecord(prevEntry) && (prevEntry.params === undefined || isRecord(prevEntry.params))) {
                                const targetParams = prevEntry.params;
                                const routes = [...state.routes];
                                routes[state.index] = {
                                    ...focusedRoute,
                                    params: targetParams,
                                };

                                if (focusedRoute.key) {
                                    notifyPushParamsBackward(focusedRoute.key, targetParams);
                                }

                                // Pop only when cursor was at the end; mid-cursor preserves so browser-forward can still reach skipped entries.
                                const cursorAtEnd = currentIdx === history.length - 1;
                                const newHistory = cursorAtEnd ? history.slice(0, -1) : history;

                                return {
                                    ...state,
                                    routes,
                                    history: newHistory,
                                    pushParamsHistoryPosition: prevIdx,
                                };
                            }
                        }
                    }
                }

                // Fallback: let StackRouter pop, but preserve history entries for surviving routes so snapshots aren't wiped by getRehydratedState.
                const newState = router.getStateForAction(state, action, configOptions);
                if (!newState) {
                    return null;
                }
                const preservedHistory = preserveHistoryForRoutes(state.history, newState.routes);
                // Sync cursor to the focused entry of the filtered history — same invariant as the fall-through path.
                return {
                    ...newState,
                    history: preservedHistory,
                    pushParamsHistoryPosition: preservedHistory.length - 1,
                };
            }

            const newState = router.getStateForAction(state, action, configOptions);

            if (!newState) {
                return null;
            }

            if (isSetParamsAction(action) && state.history) {
                return {
                    ...newState,
                    history: [...state.history],
                    pushParamsHistoryPosition,
                };
            }

            const rehydratedState = getRehydratedState(newState, configOptions);

            // RESET (e.g. web URL sync) would wipe PUSH_PARAMS snapshots via 1:1 rehydration — preserve entries for surviving routes.
            if (action.type === CONST.NAVIGATION.ACTION_TYPE.RESET && state.history) {
                // CommonActions.reset can install any index — pick the focused route, not routes.at(-1).
                const newFocused = rehydratedState.routes.at(rehydratedState.index) ?? rehydratedState.routes.at(-1);
                const history = state.history;
                let resetHistoryPosition = pushParamsHistoryPosition;
                if (newFocused?.key) {
                    const outcome = resolveCursorForReset(history, pushParamsHistoryPosition, {key: newFocused.key, params: newFocused.params});
                    if (outcome.type === 'backward' || outcome.type === 'ambiguous') {
                        // Ambiguous: cursor goes forward (per resolver) but we fire backward notify (WCAG 2.4.3 priority on direction-uncertain RESETs).
                        notifyPushParamsBackward(newFocused.key, newFocused.params);
                        resetHistoryPosition = outcome.cursor;
                    } else if (outcome.type === 'forward') {
                        cancelPendingFocusRestore();
                        resetHistoryPosition = outcome.cursor;
                    } else if (outcome.type === 'unknown') {
                        cancelPendingFocusRestore();
                        // Replace cursor entry to preserve history.length — useLinking interprets a shrink as goBack(delta), so a SET_PARAMS-then-layout-change-RESET would otherwise send the browser back N entries.
                        const preservedHistory = preserveHistoryForRoutes(history, rehydratedState.routes);
                        if (preservedHistory.length === 0) {
                            return {...rehydratedState, history: [newFocused], pushParamsHistoryPosition: 0};
                        }
                        // preserveHistoryForRoutes returns the same references, so indexOf remaps the cursor.
                        const cursorEntry = pushParamsHistoryPosition >= 0 && pushParamsHistoryPosition < history.length ? history.at(pushParamsHistoryPosition) : null;
                        const remappedCursor = cursorEntry ? preservedHistory.indexOf(cursorEntry) : -1;
                        const cursorIdx = remappedCursor >= 0 ? remappedCursor : preservedHistory.length - 1;
                        const updatedHistory = [...preservedHistory];
                        updatedHistory[cursorIdx] = newFocused;
                        return {...rehydratedState, history: updatedHistory, pushParamsHistoryPosition: cursorIdx};
                    }
                    // 'noop' — pending restore and cursor left intact.
                }

                const preservedHistory = preserveHistoryForRoutes(history, rehydratedState.routes);
                if (preservedHistory.length > 0) {
                    // Remap cursor when preservation removed entries — same logical entry, new index. `indexOf` reference-equality assumes `preserveHistoryForRoutes` doesn't clone; if it ever does, remap falls back to length-1.
                    if (preservedHistory.length !== history.length) {
                        const cursorEntry = resetHistoryPosition >= 0 && resetHistoryPosition < history.length ? history.at(resetHistoryPosition) : null;
                        if (cursorEntry) {
                            const remapped = preservedHistory.indexOf(cursorEntry);
                            resetHistoryPosition = remapped >= 0 ? remapped : preservedHistory.length - 1;
                        }
                    }
                    return {
                        ...rehydratedState,
                        history: preservedHistory,
                        pushParamsHistoryPosition: resetHistoryPosition,
                    };
                }
            }

            return rehydratedState;
        };

        return {
            ...router,
            getInitialState,
            getRehydratedState,
            getStateForAction,
        };
    };
}

export default addPushParamsRouterExtension;
export {resolveCursorForReset};
