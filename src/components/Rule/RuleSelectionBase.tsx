import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScreenWrapper from '@components/ScreenWrapper';
import SearchSingleSelectionPicker from '@components/Search/SearchSingleSelectionPicker';

import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import type {TranslationPaths} from '@src/languages/types';
import type {Route} from '@src/ROUTES';

import React from 'react';
import {View} from 'react-native';

import RuleNotFoundPageWrapper from './RuleNotFoundPageWrapper';

type SelectionItem = {
    name: string;
    value: string;
};

type RuleSelectionBackToRoute = Route | ((selectedValue?: string) => Route);

type RuleSelectionBaseProps = {
    /** The translation key for the page title */
    titleKey: TranslationPaths;

    /** The translated page title */
    title?: string;

    testID: string;

    /** Callback to go back */
    onBack: () => void;

    /** Optional hash for rule not found validation */
    hash?: string;

    /** Page content */
    children: React.ReactNode;
};

type RuleSelectionPickerProps = {
    selectedItem?: SelectionItem;
    items: SelectionItem[];

    /** Callback when a value is selected */
    onSave: (value?: string) => void;

    /** The route to navigate back to */
    backToRoute: RuleSelectionBackToRoute;

    /** When true, shows a "None" option in the picker */
    allowNoneOption?: boolean;

    /** What the "None" option saves. Defaults to empty, which means the rule doesn't set the field. */
    noneOptionValue?: string;

    /** Set at parents whose Save is `pressOnEnter` so an auto-save selection can't leave the row re-focused and hijack the next Enter. */
    shouldSkipFocusRestoreOnSave?: boolean;
};

function resolveBackToRoute(backToRoute: RuleSelectionBackToRoute, selectedValue?: string): Route {
    return typeof backToRoute === 'function' ? backToRoute(selectedValue) : backToRoute;
}

function RuleSelectionBaseComponent({titleKey, title, testID, onBack, hash, children}: RuleSelectionBaseProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();

    return (
        <RuleNotFoundPageWrapper hash={hash}>
            <ScreenWrapper
                testID={testID}
                offlineIndicatorStyle={styles.mtAuto}
                shouldEnableMaxHeight
            >
                <HeaderWithBackButton
                    title={title ?? translate(titleKey)}
                    onBackButtonPress={onBack}
                />
                <View style={[styles.flex1]}>{children}</View>
            </ScreenWrapper>
        </RuleNotFoundPageWrapper>
    );
}

function RuleSelectionPicker({selectedItem, items, onSave, backToRoute, allowNoneOption = true, noneOptionValue, shouldSkipFocusRestoreOnSave}: RuleSelectionPickerProps) {
    const handleSaveSelection = (value?: string) => {
        onSave(value);
        Navigation.goBack(resolveBackToRoute(backToRoute, value), {shouldSkipFocusRestore: shouldSkipFocusRestoreOnSave});
    };

    return (
        <SearchSingleSelectionPicker
            initiallySelectedItem={selectedItem}
            items={items}
            onSaveSelection={handleSaveSelection}
            shouldAutoSave
            shouldNavigateOnSave={false}
            allowNoneOption={allowNoneOption}
            noneOptionValue={noneOptionValue}
            shouldSkipFocusRestoreOnSave={shouldSkipFocusRestoreOnSave}
        />
    );
}

const RuleSelectionBase = Object.assign(RuleSelectionBaseComponent, {
    Picker: RuleSelectionPicker,
});

export default RuleSelectionBase;
