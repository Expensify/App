/**
 * A page that lists mutually exclusive options and applies the chosen one with a Save button,
 * which stays disabled until the selection differs from the current value.
 */
import useDraftSelection from '@hooks/useDraftSelection';
import useLocalize from '@hooks/useLocalize';

import type {ReactNode} from 'react';

import React from 'react';

import FullPageNotFoundView from './BlockingViews/FullPageNotFoundView';
import HeaderWithBackButtonAndTitle from './Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from './ScreenWrapper';
import SelectionList from './SelectionList';
import SingleSelectListItem from './SelectionList/ListItem/SingleSelectListItem';

type SingleChoiceOption<T extends string> = {
    value: T;
    text: string;
    alternateText?: string;
};

type SingleChoiceSavePageProps<T extends string> = {
    testID: string;
    title: string;
    options: Array<SingleChoiceOption<T>>;

    /** The persisted value, undefined while it is not known yet. Save is disabled while the selection equals it. */
    current: T | undefined;

    onSave: (value: T) => void;

    /** Leaves the page: runs for the header back button and right after onSave, so both exits go to the same place */
    goBack: () => void;

    /** Shown between the header and the list */
    description?: ReactNode;

    /** Replaces the page with the not found view, which keeps the screen wrapper around it */
    shouldShowNotFound?: boolean;
};

function SingleChoiceSavePage<T extends string>({testID, title, options, current, onSave, goBack, description, shouldShowNotFound = false}: SingleChoiceSavePageProps<T>) {
    const {translate} = useLocalize();
    const {selected, setDraft, hasChanges} = useDraftSelection(current);

    const data = options.map((option) => ({...option, keyForList: option.value, isSelected: option.value === selected}));

    const saveAndGoBack = () => {
        if (selected === undefined) {
            return;
        }
        onSave(selected);
        goBack();
    };

    return (
        <ScreenWrapper
            enableEdgeToEdgeBottomSafeAreaPadding
            shouldEnableMaxHeight
            testID={testID}
        >
            <FullPageNotFoundView shouldShow={shouldShowNotFound}>
                <HeaderWithBackButtonAndTitle
                    title={title}
                    onBackButtonPress={goBack}
                />
                {description}
                <SelectionList
                    data={data}
                    ListItem={SingleSelectListItem}
                    onSelectRow={(option) => setDraft(option.value)}
                    confirmButtonOptions={{
                        showButton: true,
                        text: translate('common.save'),
                        onConfirm: saveAndGoBack,
                        isDisabled: !hasChanges,
                    }}
                    shouldSingleExecuteRowSelect
                    initiallyFocusedItemKey={current}
                    addBottomSafeAreaPadding
                />
            </FullPageNotFoundView>
        </ScreenWrapper>
    );
}

export type {SingleChoiceOption};
export default SingleChoiceSavePage;
