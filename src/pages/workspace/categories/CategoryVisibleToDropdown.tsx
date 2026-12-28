/**
 * The dropdown of the Visible to field on a category's settings: the member list anchored to the field, which the admin
 * checks and saves without leaving the settings.
 */
import AnchoredSelectionListPopover from '@components/AnchoredSelectionListPopover';
import type {DropdownFieldRenderProps} from '@components/DropdownField';

import useLocalize from '@hooks/useLocalize';
import useMountedWhileOpen from '@hooks/useMountedWhileOpen';
import usePolicy from '@hooks/usePolicy';

import CONST from '@src/CONST';

import React from 'react';

import CategoryVisibleToList from './CategoryVisibleToList';

type CategoryVisibleToDropdownProps = DropdownFieldRenderProps & {
    policyID: string;

    /** The category whose members are picked */
    categoryName: string;
};

/** The Select all row the list shows above its members, which the container makes room for */
const SELECT_ALL_ROW_COUNT = 1;

function CategoryVisibleToDropdown({policyID, categoryName, isVisible, onClose, ...popoverProps}: CategoryVisibleToDropdownProps) {
    const {translate} = useLocalize();
    const policy = usePolicy(policyID);
    // The list keeps the picks the admin has not saved, which a closed dropdown has to forget.
    const {isMounted, unmountIfClosed} = useMountedWhileOpen(isVisible);

    if (!isMounted) {
        return null;
    }

    return (
        <AnchoredSelectionListPopover
            {...popoverProps}
            isVisible={isVisible}
            onClose={onClose}
            onModalHide={unmountIfClosed}
            optionCount={Object.keys(policy?.employeeList ?? {}).length + SELECT_ALL_ROW_COUNT}
            isSearchable
            title={translate('workspace.categories.visibleTo')}
            backButtonSentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CATEGORIES.SETTINGS_VISIBLE_TO_BACK}
            shouldFitContentHeight
            shouldShowHeader
        >
            <CategoryVisibleToList
                policyID={policyID}
                categoryNames={[categoryName]}
                shouldShowDescription={false}
                onClose={() => onClose()}
            />
        </AnchoredSelectionListPopover>
    );
}

export default CategoryVisibleToDropdown;
