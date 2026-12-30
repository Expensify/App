import ScrollView from '@components/ScrollView';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsCaptureRef} from '@pages/Insights/exportInsightsDashboard/types';

import type {InsightsFilterControlsProps} from './insightsControls';

import InsightsCaptureControlsView from './InsightsCaptureControlsView';
import InsightsCompareControl from './InsightsCompareControl';
import INSIGHTS_CONTROL_ANCHOR_ALIGNMENT from './insightsControls';
import InsightsDateControl from './InsightsDateControl';
import InsightsExportButton from './InsightsExportButton';
import InsightsGroupCurrencyControl from './InsightsGroupCurrencyControl';
import InsightsWorkspaceControl from './InsightsWorkspaceControl';

type InsightsPageControlsProps = InsightsFilterControlsProps & {
    /** Whether there is more than one workspace to pick from */
    shouldShowWorkspaceControl: boolean;

    onExport: () => Promise<void>;
    isExportDisabled?: boolean;
    isExporting?: boolean;
    captureRef?: InsightsCaptureRef;
};

function InsightsPageControls({
    filters,
    defaultFilters,
    onChange,
    isPolicyAvailable,
    shouldShowWorkspaceControl,
    onExport,
    isExportDisabled = false,
    isExporting = false,
    captureRef,
}: InsightsPageControlsProps) {
    const styles = useThemeStyles();
    const {pageGutter} = useLayoutSpacing();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    const controls = (
        <>
            <InsightsDateControl
                value={filters.date}
                onChange={(date) => onChange({date})}
                popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            />
            <InsightsCompareControl
                value={filters.compare}
                defaultValue={defaultFilters.compare}
                onChange={(compare) => onChange({compare})}
                popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            />
            {shouldShowWorkspaceControl && (
                <InsightsWorkspaceControl
                    value={filters.policyIDs}
                    onChange={(policyIDs) => onChange({policyIDs})}
                    isPolicyAvailable={isPolicyAvailable}
                    popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
                />
            )}
            <InsightsGroupCurrencyControl
                value={filters.groupCurrency}
                defaultValue={defaultFilters.groupCurrency}
                onChange={(groupCurrency) => onChange({groupCurrency})}
                popoverAnchorAlignment={INSIGHTS_CONTROL_ANCHOR_ALIGNMENT}
            />
        </>
    );

    if (shouldUseNarrowLayout) {
        return (
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="always"
                style={[styles.flexGrow0, styles.flexShrink0, styles.pb5]}
                contentContainerStyle={[styles.flexRow, styles.alignItemsCenter, styles.gap2, pageGutter]}
            >
                {controls}
            </ScrollView>
        );
    }

    return (
        <InsightsCaptureControlsView
            captureRef={captureRef}
            style={[styles.flexRow, styles.flexWrap, styles.flexShrink1, styles.alignItemsCenter, styles.gap2]}
        >
            {controls}
            <InsightsExportButton
                onExport={onExport}
                isExportDisabled={isExportDisabled}
                isExporting={isExporting}
            />
        </InsightsCaptureControlsView>
    );
}

export type {InsightsPageControlsProps};
export default InsightsPageControls;
