import FormHelpMessage from '@components/FormHelpMessage';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';

import useAccountingSelectionDraft from '@hooks/useAccountingSelectionDraft';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type NetSuiteCustomListPickerProps = {
    /** Selected mapping value */
    value?: string;

    /** Text to display on error message */
    errorText?: string;

    /** Callback to fire when mapping is selected */
    onInputChange?: (value: string) => void;

    /** When set, a pick is only staged and a Save button under the list calls this with the staged mapping */
    onSave?: (value: string) => void;
};

function NetSuiteCustomFieldMappingPicker({value, errorText, onInputChange, onSave}: NetSuiteCustomListPickerProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();

    const options = [CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG, CONST.INTEGRATION_ENTITY_MAP_TYPES.REPORT_FIELD];

    const selectionData =
        options.map((option) => ({
            text: translate(`workspace.netsuite.import.importTypes.${option}.label`),
            keyForList: option,
            isSelected: value === option,
            value: option,
            alternateText: translate(`workspace.netsuite.import.importTypes.${option}.description`),
        })) ?? [];
    const draft = useAccountingSelectionDraft(selectionData, (row) => onSave?.(row.value));

    return (
        <>
            <SelectionList
                data={onSave ? draft.data : selectionData}
                onSelectRow={(selected) => {
                    if (onSave) {
                        draft.selectRow(selected);
                        return;
                    }
                    onInputChange?.(selected.value);
                }}
                ListItem={SingleSelectListItem}
                initiallyFocusedItemKey={value ?? CONST.INTEGRATION_ENTITY_MAP_TYPES.TAG}
                shouldSingleExecuteRowSelect
                shouldUpdateFocusedIndex
                confirmButtonOptions={onSave ? draft.confirmButtonOptions : undefined}
                addBottomSafeAreaPadding={!!onSave}
            />
            {!!errorText && (
                <View style={styles.ph5}>
                    <FormHelpMessage
                        isError={!!errorText}
                        message={errorText}
                    />
                </View>
            )}
        </>
    );
}

export default NetSuiteCustomFieldMappingPicker;
