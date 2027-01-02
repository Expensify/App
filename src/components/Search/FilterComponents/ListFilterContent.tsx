import type {Filter, SearchAmountFilterKeys, SearchDateFilterKeys, SearchFilterCommonProps, SearchTextFilterKeys} from '@components/Search/types';
import Text from '@components/Text';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldReturnTripRooms from '@hooks/useShouldReturnTripRooms';
import useThemeStyles from '@hooks/useThemeStyles';

import {hasValuesIncludeViolationFilter, isFilterNegatable} from '@libs/SearchQueryUtils';
import {getHasOptions, getMultiSelectFilterOptions, getSingleSelectFilterOptions, getViolationFilterOptions, normalizeTripStatuses} from '@libs/SearchUIUtils';
import type {SearchFilter} from '@libs/SearchUIUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form/SearchAdvancedFiltersForm';
import type {SearchDataTypes} from '@src/types/onyx/SearchResults';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';

import BankAccountSelector from './BankAccountSelector';
import CardSelector from './CardSelector';
import CategorySelector from './CategorySelector';
import CurrencySelector from './CurrencySelector';
import ExportedToSelector from './ExportedToSelector';
import FeedSelector from './FeedSelector';
import InSelector from './InSelector';
import MultiSelect from './MultiSelect';
import NegatableFilter from './NegatableFilter';
import SingleSelect from './SingleSelect';
import TagSelector from './TagSelector';
import TaxRateSelector from './TaxRateSelector';
import TypeSelector from './TypeSelector';
import UserSelector from './UserSelector';
import VendorSelector from './VendorSelector';
import WorkspaceSelector from './WorkspaceSelector';

type FilterKeys = Exclude<SearchFilter['key'], SearchDateFilterKeys | SearchAmountFilterKeys | SearchTextFilterKeys | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.REPORT_FIELD>;
type ListFilterContentProps = SearchFilterCommonProps<SearchAdvancedFiltersForm[FilterKeys] | undefined> & {
    baseFilterKey: FilterKeys;
    isNegated: boolean;
    type?: SearchDataTypes;
    violationNames?: SearchAdvancedFiltersForm['violationName'];
    policyID: Filter | undefined;
    style?: StyleProp<ViewStyle>;
    onNegationChange: (isNegated: boolean) => void;
};

type SingleSelectFilterKeys =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS;
type SingleSelectListFilterContentProps = SearchFilterCommonProps<SearchAdvancedFiltersForm[SingleSelectFilterKeys] | undefined> & {
    baseFilterKey: SingleSelectFilterKeys;
};

type MultiSelectFilterKeys =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.IS
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION
    | typeof CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS;
type MultiSelectListFilterContentProps = SearchFilterCommonProps<SearchAdvancedFiltersForm[MultiSelectFilterKeys] | undefined> & {
    baseFilterKey: MultiSelectFilterKeys;
    type: SearchDataTypes | undefined;
    violationNames?: SearchAdvancedFiltersForm['violationName'];
};

/** Matches `styles.mv3` applied to the hint below. */
const HINT_VERTICAL_MARGIN = 12;

type HasMultiSelectListFilterContentProps = SearchFilterCommonProps<SearchAdvancedFiltersForm[MultiSelectFilterKeys] | undefined> & {
    type: SearchDataTypes | undefined;
    violationNames?: SearchAdvancedFiltersForm['violationName'];
};

function SingleSelectListFilterContent({baseFilterKey, value, selectionListStyle, footer, onChange}: SingleSelectListFilterContentProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const items = getSingleSelectFilterOptions(baseFilterKey, translate);

    // Pending and posted are only ever set on card transactions, so let's make it explicit with hint text since it is non-obvious from the filter name alone.
    const hasHint = baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS;
    const header = hasHint ? <Text style={[styles.mh5, styles.mv3, styles.textLabelSupportingNormal]}>{translate('search.filters.transactionStatus.hint')}</Text> : undefined;

    // The hint renders inside the popover's fixed-height list, so its height has to be added back or it eats a row's worth of space.
    const headerHeight = hasHint ? variables.lineHeightNormal + HINT_VERTICAL_MARGIN * 2 : undefined;

    return (
        <SingleSelect
            items={items}
            value={items.find((option) => option.value === value)}
            selectionListStyle={selectionListStyle}
            header={header}
            headerHeight={headerHeight}
            footer={footer}
            allowDeselect
            onChange={(item) => onChange(item?.value)}
        />
    );
}

/**
 * HAS is split out so other multi-select filters do not subscribe to the policy collection.
 */
function HasMultiSelectListFilterContent({value = [], type = CONST.SEARCH.DATA_TYPES.EXPENSE, violationNames, selectionListStyle, footer, onChange}: HasMultiSelectListFilterContentProps) {
    const {translate} = useLocalize();
    const [policies] = useOnyx(ONYXKEYS.COLLECTION.POLICY);
    const selectedValues = value as string[];
    const selectedStages = selectedValues.filter((selectedValue) => hasValuesIncludeViolationFilter([selectedValue]));
    const lockedStage = violationNames?.length && selectedStages.length === 1 ? selectedStages.at(0) : undefined;
    // Include already-selected values even when the matching workspace feature is off, otherwise
    // toggling another option would call onChange without them and clear the saved/query selection.
    const items = getHasOptions(translate, type, {
        policies: policies ?? {},
        selectedValues,
    }).map((item) => {
        const isDisabled = item.value === lockedStage;
        return {...item, isDisabled, tooltipText: isDisabled ? translate('search.filters.requiredWithViolationFilter') : undefined};
    });
    const multiSelectValues = items.filter((item) => selectedValues.includes(item.value));

    return (
        <MultiSelect
            items={items}
            value={multiSelectValues}
            selectionListStyle={selectionListStyle}
            isNegatable={isFilterNegatable(CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS)}
            footer={footer}
            onChange={(selectedItems) => {
                onChange(selectedItems.map((item) => item.value));
            }}
        />
    );
}

function MultiSelectListFilterContent({
    baseFilterKey,
    value = [],
    type = CONST.SEARCH.DATA_TYPES.EXPENSE,
    violationNames,
    selectionListStyle,
    footer,
    onChange,
}: MultiSelectListFilterContentProps) {
    const {translate, localeCompare} = useLocalize();
    const shouldReturnTripRooms = useShouldReturnTripRooms(type);
    // Violation types outside the default list are offered only while selected, so keep the ones selected on open to let people re-check them before applying
    const [initialValue] = useState(value as string[]);

    if (baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS) {
        return (
            <HasMultiSelectListFilterContent
                value={value}
                type={type}
                violationNames={violationNames}
                selectionListStyle={selectionListStyle}
                footer={footer}
                onChange={onChange}
            />
        );
    }

    const items =
        baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION || baseFilterKey === CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS
            ? getViolationFilterOptions(translate, localeCompare, [...initialValue, ...(value as string[])])
            : getMultiSelectFilterOptions(baseFilterKey, type, translate, undefined, shouldReturnTripRooms);
    const selectedValues = shouldReturnTripRooms && baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS ? normalizeTripStatuses(value as string[]) : (value as string[]);
    const multiSelectValues = items.filter((item) => selectedValues.includes(item.value));

    return (
        <MultiSelect
            items={items}
            value={multiSelectValues}
            selectionListStyle={selectionListStyle}
            isNegatable={isFilterNegatable(baseFilterKey)}
            isSearchable={items.length >= CONST.STANDARD_LIST_ITEM_LIMIT}
            footer={footer}
            onChange={(selectedItems) => {
                onChange(selectedItems.map((item) => item.value));
            }}
        />
    );
}

function ListFilterContent({
    baseFilterKey,
    value,
    isNegated,
    type,
    violationNames,
    policyID,
    style,
    selectionListTextInputStyle: selectionListTextInputStyleProp,
    selectionListStyle,
    autoFocus,
    ready,
    footer,
    onChange,
    onNegationChange,
}: ListFilterContentProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const isFilterKeyNegatable = isFilterNegatable(baseFilterKey);
    // Only violation-stage selections need to stay positive; other Has values can still be negated.
    const isNegationDisabled =
        baseFilterKey === CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS && !!violationNames?.length && !isNegated && hasValuesIncludeViolationFilter(Array.isArray(value) ? value : undefined);
    const selectionListTextInputStyle = [selectionListTextInputStyleProp, isFilterKeyNegatable && styles.pt2];

    let content;
    switch (baseFilterKey) {
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.IN:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY: {
            const Component = {
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED]: FeedSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID]: CardSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT]: BankAccountSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.IN]: InSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE]: TaxRateSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPORTED_TO]: ExportedToSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.TAG]: TagSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.VENDOR]: VendorSelector,
                [CONST.SEARCH.SYNTAX_FILTER_KEYS.CATEGORY]: CategorySelector,
            }[baseFilterKey];
            content = (
                <Component
                    value={typeof value === 'object' ? value : undefined}
                    policyID={policyID}
                    selectionListTextInputStyle={selectionListTextInputStyle}
                    selectionListStyle={selectionListStyle}
                    autoFocus={autoFocus}
                    ready={ready}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TYPE: {
            const isTypeFilterValue = (v: ListFilterContentProps['value']): v is SearchDataTypes => {
                return typeof v === 'string';
            };
            content = (
                <TypeSelector
                    value={isTypeFilterValue(value) ? value : undefined}
                    selectionListStyle={selectionListStyle}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.CURRENCY:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PURCHASE_CURRENCY: {
            content = (
                <CurrencySelector
                    key={baseFilterKey}
                    value={typeof value === 'object' ? value : undefined}
                    selectionListTextInputStyle={selectionListTextInputStyle}
                    selectionListStyle={selectionListStyle}
                    autoFocus={autoFocus}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.BILLABLE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.REIMBURSABLE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.DECLINED:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.HELD:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRANSACTION_STATUS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_TYPE: {
            const isSingleSelectFilterValue = (v: ListFilterContentProps['value']): v is SingleSelectListFilterContentProps['value'] => {
                return typeof v === 'string';
            };

            content = (
                <SingleSelectListFilterContent
                    key={baseFilterKey}
                    baseFilterKey={baseFilterKey}
                    value={isSingleSelectFilterValue(value) ? value : undefined}
                    selectionListStyle={selectionListStyle}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.HAS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.IS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.EXPENSE_TYPE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.RECEIPT_TYPE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.VIOLATION:
        case CONST.SEARCH.SYNTAX_ROOT_KEYS.EXCLUDED_VIOLATIONS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_TYPE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TRAVEL_PLATFORM:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.WITHDRAWAL_STATUS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_STATUS:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_CHANGE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVAL_TYPE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.STATUS: {
            content = (
                <MultiSelectListFilterContent
                    key={baseFilterKey}
                    baseFilterKey={baseFilterKey}
                    value={typeof value === 'object' ? value : undefined}
                    type={type}
                    violationNames={isNegated ? undefined : violationNames}
                    selectionListStyle={selectionListStyle}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.TO:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER:
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM: {
            content = (
                <UserSelector
                    value={typeof value === 'object' ? value : undefined}
                    policyID={policyID}
                    key={baseFilterKey}
                    isNegatable={isFilterKeyNegatable}
                    selectionListTextInputStyle={selectionListTextInputStyle}
                    selectionListStyle={selectionListStyle}
                    autoFocus={autoFocus}
                    ready={ready}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        case CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID: {
            content = (
                <WorkspaceSelector
                    value={typeof value === 'object' ? value : undefined}
                    selectionListTextInputStyle={selectionListTextInputStyle}
                    selectionListStyle={selectionListStyle}
                    autoFocus={autoFocus}
                    ready={ready}
                    footer={footer}
                    onChange={onChange}
                />
            );
            break;
        }
        default:
            break;
    }

    return (
        <NegatableFilter
            style={style}
            baseFilterKey={baseFilterKey}
            isNegated={isNegated}
            negationDisabledTooltip={isNegationDisabled ? translate('search.filters.notAvailableWithViolationFilter') : undefined}
            onNegationChange={onNegationChange}
        >
            {content}
        </NegatableFilter>
    );
}

export default ListFilterContent;
export type {ListFilterContentProps};
