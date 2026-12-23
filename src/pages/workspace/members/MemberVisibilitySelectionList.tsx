/**
 * The checklist of a workspace's enabled categories or tags that sets which ones a member can use, with search, select
 * all and a Save button. A member needs at least one, so saving with none checked shows a modal instead.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import FormAlertWithSubmitButton from '@components/FormAlertWithSubmitButton';
import ScrollView from '@components/ScrollView';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import type {ListItem} from '@components/SelectionList/types';

import useConfirmModal from '@hooks/useConfirmModal';
import useInitialSelection from '@hooks/useInitialSelection';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOverridableSelection from '@hooks/useOverridableSelection';
import useSearchResults from '@hooks/useSearchResults';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import moveInitialSelectionToTop from '@libs/SelectionListOrderUtils';
import tokenizedSearch from '@libs/tokenizedSearch';

import variables from '@styles/variables';

import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

type MemberVisibilityOption = {
    /** The category or tag name that's saved */
    value: string;

    /** The name shown on the row */
    text: string;
};

type MemberVisibilitySelectionListProps = WithRequiredSentryLabel & {
    /** The enabled categories or tags the member can be given */
    options: MemberVisibilityOption[];

    /** The values to check. The list follows changes to this until the user checks or unchecks something, so it can be passed before the options load */
    initialSelectedValues: string[];

    /** Called with the checked values that are still on the list, which is never empty */
    onSave: (values: string[]) => void;

    /** Title of the modal shown when saving with nothing checked */
    requiredModalTitle: string;

    /** Description of the modal shown when saving with nothing checked */
    requiredModalDescription: string;
};

type MemberVisibilityListItem = ListItem & {
    value: string;
};

function MemberVisibilitySelectionList({options, initialSelectedValues, onSave, requiredModalTitle, requiredModalDescription, sentryLabel}: MemberVisibilitySelectionListProps) {
    const styles = useThemeStyles();
    const {translate, localeCompare} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);
    const {showConfirmModal} = useConfirmModal();

    const {selectedKeys: selectedValues, toggleKey: toggleValue, toggleVisibleKeys} = useOverridableSelection(initialSelectedValues);
    const initialSelection = useInitialSelection(initialSelectedValues, {resetOnFocus: true});

    const selectedValueSet = new Set(selectedValues);
    const listItems: MemberVisibilityListItem[] = options.map((option) => ({
        keyForList: option.value,
        text: option.text,
        value: option.value,
        isSelected: selectedValueSet.has(option.value),
    }));

    const filterItem = (item: MemberVisibilityListItem, searchInput: string) => tokenizedSearch([item], searchInput, (option) => [option.text ?? '']).length > 0;

    const sortedListItems = moveInitialSelectionToTop(
        [...listItems].sort((a, b) => localeCompare(a.text ?? '', b.text ?? '')),
        initialSelection,
    );

    const [inputValue, setInputValue, filteredListItems] = useSearchResults(sortedListItems, filterItem);

    const toggleItem = (item: MemberVisibilityListItem) => toggleValue(item.value);

    const toggleSelectAll = () => toggleVisibleKeys(filteredListItems.map((item) => item.value));

    const saveSelection = () => {
        // Only options still on the list count, so one deleted or disabled since the list opened isn't saved.
        const values = options.filter((option) => selectedValueSet.has(option.value)).map((option) => option.value);
        if (values.length === 0) {
            showConfirmModal({
                title: requiredModalTitle,
                prompt: requiredModalDescription,
                confirmText: translate('common.buttonConfirm'),
                shouldShowCancelButton: false,
            });
            return;
        }
        onSave(values);
    };

    return (
        <SelectionList
            canSelectMultiple
            shouldUpdateFocusedIndex
            ListItem={MultiSelectListItem}
            data={filteredListItems}
            selectedItems={selectedValues}
            shouldPreventDefaultFocusOnSelectRow={!canUseTouchScreen()}
            onSelectRow={toggleItem}
            onSelectionButtonPress={toggleItem}
            onSelectAll={filteredListItems.length > 0 ? toggleSelectAll : undefined}
            textInputOptions={{
                value: inputValue,
                label: translate('common.search'),
                onChangeText: setInputValue,
            }}
            style={{
                listHeaderWrapperStyle: [styles.pt5, styles.pb2],
                listHeaderSelectAllTextStyle: [styles.textLabelSupporting],
            }}
            listEmptyContent={
                <ScrollView contentContainerStyle={[styles.flexGrow1]}>
                    <BlockingView
                        icon={illustrations.Telescope}
                        iconWidth={variables.emptyListIconWidth}
                        iconHeight={variables.emptyListIconHeight}
                        title={translate('common.noResultsFound')}
                    />
                </ScrollView>
            }
            footerContent={
                <FormAlertWithSubmitButton
                    sentryLabel={sentryLabel}
                    buttonText={translate('common.save')}
                    isAlertVisible={false}
                    onSubmit={saveSelection}
                    enabledWhenOffline
                    containerStyles={[styles.flexReset, styles.flexGrow0, styles.flexShrink0, styles.flexBasisAuto]}
                />
            }
        />
    );
}

export default MemberVisibilitySelectionList;
