/** The popup behind the Filters button: a list of the four filters, each opening its own popup in place, and Reset once any differs from its default. */
import Button from '@components/Button';
import useInsetPopoverMenuItemStyle from '@components/MenuItem/hooks/useInsetPopoverMenuItemStyle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import type {PopoverComponentProps} from '@components/Search/FilterDropdowns/FilterPopupButton';
import useFilterWorkspaceValue from '@components/Search/hooks/useFilterWorkspaceValue';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {close} from '@libs/actions/Modal';
import {getDateDisplayValue} from '@libs/SearchUIUtils';

import {doInsightsFiltersDifferFromDefault, getInsightsFiltersResetUpdate} from '@pages/Insights/insightsFiltersReset';
import {buildDateFormValues} from '@pages/Insights/insightsQueries';

import CONST from '@src/CONST';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {InsightsFilterControlsProps} from './insightsControls';

import {InsightsComparePopup, useCompareItems} from './InsightsCompareControl';
import {InsightsDatePopup} from './InsightsDateControl';
import {InsightsGroupCurrencyPopup} from './InsightsGroupCurrencyControl';
import {InsightsWorkspacePopup} from './InsightsWorkspaceControl';
import useShouldShowInsightsWorkspaceControl from './useShouldShowInsightsWorkspaceControl';

type InsightsFiltersPopupProps = Pick<PopoverComponentProps, 'setPopoverWidth'> & InsightsFilterControlsProps;

const INSIGHTS_FILTER_ROW = {
    DATE: 'date',
    WORKSPACE: 'workspace',
    GROUP_CURRENCY: 'groupCurrency',
    COMPARE: 'compare',
} as const;

type InsightsFilterRow = (typeof INSIGHTS_FILTER_ROW)[keyof typeof INSIGHTS_FILTER_ROW];

/** Lists the filters with their values, leaving Workspace out when there is a single workspace. Picking one opens its own popup in place, and applying it returns to the list. Reset, on narrow layouts only, puts every filter back to the dashboard's default and closes the menu. */
function InsightsFiltersPopup({filters, defaultFilters, onChange, isPolicyAvailable, setPopoverWidth}: InsightsFiltersPopupProps) {
    const {translate, dateFnsLocale} = useLocalize();
    const styles = useThemeStyles();
    const insetRowStyle = useInsetPopoverMenuItemStyle();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const [openRow, setOpenRow] = useState<InsightsFilterRow>();
    const workspaceNames = useFilterWorkspaceValue(filters.policyIDs);
    const {selectedItem: compareItem} = useCompareItems(filters.compare);
    const shouldShowWorkspaceControl = useShouldShowInsightsWorkspaceControl(isPolicyAvailable);

    // The popup remounts on every open and close, but the width the date range calendar set lives in the parent and survives a dismissal, so start from the list width.
    useEffect(() => {
        setPopoverWidth?.(undefined);
    }, [setPopoverWidth]);

    // On narrow layouts the list carries Reset, like the Filters page on mobile Reports. Wide layouts leave it to the Reset chip, like the Filters popup on Reports.
    const canReset = shouldUseNarrowLayout && doInsightsFiltersDifferFromDefault(filters, defaultFilters);

    // Like the Display menu on Reports, the menu closes first and the filters change once it is hidden, so the list doesn't lose Reset and shrink while it slides away.
    const resetFilters = () => {
        close(() => onChange(getInsightsFiltersResetUpdate(defaultFilters)));
    };

    const goBackToList = () => {
        setPopoverWidth?.(undefined);
        setOpenRow(undefined);
    };

    switch (openRow) {
        case INSIGHTS_FILTER_ROW.DATE:
            return (
                <InsightsDatePopup
                    value={filters.date}
                    onChange={(date) => onChange({date})}
                    closeOverlay={goBackToList}
                    onBackButtonPress={goBackToList}
                    setPopoverWidth={setPopoverWidth}
                />
            );
        case INSIGHTS_FILTER_ROW.WORKSPACE:
            return (
                <InsightsWorkspacePopup
                    label={translate('workspace.common.workspace')}
                    value={filters.policyIDs}
                    onChange={(policyIDs) => onChange({policyIDs})}
                    closeOverlay={goBackToList}
                    onBackButtonPress={goBackToList}
                    isPolicyAvailable={isPolicyAvailable}
                />
            );
        case INSIGHTS_FILTER_ROW.GROUP_CURRENCY:
            return (
                <InsightsGroupCurrencyPopup
                    value={filters.groupCurrency}
                    defaultValue={defaultFilters.groupCurrency}
                    onChange={(groupCurrency) => onChange({groupCurrency})}
                    closeOverlay={goBackToList}
                    onBackButtonPress={goBackToList}
                />
            );
        case INSIGHTS_FILTER_ROW.COMPARE:
            return (
                <InsightsComparePopup
                    value={filters.compare}
                    defaultValue={defaultFilters.compare}
                    onChange={(compare) => onChange({compare})}
                    closeOverlay={goBackToList}
                    onBackButtonPress={goBackToList}
                />
            );
        default:
            return (
                <ScrollView
                    contentContainerStyle={styles.pv4}
                    // Keeps the list from reaching the dismiss handler of the popover
                    keyboardShouldPersistTaps="handled"
                >
                    <MenuItemField
                        style={insetRowStyle}
                        name={translate('common.date')}
                        value={getDateDisplayValue(CONST.SEARCH.SYNTAX_FILTER_KEYS.DATE, buildDateFormValues(filters.date), translate, dateFnsLocale)}
                        onPress={() => setOpenRow(INSIGHTS_FILTER_ROW.DATE)}
                        sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FILTERS_POPUP_DATE}
                    />
                    {shouldShowWorkspaceControl && (
                        <MenuItemField
                            style={insetRowStyle}
                            name={translate('workspace.common.workspace')}
                            value={workspaceNames || undefined}
                            onPress={() => setOpenRow(INSIGHTS_FILTER_ROW.WORKSPACE)}
                            sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FILTERS_POPUP_WORKSPACE}
                        />
                    )}
                    <MenuItemField
                        style={insetRowStyle}
                        name={translate('common.groupCurrency')}
                        value={filters.groupCurrency}
                        onPress={() => setOpenRow(INSIGHTS_FILTER_ROW.GROUP_CURRENCY)}
                        sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FILTERS_POPUP_GROUP_CURRENCY}
                    />
                    <MenuItemField
                        style={insetRowStyle}
                        name={translate('insightsPage.compare.label')}
                        value={filters.compare ? compareItem?.text : undefined}
                        onPress={() => setOpenRow(INSIGHTS_FILTER_ROW.COMPARE)}
                        sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FILTERS_POPUP_COMPARE}
                    />
                    {canReset && (
                        <View style={[styles.ph5, styles.mt2]}>
                            <Button
                                size={CONST.BUTTON_SIZE.MEDIUM}
                                onPress={resetFilters}
                                sentryLabel={CONST.SENTRY_LABEL.INSIGHTS.FILTERS_POPUP_RESET}
                            >
                                <Button.Text>{translate('common.reset')}</Button.Text>
                            </Button>
                        </View>
                    )}
                </ScrollView>
            );
    }
}

export default InsightsFiltersPopup;
