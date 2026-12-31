/**
 * Subscriber registry for new report actions, kept out of the Report hub so callers can notify without importing it.
 */
import type ReportAction from '@src/types/onyx/ReportAction';

type ActionEventSource = 'local' | 'realtime';
type SubscriberCallback = (isFromCurrentUser: boolean, reportAction: ReportAction | undefined, source?: ActionEventSource) => void;

type ActionSubscriber = {
    reportID: string;
    callback: SubscriberCallback;
    isOnScreen?: () => boolean;
};

// New action subscriber array for report pages
let newActionSubscribers: ActionSubscriber[] = [];

/**
 * Enables the Report actions file to let the ReportActionsList know that a new comment has arrived in realtime for the current report
 * Add subscriber for report id
 * @param isOnScreen - Whether the subscribed list is on screen. A list that another screen covers stays subscribed.
 * @returns Remove subscriber for report id
 */
function subscribeToNewActionEvent(reportID: string, callback: SubscriberCallback, isOnScreen?: () => boolean): () => void {
    newActionSubscribers.push({callback, reportID, isOnScreen});
    return () => {
        newActionSubscribers = newActionSubscribers.filter((subscriber) => subscriber.reportID !== reportID);
    };
}

/** Notify the ReportActionsList that a new comment has arrived */
function notifyNewAction(reportID: string | string[] | undefined, reportAction: ReportAction | undefined, isFromCurrentUser: boolean, source: ActionEventSource = 'local') {
    if (!reportID) {
        return;
    }
    const ids = Array.isArray(reportID) ? reportID : [reportID];
    for (const id of ids) {
        const actionSubscriber = newActionSubscribers.find((subscriber) => subscriber.reportID === id);
        if (actionSubscriber) {
            actionSubscriber.callback(isFromCurrentUser, reportAction, source);
        }
    }
}

/** Whether the subscribed list of the report is on screen, so it can react to a new action right away */
function isNewActionSubscriberOnScreen(reportID: string): boolean {
    return newActionSubscribers.find((subscriber) => subscriber.reportID === reportID)?.isOnScreen?.() ?? false;
}

export {subscribeToNewActionEvent, notifyNewAction, isNewActionSubscriberOnScreen};
