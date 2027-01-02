import type {ListItem, SelectionListWithSectionsProps} from '@components/SelectionList/types';

import type {SelectionDraftSaveResult} from '@hooks/useAccountingSelectionDraft';

type CurrencyListItem = ListItem & {
    currencyName: string;
    currencyCode: string;
};

type CurrencySelectionListOptionsProps = Partial<SelectionListWithSectionsProps<CurrencyListItem>> & {
    /** Label for the search text input */
    searchInputLabel: string;

    initiallySelectedCurrencyCode?: string;
    recentlyUsedCurrencies?: string[];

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
};

type CurrencySelectionListProps = CurrencySelectionListOptionsProps & {
    /** Called with the currency as soon as its row is tapped */
    onSelect: (item: CurrencyListItem) => void;
};

type CurrencyConfirmedSelectionListProps = CurrencySelectionListOptionsProps & {
    /** Called with the marked currency when Save is pressed. Return or resolve false when the save did not go through. */
    onSave: (item: CurrencyListItem) => SelectionDraftSaveResult | Promise<SelectionDraftSaveResult>;

    /** Overrides when Save is enabled, for flows where saving the already saved currency is still an action */
    isSelectionChanged?: (item: CurrencyListItem) => boolean;
};

export type {CurrencyListItem, CurrencySelectionListOptionsProps, CurrencySelectionListProps, CurrencyConfirmedSelectionListProps};
