/**
 * The top row of a thread, which shows the action the thread was started from. In a DM, money sent with Pay someone isn't
 * an expense, so its thread shows the payment this way too. Moving that report to a workspace turns it into an expense
 * report that lists the money as an expense, so the row then shows the expense details instead, as the report's expense
 * view does. `Root` works out which of the two applies, and the row declares both as its children.
 */
import useOnyx from '@hooks/useOnyx';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {isSentMoneyReportAction} from '@libs/ReportActionsUtils';
import {isExpenseReport} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {ReportAction} from '@src/types/onyx';
import type ChildrenProps from '@src/types/utils/ChildrenProps';

import type {OnyxEntry} from 'react-native-onyx';

import React, {createContext, useContext} from 'react';

/** Whether the row shows the expense instead of the action the thread was started from */
const ShowsExpenseContext = createContext(false);

type RootProps = ChildrenProps & {
    /** The action the thread was started from */
    parentReportAction: OnyxEntry<ReportAction>;

    /** The report that action is in */
    parentReportID: string | undefined;
};

function Root({parentReportAction, parentReportID, children}: RootProps) {
    // Only this row needs the type of the report, so it reads it here rather than every row of the thread getting it
    const [isParentReportExpenseReport = false] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(parentReportID)}`, {selector: isExpenseReport});

    return <ShowsExpenseContext.Provider value={isParentReportExpenseReport && isSentMoneyReportAction(parentReportAction)}>{children}</ShowsExpenseContext.Provider>;
}

/** Shows the action the thread was started from */
function ParentAction({children}: ChildrenProps) {
    return useContext(ShowsExpenseContext) ? null : children;
}

/** Shows the expense, for a Pay someone thread whose report has become an expense report */
function Expense({children}: ChildrenProps) {
    return useContext(ShowsExpenseContext) ? children : null;
}

const ThreadParentActionRow = {Root, ParentAction, Expense};

export default ThreadParentActionRow;
