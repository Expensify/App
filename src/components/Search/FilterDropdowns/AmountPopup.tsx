import MenuItem from '@components/MenuItem';
import ScrollView from '@components/ScrollView';
import AmountFilterInput from '@components/Search/FilterComponents/AmountFilterInput';
import useFilterDraftState from '@components/Search/hooks/useFilterDraftState';
import {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {SearchAmountFilterKeys, SearchAmountValues} from '@components/Search/types';

import useAmountFilterCurrency from '@hooks/useAmountFilterCurrency';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {formatAmountFilterValue, getAmountFilterDisplayValue, getAmountFilterFormValues, getAmountFilterInputValue} from '@libs/SearchAmountFilterUtils';
import {FILTER_VIEW_MAP} from '@libs/SearchUIUtils';

import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type {SearchAdvancedFiltersForm} from '@src/types/form';

import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';

import BasePopup from './BasePopup';

type AmountPopupProps = {
    baseFilterKey: SearchAmountFilterKeys;
    label: string;
    value: SearchAmountValues;
    updateFilterForm: FilterUpdate<Partial<SearchAdvancedFiltersForm>>;
    closeOverlay: () => void;
};

type AmountInputProps = {
    title: string;
    value: string;
    name: string;
    baseFilterKey: SearchAmountFilterKeys;
    onSave: (value: string) => void;
    onBackButtonPress: () => void;
};

function AmountInput({title, value, name, baseFilterKey, onSave, onBackButtonPress}: AmountInputProps) {
    const styles = useThemeStyles();
    const initialValue = getAmountFilterInputValue(value);
    const [amount, setAmount] = useFilterDraftState(initialValue.amount);
    const {currency, setCurrency} = useAmountFilterCurrency(baseFilterKey, value);

    return (
        <BasePopup
            label={title}
            onApply={() => onSave(formatAmountFilterValue(amount, currency))}
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.FILTER_POPUP_APPLY_VALUE.AMOUNT}
            onBackButtonPress={onBackButtonPress}
            shouldSubmitOnEnter
        >
            <AmountFilterInput
                baseFilterKey={baseFilterKey}
                containerStyles={[styles.ph4, styles.mb2]}
                amount={amount}
                currency={currency}
                onAmountChange={setAmount}
                onCurrencyChange={setCurrency}
                label={title}
                name={name}
                autoFocus
            />
        </BasePopup>
    );
}

function AmountPopup({baseFilterKey, label, value, closeOverlay, updateFilterForm}: AmountPopupProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    // `PopoverWithMeasuredContent` uses `isSmallScreenWidth` to decide whether this popup is bottom-docked, so we need to use the same.
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const {convertToDisplayStringWithoutCurrency} = useCurrencyListActions();
    const [selectedModifier, setSelectedModifier] = useFilterDraftState<ValueOf<typeof CONST.SEARCH.AMOUNT_MODIFIERS> | null>(null);
    const [amountValues, setAmountValues] = useFilterDraftState(value);

    const title = {
        [CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO]: translate('search.filters.amount.equalTo'),
        [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN]: translate('search.filters.amount.greaterThan'),
        [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN]: translate('search.filters.amount.lessThan'),
        [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO]: translate('search.filters.amount.greaterThanOrEqualTo'),
        [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO]: translate('search.filters.amount.lessThanOrEqualTo'),
    };

    const modifierConfig = [
        CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO,
        CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN,
        CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN,
        CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO,
        CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO,
    ];

    const formatAmount = (amount: string | undefined) => {
        return getAmountFilterDisplayValue(amount, convertToDisplayStringWithoutCurrency);
    };

    if (selectedModifier) {
        const goBack = () => {
            setSelectedModifier(null);
        };

        const save = (newAmount: string) => {
            if (newAmount === '') {
                setAmountValues((prevAmountValues) => ({...prevAmountValues, [selectedModifier]: undefined}));
                goBack();
                return;
            }

            // When setting an Equal To value, clear Greater Than and Less Than to avoid conflicting filters.
            if (selectedModifier === CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO) {
                setAmountValues({
                    [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN]: '',
                    [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN]: '',
                    [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO]: undefined,
                    [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO]: undefined,
                    [selectedModifier]: newAmount,
                });
            }

            // Editing an active comparison keeps other raw-query constraints; a new operator replaces its counterpart.
            if (selectedModifier !== CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO) {
                const oppositeModifier = {
                    [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN]: CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO,
                    [CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN_OR_EQUAL_TO]: CONST.SEARCH.AMOUNT_MODIFIERS.GREATER_THAN,
                    [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN]: CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO,
                    [CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN_OR_EQUAL_TO]: CONST.SEARCH.AMOUNT_MODIFIERS.LESS_THAN,
                }[selectedModifier];
                setAmountValues((prevAmountValues) => ({
                    ...prevAmountValues,
                    [CONST.SEARCH.AMOUNT_MODIFIERS.EQUAL_TO]: '',
                    [oppositeModifier]: prevAmountValues[selectedModifier] ? prevAmountValues[oppositeModifier] : undefined,
                    [selectedModifier]: newAmount,
                }));
            }
            goBack();
        };

        return (
            <AmountInput
                title={title[selectedModifier]}
                value={amountValues[selectedModifier] ?? ''}
                name={`${baseFilterKey}${selectedModifier}`}
                baseFilterKey={baseFilterKey}
                onBackButtonPress={goBack}
                onSave={save}
            />
        );
    }

    const applyChanges = () => {
        completeFilterUpdate(updateFilterForm(getAmountFilterFormValues(baseFilterKey, amountValues)), closeOverlay);
    };

    return (
        <BasePopup
            label={label}
            onApply={applyChanges}
            applySentryLabel={FILTER_VIEW_MAP[baseFilterKey].applySentryLabel}
            style={[styles.flexShrink1, isSmallScreenWidth && styles.getPopoverMaxHeight(windowHeight, isInLandscapeMode)]}
        >
            <ScrollView style={styles.flexShrink1}>
                {modifierConfig.map((modifier) => {
                    const formattedAmount = formatAmount(amountValues[modifier]);

                    return (
                        <MenuItem.Root
                            sentryLabel={CONST.SENTRY_LABEL.SEARCH.AMOUNT_MODIFIER_ITEM}
                            key={modifier}
                            onPress={callIfAuthenticated(() => setSelectedModifier(modifier), session)}
                            isCompact
                        >
                            <MenuItem.Row>
                                <MenuItem.Content>
                                    <MenuItem.Title>{title[modifier]}</MenuItem.Title>
                                    {!!formattedAmount && <MenuItem.Description>{formattedAmount}</MenuItem.Description>}
                                </MenuItem.Content>
                                <MenuItem.Trailing>
                                    <MenuItem.Chevron />
                                </MenuItem.Trailing>
                            </MenuItem.Row>
                        </MenuItem.Root>
                    );
                })}
            </ScrollView>
        </BasePopup>
    );
}

export default AmountPopup;
