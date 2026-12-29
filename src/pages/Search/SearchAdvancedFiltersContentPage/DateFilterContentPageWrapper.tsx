import Button from '@components/Button';
import DateFilterContent from '@components/Search/FilterComponents/AdvancedFilters/DateFilterContent';
import type {DateFilterContentWrapperProps} from '@components/Search/FilterComponents/AdvancedFilters/SearchAdvancedFiltersContent';
import RangeDateInputs from '@components/Search/FilterComponents/RangeDateInputs';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {SearchDateModifier} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

function DateFilterContentPageWrapper({baseFilterKey, value: initialValue, hasFeed, buttonText, onChange}: DateFilterContentWrapperProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [value, setValue] = useFilterDraftState(initialValue);
    const [selectedDateModifier, setSelectedDateModifier] = useFilterDraftState<SearchDateModifier | null>(null);

    return (
        <View style={[styles.flex1]}>
            <DateFilterContent
                baseFilterKey={baseFilterKey}
                value={value}
                selectedDateModifier={selectedDateModifier}
                hasFeed={hasFeed}
                RangePicker={RangeDateInputs}
                size={CONST.BUTTON_SIZE.LARGE}
                style={[styles.flex1]}
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_PAGE_APPLY_VALUE.DATE}
                onDateModifierSelected={setSelectedDateModifier}
                onChange={setValue}
            />
            {!selectedDateModifier && (
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_SAVE_BUTTON}
                    style={[styles.ph5, styles.pb5, styles.pt3]}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={() => {
                        onChange(value);
                    }}
                >
                    <Button.KeyboardShortcut />
                    <Button.Text>{buttonText ?? translate('common.confirm')}</Button.Text>
                </Button>
            )}
        </View>
    );
}

export default DateFilterContentPageWrapper;
