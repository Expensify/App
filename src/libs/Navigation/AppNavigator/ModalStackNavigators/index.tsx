import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import withAgentAccessDenied from '@libs/Navigation/AppNavigator/withAgentAccessDenied';
import createPlatformStackNavigator from '@libs/Navigation/PlatformStackNavigation/createPlatformStackNavigator';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {PlatformStackNavigationOptions} from '@libs/Navigation/PlatformStackNavigation/types';

import type {
    AddExistingExpensesParamList,
    AddPersonalBankAccountNavigatorParamList,
    AvatarCropNavigatorParamList,
    ChronosScheduleOOONavigatorParamList,
    DebugParamList,
    EditRequestNavigatorParamList,
    EnablePaymentsNavigatorParamList,
    FlagCommentNavigatorParamList,
    MergeATSFiltersNavigatorParamList,
    MergeATSApprovalNavigatorParamList,
    MergeTransactionNavigatorParamList,
    MissingPersonalDetailsParamList,
    MoneyRequestNavigatorParamList,
    MultifactorAuthenticationParamList,
    NewChatNavigatorParamList,
    NewReportWorkspaceSelectionNavigatorParamList,
    NewTaskNavigatorParamList,
    ParticipantsNavigatorParamList,
    PolicyCopySettingsNavigatorParamList,
    PrivateNotesNavigatorParamList,
    ProfileNavigatorParamList,
    ReferralDetailsNavigatorParamList,
    ReportCardActivateNavigatorParamList,
    ReportChangeApproverParamList,
    ReportChangeWorkspaceNavigatorParamList,
    ReportDescriptionNavigatorParamList,
    ReportHistoryNavigatorParamList,
    ReportDetailsNavigatorParamList,
    ReportSettingsNavigatorParamList,
    RestrictedActionParamList,
    RoomMembersNavigatorParamList,
    ScheduleCallParamList,
    SearchColumnsParamList,
    InsightsDetailsParamList,
    SearchReportActionsParamList,
    SearchSavedSearchParamList,
    SettingsNavigatorParamList,
    ShareNavigatorParamList,
    SignInNavigatorParamList,
    SplitDetailsNavigatorParamList,
    TaskDetailsNavigatorParamList,
    TeachersUniteNavigatorParamList,
    TransactionDuplicateNavigatorParamList,
    TravelNavigatorParamList,
    TwoFactorAuthNavigatorParamList,
    WalletStatementNavigatorParamList,
    WorkspaceConfirmationNavigatorParamList,
    WorkspaceDuplicateNavigatorParamList,
    WorkspacesDomainModalNavigatorParamList,
} from '@navigation/types';

import type {Screen} from '@src/SCREENS';
import SCREENS from '@src/SCREENS';
import ObjectUtils from '@src/types/utils/ObjectUtils';
import type ReactComponentModule from '@src/types/utils/ReactComponentModule';

import type {ParamListBase} from '@react-navigation/routers';

import React from 'react';
import {View} from 'react-native';

import lazyScreen from './lazyScreen';
import useModalStackScreenOptions from './useModalStackScreenOptions';

const loadAttachmentModalScreen = () => require<ReactComponentModule>('../../../../pages/media/AttachmentModalScreen').default;

type Screens = Partial<Record<Screen, () => React.ComponentType>>;

const OPTIONS_PER_SCREEN: Partial<Record<Screen, PlatformStackNavigationOptions>> = {
    [SCREENS.SETTINGS.MERGE_ACCOUNTS.MERGE_RESULT]: {
        animationTypeForReplace: 'push',
    },
    // Opened via forceReplace from the personal card upgrade page, so it needs a forward (push) transition instead of the default reversed (pop) one.
    [SCREENS.SETTINGS.WALLET.PERSONAL_CARD_ADD_NEW]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_AGREEMENTS]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_SIGN]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.REIMBURSEMENT_ACCOUNT_USD]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.REIMBURSEMENT_ACCOUNT_NON_USD]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.REIMBURSEMENT_ACCOUNT_ABA_WITHDRAWAL]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.TRANSACTION_HOLD_REASON_SEARCH]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.SEARCH_CHANGE_WORKSPACE_RHP]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.TRANSACTIONS_CHANGE_REPORT_SEARCH_RHP]: {
        animation: Animations.NONE,
    },
    [SCREENS.SEARCH.MERGE_REPORTS_SEARCH_RHP]: {
        animation: Animations.NONE,
    },
    [SCREENS.TRAVEL.DYNAMIC_VERIFY_ACCOUNT]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.MULTIFACTOR_AUTHENTICATION.REVOKE]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_IMPORTED]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY_ACCOUNT]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_SUCCESS]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.TWO_FACTOR_AUTH.ENABLED]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.TWO_FACTOR_AUTH.SUCCESS]: {
        animationTypeForReplace: 'push',
    },
    [SCREENS.WORKSPACES_DOMAIN_ALREADY_EXISTS]: {
        animationTypeForReplace: 'push',
    },
};

const optionsPerScreen: Partial<Record<string, PlatformStackNavigationOptions>> = OPTIONS_PER_SCREEN;

/**
 * Create a modal stack navigator with an array of sub-screens.
 *
 * @param screens key/value pairs where the key is the name of the screen and the value is a function that returns the lazy-loaded component
 */
function createModalStackNavigator<ParamList extends ParamListBase>(screens: Screens): React.ComponentType {
    const ModalStackNavigator = createPlatformStackNavigator<ParamList>();

    function ModalStack() {
        const styles = useThemeStyles();
        const screenOptions = useModalStackScreenOptions();

        // We have to use the isSmallScreenWidth instead of shouldUseNarrow layout, because we want to have information about screen width without the context of side modal.
        // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
        const {isSmallScreenWidth} = useResponsiveLayout();

        const getScreenOptions: typeof screenOptions = ({route: optionRoute}) => {
            // Extend common options if they are defined for the screen.
            const screenOverride = optionsPerScreen[optionRoute.name];
            if (screenOverride) {
                return {...screenOptions({route: optionRoute}), ...screenOverride};
            }
            return screenOptions({route: optionRoute});
        };

        return (
            // This container is necessary to hide card translation during transition. Without it the user would see un-clipped cards.
            <View
                style={[styles.modalStackNavigatorContainer, styles.modalStackNavigatorContainerWidth(isSmallScreenWidth)]}
                accessibilityViewIsModal={isSmallScreenWidth}
                aria-modal={isSmallScreenWidth || undefined}
                role={isSmallScreenWidth ? 'dialog' : undefined}
            >
                <ModalStackNavigator.Navigator>
                    {ObjectUtils.typedEntries(screens).map(([name, getComponent]) => {
                        if (getComponent === undefined) {
                            throw new Error(`Missing lazy component loader for modal screen ${name}`);
                        }
                        return (
                            <ModalStackNavigator.Screen
                                key={name}
                                name={name}
                                getComponent={getComponent}
                                // For some reason, screenOptions is not working with function as options so we have to pass it to every screen.
                                options={getScreenOptions}
                            />
                        );
                    })}
                </ModalStackNavigator.Navigator>
            </View>
        );
    }

    return ModalStack;
}

const MoneyRequestModalStackNavigator = createModalStackNavigator<MoneyRequestNavigatorParamList>({
    [SCREENS.MONEY_REQUEST.START]: () => require<ReactComponentModule>('../../../../pages/iou/request/IOURequestRedirectToStartPage').default,
    [SCREENS.MONEY_REQUEST.CREATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/IOURequestStartPage').default,
    [SCREENS.MONEY_REQUEST.STEP_CONFIRMATION]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepConfirmation').default,
    [SCREENS.MONEY_REQUEST.STEP_AMOUNT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepAmount').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAX_AMOUNT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepTaxAmountPage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAX_RATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepTaxRatePage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_CATEGORY]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepCategory').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_CATEGORY_CREATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepCategoryCreate').default,
    [SCREENS.MONEY_REQUEST.STEP_VENDOR]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepVendor').default,
    [SCREENS.MONEY_REQUEST.STEP_REUSE_ROUTE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepReuseRoute').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepDate').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESCRIPTION]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepDescription').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepDistance').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_RATE]: () => require<ReactComponentModule>('@pages/iou/request/step/DynamicIOURequestStepDistanceRate').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_MERCHANT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepMerchant').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_PARTICIPANTS]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepParticipants').default,
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_ROOT]: () => require<ReactComponentModule>('../../../../pages/workspace/categories/WorkspaceCategoriesPage').default,
    [SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_ROOT]: () => require<ReactComponentModule>('../../../../pages/workspace/tags/WorkspaceTagsPage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_EDIT_REPORT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestEditReport').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SCAN]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepScan').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAG]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepTag').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_WAYPOINT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepWaypoint').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SEND_FROM]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepSendFrom').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_REPORT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepReport').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_COMPANY_INFO]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepCompanyInfo').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_HOLD_REASON]: () => require<ReactComponentModule>('../../../../pages/iou/DynamicHoldReasonPage').default,
    [SCREENS.MONEY_REQUEST.REJECT]: () => require<ReactComponentModule>('../../../../pages/iou/RejectReasonPage').default,
    [SCREENS.MONEY_REQUEST.REPORT_REJECT]: () => require<ReactComponentModule>('../../../../pages/RejectExpenseReportPage').default,
    [SCREENS.IOU_SEND.ADD_DEBIT_CARD]: () => require<ReactComponentModule>('../../../../pages/settings/Wallet/AddDebitCardPage').default,
    [SCREENS.IOU_SEND.ENABLE_PAYMENTS]: () => require<ReactComponentModule>('../../../../pages/EnablePayments/Pay/EnablePaymentsPage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepAttendees').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ACCOUNTANT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepAccountant').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_UPGRADE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepUpgrade').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepDestination').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TIME_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepTime').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SUBRATE_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepSubrate').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_RECEIPT_VIEW]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepScan/DynamicReceiptView').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_ADD_RECEIPT_PAGE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepScan/AddReceiptPage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE]: () => require<ReactComponentModule>('../../../../pages/iou/DynamicSplitExpensePage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH]: () => require<ReactComponentModule>('../../../../pages/iou/DynamicSplitExpensePage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE]: () => require<ReactComponentModule>('../../../../pages/iou/DynamicSplitExpenseCreateDateRangePage').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/DynamicSplitExpenseEditPage').default,
    [SCREENS.MONEY_REQUEST.DISTANCE_CREATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/DistanceRequestStartPage').default,
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_MAP]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepDistanceMap').default,
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/DynamicIOURequestStepDistanceManual').default,
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_GPS]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepDistanceGPS').default,
    [SCREENS.MONEY_REQUEST.GPS_TRIP_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepGPSTripEdit').default,
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_ODOMETER]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepDistanceOdometer').default,
    [SCREENS.MONEY_REQUEST.ODOMETER_IMAGE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepOdometerImage').default,
    [SCREENS.SET_DEFAULT_WORKSPACE]: () => require<ReactComponentModule>('../../../../pages/SetDefaultWorkspacePage').default,
    [SCREENS.MONEY_REQUEST.STEP_TIME_RATE]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepTimeRate').default,
    [SCREENS.MONEY_REQUEST.STEP_HOURS]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepHours').default,
    [SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT]: () => require<ReactComponentModule>('../../../../pages/iou/request/step/IOURequestStepHours').default,
});

const TravelModalStackNavigator = createModalStackNavigator<TravelNavigatorParamList>({
    [SCREENS.TRAVEL.MY_TRIPS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/MyTripsPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/MyTripsPage'),
    ),
    [SCREENS.TRAVEL.TRAVEL_DOT_LINK_WEB_VIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/TravelDotLinkWebview'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/TravelDotLinkWebview'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_UPGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicTravelUpgrade'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicTravelUpgrade'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_TRIP_SUMMARY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicTripSummaryPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicTripSummaryPage'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_TRIP_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicTripDetailsPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicTripDetailsPage'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_DOMAIN_PERMISSION_INFO]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicDomainPermissionInfoPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicDomainPermissionInfoPage'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_PUBLIC_DOMAIN_ERROR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicPublicDomainErrorPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicPublicDomainErrorPage'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_WORKSPACE_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicWorkspaceConfirmationForTravelPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicWorkspaceConfirmationForTravelPage'),
    ),
    [SCREENS.TRAVEL.DYNAMIC_VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/DynamicVerifyAccountPage'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/DynamicVerifyAccountPage'),
    ),
    [SCREENS.TRAVEL.ENABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-travel" */ '../../../../pages/Travel/EnableTravel'),
        'rhp-travel',
        () => require.resolveWeak('../../../../pages/Travel/EnableTravel'),
    ),
});

const SplitDetailsModalStackNavigator = createModalStackNavigator<SplitDetailsNavigatorParamList>({
    [SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-split-details" */ '../../../../pages/iou/DynamicSplitBillDetailsPage'),
        'rhp-split-details',
        () => require.resolveWeak('../../../../pages/iou/DynamicSplitBillDetailsPage'),
    ),
});

const ProfileModalStackNavigator = createModalStackNavigator<ProfileNavigatorParamList>({
    [SCREENS.DYNAMIC_PROFILE]: () => require<ReactComponentModule>('../../../../pages/ProfilePage').default,
});

const NewReportWorkspaceSelectionModalStackNavigator = createModalStackNavigator<NewReportWorkspaceSelectionNavigatorParamList>({
    [SCREENS.NEW_REPORT_WORKSPACE_SELECTION.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-report-workspace-selection" */ '../../../../pages/DynamicNewReportWorkspaceSelectionPage'),
        'rhp-new-report-workspace-selection',
        () => require.resolveWeak('../../../../pages/DynamicNewReportWorkspaceSelectionPage'),
    ),
});

const ReportDetailsModalStackNavigator = createModalStackNavigator<ReportDetailsNavigatorParamList>({
    [SCREENS.REPORT_DETAILS.DYNAMIC_ROOT]: () => require<ReactComponentModule>('../../../../pages/DynamicReportDetailsPage').default,
    [SCREENS.REPORT_DETAILS.DYNAMIC_SHARE_CODE]: () => require<ReactComponentModule>('../../../../pages/inbox/report/DynamicReportDetailsShareCodePage').default,
    [SCREENS.REPORT_DETAILS.DYNAMIC_EXPORT]: () => require<ReactComponentModule>('../../../../pages/inbox/report/DynamicReportDetailsExportPage').default,
    [SCREENS.REPORT_DETAILS.DYNAMIC_SHARE_REPORT]: () => require<ReactComponentModule>('../../../../pages/inbox/report/DynamicReportDetailsShareReportPage').default,
});

const ReportCardActivateStackNavigator = createModalStackNavigator<ReportCardActivateNavigatorParamList>({
    [SCREENS.REPORT_CARD_ACTIVATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-card-activate" */ '../../../../pages/inbox/report/ActivatePhysicalCardPage'),
        'rhp-report-card-activate',
        () => require.resolveWeak('../../../../pages/inbox/report/ActivatePhysicalCardPage'),
    ),
});

const ReportChangeWorkspaceModalStackNavigator = createModalStackNavigator<ReportChangeWorkspaceNavigatorParamList>({
    [SCREENS.REPORT_CHANGE_WORKSPACE.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-change-workspace" */ '../../../../pages/DynamicReportChangeWorkspacePage'),
        'rhp-report-change-workspace',
        () => require.resolveWeak('../../../../pages/DynamicReportChangeWorkspacePage'),
    ),
});

const ReportChangeApproverModalStackNavigator = createModalStackNavigator<ReportChangeApproverParamList>({
    [SCREENS.REPORT_CHANGE_APPROVER.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-change-approver" */ '../../../../pages/DynamicReportChangeApproverPage'),
        'rhp-report-change-approver',
        () => require.resolveWeak('../../../../pages/DynamicReportChangeApproverPage'),
    ),
    [SCREENS.REPORT_CHANGE_APPROVER.ADD_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-change-approver" */ '../../../../pages/ReportAddApproverPage'),
        'rhp-report-change-approver',
        () => require.resolveWeak('../../../../pages/ReportAddApproverPage'),
    ),
    [SCREENS.REPORT_CHANGE_APPROVER.REASSIGN_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-change-approver" */ '../../../../pages/ReportReassignApproverPage'),
        'rhp-report-change-approver',
        () => require.resolveWeak('../../../../pages/ReportReassignApproverPage'),
    ),
});

const ReportSettingsModalStackNavigator = createModalStackNavigator<ReportSettingsNavigatorParamList>({
    [SCREENS.REPORT_SETTINGS.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/DynamicReportSettingsPage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/DynamicReportSettingsPage'),
    ),
    [SCREENS.REPORT_SETTINGS.DYNAMIC_NOTIFICATION_PREFERENCES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/DynamicNotificationPreferencePage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/DynamicNotificationPreferencePage'),
    ),
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/DynamicNamePage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/DynamicNamePage'),
    ),
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_WRITE_CAPABILITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/DynamicWriteCapabilityPage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/DynamicWriteCapabilityPage'),
    ),
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_VISIBILITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/DynamicVisibilityPage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/DynamicVisibilityPage'),
    ),
    [SCREENS.REPORT_SETTINGS.COLUMNS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-settings" */ '../../../../pages/settings/Report/ReportDetailsColumnsPage'),
        'rhp-report-settings',
        () => require.resolveWeak('../../../../pages/settings/Report/ReportDetailsColumnsPage'),
    ),
});

const WorkspaceConfirmationModalStackNavigator = createModalStackNavigator<WorkspaceConfirmationNavigatorParamList>({
    [SCREENS.WORKSPACE_CONFIRMATION.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-confirmation" */ '../../../../pages/workspace/DynamicWorkspaceConfirmationPage'),
        'rhp-workspace-confirmation',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceConfirmationPage'),
    ),
    [SCREENS.WORKSPACE_CONFIRMATION.OWNER_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-confirmation" */ '../../../../pages/workspace/WorkspaceConfirmationOwnerSelectorPage'),
        'rhp-workspace-confirmation',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceConfirmationOwnerSelectorPage'),
    ),
    [SCREENS.WORKSPACE_CONFIRMATION.SUCCESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-confirmation" */ '../../../../pages/workspace/WorkspaceConfirmationSuccessPage'),
        'rhp-workspace-confirmation',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceConfirmationSuccessPage'),
    ),
    [SCREENS.WORKSPACE_CONFIRMATION.PLAN_TYPE_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-confirmation" */ '../../../../pages/workspace/DynamicWorkspacePlanTypeSelectionPage'),
        'rhp-workspace-confirmation',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspacePlanTypeSelectionPage'),
    ),
    [SCREENS.CURRENCY.DYNAMIC_SELECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-confirmation" */ '../../../../pages/DynamicWorkspaceCurrencySelectionPage'),
        'rhp-workspace-confirmation',
        () => require.resolveWeak('../../../../pages/DynamicWorkspaceCurrencySelectionPage'),
    ),
});

const WorkspaceDuplicateModalStackNavigator = createModalStackNavigator<WorkspaceDuplicateNavigatorParamList>({
    [SCREENS.WORKSPACE_DUPLICATE.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-duplicate" */ '../../../../pages/workspace/duplicate/WorkspaceDuplicatePage'),
        'rhp-workspace-duplicate',
        () => require.resolveWeak('../../../../pages/workspace/duplicate/WorkspaceDuplicatePage'),
    ),
    [SCREENS.WORKSPACE_DUPLICATE.SELECT_FEATURES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspace-duplicate" */ '../../../../pages/workspace/duplicate/WorkspaceDuplicateSelectFeaturesPage'),
        'rhp-workspace-duplicate',
        () => require.resolveWeak('../../../../pages/workspace/duplicate/WorkspaceDuplicateSelectFeaturesPage'),
    ),
});

const PolicyCopySettingsModalStackNavigator = createModalStackNavigator<PolicyCopySettingsNavigatorParamList>({
    [SCREENS.POLICY_COPY_SETTINGS.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-policy-copy-settings" */ '../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsSelectWorkspacesPage'),
        'rhp-policy-copy-settings',
        () => require.resolveWeak('../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsSelectWorkspacesPage'),
    ),
    [SCREENS.POLICY_COPY_SETTINGS.SELECT_FEATURES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-policy-copy-settings" */ '../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsSelectFeaturesPage'),
        'rhp-policy-copy-settings',
        () => require.resolveWeak('../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsSelectFeaturesPage'),
    ),
    [SCREENS.POLICY_COPY_SETTINGS.UPGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-policy-copy-settings" */ '../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsUpgradePage'),
        'rhp-policy-copy-settings',
        () => require.resolveWeak('../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsUpgradePage'),
    ),
    [SCREENS.POLICY_COPY_SETTINGS.CONFIRM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-policy-copy-settings" */ '../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsConfirmPage'),
        'rhp-policy-copy-settings',
        () => require.resolveWeak('../../../../pages/workspace/copyPolicySettings/CopyPolicySettingsConfirmPage'),
    ),
});

const TaskModalStackNavigator = createModalStackNavigator<TaskDetailsNavigatorParamList>({
    [SCREENS.DYNAMIC_TASK_TITLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-task" */ '../../../../pages/tasks/TaskTitlePage'),
        'rhp-task',
        () => require.resolveWeak('../../../../pages/tasks/TaskTitlePage'),
    ),
    [SCREENS.DYNAMIC_TASK_ASSIGNEE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-task" */ '../../../../pages/tasks/DynamicTaskAssigneeSelectorModal'),
        'rhp-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicTaskAssigneeSelectorModal'),
    ),
});

const ReportDescriptionModalStackNavigator = createModalStackNavigator<ReportDescriptionNavigatorParamList>({
    [SCREENS.DYNAMIC_REPORT_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-description" */ '../../../../pages/ReportDescriptionPage'),
        'rhp-report-description',
        () => require.resolveWeak('../../../../pages/ReportDescriptionPage'),
    ),
});

const ReportHistoryModalStackNavigator = createModalStackNavigator<ReportHistoryNavigatorParamList>({
    [SCREENS.DYNAMIC_REPORT_HISTORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-history" */ '../../../../pages/ReportHistoryPage'),
        'rhp-report-history',
        () => require.resolveWeak('../../../../pages/ReportHistoryPage'),
    ),
});

const ChronosScheduleOOOModalStackNavigator = createModalStackNavigator<ChronosScheduleOOONavigatorParamList>({
    [SCREENS.CHRONOS_SCHEDULE_OOO_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-chronos-schedule-o-o-o" */ '../../../../pages/ChronosScheduleOOOPage'),
        'rhp-chronos-schedule-o-o-o',
        () => require.resolveWeak('../../../../pages/ChronosScheduleOOOPage'),
    ),
});

const CategoriesModalStackNavigator = createModalStackNavigator({
    [SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/DynamicCreateCategoryPage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCreateCategoryPage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/DynamicEditCategoryPage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicEditCategoryPage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.DYNAMIC_SETTINGS_CATEGORY_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/CategorySettingsPage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategorySettingsPage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/ImportCategoriesPage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/ImportCategoriesPage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/ImportedCategoriesPage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/ImportedCategoriesPage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORY_PAYROLL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/CategoryPayrollCodePage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategoryPayrollCodePage'),
    ),
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORY_GL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-categories" */ '../../../../pages/workspace/categories/CategoryGLCodePage'),
        'rhp-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategoryGLCodePage'),
    ),
});

const TagsModalStackNavigator = createModalStackNavigator({
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAGS_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicWorkspaceEditTagsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicWorkspaceEditTagsPage'),
    ),
    [SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/ImportTagsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportTagsPage'),
    ),
    [SCREENS.WORKSPACE.TAGS_IMPORT_OPTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/ImportTagsOptionsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportTagsOptionsPage'),
    ),
    [SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/ImportedTagsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportedTagsPage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicTagSettingsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagSettingsPage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_LIST_VIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicWorkspaceViewTagsPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicWorkspaceViewTagsPage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/WorkspaceCreateTagPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/WorkspaceCreateTagPage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicEditTagPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicEditTagPage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_GL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicTagGLCodePage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagGLCodePage'),
    ),
    [SCREENS.SETTINGS_TAGS.DYNAMIC_SETTINGS_TAG_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-tags" */ '../../../../pages/workspace/tags/DynamicTagApproverPage'),
        'rhp-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagApproverPage'),
    ),
});

const ExpensifyCardModalStackNavigator = createModalStackNavigator({
    [SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-expensify-card" */ '../../../../pages/workspace/expensifyCard/DynamicWorkspaceExpensifyCardDetailsPage'),
        'rhp-expensify-card',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicWorkspaceExpensifyCardDetailsPage'),
    ),
    [SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-expensify-card" */ '../../../../pages/workspace/expensifyCard/DynamicExpensifyCardNamePage'),
        'rhp-expensify-card',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicExpensifyCardNamePage'),
    ),
    [SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_LIMIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-expensify-card" */ '../../../../pages/workspace/expensifyCard/DynamicExpensifyCardLimitPage'),
        'rhp-expensify-card',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicExpensifyCardLimitPage'),
    ),
    [SCREENS.EXPENSIFY_CARD.DYNAMIC_EXPENSIFY_CARD_LIMIT_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-expensify-card" */ '../../../../pages/workspace/expensifyCard/DynamicExpensifyCardLimitTypePage'),
        'rhp-expensify-card',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicExpensifyCardLimitTypePage'),
    ),
});

const DomainCardModalStackNavigator = createModalStackNavigator({
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_DETAIL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-domain-card" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/index'),
        'rhp-domain-card',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/index'),
    ),
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_REPORT_FRAUD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-domain-card" */ '../../../../pages/settings/Wallet/ReportVirtualCardFraudPage'),
        'rhp-domain-card',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportVirtualCardFraudPage'),
    ),
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-domain-card" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/ExpensifyCardVerifyAccountPage'),
        'rhp-domain-card',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/ExpensifyCardVerifyAccountPage'),
    ),
});

const ReportParticipantsModalStackNavigator = createModalStackNavigator<ParticipantsNavigatorParamList>({
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-participants" */ '../../../../pages/DynamicReportParticipantsPage'),
        'rhp-report-participants',
        () => require.resolveWeak('../../../../pages/DynamicReportParticipantsPage'),
    ),
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_INVITE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-participants" */ '../../../../pages/DynamicReportParticipantsInvitePage'),
        'rhp-report-participants',
        () => require.resolveWeak('../../../../pages/DynamicReportParticipantsInvitePage'),
    ),
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-participants" */ '../../../../pages/DynamicReportParticipantDetailsPage'),
        'rhp-report-participants',
        () => require.resolveWeak('../../../../pages/DynamicReportParticipantDetailsPage'),
    ),
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-report-participants" */ '../../../../pages/DynamicReportParticipantRoleSelectionPage'),
        'rhp-report-participants',
        () => require.resolveWeak('../../../../pages/DynamicReportParticipantRoleSelectionPage'),
    ),
});

const RoomMembersModalStackNavigator = createModalStackNavigator<RoomMembersNavigatorParamList>({
    [SCREENS.ROOM_MEMBERS.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-room-members" */ '../../../../pages/DynamicRoomMembersPage'),
        'rhp-room-members',
        () => require.resolveWeak('../../../../pages/DynamicRoomMembersPage'),
    ),
    [SCREENS.ROOM_MEMBERS.DYNAMIC_INVITE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-room-members" */ '../../../../pages/DynamicRoomInvitePage'),
        'rhp-room-members',
        () => require.resolveWeak('../../../../pages/DynamicRoomInvitePage'),
    ),
    [SCREENS.ROOM_MEMBERS.DYNAMIC_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-room-members" */ '../../../../pages/DynamicRoomMemberDetailsPage'),
        'rhp-room-members',
        () => require.resolveWeak('../../../../pages/DynamicRoomMemberDetailsPage'),
    ),
});

const NewChatModalStackNavigator = createModalStackNavigator<NewChatNavigatorParamList>({
    [SCREENS.NEW_CHAT.ROOT]: () => require<ReactComponentModule>('../../../../pages/NewChatSelectorPage').default,
    [SCREENS.NEW_CHAT.NEW_CHAT_CONFIRM]: () => require<ReactComponentModule>('../../../../pages/NewChatConfirmPage').default,
    [SCREENS.NEW_CHAT.NEW_CHAT_EDIT_NAME]: () => require<ReactComponentModule>('../../../../pages/GroupChatNameEditPage').default,
});

const NewTaskModalStackNavigator = createModalStackNavigator<NewTaskNavigatorParamList>({
    [SCREENS.NEW_TASK.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicNewTaskPage'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicNewTaskPage'),
    ),
    [SCREENS.NEW_TASK.DYNAMIC_TASK_ASSIGNEE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicTaskAssigneeSelectorModal'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicTaskAssigneeSelectorModal'),
    ),
    [SCREENS.NEW_TASK.DYNAMIC_TASK_SHARE_DESTINATION_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicTaskShareDestinationSelectorModal'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicTaskShareDestinationSelectorModal'),
    ),
    [SCREENS.NEW_TASK.DYNAMIC_TASK_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicNewTaskDetailsPage'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicNewTaskDetailsPage'),
    ),
    [SCREENS.NEW_TASK.DYNAMIC_TASK_TITLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicNewTaskTitlePage'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicNewTaskTitlePage'),
    ),
    [SCREENS.NEW_TASK.DYNAMIC_TASK_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-task" */ '../../../../pages/tasks/DynamicNewTaskDescriptionPage'),
        'rhp-new-task',
        () => require.resolveWeak('../../../../pages/tasks/DynamicNewTaskDescriptionPage'),
    ),
});

const NewTeachersUniteNavigator = createModalStackNavigator<TeachersUniteNavigatorParamList>({
    [SCREENS.SAVE_THE_WORLD.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-teachers-unite" */ '../../../../pages/TeachersUnite/SaveTheWorldPage'),
        'rhp-new-teachers-unite',
        () => require.resolveWeak('../../../../pages/TeachersUnite/SaveTheWorldPage'),
    ),
    [SCREENS.I_KNOW_A_TEACHER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-teachers-unite" */ '../../../../pages/TeachersUnite/KnowATeacherPage'),
        'rhp-new-teachers-unite',
        () => require.resolveWeak('../../../../pages/TeachersUnite/KnowATeacherPage'),
    ),
    [SCREENS.I_AM_A_TEACHER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-new-teachers-unite" */ '../../../../pages/TeachersUnite/ImTeacherPage'),
        'rhp-new-teachers-unite',
        () => require.resolveWeak('../../../../pages/TeachersUnite/ImTeacherPage'),
    ),
});

const SettingsModalStackNavigator = createModalStackNavigator<SettingsNavigatorParamList>({
    [SCREENS.SETTINGS.DYNAMIC_VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-misc" */ '../../../../pages/settings/DynamicVerifyAccountPage'),
        'rhp-settings-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/DynamicVerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_ADD_BANK_ACCOUNT_VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/DynamicAddBankAccountVerifyAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/DynamicAddBankAccountVerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.SHARE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ShareCodePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ShareCodePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.PRONOUNS]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PronounsPage'),
            'rhp-settings-settings-profile',
            () => require.resolveWeak('../../../../pages/settings/Profile/PronounsPage'),
        ),
    ),
    [SCREENS.SETTINGS.PROFILE.DISPLAY_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/DisplayNamePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/DisplayNamePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.TIMEZONE]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/TimezoneInitialPage'),
            'rhp-settings-settings-profile',
            () => require.resolveWeak('../../../../pages/settings/Profile/TimezoneInitialPage'),
        ),
    ),
    [SCREENS.SETTINGS.PROFILE.TIMEZONE_SELECT]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/TimezoneSelectPage'),
            'rhp-settings-settings-profile',
            () => require.resolveWeak('../../../../pages/settings/Profile/TimezoneSelectPage'),
        ),
    ),
    [SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.PRIVATE_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsConfirmValidateCodePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/PersonalDetails/PrivatePersonalDetailsConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_ADDRESS_COUNTRY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PersonalDetails/DynamicCountrySelectionPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/PersonalDetails/DynamicCountrySelectionPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_ADDRESS_STATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PersonalDetails/DynamicStateSelectionPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/PersonalDetails/DynamicStateSelectionPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.AVATAR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Avatar/AvatarPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Avatar/AvatarPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_CONTACT_METHODS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/DynamicContactMethodsPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/DynamicContactMethodsPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_CONTACT_METHOD_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/DynamicContactMethodDetailsPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/DynamicContactMethodDetailsPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_USE_CONTACT_METHOD_FOR_ALERTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/DynamicUseContactMethodForAlertsPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/DynamicUseContactMethodForAlertsPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_NEW_CONTACT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/DynamicNewContactMethodPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/DynamicNewContactMethodPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.DYNAMIC_NEW_CONTACT_METHOD_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/DynamicNewContactMethodConfirmValidateCodePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/DynamicNewContactMethodConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.CONTACT_METHOD_SET_DEFAULT_CONFIRM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/Contacts/SetDefaultContactMethodConfirmValidateCodePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/Contacts/SetDefaultContactMethodConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.PREFERENCES.PRIORITY_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-preferences" */ '../../../../pages/settings/Preferences/PriorityModePage'),
        'rhp-settings-settings-preferences',
        () => require.resolveWeak('../../../../pages/settings/Preferences/PriorityModePage'),
    ),
    [SCREENS.WORKSPACE.CONNECTIONS_ACCOUNTING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-connections" */ '../../../../pages/workspace/connections/ConnectionsAccountingPage'),
        'rhp-settings-workspace-connections',
        () => require.resolveWeak('../../../../pages/workspace/connections/ConnectionsAccountingPage'),
    ),
    [SCREENS.WORKSPACE.CONNECTIONS_HR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-connections" */ '../../../../pages/workspace/connections/ConnectionsHRPage'),
        'rhp-settings-workspace-connections',
        () => require.resolveWeak('../../../../pages/workspace/connections/ConnectionsHRPage'),
    ),
    [SCREENS.WORKSPACE.CONNECTIONS_RECRUITING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-connections" */ '../../../../pages/workspace/connections/ConnectionsRecruitingPage'),
        'rhp-settings-workspace-connections',
        () => require.resolveWeak('../../../../pages/workspace/connections/ConnectionsRecruitingPage'),
    ),
    [SCREENS.WORKSPACE.CONNECTIONS_RECEIPT_PARTNERS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-connections" */ '../../../../pages/workspace/connections/ConnectionsReceiptPartnersPage'),
        'rhp-settings-workspace-connections',
        () => require.resolveWeak('../../../../pages/workspace/connections/ConnectionsReceiptPartnersPage'),
    ),
    [SCREENS.SETTINGS.PREFERENCES.LANGUAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-preferences" */ '../../../../pages/settings/Preferences/LanguagePage'),
        'rhp-settings-settings-preferences',
        () => require.resolveWeak('../../../../pages/settings/Preferences/LanguagePage'),
    ),
    [SCREENS.SETTINGS.PREFERENCES.THEME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-preferences" */ '../../../../pages/settings/Preferences/ThemePage'),
        'rhp-settings-settings-preferences',
        () => require.resolveWeak('../../../../pages/settings/Preferences/ThemePage'),
    ),
    [SCREENS.SETTINGS.TROUBLESHOOT_SERVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/settings/Troubleshoot/ServerPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/Troubleshoot/ServerPage'),
    ),
    [SCREENS.SETTINGS.PREFERENCES.PAYMENT_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-preferences" */ '../../../../pages/settings/Preferences/PaymentCurrencyPage'),
        'rhp-settings-settings-preferences',
        () => require.resolveWeak('../../../../pages/settings/Preferences/PaymentCurrencyPage'),
    ),
    [SCREENS.SETTINGS.PREFERENCES.HOME_ADDRESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/PersonalDetails/PersonalAddressPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/PersonalDetails/PersonalAddressPage'),
    ),
    [SCREENS.SETTINGS.DEVICE_MANAGEMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/DeviceManagementPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/DeviceManagementPage'),
    ),
    [SCREENS.SETTINGS.CLOSE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/CloseAccount/CloseAccountPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/CloseAccount/CloseAccountPage'),
    ),
    [SCREENS.SETTINGS.CLOSE_ACCOUNT_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/CloseAccount/CloseAccountValidateCodePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/CloseAccount/CloseAccountValidateCodePage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/index'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/index'),
    ),
    [SCREENS.SETTINGS.WALLET.EXPENSIFY_CARD_SPEND_RULES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/WalletExpensifyCardSpendRulesPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/WalletExpensifyCardSpendRulesPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_DOMAIN_CARD_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/ExpensifyCardVerifyAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/ExpensifyCardVerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_PERSONAL_CARD_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCardDetailsPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCardDetailsPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_PERSONAL_CARD_EDIT_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCardEditNamePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCardEditNamePage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_PERSONAL_CARD_EDIT_TRANSACTION_START_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCardEditTransactionStartDatePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCardEditTransactionStartDatePage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_REPORT_VIRTUAL_CARD_FRAUD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ReportVirtualCardFraudPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportVirtualCardFraudPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_REPORT_VIRTUAL_CARD_FRAUD_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ReportVirtualCardFraudVerifyAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportVirtualCardFraudVerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_REPORT_VIRTUAL_CARD_FRAUD_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ReportVirtualCardFraudConfirmationPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportVirtualCardFraudConfirmationPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_CARD_ACTIVATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ActivatePhysicalCardPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ActivatePhysicalCardPage'),
    ),
    [SCREENS.SETTINGS.WALLET.CARD_ADD_TO_DIGITAL_WALLET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/AddCardToDigitalWalletPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/AddCardToDigitalWalletPage'),
    ),
    [SCREENS.SETTINGS.WALLET.CARD_ADDED_TO_WALLET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/CardAddedToWalletPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/CardAddedToWalletPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_CARD_CHANGE_PIN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/ChangePINPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/ChangePINPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_CARD_CHANGE_PIN_ATM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ExpensifyCardPage/ChangePINAtATMPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ExpensifyCardPage/ChangePINAtATMPage'),
    ),
    [SCREENS.SETTINGS.WALLET.TRANSFER_BALANCE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/TransferBalancePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/TransferBalancePage'),
    ),
    [SCREENS.SETTINGS.WALLET.CHOOSE_TRANSFER_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ChooseTransferAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ChooseTransferAccountPage'),
    ),
    [SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ImportTransactionsPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ImportTransactionsPage'),
    ),
    [SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_CARD_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ImportTransactionsCardNamePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ImportTransactionsCardNamePage'),
    ),
    [SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ImportTransactionsCurrencyPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ImportTransactionsCurrencyPage'),
    ),
    [SCREENS.SETTINGS.WALLET.IMPORT_TRANSACTIONS_SPREADSHEET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ImportTransactionsSpreadsheetPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ImportTransactionsSpreadsheetPage'),
    ),
    [SCREENS.SETTINGS.WALLET.TRANSACTIONS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/TransactionsImportedPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/TransactionsImportedPage'),
    ),
    [SCREENS.SETTINGS.WALLET.ENABLE_PAYMENTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/EnablePayments/Wallet/EnablePayments'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/EnablePayments/Wallet/EnablePayments'),
    ),
    [SCREENS.SETTINGS.WALLET.ENABLE_PAYMENTS_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/EnablePayments/shared/WalletConfirmValidateCodePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/EnablePayments/shared/WalletConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_PAYMENTS_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/EnablePayments/shared/WalletConfirmValidateCodePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/EnablePayments/shared/WalletConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.WALLET.UNSHARE_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/UnshareBankAccount/UnshareBankAccount'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/UnshareBankAccount/UnshareBankAccount'),
    ),
    [SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsBusinessPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsBusinessPage'),
    ),
    [SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_AGREEMENTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsAgreementsPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsAgreementsPage'),
    ),
    [SCREENS.SETTINGS.WALLET.ENABLE_GLOBAL_REIMBURSEMENTS_SIGN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsSignPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsSignPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_BUSINESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsBusinessPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsBusinessPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_AGREEMENTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsAgreementsPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsAgreementsPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_ENABLE_GLOBAL_REIMBURSEMENTS_SIGN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsSignPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/EnableGlobalReimbursementsSignPage'),
    ),
    [SCREENS.SETTINGS.WALLET.SHARE_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ShareBankAccount/ShareBankAccount'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ShareBankAccount/ShareBankAccount'),
    ),
    [SCREENS.SETTINGS.WALLET.EDIT_BANK_ACCOUNT_NICKNAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EditBankAccountNicknamePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EditBankAccountNicknamePage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_GLOBAL_REIMBURSEMENTS_INTRO]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/WiseGlobalReimbursementsIntroPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/WiseGlobalReimbursementsIntroPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_BUSINESS_ONBOARDING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseBusinessOnboardingPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseBusinessOnboardingPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ACCEPT_TERMS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseAcceptTermsPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseAcceptTermsPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_KYC_REVIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseKYCReviewPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseKYCReviewPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_WISE_ONBOARDING_STATUS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatusPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/EnableGlobalReimbursements/Wise/WiseOnboardingStatusPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_BANK_ACCOUNT_LINK_PLAID]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/LinkPlaidToBankAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/LinkPlaidToBankAccountPage'),
    ),
    [SCREENS.SETTINGS.WALLET.TRAVEL_CVV]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/TravelCVVPage/TravelCVVPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/TravelCVVPage/TravelCVVPage'),
    ),
    [SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/TravelCVVPage/TravelCVVVerifyAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/TravelCVVPage/TravelCVVVerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.WALLET.DYNAMIC_PERSONAL_CARD_FIX_CONNECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '@pages/settings/Wallet/PersonalCards/FixPersonalCardConnectionPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('@pages/settings/Wallet/PersonalCards/FixPersonalCardConnectionPage'),
    ),
    [SCREENS.SETTINGS.WALLET.PERSONAL_CARD_ADD_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCards/AddNewCardPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCards/AddNewCardPage'),
    ),
    [SCREENS.SETTINGS.WALLET.PERSONAL_CARD_WARNING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCards/PersonalCardWarning'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCards/PersonalCardWarning'),
    ),
    [SCREENS.SETTINGS.WALLET.PERSONAL_CARD_UPGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/PersonalCards/upgrade/PersonalCardUpgradePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/PersonalCards/upgrade/PersonalCardUpgradePage'),
    ),
    [SCREENS.SETTINGS.ADD_DEBIT_CARD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/AddDebitCardPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/AddDebitCardPage'),
    ),
    [SCREENS.SETTINGS.ADD_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/InternationalDepositAccount'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/InternationalDepositAccount'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_COLLECT_DEPOSIT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/CollectDepositAccount'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/CollectDepositAccount'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_ADD_US_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/AddPersonalBankAccountPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/AddPersonalBankAccountPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_ADD_US_BANK_ACCOUNT_ENTRY_POINT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/InternationalDepositAccount/subPages/AccountFlowEntryPoint'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/InternationalDepositAccount/subPages/AccountFlowEntryPoint'),
    ),
    [SCREENS.SETTINGS.UPDATE_PERSONAL_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/UpdatePersonalBankAccountPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/UpdatePersonalBankAccountPage'),
    ),
    [SCREENS.SETTINGS.BANK_ACCOUNT_PURPOSE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/BankAccountPurposePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/BankAccountPurposePage'),
    ),
    [SCREENS.SETTINGS.ADD_ABA_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ABADepositAccount'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ABADepositAccount'),
    ),
    [SCREENS.SETTINGS.RULES.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/ExpenseRulesPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/ExpenseRulesPage'),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_NEW]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/DynamicNewAgentPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/DynamicNewAgentPage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_ADD]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/DynamicAddAgentPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/DynamicAddAgentPage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_ADD_AVATAR]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/Fields/DynamicAddAgentAvatarPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/Fields/DynamicAddAgentAvatarPage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/DynamicEditAgentPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/DynamicEditAgentPage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_NAME]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/Fields/DynamicEditNamePage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/Fields/DynamicEditNamePage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_PROMPT]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/Fields/DynamicEditPromptPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/Fields/DynamicEditPromptPage'),
        ),
    ),
    [SCREENS.SETTINGS.AGENTS.DYNAMIC_EDIT_AVATAR]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-settings-settings-agents" */ '../../../../pages/settings/Agents/Fields/DynamicEditAgentAvatarPage'),
            'rhp-settings-settings-agents',
            () => require.resolveWeak('../../../../pages/settings/Agents/Fields/DynamicEditAgentAvatarPage'),
        ),
    ),
    [SCREENS.SETTINGS.RULES.ADD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/AddRulePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/AddRulePage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddMerchantPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddMerchantPage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_RENAME_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddRenameMerchantPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddRenameMerchantPage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddCategoryPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddCategoryPage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_TAG]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddTagPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddTagPage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_TAX]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddTaxRatePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddTaxRatePage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddDescriptionPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddDescriptionPage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddReimbursablePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddReimbursablePage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_BILLABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddBillablePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddBillablePage'),
    ),
    [SCREENS.SETTINGS.RULES.ADD_REPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddReportPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddReportPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/EditRulePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/EditRulePage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddMerchantPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddMerchantPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_RENAME_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddRenameMerchantPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddRenameMerchantPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddCategoryPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddCategoryPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_TAG]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddTagPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddTagPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_TAX]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddTaxRatePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddTaxRatePage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddDescriptionPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddDescriptionPage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddReimbursablePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddReimbursablePage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_BILLABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddBillablePage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddBillablePage'),
    ),
    [SCREENS.SETTINGS.RULES.EDIT_REPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-rules" */ '../../../../pages/settings/Rules/Fields/AddReportPage'),
        'rhp-settings-settings-rules',
        () => require.resolveWeak('../../../../pages/settings/Rules/Fields/AddReportPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.STATUS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/StatusPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/StatusPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.STATUS_CLEAR_AFTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/StatusClearAfterPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/StatusClearAfterPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.STATUS_CLEAR_AFTER_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/SetDatePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/SetDatePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.STATUS_CLEAR_AFTER_TIME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/SetTimePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/SetTimePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/VacationDelegateFormPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/VacationDelegateFormPage'),
    ),
    [SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/VacationDelegatePage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/VacationDelegatePage'),
    ),
    [SCREENS.SETTINGS.PROFILE.VACATION_DELEGATE_MISSING_WORKSPACES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-profile" */ '../../../../pages/settings/Profile/CustomStatus/VacationDelegateMissingWorkspacesPage'),
        'rhp-settings-settings-profile',
        () => require.resolveWeak('../../../../pages/settings/Profile/CustomStatus/VacationDelegateMissingWorkspacesPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.SIZE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/SubscriptionSize'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/SubscriptionSize'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.EXPENSIFY_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/ExpensifyCodePage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/ExpensifyCodePage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.PAYMENT_HISTORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/PaymentHistoryPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/PaymentHistoryPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.PAYMENT_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/PaymentHistoryPage/PaymentDetailsPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/PaymentHistoryPage/PaymentDetailsPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.SETTINGS_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/SubscriptionSettings'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/SubscriptionSettings'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.DISABLE_AUTO_RENEW_SURVEY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/DisableAutoRenewSurveyPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/DisableAutoRenewSurveyPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.CANCEL_SUBSCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/CancelSubscriptionPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/CancelSubscriptionPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.DYNAMIC_SUBSCRIPTION_DOWNGRADE_BLOCKED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/SubscriptionPlan/DynamicSubscriptionPlanDowngradeBlockedPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/SubscriptionPlan/DynamicSubscriptionPlanDowngradeBlockedPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/DynamicWorkspaceInvitePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceInvitePage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/ImportMembersPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/ImportMembersPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_CHANGE_OFFICE_LOCATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMembersChangeOfficeLocationPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMembersChangeOfficeLocationPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_CHANGE_WORK_ARRANGEMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMembersChangeWorkArrangementPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMembersChangeWorkArrangementPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/ImportWorkflowsPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/ImportWorkflowsPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/ImportedMembersPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/ImportedMembersPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_IMPORTED_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/ImportedMembersConfirmationPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/ImportedMembersConfirmationPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/ImportedMembersPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/ImportedMembersPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_IMPORTED_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/ImportedMembersConfirmationPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/ImportedMembersConfirmationPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsCreatePage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsCreatePage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsEditPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsEditPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKFLOWS_APPROVALS_EXPENSES_FROM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/DynamicWorkspaceWorkflowsApprovalsExpensesFromPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/DynamicWorkspaceWorkflowsApprovalsExpensesFromPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApproverPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApprovalLimitPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsApprovalLimitPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_FORK]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsForkPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/approvals/WorkspaceWorkflowsApprovalsForkPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/DynamicWorkspaceInviteMessagePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceInviteMessagePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/DynamicWorkspaceInviteMessageRolePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceInviteMessageRolePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_INVITE_MESSAGE_CATEGORY_VISIBILITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/DynamicWorkspaceInviteMessageCategoryVisibilityPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceInviteMessageCategoryVisibilityPage'),
    ),
    [SCREENS.WORKSPACE.INVITE_MESSAGE_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceInviteMessageApproverPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceInviteMessageApproverPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_PAYER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceWorkflowsPayerPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceWorkflowsPayerPage'),
    ),
    [SCREENS.WORKSPACE.NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceNamePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceNamePage'),
    ),
    [SCREENS.WORKSPACE.OFFICE_LOCATION_ADD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOfficeLocationAddPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOfficeLocationAddPage'),
    ),
    [SCREENS.WORKSPACE.OFFICE_LOCATION_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOfficeLocationEditPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOfficeLocationEditPage'),
    ),
    [SCREENS.WORKSPACE.DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewDescriptionPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewDescriptionPage'),
    ),
    [SCREENS.WORKSPACE.CLIENT_ID]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewClientIDPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewClientIDPage'),
    ),
    [SCREENS.WORKSPACE.SHARE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewSharePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewSharePage'),
    ),
    [SCREENS.WORKSPACE.CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewCurrencyPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewCurrencyPage'),
    ),
    [SCREENS.WORKSPACE.TIMEZONE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewTimezonePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewTimezonePage'),
    ),
    [SCREENS.WORKSPACE.CURRENCY_GOVERNMENT_RATE_COUNTRY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewCurrencyGovernmentRateCountryPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewCurrencyGovernmentRateCountryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewCurrencyPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewCurrencyPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_CURRENCY_GOVERNMENT_RATE_COUNTRY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewCurrencyGovernmentRateCountryPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewCurrencyGovernmentRateCountryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/CategorySettingsPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategorySettingsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRED_FIELDS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryRequiredFieldsPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryRequiredFieldsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_RULES_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesNewPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesNewPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_FLAG_FOR_REVIEW_RULE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/AddFlagForReviewRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/AddFlagForReviewRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_FLAG_FOR_REVIEW_RULE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_FLAG_FOR_REVIEW_RULE_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_FIELDS_RULE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/AddRequireFieldsRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/AddRequireFieldsRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_FIELDS_RULE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_TAX_RULE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCategoryTaxRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCategoryTaxRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_TAX_RULE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/EditCategoryTaxRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/EditCategoryTaxRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_OVERVIEW_ADDRESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/WorkspaceOverviewAddressPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/WorkspaceOverviewAddressPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_OVERVIEW_PLAN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '../../../../pages/workspace/DynamicWorkspaceOverviewPlanTypePage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('../../../../pages/workspace/DynamicWorkspaceOverviewPlanTypePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/ImportCategoriesPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/ImportCategoriesPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/ImportedCategoriesPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/ImportedCategoriesPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_DEFAULT_CATEGORY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicDefaultCategorySelectorPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicDefaultCategorySelectorPage'),
    ),
    [SCREENS.WORKSPACE.UPGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/upgrade/WorkspaceUpgradePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/upgrade/WorkspaceUpgradePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_DOWNGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/downgrade/DynamicWorkspaceDowngradePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/downgrade/DynamicWorkspaceDowngradePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_PAY_AND_DOWNGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/downgrade/DynamicPayAndDowngradePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/downgrade/DynamicPayAndDowngradePage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberDetailsPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberDetailsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_MEMBER_DISPLAY_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberDisplayNamePage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberDisplayNamePage'),
    ),
    [SCREENS.WORKSPACE.ROOM_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/rooms/WorkspaceRoomCreatePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/rooms/WorkspaceRoomCreatePage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_DETAILS_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberDetailsRolePage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberDetailsRolePage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_DETAILS_CATEGORY_VISIBILITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberCategoryVisibilityPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberCategoryVisibilityPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_BULK_CATEGORY_VISIBILITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberCategoryVisibilityPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberCategoryVisibilityPage'),
    ),
    [SCREENS.WORKSPACE.MEMBERS_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMembersRolePage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMembersRolePage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_WORK_ARRANGEMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkArrangementPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkArrangementPage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_OFFICE_LOCATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberOfficeLocationPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberOfficeLocationPage'),
    ),
    [SCREENS.WORKSPACE.INVITE_WORK_ARRANGEMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkArrangementPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkArrangementPage'),
    ),
    [SCREENS.WORKSPACE.MEMBER_CUSTOM_FIELD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/WorkspaceMemberCustomFieldPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/WorkspaceMemberCustomFieldPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_CHECK]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '@pages/workspace/members/DynamicWorkspaceOwnerChangeWrapperPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('@pages/workspace/members/DynamicWorkspaceOwnerChangeWrapperPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_SUCCESS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/DynamicWorkspaceOwnerChangeSuccessPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/DynamicWorkspaceOwnerChangeSuccessPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_OWNER_CHANGE_ERROR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/DynamicWorkspaceOwnerChangeErrorPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/DynamicWorkspaceOwnerChangeErrorPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCreateCategoryPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCreateCategoryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicEditCategoryPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicEditCategoryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_PAYROLL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/CategoryPayrollCodePage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategoryPayrollCodePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_GL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/CategoryGLCodePage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/CategoryGLCodePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_VISIBLE_TO]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryVisibleToPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryVisibleToPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORIES_BULK_VISIBLE_TO]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryVisibleToPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryVisibleToPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_FLAG_AMOUNTS_OVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryFlagAmountsOverPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryFlagAmountsOverPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_EXPENSE_LIMIT_TYPE_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicExpenseLimitTypeSelectorPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicExpenseLimitTypeSelectorPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_IMPORTED_MEMBERS_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-members" */ '../../../../pages/workspace/members/DynamicImportedMembersRoleSelectionPage'),
        'rhp-settings-workspace-members',
        () => require.resolveWeak('../../../../pages/workspace/members/DynamicImportedMembersRoleSelectionPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_DESCRIPTION_HINT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryDescriptionHintPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryDescriptionHintPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_RECEIPTS_OVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryRequireReceiptsOverPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryRequireReceiptsOverPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_REQUIRE_ITEMIZED_RECEIPTS_OVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryRequireItemizedReceiptsOverPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryRequireItemizedReceiptsOverPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_CATEGORY_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-categories" */ '../../../../pages/workspace/categories/DynamicCategoryApproverPage'),
        'rhp-settings-workspace-categories',
        () => require.resolveWeak('../../../../pages/workspace/categories/DynamicCategoryApproverPage'),
    ),
    [SCREENS.WORKSPACE.CREATE_DISTANCE_RATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/CreateDistanceRatePage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/CreateDistanceRatePage'),
    ),
    [SCREENS.WORKSPACE.CREATE_DISTANCE_RATE_UPGRADE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/CreateDistanceRatePage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/CreateDistanceRatePage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATES_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRatesSettingsPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRatesSettingsPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATES_UNIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateUnitPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateUnitPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATES_GOVERNMENT_RATE_COUNTRY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateGovernmentRateCountryPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateGovernmentRateCountryPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATES_COMMUTER_EXCLUSIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyCommuterExclusionsPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyCommuterExclusionsPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATES_WORK_ARRANGEMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyWorkArrangementPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyWorkArrangementPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateDetailsPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateDetailsPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateEditPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_NAME_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateNameEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateNameEditPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_TAX_RECLAIMABLE_ON_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateTaxReclaimableEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateTaxReclaimableEditPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_TAX_RATE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateTaxRateEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateTaxRateEditPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_START_DATE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateDateEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateDateEditPage'),
    ),
    [SCREENS.WORKSPACE.DISTANCE_RATE_END_DATE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-distancerates" */ '../../../../pages/workspace/distanceRates/PolicyDistanceRateDateEditPage'),
        'rhp-settings-workspace-distancerates',
        () => require.resolveWeak('../../../../pages/workspace/distanceRates/PolicyDistanceRateDateEditPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAGS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/ImportTagsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportTagsPage'),
    ),
    [SCREENS.WORKSPACE.TAGS_IMPORT_OPTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/ImportTagsOptionsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportTagsOptionsPage'),
    ),
    [SCREENS.WORKSPACE.TAGS_IMPORT_MULTI_LEVEL_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/ImportMultiLevelTagsSettingsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportMultiLevelTagsSettingsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAGS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/ImportedTagsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportedTagsPage'),
    ),
    [SCREENS.WORKSPACE.TAGS_IMPORTED_MULTI_LEVEL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/ImportedMultiLevelTagsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/ImportedMultiLevelTagsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicTagSettingsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagSettingsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_LIST_VIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicWorkspaceViewTagsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicWorkspaceViewTagsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAGS_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicWorkspaceEditTagsPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicWorkspaceEditTagsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/WorkspaceCreateTagPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/WorkspaceCreateTagPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicEditTagPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicEditTagPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicTagApproverPage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagApproverPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_TAG_GL_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-tags" */ '../../../../pages/workspace/tags/DynamicTagGLCodePage'),
        'rhp-settings-workspace-tags',
        () => require.resolveWeak('../../../../pages/workspace/tags/DynamicTagGLCodePage'),
    ),
    [SCREENS.WORKSPACE.TAXES_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceTaxesSettingsPage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceTaxesSettingsPage'),
    ),
    [SCREENS.WORKSPACE.TAXES_SETTINGS_CUSTOM_TAX_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceTaxesSettingsCustomTaxName'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceTaxesSettingsCustomTaxName'),
    ),
    [SCREENS.WORKSPACE.TAXES_SETTINGS_FOREIGN_CURRENCY_DEFAULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceTaxesSettingsForeignCurrency'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceTaxesSettingsForeignCurrency'),
    ),
    [SCREENS.WORKSPACE.TAXES_SETTINGS_WORKSPACE_CURRENCY_DEFAULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceTaxesSettingsWorkspaceCurrency'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceTaxesSettingsWorkspaceCurrency'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_DATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportDateSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportDateSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_INVOICE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportInvoiceAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksExportInvoiceAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_OUT_OF_POCKET_EXPENSES_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_OUT_OF_POCKET_EXPENSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_OUT_OF_POCKET_EXPENSES_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseEntitySelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksOutOfPocketExpenseEntitySelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_NON_REIMBURSABLE_DEFAULT_VENDOR_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/QuickbooksNonReimbursableDefaultVendorSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/QuickbooksNonReimbursableDefaultVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_NON_REIMBURSABLE_CREDIT_CARD_DEFAULT_VENDOR_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/QuickbooksNonReimbursableCreditCardDefaultVendorSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/QuickbooksNonReimbursableCreditCardDefaultVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_COMPANY_CARD_EXPENSE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '@pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('@pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_COMPANY_CARD_EXPENSE_ACCOUNT_COMPANY_CARD_SELECT]: lazyScreen(
        () =>
            import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountSelectCardPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountSelectCardPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/DynamicQuickbooksOnlineAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/DynamicQuickbooksOnlineAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/DynamicQuickbooksOnlineAccountingMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/DynamicQuickbooksOnlineAccountingMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_COMPANY_CARD_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksCompanyCardExpenseAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_ONLINE_EXPORT_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksPreferredExporterConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/DynamicQuickbooksPreferredExporterConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_TRAVEL_BILLING_CONFIGURATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/QuickbooksTravelBillingConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/QuickbooksTravelBillingConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_TRAVEL_BILLING_VENDOR_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/QuickbooksExportTravelVendorSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/QuickbooksExportTravelVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_TRAVEL_BILLING_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/export/QuickbooksExportTravelPayableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/export/QuickbooksExportTravelPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_TRAVEL_BILLING_CONFIGURATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopTravelBillingConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopTravelBillingConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_TRAVEL_BILLING_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopTravelBillingPayableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopTravelBillingPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_TRAVEL_BILLING_CONFIGURATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_TRAVEL_BILLING_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingPayableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_TRAVEL_BILLING_JOURNAL_POSTING_PREFERENCE_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingJournalPostingPreferenceSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteTravelBillingJournalPostingPreferenceSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_COMPANY_CARD_EXPENSE_ACCOUNT_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_COMPANY_CARD_EXPENSE_ACCOUNT_COMPANY_CARD_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectCardPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountSelectCardPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_NON_REIMBURSABLE_DEFAULT_VENDOR_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopNonReimbursableDefaultVendorSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/QuickbooksDesktopNonReimbursableDefaultVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_COMPANY_CARD_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopCompanyCardExpenseAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_EXPORT_DATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopExportDateSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopExportDateSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_EXPORT_PREFERRED_EXPORTER]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopPreferredExporterConfigurationPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopPreferredExporterConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_OUT_OF_POCKET_EXPENSE_ACCOUNT_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseAccountSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_EXPORT_OUT_OF_POCKET_EXPENSES]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseConfigurationPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_OUT_OF_POCKET_EXPENSE_ENTITY_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseEntitySelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopOutOfPocketExpenseEntitySelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/export/DynamicQuickbooksDesktopExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/advanced/DynamicQuickbooksDesktopAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/advanced/DynamicQuickbooksDesktopAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_QUICKBOOKS_DESKTOP_FX_EXPENSE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/advanced/DynamicQuickbooksDesktopFxExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/advanced/DynamicQuickbooksDesktopFxExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/advanced/QuickbooksDesktopAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/advanced/QuickbooksDesktopAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/advanced/QuickbooksDesktopAccountingMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/advanced/QuickbooksDesktopAccountingMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_REUSE_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/QuickbooksDesktopExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/QuickbooksDesktopExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_SETUP_MODAL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/QuickBooksDesktopSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/QuickBooksDesktopSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_SETUP_REQUIRED_DEVICE_MODAL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/RequireQuickBooksDesktopPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/RequireQuickBooksDesktopPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_TRIGGER_FIRST_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/QuickBooksDesktopSetupFlowSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/QuickBooksDesktopSetupFlowSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_CHART_OF_ACCOUNTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopChartOfAccountsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopChartOfAccountsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_CLASSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopClassesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopClassesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_CLASSES_DISPLAYED_AS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopClassesDisplayedAsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopClassesDisplayedAsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_CUSTOMERS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopCustomersPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopCustomersPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_CUSTOMERS_DISPLAYED_AS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopCustomersDisplayedAsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopCustomersDisplayedAsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_DESKTOP_ITEMS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopItemsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbd/import/QuickbooksDesktopItemsPage'),
    ),
    [SCREENS.CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-misc" */ '@pages/workspace/ConnectExistingBusinessBankAccountPage'),
        'rhp-settings-workspace-misc',
        () => require.resolveWeak('@pages/workspace/ConnectExistingBusinessBankAccountPage'),
    ),
    [SCREENS.REIMBURSEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/ReimbursementAccountPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/ReimbursementAccountPage'),
    ),
    [SCREENS.REIMBURSEMENT_ACCOUNT_USD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/USD/USDVerifiedBankAccountFlowPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/USD/USDVerifiedBankAccountFlowPage'),
    ),
    [SCREENS.REIMBURSEMENT_ACCOUNT_NON_USD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/NonUSD/NonUSDVerifiedBankAccountFlowPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/NonUSD/NonUSDVerifiedBankAccountFlowPage'),
    ),
    [SCREENS.REIMBURSEMENT_ACCOUNT_ABA_WITHDRAWAL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/ABAWithdrawal/ABAWithdrawalDetailsPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/ABAWithdrawal/ABAWithdrawalDetailsPage'),
    ),
    [SCREENS.DYNAMIC_REIMBURSEMENT_ACCOUNT_VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/DynamicReimbursementAccountVerifyAccountPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/DynamicReimbursementAccountVerifyAccountPage'),
    ),
    [SCREENS.DYNAMIC_REIMBURSEMENT_ACCOUNT_ENTER_SIGNER_INFO]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/ReimbursementAccount/EnterSignerInfo'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/ReimbursementAccount/EnterSignerInfo'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_REPORT_CARD_LOST_OR_DAMAGED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ReportCardLostPage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportCardLostPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_REPORT_CARD_LOST_OR_DAMAGED_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-wallet" */ '../../../../pages/settings/Wallet/ReportCardLostConfirmValidateCodePage'),
        'rhp-settings-settings-wallet',
        () => require.resolveWeak('../../../../pages/settings/Wallet/ReportCardLostConfirmValidateCodePage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_KEYBOARD_SHORTCUTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-misc" */ '../../../../pages/settings/DynamicKeyboardShortcutsPage'),
        'rhp-settings-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/DynamicKeyboardShortcutsPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_APP_DOWNLOAD_LINKS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-misc" */ '../../../../pages/settings/DynamicAppDownloadLinksPage'),
        'rhp-settings-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/DynamicAppDownloadLinksPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_BETA_OVERRIDES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/settings/Troubleshoot/DynamicBetaOverridesPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/Troubleshoot/DynamicBetaOverridesPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_EXIT_SURVEY_REASON]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/settings/ExitSurvey/DynamicExitSurveyReasonPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/ExitSurvey/DynamicExitSurveyReasonPage'),
    ),
    [SCREENS.SETTINGS.DYNAMIC_EXIT_SURVEY_CONFIRM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/settings/ExitSurvey/DynamicExitSurveyConfirmPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/ExitSurvey/DynamicExitSurveyConfirmPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/QuickbooksOnlineSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/QuickbooksOnlineSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.INTUIT_ENTERPRISE_SUITE_ENTITY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/IntuitEnterpriseSuiteEntitySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/IntuitEnterpriseSuiteEntitySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CHART_OF_ACCOUNTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksChartOfAccountsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksChartOfAccountsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CUSTOMERS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomersPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomersPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_TAXES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksTaxesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksTaxesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_LOCATIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksLocationsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksLocationsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_ITEMS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksItemsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksItemsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CLASSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksClassesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksClassesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CUSTOM_DIMENSION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomDimensionPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomDimensionPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CLASSES_DISPLAYED_AS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksClassesDisplayedAsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksClassesDisplayedAsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CUSTOMERS_DISPLAYED_AS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomersDisplayedAsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksCustomersDisplayedAsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_LOCATIONS_DISPLAYED_AS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/import/QuickbooksLocationsDisplayedAsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/import/QuickbooksLocationsDisplayedAsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/QuickbooksAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/QuickbooksAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/QuickbooksAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/QuickbooksAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_INVOICE_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/QuickbooksInvoiceAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/QuickbooksInvoiceAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_FX_EXPENSE_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/qbo/advanced/QuickbooksFxExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/qbo/advanced/QuickbooksFxExpenseAccountSelectPage'),
    ),

    [SCREENS.WORKSPACE.ACCOUNTING.XERO_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_OAUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/ZohoBooksOAuthPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/ZohoBooksOAuthPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_EXPORT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksExportMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksExportMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_BILL_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksBillPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksBillPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksExpensifyCardSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksExpensifyCardSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_TRAVEL_BILLING_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_TRAVEL_BILLING_PAYABLE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksTravelBillingPayableAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/advanced/ZohoBooksTravelBillingPayableAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/import/ZohoBooksImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/import/ZohoBooksImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_VENDOR_BILL_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksVendorBillDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksVendorBillDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardProgramAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardProgramAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardProgramAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardProgramAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardAccountCardListPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/export/ZohoBooksCardAccountCardListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/ZohoBooksExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/ZohoBooksExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ZOHO_BOOKS_ORGANIZATION_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/zohoBooks/ZohoBooksOrganizationSelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/zohoBooks/ZohoBooksOrganizationSelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CLAIM_OFFER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/ClaimOfferPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/ClaimOfferPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CONNECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/ConnectAccountingIntegrationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/ConnectAccountingIntegrationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_ORGANIZATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroOrganizationConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroOrganizationConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_CHART_OF_ACCOUNTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/import/XeroChartOfAccountsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/import/XeroChartOfAccountsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_CUSTOMER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/import/XeroCustomerConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/import/XeroCustomerConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_TAXES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroTaxesConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroTaxesConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_TRACKING_CATEGORIES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroTrackingCategoryConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroTrackingCategoryConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_MAP_TRACKING_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/XeroMapTrackingCategoryConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/XeroMapTrackingCategoryConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroExportConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroExportConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_EXPORT_PURCHASE_BILL_DATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroPurchaseBillDateSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroPurchaseBillDateSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_TRAVEL_BILLING_CONFIGURATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroTravelBillingConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroTravelBillingConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_TRAVEL_BILLING_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/XeroTravelBillingPayableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/XeroTravelBillingPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_EXPORT_BANK_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroBankAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroBankAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_NON_REIMBURSABLE_DEFAULT_CONTACT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroNonReimbursableDefaultContactSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroNonReimbursableDefaultContactSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/XeroAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/XeroAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/DynamicXeroAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/DynamicXeroAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/DynamicXeroAccountingMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/DynamicXeroAccountingMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_BILL_STATUS_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroPurchaseBillStatusSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroPurchaseBillStatusSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_INVOICE_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/XeroInvoiceAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/XeroInvoiceAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_XERO_EXPORT_PREFERRED_EXPORTER_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/export/DynamicXeroPreferredExporterSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/export/DynamicXeroPreferredExporterSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_BILL_PAYMENT_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/XeroBillPaymentAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/XeroBillPaymentAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.XERO_FX_EXPENSE_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/xero/advanced/XeroFxExpenseAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/xero/advanced/XeroFxExpenseAccountSelectorPage'),
    ),

    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_SUBSIDIARY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/NetSuiteSubsidiarySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/NetSuiteSubsidiarySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_REUSE_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_TOKEN_INPUT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteTokenInputPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/NetSuiteTokenInput/NetSuiteTokenInputPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/NetSuiteSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/NetSuiteSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_MAPPING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportMappingPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportMappingPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_FIELD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_FIELD_VIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldView'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldView'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_FIELD_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldEdit'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldEdit'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_LIST_ADD]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteImportAddCustomListPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteImportAddCustomListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_LIST_SELECTOR]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomListSelectorPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteCustomListSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOM_SEGMENT_ADD]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteImportAddCustomSegmentPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomFieldNew/NetSuiteImportAddCustomSegmentPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOMERS_OR_PROJECTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomersOrProjectsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomersOrProjectsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_IMPORT_CUSTOMERS_OR_PROJECTS_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomersOrProjectSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/import/NetSuiteImportCustomersOrProjectSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteExportConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteExportConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_PREFERRED_EXPORTER_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuitePreferredExporterSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuitePreferredExporterSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_DATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteDateSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteDateSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_DESTINATION_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesDestinationSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesDestinationSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_VENDOR_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesVendorSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesPayableAccountSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_CREDIT_CARD_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteCreditCardAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteCreditCardAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_EXPORT_EXPENSES_JOURNAL_POSTING_PREFERENCE_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesJournalPostingPreferenceSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteExportExpensesJournalPostingPreferenceSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_RECEIVABLE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteReceivableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteReceivableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_INVOICE_ITEM_PREFERENCE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteInvoiceItemPreferenceSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteInvoiceItemPreferenceSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_INVOICE_ITEM_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteInvoiceItemSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/DynamicNetSuiteInvoiceItemSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_TAX_POSTING_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteTaxPostingAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteTaxPostingAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_PROVINCIAL_TAX_POSTING_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/export/NetSuiteProvincialTaxPostingAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/export/NetSuiteProvincialTaxPostingAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_REIMBURSEMENT_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteReimbursementAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteReimbursementAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_COLLECTION_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteCollectionAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteCollectionAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_EXPENSE_REPORT_APPROVAL_LEVEL_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteExpenseReportApprovalLevelSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteExpenseReportApprovalLevelSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_VENDOR_BILL_APPROVAL_LEVEL_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteVendorBillApprovalLevelSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteVendorBillApprovalLevelSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_JOURNAL_ENTRY_APPROVAL_LEVEL_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteJournalEntryApprovalLevelSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteJournalEntryApprovalLevelSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_APPROVAL_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteApprovalAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteApprovalAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_FX_EXPENSE_ACCOUNT_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteFxExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteFxExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.NETSUITE_CUSTOM_FORM_ID]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteCustomFormIDPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/NetSuiteCustomFormIDPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/DynamicNetSuiteAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/DynamicNetSuiteAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_NETSUITE_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/netsuite/advanced/DynamicNetSuiteAccountingMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/netsuite/advanced/DynamicNetSuiteAccountingMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_PREREQUISITES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/DynamicSageIntacctPrerequisitesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/DynamicSageIntacctPrerequisitesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ENTER_SAGE_INTACCT_CREDENTIALS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/EnterSageIntacctCredentialsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/EnterSageIntacctCredentialsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.EXISTING_SAGE_INTACCT_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/ExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/ExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_ENTITY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/SageIntacctEntityPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/SageIntacctEntityPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/SageIntacctPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/SageIntacctPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_EXPORT_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/SageIntacctDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/SageIntacctDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_REIMBURSABLE_EXPENSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/SageIntacctReimbursableExpensesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/SageIntacctReimbursableExpensesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_NON_REIMBURSABLE_EXPENSES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/SageIntacctNonReimbursableExpensesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/SageIntacctNonReimbursableExpensesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_REIMBURSABLE_DESTINATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/SageIntacctReimbursableExpensesDestinationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/SageIntacctReimbursableExpensesDestinationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_NON_REIMBURSABLE_DESTINATION]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctNonReimbursableExpensesDestinationPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctNonReimbursableExpensesDestinationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_DEFAULT_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctDefaultVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctDefaultVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_NON_REIMBURSABLE_CREDIT_CARD_ACCOUNT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctNonReimbursableCreditCardAccountPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctNonReimbursableCreditCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_TRAVEL_BILLING_CONFIGURATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctTravelBillingConfigurationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctTravelBillingConfigurationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_TRAVEL_BILLING_PAYABLE_ACCOUNT_SELECT]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctTravelBillingPayableAccountSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/export/DynamicSageIntacctTravelBillingPayableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/advanced/SageIntacctAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/advanced/SageIntacctAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/advanced/SageIntacctAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/advanced/SageIntacctAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_SAGE_INTACCT_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/advanced/DynamicSageIntacctAccountingMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/advanced/DynamicSageIntacctAccountingMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/advanced/SageIntacctPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/advanced/SageIntacctPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_FX_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/advanced/SageIntacctFxExpenseAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/advanced/SageIntacctFxExpenseAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_PREREQUISITES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/CertiniaPrerequisitesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/CertiniaPrerequisitesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/CertiniaExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/CertiniaExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_EXPORT_STATUS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaExportStatusPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaExportStatusPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_EXPORT_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaExportDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaExportDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_DEFAULT_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaDefaultVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaDefaultVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_FX_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/advanced/CertiniaFxExpenseAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/advanced/CertiniaFxExpenseAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/advanced/CertiniaAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/advanced/CertiniaAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_REPORT_EXPORT_STATUS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/export/CertiniaReportExportStatusPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/export/CertiniaReportExportStatusPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_COMPANY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/CertiniaCompanySelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/CertiniaCompanySelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/RilletSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/RilletSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/RilletExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/RilletExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_SUBSIDIARY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/RilletSubsidiarySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/RilletSubsidiarySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/import/RilletImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/import/RilletImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletReimbursablePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletReimbursablePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_REIMBURSEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletReimbursementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletReimbursementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_GL_IMPACT_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletGLImpactDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletGLImpactDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletCardProgramAccount'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletCardProgramAccount'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletCardProgramAccountSelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletCardProgramAccountSelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletCardAccount'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletCardAccount'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/export/RilletCardAccountCardList'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/export/RilletCardAccountCardList'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_EXPORT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletExportMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletExportMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_ACH_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletACHPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletACHPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_FX_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletFxExpenseAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletFxExpenseAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletExpensifyCardSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletExpensifyCardSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.RILLET_TRAVEL_BILLING_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/rillet/advanced/RilletTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/rillet/advanced/RilletTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/DualEntrySetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/DualEntrySetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/DualEntryExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/DualEntryExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_SUBSIDIARY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/DualEntrySubsidiarySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/DualEntrySubsidiarySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/import/DualEntryImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/import/DualEntryImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_VENDOR_BILL_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryVendorBillDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryVendorBillDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryCardProgramAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryCardProgramAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryCardProgramAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryCardProgramAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/export/DualEntryCardAccountCardListPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/export/DualEntryCardAccountCardListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_EXPORT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryExportMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryExportMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_BILL_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryBillPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryBillPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_FX_EXPENSE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryFxExpenseAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryFxExpenseAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryExpensifyCardSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryExpensifyCardSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_SETTLEMENT_STREAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntrySettlementStreamAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntrySettlementStreamAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_TRAVEL_BILLING_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DUALENTRY_TRAVEL_BILLING_PAYABLE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/dualentry/advanced/DualEntryTravelBillingPayableAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/dualentry/advanced/DualEntryTravelBillingPayableAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/CampfireSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/CampfireSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/CampfireExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/CampfireExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_OAUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/DigitsOAuthPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/DigitsOAuthPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/DigitsExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/DigitsExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_SUBSIDIARY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/CampfireSubsidiarySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/CampfireSubsidiarySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/import/CampfireImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/import/CampfireImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfirePreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfirePreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_VENDOR_BILL_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireVendorBillDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireVendorBillDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireCardProgramAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireCardProgramAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireCardProgramAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireCardProgramAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/export/CampfireCardAccountCardListPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/export/CampfireCardAccountCardListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_EXPORT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireExportMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireExportMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_BILL_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireBillPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireBillPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireExpensifyCardSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireExpensifyCardSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_TRAVEL_BILLING_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CAMPFIRE_TRAVEL_BILLING_PAYABLE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/campfire/advanced/CampfireTravelBillingPayableAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/campfire/advanced/CampfireTravelBillingPayableAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/import/DigitsImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/import/DigitsImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_VENDOR_BILL_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsVendorBillDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsVendorBillDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsCardProgramAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsCardProgramAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsCardProgramAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsCardProgramAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/export/DigitsCardAccountCardListPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/export/DigitsCardAccountCardListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_EXPORT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsExportMethodPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsExportMethodPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_BILL_PAYMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsBillPaymentAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsBillPaymentAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_EXPENSIFY_CARD_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsExpensifyCardSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsExpensifyCardSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_TRAVEL_BILLING_SETTLEMENT_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DIGITS_TRAVEL_BILLING_PAYABLE_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/digits/advanced/DigitsTravelBillingPayableAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/digits/advanced/DigitsTravelBillingPayableAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_PREREQUISITES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/BusinessCentralPrerequisitesPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/BusinessCentralPrerequisitesPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/BusinessCentralSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/BusinessCentralSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_SETUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/OdooSetupPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/OdooSetupPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/OdooExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/OdooExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_SUBSIDIARY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/OdooSubsidiarySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/OdooSubsidiarySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/import/OdooImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/import/OdooImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/export/OdooExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/export/OdooExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/export/OdooPreferredExporterPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/export/OdooPreferredExporterPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_VENDOR_BILL_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/export/OdooVendorBillDatePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/export/OdooVendorBillDatePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_DEFAULT_COMPANY_CARD_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/export/OdooDefaultCompanyCardVendorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/export/OdooDefaultCompanyCardVendorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.ODOO_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/odoo/export/OdooCompanyCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/odoo/export/OdooCompanyCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.COUNT_OAUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/count/CountOAuthPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/count/CountOAuthPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.COUNT_EXISTING_CONNECTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/count/CountExistingConnectionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/count/CountExistingConnectionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_COMPANY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/BusinessCentralCompanySelector'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/BusinessCentralCompanySelector'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/import/BusinessCentralImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/import/BusinessCentralImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralExportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralExportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_PREFERRED_EXPORTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralPreferredExporterSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralPreferredExporterSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralExportDateSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralExportDateSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_REIMBURSABLE_EXPENSES_EXPORT_DESTINATION]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralReimbursableExpensesExportDestinationSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralReimbursableExpensesExportDestinationSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_REIMBURSABLE_ACCOUNT]: lazyScreen(
        () =>
            import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralReimbursableAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralReimbursableAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_NONREIMBURSABLE_EXPENSES_EXPORT_DESTINATION]: lazyScreen(
        () =>
            import(
                /* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralNonReimbursableExpensesExportDestinationSelectPage'
            ),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralNonReimbursableExpensesExportDestinationSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_COMPANY_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCompanyCardAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCompanyCardAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_DEFAULT_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralDefaultVendorSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralDefaultVendorSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_EXPORT_PAYMENT_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralPaymentMethodSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralPaymentMethodSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_PROGRAM_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardProgramAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardProgramAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_PROGRAM_ACCOUNT_SELECTOR]: lazyScreen(
        () =>
            import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardProgramAccountSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardProgramAccountSelectorPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardAccountPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardAccountPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_CARD_ACCOUNT_CARD_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardAccountCardListPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/export/BusinessCentralCardAccountCardListPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_ADVANCED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralAdvancedPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralAdvancedPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_ACCOUNTING_METHOD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralAccountingMethodSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralAccountingMethodSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_ADVANCED_POSTING_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralPostingModeSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralPostingModeSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.BUSINESS_CENTRAL_BANK_ACCOUNT_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralBankAccountSelectPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/businessCentral/advanced/BusinessCentralBankAccountSelectPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/reconciliation/CardReconciliationPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/reconciliation/CardReconciliationPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CARD_RECONCILIATION_SAGE_INTACCT_AUTO_SYNC]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/reconciliation/CardReconciliationSageIntacctAutoSyncPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/reconciliation/CardReconciliationSageIntacctAutoSyncPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_RECONCILIATION_ACCOUNT_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/reconciliation/DynamicReconciliationAccountSettingsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/reconciliation/DynamicReconciliationAccountSettingsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.DYNAMIC_RECONCILIATION_SELECT_FEED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/reconciliation/DynamicReconciliationFeedSelectorPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/reconciliation/DynamicReconciliationFeedSelectorPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_FREQUENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceAutoReportingFrequencyPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceAutoReportingFrequencyPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_CURRENCY_CONVERSION_FEES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceWorkflowsCurrencyConversionFeesPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceWorkflowsCurrencyConversionFeesPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_REIMBURSEMENT_COUNTRIES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceReimbursementCountrySelectorPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceReimbursementCountrySelectorPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_MONTHLY_OFFSET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceAutoReportingMonthlyOffsetPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceAutoReportingMonthlyOffsetPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_WEEKLY_OFFSET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceAutoReportingWeeklyOffsetPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceAutoReportingWeeklyOffsetPage'),
    ),
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_SEMI_MONTHLY_OFFSET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-workflows" */ '../../../../pages/workspace/workflows/WorkspaceAutoReportingSemiMonthlyOffsetPage'),
        'rhp-settings-workspace-workflows',
        () => require.resolveWeak('../../../../pages/workspace/workflows/WorkspaceAutoReportingSemiMonthlyOffsetPage'),
    ),
    [SCREENS.WORKSPACE.TAX_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceEditTaxPage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceEditTaxPage'),
    ),
    [SCREENS.WORKSPACE.TAX_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/NamePage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/NamePage'),
    ),
    [SCREENS.WORKSPACE.TAX_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/ValuePage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/ValuePage'),
    ),
    [SCREENS.WORKSPACE.TAX_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceCreateTaxPage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceCreateTaxPage'),
    ),
    [SCREENS.WORKSPACE.TAX_CREATE_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceCreateTaxValuePage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceCreateTaxValuePage'),
    ),
    [SCREENS.WORKSPACE.TAX_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-taxes" */ '../../../../pages/workspace/taxes/WorkspaceTaxCodePage'),
        'rhp-settings-workspace-taxes',
        () => require.resolveWeak('../../../../pages/workspace/taxes/WorkspaceTaxCodePage'),
    ),
    [SCREENS.WORKSPACE.VENDOR_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/vendors/WorkspaceVendorDetailsPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/vendors/WorkspaceVendorDetailsPage'),
    ),
    [SCREENS.WORKSPACE.INVOICES_COMPANY_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/WorkspaceInvoicingDetailsName'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/WorkspaceInvoicingDetailsName'),
    ),
    [SCREENS.WORKSPACE.INVOICES_COMPANY_WEBSITE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/WorkspaceInvoicingDetailsWebsite'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/WorkspaceInvoicingDetailsWebsite'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_BROKEN_CARD_FEED_CONNECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/BrokenCardFeedConnectionPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/BrokenCardFeedConnectionPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_REFRESH_CARD_FEED_CONNECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/RefreshCardFeedConnectionPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/RefreshCardFeedConnectionPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARD_ADD_WORK_EMAIL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardAddWorkEmailPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardAddWorkEmailPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARD_VERIFY_WORK_EMAIL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceVerifyWorkAccountPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceVerifyWorkAccountPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_ASSIGNEE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/AssigneeStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/AssigneeStep'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_ASSIGN_CARD_CARD_SELECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/CardSelectionStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/CardSelectionStep'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_ASSIGN_CARD_TRANSACTION_START_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/TransactionStartDateStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/TransactionStartDateStep'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_ASSIGN_CARD_CARD_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/CardNameStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/CardNameStep'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARDS_ASSIGN_CARD_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/ConfirmationStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/ConfirmationStep'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_ASSIGN_CARD_INVITE_NEW_MEMBER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/assignCard/InviteNewMemberStep'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/assignCard/InviteNewMemberStep'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_SELECT_FEED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardFeedSelectorPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardFeedSelectorPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_COMPANY_CARDS_ADD_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/addNew/DynamicAddNewCardPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/addNew/DynamicAddNewCardPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_IMPORT_SPREADSHEET]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/addNew/CompanyCardsImportSpreadsheetPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/addNew/CompanyCardsImportSpreadsheetPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/addNew/CompanyCardsImportedPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/addNew/CompanyCardsImportedPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_LAYOUT_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/addNew/CompanyCardLayoutNamePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/addNew/CompanyCardLayoutNamePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/DynamicWorkspaceCompanyCardDetailsPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/DynamicWorkspaceCompanyCardDetailsPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARD_EDIT_CARD_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardEditCardNamePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardEditCardNamePage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARD_EDIT_TRANSACTION_START_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardEditTransactionStartDatePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardEditTransactionStartDatePage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_BULK_EDIT_TRANSACTION_START_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardsBulkEditTransactionStartDatePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardsBulkEditTransactionStartDatePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_COMPANY_CARD_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/DynamicWorkspaceCompanyCardAccountSelectCardPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/DynamicWorkspaceCompanyCardAccountSelectCardPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/DynamicIssueNewCardPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/DynamicIssueNewCardPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/IssueNewCardConfirmValidateCodePage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/IssueNewCardConfirmValidateCodePage'),
    ),
    [SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceCardSettingsPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceCardSettingsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SETTINGS_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/DynamicWorkspaceSettlementAccountPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicWorkspaceSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.EXPENSIFY_CARD_SETTINGS_FREQUENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceSettlementFrequencyPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceSettlementFrequencyPage'),
    ),
    [SCREENS.WORKSPACE.TRAVEL_SETTINGS_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-travel" */ '../../../../pages/workspace/travel/WorkspaceTravelBillingSettlementAccountPage'),
        'rhp-settings-workspace-travel',
        () => require.resolveWeak('../../../../pages/workspace/travel/WorkspaceTravelBillingSettlementAccountPage'),
    ),
    [SCREENS.WORKSPACE.TRAVEL_SETTINGS_FREQUENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-travel" */ '../../../../pages/workspace/travel/WorkspaceTravelBillingSettlementFrequencyPage'),
        'rhp-settings-workspace-travel',
        () => require.resolveWeak('../../../../pages/workspace/travel/WorkspaceTravelBillingSettlementFrequencyPage'),
    ),
    [SCREENS.WORKSPACE.TRAVEL_SETTINGS_MONTHLY_LIMIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-travel" */ '../../../../pages/workspace/travel/WorkspaceTravelBillingMonthlyLimitPage'),
        'rhp-settings-workspace-travel',
        () => require.resolveWeak('../../../../pages/workspace/travel/WorkspaceTravelBillingMonthlyLimitPage'),
    ),
    [SCREENS.WORKSPACE.TRAVEL_EXPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-travel" */ '../../../../pages/workspace/travel/WorkspaceTravelBillingExportPage'),
        'rhp-settings-workspace-travel',
        () => require.resolveWeak('../../../../pages/workspace/travel/WorkspaceTravelBillingExportPage'),
    ),
    [SCREENS.WORKSPACE.TRAVEL_MISSING_PERSONAL_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/Travel/TravelLegalNamePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/Travel/TravelLegalNamePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_SELECT_FEED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardFeedSelectorPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardFeedSelectorPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_TRAVEL_BILLING_SELECT_FEED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-travel" */ '../../../../pages/workspace/travel/WorkspaceTravelBillingFeedSelectorPage'),
        'rhp-settings-workspace-travel',
        () => require.resolveWeak('../../../../pages/workspace/travel/WorkspaceTravelBillingFeedSelectorPage'),
    ),
    [SCREENS.WORKSPACE.EXPENSIFY_CARD_ADD_WORK_EMAIL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardAddWorkEmailPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardAddWorkEmailPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_SELECTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleSelectionPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleSelectionPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_MERCHANTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMerchantsPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMerchantsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_MERCHANT_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMerchantEditPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMerchantEditPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleCategoryPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleCurrencyPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleCurrencyPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_EXPENSIFY_CARD_ISSUE_NEW_SPEND_RULE_MAX_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMaxAmountPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/issueNew/spendRules/SpendRuleMaxAmountPage'),
    ),
    [SCREENS.WORKSPACE.EXPENSIFY_CARD_VERIFY_WORK_EMAIL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardVerifyWorkAccountPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardVerifyWorkAccountPage'),
    ),
    [SCREENS.WORKSPACE.EXPENSIFY_CARD_BANK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardBankAccounts'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/WorkspaceExpensifyCardBankAccounts'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_EXPENSIFY_CARD_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-expensifycard" */ '../../../../pages/workspace/expensifyCard/DynamicWorkspaceExpensifyCardDetailsPage'),
        'rhp-settings-workspace-expensifycard',
        () => require.resolveWeak('../../../../pages/workspace/expensifyCard/DynamicWorkspaceExpensifyCardDetailsPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardsSettingsPage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardsSettingsPage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS_FEED_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardsSettingsFeedNamePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardsSettingsFeedNamePage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS_STATEMENT_CLOSE_DATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardStatementCloseDatePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardStatementCloseDatePage'),
    ),
    [SCREENS.WORKSPACE.COMPANY_CARDS_SETTINGS_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-companycards" */ '../../../../pages/workspace/companyCards/WorkspaceCompanyCardReimbursablePage'),
        'rhp-settings-workspace-companycards',
        () => require.resolveWeak('../../../../pages/workspace/companyCards/WorkspaceCompanyCardReimbursablePage'),
    ),
    [SCREENS.SETTINGS.SAVE_THE_WORLD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/TeachersUnite/SaveTheWorldPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/TeachersUnite/SaveTheWorldPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.CHANGE_BILLING_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/PaymentCard/ChangeBillingCurrency'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/PaymentCard/ChangeBillingCurrency'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.DYNAMIC_PAYMENT_CARD_CURRENCY_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/PaymentCard/DynamicPaymentCardCurrencySelectorPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/PaymentCard/DynamicPaymentCardCurrencySelectorPage'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.DYNAMIC_ADD_PAYMENT_CARD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/PaymentCard'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/PaymentCard'),
    ),
    [SCREENS.SETTINGS.SUBSCRIPTION.EARLY_RENEWAL]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-subscription" */ '../../../../pages/settings/Subscription/EarlyRenewalOfferPage'),
        'rhp-settings-settings-subscription',
        () => require.resolveWeak('../../../../pages/settings/Subscription/EarlyRenewalOfferPage'),
    ),
    [SCREENS.SETTINGS.EMAIL_ISSUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-misc" */ '../../../../pages/settings/EmailIssue'),
        'rhp-settings-settings-misc',
        () => require.resolveWeak('../../../../pages/settings/EmailIssue'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/CreateReportFieldsPage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/CreateReportFieldsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_REPORT_FIELDS_INITIAL_LIST_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/InitialListValueSelector/DynamicReportFieldsInitialListValuePage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/InitialListValueSelector/DynamicReportFieldsInitialListValuePage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsSettingsPage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsSettingsPage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_LIST_VALUES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsListValuesPage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsListValuesPage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_ADD_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsAddListValuePage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsAddListValuePage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_VALUE_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsValueSettingsPage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsValueSettingsPage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_INITIAL_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsInitialValuePage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsInitialValuePage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_TYPE_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/TypeSelector/TypeSelectorPage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/TypeSelector/TypeSelectorPage'),
    ),
    [SCREENS.WORKSPACE.REPORT_FIELDS_EDIT_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportFieldsEditValuePage'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportFieldsEditValuePage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/CreateInvoiceFieldsPage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/CreateInvoiceFieldsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_INVOICE_FIELDS_INITIAL_LIST_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/DynamicInvoiceFieldsInitialListValuePage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/DynamicInvoiceFieldsInitialListValuePage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsSettingsPage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsSettingsPage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_LIST_VALUES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsListValuesPage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsListValuesPage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_ADD_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsAddListValuePage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsAddListValuePage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_VALUE_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsValueSettingsPage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsValueSettingsPage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_INITIAL_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsInitialValuePage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsInitialValuePage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_TYPE_SELECTOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsTypeSelectorPage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsTypeSelectorPage'),
    ),
    [SCREENS.WORKSPACE.INVOICE_FIELDS_EDIT_VALUE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-invoices" */ '../../../../pages/workspace/invoices/InvoiceFieldsEditValuePage'),
        'rhp-settings-workspace-invoices',
        () => require.resolveWeak('../../../../pages/workspace/invoices/InvoiceFieldsEditValuePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/import/CertiniaImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/import/CertiniaImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_DIMENSION_MAPPING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/import/CertiniaDimensionMappingPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/import/CertiniaDimensionMappingPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.CERTINIA_TAGS_MAPPING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/certinia/import/CertiniaTagsMappingPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/certinia/import/CertiniaTagsMappingPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctImportPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctImportPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_TOGGLE_MAPPING]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctToggleMappingsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctToggleMappingsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_MAPPING_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctMappingsTypePage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctMappingsTypePage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_IMPORT_TAX]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctImportTaxPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctImportTaxPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_IMPORT_TAX_MAPPING]: () => {
        return require<ReactComponentModule>('../../../../pages/workspace/accounting/intacct/import/SageIntacctImportTaxMappingPage').default;
    },
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_USER_DIMENSIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctUserDimensionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctUserDimensionsPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_ADD_USER_DIMENSION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctAddUserDimensionPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctAddUserDimensionPage'),
    ),
    [SCREENS.WORKSPACE.ACCOUNTING.SAGE_INTACCT_EDIT_USER_DIMENSION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-accounting" */ '../../../../pages/workspace/accounting/intacct/import/SageIntacctEditUserDimensionsPage'),
        'rhp-settings-workspace-accounting',
        () => require.resolveWeak('../../../../pages/workspace/accounting/intacct/import/SageIntacctEditUserDimensionsPage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.VERIFY_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/VerifyAccountPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/VerifyAccountPage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.ADD_DELEGATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/AddDelegatePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/AddDelegatePage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.DELEGATE_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/SelectDelegateRolePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/SelectDelegateRolePage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.UPDATE_DELEGATE_ROLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/UpdateDelegateRole/UpdateDelegateRolePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/UpdateDelegateRole/UpdateDelegateRolePage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.UPDATE_DELEGATE_ROLE_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/UpdateDelegateRole/UpdateDelegateValidateCodePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/UpdateDelegateRole/UpdateDelegateValidateCodePage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.DELEGATE_CONFIRM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/ConfirmDelegatePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/ConfirmDelegatePage'),
    ),
    [SCREENS.SETTINGS.DELEGATE.DELEGATE_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/AddDelegate/ConfirmDelegateValidateCodePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/AddDelegate/ConfirmDelegateValidateCodePage'),
    ),
    [SCREENS.SETTINGS.MERGE_ACCOUNTS.ACCOUNT_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/MergeAccounts/AccountDetailsPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/MergeAccounts/AccountDetailsPage'),
    ),
    [SCREENS.SETTINGS.MERGE_ACCOUNTS.ACCOUNT_VALIDATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/MergeAccounts/AccountValidatePage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/MergeAccounts/AccountValidatePage'),
    ),
    [SCREENS.SETTINGS.MERGE_ACCOUNTS.MERGE_RESULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/MergeAccounts/MergeResultPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/MergeAccounts/MergeResultPage'),
    ),
    [SCREENS.SETTINGS.LOCK.LOCK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/LockAccount/LockAccountPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/LockAccount/LockAccountPage'),
    ),
    [SCREENS.SETTINGS.LOCK.UNLOCK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/LockAccount/UnlockAccountPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/LockAccount/UnlockAccountPage'),
    ),
    [SCREENS.SETTINGS.LOCK.FAILED_TO_LOCK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-settings-security" */ '../../../../pages/settings/Security/LockAccount/FailedToLockAccountPage'),
        'rhp-settings-settings-security',
        () => require.resolveWeak('../../../../pages/settings/Security/LockAccount/FailedToLockAccountPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_HR_SYNC_RESULTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/DynamicHRSyncResultsPage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/DynamicHRSyncResultsPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RECRUITING_SYNC_RESULTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/recruiting/DynamicRecruitingSyncResultsPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/DynamicRecruitingSyncResultsPage'),
    ),
    [SCREENS.WORKSPACE.HR_GUSTO_APPROVAL_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/gusto/GustoApprovalModePage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/gusto/GustoApprovalModePage'),
    ),
    [SCREENS.WORKSPACE.HR_GUSTO_FINAL_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/gusto/GustoFinalApproverPage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/gusto/GustoFinalApproverPage'),
    ),
    [SCREENS.WORKSPACE.HR_ZENEFITS_APPROVAL_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/zenefits/ZenefitsApprovalModePage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/zenefits/ZenefitsApprovalModePage'),
    ),
    [SCREENS.WORKSPACE.HR_ZENEFITS_FINAL_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/zenefits/ZenefitsFinalApproverPage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/zenefits/ZenefitsFinalApproverPage'),
    ),
    [SCREENS.WORKSPACE.HR_MERGE_APPROVAL_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/merge/MergeHRApprovalModePage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/merge/MergeHRApprovalModePage'),
    ),
    [SCREENS.WORKSPACE.HR_MERGE_FINAL_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/merge/MergeHRFinalApproverPage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/merge/MergeHRFinalApproverPage'),
    ),
    [SCREENS.WORKSPACE.HR_MERGE_GROUPS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-hr" */ '../../../../pages/workspace/hr/merge/MergeHRGroupsPage'),
        'rhp-settings-workspace-hr',
        () => require.resolveWeak('../../../../pages/workspace/hr/merge/MergeHRGroupsPage'),
    ),
    [SCREENS.WORKSPACE.REPORTS_DEFAULT_TITLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-reports" */ '../../../../pages/workspace/reports/ReportsDefaultTitle'),
        'rhp-settings-workspace-reports',
        () => require.resolveWeak('../../../../pages/workspace/reports/ReportsDefaultTitle'),
    ),
    [SCREENS.WORKSPACE.RULES_AUTO_APPROVE_REPORTS_UNDER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesAutoApproveReportsUnderPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesAutoApproveReportsUnderPage'),
    ),
    [SCREENS.WORKSPACE.RULES_RANDOM_REPORT_AUDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesRandomReportAuditPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesRandomReportAuditPage'),
    ),
    [SCREENS.WORKSPACE.RULES_AUTO_PAY_REPORTS_UNDER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesAutoPayReportsUnderPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesAutoPayReportsUnderPage'),
    ),
    [SCREENS.WORKSPACE.RULES_RECEIPT_REQUIRED_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesReceiptRequiredAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesReceiptRequiredAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_ITEMIZED_RECEIPT_REQUIRED_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesItemizedReceiptRequiredAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesItemizedReceiptRequiredAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_RECEIPTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesRequireReceiptsPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesRequireReceiptsPage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesRequireFieldsPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesRequireFieldsPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MAX_EXPENSE_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesMaxExpenseAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesMaxExpenseAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MAX_EXPENSE_AGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesMaxExpenseAgePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesMaxExpenseAgePage'),
    ),
    [SCREENS.WORKSPACE.RULES_BILLABLE_DEFAULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesBillableDefaultPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesBillableDefaultPage'),
    ),
    [SCREENS.WORKSPACE.RULES_REIMBURSABLE_DEFAULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesReimbursableDefaultPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesReimbursableDefaultPage'),
    ),
    [SCREENS.WORKSPACE.RULES_CUSTOM]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesCustomPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesCustomPage'),
    ),
    [SCREENS.WORKSPACE.RULES_PROHIBITED_DEFAULT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesProhibitedDefaultPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesProhibitedDefaultPage'),
    ),
    [SCREENS.WORKSPACE.RULES_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RulesNewPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RulesNewPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/ImportMerchantRulesPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/ImportMerchantRulesPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/ImportedMerchantRulesPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/ImportedMerchantRulesPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/AddSpendRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/AddSpendRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/AddRequireFieldsRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/AddRequireFieldsRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/RequireFieldsRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/RequireFieldsRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_REQUIRE_FIELDS_RULE_CATEGORY_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/RequireFieldsRules/EditRequireFieldsRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/AddFlagForReviewRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/AddFlagForReviewRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_CATEGORY_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_AMOUNT_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_EXPENSE_LIMIT_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/FlagForReviewRuleAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_FLAG_FOR_REVIEW_RULE_EXPENSE_LIMIT_TYPE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/FlagForReviewRules/EditFlagForReviewRuleAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantTypeRules/EditMerchantTypeRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantTypeRules/EditMerchantTypeRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantTypeRules/MerchantTypeRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantTypeRules/MerchantTypeRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/EditSpendRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/EditSpendRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_CARD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleCardPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleCardPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_MAX_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleMaxAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleMaxAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_CURRENCIES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleCurrencyPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleCurrencyPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_MERCHANTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleMerchantsPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleMerchantsPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SPEND_MERCHANT_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/SpendRules/SpendRuleMerchantEditPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/SpendRules/SpendRuleMerchantEditPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_MERCHANT_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCategoryPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_TAG]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTagPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTagPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_TAX]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTaxPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTaxPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddVendorPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddVendorPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDescriptionPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDescriptionPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddReimbursablePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddReimbursablePage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_BILLABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddBillablePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddBillablePage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_PREVIEW_MATCHES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/PreviewMatchesPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/PreviewMatchesPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/EditMerchantRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/EditMerchantRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantRulePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_MERCHANT_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCategoryPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCategoryPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_TAG]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTagPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTagPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_TAX]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTaxPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTaxPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_VENDOR]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddVendorPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddVendorPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDescriptionPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDescriptionPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddReimbursablePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddReimbursablePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_BILLABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddBillablePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddBillablePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_CATEGORY_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCategoryToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCategoryToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_TAG_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTagToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTagToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_CURRENCY_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCurrencyToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCurrencyToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_TAX_RATE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTaxRateToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTaxRateToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_REIMBURSABLE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddReimbursableToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddReimbursableToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_BILLABLE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddBillableToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddBillableToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_SUBMITTER_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddSubmitterToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddSubmitterToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_DATE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDateToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDateToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_DATE_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDateMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDateMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_AMOUNT_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_AMOUNT_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_HAS_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddHasToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddHasToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_CARD_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCardToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCardToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_TYPE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantTypeToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantTypeToMatchPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RULES_MERCHANT_PREVIEW_MATCHES]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/PreviewMatchesPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/PreviewMatchesPage'),
    ),
    [SCREENS.WORKSPACE.RULES_CATEGORY_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCategoryToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCategoryToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_TAG_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTagToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTagToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_CURRENCY_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCurrencyToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCurrencyToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_TAX_RATE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddTaxRateToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddTaxRateToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_REIMBURSABLE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddReimbursableToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddReimbursableToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_BILLABLE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddBillableToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddBillableToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_SUBMITTER_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddSubmitterToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddSubmitterToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_DATE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDateToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDateToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_DATE_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddDateMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddDateMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.RULES_AMOUNT_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_AMOUNT_MATCH_TYPE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddAmountMatchTypePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddAmountMatchTypePage'),
    ),
    [SCREENS.WORKSPACE.RULES_HAS_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddHasToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddHasToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_CARD_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddCardToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddCardToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_MERCHANT_TYPE_TO_MATCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/MerchantRules/AddMerchantTypeToMatchPage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/MerchantRules/AddMerchantTypeToMatchPage'),
    ),
    [SCREENS.WORKSPACE.RULES_AGENT_NEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/AgentRules/AddAgentRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/AgentRules/AddAgentRulePage'),
    ),
    [SCREENS.WORKSPACE.RULES_AGENT_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-rules" */ '../../../../pages/workspace/rules/AgentRules/EditAgentRulePage'),
        'rhp-settings-workspace-rules',
        () => require.resolveWeak('../../../../pages/workspace/rules/AgentRules/EditAgentRulePage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_IMPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/ImportPerDiemPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/ImportPerDiemPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_IMPORTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/ImportedPerDiemPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/ImportedPerDiemPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/WorkspacePerDiemSettingsPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/WorkspacePerDiemSettingsPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/WorkspacePerDiemDetailsPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/WorkspacePerDiemDetailsPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_EDIT_DESTINATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/EditPerDiemDestinationPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/EditPerDiemDestinationPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_EDIT_SUBRATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/EditPerDiemSubratePage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/EditPerDiemSubratePage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_EDIT_AMOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/EditPerDiemAmountPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/EditPerDiemAmountPage'),
    ),
    [SCREENS.WORKSPACE.PER_DIEM_EDIT_CURRENCY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-workspace-perdiem" */ '../../../../pages/workspace/perDiem/EditPerDiemCurrencyPage'),
        'rhp-settings-workspace-perdiem',
        () => require.resolveWeak('../../../../pages/workspace/perDiem/EditPerDiemCurrencyPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RECEIPT_PARTNERS_INVITE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/receiptPartners/DynamicInviteReceiptPartnerPolicyPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/receiptPartners/DynamicInviteReceiptPartnerPolicyPage'),
    ),
    [SCREENS.WORKSPACE.DYNAMIC_RECEIPT_PARTNERS_INVITE_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/receiptPartners/DynamicEditInviteReceiptPartnerPolicyPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/receiptPartners/DynamicEditInviteReceiptPartnerPolicyPage'),
    ),
    [SCREENS.WORKSPACE.RECEIPT_PARTNERS_CHANGE_BILLING_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/receiptPartners/ChangeReceiptBillingAccountPage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/receiptPartners/ChangeReceiptBillingAccountPage'),
    ),
    [SCREENS.WORKSPACE.TIME_TRACKING_DEFAULT_RATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-misc" */ '../../../../pages/workspace/timeTracking/WorkspaceTimeTrackingDefaultRatePage'),
        'rhp-settings-misc',
        () => require.resolveWeak('../../../../pages/workspace/timeTracking/WorkspaceTimeTrackingDefaultRatePage'),
    ),
    [SCREENS.DOMAIN.SAML_VERIFY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-misc" */ '../../../../pages/domain/VerifyDomainPage'),
        'rhp-settings-domain-misc',
        () => require.resolveWeak('../../../../pages/domain/VerifyDomainPage'),
    ),
    [SCREENS.DOMAIN.SAML_VERIFIED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-misc" */ '../../../../pages/domain/DomainVerifiedPage'),
        'rhp-settings-domain-misc',
        () => require.resolveWeak('../../../../pages/domain/DomainVerifiedPage'),
    ),
    [SCREENS.DOMAIN.MEMBERS_VERIFY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-misc" */ '../../../../pages/domain/VerifyDomainPage'),
        'rhp-settings-domain-misc',
        () => require.resolveWeak('../../../../pages/domain/VerifyDomainPage'),
    ),
    [SCREENS.DOMAIN.MEMBERS_VERIFIED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-misc" */ '../../../../pages/domain/DomainVerifiedPage'),
        'rhp-settings-domain-misc',
        () => require.resolveWeak('../../../../pages/domain/DomainVerifiedPage'),
    ),
    [SCREENS.DOMAIN.ADMIN_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-admins" */ '../../../../pages/domain/Admins/DomainAdminDetailsPage'),
        'rhp-settings-domain-admins',
        () => require.resolveWeak('../../../../pages/domain/Admins/DomainAdminDetailsPage'),
    ),
    [SCREENS.DOMAIN.ADMINS_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-admins" */ '../../../../pages/domain/Admins/DomainAdminsSettingsPage'),
        'rhp-settings-domain-admins',
        () => require.resolveWeak('../../../../pages/domain/Admins/DomainAdminsSettingsPage'),
    ),
    [SCREENS.DOMAIN.ADD_PRIMARY_CONTACT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-admins" */ '../../../../pages/domain/Admins/DomainAddPrimaryContactPage'),
        'rhp-settings-domain-admins',
        () => require.resolveWeak('../../../../pages/domain/Admins/DomainAddPrimaryContactPage'),
    ),
    [SCREENS.DOMAIN.ADD_ADMIN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-admins" */ '../../../../pages/domain/Admins/DomainAddAdminPage'),
        'rhp-settings-domain-admins',
        () => require.resolveWeak('../../../../pages/domain/Admins/DomainAddAdminPage'),
    ),
    [SCREENS.DOMAIN.MEMBER_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainMemberDetailsPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainMemberDetailsPage'),
    ),
    [SCREENS.DOMAIN.RESET_DOMAIN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-misc" */ '../../../../pages/domain/DomainResetPage'),
        'rhp-settings-domain-misc',
        () => require.resolveWeak('../../../../pages/domain/DomainResetPage'),
    ),
    [SCREENS.DOMAIN.VACATION_DELEGATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainMemberVacationDelegateFormPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainMemberVacationDelegateFormPage'),
    ),
    [SCREENS.DOMAIN.VACATION_DELEGATE_SELECT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainMemberVacationDelegatePage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainMemberVacationDelegatePage'),
    ),
    [SCREENS.DOMAIN.ADD_MEMBER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainAddMemberPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainAddMemberPage'),
    ),
    [SCREENS.DOMAIN.MEMBERS_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainMembersSettingsPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainMembersSettingsPage'),
    ),
    [SCREENS.DOMAIN.MEMBERS_SETTINGS_TWO_FACTOR_AUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainRequireTwoFactorAuthPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainRequireTwoFactorAuthPage'),
    ),
    [SCREENS.DOMAIN.MEMBER_FORCE_TWO_FACTOR_AUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/TwoFactorAuth/DomainMemberForceTwoFactorAuthPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/TwoFactorAuth/DomainMemberForceTwoFactorAuthPage'),
    ),
    [SCREENS.DOMAIN.MEMBER_RESET_TWO_FACTOR_AUTH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/TwoFactorAuth/DomainMemberResetTwoFactorAuthPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/TwoFactorAuth/DomainMemberResetTwoFactorAuthPage'),
    ),
    [SCREENS.DOMAIN.MEMBER_LOCK_ACCOUNT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/DomainReportSuspiciousActivityPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/DomainReportSuspiciousActivityPage'),
    ),
    [SCREENS.DOMAIN.MEMBERS_MOVE_TO_GROUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/MoveUsersBetweenGroupsPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/MoveUsersBetweenGroupsPage'),
    ),
    [SCREENS.DOMAIN.MEMBER_MOVE_TO_GROUP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-members" */ '../../../../pages/domain/Members/MoveUserBetweenGroupsPage'),
        'rhp-settings-domain-members',
        () => require.resolveWeak('../../../../pages/domain/Members/MoveUserBetweenGroupsPage'),
    ),
    [SCREENS.DOMAIN.GROUP_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-groups" */ '../../../../pages/domain/Groups/DomainGroupDetailsPage'),
        'rhp-settings-domain-groups',
        () => require.resolveWeak('../../../../pages/domain/Groups/DomainGroupDetailsPage'),
    ),
    [SCREENS.DOMAIN.GROUP_EDIT_NAME]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-groups" */ '../../../../pages/domain/Groups/DomainGroupEditNamePage'),
        'rhp-settings-domain-groups',
        () => require.resolveWeak('../../../../pages/domain/Groups/DomainGroupEditNamePage'),
    ),
    [SCREENS.DOMAIN.SECURITY_GROUPS_PREFERRED_WORKSPACE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-groups" */ '../../../../pages/domain/Groups/DomainGroupPreferredWorkspacePage'),
        'rhp-settings-domain-groups',
        () => require.resolveWeak('../../../../pages/domain/Groups/DomainGroupPreferredWorkspacePage'),
    ),
    [SCREENS.DOMAIN.GROUP_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-groups" */ '../../../../pages/domain/Groups/DomainGroupCreatePage'),
        'rhp-settings-domain-groups',
        () => require.resolveWeak('../../../../pages/domain/Groups/DomainGroupCreatePage'),
    ),
    [SCREENS.DOMAIN.GROUP_CREATE_PREFERRED_WORKSPACE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-settings-domain-groups" */ '../../../../pages/domain/Groups/DomainGroupCreatePreferredWorkspacePage'),
        'rhp-settings-domain-groups',
        () => require.resolveWeak('../../../../pages/domain/Groups/DomainGroupCreatePreferredWorkspacePage'),
    ),
});

const TwoFactorAuthenticatorStackNavigator = createModalStackNavigator<TwoFactorAuthNavigatorParamList>({
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DynamicVerifyPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DynamicVerifyPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY_ACCOUNT]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthVerifyAccountPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DynamicTwoFactorAuthVerifyAccountPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_SUCCESS]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DynamicSuccessPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DynamicSuccessPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.ENABLED]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/EnabledPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/EnabledPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.SUCCESS]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/SuccessPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/SuccessPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.DISABLED]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DisabledPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DisabledPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.DISABLE]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/DisablePage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/DisablePage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.REPLACE_VERIFY_OLD]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/ReplaceDeviceVerifyOldPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/ReplaceDeviceVerifyOldPage'),
        ),
    ),
    [SCREENS.TWO_FACTOR_AUTH.REPLACE_VERIFY_NEW]: withAgentAccessDenied(
        lazyScreen(
            () => import(/* webpackChunkName: "rhp-two-factor-authenticator" */ '../../../../pages/settings/Security/TwoFactorAuth/ReplaceDeviceVerifyNewPage'),
            'rhp-two-factor-authenticator',
            () => require.resolveWeak('../../../../pages/settings/Security/TwoFactorAuth/ReplaceDeviceVerifyNewPage'),
        ),
    ),
});

const EnablePaymentsStackNavigator = createModalStackNavigator<EnablePaymentsNavigatorParamList>({
    [SCREENS.ENABLE_PAYMENTS_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-enable-payments" */ '../../../../pages/EnablePayments/Pay/EnablePaymentsPage'),
        'rhp-enable-payments',
        () => require.resolveWeak('../../../../pages/EnablePayments/Pay/EnablePaymentsPage'),
    ),
});

const AddPersonalBankAccountModalStackNavigator = createModalStackNavigator<AddPersonalBankAccountNavigatorParamList>({
    [SCREENS.ADD_PERSONAL_BANK_ACCOUNT_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-add-personal-bank-account" */ '../../../../pages/AddPersonalBankAccountPage'),
        'rhp-add-personal-bank-account',
        () => require.resolveWeak('../../../../pages/AddPersonalBankAccountPage'),
    ),
});

const WalletStatementStackNavigator = createModalStackNavigator<WalletStatementNavigatorParamList>({
    [SCREENS.WALLET_STATEMENT_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-wallet-statement" */ '../../../../pages/wallet/WalletStatementPage'),
        'rhp-wallet-statement',
        () => require.resolveWeak('../../../../pages/wallet/WalletStatementPage'),
    ),
});

const FlagCommentStackNavigator = createModalStackNavigator<FlagCommentNavigatorParamList>({
    [SCREENS.DYNAMIC_FLAG_COMMENT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-flag-comment" */ '../../../../pages/DynamicFlagCommentPage'),
        'rhp-flag-comment',
        () => require.resolveWeak('../../../../pages/DynamicFlagCommentPage'),
    ),
});

const EditRequestStackNavigator = createModalStackNavigator<EditRequestNavigatorParamList>({
    [SCREENS.EDIT_REQUEST.DYNAMIC_REPORT_FIELD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-edit-request" */ '../../../../pages/DynamicEditReportFieldPage'),
        'rhp-edit-request',
        () => require.resolveWeak('../../../../pages/DynamicEditReportFieldPage'),
    ),
});

const PrivateNotesModalStackNavigator = createModalStackNavigator<PrivateNotesNavigatorParamList>({
    [SCREENS.DYNAMIC_PRIVATE_NOTES_LIST]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-private-notes" */ '../../../../pages/PrivateNotes/PrivateNotesListPage'),
        'rhp-private-notes',
        () => require.resolveWeak('../../../../pages/PrivateNotes/PrivateNotesListPage'),
    ),
    [SCREENS.DYNAMIC_PRIVATE_NOTES_EDIT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-private-notes" */ '../../../../pages/PrivateNotes/PrivateNotesEditPage'),
        'rhp-private-notes',
        () => require.resolveWeak('../../../../pages/PrivateNotes/PrivateNotesEditPage'),
    ),
});

const SignInModalStackNavigator = createModalStackNavigator<SignInNavigatorParamList>({
    [SCREENS.SIGN_IN_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-sign-in" */ '../../../../pages/signin/SignInModal'),
        'rhp-sign-in',
        () => require.resolveWeak('../../../../pages/signin/SignInModal'),
    ),
});
const ReferralModalStackNavigator = createModalStackNavigator<ReferralDetailsNavigatorParamList>({
    [SCREENS.DYNAMIC_REFERRAL_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-referral" */ '../../../../pages/DynamicReferralDetailsPage'),
        'rhp-referral',
        () => require.resolveWeak('../../../../pages/DynamicReferralDetailsPage'),
    ),
});

const TransactionDuplicateStackNavigator = createModalStackNavigator<TransactionDuplicateNavigatorParamList>({
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewPage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_MERCHANT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewMerchantPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewMerchantPage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CATEGORY]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewCategoryPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewCategoryPage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_TAG]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewTagPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewTagPage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_DESCRIPTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewDescriptionPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewDescriptionPage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_TAX_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewTaxCodePage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewTaxCodePage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_BILLABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewBillablePage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewBillablePage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REIMBURSABLE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicReviewReimbursablePage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicReviewReimbursablePage'),
    ),
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-transaction-duplicate" */ '../../../../pages/TransactionDuplicate/DynamicConfirmationPage'),
        'rhp-transaction-duplicate',
        () => require.resolveWeak('../../../../pages/TransactionDuplicate/DynamicConfirmationPage'),
    ),
});

const MergeTransactionStackNavigator = createModalStackNavigator<MergeTransactionNavigatorParamList>({
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_LIST_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-transaction" */ '../../../../pages/TransactionMerge/DynamicMergeTransactionsListPage'),
        'rhp-merge-transaction',
        () => require.resolveWeak('../../../../pages/TransactionMerge/DynamicMergeTransactionsListPage'),
    ),
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-transaction" */ '../../../../pages/TransactionMerge/DynamicReceiptReviewPage'),
        'rhp-merge-transaction',
        () => require.resolveWeak('../../../../pages/TransactionMerge/DynamicReceiptReviewPage'),
    ),
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-transaction" */ '../../../../pages/TransactionMerge/DynamicDetailsReviewPage'),
        'rhp-merge-transaction',
        () => require.resolveWeak('../../../../pages/TransactionMerge/DynamicDetailsReviewPage'),
    ),
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-transaction" */ '../../../../pages/TransactionMerge/DynamicConfirmationPage'),
        'rhp-merge-transaction',
        () => require.resolveWeak('../../../../pages/TransactionMerge/DynamicConfirmationPage'),
    ),
});

const SearchReportActionsModalStackNavigator = createModalStackNavigator<SearchReportActionsParamList>({
    [SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchHoldReasonPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchHoldReasonPage'),
    ),
    [SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchRejectReasonPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchRejectReasonPage'),
    ),
    [SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchHoldReasonPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchHoldReasonPage'),
    ),
    [SCREENS.SEARCH.TRANSACTION_HOLD_REASON_SEARCH]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchHoldReasonPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchHoldReasonPage'),
    ),
    [SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchRejectReasonPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchRejectReasonPage'),
    ),
    [SCREENS.SEARCH.SEARCH_CHANGE_WORKSPACE_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchChangeWorkspacePage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchChangeWorkspacePage'),
    ),
    [SCREENS.SEARCH.TRANSACTIONS_CHANGE_REPORT_SEARCH_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchTransactionsChangeReport'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchTransactionsChangeReport'),
    ),
    [SCREENS.SEARCH.MERGE_REPORTS_SEARCH_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchReportsMergeReports'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchReportsMergeReports'),
    ),
    [SCREENS.SEARCH.CHANGE_APPROVER.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchChangeApproverPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchChangeApproverPage'),
    ),
    [SCREENS.SEARCH.CHANGE_APPROVER.ADD_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchAddApproverPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchAddApproverPage'),
    ),
    [SCREENS.SEARCH.CHANGE_APPROVER.REASSIGN_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchReassignApproverPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchReassignApproverPage'),
    ),
    [SCREENS.SEARCH.EDIT_MULTIPLE_TRANSACTIONS_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchEditMultiple/SearchEditMultiplePage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchEditMultiple/SearchEditMultiplePage'),
    ),
    [SCREENS.SEARCH.EDIT_MULTIPLE_CATEGORY_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchEditMultiple/SearchEditMultipleCategoryPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchEditMultiple/SearchEditMultipleCategoryPage'),
    ),
    [SCREENS.SEARCH.EDIT_MULTIPLE_TAG_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchEditMultiple/SearchEditMultipleTagPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchEditMultiple/SearchEditMultipleTagPage'),
    ),
    [SCREENS.SEARCH.EDIT_MULTIPLE_TAX_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchEditMultiple/SearchEditMultipleTaxPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchEditMultiple/SearchEditMultipleTaxPage'),
    ),
    [SCREENS.SEARCH.EDIT_MULTIPLE_ATTENDEES_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-report-actions" */ '../../../../pages/Search/SearchEditMultiple/SearchEditMultipleAttendeesPage'),
        'rhp-search-report-actions',
        () => require.resolveWeak('../../../../pages/Search/SearchEditMultiple/SearchEditMultipleAttendeesPage'),
    ),
});

const MergeATSFiltersModalStackNavigator = createModalStackNavigator<MergeATSFiltersNavigatorParamList>({
    [SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-a-t-s-filters" */ '../../../../pages/workspace/recruiting/merge/filters/MergeATSFiltersPage'),
        'rhp-merge-a-t-s-filters',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/merge/filters/MergeATSFiltersPage'),
    ),
    [SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS_FILTER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-a-t-s-filters" */ '../../../../pages/workspace/recruiting/merge/filters/MergeATSFilterSelectionPage'),
        'rhp-merge-a-t-s-filters',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/merge/filters/MergeATSFilterSelectionPage'),
    ),
});

const MergeATSApprovalModalStackNavigator = createModalStackNavigator<MergeATSApprovalNavigatorParamList>({
    [SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVAL_MODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-a-t-s-approval" */ '../../../../pages/workspace/recruiting/approver/MergeATSApprovalModePage'),
        'rhp-merge-a-t-s-approval',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/approver/MergeATSApprovalModePage'),
    ),
    [SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVER_FIELD]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-a-t-s-approval" */ '../../../../pages/workspace/recruiting/approver/MergeATSApproverFieldPage'),
        'rhp-merge-a-t-s-approval',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/approver/MergeATSApproverFieldPage'),
    ),
    [SCREENS.WORKSPACE.RECRUITING_MERGE_FINAL_APPROVER]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-merge-a-t-s-approval" */ '../../../../pages/workspace/recruiting/approver/MergeATSFinalApproverPage'),
        'rhp-merge-a-t-s-approval',
        () => require.resolveWeak('../../../../pages/workspace/recruiting/approver/MergeATSFinalApproverPage'),
    ),
});

const SearchAdvancedFiltersModalStackNavigator = createModalStackNavigator({
    [SCREENS.SEARCH.ADVANCED_FILTERS_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-advanced-filters" */ '../../../../pages/Search/SearchAdvancedFiltersPage'),
        'rhp-search-advanced-filters',
        () => require.resolveWeak('../../../../pages/Search/SearchAdvancedFiltersPage'),
    ),
    [SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-advanced-filters" */ '../../../../pages/Search/SearchAdvancedFiltersContentPage'),
        'rhp-search-advanced-filters',
        () => require.resolveWeak('../../../../pages/Search/SearchAdvancedFiltersContentPage'),
    ),
    [SCREENS.SEARCH.NL_FILTER_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-advanced-filters" */ '../../../../pages/Search/SearchNLFilterPage'),
        'rhp-search-advanced-filters',
        () => require.resolveWeak('../../../../pages/Search/SearchNLFilterPage'),
    ),
});

const SearchSavedSearchModalStackNavigator = createModalStackNavigator<SearchSavedSearchParamList>({
    [SCREENS.SEARCH.SAVED_SEARCH_RENAME_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-saved-search" */ '../../../../pages/Search/SavedSearchRenamePage'),
        'rhp-search-saved-search',
        () => require.resolveWeak('../../../../pages/Search/SavedSearchRenamePage'),
    ),
});

const RestrictedActionModalStackNavigator = createModalStackNavigator<RestrictedActionParamList>({
    [SCREENS.RESTRICTED_ACTION_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-restricted-action" */ '../../../../pages/RestrictedAction/Workspace/WorkspaceRestrictedActionPage'),
        'rhp-restricted-action',
        () => require.resolveWeak('../../../../pages/RestrictedAction/Workspace/WorkspaceRestrictedActionPage'),
    ),
});

const SearchColumnsModalStackNavigator = createModalStackNavigator<SearchColumnsParamList>({
    [SCREENS.SEARCH.COLUMNS_RHP]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-search-columns" */ '../../../../pages/Search/SearchColumnsPage'),
        'rhp-search-columns',
        () => require.resolveWeak('../../../../pages/Search/SearchColumnsPage'),
    ),
});

const InsightsDetailsModalStackNavigator = createModalStackNavigator<InsightsDetailsParamList>({
    [SCREENS.INSIGHTS_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-insights-details" */ '../../../../pages/Insights/details/InsightsDetailsPage'),
        'rhp-insights-details',
        () => require.resolveWeak('../../../../pages/Insights/details/InsightsDetailsPage'),
    ),
    [SCREENS.INSIGHTS_EXCLUDE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-insights-details" */ '../../../../pages/Insights/exclude/InsightsExcludePage'),
        'rhp-insights-details',
        () => require.resolveWeak('../../../../pages/Insights/exclude/InsightsExcludePage'),
    ),
});

const ShareModalStackNavigator = createModalStackNavigator<ShareNavigatorParamList>({
    [SCREENS.SHARE.ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-share" */ '@pages/Share/ShareRootPage'),
        'rhp-share',
        () => require.resolveWeak('@pages/Share/ShareRootPage'),
    ),
    [SCREENS.SHARE.SHARE_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-share" */ '@pages/Share/ShareDetailsPage'),
        'rhp-share',
        () => require.resolveWeak('@pages/Share/ShareDetailsPage'),
    ),
    [SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT]: loadAttachmentModalScreen,
    [SCREENS.SHARE.SUBMIT_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-share" */ '@pages/Share/SubmitDetailsPage'),
        'rhp-share',
        () => require.resolveWeak('@pages/Share/SubmitDetailsPage'),
    ),
});

const MissingPersonalDetailsModalStackNavigator = createModalStackNavigator<MissingPersonalDetailsParamList>({
    [SCREENS.DYNAMIC_MISSING_PERSONAL_DETAILS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-missing-personal-details" */ '../../../../pages/MissingPersonalDetails'),
        'rhp-missing-personal-details',
        () => require.resolveWeak('../../../../pages/MissingPersonalDetails'),
    ),
    [SCREENS.DYNAMIC_MISSING_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-missing-personal-details" */ '../../../../pages/MissingPersonalDetails/MissingPersonalDetailsValidateCodePage'),
        'rhp-missing-personal-details',
        () => require.resolveWeak('../../../../pages/MissingPersonalDetails/MissingPersonalDetailsValidateCodePage'),
    ),
});

const AddExistingExpenseModalStackNavigator = createModalStackNavigator<AddExistingExpensesParamList>({
    [SCREENS.ADD_EXISTING_EXPENSES_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-add-existing-expense" */ '../../../../pages/AddExistingExpense'),
        'rhp-add-existing-expense',
        () => require.resolveWeak('../../../../pages/AddExistingExpense'),
    ),
});

const DebugModalStackNavigator = createModalStackNavigator<DebugParamList>({
    [SCREENS.DEBUG.REPORT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/Report/DebugReportPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/Report/DebugReportPage'),
    ),
    [SCREENS.DEBUG.REPORT_ACTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/ReportAction/DebugReportActionPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/ReportAction/DebugReportActionPage'),
    ),
    [SCREENS.DEBUG.REPORT_ACTION_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/ReportAction/DebugReportActionCreatePage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/ReportAction/DebugReportActionCreatePage'),
    ),
    [SCREENS.DEBUG.DYNAMIC_DETAILS_CONSTANT_PICKER_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/DynamicDebugDetailsConstantPickerPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/DynamicDebugDetailsConstantPickerPage'),
    ),
    [SCREENS.DEBUG.DYNAMIC_DETAILS_DATE_TIME_PICKER_PAGE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/DynamicDebugDetailsDateTimePickerPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/DynamicDebugDetailsDateTimePickerPage'),
    ),
    [SCREENS.DEBUG.TRANSACTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/Transaction/DebugTransactionPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/Transaction/DebugTransactionPage'),
    ),
    [SCREENS.DEBUG.TRANSACTION_VIOLATION_CREATE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/TransactionViolation/DebugTransactionViolationCreatePage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/TransactionViolation/DebugTransactionViolationCreatePage'),
    ),
    [SCREENS.DEBUG.TRANSACTION_VIOLATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-debug" */ '../../../../pages/Debug/TransactionViolation/DebugTransactionViolationPage'),
        'rhp-debug',
        () => require.resolveWeak('../../../../pages/Debug/TransactionViolation/DebugTransactionViolationPage'),
    ),
});

const AvatarCropModalStackNavigator = createModalStackNavigator<AvatarCropNavigatorParamList>({
    [SCREENS.AVATAR_CROP.DYNAMIC_ROOT]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-avatar-crop" */ '../../../../pages/AvatarCropPage'),
        'rhp-avatar-crop',
        () => require.resolveWeak('../../../../pages/AvatarCropPage'),
    ),
});

const ScheduleCallModalStackNavigator = createModalStackNavigator<ScheduleCallParamList>({
    [SCREENS.SCHEDULE_CALL.BOOK]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-schedule-call" */ '../../../../pages/ScheduleCall/ScheduleCallPage'),
        'rhp-schedule-call',
        () => require.resolveWeak('../../../../pages/ScheduleCall/ScheduleCallPage'),
    ),
    [SCREENS.SCHEDULE_CALL.CONFIRMATION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-schedule-call" */ '../../../../pages/ScheduleCall/ScheduleCallConfirmationPage'),
        'rhp-schedule-call',
        () => require.resolveWeak('../../../../pages/ScheduleCall/ScheduleCallConfirmationPage'),
    ),
});

const WorkspacesDomainModalStackNavigator = createModalStackNavigator<WorkspacesDomainModalNavigatorParamList>({
    [SCREENS.WORKSPACES_VERIFY_DOMAIN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/WorkspacesVerifyDomainPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/WorkspacesVerifyDomainPage'),
    ),
    [SCREENS.WORKSPACES_DOMAIN_VERIFIED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/WorkspacesDomainVerifiedPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/WorkspacesDomainVerifiedPage'),
    ),
    [SCREENS.WORKSPACES_ADD_DOMAIN]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/AddDomainPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/AddDomainPage'),
    ),
    [SCREENS.WORKSPACES_DOMAIN_ADDED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/DomainAddedPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/DomainAddedPage'),
    ),
    [SCREENS.WORKSPACES_DOMAIN_ACCESS_RESTRICTED]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/DomainAccessRestrictedPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/DomainAccessRestrictedPage'),
    ),
    [SCREENS.WORKSPACES_DOMAIN_ALREADY_EXISTS]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-workspaces-domain" */ '../../../../pages/domain/DomainAlreadyExistsPage'),
        'rhp-workspaces-domain',
        () => require.resolveWeak('../../../../pages/domain/DomainAlreadyExistsPage'),
    ),
});

const MultifactorAuthenticationStackNavigator = createModalStackNavigator<MultifactorAuthenticationParamList>({
    [SCREENS.MULTIFACTOR_AUTHENTICATION.AUTHORIZE_TRANSACTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-multifactor-authentication" */ '../../../../pages/MultifactorAuthentication/AuthorizeTransactionPage'),
        'rhp-multifactor-authentication',
        () => require.resolveWeak('../../../../pages/MultifactorAuthentication/AuthorizeTransactionPage'),
    ),
    [SCREENS.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-multifactor-authentication" */ '@pages/MultifactorAuthentication/ReviewTransactionPage'),
        'rhp-multifactor-authentication',
        () => require.resolveWeak('@pages/MultifactorAuthentication/ReviewTransactionPage'),
    ),
    [SCREENS.MULTIFACTOR_AUTHENTICATION.REVOKE]: lazyScreen(
        () => import(/* webpackChunkName: "rhp-multifactor-authentication" */ '@pages/MultifactorAuthentication/RevokePage'),
        'rhp-multifactor-authentication',
        () => require.resolveWeak('@pages/MultifactorAuthentication/RevokePage'),
    ),
});

export {
    AddPersonalBankAccountModalStackNavigator,
    AddExistingExpenseModalStackNavigator,
    AvatarCropModalStackNavigator,
    CategoriesModalStackNavigator,
    DebugModalStackNavigator,
    DomainCardModalStackNavigator,
    EditRequestStackNavigator,
    EnablePaymentsStackNavigator,
    ExpensifyCardModalStackNavigator,
    FlagCommentStackNavigator,
    InsightsDetailsModalStackNavigator,
    MergeATSFiltersModalStackNavigator,
    MergeATSApprovalModalStackNavigator,
    MergeTransactionStackNavigator,
    MissingPersonalDetailsModalStackNavigator,
    MoneyRequestModalStackNavigator,
    NewChatModalStackNavigator,
    NewReportWorkspaceSelectionModalStackNavigator,
    NewTaskModalStackNavigator,
    NewTeachersUniteNavigator,
    PrivateNotesModalStackNavigator,
    ProfileModalStackNavigator,
    ReferralModalStackNavigator,
    ReportCardActivateStackNavigator,
    ReportChangeApproverModalStackNavigator,
    ReportChangeWorkspaceModalStackNavigator,
    ChronosScheduleOOOModalStackNavigator,
    ReportDescriptionModalStackNavigator,
    ReportHistoryModalStackNavigator,
    ReportDetailsModalStackNavigator,
    ReportParticipantsModalStackNavigator,
    ReportSettingsModalStackNavigator,
    RestrictedActionModalStackNavigator,
    RoomMembersModalStackNavigator,
    ScheduleCallModalStackNavigator,
    SearchAdvancedFiltersModalStackNavigator,
    SearchColumnsModalStackNavigator,
    SearchReportActionsModalStackNavigator,
    SearchSavedSearchModalStackNavigator,
    SettingsModalStackNavigator,
    ShareModalStackNavigator,
    SignInModalStackNavigator,
    SplitDetailsModalStackNavigator,
    TagsModalStackNavigator,
    TaskModalStackNavigator,
    TransactionDuplicateStackNavigator,
    TravelModalStackNavigator,
    TwoFactorAuthenticatorStackNavigator,
    WalletStatementStackNavigator,
    WorkspaceConfirmationModalStackNavigator,
    WorkspaceDuplicateModalStackNavigator,
    PolicyCopySettingsModalStackNavigator,
    WorkspacesDomainModalStackNavigator,
    MultifactorAuthenticationStackNavigator,
};
