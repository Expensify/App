import {ListFilterHeightContextProvider} from '@components/Search/FilterComponents/ListFilterHeightContext';
import type {SingleSelectItem} from '@components/Search/FilterComponents/SingleSelect';
import SingleSelect from '@components/Search/FilterComponents/SingleSelect';
import useFilterPopupSubmission, {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {SelectionListStyle} from '@components/SelectionList/types';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';

import BasePopup from './BasePopup';

type SingleSelectPopupProps<T> = {
    showLabel?: boolean;

    /** The label to show when in an overlay on mobile */
    label?: string;

    items: Array<SingleSelectItem<T>>;
    value: SingleSelectItem<T> | undefined;
    onBackButtonPress?: () => void;
    closeOverlay: () => void;
    onChange: FilterUpdate<SingleSelectItem<T> | undefined>;
    isActive?: boolean;

    /** Whether the search input should be displayed */
    isSearchable?: boolean;

    /** Search input place holder */
    searchPlaceholder?: string;

    /** The default value to set when reset is clicked */
    defaultValue?: string;

    style?: StyleProp<ViewStyle>;
    selectionListStyle?: SelectionListStyle;

    /** Custom height for each item in the list. Overrides the default row height and adjusts the popover size accordingly. */
    itemHeight?: number;

    /** Whether SelectionList of popup should stay mounted when popup is not visible. */
    shouldShowList?: boolean;

    /** Whether the popover should keep a fixed height while filtering results. */
    shouldUseFixedPopoverHeight?: boolean;

    allowDeselect?: boolean;
    shouldShowResetButton?: boolean;
    applySentryLabel: SentryLabel;
    resetSentryLabel: SentryLabel;
};

function SingleSelectPopup<T extends string>({
    label,
    value,
    items,
    onBackButtonPress,
    closeOverlay,
    onChange,
    isSearchable,
    searchPlaceholder,
    defaultValue,
    style,
    selectionListStyle,
    itemHeight,
    showLabel,
    shouldShowList = true,
    isActive = true,
    shouldUseFixedPopoverHeight,
    allowDeselect,
    shouldShowResetButton = true,
    applySentryLabel,
    resetSentryLabel,
}: SingleSelectPopupProps<T>) {
    const [selectedItem, setSelectedItem] = useState(value);
    const {submit, markDraftChanged} = useFilterPopupSubmission(onChange, 'single-select', shouldShowList && isActive);

    const applyChanges = () => {
        completeFilterUpdate(submit(selectedItem), closeOverlay);
    };

    const resetChanges = () => {
        completeFilterUpdate(submit(items.find((item) => item.value === defaultValue)), closeOverlay);
    };

    return (
        <BasePopup
            label={label}
            showLabel={showLabel}
            onReset={shouldShowResetButton ? resetChanges : undefined}
            onApply={applyChanges}
            onBackButtonPress={
                onBackButtonPress
                    ? () => {
                          markDraftChanged();
                          onBackButtonPress();
                      }
                    : undefined
            }
            resetSentryLabel={resetSentryLabel}
            applySentryLabel={applySentryLabel}
            style={[style]}
        >
            <ListFilterHeightContextProvider>
                <SingleSelect
                    items={items}
                    value={selectedItem}
                    onChange={(next) => {
                        markDraftChanged();
                        setSelectedItem(next);
                    }}
                    hasHeader={!!onBackButtonPress}
                    hasTitle={!!label}
                    isSearchable={isSearchable}
                    searchPlaceholder={searchPlaceholder}
                    selectionListStyle={selectionListStyle}
                    shouldShowList={shouldShowList}
                    itemHeight={itemHeight}
                    shouldUseFixedPopoverHeight={shouldUseFixedPopoverHeight}
                    allowDeselect={allowDeselect}
                />
            </ListFilterHeightContextProvider>
        </BasePopup>
    );
}

export default SingleSelectPopup;
