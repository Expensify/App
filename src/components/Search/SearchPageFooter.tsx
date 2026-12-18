import Button from '@components/Button';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useHasVerticalBar from '@hooks/useHasVerticalBar';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFooterCountItems, getFooterTotalItems} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import type {LayoutChangeEvent} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

import type {SingleSelectItem} from './FilterComponents/SingleSelect';
import type {ButtonComponentProps, FilterPopupButtonProps} from './FilterDropdowns/FilterPopupButton';
import type {SearchFooterCount, SearchFooterTotal} from './types';

import FilterPopupButton from './FilterDropdowns/FilterPopupButton';
import SearchFooterPopup from './FilterDropdowns/SearchFooterPopup';
import SearchPageFooterSkeleton from './SearchPageFooterSkeleton';

const noop = () => {};

type SearchPageFooterProps = {
    /** Number of expenses or reports represented by the footer count */
    count: number | undefined;

    /** Which count the footer is displaying. Undefined renders the count as static text with no selector, e.g. while
     * the footer describes a selection rather than the whole search. */
    countType: SearchFooterCount | undefined;

    /** The count the count selector falls back to when it is reset */
    defaultCountType: SearchFooterCount;

    /** Total amount to display in the footer */
    total: number | undefined;

    /** Which total the footer is displaying. Undefined renders the plain total spend with no selector. */
    totalType: SearchFooterTotal | undefined;

    /** Currency code for the displayed total */
    currency: string | undefined;

    /** Currency code used when the footer currency is reset */
    defaultCurrency: string | undefined;

    /** Whether the display menu offers the total selector. The label follows `totalType` either way. */
    shouldShowTotalSelector: boolean;

    /** Whether the footer total is currently refreshing */
    isTotalLoading: boolean;

    /**
     * How many groups are selected, shown instead of the count and the total when neither can be known. Where one expense can sit in several groups,
     * the groups' own figures can't be added up, and offline or after a failed request there is no answer for them either.
     */
    selectedGroupCount?: number;

    /** Function to call when the footer currency changes */
    onCurrencyChange: (currency: string) => void;

    /** Function to call when the displayed count changes */
    onCountChange: (countType: SearchFooterCount) => void;

    /** Function to call when the displayed total changes */
    onTotalChange: (totalType: SearchFooterTotal) => void;
};

function SearchPageFooter({
    count,
    countType,
    defaultCountType,
    total,
    totalType,
    shouldShowTotalSelector,
    currency,
    defaultCurrency,
    isTotalLoading,
    selectedGroupCount,
    onCurrencyChange,
    onCountChange,
    onTotalChange,
}: SearchPageFooterProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow']);

    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // The vertical bar takes the create and scan buttons along with the tab bar, so nothing sits over the footer's right end then.
    const isTabBarVertical = useHasVerticalBar();

    const [isFooterButtonFocused, setIsFooterButtonFocused] = useState(false);
    // The size the real total last occupied, which is what the skeleton stands in at.
    const [loadedTotalSize, setLoadedTotalSize] = useState<{width: number; height: number} | undefined>(undefined);

    const handleTotalLayout = (event: LayoutChangeEvent) => {
        const width = Math.round(event.nativeEvent.layout.width);
        const height = Math.round(event.nativeEvent.layout.height);
        if (!width || !height || (width === loadedTotalSize?.width && height === loadedTotalSize?.height)) {
            return;
        }
        setLoadedTotalSize({width, height});
    };

    const valueTextStyle = isOffline ? [styles.textLabelSupporting, styles.labelStrong] : [styles.labelStrong];

    // The SearchList registers a global Enter shortcut that opens the focused expense. While the footer button is focused,
    // claim Enter at top priority without bubbling so Enter only opens the footer's display menu instead of also opening the expense.
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.ENTER, noop, {isActive: isFooterButtonFocused, shouldBubble: false, shouldPreventDefault: false});

    const handleCurrencyChange = (item: SingleSelectItem<string> | undefined) => {
        if (isOffline) {
            return;
        }

        // Reset (no item) selects the default explicitly so figures loaded in another currency get converted to it.
        const nextCurrency = item?.value ?? defaultCurrency;
        if (!nextCurrency) {
            return;
        }
        onCurrencyChange(nextCurrency);
    };

    const renderFooterPopup: FilterPopupButtonProps['PopoverComponent'] = ({closeOverlay, isExpanded}) => (
        <SearchFooterPopup
            countType={countType}
            defaultCountType={defaultCountType}
            totalType={totalType}
            shouldShowTotalSelector={shouldShowTotalSelector}
            isTotalLoading={isTotalLoading}
            currency={currency}
            defaultCurrency={defaultCurrency}
            isExpanded={isExpanded}
            closeOverlay={closeOverlay}
            onCountChange={onCountChange}
            onTotalChange={onTotalChange}
            onCurrencyChange={handleCurrencyChange}
        />
    );

    const countLabel = getFooterCountItems(translate).find((item) => item.value === (countType ?? CONST.SEARCH.FOOTER_COUNT.EXPENSES))?.text;

    // The default reads as "Total spend" in the footer but as plain "Spend" inside the menu, where the row it sits in is
    // already labelled Total.
    const totalLabel =
        totalType && totalType !== CONST.SEARCH.FOOTER_TOTAL.TOTAL ? getFooterTotalItems(translate).find((item) => item.value === totalType)?.text : translate('common.totalSpend');

    // A total still loading keeps its row, so the skeleton stands in for it
    const hasTotal = selectedGroupCount === undefined && (typeof total === 'number' || isTotalLoading);
    const totalDisplayValue = convertToDisplayString(total, currency);

    // The whole footer is one control now, so its label has to carry both figures: the text inside a labelled button is
    // not read out on its own.
    const selectedGroupsLabel = selectedGroupCount === undefined ? undefined : translate('search.groupsSelected', {count: selectedGroupCount});
    const footerAccessibilityLabel = selectedGroupsLabel ?? [`${countLabel}: ${count ?? ''}`, hasTotal ? `${totalLabel}: ${totalDisplayValue}` : undefined].filter(Boolean).join(', ');

    // Rendered inside the last group, so it wraps along with the total and stays visible.
    const arrow = (
        <Button.Icon
            src={icons.DownArrow}
            fill={theme.icon}
            hoverFill={theme.iconHovered}
        />
    );

    // The whole content is the trigger, not just the total: every figure it shows is changed from the same menu.
    // It stays pressable while the total reloads and offline, since the count row needs no request; the rows that do
    // wait inside the menu.
    const footerButton = (props: ButtonComponentProps) => (
        <Button
            sentryLabel={CONST.SENTRY_LABEL.SEARCH.FOOTER_BUTTON}
            ref={props.ref}
            accessibilityLabel={footerAccessibilityLabel}
            style={[styles.flexShrink1, shouldUseNarrowLayout && styles.flexGrow1]}
            innerStyles={[styles.bgTransparent, styles.mnh0, styles.ph0, styles.pv0, styles.flexShrink1, shouldUseNarrowLayout && [styles.flexGrow1, styles.justifyContentStart]]}
            size={CONST.BUTTON_SIZE.SMALL}
            hoverStyles={styles.bgTransparent}
            onPress={props.onPress}
            onFocus={() => setIsFooterButtonFocused(true)}
            onBlur={() => setIsFooterButtonFocused(false)}
        >
            <View style={[styles.flexRow, styles.flexWrap, styles.alignItemsCenter, styles.flexShrink1, styles.columnGap3, styles.rowGap1, shouldUseNarrowLayout && styles.flexGrow1]}>
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}>
                    {selectedGroupsLabel ? (
                        <Text style={[valueTextStyle, styles.pointerEventsNone]}>{selectedGroupsLabel}</Text>
                    ) : (
                        <>
                            <Text style={[styles.textLabelSupporting, styles.pointerEventsNone]}>{`${countLabel}:`}</Text>
                            {/* The count never loads: both counts come back on every search, so it holds still while the total reloads. */}
                            <Text style={[valueTextStyle, styles.pointerEventsNone]}>{count}</Text>
                        </>
                    )}
                    {!hasTotal && arrow}
                </View>
                {hasTotal && (
                    <View style={[styles.flexRow, styles.alignItemsCenter, styles.flexShrink1, styles.gap1]}>
                        {/* Both labels stay rendered while the total reloads, so the footer keeps its size and nothing shifts. */}
                        <Text style={[styles.textLabelSupporting, styles.pointerEventsNone]}>{`${totalLabel}:`}</Text>
                        {isTotalLoading ? (
                            <SearchPageFooterSkeleton
                                width={loadedTotalSize?.width}
                                height={loadedTotalSize?.height}
                            />
                        ) : (
                            // Measured so the skeleton stands in at the same size. Anything else resizes the footer or
                            // moves the total between one line and two. It shrinks so a total too long even for a line
                            // of its own ends in an ellipsis, keeping its label and the arrow visible.
                            <View
                                testID="searchPageFooterTotal"
                                style={styles.flexShrink1}
                                onLayout={handleTotalLayout}
                            >
                                <Button.Text
                                    style={valueTextStyle}
                                    hoverStyle={styles.textSupporting}
                                >
                                    {totalDisplayValue}
                                </Button.Text>
                            </View>
                        )}
                        {arrow}
                    </View>
                )}
            </View>
        </Button>
    );

    return (
        <View
            style={[
                styles.borderTop,
                styles.ph5,
                styles.pv3,
                shouldUseNarrowLayout && !isTabBarVertical && styles.searchPageFooterFABClearance,
                StyleUtils.getBackgroundColorStyle(theme.appBG),
            ]}
        >
            <View style={[shouldUseNarrowLayout ? styles.justifyContentStart : styles.justifyContentEnd, styles.flexRow, styles.alignItemsCenter]}>
                {/* On narrow layouts the trigger fills the row, so its figures wrap against the row's width instead of flipping between one and two lines as the footer moves with the keyboard. */}
                <FilterPopupButton
                    wrapperStyle={[styles.flexShrink1, shouldUseNarrowLayout && styles.flexGrow1]}
                    PopoverComponent={renderFooterPopup}
                    renderButton={footerButton}
                    popoverAnchorAlignment={{
                        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
                        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
                    }}
                />
            </View>
        </View>
    );
}

export default SearchPageFooter;
