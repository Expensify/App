/**
 * Lets a workspace admin choose which members can use a category, on a page of its own. A category's settings page
 * opens the same list in a dropdown, and falls back to this page when the dropdown has no room.
 *
 * Opened from the Categories list's bulk menu, it sets the same members for every selected category instead.
 */
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicyData from '@hooks/usePolicyData';
import usePolicyFeatureWriteAccess from '@hooks/usePolicyFeatureWriteAccess';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCategoryNamesWithEditableVisibility} from '@libs/CategoryUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';

import React from 'react';

import CategoryVisibleToList from './CategoryVisibleToList';

type DynamicCategoryVisibleToPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORY_VISIBLE_TO | typeof SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_BULK_VISIBLE_TO
>;

function DynamicCategoryVisibleToPage({route}: DynamicCategoryVisibleToPageProps) {
    const policyID = route.params.policyID;
    const isBulkEdit = route.name === SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_BULK_VISIBLE_TO;
    const categoryName = 'categoryName' in route.params ? route.params.categoryName : '';
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {policy, categories: policyCategories} = usePolicyData(policyID);
    const {canWrite: canWriteCategories} = usePolicyFeatureWriteAccess(policy, CONST.POLICY.POLICY_FEATURE.CATEGORIES);
    const backPath = useDynamicBackPath(isBulkEdit ? DYNAMIC_ROUTES.WORKSPACE_CATEGORIES_BULK_VISIBLE_TO.path : DYNAMIC_ROUTES.WORKSPACE_CATEGORY_VISIBLE_TO.path);
    const [bulkEditSelection] = useOnyx(ONYXKEYS.RAM_ONLY_WORKSPACE_CATEGORIES_SELECTED_FOR_BULK_EDIT);

    // Categories picked on another workspace's list are left out. The selection only lives in memory, so a bulk edit
    // opened from a link or after a refresh has none and shows not found.
    const bulkEditCategoryNames = bulkEditSelection?.policyID === policyID ? bulkEditSelection.categoryNames : [];
    const categoryNames = isBulkEdit ? bulkEditCategoryNames : [categoryName];
    // A category this page just disabled by unchecking every member still counts, so the page stays as it is while it
    // closes instead of flashing not found.
    const hasEditableCategory = getCategoryNamesWithEditableVisibility(policyCategories, categoryNames).length > 0;

    return (
        <AccessOrNotFoundWrapper
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.CONTROL]}
            policyID={policyID}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CATEGORIES_ENABLED}
            shouldBeBlocked={!canWriteCategories || !hasEditableCategory}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                style={[styles.defaultModalContainer]}
                testID="DynamicCategoryVisibleToPage"
                shouldEnableMaxHeight
            >
                <HeaderWithBackButtonAndTitle
                    title={translate(isBulkEdit ? 'workspace.categories.editVisibility' : 'workspace.categories.visibleTo')}
                    onBackButtonPress={() => Navigation.goBack(backPath)}
                />
                <CategoryVisibleToList
                    policyID={policyID}
                    categoryNames={categoryNames}
                    isBulkEdit={isBulkEdit}
                    onClose={(afterClose) => Navigation.goBack(backPath, afterClose ? {afterTransition: afterClose} : undefined)}
                />
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default DynamicCategoryVisibleToPage;
