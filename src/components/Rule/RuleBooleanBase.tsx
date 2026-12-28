import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import type {ListItem} from '@components/SelectionList/ListItem/types';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasOwnKey, isRecord} from '@libs/ObjectUtils';

import CONST from '@src/CONST';
import type {TranslationPaths} from '@src/languages/types';
import type {OnyxFormKey} from '@src/ONYXKEYS';

import type {ValueOf} from 'type-fest';

import React from 'react';
import {View} from 'react-native';

import RuleNotFoundPageWrapper from './RuleNotFoundPageWrapper';

/** Sentinel value for the "Don't change" option, kept local so it does not leak into CONST.SEARCH.BOOLEAN (shared with Search filters) */
const KEEP_UNCHANGED = 'dontChange';

type BooleanFilterItem = ListItem & {
    value: ValueOf<typeof CONST.SEARCH.BOOLEAN> | typeof KEEP_UNCHANGED;
};

type RuleBooleanBaseProps = {
    /** The field ID from the form */
    fieldID: string;

    /** The translation key for the page title */
    titleKey: TranslationPaths;

    /** The form ID to read from Onyx */
    formID: OnyxFormKey;

    /** Callback when a value is selected - receives boolean for merchant rules, string for personal rules */
    onSelect: (fieldID: string, value: boolean | 'true' | 'false' | null) => void;

    /** Callback to go back */
    onBack: () => void;

    /** Optional hash for rule not found validation */
    hash?: string;

    /** Whether to use string values ('true'/'false') instead of boolean values (for ExpenseRuleForm compatibility) */
    useStringValues?: boolean;

    /** Label for the unset option. A condition leaves the field unmatched rather than unchanged, so it reads differently */
    unsetTranslationKey?: TranslationPaths;

    /** Pass null to show an unset value without reading from the form. */
    selectedValue?: boolean | null;
};

const booleanValues = Object.values(CONST.SEARCH.BOOLEAN);

function RuleBooleanBase({fieldID, titleKey, formID, onSelect, onBack, hash, useStringValues = false, unsetTranslationKey = 'common.dontChange', selectedValue}: RuleBooleanBaseProps) {
    const {translate} = useLocalize();
    const [storedValue] = useOnyx<OnyxFormKey, unknown>(formID, {
        selector: (form) => (selectedValue === undefined && isRecord(form) && hasOwnKey(form, fieldID) ? form[fieldID] : undefined),
    });
    const styles = useThemeStyles();

    const formValue = selectedValue === undefined ? storedValue : selectedValue;

    // When the field is unset the selector defaults to "Don't change" - it is a true radio group that can never be cleared to nothing
    let selectedItem: ValueOf<typeof CONST.SEARCH.BOOLEAN> | typeof KEEP_UNCHANGED = KEEP_UNCHANGED;
    if (formValue !== undefined && formValue !== null && formValue !== '') {
        // Handle both string ('true'/'false') and boolean (true/false) values
        const isTruthy = useStringValues ? formValue === 'true' : formValue === true;
        selectedItem = isTruthy ? CONST.SEARCH.BOOLEAN.YES : CONST.SEARCH.BOOLEAN.NO;
    }

    const selectableValues: Array<ValueOf<typeof CONST.SEARCH.BOOLEAN> | typeof KEEP_UNCHANGED> = [KEEP_UNCHANGED, ...booleanValues];

    const items = selectableValues.map((value) => ({
        value,
        keyForList: value,
        text: translate(value === KEEP_UNCHANGED ? unsetTranslationKey : `common.${value}`),
        isSelected: selectedItem === value,
    }));

    const onSelectItem = (item: BooleanFilterItem) => {
        // Picking "Don't change" clears the field (the existing "no action" state)
        if (item.value === KEEP_UNCHANGED) {
            onSelect(fieldID, null);
            return;
        }
        const isYes = item.value === CONST.SEARCH.BOOLEAN.YES;
        let value: boolean | 'true' | 'false';
        if (useStringValues) {
            value = isYes ? 'true' : 'false';
        } else {
            value = isYes;
        }
        onSelect(fieldID, value);
    };

    return (
        <RuleNotFoundPageWrapper hash={hash}>
            <ScreenWrapper
                testID="RuleBooleanBase"
                offlineIndicatorStyle={styles.mtAuto}
                includeSafeAreaPaddingBottom
                shouldEnableMaxHeight
            >
                <HeaderWithBackButton
                    title={translate(titleKey)}
                    onBackButtonPress={onBack}
                />
                <View style={[styles.flex1]}>
                    <SelectionList
                        shouldSingleExecuteRowSelect
                        data={items}
                        ListItem={SingleSelectListItem}
                        onSelectRow={onSelectItem}
                    />
                </View>
            </ScreenWrapper>
        </RuleNotFoundPageWrapper>
    );
}

export default RuleBooleanBase;
