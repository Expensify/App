import DropdownButton from '@components/Search/FilterDropdowns/DropdownButton';
import type {DropdownButtonProps} from '@components/Search/FilterDropdowns/DropdownButton';
import useFilterBankAccountValue from '@components/Search/hooks/useFilterBankAccountValue';
import useFilterCardValue from '@components/Search/hooks/useFilterCardValue';
import useFilterFeedValue from '@components/Search/hooks/useFilterFeedValue';
import useFilterReportValue from '@components/Search/hooks/useFilterReportValue';
import useFilterTaxRateValue from '@components/Search/hooks/useFilterTaxRateValue';
import useFilterUserValue from '@components/Search/hooks/useFilterUserValue';
import useFilterWorkspaceValue from '@components/Search/hooks/useFilterWorkspaceValue';

import type {SearchFilter} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React from 'react';

import type {FilterItem} from './useSearchFiltersBar';

type DropdownProps = Pick<DropdownButtonProps, 'label' | 'PopoverComponent' | 'sentryLabel' | 'onClosePress' | 'onLandscapePress' | 'isDisabled'> & {
    value: SearchFilter['value'];
};

function UserDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const users = useFilterUserValue(value);
    return (
        <DropdownButton
            label={label}
            value={users ?? []}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function WorkspaceDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const workspaceValue = useFilterWorkspaceValue(value);
    return (
        <DropdownButton
            label={label}
            value={workspaceValue ?? []}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function FeedDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const feedValue = useFilterFeedValue(Array.isArray(value) ? value : [value]);
    return (
        <DropdownButton
            label={label}
            value={feedValue}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function CardDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    // SearchUIUtils.getDisplayValue joins card IDs with ', ', so decode that display value before resolving card names.
    // Feed and tax scalars each represent one ID and only need wrapping.
    const cardValue = useFilterCardValue(Array.isArray(value) ? value : value.split(', '));
    return (
        <DropdownButton
            label={label}
            value={cardValue}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function BankAccountDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const bankAccountValue = useFilterBankAccountValue(value);
    return (
        <DropdownButton
            label={label}
            value={bankAccountValue}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function TaxRateDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const taxRateValue = useFilterTaxRateValue(Array.isArray(value) ? value : [value]);
    return (
        <DropdownButton
            label={label}
            value={taxRateValue}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

function ReportDropdown({label, value, PopoverComponent, sentryLabel, onClosePress, onLandscapePress, isDisabled}: DropdownProps) {
    const reportValue = useFilterReportValue(value);
    return (
        <DropdownButton
            label={label}
            value={reportValue}
            PopoverComponent={PopoverComponent}
            sentryLabel={sentryLabel}
            onClosePress={onClosePress}
            onLandscapePress={onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

const FILTER_COMPONENT_MAP: Partial<Record<SearchFilter['key'], React.ComponentType<DropdownProps>>> = {
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.FROM]: UserDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.APPROVER]: UserDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TO]: UserDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.PAID_BY]: UserDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ATTENDEE]: UserDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.ASSIGNEE]: UserDropdown,

    [CONST.SEARCH.SYNTAX_FILTER_KEYS.POLICY_ID]: WorkspaceDropdown,

    [CONST.SEARCH.SYNTAX_FILTER_KEYS.FEED]: FeedDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID]: CardDropdown,
    [CONST.SEARCH.SYNTAX_FILTER_KEYS.BANK_ACCOUNT]: BankAccountDropdown,

    [CONST.SEARCH.SYNTAX_FILTER_KEYS.TAX_RATE]: TaxRateDropdown,

    [CONST.SEARCH.SYNTAX_FILTER_KEYS.IN]: ReportDropdown,
};

type SearchFilterBarProps = {
    item: SearchFilter & FilterItem;

    /** Shows the filter but blocks opening or clearing it, e.g. while the expense table is in edit mode */
    isDisabled?: boolean;
};

function SearchFilterBar({item, isDisabled}: SearchFilterBarProps) {
    const Component = FILTER_COMPONENT_MAP[item.key] ?? DropdownButton;
    return (
        <Component
            key={item.key}
            label={item.label}
            value={item.value}
            PopoverComponent={item.PopoverComponent}
            sentryLabel={item.sentryLabel}
            onClosePress={item.onClosePress}
            onLandscapePress={item.onLandscapePress}
            isDisabled={isDisabled}
        />
    );
}

export default SearchFilterBar;
