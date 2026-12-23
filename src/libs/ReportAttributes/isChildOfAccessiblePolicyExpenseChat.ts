import {isPolicyAdmin, isPolicyExpenseChat} from '@libs/ReportUtils';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Policy, Report} from '@src/types/onyx';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

/** True when the report's parent is a workspace chat the user can see, so that chat shows the report's red dot instead */
function isChildOfAccessiblePolicyExpenseChat(chatReport: OnyxEntry<Report>, policies: OnyxCollection<Policy>): boolean {
    const chatPolicy = chatReport?.policyID ? policies?.[`${ONYXKEYS.COLLECTION.POLICY}${chatReport.policyID}`] : undefined;
    return !!chatReport && isPolicyExpenseChat(chatReport) && (!!chatReport.isOwnPolicyExpenseChat || isPolicyAdmin(chatPolicy));
}

export default isChildOfAccessiblePolicyExpenseChat;
