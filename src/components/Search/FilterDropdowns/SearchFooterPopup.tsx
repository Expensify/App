import MenuItem from '@components/MenuItem';
import useInsetPopoverMenuItemStyle from '@components/MenuItem/hooks/useInsetPopoverMenuItemStyle';
import MenuItemField from '@components/MenuItem/presets/MenuItemField';
import ScrollView from '@components/ScrollView';
import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import type {SearchFooterCount, SearchFooterTotal} from '@components/Search/types';

import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFooterCountItems, getFooterTotalItems} from '@libs/SearchUIUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import {authTokenTypeSelector} from '@selectors/Session';
import React, {useState} from 'react';

import CurrencyPopup from './CurrencyPopup';
import SingleSelectPopup from './SingleSelectPopup';

/** Which selector the menu has drilled into, or null while it is showing its list of rows */
type SelectedFooterFilter =
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL
    | typeof CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY
    | null;

type SearchFooterPopupProps = {
    /** The count the footer is currently displaying. Undefined hides the count row, e.g. while the footer describes a selection. */
    countType: SearchFooterCount | undefined;

    /** The count to fall back to when the count selector is reset */
    defaultCountType: SearchFooterCount;

    /** The total the footer is currently displaying. Undefined hides the total row, e.g. on an empty result set. */
    totalType: SearchFooterTotal | undefined;

    /** Whether the Total row is offered. A whole-group selection has no breakdown to pick, but still names its figure. */
    shouldShowTotalSelector: boolean;

    /** Whether the total and currency rows are waiting on a search, which recomputes both server-side */
    isTotalLoading: boolean;

    /** The currency the footer's total is currently displayed in */
    currency: string | undefined;

    /** The currency to fall back to when the currency selector is reset */
    defaultCurrency: string | undefined;

    /** Whether the popover is open. Keeps the currency list mounted only while it can be seen. */
    isExpanded: boolean;

    /** Function to call to close the popover */
    closeOverlay: () => void;

    /** Function to call when the displayed count changes */
    onCountChange: (countType: SearchFooterCount) => void;

    /** Function to call when the displayed total changes */
    onTotalChange: (totalType: SearchFooterTotal) => void;

    /** Function to call when the displayed currency changes */
    onCurrencyChange: (item: SingleSelectItem<string> | undefined) => void;
};

/**
 * The Spend footer's display menu: a row per selector, each opening its own sub-popup with Apply and Reset. Mirrors
 * the Display menu in the search header, so the two behave the same way.
 */
function SearchFooterPopup({
    countType,
    defaultCountType,
    totalType,
    shouldShowTotalSelector,
    isTotalLoading,
    currency,
    defaultCurrency,
    isExpanded,
    closeOverlay,
    onCountChange,
    onTotalChange,
    onCurrencyChange,
}: SearchFooterPopupProps) {
    const {translate} = useLocalize();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    const insetRowStyle = useInsetPopoverMenuItemStyle();
    const [selectedFooterFilter, setSelectedFooterFilter] = useState<SelectedFooterFilter>(null);

    const countItems: Array<SingleSelectItem<SearchFooterCount>> = getFooterCountItems(translate);
    const totalItems = getFooterTotalItems(translate);

    if (!selectedFooterFilter) {
        return (
            <ScrollView contentContainerStyle={[styles.pv4]}>
                {!!countType && (
                    <MenuItemField
                        style={insetRowStyle}
                        name={translate('common.count')}
                        value={countItems.find((item) => item.value === countType)?.text}
                        onPress={() => setSelectedFooterFilter(CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT)}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_COUNT}
                    />
                )}
                {shouldShowTotalSelector && !!totalType && (
                    <MenuItem.Root
                        onPress={!isTotalLoading ? callIfAuthenticated(() => setSelectedFooterFilter(CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL), session) : undefined}
                        sentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_TOTAL}
                        style={insetRowStyle}
                    >
                        <MenuItemField.Row
                            name={translate('common.total')}
                            value={totalItems.find((item) => item.value === totalType)?.text}
                        >
                            {!isTotalLoading && <MenuItem.Chevron />}
                        </MenuItemField.Row>
                    </MenuItem.Root>
                )}
                <MenuItem.Root
                    onPress={!isTotalLoading && !isOffline ? callIfAuthenticated(() => setSelectedFooterFilter(CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_CURRENCY), session) : undefined}
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_CURRENCY}
                    style={insetRowStyle}
                >
                    <MenuItemField.Row
                        name={translate('common.currency')}
                        value={currency ?? defaultCurrency}
                    >
                        {!isTotalLoading && !isOffline && <MenuItem.Chevron />}
                    </MenuItemField.Row>
                </MenuItem.Root>
            </ScrollView>
        );
    }

    const goBack = () => setSelectedFooterFilter(null);

    if (selectedFooterFilter === CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_COUNT) {
        return (
            <SingleSelectPopup
                items={countItems}
                value={countItems.find((item) => item.value === countType)}
                label={translate('common.count')}
                onBackButtonPress={goBack}
                closeOverlay={closeOverlay}
                // Reset falls back to the count that matches the search type, which is also what an unset selection shows.
                onChange={(item) => onCountChange(item?.value ?? defaultCountType)}
                defaultValue={defaultCountType}
                applySentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_APPLY.COUNT}
                resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_RESET.COUNT}
            />
        );
    }

    if (selectedFooterFilter === CONST.SEARCH.SYNTAX_FILTER_KEYS.FOOTER_TOTAL) {
        return (
            <SingleSelectPopup
                items={totalItems}
                value={totalItems.find((item) => item.value === totalType)}
                label={translate('common.total')}
                onBackButtonPress={goBack}
                closeOverlay={closeOverlay}
                onChange={(item) => onTotalChange(item?.value ?? CONST.SEARCH.FOOTER_TOTAL.TOTAL)}
                defaultValue={CONST.SEARCH.FOOTER_TOTAL.TOTAL}
                applySentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_APPLY.TOTAL}
                resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_RESET.TOTAL}
            />
        );
    }

    return (
        <CurrencyPopup
            key={currency ?? defaultCurrency}
            value={currency}
            label={translate('common.currency')}
            onBackButtonPress={goBack}
            closeOverlay={closeOverlay}
            onChange={onCurrencyChange}
            searchPlaceholder={translate('common.search')}
            defaultValue={defaultCurrency}
            shouldShowList={isExpanded}
            shouldUseFixedPopoverHeight
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_APPLY.CURRENCY}
            resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_POPUP_RESET.CURRENCY}
        />
    );
}

export default SearchFooterPopup;
