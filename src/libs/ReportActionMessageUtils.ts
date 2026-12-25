/**
 * Readers for a report action's message: pull the message entry, its html/text, and the normalized original message.
 */
import type {OnyxInputOrEntry} from '@src/types/onyx';
import type ReportAction from '@src/types/onyx/ReportAction';
import type {OriginalMessage} from '@src/types/onyx/ReportAction';
import type ReportActionName from '@src/types/onyx/ReportActionName';

import type {PartialReportAction} from './ReportUtils';

import {replaceAttachmentAnchorsWithText} from './AttachmentAnchorUtils';
import Parser from './Parser';
import stripFollowupListFromHtml from './ReportActionFollowupUtils/stripFollowupListFromHtml';

function getReportActionMessage(reportAction: PartialReportAction) {
    return Array.isArray(reportAction?.message) ? reportAction?.message.at(0) : reportAction?.message;
}

function getOriginalMessage<T extends ReportActionName>(reportAction: OnyxInputOrEntry<ReportAction<T>>): OriginalMessage<T> | undefined {
    // Reading the deprecated message/originalMessage fields is intentional because OldDot actions still populate them
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    const candidate = !Array.isArray(reportAction?.message) ? (reportAction?.message ?? reportAction?.originalMessage) : reportAction?.originalMessage;

    // Some legacy/OldDot report actions (e.g. card-imported expense updates) store a plain notification
    // string in `message`/`originalMessage` instead of the object shape declared by `OriginalMessage<T>`.
    // Downstream callers use the JS `in` operator on the result, which throws a TypeError on non-objects.
    // Normalize non-object values to undefined so the runtime matches the declared TypeScript contract.
    if (candidate === null || typeof candidate !== 'object') {
        return undefined;
    }
    return candidate as OriginalMessage<T>;
}

function getReportActionHtml(reportAction: PartialReportAction): string {
    return getReportActionMessage(reportAction)?.html ?? '';
}

/**
 * @param reportIDToName - names for the rooms the message mentions by reportID, so they aren't shown as #Hidden
 * @param accountIDToName - names for the users the message mentions by accountID
 */
function getReportActionText(reportAction: PartialReportAction, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>): string {
    const message = getReportActionMessage(reportAction);
    // Sometime html can be an empty string
    const text = stripFollowupListFromHtml(message?.html) || (message?.text ?? '');
    return text ? Parser.htmlToText(text, {reportIDToName, accountIDToName}) : '';
}

/**
 * @param reportIDToName - names for the rooms the HTML mentions by reportID, so they aren't shown as #Hidden
 * @param accountIDToName - names for the users the HTML mentions by accountID
 */
function getTextFromHtml(html?: string, reportActionID?: string, reportIDToName?: Record<string, string>, accountIDToName?: Record<string, string>): string {
    return html ? Parser.htmlToText(replaceAttachmentAnchorsWithText(html, reportActionID), {reportIDToName, accountIDToName}) : '';
}

export {getOriginalMessage, getReportActionHtml, getReportActionMessage, getReportActionText, getTextFromHtml};
