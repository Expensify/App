import Button from '@components/Button';
import HeaderWithBackButton from '@components/HeaderWithBackButton';
import ScreenWrapper from '@components/ScreenWrapper';
import Text from '@components/Text';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useGuideAccountIDs from '@hooks/useGuideAccountIDs';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePermissions from '@hooks/usePermissions';
import {usePersonalDetail} from '@hooks/usePersonalDetails';
import {useDerivedIsEmptyReport} from '@hooks/useReportAttributes';
import useReportIsArchived from '@hooks/useReportIsArchived';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {navigateToConciergeChatAndDeleteReport} from '@libs/actions/Report';
import DebugUtils from '@libs/DebugUtils';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import type {DebugTabNavigatorRoutes} from '@libs/Navigation/DebugTabNavigator';
import DebugTabNavigator from '@libs/Navigation/DebugTabNavigator';
import Navigation from '@libs/Navigation/Navigation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import type {DebugParamList} from '@libs/Navigation/types';
import {getViolatingReportIDForRBRInLHN, hasExpensifyGuidesEmails} from '@libs/ReportUtils';

import DebugDetails from '@pages/Debug/DebugDetails';
import DebugJSON from '@pages/Debug/DebugJSON';
import NotFoundPage from '@pages/ErrorPage/NotFoundPage';

import Debug from '@userActions/Debug';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {ReportAttributesDerivedValue} from '@src/types/onyx';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxEntry} from 'react-native-onyx';

import {guidedSetupAndTourStatusSelector} from '@selectors/Onboarding';
import {pendingExpenseActionSelector} from '@selectors/ReportMetaData';
import React from 'react';
import {View} from 'react-native';

import DebugReportActions from './DebugReportActions';

type DebugReportPageProps = PlatformStackScreenProps<DebugParamList, typeof SCREENS.DEBUG.REPORT>;

type Metadata = {
    title: string;
    subtitle: string;
    message?: string;
    action?: {
        name: string;
        callback: () => void;
        sentryLabel: SentryLabel;
    };
};

function DebugReportPage({
    route: {
        params: {reportID},
    },
}: DebugReportPageProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const theme = useTheme();
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [chatReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${report?.chatReportID}`);
    const [policy] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${report?.policyID}`);
    const [reportActions] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_ACTIONS}${reportID}`);
    const [transactions] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION);
    const [transactionViolations] = useOnyx(ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS);
    const [pendingExpenseActionMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_METADATA}${reportID}`, {selector: pendingExpenseActionSelector});
    const {isOffline} = useNetwork();
    const [reportAttributes] = useOnyx(ONYXKEYS.DERIVED.REPORT_ATTRIBUTES, {
        selector: (attributes: OnyxEntry<ReportAttributesDerivedValue>) => attributes?.reports?.[reportID],
    });
    const [draftComment] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT_COMMENT}${reportID}`);
    const [priorityMode] = useOnyx(ONYXKEYS.NVP_PRIORITY_MODE);
    const {isBetaEnabled} = usePermissions();
    const isDefaultRoomsBetaEnabled = isBetaEnabled(CONST.BETAS.DEFAULT_ROOMS);
    const [conciergeReportID] = useOnyx(ONYXKEYS.CONCIERGE_REPORT_ID);
    const [introSelected] = useOnyx(ONYXKEYS.NVP_INTRO_SELECTED);
    const [guidedSetupAndTourStatus] = useOnyx(ONYXKEYS.NVP_ONBOARDING, {
        selector: guidedSetupAndTourStatusSelector,
    });
    const isSelfTourViewed = guidedSetupAndTourStatus?.isSelfTourViewed;
    const hasCompletedGuidedSetupFlow = guidedSetupAndTourStatus?.hasCompletedGuidedSetupFlow;
    const currentUserPersonalDetail = useCurrentUserPersonalDetails();
    const {accountID: currentUserAccountID, login: currentUserLogin} = currentUserPersonalDetail;
    const [conciergePersonalDetail] = usePersonalDetail(CONST.ACCOUNT_ID.CONCIERGE);
    const [reportOwnerPersonalDetail] = usePersonalDetail(report?.ownerAccountID);
    const transactionID = DebugUtils.getTransactionID(report, reportActions);
    const isReportArchived = useReportIsArchived(reportID);
    const guideAccountIDs = useGuideAccountIDs();
    const hasGuidesEmails = hasExpensifyGuidesEmails(Object.keys(report?.participants ?? {}).map(Number), guideAccountIDs);
    const derivedIsEmptyReport = useDerivedIsEmptyReport(reportID);

    let metadata: Metadata[];
    if (!report) {
        metadata = [];
    } else {
        const shouldDisplayViolations = !!getViolatingReportIDForRBRInLHN(report, transactionViolations, policy);
        const hasViolations = !!shouldDisplayViolations;
        const {reason: reasonGBR, reportAction: reportActionGBR} =
            DebugUtils.getReasonAndReportActionForGBRInLHNRow(report, currentUserLogin ?? '', currentUserAccountID, pendingExpenseActionMetadata, isReportArchived, transactionViolations) ??
            {};
        const {reason: reasonRBR, reportAction: reportActionRBR} =
            DebugUtils.getReasonAndReportActionForRBRInLHNRow({
                report,
                chatReport,
                reportActions,
                transactions,
                transactionViolations,
                hasViolations,
                reportErrors: reportAttributes?.reportErrors ?? {},
                isOffline,
                currentUserAccountID,
                policy,
                isArchivedReport: isReportArchived,
            }) ?? {};
        const hasRBR = !!reasonRBR;
        const hasGBR = !hasRBR && !!reasonGBR;
        const reasonLHN = DebugUtils.getReasonForShowingRowInLHN({
            report,
            chatReport,
            isDefaultRoomsBetaEnabled,
            doesReportHaveViolations: shouldDisplayViolations,
            hasRBR,
            isReportArchived,
            isInFocusMode: priorityMode === CONST.PRIORITY_MODE.GSD,
            draftComment,
            currentUserLogin: currentUserLogin ?? '',
            currentUserAccountID,
            conciergeReportID,
            hasGuidesEmails,
            derivedIsEmptyReport,
            transactionViolations,
            pendingExpenseActionMetadata,
            isOffline,
        });
        metadata = [
            {
                title: translate('debug.visibleInLHN'),
                subtitle: translate(`debug.${!!reasonLHN}`),
                message: reasonLHN ? translate(reasonLHN) : undefined,
            },
            {
                title: translate('debug.GBR'),
                subtitle: translate(`debug.${hasGBR}`),
                message: hasGBR ? translate(reasonGBR) : undefined,
                action:
                    hasGBR && reportActionGBR
                        ? {
                              name: translate('common.view'),
                              sentryLabel: CONST.SENTRY_LABEL.DEBUG.REPORT_REASON_VIEW.GBR,
                              callback: () =>
                                  Navigation.navigate(
                                      ROUTES.REPORT_WITH_ID.getRoute(
                                          reportActionGBR.childReportID ?? reportActionGBR.parentReportID ?? report.reportID,
                                          reportActionGBR.childReportID ? undefined : reportActionGBR.reportActionID,
                                      ),
                                  ),
                          }
                        : undefined,
            },
            {
                title: translate('debug.RBR'),
                subtitle: translate(`debug.${hasRBR}`),
                message: hasRBR ? translate(reasonRBR) : undefined,
                action:
                    hasRBR && reportActionRBR
                        ? {
                              name: translate('common.view'),
                              sentryLabel: CONST.SENTRY_LABEL.DEBUG.REPORT_REASON_VIEW.RBR,
                              callback: () =>
                                  Navigation.navigate(
                                      ROUTES.REPORT_WITH_ID.getRoute(
                                          reportActionRBR.childReportID ?? reportActionRBR.parentReportID ?? report.reportID,
                                          reportActionRBR.childReportID ? undefined : reportActionRBR.reportActionID,
                                      ),
                                  ),
                          }
                        : undefined,
            },
        ];
    }

    const icons = useMemoizedLazyExpensifyIcons(['Eye']);

    const detailsTab = (
        <DebugDetails
            formType={CONST.DEBUG.FORMS.REPORT}
            data={report}
            onSave={(data) => {
                Debug.setDebugData(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`, data);
            }}
            onDelete={() => {
                navigateToConciergeChatAndDeleteReport(
                    reportID,
                    conciergeReportID,
                    currentUserAccountID,
                    introSelected,
                    isSelfTourViewed,
                    hasCompletedGuidedSetupFlow,
                    reportOwnerPersonalDetail,
                    currentUserPersonalDetail,
                    conciergePersonalDetail,
                    true,
                    true,
                );
            }}
            validate={DebugUtils.validateReportDraftProperty}
        >
            <View style={[styles.mb5, styles.ph5, styles.gap5]}>
                {metadata?.map(({title, subtitle, message, action}) => (
                    <View
                        key={title}
                        style={[StyleUtils.getBackgroundColorStyle(theme.cardBG), styles.p5, styles.br4, styles.flexColumn, styles.gap2]}
                    >
                        <View style={[styles.flexRow, styles.justifyContentBetween]}>
                            <Text style={styles.h4}>{title}</Text>
                            <Text>{subtitle}</Text>
                        </View>
                        {!!message && <Text style={styles.textSupporting}>{message}</Text>}
                        {!!action && (
                            <Button
                                onPress={action.callback}
                                sentryLabel={action.sentryLabel}
                            >
                                <Button.Text>{action.name}</Button.Text>
                            </Button>
                        )}
                    </View>
                ))}
                <Button
                    sentryLabel={CONST.SENTRY_LABEL.DEBUG.REPORT_VIEW_REPORT}
                    onPress={() => {
                        Navigation.navigate(ROUTES.REPORT_WITH_ID.getRoute(reportID));
                    }}
                >
                    <Button.Icon src={icons.Eye} />
                    <Button.Text>{translate('debug.viewReport')}</Button.Text>
                </Button>
                {!!transactionID && (
                    <Button
                        sentryLabel={CONST.SENTRY_LABEL.DEBUG.REPORT_VIEW_TRANSACTION}
                        onPress={() => {
                            Navigation.navigate(ROUTES.DEBUG_TRANSACTION.getRoute(transactionID));
                        }}
                    >
                        <Button.Text>{translate('debug.viewTransaction')}</Button.Text>
                    </Button>
                )}
            </View>
        </DebugDetails>
    );

    const jsonTab = <DebugJSON data={report ?? {}} />;

    const reportActionsTab = <DebugReportActions reportID={reportID} />;

    const routes: DebugTabNavigatorRoutes = [
        {
            name: CONST.DEBUG.DETAILS,
            content: detailsTab,
        },
        {
            name: CONST.DEBUG.JSON,
            content: jsonTab,
        },
        {
            name: CONST.DEBUG.REPORT_ACTIONS,
            content: reportActionsTab,
        },
    ];

    if (!report) {
        return <NotFoundPage />;
    }

    return (
        <ScreenWrapper
            includeSafeAreaPaddingBottom={false}
            shouldEnableKeyboardAvoidingView={false}
            shouldEnableMinHeight={canUseTouchScreen()}
            testID="DebugReportPage"
        >
            {({safeAreaPaddingBottomStyle}) => (
                <View style={[styles.flex1, safeAreaPaddingBottomStyle]}>
                    <HeaderWithBackButton
                        title={`${translate('debug.debug')} - ${translate('debug.report')}`}
                        onBackButtonPress={Navigation.goBack}
                    />
                    <DebugTabNavigator
                        id={CONST.DEBUG.FORMS.REPORT}
                        routes={routes}
                    />
                </View>
            )}
        </ScreenWrapper>
    );
}

export default DebugReportPage;
