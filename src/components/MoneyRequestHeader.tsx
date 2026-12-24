import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useParentReportAction from '@hooks/useParentReportAction';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useShouldDisplayButtonsInSeparateLine from '@hooks/useShouldDisplayButtonsInSeparateLine';
import useStackedHeaderRowPadding from '@hooks/useStackedHeaderRowPadding';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useTransactionViolations from '@hooks/useTransactionViolations';

import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import type {PlatformStackRouteProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {ReportsSplitNavigatorParamList, RightModalNavigatorParamList} from '@libs/Navigation/types';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {isMarkAsResolvedAction} from '@libs/ReportPrimaryActionUtils';
import {isOneTransactionReport, isSelfDM, isSettled as isSettledReportUtils} from '@libs/ReportUtils';
import {
    hasPendingRTERViolation as hasPendingRTERViolationTransactionUtils,
    isBrokenConnectionViolation,
    isDuplicate as isDuplicateTransactionUtils,
    isOnHold as isOnHoldTransactionUtils,
    isPending,
    isScanning,
    shouldSuppressBrokenConnectionStatus,
    shouldShowBrokenConnectionViolation as shouldShowBrokenConnectionViolationTransactionUtils,
} from '@libs/TransactionUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import {loginSelector} from '@src/selectors/PersonalDetails';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactNode} from 'react';

import {useRoute} from '@react-navigation/native';
import React from 'react';
import {View} from 'react-native';

import type {MoneyRequestHeaderStatusBarProps} from './MoneyRequestHeaderStatusBar';

import BrokenConnectionDescription from './BrokenConnectionDescription';
import Header from './Header';
import HeaderLoadingBar from './HeaderLoadingBar';
import Icon from './Icon';
import MoneyRequestHeaderActions from './MoneyRequestHeaderActions';
import MoneyRequestHeaderStatusBar from './MoneyRequestHeaderStatusBar';
import MoneyRequestReportTransactionsNavigation from './MoneyRequestReportView/MoneyRequestReportTransactionsNavigation';
import SearchButton from './Search/SearchRouter/SearchButton';
import SidePanelButton from './SidePanel/SidePanelButton';
import {useWideRHPState} from './WideRHPContextProvider';

type MoneyRequestHeaderProps = {
    reportID: string | undefined;

    /** Method to trigger when pressing close button of the header */
    onBackButtonPress: (prioritizeBackTo?: boolean, options?: {afterTransition?: () => void}) => void;
};

function MoneyRequestHeader({reportID: reportIDProp, onBackButtonPress}: MoneyRequestHeaderProps) {
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportIDProp}`);
    const [ownerLogin] = usePersonalDetail(report?.ownerAccountID, loginSelector);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${getNonEmptyStringOnyxID(report?.policyID)}`);
    const parentReportAction = useParentReportAction(report);

    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to use a correct layout for the hold expense modal https://github.com/Expensify/App/pull/47990#issuecomment-2362382026
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {shouldUseNarrowLayout, isSmallScreenWidth, isMediumScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const route = useRoute<
        | PlatformStackRouteProp<ReportsSplitNavigatorParamList, typeof SCREENS.REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_REPORT>
        | PlatformStackRouteProp<RightModalNavigatorParamList, typeof SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT>
    >();
    const [parentReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.parentReportID}`);
    const [transaction] = useOnyx(
        `${ONYXKEYS.COLLECTION.TRANSACTION}${
            isMoneyRequestAction(parentReportAction) ? (getOriginalMessage(parentReportAction)?.IOUTransactionID ?? CONST.DEFAULT_NUMBER_ID) : CONST.DEFAULT_NUMBER_ID
        }`,
        {},
    );
    const transactionViolations = useTransactionViolations(transaction?.transactionID, false);
    const [cardList] = useOnyx(ONYXKEYS.CARD_LIST);

    const styles = useThemeStyles();
    const stackedRowBottomPadding = useStackedHeaderRowPadding();
    const theme = useTheme();
    const {translate} = useLocalize();
    const {email, accountID} = useCurrentUserPersonalDetails();
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['Flag', 'Hourglass', 'Stopwatch']);
    const icons = useMemoizedLazyExpensifyIcons(['CreditCardHourglass', 'ReceiptScan']);
    const {wideRHPRouteKeys} = useWideRHPState();

    const isOnHold = isOnHoldTransactionUtils(transaction);
    const isParentReportSettled = isSettledReportUtils(parentReport);
    const isDuplicate = !isParentReportSettled && isDuplicateTransactionUtils(transaction, email ?? '', accountID, report, ownerLogin, policy, transactionViolations);
    const hasPendingRTERViolation = hasPendingRTERViolationTransactionUtils(transactionViolations);
    const shouldShowBrokenConnectionViolation = shouldShowBrokenConnectionViolationTransactionUtils(parentReport, policy, transactionViolations, accountID);

    const reportID = report?.reportID;
    const isReportInRHP = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT;
    const isFromReviewDuplicates = !!route.params.backTo && /\/duplicates\/review\/[^/]+$/.test(route.params.backTo.replaceAll(/\?.*/g, ''));
    // `transaction` is resolved through this thread's parent report action, which isn't necessarily loaded yet on
    // a cold open (e.g. opening an expense from the Spend page right after clearing the cache). The route carries
    // the expense the screen was opened for, so fall back to it rather than hiding the carousel until data lands.
    const anchorTransactionIDFromRoute = route.name === SCREENS.RIGHT_MODAL.SEARCH_REPORT ? route.params.anchorTransactionID : undefined;
    // A one-expense report *is* that expense's view (Spend opens it directly and the carousel lives in its header),
    // so its transaction thread is a step deeper than the carousel, e.g. a thread started from the report's "paid" action.
    // Paging from there would swap the thread for an unrelated expense, so hide the carousel there. Carousel flows that
    // open the thread itself (Home "Recently added", "Review N flagged expenses", duplicate review) anchor the route to the
    // expense and are kept on the thread by OneTransactionThreadRedirectHandler, so they keep their arrows.
    const shouldDisplayTransactionNavigation = !!(reportID && isReportInRHP) && (!!anchorTransactionIDFromRoute || !isOneTransactionReport(parentReport));
    const carouselTransactionID = transaction?.transactionID ?? anchorTransactionIDFromRoute;
    const shouldOpenParentReportInCurrentTab = !isSelfDM(parentReport);
    const shouldDisplayButtonsInSeparateLine = useShouldDisplayButtonsInSeparateLine() && (wideRHPRouteKeys.length === 0 || isSmallScreenWidth);
    // Only the carousel counter reads this, and MoneyReportHeader counts tablet-portrait as cramped for the same
    // counter. The two have to agree: derived from different breakpoints, the counter was hidden on a report and
    // shown on its own expense thread at one window size, popping into existence as the user stepped inward.
    const shouldDisplayNarrowVersion = shouldDisplayButtonsInSeparateLine || (isMediumScreenWidth && !isInLandscapeMode);

    const getStatusIcon: (src: IconAsset) => ReactNode = (src) => (
        <Icon
            src={src}
            height={variables.iconSizeSmall}
            width={variables.iconSizeSmall}
            fill={theme.icon}
        />
    );

    const getStatusBarProps: () => MoneyRequestHeaderStatusBarProps | undefined = () => {
        if (isOnHold) {
            return {icon: getStatusIcon(expensifyIcons.Stopwatch), description: translate('iou.expenseOnHold')};
        }
        if (isMarkAsResolvedAction(parentReport, transactionViolations, policy)) {
            return {icon: getStatusIcon(expensifyIcons.Hourglass), description: translate('iou.reject.rejectedStatus')};
        }

        if (isDuplicate) {
            return {icon: getStatusIcon(expensifyIcons.Flag), description: translate('iou.expenseDuplicate')};
        }

        if (isPending(transaction) && (parentReport?.transactionCount ?? 0) <= 1) {
            return {icon: getStatusIcon(icons.CreditCardHourglass), description: translate('iou.transactionPendingDescription')};
        }
        if (!!transaction?.transactionID && !!transactionViolations.length && shouldShowBrokenConnectionViolation) {
            const brokenConnectionViolations = transactionViolations.filter(isBrokenConnectionViolation);

            // Suppress the status only when every broken connection is on a personal card the current user holds.
            // A company card missing from their cardList must still surface to admins and approvers.
            if (shouldSuppressBrokenConnectionStatus(brokenConnectionViolations, cardList)) {
                return undefined;
            }
            return {
                icon: getStatusIcon(expensifyIcons.Hourglass),
                description: (
                    <BrokenConnectionDescription
                        transactionID={transaction?.transactionID}
                        report={parentReport}
                        policy={policy}
                    />
                ),
            };
        }
        if (hasPendingRTERViolation) {
            return {icon: getStatusIcon(expensifyIcons.Hourglass), description: translate('iou.pendingMatchWithCreditCardDescription')};
        }
        if (isScanning(transaction)) {
            return {icon: getStatusIcon(icons.ReceiptScan), description: translate('iou.receiptScanInProgressDescription')};
        }
    };

    const statusBarProps = getStatusBarProps();

    return (
        <View style={[styles.pl0, styles.borderBottom]}>
            <Header>
                {shouldUseNarrowLayout && <Header.BackButton onPress={() => onBackButtonPress(isFromReviewDuplicates)} />}
                <Header.AvatarWithDisplayName
                    report={
                        reportID
                            ? {
                                  ...report,
                                  reportID,
                                  ownerAccountID: parentReport?.ownerAccountID,
                              }
                            : undefined
                    }
                    shouldEnableDetailPageNavigation
                    openParentReportInCurrentTab={shouldOpenParentReportInCurrentTab}
                />
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.pr2]}>
                    {!shouldDisplayButtonsInSeparateLine && !statusBarProps && (
                        <MoneyRequestHeaderActions
                            reportID={reportID}
                            onBackButtonPress={onBackButtonPress}
                        />
                    )}
                    {shouldDisplayTransactionNavigation && !!carouselTransactionID && (
                        <MoneyRequestReportTransactionsNavigation
                            currentTransactionID={carouselTransactionID}
                            shouldDisplayNarrowVersion={shouldDisplayNarrowVersion}
                        />
                    )}
                </View>
                {!isReportInRHP && <SearchButton />}
                {!isReportInRHP && <SidePanelButton />}
            </Header>
            {shouldDisplayButtonsInSeparateLine && (
                <MoneyRequestHeaderActions
                    reportID={reportID}
                    onBackButtonPress={onBackButtonPress}
                />
            )}
            {!!statusBarProps && (
                <View style={[styles.flexRow, styles.gap2, styles.justifyContentStart, styles.flexNoWrap, styles.ph5, stackedRowBottomPadding]}>
                    <View style={[styles.flexShrink1, styles.flexGrow1, styles.mnw0, styles.flexWrap, styles.justifyContentCenter]}>
                        <MoneyRequestHeaderStatusBar
                            icon={statusBarProps.icon}
                            description={statusBarProps.description}
                        />
                    </View>
                    {!shouldDisplayButtonsInSeparateLine && (
                        <MoneyRequestHeaderActions
                            reportID={reportID}
                            onBackButtonPress={onBackButtonPress}
                        />
                    )}
                </View>
            )}
            <HeaderLoadingBar />
        </View>
    );
}

export default MoneyRequestHeader;
