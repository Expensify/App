import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyForMovingExpenses from '@hooks/usePolicyForMovingExpenses';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {getForReportAction, getMovedReportID} from '@libs/ModifiedExpenseMessage';
import {getHtmlWithAttachmentID} from '@libs/ReportActionsUtils';

import ReportActionItemMessageWithExplain from '@pages/inbox/report/ReportActionItemMessageWithExplain';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {Report, ReportAction} from '@src/types/onyx';

import type {OnyxEntry} from 'react-native-onyx';

import React from 'react';

type ModifiedExpenseContentProps = {
    action: ReportAction;
    policyID: string | undefined;
    originalReport: OnyxEntry<Report>;
};

function ModifiedExpenseContent({action, policyID, originalReport}: ModifiedExpenseContentProps) {
    const {translate, formatPhoneNumber} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {email: currentUserEmail, accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const {policyForMovingExpensesID} = usePolicyForMovingExpenses();
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${policyID}`);
    const [childReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(action.childReportID)}`);

    // When expense is moved from self-DM to workspace, policyID is temporarily OWNER_EMAIL_FAKE.
    // Fall back to policyForMovingExpensesID (actual destination workspace) for correct tag list.
    const policyIDForTags = policyID === CONST.POLICY.OWNER_EMAIL_FAKE && policyForMovingExpensesID ? policyForMovingExpensesID : policyID;
    const [policyTags] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_TAGS}${policyIDForTags}`);
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyIDForTags}`);
    const [movedFromReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(action, CONST.REPORT.MOVE_TYPE.FROM)}`);
    const [movedToReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getMovedReportID(action, CONST.REPORT.MOVE_TYPE.TO)}`);

    const modifiedExpenseMessage = getForReportAction({
        translate,
        convertToDisplayString,
        reportAction: action,
        policy,
        movedFromReport,
        movedToReport,
        policyTags: policyTags ?? CONST.POLICY.DEFAULT_TAG_LIST,
        policyCategories,
        currentUserAccountID,
        currentUserLogin: currentUserEmail ?? '',
        formatPhoneNumber,
        movedFromReportName: undefined,
    });

    return (
        <ReportActionItemMessageWithExplain
            message={getHtmlWithAttachmentID(modifiedExpenseMessage, action.reportActionID)}
            action={action}
            childReport={childReport}
            originalReport={originalReport}
        />
    );
}

export default ModifiedExpenseContent;
