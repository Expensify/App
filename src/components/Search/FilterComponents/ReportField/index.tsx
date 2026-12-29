import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import MenuItem from '@components/MenuItem';
import ScrollView from '@components/ScrollView';
import DateFilterBase from '@components/Search/FilterComponents/DateFilterBase';
import type {DateFilterBaseHandle} from '@components/Search/FilterComponents/DateFilterBase';
import RangeDateInputs from '@components/Search/FilterComponents/RangeDateInputs';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {ReportFieldDateKey, ReportFieldTextKey} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getDateModifierTitle} from '@libs/SearchQueryUtils';
import {getDateDisplayValue, getDatePresets} from '@libs/SearchUIUtils';
import type {SearchDateModifier} from '@libs/SearchUIUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {createAllPolicyReportFieldsSelector} from '@src/selectors/Policy';
import type {Policy, PolicyReportField} from '@src/types/onyx';

import type {StyleProp, ViewStyle} from 'react-native';
import type {OnyxCollection} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import ReportFieldList from './ReportFieldList';
import ReportFieldText from './ReportFieldText';

type ReportFieldValues = Record<ReportFieldTextKey | ReportFieldDateKey, string | undefined>;

type ReportFieldHandle = {
    getValue: () => ReportFieldValues;
    getEmptyValue: () => ReportFieldValues;
    isDateModifierSelected: () => boolean;
    applySelectedFieldAndGoBack: (onApply?: FilterUpdate<ReportFieldValues>) => ReportFieldValues | void;
};

type ReportFieldBaseProps = {
    ref: React.Ref<ReportFieldHandle>;
    values: ReportFieldValues | undefined;
    selectedField: PolicyReportField | null;
    hasFeed: boolean;
    style?: StyleProp<ViewStyle>;
    footer?: React.ReactNode;
    shouldUseScrollView?: boolean;
    onFieldSelected: (field: PolicyReportField | null) => void;
    onError: (error: string | undefined) => void;
};

type SelectedReportFieldProps = {
    ref: React.Ref<ReportFieldHandle>;
    field: PolicyReportField;
    value: string | undefined;
    footer?: React.ReactNode;
    shouldUseScrollView?: boolean;
    onError: (error: string | undefined) => void;
};

type SelectedDateReportFieldProps = {
    ref: React.Ref<ReportFieldHandle>;
    field: PolicyReportField;
    value: Record<ReportFieldDateKey, string | undefined>;
    hasFeed: boolean;
    selectedDateModifier: SearchDateModifier | null;
    onDateModifierSelected: (modifier: SearchDateModifier | null) => void;
};

function getFieldNameAsKey(fieldName: string) {
    return fieldName.toLowerCase().replaceAll(' ', '-');
}

function getFilterKey(fieldName: string) {
    const suffix = getFieldNameAsKey(fieldName);
    return `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${suffix}` as const;
}

function SelectedReportField({ref, field, value: initialValue, footer, shouldUseScrollView, onError}: SelectedReportFieldProps) {
    const [value, setValue] = useFilterDraftState(initialValue);
    const fieldType = field.type as Exclude<ValueOf<typeof CONST.REPORT_FIELD_TYPES>, typeof CONST.REPORT_FIELD_TYPES.FORMULA | typeof CONST.REPORT_FIELD_TYPES.DATE>;
    const filterKey = getFilterKey(field.name);

    const UpdateReportFieldComponent = {
        [CONST.REPORT_FIELD_TYPES.LIST]: ReportFieldList,
        [CONST.REPORT_FIELD_TYPES.TEXT]: ReportFieldText,
    }[fieldType];

    useImperativeHandle(ref, () => ({
        getValue: () => {
            return {[filterKey]: value};
        },
        getEmptyValue: () => {
            return {[filterKey]: ''};
        },
        isDateModifierSelected: () => false,
        applySelectedFieldAndGoBack: () => {},
    }));

    return (
        <UpdateReportFieldComponent
            filterKey={filterKey}
            field={field}
            value={value}
            footer={footer}
            shouldUseScrollView={shouldUseScrollView}
            onChange={setValue}
            onError={onError}
        />
    );
}

function SelectedDateReportField({ref, field, value: initialValue, selectedDateModifier, hasFeed, onDateModifierSelected}: SelectedDateReportFieldProps) {
    const filterKey = getFilterKey(field.name);
    const suffix = getFieldNameAsKey(field.name);
    const onKey = `${CONST.SEARCH.REPORT_FIELD.ON_PREFIX}${suffix}` as const;
    const afterKey = `${CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX}${suffix}` as const;
    const beforeKey = `${CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX}${suffix}` as const;
    const rangeKey = `${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}${suffix}` as const;

    const styles = useThemeStyles();
    const {translate} = useLocalize();

    const [value, setValue] = useFilterDraftState({
        [CONST.SEARCH.DATE_MODIFIERS.ON]: initialValue[onKey],
        [CONST.SEARCH.DATE_MODIFIERS.AFTER]: initialValue[afterKey],
        [CONST.SEARCH.DATE_MODIFIERS.BEFORE]: initialValue[beforeKey],
        [CONST.SEARCH.DATE_MODIFIERS.RANGE]: initialValue[rangeKey],
    });

    const dateFilterRef = useRef<DateFilterBaseHandle>(null);

    useImperativeHandle(ref, () => ({
        getValue: () => ({
            [onKey]: value[CONST.SEARCH.DATE_MODIFIERS.ON],
            [afterKey]: value[CONST.SEARCH.DATE_MODIFIERS.AFTER],
            [beforeKey]: value[CONST.SEARCH.DATE_MODIFIERS.BEFORE],
            [rangeKey]: value[CONST.SEARCH.DATE_MODIFIERS.RANGE],
        }),
        getEmptyValue: () => ({
            [onKey]: '',
            [afterKey]: '',
            [beforeKey]: '',
            [rangeKey]: '',
        }),
        isDateModifierSelected: () => !!selectedDateModifier,
        applySelectedFieldAndGoBack: () => {
            dateFilterRef.current?.save();
        },
    }));

    return (
        <>
            {!!selectedDateModifier && (
                <HeaderWithBackButton
                    style={[styles.h10]}
                    subtitle={selectedDateModifier ? getDateModifierTitle(selectedDateModifier, '', translate) : ''}
                    onBackButtonPress={() => dateFilterRef.current?.goBack()}
                />
            )}
            <DateFilterBase
                ref={dateFilterRef}
                style={styles.flexShrink1}
                shouldShowHeader={false}
                onDateValuesChange={setValue}
                selectedDateModifier={selectedDateModifier}
                onSelectDateModifier={onDateModifierSelected}
                defaultDateValues={value}
                presets={getDatePresets(filterKey, hasFeed)}
                onSubmit={() => {}}
                shouldShowActionButtons={false}
                RangePicker={RangeDateInputs}
            />
        </>
    );
}

function ReportFieldBase({ref, values: initialValues = {}, selectedField, hasFeed, style, footer, shouldUseScrollView, onFieldSelected, onError}: ReportFieldBaseProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {translate, localeCompare, dateFnsLocale} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const policyReportFieldsSelector = (policies: OnyxCollection<Policy>) => createAllPolicyReportFieldsSelector(policies, localeCompare);
    const [fieldList] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: policyReportFieldsSelector,
    });
    const [values, setValues] = useFilterDraftState<ReportFieldValues>(initialValues);
    const [selectedDateModifier, setSelectedDateModifier] = useFilterDraftState<SearchDateModifier | null>(null);
    const [focusedFieldKey, setFocusedFieldKey] = useState<string | null>(null);
    const selectedFieldRef = useRef<ReportFieldHandle>(null);

    const getValue = (fieldName: string) => {
        const filterKey = getFilterKey(fieldName);
        return values[filterKey]?.trim();
    };

    const getDateValue = (fieldName: string) => {
        const suffix = getFieldNameAsKey(fieldName);
        const onKey = `${CONST.SEARCH.REPORT_FIELD.ON_PREFIX}${suffix}` as const;
        const beforeKey = `${CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX}${suffix}` as const;
        const afterKey = `${CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX}${suffix}` as const;
        const rangeKey = `${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}${suffix}` as const;
        return {
            [onKey]: values[onKey],
            [beforeKey]: values[beforeKey],
            [afterKey]: values[afterKey],
            [rangeKey]: values[rangeKey],
        };
    };

    useImperativeHandle(ref, () => ({
        getValue: () => values,
        getEmptyValue: () =>
            Object.values(fieldList ?? {}).reduce(
                (acc, field) => {
                    const suffix = getFieldNameAsKey(field.name);
                    const filterKey = `${CONST.SEARCH.REPORT_FIELD.DEFAULT_PREFIX}${suffix}` as const;
                    if (field.type === CONST.REPORT_FIELD_TYPES.DATE) {
                        acc[`${CONST.SEARCH.REPORT_FIELD.ON_PREFIX}${suffix}`] = undefined;
                        acc[`${CONST.SEARCH.REPORT_FIELD.AFTER_PREFIX}${suffix}`] = undefined;
                        acc[`${CONST.SEARCH.REPORT_FIELD.BEFORE_PREFIX}${suffix}`] = undefined;
                        acc[`${CONST.SEARCH.REPORT_FIELD.RANGE_PREFIX}${suffix}`] = undefined;
                    } else {
                        acc[filterKey] = undefined;
                    }
                    return acc;
                },
                {} as Record<ReportFieldTextKey | ReportFieldDateKey, undefined>,
            ),
        applySelectedFieldAndGoBack: (onApply) => {
            if (!selectedFieldRef.current) {
                return;
            }

            if (selectedFieldRef.current.isDateModifierSelected()) {
                selectedFieldRef.current.applySelectedFieldAndGoBack();
                return;
            }

            const selectedValue = selectedFieldRef.current.getValue();
            completeFilterUpdate(onApply?.(selectedValue), () => {
                setValues((prevValues) => ({...prevValues, ...selectedValue}));
                onFieldSelected(null);
            });
            return selectedValue;
        },
        isDateModifierSelected: () => !!selectedFieldRef.current?.isDateModifierSelected(),
    }));

    if (selectedField) {
        // A list field pads the footer through its SelectionList, the other field types have no such owner and are padded here.
        const paddedFooter = selectedField.type === CONST.REPORT_FIELD_TYPES.LIST ? footer : <FixedFooter style={[styles.mtAuto, styles.pt3]}>{footer}</FixedFooter>;

        return (
            <>
                {!selectedDateModifier && (
                    <HeaderWithBackButton
                        style={[styles.h10]}
                        subtitle={selectedField.name}
                        onBackButtonPress={() => onFieldSelected(null)}
                    />
                )}
                {selectedField.type === CONST.REPORT_FIELD_TYPES.DATE ? (
                    <>
                        <SelectedDateReportField
                            ref={selectedFieldRef}
                            field={selectedField}
                            value={getDateValue(selectedField.name)}
                            hasFeed={hasFeed}
                            selectedDateModifier={selectedDateModifier}
                            onDateModifierSelected={setSelectedDateModifier}
                        />
                        {paddedFooter}
                    </>
                ) : (
                    <SelectedReportField
                        ref={selectedFieldRef}
                        field={selectedField}
                        value={getValue(selectedField.name)}
                        footer={paddedFooter}
                        shouldUseScrollView={shouldUseScrollView}
                        onError={onError}
                    />
                )}
            </>
        );
    }

    const listItems = Object.values(fieldList ?? {}).map((field) => {
        if (field.type === CONST.REPORT_FIELD_TYPES.DATE) {
            return {key: field.fieldID, name: field.name, value: getDateDisplayValue(getFilterKey(field.name), getDateValue(field.name), translate, dateFnsLocale), field};
        }

        return {key: field.fieldID, name: field.name, value: getValue(field.name), field};
    });

    return (
        <ScrollView contentContainerStyle={[style]}>
            <View
                dataSet={{[CONST.ADVANCED_FILTERS_ARROW_ROWS_ELEMENT]: true}}
                onBlur={() => setFocusedFieldKey(null)}
            >
                {listItems.map((item) => (
                    <View
                        key={item.key}
                        onFocus={() => setFocusedFieldKey(item.key)}
                    >
                        <MenuItem.Root
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.REPORT_FIELD_ITEM}
                            isCompact
                            style={focusedFieldKey === item.key && StyleUtils.getButtonBackgroundColorStyle(CONST.BUTTON_STATES.ACTIVE, true)}
                            onPress={callIfAuthenticated(() => {
                                // Opening the field takes the focused row away without a blur, so its highlight is cleared here.
                                setFocusedFieldKey(null);
                                onFieldSelected(item.field);
                            }, session)}
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.Title>{item.name}</MenuItem.Title>
                                    {!!item.value && <MenuItem.Description>{item.value}</MenuItem.Description>}
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    </View>
                ))}
            </View>
        </ScrollView>
    );
}

export default ReportFieldBase;
export type {ReportFieldHandle};
