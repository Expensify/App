import type {BaseTextInputRef} from '@components/TextInput/BaseTextInput/types';

import type {StartWithLoading} from '@hooks/usePressLoading';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type CONST from '@src/CONST';
import type ChildrenProps from '@src/types/utils/ChildrenProps';
import type {PressEvent} from '@src/types/utils/PlatformTypes';

import type {Ref} from 'react';
import type {InputModeOptions, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

import type {ListItem, ListItemComponent} from './ListItem/types';
import type {SelectionListWithSectionsHandle, SelectionListWithSectionsProps} from './SelectionListWithSections/types';

/**
 * Base props shared between SelectionList and SelectionListWithSections.
 * Contains common configuration for list behavior, styling, and callbacks.
 */
type BaseSelectionListProps<TItem extends ListItem> = {
    /** Component rendering each row. `NoInfer` keeps the row component from widening `TItem`, which is inferred from `data`/`sections` */
    ListItem: ListItemComponent<NoInfer<TItem>>;
    initiallyFocusedItemKey?: string;
    onSelectRow: (item: TItem) => void | Promise<void>;
    canSelectMultiple?: boolean;
    footerContent?: React.ReactNode;

    /** Whether to place the footer in the list so it scrolls with data instead of being fixed to the bottom */
    shouldFooterBeInsideList?: boolean;

    listFooterContent?: React.JSX.Element | null | undefined;
    shouldShowLoadingPlaceholder?: boolean;
    shouldShowTooltips?: boolean;
    customListHeaderContent?: React.JSX.Element | null;
    onDismissError?: (item: TItem) => void;
    shouldPreventDefaultFocusOnSelectRow?: boolean;

    /** Whether to single execution onRowSelect to avoid double clicks on mobile app */
    shouldSingleExecuteRowSelect?: boolean;

    /** Configuration options for the text input */
    textInputOptions?: TextInputOptions;

    /** Search value used for focus synchronization. Defaults to textInputOptions.value */
    searchValueForFocusSync?: string;

    shouldShowTextInput?: boolean;
    isLoadingNewOptions?: boolean;
    listEmptyContent?: React.JSX.Element | null | undefined;
    shouldShowListEmptyContent?: boolean;
    addBottomSafeAreaPadding?: boolean;
    style?: SelectionListStyle;

    /** Whether to debounce scrolling on focused item change */
    shouldDebounceScrolling?: boolean;

    shouldScrollToFocusedIndex?: boolean;

    /** Whether to scroll to the focused item on mount. When false, the list stays at the top to keep header content visible */
    shouldScrollToFocusedIndexOnMount?: boolean;

    /** Whether to visually highlight the initially focused item before any keyboard interaction */
    shouldHighlightInitiallyFocusedItem?: boolean;

    disableKeyboardShortcuts?: boolean;

    /** Whether to stop automatic propagation on pressing enter key */
    shouldStopPropagation?: boolean;

    /** Called once when the scroll position gets within onEndReachedThreshold of the rendered content */
    onEndReached?: () => void;

    /** How far from the end the bottom edge of the list must be to trigger onEndReached */
    onEndReachedThreshold?: number;

    /** Whether scroll position should change when focused item changes */
    disableMaintainingScrollPosition?: boolean;

    /** Whether to update the focused item on a row select */
    shouldUpdateFocusedIndex?: boolean;

    /** Whether to ignore focus events */
    shouldIgnoreFocus?: boolean;

    onScrollBeginDrag?: () => void;

    /** Configuration for the confirm button */
    confirmButtonOptions?: ConfirmButtonOptions<TItem>;

    /** Whether to clear the text input when a row is selected */
    shouldClearInputOnSelect?: boolean;

    shouldDisableHoverStyle?: boolean;
    setShouldDisableHoverStyle?: React.Dispatch<React.SetStateAction<boolean>>;

    /** Which side of the row to render the selection button on */
    selectionButtonPosition?: ValueOf<typeof CONST.SELECTION_BUTTON_POSITION>;

    /** Maximum number of title lines per row. Values above 1 enable wrapping */
    titleNumberOfLines?: number;

    /** Whether rows are choices (options in a listbox). Defaults to `true`; pass `false` for rows that open an editor, so they stay buttons */
    shouldUseOptionRole?: boolean;
};

/**
 * Props specific to the flat SelectionList component (without sections).
 * Extends BaseSelectionListProps with additional features like select all,
 * long press, confirm button, and more advanced customization options.
 */
type SelectionListProps<TItem extends ListItem> = Partial<ChildrenProps> &
    BaseSelectionListProps<TItem> & {
        data: TItem[];
        ref?: React.Ref<SelectionListHandle<TItem>>;

        /** Called when "Select All" button is pressed */
        onSelectAll?: () => void;

        onSelectionButtonPress?: (item: TItem) => void;

        /** Custom header content to render instead of the default select all header */
        customListHeader?: React.ReactNode;

        customLoadingPlaceholder?: React.JSX.Element;

        /** Number of lines to show for alternate text */
        alternateNumberOfSupportedLines?: number;

        /** Array of selected item keys */
        selectedItems?: readonly string[];

        isSelected?: (item: TItem) => boolean;
        isDisabled?: boolean;

        /** Whether the layout is narrow */
        isSmallScreenWidth?: boolean;

        /** Whether to show the vertical scroll indicator */
        showScrollIndicator?: boolean;

        shouldUseUserSkeletonView?: boolean;

        /** Whether to place customListHeader in the list so it scrolls with data */
        shouldHeaderBeInsideList?: boolean;

        /** Custom accessibility label for the select all checkbox, providing context about what is being selected */
        selectAllAccessibilityLabel?: string;
    };

type SelectionListStyle = {
    listStyle?: StyleProp<ViewStyle>;

    /** Styles for the content container of the list (scrolls with content) */
    contentContainerStyle?: StyleProp<ViewStyle>;

    /** Styles for the list footer content container */
    listFooterContentStyle?: StyleProp<ViewStyle>;

    containerStyle?: StyleProp<ViewStyle>;
    listHeaderWrapperStyle?: StyleProp<ViewStyle>;

    /** Styles for the default "Select all" label in the list header (merged after textStrong) */
    listHeaderSelectAllTextStyle?: StyleProp<TextStyle>;

    sectionTitleStyles?: StyleProp<TextStyle>;
};

type TextInputOptions = {
    /** Called when the text input value changes */
    onChangeText?: (text: string) => void;

    label?: string;
    value?: string;

    /** Hint text to display below */
    hint?: string;

    /** Header displayed with text input */
    headerMessage?: string;

    /** Placeholder text */
    placeholder?: string;

    /** Maximum number of characters allowed */
    maxLength?: number;

    /** Input mode e.g., 'text', 'email', 'numeric') */
    inputMode?: InputModeOptions;

    /** Web only. Defaults to true because selection searches are not credential inputs. */
    shouldIgnorePasswordManager?: boolean;

    errorText?: string;

    /** Whether the text input should be shown as a header inside list */
    shouldBeInsideList?: boolean;

    /** Whether the text input autofocus should be disabled */
    disableAutoFocus?: boolean;

    /** Whether the text input auto correct should be disabled */
    disableAutoCorrect?: boolean;

    /** Whether the text input should intercept swipes */
    shouldInterceptSwipe?: boolean;

    /** FullStory class for the text input, to mask searches that can hold sensitive data */
    forwardedFSClass?: ForwardedFSClassProps['forwardedFSClass'];

    /** Styles for the text input */
    style?: {
        /** Styles for the text input container */
        containerStyle?: StyleProp<ViewStyle>;

        /** Styles for the header message container */
        headerMessageStyle?: StyleProp<ViewStyle>;
    };

    ref?: Ref<BaseTextInputRef | null>;
};

type ConfirmButtonOptions<TItem extends ListItem> = {
    /** Whether to show the confirm button */
    showButton?: boolean;

    /** Confirms the current selection */
    onConfirm?: (event?: PressEvent, startWithLoading?: StartWithLoading) => void | Promise<void>;

    /**
     * Shows the spinner the moment the user confirms, before `onConfirm` runs. Defaults to false, turn it on only for lists with a slow confirm.
     * Only the list's own button shows it, a custom `footerContent` has to show its own.
     * To check the input first, leave this off and wrap the work after the checks in the `startWithLoading` argument passed to `onConfirm`.
     */
    shouldShowLoadingImmediatelyOnPress?: boolean;

    /** Confirms one row instead of the selection, for lists where confirming acts on a single item. Falls back to `onConfirm` */
    onConfirmFocusedOption?: (option: TItem) => void;

    /** Custom style for the button */
    style?: StyleProp<ViewStyle>;

    /** Text to display on the button */
    text?: string;

    /** Whether the button is disabled */
    isDisabled?: boolean;

    /** Whether the button shows a loading spinner */
    isLoading?: boolean;

    /**
     * Visual size of the footer confirm button (SelectionList Footer only).
     * Defaults to large for backwards compatibility.
     */
    confirmButtonSize?: 'large' | 'medium' | 'small';

    /**
     * Whether a custom footer confirm control can handle a plain Enter key on the current platform.
     * Defaults to `true` — footers built with an unconditional `<Button.KeyboardShortcut />` are Enter-capable everywhere.
     * Pass `false` when the footer is intentionally unable to handle Enter on a platform.
     */
    isFooterConfirmEnterKeyEnabled?: boolean;

    /**
     * Whether a custom footer confirm control is currently rendered and enabled.
     * Defaults to inferring the state from the rendered rows. Pass the authoritative state when the footer's
     * enabled state depends on selection that may not be reflected in the currently rendered rows.
     */
    isFooterConfirmEnabled?: boolean;
};

type SelectionListHandle<TItem extends ListItem> = {
    scrollAndHighlightItem: (items: string[]) => void;
    scrollToIndex: (index: number) => void;

    /** Updates the focused index and optionally scrolls to it */
    updateFocusedIndex: (newFocusedIndex: number, shouldScroll?: boolean) => void;

    /** Scrolls to the focused input on SplitExpensePage */
    scrollToFocusedInput: (item: TItem) => void;

    focusTextInput: () => void;
};

type DataDetailsType<TItem extends ListItem> = {
    data: TItem[];
    selectedOptions: TItem[];
    allSelected: boolean;

    /** Whether some (but not all) selectable items are selected */
    someSelected: boolean;

    disabledIndexes: number[];

    /** Array of indexes for items disabled for arrow key navigation */
    disabledArrowKeyIndexes: number[];
};

export type {
    BaseSelectionListProps,
    DataDetailsType,
    SelectionListHandle,
    SelectionListProps,
    TextInputOptions,
    ConfirmButtonOptions,
    ListItem,
    SelectionListStyle,
    SelectionListWithSectionsHandle,
    SelectionListWithSectionsProps,
};
