import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import CONST from '@src/CONST';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report} from '@src/types/onyx';
import type {Message} from '@src/types/onyx/ReportAction';
import type ReportAction from '@src/types/onyx/ReportAction';

import type {OnyxEntry} from 'react-native-onyx';

import Navigation from './Navigation/Navigation';
import Parser from './Parser';
import {getReportActionHtml, getReportActionText} from './ReportActionMessageUtils';

/**
 * Check if the active route belongs to task edit flow.
 */
function isActiveTaskEditRoute(reportID: string | undefined): boolean {
    if (!reportID) {
        return false;
    }

    const activeRoute = Navigation.getActiveRouteWithoutParams();
    const taskEditSuffixes = [DYNAMIC_ROUTES.TASK_TITLE.path, DYNAMIC_ROUTES.TASK_ASSIGNEE.path, DYNAMIC_ROUTES.REPORT_DESCRIPTION.path] as const;

    return taskEditSuffixes.some((suffix) => activeRoute.endsWith(`/${suffix}`));
}

/**
 * Given the Task reportAction name, return the appropriate message to be displayed and copied to clipboard.
 */
function getTaskReportActionMessage(translate: LocalizedTranslate, action: OnyxEntry<ReportAction>): Pick<Message, 'text' | 'html'> {
    switch (action?.actionName) {
        case CONST.REPORT.ACTIONS.TYPE.TASK_COMPLETED:
            return {text: translate('task.messages.completed')};
        case CONST.REPORT.ACTIONS.TYPE.TASK_CANCELLED:
            return {text: translate('task.messages.canceled')};
        case CONST.REPORT.ACTIONS.TYPE.TASK_REOPENED:
            return {text: translate('task.messages.reopened')};
        case CONST.REPORT.ACTIONS.TYPE.TASK_EDITED:
            return {
                text: getReportActionText(action),
                html: getReportActionHtml(action),
            };
        default:
            return {text: translate('task.task')};
    }
}

function getTaskTitleFromReport(taskReport?: OnyxEntry<Report>, fallbackTitle = '', shouldReturnMarkdown = false, accountIDToName?: Record<string, string>): string {
    // We need to check for reportID, not just reportName, because when a receiver opens the task for the first time,
    // an optimistic report is created with the only property - reportName: 'Chat report',
    // and it will be displayed as the task title without checking for reportID to be present.
    const title = taskReport?.reportID && taskReport.reportName ? taskReport.reportName : fallbackTitle;

    return shouldReturnMarkdown ? Parser.htmlToMarkdown(title, {accountIDToName}) : Parser.htmlToText(title, {accountIDToName}).trim();
}

function getTaskTitle(taskReport?: OnyxEntry<Report>, fallbackTitle = '', shouldReturnMarkdown = false, accountIDToName?: Record<string, string>): string {
    return getTaskTitleFromReport(taskReport, fallbackTitle, shouldReturnMarkdown, accountIDToName);
}

function getTaskCreatedMessage(
    translate: LocalizedTranslate,
    reportAction: OnyxEntry<ReportAction>,
    taskReport?: OnyxEntry<Report>,
    shouldReturnMarkdown = false,
    accountIDToName?: Record<string, string>,
) {
    const taskTitle = getTaskTitle(taskReport, reportAction?.childReportName, shouldReturnMarkdown, accountIDToName);
    return taskTitle ? translate('task.messages.created', taskTitle) : '';
}

function isTaskCompleted(reportAction: OnyxEntry<ReportAction>): boolean {
    return reportAction?.childStateNum === CONST.REPORT.STATE_NUM.APPROVED && reportAction?.childStatusNum === CONST.REPORT.STATUS_NUM.APPROVED;
}

export {isActiveTaskEditRoute, getTaskReportActionMessage, getTaskTitle, getTaskCreatedMessage, isTaskCompleted};
