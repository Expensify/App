import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useIsInSidePanel from '@hooks/useIsInSidePanel';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import {usePersonalDetailsByIDs} from '@hooks/usePersonalDetails';
import usePolicy from '@hooks/usePolicy';
import {useReportNames} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSubmittedAndForwardedReportActions from '@hooks/useSubmittedAndForwardedReportActions';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isBillReport} from '@libs/BillUtils';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getLoginByAccountID, getPersonalDetailsForAccountIDs} from '@libs/PersonalDetailsUtils';
import {getHumanAgentAccountIDFromReportAction, getHumanAgentFirstName} from '@libs/ReportActionsUtils';
import {getReportNameFromNames} from '@libs/ReportAttributesUtils';
import {getReportName} from '@libs/ReportNameUtils';
import type {DisplayNameWithTooltips} from '@libs/ReportUtils';
import {
    canEditReportTitle,
    getChatRoomSubtitle,
    getDisplayNamesWithTooltips,
    getInvoiceReceiverPolicyID,
    getParentNavigationSubtitle,
    getReportStatusColorStyle,
    getReportStatusTooltipTranslation,
    getReportStatusTranslation,
    isChatThread,
    isExpenseReport,
    isInvoiceReport,
    isIOUReport,
    isMoneyRequest,
    isMoneyRequestReport,
    isTrackExpenseReport,
    navigateToDetailsPage,
} from '@libs/ReportUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {Report} from '@src/types/onyx';

import type {ColorValue, GestureResponderEvent, StyleProp, TextStyle, ViewStyle} from 'react-native';
import type {OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import React, {useEffect, useRef} from 'react';
import {View} from 'react-native';

import type DisplayNamesProps from './DisplayNames/types';
import type {TransactionListItemType} from './Search/SearchList/ListItem/types';

import ReportAvatar from './Avatar/connected/ReportAvatar';
import DisplayNames from './DisplayNames';
import Icon from './Icon';
import ParentNavigationSubtitle from './ParentNavigationSubtitle';
import PressableWithoutFeedback from './Pressable/PressableWithoutFeedback';
import ReportHeaderTitleSkeleton from './ReportHeaderTitleSkeleton';
import Text from './Text';

type AvatarWithDisplayNameProps = {
    report: OnyxEntry<Report>;
    size?: ValueOf<typeof CONST.AVATAR_SIZE>;

    /** Whether if it's an unauthenticated user */
    isAnonymous?: boolean;

    shouldEnableDetailPageNavigation?: boolean;

    /** Whether the avatar is pressable to open the actor details */
    shouldEnableAvatarNavigation?: boolean;

    /** Whether we should enable custom title logic designed for search lis */
    shouldUseCustomSearchTitleName?: boolean;

    /** Whether we should display the status of the report */
    shouldDisplayStatus?: boolean;

    /** Transactions inside report */
    transactions?: TransactionListItemType[];

    /** Whether to open the parent report link in the current tab if possible */
    openParentReportInCurrentTab?: boolean;

    /** Color of the secondary avatar border, usually should match the container background */
    avatarBorderColor?: ColorValue;

    customDisplayNameStyle?: TextStyle;

    /** Whether the displayed report title should be directly selectable */
    isDisplayNameSelectable?: boolean;

    /** The style of the parent navigation subtitle text */
    parentNavigationSubtitleTextStyles?: StyleProp<TextStyle>;
    parentNavigationStatusContainerStyles?: StyleProp<ViewStyle>;
};

type CustomDisplayNameOptions = {
    shouldUseCustomSearchTitleName: boolean;
    report: OnyxEntry<Report>;
    title: string;
    displayNamesWithTooltips: DisplayNameWithTooltips;
    transactions: TransactionListItemType[];
    shouldUseFullTitle: boolean;
    customSearchDisplayStyle: TextStyle[];
    regularStyle: TextStyle[];
    isAnonymous: boolean;
    isMoneyRequestOrReport: boolean;
    isSelectable: boolean;
};

function getCustomDisplayName({
    shouldUseCustomSearchTitleName,
    report,
    title,
    displayNamesWithTooltips,
    transactions,
    shouldUseFullTitle,
    customSearchDisplayStyle,
    regularStyle,
    isAnonymous,
    isMoneyRequestOrReport,
    isSelectable,
}: CustomDisplayNameOptions): React.ReactNode {
    const reportName = report?.reportName ?? CONST.REPORT.DEFAULT_REPORT_NAME;
    const isIOUOrInvoice = report?.type === CONST.REPORT.TYPE.IOU || report?.type === CONST.REPORT.TYPE.INVOICE;
    const hasTransactions = transactions.length > 0;

    function getDisplayProps(): DisplayNamesProps {
        const baseProps = {
            displayNamesWithTooltips,
            tooltipEnabled: true,
            numberOfLines: 1,
        };

        if (shouldUseCustomSearchTitleName) {
            const styleProps = {
                textStyles: customSearchDisplayStyle,
            };

            if (!hasTransactions) {
                return {
                    fullTitle: reportName,
                    shouldUseFullTitle,
                    ...baseProps,
                    ...styleProps,
                };
            }

            if (isIOUOrInvoice) {
                return {
                    fullTitle: title,
                    shouldUseFullTitle: true,
                    ...baseProps,
                    ...styleProps,
                };
            }

            return {
                fullTitle: reportName,
                shouldUseFullTitle,
                ...baseProps,
                ...styleProps,
            };
        }

        return {
            fullTitle: title,
            textStyles: regularStyle,
            shouldUseFullTitle: isMoneyRequestOrReport || isAnonymous,
            ...baseProps,
        };
    }

    const {fullTitle, textStyles, displayNamesWithTooltips: displayNamesWithTooltipsProp, tooltipEnabled, numberOfLines, shouldUseFullTitle: shouldUseFullTitleProp} = getDisplayProps();

    return (
        <DisplayNames
            fullTitle={fullTitle}
            displayNamesWithTooltips={displayNamesWithTooltipsProp}
            tooltipEnabled={tooltipEnabled}
            numberOfLines={numberOfLines}
            textStyles={textStyles}
            shouldUseFullTitle={shouldUseFullTitleProp}
            isSelectable={isSelectable}
        />
    );
}

function AvatarWithDisplayName({
    report,
    isAnonymous = false,
    size = CONST.AVATAR_SIZE.DEFAULT,
    shouldEnableDetailPageNavigation = false,
    shouldEnableAvatarNavigation = true,
    shouldUseCustomSearchTitleName = false,
    transactions = [],
    openParentReportInCurrentTab = false,
    avatarBorderColor: avatarBorderColorProp,
    shouldDisplayStatus = false,
    customDisplayNameStyle = {},
    isDisplayNameSelectable = false,
    parentNavigationSubtitleTextStyles,
    parentNavigationStatusContainerStyles = {},
}: AvatarWithDisplayNameProps) {
    const {localeCompare, formatPhoneNumber, translate} = useLocalize();
    const isInSidePanel = useIsInSidePanel();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const [parentReportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${report?.parentReportID}`);
    const [invoiceReceiverPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(report?.parentReportID)}`, {
        selector: getInvoiceReceiverPolicyID,
    });
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [rules] = useOnyx(ONYXKEYS.COLLECTION.RULE);
    // Only the title edit button reads these, and it only shows with detail page navigation, so headers without it skip the subscription
    const submittedAndForwardedActions = useSubmittedAndForwardedReportActions(shouldEnableDetailPageNavigation ? report?.reportID : undefined);
    const policy = usePolicy(report?.policyID);
    const invoiceReceiverPolicy = usePolicy(invoiceReceiverPolicyID);
    const theme = useTheme();
    const styles = useThemeStyles();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to display the edit button only on large screens
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth} = useResponsiveLayout();

    const derivedReportNames = useReportNames([report?.reportID, report?.parentReportID]);
    const isReportArchived = useReportIsArchived(report?.reportID);
    const isParentReportArchived = useReportIsArchived(report?.parentReportID);
    const icons = useMemoizedLazyExpensifyIcons(['Pencil']);

    const parentReportAction = report?.parentReportActionID ? parentReportActions?.[report.parentReportActionID] : undefined;
    const parentReportActionActorAccountID = parentReportAction?.actorAccountID;
    const actorAccountID = useRef<number | null>(null);
    useEffect(() => {
        if (!report?.parentReportActionID) {
            return;
        }
        actorAccountID.current = parentReportActionActorAccountID ?? CONST.DEFAULT_NUMBER_ID;
    }, [parentReportActionActorAccountID, report?.parentReportActionID]);

    const humanAgentAccountID = getHumanAgentAccountIDFromReportAction(parentReportAction);
    // Only the report owner, its manager and the human agent are read, so writes to anyone else's profile skip this header
    const [personalDetails] = usePersonalDetailsByIDs([report?.ownerAccountID, report?.managerID, humanAgentAccountID]);

    const derivedReportName = getReportNameFromNames(derivedReportNames, report?.reportID);

    // Placeholder name with no derived name means the name is still loading. Search rows may never get a derived name, so skip them.
    if (!shouldUseCustomSearchTitleName && derivedReportName === undefined && report?.reportName === CONST.REPORT.DEFAULT_REPORT_NAME) {
        return (
            <View style={[styles.appContentHeaderTitle, styles.flex1]}>
                <ReportHeaderTitleSkeleton />
            </View>
        );
    }

    const derivedParentReportName = getReportNameFromNames(derivedReportNames, report?.parentReportID);
    const title = getReportName(report, derivedReportName);
    const subtitle = getChatRoomSubtitle(report, policy, conciergeReportID, translate, undefined, isReportArchived);
    const parentNavigationSubtitleData = getParentNavigationSubtitle({
        report,
        policy,
        invoiceReceiverPolicy,
        translate,
        formatPhoneNumber,
        parentReportName: derivedParentReportName,
        isParentReportArchived,
        currentUserAccountID,
    });
    const isMoneyRequestOrReport = isMoneyRequestReport(report) || isMoneyRequest(report) || isTrackExpenseReport(report) || isInvoiceReport(report);
    const ownerPersonalDetails = getPersonalDetailsForAccountIDs(report?.ownerAccountID ? [report.ownerAccountID] : [], personalDetails);
    const displayNamesWithTooltips = getDisplayNamesWithTooltips(Object.values(ownerPersonalDetails), false, localeCompare, formatPhoneNumber, translate);
    const avatarBorderColor = avatarBorderColorProp ?? (isAnonymous ? theme.highlightBG : theme.componentBG);
    const statusText = shouldDisplayStatus ? getReportStatusTranslation({stateNum: report?.stateNum, statusNum: report?.statusNum, reportType: report?.type, translate}) : undefined;
    const hasParentNavigationSubtitle = Object.keys(parentNavigationSubtitleData).length > 0;
    // ParentNavigationSubtitle renders nothing without a parent name unless the report is a bill showing its workspace name
    const isParentNavigationSubtitleShown = !!parentNavigationSubtitleData.reportName || (isBillReport(report) && !!parentNavigationSubtitleData.workspaceName);
    // The badge is drawn inside the parent subtitle, so it only shows when both render
    const isStatusBadgeShown = !!report && !!title && isParentNavigationSubtitleShown;
    const statusTooltipText = shouldDisplayStatus ? getReportStatusTooltipTranslation({stateNum: report?.stateNum, statusNum: report?.statusNum, translate}) : undefined;
    const reportStatusColorStyle = shouldDisplayStatus ? getReportStatusColorStyle(theme, report?.stateNum, report?.statusNum, undefined, report?.type) : {};
    const shouldShowReportTitleEditButton =
        shouldEnableDetailPageNavigation &&
        !isSmallScreenWidth &&
        canEditReportTitle(
            report,
            policy,
            currentUserAccountID,
            rules,
            getLoginByAccountID(report?.ownerAccountID, personalDetails),
            getLoginByAccountID(report?.managerID, personalDetails),
            submittedAndForwardedActions,
        );
    const humanAgentName = getHumanAgentFirstName(parentReportAction, personalDetails);

    const goToDetailsPage = () => {
        navigateToDetailsPage(report, isInSidePanel);
    };

    const navigateToEditReportTitle = (event?: GestureResponderEvent | KeyboardEvent) => {
        event?.stopPropagation?.();
        if (!report?.policyID) {
            return;
        }

        Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.EDIT_REPORT_FIELD.getRoute(report.policyID, CONST.REPORT_FIELD_TITLE_FIELD_ID)));
    };

    const showActorDetails = () => {
        // We should navigate to the details page if the report is a IOU/expense report
        if (shouldEnableDetailPageNavigation) {
            goToDetailsPage();
            return;
        }

        if (isExpenseReport(report) && report?.ownerAccountID) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(report.ownerAccountID)));
            return;
        }

        if (isIOUReport(report) && report?.reportID) {
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_PARTICIPANTS.path));
            return;
        }

        if (isChatThread(report)) {
            // In an ideal situation account ID won't be 0
            if (actorAccountID.current && actorAccountID.current > 0) {
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.PROFILE.getRoute(actorAccountID.current)));
                return;
            }
        }

        if (report?.reportID) {
            // Report detail route is added as fallback but based on the current implementation this route won't be executed
            Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.REPORT_DETAILS.path));
        }
    };

    const shouldUseFullTitle = isMoneyRequestOrReport || isAnonymous;
    const displayNameContent = getCustomDisplayName({
        shouldUseCustomSearchTitleName,
        report,
        title,
        displayNamesWithTooltips,
        transactions,
        shouldUseFullTitle,
        customSearchDisplayStyle: [styles.headerText, styles.pre, customDisplayNameStyle],
        regularStyle: [isAnonymous ? styles.headerAnonymousFooter : styles.headerText, styles.pre],
        isAnonymous,
        isMoneyRequestOrReport,
        isSelectable: isDisplayNameSelectable,
    });

    const multipleAvatars = (
        <ReportAvatar
            singleAvatarContainerStyle={[styles.actionAvatar, styles.mr3]}
            backdropColor={avatarBorderColor}
            size={size}
            reportID={report?.reportID}
        />
    );

    const headerView = (
        <View style={[styles.appContentHeaderTitle, styles.flex1]}>
            {!!report && !!title && (
                <View style={[styles.flex1, styles.flexRow, styles.alignItemsCenter, styles.justifyContentBetween]}>
                    <View accessibilityLabel={title}>
                        {shouldEnableAvatarNavigation ? (
                            <PressableWithoutFeedback
                                sentryLabel={CONST.SENTRY_LABEL.AVATAR_WITH_DISPLAY_NAME.SHOW_ACTOR_DETAILS}
                                onPress={showActorDetails}
                                accessibilityLabel={title}
                                role={CONST.ROLE.BUTTON}
                            >
                                {multipleAvatars}
                            </PressableWithoutFeedback>
                        ) : (
                            multipleAvatars
                        )}
                    </View>

                    <View style={[styles.flex1, styles.flexColumn]}>
                        {shouldShowReportTitleEditButton ? (
                            <PressableWithoutFeedback
                                sentryLabel={CONST.SENTRY_LABEL.HEADER_VIEW.DETAILS_BUTTON}
                                onPress={navigateToEditReportTitle}
                                style={[styles.flexRow, styles.alignItemsCenter, styles.alignSelfStart, styles.mw100]}
                                accessibilityLabel={title}
                                role={CONST.ROLE.BUTTON}
                            >
                                <View style={styles.flexShrink1}>{displayNameContent}</View>
                                <Icon
                                    src={icons.Pencil}
                                    width={variables.iconSizeExtraSmall}
                                    height={variables.iconSizeExtraSmall}
                                    additionalStyles={styles.ml1}
                                    fill={theme.icon}
                                />
                            </PressableWithoutFeedback>
                        ) : (
                            displayNameContent
                        )}
                        {hasParentNavigationSubtitle && (
                            <ParentNavigationSubtitle
                                parentNavigationSubtitleData={parentNavigationSubtitleData}
                                reportID={report?.reportID}
                                parentReportID={report?.parentReportID}
                                parentReportActionID={report?.parentReportActionID}
                                pressableStyles={[styles.alignSelfStart, styles.mw100]}
                                openParentReportInCurrentTab={openParentReportInCurrentTab}
                                statusText={statusText}
                                statusTooltipText={statusTooltipText}
                                textStyles={parentNavigationSubtitleTextStyles}
                                statusTextContainerStyles={parentNavigationStatusContainerStyles}
                                statusTextColor={reportStatusColorStyle?.textColor}
                                statusTextBackgroundColor={reportStatusColorStyle?.backgroundColor}
                                humanAgentAccountID={humanAgentAccountID}
                                humanAgentName={humanAgentName}
                            />
                        )}
                        {!!subtitle && (
                            <Text
                                style={[styles.sidebarLinkText, styles.optionAlternateText, styles.textLabelSupporting, styles.pre]}
                                numberOfLines={1}
                            >
                                {subtitle}
                            </Text>
                        )}
                    </View>
                </View>
            )}
        </View>
    );

    if (!shouldEnableDetailPageNavigation) {
        return headerView;
    }

    return (
        <PressableWithoutFeedback
            sentryLabel={CONST.SENTRY_LABEL.AVATAR_WITH_DISPLAY_NAME.GO_TO_DETAILS_PAGE}
            onPress={goToDetailsPage}
            style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}
            // The label hides the header's text from screen readers, so it repeats the status shown on screen
            accessibilityLabel={[title, isStatusBadgeShown ? statusText : undefined].filter(Boolean).join(', ')}
            role={CONST.ROLE.BUTTON}
        >
            {headerView}
        </PressableWithoutFeedback>
    );
}

export default AvatarWithDisplayName;
export type {AvatarWithDisplayNameProps};
