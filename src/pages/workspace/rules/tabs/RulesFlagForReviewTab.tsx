import ActivityIndicator from '@components/ActivityIndicator';
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import DotIndicatorMessage from '@components/DotIndicatorMessage';
import CategoryFlagLimitsLoadError from '@components/Rule/CategoryFlagLimitsLoadError';
import type {TableEmptyStateProps} from '@components/Table/TableEmptyStates/TableEmptyState';
import WorkspaceFlagForReviewTable from '@components/Tables/WorkspaceFlagForReviewTable';
import TextLink from '@components/TextLink';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useExpenseDefaultConditionNames from '@hooks/useExpenseDefaultConditionNames';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLoadPolicyCategories from '@hooks/useLoadPolicyCategories';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useRulesPrefetch from '@hooks/useRulesPrefetch';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import {getFlagForReviewTableData} from '@libs/FlagForReviewRulesUtils';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type DeepValueOf from '@src/types/utils/DeepValueOf';

import {createFlagForReviewRulesSelector} from '@selectors/Rule';
import React from 'react';
import {View} from 'react-native';

type RulesFlagForReviewTabProps = {
    policyID: string;
    canWriteRules: boolean;
    selectedKeys: string[];
    onSelectionChange: (selectedRowKeys: string[]) => void;
    showReadOnlyModal: () => void;
    headerComponent?: React.ReactElement;

    /** The actions the selected rules support, offered in the floating bar the wide layout shows while rows are selected. */
    bulkActionOptions?: Array<DropdownOption<DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>>>;
};

function RulesFlagForReviewTab({policyID, canWriteRules, selectedKeys, onSelectionChange, showReadOnlyModal, headerComponent, bulkActionOptions}: RulesFlagForReviewTabProps) {
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const styles = useThemeStyles();
    // Its own illustration, so Flag for review doesn't repeat the sorting machine that Field requirements uses.
    const icons = useMemoizedLazyExpensifyIcons(['EmptyStateSpyPigeon']);
    const StyleUtils = useStyleUtils();
    const {convertToDisplayString} = useCurrencyListActions();
    const [policyCategories] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_CATEGORIES}${policyID}`);
    const [hasCachedEmptyFlagSnapshot] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY_HAS_EMPTY_CATEGORY_FLAG_SNAPSHOT}${policyID}`);
    const policy = usePolicy(policyID);
    const {areRulesLoading, haveRulesLoaded, hasRulesFetchFailed, retryRulesFetch} = useRulesPrefetch(policyID);
    const [flagRules] = useOnyx(ONYXKEYS.COLLECTION.RULE, {selector: createFlagForReviewRulesSelector(policyID)});
    const hasCardConditions = Object.values(flagRules ?? {}).some(({matchingConditions}) => matchingConditions.some(({left}) => left === CONST.SEARCH.SYNTAX_FILTER_KEYS.CARD_ID));
    const conditionNames = useExpenseDefaultConditionNames(policy, hasCardConditions);

    const flagForReviewTableData = getFlagForReviewTableData({
        policyID,
        policy,
        policyCategories,
        flagRules,
        translate,
        convertToDisplayString,
        conditionNames,
        isOffline,
        onNavigate: Navigation.navigate,
    });

    // A lazy-loaded workspace can have only the categories already used on an expense.
    const needsCategories = !!policy?.areCategoriesEnabled && Object.values(flagRules ?? {}).some(({categoryName}) => !!categoryName && !Object.hasOwn(policyCategories ?? {}, categoryName));
    const {isLoadingCompletePolicyCategories, hasFailedToLoadPolicyCategories, retryLoadPolicyCategories} = useLoadPolicyCategories(needsCategories ? policyID : undefined);
    const isLoading = areRulesLoading || (!isOffline && isLoadingCompletePolicyCategories);
    // A reload clears the fetch status, but an offline list can still use the saved snapshot.
    const canShowEmptyState = isOffline ? !needsCategories && (haveRulesLoaded || hasCachedEmptyFlagSnapshot) : haveRulesLoaded;
    if (!flagForReviewTableData.length && (isLoading || !canShowEmptyState || hasFailedToLoadPolicyCategories)) {
        return (
            <>
                {headerComponent}
                {isLoading ? (
                    <View style={[styles.flex1, styles.justifyContentCenter, styles.alignItemsCenter]}>
                        <ActivityIndicator size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE} />
                    </View>
                ) : (
                    <CategoryFlagLimitsLoadError
                        policyID={policyID}
                        shouldLoadCategories={hasFailedToLoadPolicyCategories}
                    />
                )}
            </>
        );
    }

    const handleNewFlagForReviewRule = () => {
        if (!canWriteRules) {
            showReadOnlyModal();
            return;
        }
        Navigation.navigate(ROUTES.RULES_FLAG_FOR_REVIEW_RULE_NEW.getRoute(policyID));
    };

    const flagForReviewEmptyState: TableEmptyStateProps = {
        minModalHeight: 0,
        cardContentStyles: styles.ph0,
        headerMedia: icons.EmptyStateSpyPigeon,
        headerContentStyles: styles.spyPigeonRulesEmptyStateIllustration,
        title: translate('workspace.rules.flagForReviewEmptyState.title'),
        subtitle: translate('workspace.rules.flagForReviewEmptyState.subtitle'),
        subtitleStyles: [styles.textSupporting],
        containerStyles: [styles.alignItemsCenter, styles.w100, styles.alignSelfCenter, StyleUtils.getMaximumWidth(variables.cardRulesEmptyStateMaxWidth)],
        buttons: [
            {
                buttonVariant: CONST.BUTTON_VARIANT.SUCCESS,
                isDisabled: !canWriteRules,
                buttonText: translate('workspace.rules.flagForReviewEmptyState.cta'),
                buttonAction: handleNewFlagForReviewRule,
                sentryLabel: CONST.SENTRY_LABEL.WORKSPACE.RULES.FLAG_FOR_REVIEW_EMPTY_STATE_ADD_RULE,
            },
        ],
    };

    return (
        <WorkspaceFlagForReviewTable
            rulesData={flagForReviewTableData}
            selectionEnabled={canWriteRules}
            selectedKeys={selectedKeys}
            onRowSelectionChange={onSelectionChange}
            headerComponent={
                hasFailedToLoadPolicyCategories || hasRulesFetchFailed ? (
                    <>
                        {headerComponent}
                        <View style={styles.mh5}>
                            <DotIndicatorMessage
                                type="error"
                                messages={{rules: translate('workspace.rules.categoryRules.loadError')}}
                            />
                            <TextLink
                                sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.RULES.FLAG_FOR_REVIEW_RETRY_CATEGORIES}
                                onPress={() => {
                                    retryRulesFetch();
                                    retryLoadPolicyCategories();
                                }}
                            >
                                {translate('common.tryAgain')}
                            </TextLink>
                        </View>
                    </>
                ) : (
                    headerComponent
                )
            }
            bulkActionOptions={bulkActionOptions}
            emptyState={flagForReviewEmptyState}
        />
    );
}

export default RulesFlagForReviewTab;
