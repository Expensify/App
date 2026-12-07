import type {ListItem} from '@components/SelectionList/types';

type CurrencyListItem = ListItem & {
    currencyName: string;
    currencyCode: string;
};

type CurrencySelectionListProps = {
    /** Label for the search text input */
    searchInputLabel: string;

    initiallySelectedCurrencyCode?: string;
    recentlyUsedCurrencies?: string[];
    onSelect: (item: CurrencyListItem) => void;

    /** The array of selected currencies. This prop should be used when multiple currencies can be selected */
    selectedCurrencies?: string[];

    canSelectMultiple?: boolean;

    /** List of excluded currency codes */
    excludedCurrencies?: string[];

    /** Whether Any currency is offered at the top of the All section. */
    shouldAllowEmptySelection?: boolean;

    didScreenTransitionEnd?: boolean;

    /** Whether the search input takes focus when the list opens. Off on touch screens in a bottom sheet, so the keyboard does not cover the list */
    shouldAutoFocusSearchInput?: boolean;

    /** Pass false when the screen already pads the bottom safe area, otherwise the inset is added twice */
    addBottomSafeAreaPadding: boolean;
};

export type {CurrencyListItem, CurrencySelectionListProps};
