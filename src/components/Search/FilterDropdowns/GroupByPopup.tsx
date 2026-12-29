import ListFilterWrapper from '@components/Search/FilterComponents/ListFilterViewWrapper';
import useFilterPopupSubmission, {completeFilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {FilterUpdate} from '@components/Search/hooks/useFilterPopupSubmission';
import type {SearchGroupBy} from '@components/Search/types';
import SingleSelectListItem from '@components/SelectionList/ListItem/SingleSelectListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {ListItem} from '@components/SelectionList/types';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import type {GroupBySection} from '@libs/SearchUIUtils';

import CONST from '@src/CONST';

import React, {useState} from 'react';
import {View} from 'react-native';

import BasePopup from './BasePopup';

type GroupByPopupItem = {
    text: string;
    value: SearchGroupBy;
};

type GroupByPopupProps = {
    sections: GroupBySection[];
    value: GroupByPopupItem | null;
    defaultValue?: SearchGroupBy;
    onBackButtonPress: () => void;
    closeOverlay: () => void;
    onChange: FilterUpdate<SearchGroupBy | undefined>;
    isActive?: boolean;
    shouldShowResetButton: boolean;
};

function GroupByPopup({value, defaultValue, sections, shouldShowResetButton, onBackButtonPress, closeOverlay, onChange, isActive = true}: GroupByPopupProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const [selectedItem, setSelectedItem] = useState(value);
    const {submit, markDraftChanged} = useFilterPopupSubmission(onChange, 'group-by', isActive);

    const allSelectableItems = sections.flatMap((section) => section.options);

    const listSections = sections.map((section) => ({
        sectionIndex: section.sectionIndex,
        ...(section.sectionIndex > 0 ? {customHeader: <View style={styles.dividerLine} />} : {}),
        data: section.options.map<ListItem<SearchGroupBy>>((item) => ({
            text: item.text,
            keyForList: item.value,
            isSelected: item.value === selectedItem?.value,
        })),
    }));

    let sectionItemCount = 0;
    for (const section of listSections) {
        sectionItemCount += section.data.length + (section.data.length > 0 && !!section.customHeader ? 1 : 0);
    }
    const itemCount = Math.max(1, sectionItemCount);

    const updateSelectedItem = (item: ListItem) => {
        markDraftChanged();
        if (item.keyForList === selectedItem?.value) {
            setSelectedItem(null);
            return;
        }
        const newItem = allSelectableItems.find((option) => option.value === item.keyForList) ?? null;
        setSelectedItem(newItem);
    };

    const applyChanges = () => {
        completeFilterUpdate(submit(selectedItem?.value), closeOverlay);
    };

    const resetChanges = () => {
        completeFilterUpdate(submit(defaultValue), closeOverlay);
    };

    return (
        <BasePopup
            onReset={shouldShowResetButton ? resetChanges : undefined}
            onApply={applyChanges}
            onBackButtonPress={() => {
                markDraftChanged();
                onBackButtonPress();
            }}
            label={translate('search.display.groupBy')}
            resetSentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_RESET.GROUP_BY}
            applySentryLabel={CONST.SENTRY_LABEL.SEARCH.DISPLAY_POPUP_APPLY.GROUP_BY}
        >
            <ListFilterWrapper
                itemCount={itemCount}
                hasHeader
            >
                <SelectionListWithSections
                    sections={listSections}
                    shouldSingleExecuteRowSelect
                    ListItem={SingleSelectListItem}
                    onSelectRow={updateSelectedItem}
                />
            </ListFilterWrapper>
        </BasePopup>
    );
}

export default GroupByPopup;
