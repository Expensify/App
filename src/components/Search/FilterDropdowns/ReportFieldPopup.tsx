import ReportFieldBase from '@components/Search/FilterComponents/ReportField';
import type {ReportFieldHandle} from '@components/Search/FilterComponents/ReportField';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';

import useIsInLandscapeMode from '@hooks/useIsInLandscapeMode';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import CONST from '@src/CONST';
import type {SearchAdvancedFiltersForm} from '@src/types/form';
import type {PolicyReportField} from '@src/types/onyx';

import React, {useRef, useState} from 'react';

import BasePopup from './BasePopup';

type ReportFieldPopupProps = {
    values: Partial<SearchAdvancedFiltersForm>;
    closeOverlay: () => void;
    updateFilterForm: FilterUpdate<Partial<SearchAdvancedFiltersForm>>;
};

function ReportFieldPopup({values, closeOverlay, updateFilterForm}: ReportFieldPopupProps) {
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    const isInLandscapeMode = useIsInLandscapeMode();
    const styles = useThemeStyles();
    const [selectedField, setSelectedField] = useFilterDraftState<PolicyReportField | null>(null);
    const reportFieldRef = useRef<ReportFieldHandle>(null);

    const [error, setError] = useState<string>();

    const applyChanges = () => {
        if (!reportFieldRef.current || error) {
            return;
        }

        if (selectedField) {
            reportFieldRef.current.applySelectedFieldAndGoBack();
            return;
        }

        completeFilterUpdate(updateFilterForm(reportFieldRef.current.getValue()), closeOverlay);
    };

    return (
        <BasePopup
            label={selectedField ? undefined : translate('workspace.common.reportField')}
            onApply={applyChanges}
            applySentryLabel={selectedField ? CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY_VALUE.REPORT_FIELD : CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.REPORT_FIELD}
            style={[styles.getPopoverMaxHeight(windowHeight, isInLandscapeMode)]}
            shouldSubmitOnEnter={selectedField?.type === CONST.REPORT_FIELD_TYPES.TEXT}
        >
            <ReportFieldBase
                ref={reportFieldRef}
                values={values}
                hasFeed={!!values.feed}
                selectedField={selectedField}
                onFieldSelected={setSelectedField}
                onError={setError}
            />
        </BasePopup>
    );
}

export default ReportFieldPopup;
