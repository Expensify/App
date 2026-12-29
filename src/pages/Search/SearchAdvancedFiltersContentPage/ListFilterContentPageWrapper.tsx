import Button from '@components/Button';
import type {ListFilterContentWrapperProps} from '@components/Search/FilterComponents/AdvancedFilters/SearchAdvancedFiltersContent';
import ListFilterContent from '@components/Search/FilterComponents/ListFilterContent';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

function ListFilterContentPageWrapper({
    baseFilterKey,
    value: initialValue,
    isNegated: initialIsNegated,
    type,
    violationNames,
    policyID,
    ready,
    onChange,
    buttonText,
}: ListFilterContentWrapperProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [value, setValue] = useFilterDraftState(initialValue);
    const [isNegated, setIsNegatedValue] = useFilterDraftState(initialIsNegated);

    return (
        <ListFilterContent
            baseFilterKey={baseFilterKey}
            value={value}
            isNegated={isNegated}
            type={type}
            violationNames={violationNames}
            policyID={policyID}
            autoFocus
            ready={ready}
            onChange={setValue}
            onNegationChange={setIsNegatedValue}
            style={[styles.flex1]}
            footer={
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_SAVE_BUTTON}
                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                    size={CONST.BUTTON_SIZE.LARGE}
                    onPress={() => {
                        onChange(value, isNegated);
                    }}
                >
                    <Button.Text>{buttonText ?? translate('common.confirm')}</Button.Text>
                </Button>
            }
        />
    );
}

export default ListFilterContentPageWrapper;
