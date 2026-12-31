import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {Policy, Report, Rule} from '@src/types/onyx';
import type {QuickActionName} from '@src/types/onyx/QuickAction';
import type QuickAction from '@src/types/onyx/QuickAction';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import type IconAsset from '@src/types/utils/IconAsset';

import type {OnyxCollection} from 'react-native-onyx';

import getIconForAction from './getIconForAction';
import {getPerDiemCustomUnit, isControlPolicy, isPerDiemEnabled, isTimeTrackingEnabled} from './PolicyUtils';
import {canCreateRequest, isSupportTicket} from './ReportUtils';

const getQuickActionIcon = (
    icons: Record<'CalendarSolid' | 'Car' | 'Task' | 'Coins' | 'Receipt' | 'Cash' | 'Transfer' | 'ReceiptScan' | 'MoneyCircle' | 'Clock' | 'InvoiceGeneric', IconAsset>,
    action: QuickActionName,
): IconAsset => {
    switch (action) {
        case CONST.QUICK_ACTIONS.REQUEST_MANUAL:
            return getIconForAction(CONST.IOU.TYPE.REQUEST, icons);
        case CONST.QUICK_ACTIONS.REQUEST_SCAN:
            return icons.ReceiptScan;
        case CONST.QUICK_ACTIONS.REQUEST_DISTANCE:
            return icons.Car;
        case CONST.QUICK_ACTIONS.PER_DIEM:
        case CONST.QUICK_ACTIONS.TRACK_PER_DIEM:
            return icons.CalendarSolid;
        case CONST.QUICK_ACTIONS.SPLIT_MANUAL:
        case CONST.QUICK_ACTIONS.SPLIT_SCAN:
        case CONST.QUICK_ACTIONS.SPLIT_DISTANCE:
            return getIconForAction(CONST.IOU.TYPE.SPLIT, icons);
        case CONST.QUICK_ACTIONS.SEND_MONEY:
            return getIconForAction(CONST.IOU.TYPE.SEND, icons);
        case CONST.QUICK_ACTIONS.ASSIGN_TASK:
            return icons.Task;
        case CONST.QUICK_ACTIONS.TRACK_DISTANCE:
            return icons.Car;
        case CONST.QUICK_ACTIONS.TRACK_MANUAL:
            return getIconForAction(CONST.IOU.TYPE.TRACK, icons);
        case CONST.QUICK_ACTIONS.TRACK_SCAN:
            return icons.ReceiptScan;
        case CONST.QUICK_ACTIONS.REQUEST_TIME:
            return icons.Clock;
        case CONST.QUICK_ACTIONS.CREATE_BILL:
            return icons.InvoiceGeneric;
        default:
            return icons.MoneyCircle;
    }
};

const getIOUType = (action: QuickActionName | undefined) => {
    switch (action) {
        case CONST.QUICK_ACTIONS.REQUEST_MANUAL:
        case CONST.QUICK_ACTIONS.REQUEST_SCAN:
        case CONST.QUICK_ACTIONS.REQUEST_DISTANCE:
        case CONST.QUICK_ACTIONS.REQUEST_TIME:
        case CONST.QUICK_ACTIONS.PER_DIEM:
            return CONST.IOU.TYPE.SUBMIT;
        case CONST.QUICK_ACTIONS.SPLIT_MANUAL:
        case CONST.QUICK_ACTIONS.SPLIT_SCAN:
        case CONST.QUICK_ACTIONS.SPLIT_DISTANCE:
            return CONST.IOU.TYPE.SPLIT;
        case CONST.QUICK_ACTIONS.TRACK_DISTANCE:
        case CONST.QUICK_ACTIONS.TRACK_MANUAL:
        case CONST.QUICK_ACTIONS.TRACK_SCAN:
            return CONST.IOU.TYPE.TRACK;
        case CONST.QUICK_ACTIONS.SEND_MONEY:
            return CONST.IOU.TYPE.PAY;
        default:
            return undefined;
    }
};

const QUICK_ACTION_TITLES: Record<QuickActionName, TranslationPaths> = {
    [CONST.QUICK_ACTIONS.REQUEST_MANUAL]: 'quickAction.requestMoney',
    [CONST.QUICK_ACTIONS.TRACK_MANUAL]: 'quickAction.requestMoney',
    [CONST.QUICK_ACTIONS.REQUEST_SCAN]: 'quickAction.scanReceipt',
    [CONST.QUICK_ACTIONS.TRACK_SCAN]: 'quickAction.scanReceipt',
    [CONST.QUICK_ACTIONS.REQUEST_DISTANCE]: 'quickAction.recordDistance',
    [CONST.QUICK_ACTIONS.TRACK_DISTANCE]: 'quickAction.recordDistance',
    [CONST.QUICK_ACTIONS.PER_DIEM]: 'quickAction.perDiem',
    [CONST.QUICK_ACTIONS.TRACK_PER_DIEM]: 'quickAction.perDiem',
    [CONST.QUICK_ACTIONS.SPLIT_MANUAL]: 'quickAction.splitBill',
    [CONST.QUICK_ACTIONS.SPLIT_SCAN]: 'quickAction.splitScan',
    [CONST.QUICK_ACTIONS.SPLIT_DISTANCE]: 'quickAction.splitDistance',
    [CONST.QUICK_ACTIONS.SEND_MONEY]: 'quickAction.paySomeone',
    [CONST.QUICK_ACTIONS.ASSIGN_TASK]: 'quickAction.assignTask',
    [CONST.QUICK_ACTIONS.REQUEST_TIME]: 'quickAction.createTimeExpense',
    [CONST.QUICK_ACTIONS.CREATE_BILL]: 'billPay.createBill',
};

const getQuickActionTitle = (action: QuickActionName): TranslationPaths => QUICK_ACTION_TITLES[action];
const isQuickActionAllowed = (
    quickAction: QuickAction,
    quickActionReport: Report | undefined,
    quickActionPolicy: Policy | undefined,
    isReportArchived: boolean | undefined,
    rules: OnyxCollection<Rule>,
    isRestrictedToPreferredPolicy = false,
    canCreateBill = false,
) => {
    if (quickAction?.action === CONST.QUICK_ACTIONS.CREATE_BILL) {
        return canCreateBill;
    }
    if (isSupportTicket(quickActionReport)) {
        return false;
    }
    if (quickAction?.action === CONST.QUICK_ACTIONS.PER_DIEM || quickAction?.action === CONST.QUICK_ACTIONS.TRACK_PER_DIEM) {
        if (!isControlPolicy(quickActionPolicy) || !isPerDiemEnabled(quickActionPolicy)) {
            return false;
        }
        const perDiemCustomUnit = getPerDiemCustomUnit(quickActionPolicy);
        if (isEmptyObject(perDiemCustomUnit?.rates)) {
            return false;
        }
    }
    if (quickAction?.action === CONST.QUICK_ACTIONS.REQUEST_TIME) {
        if (!isTimeTrackingEnabled(quickActionPolicy)) {
            return false;
        }
    }

    const iouType = getIOUType(quickAction?.action);
    if (iouType) {
        return canCreateRequest(quickActionReport, quickActionPolicy, iouType, isReportArchived, rules, isRestrictedToPreferredPolicy);
    }
    return true;
};

export {getQuickActionIcon, getQuickActionTitle, isQuickActionAllowed};
