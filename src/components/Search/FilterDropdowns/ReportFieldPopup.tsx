import ReportFieldBase from '@components/Search/FilterComponents/ReportField';
import type {ReportFieldHandle} from '@components/Search/FilterComponents/ReportField';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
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
    updateFilterForm: (value: Partial<SearchAdvancedFiltersForm>) => void;
};

function ReportFieldPopup({values, closeOverlay, updateFilterForm}: ReportFieldPopupProps) {
    const {translate} = useLocalize();
    const {windowHeight} = useWindowDimensions();
    // On wide layouts the popover already limits its own height, so only the bottom sheet needs a cap here
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const styles = useThemeStyles();
    const [selectedField, setSelectedField] = useState<PolicyReportField | null>(null);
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

        updateFilterForm(reportFieldRef.current.getValue());
        closeOverlay();
    };

    return (
        <BasePopup
            label={selectedField ? undefined : translate('workspace.common.reportField')}
            onApply={applyChanges}
            applySentryLabel={selectedField ? CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY_VALUE.REPORT_FIELD : CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY.REPORT_FIELD}
            style={isSmallScreenWidth && styles.getPopoverMaxHeight(windowHeight, isInLandscapeMode)}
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
