import ActivityIndicator from '@components/ActivityIndicator';
import {usePersonalDetails} from '@components/OnyxListItemProvider';
import type {SearchFilterCommonProps} from '@components/Search/types';
import CardListItem from '@components/SelectionList/ListItem/CardListItem';
import SelectionListWithSections from '@components/SelectionList/SelectionListWithSections';
import type {TextInputOptions} from '@components/SelectionList/types';

import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useDebouncedState from '@hooks/useDebouncedState';
import useInitialValue from '@hooks/useInitialValue';
import useLoadSearchCardData from '@hooks/useLoadSearchCardData';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useShouldFooterBeInsideList from '@hooks/useShouldFooterBeInsideList';
import useTheme from '@hooks/useTheme';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {buildCardsData} from '@libs/CardFeedUtils';
import type {CardFilterItem} from '@libs/CardFeedUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React from 'react';
import {View} from 'react-native';

import ListFilterView from './ListFilterViewWrapper';

type CardSelectorProps = SearchFilterCommonProps<string[] | undefined>;

function CardSelector({value = [], selectionListTextInputStyle, selectionListStyle, autoFocus, footer, onChange}: CardSelectorProps) {
    const theme = useTheme();
    const shouldFooterBeInsideList = useShouldFooterBeInsideList();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();

    const {isLoadingInitialCards} = useLoadSearchCardData();
    const [userCardList] = useOnyx(ONYXKEYS.CARD_LIST);
    const [customCardNames] = useOnyx(ONYXKEYS.NVP_EXPENSIFY_COMPANY_CARDS_CUSTOM_NAMES);
    const [workspaceCardFeeds] = useOnyx(ONYXKEYS.COLLECTION.WORKSPACE_CARDS_LIST);
    const [searchTerm, debouncedSearchTerm, setSearchTerm] = useDebouncedState('');
    const personalDetails = usePersonalDetails();
    const initialSelectedValues = useInitialValue(() => new Set(value));

    const individualCardsSectionData = buildCardsData(
        workspaceCardFeeds ?? {},
        userCardList ?? {},
        personalDetails ?? {},
        value,
        illustrations,
        companyCardFeedIcons,
        false,
        customCardNames,
    );
    if (initialSelectedValues.has(CONST.SEARCH.NO_CARD) || value.includes(CONST.SEARCH.NO_CARD)) {
        individualCardsSectionData.unshift({
            keyForList: CONST.SEARCH.NO_CARD,
            cardFeedKey: '',
            text: translate('search.filters.noCard'),
            isSelected: value.includes(CONST.SEARCH.NO_CARD),
        });
    }

    const closedCardsSectionData = buildCardsData(workspaceCardFeeds ?? {}, userCardList ?? {}, personalDetails ?? {}, value, illustrations, companyCardFeedIcons, true, customCardNames);

    const shouldShowSearchInput = individualCardsSectionData.length + closedCardsSectionData.length >= CONST.STANDARD_LIST_ITEM_LIMIT;

    // Snapshot the cards selected when the filter first opened so they stay floated in the top section on first render
    // without repinning rows that are toggled afterwards. Section membership keys on this snapshot while each row's
    // checkbox still reflects the live selection, so selecting/deselecting a card no longer makes it jump between sections.
    // Only float the initial selection when the list is long enough to warrant it (>= STANDARD_LIST_ITEM_LIMIT), mirroring
    // the shared moveInitialSelectionToTop gate; for short lists items stay in their natural order so nothing is pinned.
    const wasInitiallySelected = (item: CardFilterItem) => !!item.keyForList && initialSelectedValues.has(item.keyForList);
    const shouldPinInitialSelection = shouldShowSearchInput;

    const searchFunction = (item: CardFilterItem) =>
        !!item.text?.toLocaleLowerCase().includes(debouncedSearchTerm.toLocaleLowerCase()) ||
        !!item.lastFourPAN?.toLocaleLowerCase().includes(debouncedSearchTerm.toLocaleLowerCase()) ||
        !!item.cardName?.toLocaleLowerCase().includes(debouncedSearchTerm.toLocaleLowerCase()) ||
        (item.isVirtual && translate('workspace.expensifyCard.virtual').toLocaleLowerCase().includes(debouncedSearchTerm.toLocaleLowerCase()));

    const selectedData = shouldPinInitialSelection ? [...individualCardsSectionData, ...closedCardsSectionData].filter((item) => wasInitiallySelected(item) && searchFunction(item)) : [];
    const unselectedIndividualCardsData = individualCardsSectionData.filter((item) => (!shouldPinInitialSelection || !wasInitiallySelected(item)) && searchFunction(item));
    const unselectedClosedCardsData = closedCardsSectionData.filter((item) => (!shouldPinInitialSelection || !wasInitiallySelected(item)) && searchFunction(item));

    const itemCount = selectedData.length + unselectedIndividualCardsData.length + unselectedClosedCardsData.length;
    const sectionHeaderCount = unselectedClosedCardsData.length > 0 ? 1 : 0;

    const sections = [
        {
            title: undefined,
            data: selectedData,
            sectionIndex: 0,
        },
        {
            title: undefined,
            data: unselectedIndividualCardsData,
            sectionIndex: 1,
        },
        {
            title: translate('search.filters.card.closedCards'),
            data: unselectedClosedCardsData,
            sectionIndex: 2,
        },
    ];

    const updateNewCards = (item: CardFilterItem) => {
        if (!item.keyForList) {
            return;
        }

        if (item.isSelected) {
            const newCardsObject = value.filter((card) => card !== item.keyForList);
            onChange(newCardsObject);
        } else {
            const newCardsObject = [...value, item.keyForList];
            onChange(newCardsObject);
        }
    };

    const textInputOptions: TextInputOptions = {
        value: searchTerm,
        label: translate('common.search'),
        onChangeText: setSearchTerm,
        headerMessage: debouncedSearchTerm.trim() && sections.every((section) => !section.data.length) ? translate('common.noResultsFound') : '',
        style: {
            containerStyle: selectionListTextInputStyle,
        },
        disableAutoFocus: !autoFocus,
    };

    return (
        <ListFilterView
            itemCount={itemCount}
            itemHeight={variables.optionRowHeight}
            isSearchable={shouldShowSearchInput}
            extraHeight={28 * sectionHeaderCount}
        >
            {isLoadingInitialCards ? (
                <View style={[styles.flex1, styles.flexColumn, styles.justifyContentCenter, styles.alignItemsCenter]}>
                    <ActivityIndicator
                        color={theme.spinner}
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={[styles.pl3]}
                    />
                </View>
            ) : (
                <SelectionListWithSections<CardFilterItem>
                    sections={sections}
                    ListItem={CardListItem}
                    titleNumberOfLines={2}
                    onSelectRow={updateNewCards}
                    shouldPreventDefaultFocusOnSelectRow={false}
                    shouldShowTextInput={shouldShowSearchInput}
                    textInputOptions={textInputOptions}
                    shouldStopPropagation
                    canSelectMultiple
                    shouldClearInputOnSelect={false}
                    shouldUpdateFocusedIndex
                    shouldPreventAutoScrollOnSelect
                    style={selectionListStyle}
                    footerContent={footer}
                    shouldFooterBeInsideList={shouldFooterBeInsideList}
                />
            )}
        </ListFilterView>
    );
}

export default CardSelector;
