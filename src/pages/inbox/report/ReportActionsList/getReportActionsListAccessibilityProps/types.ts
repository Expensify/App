import type {ViewportBottomAnchoredLegendListProps} from '@pages/inbox/report/ReportActionsList/ViewportBottomAnchoredLegendList';

type ReportActionsListAccessibilityProps = Partial<Pick<ViewportBottomAnchoredLegendListProps, 'accessibilityLabel' | 'aria-label' | 'role' | 'testID'>> & {
    /** The web scroller is a DOM element, which takes its test ID from this attribute instead of `testID` */
    // eslint-disable-next-line @typescript-eslint/naming-convention -- DOM attributes are kebab-case by spec.
    'data-testid'?: string;
};

export default ReportActionsListAccessibilityProps;
