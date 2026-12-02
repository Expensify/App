import DateUtils from './DateUtils';
import {getServerAnchoredDBTime} from './NetworkState';

/**
 * Keeps a Home to-do review on a report while an action taken on it can still be cancelled. Submit via PDF submits the
 * report optimistically, but the user can cancel it until the PDF is generated, so the review must wait for that answer
 * instead of moving on as soon as the report looks submitted.
 */

type HomeTodoReviewAdvanceHold = {
    /** Whether the action is still waiting for the user's answer */
    isHeld: boolean;

    /** When the user last cancelled the action, so the row action it added no longer counts as taken */
    cancelledAt?: string;
};

const holds = new Map<string, HomeTodoReviewAdvanceHold>();
const listeners = new Set<() => void>();

function setHold(reportID: string, hold: HomeTodoReviewAdvanceHold) {
    holds.set(reportID, hold);
    for (const listener of listeners) {
        listener();
    }
}

function holdHomeTodoReviewAdvance(reportID: string) {
    setHold(reportID, {isHeld: true});
}

function releaseHomeTodoReviewAdvance(reportID: string, isCancelled: boolean) {
    if (!holds.get(reportID)?.isHeld) {
        return;
    }

    if (!isCancelled) {
        setHold(reportID, {isHeld: false});
        return;
    }

    // The later of the two clocks, so the cancelled row action is older than this whichever clock stamped it.
    const clientDBTime = DateUtils.getDBTime();
    const serverDBTime = getServerAnchoredDBTime();
    setHold(reportID, {isHeld: false, cancelledAt: clientDBTime > serverDBTime ? clientDBTime : serverDBTime});
}

function getHomeTodoReviewAdvanceHold(reportID: string): HomeTodoReviewAdvanceHold | undefined {
    return holds.get(reportID);
}

function subscribeToHomeTodoReviewAdvanceHold(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

export {holdHomeTodoReviewAdvance, releaseHomeTodoReviewAdvance, getHomeTodoReviewAdvanceHold, subscribeToHomeTodoReviewAdvanceHold};
export type {HomeTodoReviewAdvanceHold};
