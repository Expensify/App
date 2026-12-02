/**
 * Holds a Home to-do review on its current report while the user's action can still be undone. Submit via PDF marks
 * the report as submitted right away, but the user can cancel while the PDF is generating, which retracts it. The review
 * must not move on until the PDF is done, so a cancelled submission doesn't close the report and show "All done!".
 */

type HomeTodoReviewPause = {
    /** The report the review stays on */
    reportID: string;

    /** Whether the action was undone. The pause then lasts until the report shows it needs the action again. */
    isUndone: boolean;
};

let pause: HomeTodoReviewPause | undefined;

const listeners = new Set<() => void>();

function setPause(nextPause: HomeTodoReviewPause | undefined) {
    pause = nextPause;
    for (const listener of listeners) {
        listener();
    }
}

function subscribeToHomeTodoReviewPause(listener: () => void) {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
}

function getHomeTodoReviewPause() {
    return pause;
}

/** Call before the action changes the report, so the review never sees the change without the pause */
function pauseHomeTodoReview(reportID: string) {
    setPause({reportID, isUndone: false});
}

function resumeHomeTodoReview(reportID: string) {
    if (pause?.reportID !== reportID) {
        return;
    }
    setPause(undefined);
}

/** Keeps the review paused until the undo reaches the report, then the review resumes on its own */
function markHomeTodoReviewActionUndone(reportID: string) {
    if (pause?.reportID !== reportID) {
        return;
    }
    setPause({reportID, isUndone: true});
}

export {subscribeToHomeTodoReviewPause, getHomeTodoReviewPause, pauseHomeTodoReview, resumeHomeTodoReview, markHomeTodoReviewActionUndone};
export type {HomeTodoReviewPause};
