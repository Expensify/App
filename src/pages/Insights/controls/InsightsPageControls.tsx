import ScrollView from '@components/ScrollView';

import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import type {InsightsCaptureRef} from '@pages/Insights/exportInsightsDashboard/types';
import type {InsightsFilters} from '@pages/Insights/insightsFilters';

import type {Policy} from '@src/types/onyx';
import viewRef from '@src/types/utils/viewRef';

import {View} from 'react-native';

import InsightsCompareControl from './InsightsCompareControl';
import InsightsDateControl from './InsightsDateControl';
import InsightsExportButton from './InsightsExportButton';
import InsightsGroupCurrencyControl from './InsightsGroupCurrencyControl';
import InsightsWorkspaceControl from './InsightsWorkspaceControl';

type InsightsPageControlsProps = {
    /** Page-level filters every chart on the dashboard is narrowed by */
    filters: InsightsFilters;

    /** Filters the dashboard starts from, which a control's Reset returns to */
    defaultFilters: InsightsFilters;

    onChange: (update: Partial<InsightsFilters>) => void;

    /** Limits the workspace control to the workspaces the dashboard reports on, or lists every workspace when absent */
    isPolicyAvailable?: (policy: Policy) => boolean;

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
            />
            <InsightsCompareControl
                value={filters.compare}
                defaultValue={defaultFilters.compare}
                onChange={(compare) => onChange({compare})}
            />
            {shouldShowWorkspaceControl && (
                <InsightsWorkspaceControl
                    value={filters.policyIDs}
                    onChange={(policyIDs) => onChange({policyIDs})}
                    isPolicyAvailable={isPolicyAvailable}
                />
            )}
            <InsightsGroupCurrencyControl
                value={filters.groupCurrency}
                defaultValue={defaultFilters.groupCurrency}
                onChange={(groupCurrency) => onChange({groupCurrency})}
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
        <View
            ref={captureRef ? viewRef(captureRef) : undefined}
            collapsable={false}
            testID="InsightsCaptureControls"
            style={[styles.flexRow, styles.flexWrap, styles.flexShrink1, styles.alignItemsCenter, styles.gap2]}
        >
            {controls}
            <InsightsExportButton
                onExport={onExport}
                isExportDisabled={isExportDisabled}
                isExporting={isExporting}
            />
        </View>
    );
}

export default InsightsPageControls;
