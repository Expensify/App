import CONST from '@src/CONST';

import type ReportActionsListAccessibilityProps from './types';

/** Names the chat's native scroll view for screen readers and tests. */
function getReportActionsListAccessibilityProps(label: string): ReportActionsListAccessibilityProps {
    return {accessibilityLabel: label, testID: CONST.TEST_ID.REPORT_ACTIONS_LIST};
}

export default getReportActionsListAccessibilityProps;
