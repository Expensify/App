import CONST from '@src/CONST';

import type ReportActionsListAccessibilityProps from './types';

/** LegendList renders a DOM scroller on web, which takes ARIA and DOM attributes instead of React Native's accessibility props. */
function getReportActionsListAccessibilityProps(label: string): ReportActionsListAccessibilityProps {
    // eslint-disable-next-line @typescript-eslint/naming-convention -- DOM attributes are kebab-case by spec.
    return {'aria-label': label, role: CONST.ROLE.GROUP, 'data-testid': CONST.TEST_ID.REPORT_ACTIONS_LIST};
}

export default getReportActionsListAccessibilityProps;
