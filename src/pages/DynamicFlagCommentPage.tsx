import FullPageNotFoundView from '@components/BlockingViews/FullPageNotFoundView';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import InlineIcon from '@components/Icon/InlineIcon';
import MenuItem from '@components/MenuItem';
import ScreenWrapper from '@components/ScreenWrapper';
import ScrollView from '@components/ScrollView';
import Text from '@components/Text';
import {useWideRHPState} from '@components/WideRHPContextProvider';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import {useReportIDToNameMapForRecentMessages} from '@hooks/useReportIDToNameMap';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';
import {canFlagReportAction, getOriginalReportID, isChatThread, shouldShowFlagComment} from '@libs/ReportUtils';

import {flagComment as flagCommentUtil} from '@userActions/Report';
import {callIfAuthenticated} from '@userActions/Session';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import {DYNAMIC_ROUTES} from '@src/ROUTES';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {SvgProps} from 'react-native-svg';
import type {ValueOf} from 'type-fest';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';

import type {WithReportAndReportActionOrNotFoundProps} from './inbox/report/withReportAndReportActionOrNotFound';

import withReportAndReportActionOrNotFound from './inbox/report/withReportAndReportActionOrNotFound';

type DynamicFlagCommentPageProps = WithReportAndReportActionOrNotFoundProps;

type Severity = ValueOf<typeof CONST.MODERATION>;

type SeverityItem = {
    severity: Severity;
    name: string;
    icon: React.FC<SvgProps> | IconAsset;
    description: string;
    furtherDetails: string;
    furtherDetailsIcon: React.FC<SvgProps> | IconAsset;
    sentryLabel: SentryLabel;
};

type SeverityItemList = SeverityItem[];

function DynamicFlagCommentPage({parentReportAction, report, parentReport, reportAction}: DynamicFlagCommentPageProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const {isOffline} = useNetwork();
    const {accountID: currentUserAccountID} = useCurrentUserPersonalDetails();
    const backPath = useDynamicBackPath(DYNAMIC_ROUTES.FLAG_COMMENT.path);
    const isReportArchived = useReportIsArchived(report?.reportID);
    let reportID: string | undefined = report?.reportID;
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['FlagLevelOne', 'FlagLevelTwo', 'FlagLevelThree']);

    if (isChatThread(report) && reportAction?.reportActionID === parentReportAction?.reportActionID) {
        reportID = parentReport?.reportID;
    }
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const originalReportID = getOriginalReportID(reportID, reportAction, reportActions, isOffline);
    const [originalReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${originalReportID}`);
    const isOriginalReportArchived = useReportIsArchived(originalReportID);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    // Names of the rooms the report's last messages mention, which the flag writes back as its optimistic last message
    const reportIDToName = useReportIDToNameMapForRecentMessages([originalReportID], currentUserAccountID);
    const {superWideRHPRouteKeys, wideRHPRouteKeys} = useWideRHPState();

    const severities: SeverityItemList = [
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_SPAM,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.SPAM,
            name: translate('moderation.spam'),
            icon: expensifyIcons.FlagLevelOne,
            description: translate('moderation.spamDescription'),
            furtherDetails: translate('moderation.levelOneResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelOne,
        },
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_INCONSIDERATE,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.INCONSIDERATE,
            name: translate('moderation.inconsiderate'),
            icon: expensifyIcons.FlagLevelOne,
            description: translate('moderation.inconsiderateDescription'),
            furtherDetails: translate('moderation.levelOneResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelOne,
        },
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_INTIMIDATION,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.INTIMIDATION,
            name: translate('moderation.intimidation'),
            icon: expensifyIcons.FlagLevelTwo,
            description: translate('moderation.intimidationDescription'),
            furtherDetails: translate('moderation.levelTwoResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelTwo,
        },
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_BULLYING,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.BULLYING,
            name: translate('moderation.bullying'),
            icon: expensifyIcons.FlagLevelTwo,
            description: translate('moderation.bullyingDescription'),
            furtherDetails: translate('moderation.levelTwoResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelTwo,
        },
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_HARASSMENT,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.HARASSMENT,
            name: translate('moderation.harassment'),
            icon: expensifyIcons.FlagLevelThree,
            description: translate('moderation.harassmentDescription'),
            furtherDetails: translate('moderation.levelThreeResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelThree,
        },
        {
            severity: CONST.MODERATION.FLAG_SEVERITY_ASSAULT,
            sentryLabel: CONST.SENTRY_LABEL.REPORT.FLAG_COMMENT_OPTION.ASSAULT,
            name: translate('moderation.assault'),
            icon: expensifyIcons.FlagLevelThree,
            description: translate('moderation.assaultDescription'),
            furtherDetails: translate('moderation.levelThreeResult'),
            furtherDetailsIcon: expensifyIcons.FlagLevelThree,
        },
    ];

    const flagComment = (severity: Severity) => {
        if (reportAction && canFlagReportAction(reportAction, reportID, currentUserAccountID)) {
            flagCommentUtil(reportAction, severity, originalReport, isOriginalReportArchived, currentUserAccountID, reportIDToName);
        }

        if (superWideRHPRouteKeys.length > 0 || wideRHPRouteKeys.length > 0) {
            Navigation.dismissToPreviousRHP();
        } else {
            Navigation.dismissModal();
        }
    };

    const severityMenuItems = severities.map((item) => (
        <MenuItem.Root
            sentryLabel={item.sentryLabel}
            key={`${item.severity}`}
            onPress={callIfAuthenticated(() => flagComment(item.severity), session)}
            style={[styles.pt2, styles.pb4, styles.ph5, styles.flexRow]}
        >
            <MenuItem.Row>
                <MenuItem.Content>
                    <MenuItem.Title>{item.name}</MenuItem.Title>
                    <MenuItem.Description>{item.description}</MenuItem.Description>
                    <View style={[styles.flexRow, styles.alignItemsCenter]}>
                        <InlineIcon
                            src={item.furtherDetailsIcon}
                            size={CONST.ICON_SIZE.MEDIUM}
                        />
                        <Text
                            style={[styles.furtherDetailsText, styles.pl2, styles.pt1]}
                            numberOfLines={2}
                        >
                            {item.furtherDetails}
                        </Text>
                    </View>
                </MenuItem.Content>
                <MenuItem.Trailing>
                    <MenuItem.Chevron />
                </MenuItem.Trailing>
            </MenuItem.Row>
        </MenuItem.Root>
    ));

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            testID="DynamicFlagCommentPage"
        >
            {({safeAreaPaddingBottomStyle}) => (
                <FullPageNotFoundView shouldShow={!shouldShowFlagComment(reportAction, report, conciergeReportID, isReportArchived, currentUserAccountID)}>
                    <HeaderWithBackButtonAndTitle
                        title={translate('reportActionContextMenu.flagAsOffensive')}
                        onBackButtonPress={() => Navigation.goBack(backPath)}
                    />
                    <ScrollView
                        contentContainerStyle={safeAreaPaddingBottomStyle}
                        style={styles.settingsPageBackground}
                    >
                        <View style={styles.pageWrapper}>
                            <View style={styles.settingsPageBody}>
                                <Text style={styles.webViewStyles.baseFontStyle}>{translate('moderation.flagDescription')}</Text>
                            </View>
                        </View>
                        <Text style={[styles.ph5, styles.textLabelSupporting, styles.mb1]}>{translate('moderation.chooseAReason')}</Text>
                        {severityMenuItems}
                    </ScrollView>
                </FullPageNotFoundView>
            )}
        </ScreenWrapper>
    );
}

export default withReportAndReportActionOrNotFound(DynamicFlagCommentPage);
