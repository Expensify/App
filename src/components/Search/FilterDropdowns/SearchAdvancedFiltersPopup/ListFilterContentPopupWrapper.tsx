import LoadingIndicator from '@components/LoadingIndicator';
import type {ListFilterContentWrapperProps} from '@components/Search/FilterComponents/AdvancedFilters/SearchAdvancedFiltersContent';
import ListFilterContent from '@components/Search/FilterComponents/ListFilterContent';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';

import useThemeStyles from '@hooks/useThemeStyles';

import {isFilterNegatable} from '@libs/SearchQueryUtils';

import React from 'react';
import {View} from 'react-native';

function ListFilterContentPopupWrapper({baseFilterKey, value, isNegated: initialIsNegated, type, violationNames, policyID, ready, onChange}: ListFilterContentWrapperProps) {
    const styles = useThemeStyles();
    const [isNegated, setIsNegated] = useFilterDraftState(initialIsNegated);
    const [draftValue, setDraftValue] = useFilterDraftState(value);
    const isFilterKeyNegatable = isFilterNegatable(baseFilterKey);

    // The filter is its own loading state, so its controls do not render behind the spinner.
    if (ready === false) {
        return (
            <View style={[styles.mt6, styles.flex1]}>
                <LoadingIndicator />
            </View>
        );
    }

    return (
        <ListFilterContent
            baseFilterKey={baseFilterKey}
            value={draftValue}
            isNegated={isNegated}
            type={type}
            violationNames={violationNames}
            policyID={policyID}
            style={[styles.mt6, styles.flex1]}
            selectionListTextInputStyle={[!isFilterKeyNegatable && [styles.pt5, styles.pb1]]}
            selectionListStyle={{contentContainerStyle: [isFilterKeyNegatable ? styles.pb2 : styles.pv2]}}
            onChange={(newValue) => {
                setDraftValue(newValue);
                onChange(newValue, isNegated);
            }}
            onNegationChange={(negated) => {
                setIsNegated(negated);
                if (!draftValue?.length) {
                    return;
                }
                onChange(draftValue, negated);
            }}
        />
    );
}

export default ListFilterContentPopupWrapper;
