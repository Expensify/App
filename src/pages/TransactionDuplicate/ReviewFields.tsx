import InteractiveStepSubHeader from '@components/InteractiveStepSubHeader';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import {fontScale} from '@styles/typography';

import CONST from '@src/CONST';
import type {ReviewDuplicates} from '@src/types/onyx';

import React from 'react';
import {View} from 'react-native';

type FieldItemType<T extends keyof ReviewDuplicates> = {
    text: string;
    value: ReviewDuplicates[T];
    keyForList: string;
};

type ReviewFieldsProps<K extends keyof ReviewDuplicates> = {
    stepNames: string[];

    /** Label which is displayed to describe current step */
    label: string;

    options: Array<{text: string; value: ReviewDuplicates[K]}> | undefined;
    index: number;
    onSelectRow: (item: FieldItemType<K>) => void;
    selectedValue?: ReviewDuplicates[K];
};

function ReviewFields<K extends keyof ReviewDuplicates>({stepNames, label, options, index, onSelectRow, selectedValue}: ReviewFieldsProps<K>) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const noneText = translate('violations.none');
    // Empty values like '' and undefined stay distinct after the duplicates' values are deduplicated, and each one
    // becomes a "None" option, so only the first one is kept
    const firstNoneIndex = options?.findIndex((option) => option.text === noneText) ?? -1;
    const filteredOptions = options?.filter((option, optionIndex) => option.text !== noneText || optionIndex === firstNoneIndex);

    const optionRows = filteredOptions?.map((option, idx) => ({
        text: option.text,
        keyForList: `${option.text}-${idx}`,
        value: option.value,
        isSelected: option.value === selectedValue,
    }));

    return (
        <View
            key={index}
            style={styles.flex1}
        >
            {stepNames.length > 1 && (
                <View style={[styles.w100, styles.ph5, styles.mb5, styles.mt3, {height: CONST.BANK_ACCOUNT.STEPS_HEADER_HEIGHT}]}>
                    <InteractiveStepSubHeader
                        stepNames={stepNames}
                        startStepIndex={index}
                        currentStepAccessibilityDescription={label}
                    />
                </View>
            )}

            <Text
                family="EXP_NEW_KANSAS_MEDIUM"
                fontSize={fontScale.pageHeader}
                style={[styles.pb5, styles.ph5, stepNames.length < 1 && styles.mt3]}
            >
                {label}
            </Text>
            <SelectionList
                data={optionRows ?? []}
                ListItem={SingleSelectListItem}
                onSelectRow={onSelectRow}
                shouldSingleExecuteRowSelect
                initiallyFocusedItemKey={optionRows?.find((option) => option.isSelected)?.keyForList}
            />
        </View>
    );
}

export default ReviewFields;
export type {FieldItemType};
