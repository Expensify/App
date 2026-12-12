import Checkbox from '@components/Checkbox';
import {useSession} from '@components/OnyxListItemProvider';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import SearchRowSkeleton from '@components/Skeletons/SearchRowSkeleton';
import StatusBadge from '@components/StatusBadge';
import TransactionItemRow from '@components/TransactionItemRow';

import {useMentionedAccountIDToNameMap} from '@hooks/useAccountIDToNameMap';
import {useCurrencyListActions} from '@hooks/useCurrencyList';
import useDelegateAccountID from '@hooks/useDelegateAccountID';
import useLayoutSpacing from '@hooks/useLayoutSpacing';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {hasPendingSearchWrite} from '@libs/pendingSearchWrite';
import {getReportStatusColorStyle, getReportStatusTooltipTranslation, getReportStatusTranslation, isOneTransactionReport} from '@libs/ReportUtils';
import {getEffectiveSortBy, getValidGroupBy} from '@libs/SearchQueryUtils';
import {createAndOpenSearchTransactionThread, getSections, getSortedSections, isCreatedDateType, isTransactionEntry} from '@libs/SearchUIUtils';
import {isDeletedTransaction} from '@libs/TransactionUtils';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import {hasCompletedGuidedSetupFlowSelector, hasSeenTourSelector} from '@src/selectors/Onboarding';
import {fullPolicySnapshotLastModifiedByPolicyIDSelector, reportFieldColumnNamesSelector} from '@src/selectors/Policy';
import type {SearchResults} from '@src/types/onyx';

import type {ListRenderItemInfo, StyleProp, ViewStyle} from 'react-native';

/**
 * Lightweight, hook-minimal static version of the search results list used
 * during the submit-and-navigate flow for fast perceived performance.
 *
 * IMPORTANT - keeping visual parity:
 *  • The narrow-layout rendering here mirrors TransactionListItem /
 *    UserInfoAndActionButtonRow. If you change the list item UI in those
 *    components, verify this static version still looks visually identical.
 *  • The wide-layout rendering mirrors the real Search table (SearchTableHeader +
 *    TransactionItemRow with columns). If you change the wide list UI, verify
 *    this static version still looks visually identical.
 *  • This component intentionally avoids expensive hooks and Onyx reads.
 *    Do NOT add new subscriptions unless absolutely necessary for correctness.
 */
import {useFocusEffect} from '@react-navigation/native';
import React, {useCallback, useRef, useState} from 'react';
import {FlatList, View} from 'react-native';

import type {TransactionListItemType} from './SearchList/ListItem/types';
import type {SearchColumnType, SearchQueryJSON} from './types';

import UserInfoCellsWithArrow from './SearchList/ListItem/UserInfoCellsWithArrow';
import SearchTableHeader from './SearchTableHeader';

const STATIC_LIST_MAX_ITEMS = 10;
const DEFAULT_COLUMNS: SearchColumnType[] = [];

type SearchStaticListProps = {
    searchResults: SearchResults | undefined;
    queryJSON: SearchQueryJSON;
    contentContainerStyle?: StyleProp<ViewStyle>;
    onLayout?: () => void;
    onDestinationVisible?: (wasListEmpty: boolean, source: 'focus' | 'layout') => void;
    shouldUseNarrowLayout?: boolean;
    canSelectMultiple?: boolean;
    columns?: SearchColumnType[];
};

function SearchStaticList({
    searchResults,
    queryJSON,
    contentContainerStyle,
    onLayout: onLayoutProp,
    onDestinationVisible,
    shouldUseNarrowLayout = true,
    canSelectMultiple = false,
    columns = DEFAULT_COLUMNS,
}: SearchStaticListProps) {
    const styles = useThemeStyles();
    const {pageGutterMargin} = useLayoutSpacing();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate, localeCompare, formatPhoneNumber, dateFnsLocale} = useLocalize();
    const {getCurrencyDecimals, convertToDisplayString} = useCurrencyListActions();
    const session = useSession();
    const accountID = session?.accountID ?? CONST.DEFAULT_NUMBER_ID;
    const email = session?.email;
    const [isSelfTourViewed] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasSeenTourSelector});
    const [hasCompletedGuidedSetupFlow] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {selector: hasCompletedGuidedSetupFlowSelector});
    const delegateAccountID = useDelegateAccountID();
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [approvalRulesByPolicyID] = useOnyx(ONYXKEYS.DERIVED.RAM_ONLY_APPROVAL_RULES_BY_POLICY_ID);
    const [fullPolicySnapshotLastModifiedByPolicyID] = useOnyx(ONYXKEYS.COLLECTION.RAM_ONLY_FULL_POLICY_SNAPSHOT, {selector: fullPolicySnapshotLastModifiedByPolicyIDSelector});
    const [reportFieldColumnNames] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: reportFieldColumnNamesSelector});

    const [showPendingExpensePlaceholder, setShowPendingExpensePlaceholder] = useState(() => hasPendingSearchWrite() || Navigation.getIsFullscreenPreInsertedUnderRHP());

    const searchData = searchResults?.data;
    const mentionHtml = searchData
        ? Object.keys(searchData)
              .filter(isTransactionEntry)
              .map((key) => searchData[key]?.comment?.comment)
              .filter(Boolean)
              .join(' ')
        : undefined;
    const accountIDToName = useMentionedAccountIDToNameMap(mentionHtml);

    const {type, sortBy, sortOrder, groupBy} = queryJSON;
    const validGroupBy = getValidGroupBy(groupBy);

    const sortedData = (() => {
        if (!searchData) {
            return [] as TransactionListItemType[];
        }

        const [filteredData] = getSections({
            dateFnsLocale,
            type,
            data: searchData,
            currentAccountID: accountID,
            currentUserEmail: email ?? '',
            translate,
            formatPhoneNumber,
            bankAccountList: undefined,
            approvalRulesByPolicyID,
            conciergeReportID,
            convertToDisplayString,
            reportAttributesDerivedValue: undefined,
            accountIDToName,
        });

        return getSortedSections(type, filteredData, localeCompare, translate, getEffectiveSortBy(queryJSON), sortOrder, validGroupBy)
            .filter((item): item is TransactionListItemType => 'transactionID' in item && item.pendingAction !== CONST.RED_BRICK_ROAD_PENDING_ACTION.DELETE)
            .slice(0, STATIC_LIST_MAX_ITEMS);
    })();
    const [personalDetails] = usePersonalDetailsByIDs([accountID, ...sortedData.flatMap((item) => [item.reportAction?.actorAccountID, item.report?.ownerAccountID])]);

    // Sync the pending-expense placeholder on focus and notify the parent that
    // the destination is visible (focus signal for the dual-gate span ending).
    useFocusEffect(
        useCallback(() => {
            const hasPendingWrite = hasPendingSearchWrite();
            if (!showPendingExpensePlaceholder && hasPendingWrite) {
                setShowPendingExpensePlaceholder(true);
            } else if (showPendingExpensePlaceholder && !hasPendingWrite && sortedData.length > 0) {
                setShowPendingExpensePlaceholder(false);
            }

            onDestinationVisible?.(sortedData.length === 0, 'focus');
        }, [showPendingExpensePlaceholder, sortedData.length, onDestinationVisible]),
    );

    const onPressItem = (item: TransactionListItemType) => {
        const backTo = Navigation.getActiveRoute();

        if (!item.reportAction?.childReportID) {
            const shouldOpenTransactionThread = !isOneTransactionReport(item.report) || item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
            // introSelected and conciergeChat are passed as undefined to avoid extra Onyx subscriptions in this lightweight placeholder.
            // They're only used for guided-setup onboarding data, which is gated behind introSelected/onboarding checks
            // that won't apply here - the user has already completed onboarding if they're submitting expenses.
            createAndOpenSearchTransactionThread({
                getCurrencyDecimals,
                item,
                introSelected: undefined,
                conciergeChat: undefined,
                backTo,
                currentUserLogin: email ?? '',
                currentUserAccountID: accountID,
                personalDetails,
                isSelfTourViewed,
                hasCompletedGuidedSetupFlow,
                delegateAccountID,
                IOUTransactionID: item.reportAction?.childReportID,
                shouldNavigate: shouldOpenTransactionThread,
                fullPolicySnapshotLastModifiedByPolicyID,
                snapshotHash: queryJSON.hash,
            });
            if (shouldOpenTransactionThread) {
                return;
            }
        }

        const isFromSelfDM = item.reportID === CONST.REPORT.UNREPORTED_REPORT_ID;
        const isFromOneTransactionReport = isOneTransactionReport(item.report);

        let reportID = item.reportID;
        if (item.reportAction?.childReportID && (isFromSelfDM || !isFromOneTransactionReport)) {
            reportID = item.reportAction.childReportID;
        }

        if (!reportID) {
            return;
        }

        requestAnimationFrame(() => Navigation.navigate(ROUTES.SEARCH_REPORT.getRoute({reportID, backTo})));
    };

    const renderItem = ({item, index}: ListRenderItemInfo<TransactionListItemType>) => {
        if (!('transactionID' in item)) {
            return null;
        }

        const participantFromDisplayName = item.formattedFrom ?? item.from?.displayName ?? '';
        const shouldShowUserInfo = !!item.from;
        const isFirstItem = index === 0;
        const isLastItem = index === sortedData.length - 1;

        const stateNum = item.report?.stateNum;
        const statusNum = item.report?.statusNum;
        const isDeleted = isDeletedTransaction(item);
        const statusText = getReportStatusTranslation({stateNum, statusNum, translate, isDeleted});
        const reportStatusColorStyle = getReportStatusColorStyle(theme, stateNum, statusNum, isDeleted);
        const statusTooltipText = getReportStatusTooltipTranslation({stateNum, statusNum, translate, isDeleted});

        return (
            <PressableWithoutFeedback
                sentryLabel={CONST.SENTRY_LABEL.SEARCH.STATIC_LIST_ITEM}
                accessibilityRole="button"
                accessibilityLabel=""
                onPress={() => onPressItem(item)}
            >
                <View
                    style={[
                        pageGutterMargin,
                        styles.flex1,
                        styles.userSelectNone,
                        {backgroundColor: theme.highlightBG},
                        isFirstItem && styles.tableTopRadius,
                        isLastItem && [styles.tableBottomRadius, styles.overflowHidden],
                        !isLastItem && styles.borderBottom,
                    ]}
                >
                    <View style={[styles.p4, styles.flexColumn, styles.alignItemsStretch]}>
                        <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween, styles.gap2]}>
                            {shouldShowUserInfo && (
                                <UserInfoCellsWithArrow
                                    shouldShowToRecipient={false}
                                    participantFrom={item.from}
                                    participantFromDisplayName={participantFromDisplayName}
                                    participantToDisplayName=""
                                    participantTo={item.to}
                                    avatarSize={CONST.AVATAR_SIZE.XXX_SMALL}
                                    style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}
                                    infoCellsTextStyle={styles.mutedNormalTextLabel}
                                    infoCellsAvatarStyle={styles.pr1half}
                                    fromRecipientStyle={styles.mw100}
                                    shouldUseArrowIcon={false}
                                />
                            )}
                            {!!statusText && !!reportStatusColorStyle && (
                                <StatusBadge
                                    text={statusText}
                                    backgroundColor={reportStatusColorStyle.backgroundColor}
                                    textColor={reportStatusColorStyle.textColor}
                                    tooltipText={statusTooltipText}
                                />
                            )}
                        </View>
                        <TransactionItemRow
                            transactionItem={item}
                            shouldUseNarrowLayout
                            isSelected={false}
                            shouldShowTooltip={false}
                            shouldShowCheckbox={false}
                            shouldShowErrors
                            violations={item.violations}
                            dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                            style={[styles.p3, styles.pv2, styles.p0, styles.pt3, styles.noBorderRadius]}
                        />
                    </View>
                </View>
            </PressableWithoutFeedback>
        );
    };

    const hasWideFooter = !shouldUseNarrowLayout || showPendingExpensePlaceholder;

    const renderWideItem = ({item, index}: ListRenderItemInfo<TransactionListItemType>, dataLength: number) => {
        if (!('transactionID' in item)) {
            return null;
        }
        const isLastItem = index === dataLength - 1 && !hasWideFooter;

        return (
            <View
                style={[
                    pageGutterMargin,
                    styles.flex1,
                    {backgroundColor: theme.highlightBG},
                    styles.userSelectNone,
                    isLastItem && styles.tableBottomRadius,
                    isLastItem && styles.overflowHidden,
                ]}
            >
                <PressableWithoutFeedback
                    sentryLabel={CONST.SENTRY_LABEL.SEARCH.STATIC_LIST_WIDE_ITEM}
                    accessibilityRole="button"
                    accessibilityLabel=""
                    onPress={() => onPressItem(item)}
                    style={[
                        styles.transactionListItemStyle,
                        styles.flexRow,
                        styles.justifyContentBetween,
                        styles.alignItemsCenter,
                        StyleUtils.getSearchTableRowPressableStyle(isLastItem, false),
                    ]}
                >
                    <TransactionItemRow
                        transactionItem={item}
                        report={item.report}
                        policy={item.policy}
                        shouldShowTooltip={false}
                        shouldUseNarrowLayout={false}
                        isLargeScreenWidth
                        columns={columns}
                        isSelected={false}
                        isDisabled
                        shouldShowCheckbox={canSelectMultiple}
                        checkboxSentryLabel={CONST.SENTRY_LABEL.SEARCH.STATIC_LIST_ITEM_CHECKBOX}
                        shouldShowErrors
                        violations={item.violations}
                        isDateColumnCreated={isCreatedDateType(type)}
                        dateColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        amountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        taxAmountColumnSize={CONST.SEARCH.TABLE_COLUMN_SIZES.NORMAL}
                        onArrowRightPress={() => onPressItem(item)}
                        style={[styles.p3, styles.pv2, styles.noBorderRadius]}
                    />
                </PressableWithoutFeedback>
            </View>
        );
    };

    const keyExtractor = (item: TransactionListItemType) => item.keyForList;

    const hasEndedSpanRef = useRef(false);
    const onLayout = () => {
        if (hasEndedSpanRef.current) {
            return;
        }
        hasEndedSpanRef.current = true;

        onDestinationVisible?.(sortedData.length === 0, 'layout');
        onLayoutProp?.();
    };

    if (sortedData.length === 0 && showPendingExpensePlaceholder) {
        return (
            <View
                style={styles.flex1}
                onLayout={onLayout}
            >
                <SearchRowSkeleton
                    shouldAnimate
                    fixedNumItems={1}
                    containerStyle={contentContainerStyle}
                />
            </View>
        );
    }

    if (sortedData.length === 0) {
        return <View onLayout={onLayout} />;
    }

    return (
        <View
            style={styles.flex1}
            onLayout={onLayout}
        >
            {!shouldUseNarrowLayout && columns.length > 0 && (
                // The headings span the row's full height, so the checkbox carries the vertical padding instead.
                <View style={[styles.searchListHeaderContainerStyle, styles.listTableHeaderCompact, styles.searchListHeaderTableStyle, styles.pv0, styles.pb0, pageGutterMargin]}>
                    {canSelectMultiple && (
                        <View
                            style={styles.pv2}
                            accessibilityElementsHidden
                            importantForAccessibility="no-hide-descendants"
                        >
                            <Checkbox
                                sentryLabel={CONST.SENTRY_LABEL.SEARCH.SELECT_ALL_CHECKBOX}
                                accessibilityLabel={translate('workspace.people.selectAll')}
                                isChecked={false}
                                disabled
                                containerStyle={styles.m0}
                                onPress={() => {}}
                            />
                        </View>
                    )}
                    <View style={[styles.pr9, styles.flex1, styles.alignSelfStretch]}>
                        <SearchTableHeader
                            canSelectMultiple={canSelectMultiple}
                            columns={columns}
                            type={type}
                            onSortPress={() => {}}
                            sortBy={sortBy}
                            sortOrder={sortOrder}
                            shouldShowYear={false}
                            isAmountColumnWide={false}
                            isTaxAmountColumnWide={false}
                            shouldShowSorting={false}
                            groupBy={validGroupBy}
                            reportFieldColumnNames={reportFieldColumnNames}
                        />
                    </View>
                </View>
            )}
            <FlatList
                data={sortedData}
                renderItem={shouldUseNarrowLayout ? renderItem : (info) => renderWideItem(info, sortedData.length)}
                keyExtractor={keyExtractor}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={shouldUseNarrowLayout ? contentContainerStyle : styles.pb3}
                removeClippedSubviews
                ListFooterComponent={
                    showPendingExpensePlaceholder ? (
                        <SearchRowSkeleton
                            shouldAnimate
                            fixedNumItems={1}
                            isLoadMore
                        />
                    ) : undefined
                }
            />
        </View>
    );
}

SearchStaticList.displayName = 'SearchStaticList';

export default SearchStaticList;
