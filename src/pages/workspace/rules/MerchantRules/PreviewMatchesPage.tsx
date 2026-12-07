import ActivityIndicator from '@components/ActivityIndicator';
import BlockingView from '@components/BlockingViews/BlockingView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {getTransactionsMatchingRule} from '@libs/actions/Policy/Rules';
import {buildExpenseDefaultFilters} from '@libs/ExpenseDefaultRuleUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {SettingsNavigatorParamList} from '@libs/Navigation/types';

import UnreportedExpenseListItem from '@pages/UnreportedExpenseListItem';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {Transaction} from '@src/types/onyx';

import type {ListRenderItem} from '@shopify/flash-list';

import {FlashList} from '@shopify/flash-list';
import React, {useEffect} from 'react';
import {View} from 'react-native';

import useMerchantRuleRoute from './useMerchantRuleRoute';

type PreviewMatchesPageProps = PlatformStackScreenProps<
    SettingsNavigatorParamList,
    typeof SCREENS.WORKSPACE.RULES_MERCHANT_PREVIEW_MATCHES | typeof SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_PREVIEW_MATCHES
>;

function PreviewMatchesPage({route}: PreviewMatchesPageProps) {
    const ruleID = route.params.ruleID;
    const policyID = route.params.policyID;
    const {backToRoute} = useMerchantRuleRoute(DYNAMIC_ROUTES.RULES_MERCHANT_PREVIEW_MATCHES_FROM_EXPENSE.path, policyID, ruleID);

    const policy = usePolicy(policyID);
    const theme = useTheme();
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const illustrations = useMemoizedLazyIllustrations(['Telescope']);

    const [form] = useOnyx(ONYXKEYS.FORMS.MERCHANT_RULE_FORM);
    const [isLoading] = useOnyx(ONYXKEYS.IS_LOADING_POLICY_CODING_RULES_PREVIEW);
    const [matchingTransactions] = useOnyx(ONYXKEYS.COLLECTION.RULE_MATCHING_TRANSACTION);

    // The preview matches on everything the rule does, so it asks with the tree the rule would be saved with.
    const filters = buildExpenseDefaultFilters(form ?? {}, policy);

    // A fresh tree is built on every render, so the request is keyed on what the tree holds rather than on its
    // identity. Keying on the tree itself asks again on every render, and each answer renders again.
    const serializedFilters = filters ? JSON.stringify(filters) : '';

    useEffect(() => {
        if (isOffline || !serializedFilters) {
            return;
        }

        getTransactionsMatchingRule(policyID, serializedFilters);
    }, [serializedFilters, policyID, isOffline]);

    const matchingTransactionsArray = Object.values(matchingTransactions ?? {}).filter((transaction): transaction is Transaction => !!transaction);
    const hasMatchingTransactions = !!filters && matchingTransactionsArray.length > 0;

    const isLoadedAndEmpty = !isLoading && !hasMatchingTransactions;
    const isLoadedWithTransactions = !isLoading && hasMatchingTransactions;

    const keyExtractor = (item: Transaction) => item.transactionID;
    const renderItem: ListRenderItem<Transaction> = ({item}) => (
        <UnreportedExpenseListItem
            readOnly
            showTooltip
            policyID={policyID}
            item={{...item, keyForList: item.transactionID, errors: undefined}}
            onSelectRow={() => {}}
        />
    );

    const goBack = () => {
        Navigation.goBack(backToRoute);
    };

    return (
        <ScreenWrapper
            testID="PreviewMatchesPage"
            includeSafeAreaPaddingBottom
            shouldEnableMaxHeight
        >
            <HeaderWithBackButtonAndTitle
                title={translate('workspace.rules.merchantRules.previewMatches')}
                onBackButtonPress={goBack}
            />

            <FullPageOfflineBlockingView>
                <View style={[styles.flex1]}>
                    {!!isLoading && (
                        <View style={[styles.flex1, styles.flexColumn, styles.justifyContentCenter, styles.alignItemsCenter]}>
                            <ActivityIndicator
                                color={theme.spinner}
                                size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                                style={[styles.pl3]}
                            />
                        </View>
                    )}

                    {isLoadedAndEmpty && (
                        <BlockingView
                            icon={illustrations.Telescope}
                            iconWidth={variables.emptyListIconWidth}
                            iconHeight={variables.emptyListIconHeight}
                            title={translate('workspace.rules.merchantRules.previewMatchesEmptyStateTitle')}
                            subtitle={translate('workspace.rules.merchantRules.previewMatchesEmptyStateSubtitle')}
                            containerStyle={styles.pb10}
                        />
                    )}

                    {isLoadedWithTransactions && (
                        <FlashList
                            data={matchingTransactionsArray}
                            renderItem={renderItem}
                            keyExtractor={keyExtractor}
                        />
                    )}
                </View>
            </FullPageOfflineBlockingView>
        </ScreenWrapper>
    );
}

export default PreviewMatchesPage;
