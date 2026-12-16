/**
 * Lists the reports of a workspace whose export to the accounting integration failed. The admin selects reports to export again or to ignore.
 */
import BlockingView from '@components/BlockingViews/BlockingView';
import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import LinkButton from '@components/Button/composed/LinkButton';
import FixedFooter from '@components/FixedFooter';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import SelectionList from '@components/SelectionList';
import MultiSelectListItem from '@components/SelectionList/ListItem/MultiSelectListItem';
import type {ConfirmButtonOptions, ListItem} from '@components/SelectionList/types';
import Text from '@components/Text';

import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useFailedExportsToRetry from '@hooks/useFailedExportsToRetry';
import {useMemoizedLazyExpensifyIcons, useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {dismissExportFailures} from '@libs/actions/Report';
import {exportToIntegrationOnSearch, markInFlightSearchRequestsStale} from '@libs/actions/Search';
import DateUtils from '@libs/DateUtils';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import {getMoneyRequestSpendBreakdown} from '@libs/ReportUtils';

import type {SettingsNavigatorParamList} from '@navigation/types';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';
import type {WithPolicyConnectionsProps} from '@pages/workspace/withPolicyConnections';
import withPolicyConnections from '@pages/workspace/withPolicyConnections';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type SCREENS from '@src/SCREENS';

import React, {useState} from 'react';
import {View} from 'react-native';

type RetryFailedExportsPageProps = WithPolicyConnectionsProps & PlatformStackScreenProps<SettingsNavigatorParamList, typeof SCREENS.WORKSPACE.ACCOUNTING.RETRY_FAILED_EXPORTS>;

function RetryFailedExportsPage({policy, route}: RetryFailedExportsPageProps) {
    const {policyID} = route.params;
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate, dateFnsLocale, getLocalDateFromDatetime} = useLocalize();
    const {convertToDisplayString} = useCurrencyListActions();
    const {isOffline} = useNetwork();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow']);
    const illustrations = useMemoizedLazyIllustrations(['ThumbsUpStars']);
    const [selectedReportIDs, setSelectedReportIDs] = useState<string[]>([]);

    const {connectionName, integrationName, reports, count, hash, hasMoreResults, isAwaitingFirstResult, hasResolved, hasSearchErrors, refresh, showMore} = useFailedExportsToRetry(policyID);
    const reportIDs = reports.map(({reportID}) => reportID);

    // A report leaves the list when its export starts or when the admin ignores it. Therefore the selection keeps only the listed reports.
    const listedReportIDSet = new Set(reportIDs);
    const selectedListedReportIDs = selectedReportIDs.filter((reportID) => listedReportIDSet.has(reportID));
    const selectedReportIDSet = new Set(selectedListedReportIDs);
    const selectedCount = selectedListedReportIDs.length;
    const currentYear = getLocalDateFromDatetime().getFullYear();

    const listItems: ListItem[] = reports.map(({reportID, exportFailedDate, snapshotReport}) => ({
        keyForList: reportID,
        text: snapshotReport.reportName,
        alternateText: translate('workspace.accounting.failedExportsToRetry.reportDetails', {
            date: DateUtils.formatLocalDateToMonthDayWithOptionalYear(getLocalDateFromDatetime(exportFailedDate), currentYear, dateFnsLocale),
        }),
        rightElement: <Text style={[styles.textLabel, styles.ml3]}>{convertToDisplayString(getMoneyRequestSpendBreakdown(snapshotReport).totalDisplaySpend, snapshotReport.currency)}</Text>,
        isSelected: selectedReportIDSet.has(reportID),
    }));

    const toggleReport = (item: ListItem) => {
        const reportID = item.keyForList;
        if (!reportID) {
            return;
        }
        setSelectedReportIDs(selectedReportIDSet.has(reportID) ? selectedListedReportIDs.filter((id) => id !== reportID) : [...selectedListedReportIDs, reportID]);
    };

    const toggleAllReports = () => {
        setSelectedReportIDs(selectedCount === reportIDs.length ? [] : reportIDs);
    };

    const finishAction = () => {
        setSelectedReportIDs([]);
        if (hasMoreResults) {
            // The action moves the reports of the next pages to other offsets, therefore the list starts again from the first page.
            refresh();
            return;
        }
        if (selectedCount === reports.length) {
            Navigation.goBack();
        }
    };

    const exportSelectedReports = () => {
        if (!connectionName || hash === undefined || selectedCount === 0) {
            return;
        }
        exportToIntegrationOnSearch(hash, selectedListedReportIDs, connectionName, policy);
        finishAction();
    };

    const ignoreSelectedReports = () => {
        if (!integrationName || hash === undefined || selectedCount === 0) {
            return;
        }
        const reportsToDismiss = reports.filter(({reportID}) => selectedReportIDSet.has(reportID));
        // The action removes the reports from the snapshot. A Search response that the server built before the action must not bring them back.
        markInFlightSearchRequestsStale(hash);
        dismissExportFailures(policyID, reportsToDismiss, hash, integrationName, translate('report.actions.type.ignoredFailedExport', integrationName), currentUserAccountID);
        finishAction();
    };

    const confirmButtonOptions: ConfirmButtonOptions<ListItem> = {
        onConfirm: exportSelectedReports,
        isFooterConfirmEnabled: selectedCount > 0,
    };

    const hasNoReports = reports.length === 0 && !hasMoreResults;
    const shouldShowErrorView = hasNoReports && hasSearchErrors;
    const shouldShowEmptyState = hasNoReports && !isAwaitingFirstResult && !shouldShowErrorView;

    let content: React.ReactNode;
    if (shouldShowErrorView) {
        content = (
            <FullPageErrorView
                shouldShow
                title={translate('errorPage.title', {isBreakLine: false})}
                subtitle={translate('errorPage.subtitle')}
                buttonTranslationKey="common.tryAgain"
                onButtonPress={refresh}
            />
        );
    } else if (shouldShowEmptyState) {
        content = (
            <>
                <BlockingView
                    icon={illustrations.ThumbsUpStars}
                    iconWidth={variables.emptyListIconWidth}
                    iconHeight={variables.emptyListIconHeight}
                    title={translate('workspace.accounting.failedExportsToRetry.emptyState')}
                    containerStyle={styles.pb10}
                />
                <FixedFooter
                    style={styles.flexGrow0}
                    addBottomSafeAreaPadding
                >
                    <Button
                        variant={CONST.BUTTON_VARIANT.SUCCESS}
                        size={CONST.BUTTON_SIZE.LARGE}
                        onPress={() => Navigation.goBack()}
                        sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_GOT_IT}
                    >
                        <Button.Text>{translate('common.buttonConfirm')}</Button.Text>
                    </Button>
                </FixedFooter>
            </>
        );
    } else {
        content = (
            <>
                {!!integrationName && (
                    <Text style={[styles.textSupporting, styles.ph5, styles.pb3]}>{translate('workspace.accounting.failedExportsToRetry.description', {count, integrationName})}</Text>
                )}
                <SelectionList
                    data={listItems}
                    ListItem={MultiSelectListItem}
                    canSelectMultiple
                    onSelectRow={toggleReport}
                    onSelectAll={reports.length > 0 ? toggleAllReports : undefined}
                    selectionButtonPosition={CONST.SELECTION_BUTTON_POSITION.RIGHT}
                    shouldHeaderBeInsideList
                    shouldSingleExecuteRowSelect
                    shouldShowLoadingPlaceholder={isAwaitingFirstResult}
                    shouldShowListEmptyContent={false}
                    addBottomSafeAreaPadding
                    alternateNumberOfSupportedLines={2}
                    confirmButtonOptions={confirmButtonOptions}
                    listFooterContent={
                        hasMoreResults && !isOffline ? (
                            <View style={[styles.ph5, styles.pv3, styles.alignItemsStart]}>
                                <LinkButton
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_SHOW_MORE}
                                    onPress={showMore}
                                    innerStyles={styles.ph0}
                                >
                                    <LinkButton.Text style={styles.fontSizeNormal}>{translate('common.showMore')}</LinkButton.Text>
                                    <LinkButton.Icon
                                        src={icons.DownArrow}
                                        fill={theme.link}
                                        hoverFill={theme.linkHover}
                                    />
                                </LinkButton>
                            </View>
                        ) : null
                    }
                    footerContent={
                        selectedCount > 0 ? (
                            <View style={[styles.flexRow, styles.gap3]}>
                                <Button
                                    size={CONST.BUTTON_SIZE.LARGE}
                                    style={styles.flex1}
                                    onPress={ignoreSelectedReports}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_IGNORE}
                                >
                                    <Button.Text>{translate('common.ignore')}</Button.Text>
                                </Button>
                                <Button
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    size={CONST.BUTTON_SIZE.LARGE}
                                    style={styles.flex1}
                                    onPress={exportSelectedReports}
                                    sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.CONNECTIONS.FAILED_EXPORTS_EXPORT}
                                >
                                    <Button.KeyboardShortcut enterKeyEventListenerPriority={1} />
                                    <Button.Text>{translate('workspace.accounting.failedExportsToRetry.exportReports', {count: selectedCount})}</Button.Text>
                                </Button>
                            </View>
                        ) : undefined
                    }
                />
            </>
        );
    }

    return (
        <AccessOrNotFoundWrapper
            policyID={policyID}
            accessVariants={[CONST.POLICY.ACCESS_VARIANTS.ADMIN, CONST.POLICY.ACCESS_VARIANTS.PAID]}
            featureName={CONST.POLICY.MORE_FEATURES.ARE_CONNECTIONS_ENABLED}
            policyFeature={CONST.POLICY.POLICY_FEATURE.ACCOUNTING}
            policyFeatureAccess={CONST.POLICY.POLICY_FEATURE_ACCESS.WRITE}
        >
            <ScreenWrapper
                enableEdgeToEdgeBottomSafeAreaPadding
                shouldEnableMaxHeight
                testID="RetryFailedExportsPage"
            >
                <HeaderWithBackButtonAndTitle
                    title={translate('workspace.accounting.failedExportsToRetry.title')}
                    onBackButtonPress={Navigation.goBack}
                />
                {/* Before a Search request finishes, the page cannot tell whether failed exports exist. Therefore it needs the network. */}
                {hasResolved || !connectionName ? content : <FullPageOfflineBlockingView>{content}</FullPageOfflineBlockingView>}
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default withPolicyConnections(RetryFailedExportsPage);
