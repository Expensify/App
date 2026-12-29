import Button from '@components/Button';
import ReportFieldFilterContent from '@components/Search/FilterComponents/AdvancedFilters/ReportFieldFilterContent';
import type {ReportFieldFilterContentWrapperProps} from '@components/Search/FilterComponents/AdvancedFilters/SearchAdvancedFiltersContent';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import type {PolicyReportField} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

function ReportFieldFilterContentPageWrapper({values: initialValues, onChange, buttonText}: ReportFieldFilterContentWrapperProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [selectedField, setSelectedField] = useFilterDraftState<PolicyReportField | null>(null);
    const [values, setValues] = useFilterDraftState(initialValues);

    return (
        <View style={[styles.flex1]}>
            <ReportFieldFilterContent
                values={values}
                selectedField={selectedField}
                size={CONST.BUTTON_SIZE.LARGE}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_PAGE_APPLY_VALUE.REPORT_FIELD}
                onFieldSelected={setSelectedField}
                onChange={(newValues) => setValues((prevValues) => ({...prevValues, ...newValues}))}
            />
            {!selectedField && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_SAVE_BUTTON}
                    style={[styles.ph5, styles.pb5, styles.pt3, styles.mtAuto]}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={() => {
                        if (!values) {
                            return;
                        }

                        onChange(values);
                    }}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{buttonText ?? translate('common.confirm')}</Button.Text>
                </Button>
            )}
        </View>
    );
}

export default ReportFieldFilterContentPageWrapper;
