import type {MultifactorAuthenticationPromptType} from '@components/MultifactorAuthentication/config/types';
import type {SearchQueryString} from '@components/Search/types';

import type {ReimbursementAccountStepToOpen} from '@libs/ReimbursementAccountUtils';
import type {SearchKey} from '@libs/SearchKeyUtils';
import type {AvatarSource} from '@libs/UserAvatarUtils';

import type {AttachmentModalContainerModalProps} from '@pages/media/AttachmentModalScreen/types';

import type {IOUAction, IOURequestType, IOUType, OdometerImageType} from '@src/CONST';
import type CONST from '@src/CONST';
import type NAVIGATORS from '@src/NAVIGATORS';
import type {Route as ExpensifyRoute, Route as Routes} from '@src/ROUTES';
import type SCREENS from '@src/SCREENS';
import type {ConnectionName} from '@src/types/onyx/Policy';
import type {FileObject} from '@src/types/utils/Attachment';
import type {WebDataTransferItem} from '@src/types/utils/PlatformTypes';

import type {CommonActions, NavigationContainerRefWithCurrent, NavigationState, NavigatorScreenParams, ParamListBase, PartialRoute, PartialState, Route} from '@react-navigation/native';
import type {ValueOf} from 'type-fest';
import type {UpperCaseCharacters} from 'type-fest/source/internal';

import type {SIDEBAR_TO_SPLIT} from './linkingConfig/RELATIONS';
import type AccountSettingsParamList from './paramLists/AccountSettingsParamList';
import type DomainSettingsParamList from './paramLists/DomainSettingsParamList';
import type WorkspaceSettingsParamList from './paramLists/WorkspaceSettingsParamList';

type NavigationRef = NavigationContainerRefWithCurrent<RootNavigatorParamList>;

type GoBackAction = Extract<CommonActions.Action, {type: 'GO_BACK'}>;
type ResetAction = Extract<CommonActions.Action, {type: 'RESET'}>;
type SetParamsAction = Extract<CommonActions.Action, {type: 'SET_PARAMS'}>;
type NavigateDeprecatedAction = Extract<CommonActions.Action, {type: 'NAVIGATE_DEPRECATED'}>;

type ActionNavigate = {
    type: ValueOf<typeof CONST.NAVIGATION.ACTION_TYPE>;
    payload: {
        name?: string;
        key?: string;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        params?: any;
        path?: string;
        merge?: boolean;
    };
    source?: string;
    target?: string;
};

type StackNavigationAction = GoBackAction | ResetAction | SetParamsAction | ActionNavigate | NavigateDeprecatedAction | undefined;

type NavigationStateRoute = NavigationState['routes'][number];
type NavigationPartialRoute<TRouteName extends string = string> = PartialRoute<Route<TRouteName>>;
type State<TParamList extends ParamListBase = ParamListBase> = NavigationState<TParamList> | PartialState<NavigationState<TParamList>>;
type NavigationRoute = NavigationStateRoute | NavigationPartialRoute;

type SplitNavigatorSidebarScreen = keyof typeof SIDEBAR_TO_SPLIT;

type SplitNavigatorParamList = {
    [NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR]: SettingsSplitNavigatorParamList;
    [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]: ReportsSplitNavigatorParamList;
    [NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR]: ConciergeSplitNavigatorParamList;
    [NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR]: WorkspaceSplitNavigatorParamList;
    [NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR]: DomainSplitNavigatorParamList;
};

type SplitNavigatorBySidebar<T extends SplitNavigatorSidebarScreen> = (typeof SIDEBAR_TO_SPLIT)[T];

type BackToParams = {
    // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
    backTo?: Routes;
};

type SettingsNavigatorParamList = AccountSettingsParamList & WorkspaceSettingsParamList & DomainSettingsParamList & ReimbursementAccountNavigatorParamList;

type DomainCardNavigatorParamList = {
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_DETAIL]: {
        cardID: string;
    };
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_REPORT_FRAUD]: {
        cardID: string;
    };
    [SCREENS.DOMAIN_CARD.DOMAIN_CARD_CONFIRM_VALIDATE_CODE]: {
        cardID: string;
    };
};

type TravelCVVNavigatorParamList = {
    [SCREENS.SETTINGS.WALLET.TRAVEL_CVV]: undefined;
    [SCREENS.SETTINGS.WALLET.TRAVEL_CVV_VERIFY_ACCOUNT]: undefined;
};

type TwoFactorAuthNavigatorParamList = {
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_ROOT]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY_ACCOUNT]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_VERIFY]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.DYNAMIC_SUCCESS]: {policyID?: string; forceSetup?: string};
    [SCREENS.TWO_FACTOR_AUTH.ENABLED]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.SUCCESS]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.DISABLE]: undefined;
    [SCREENS.TWO_FACTOR_AUTH.DISABLED]: undefined;
};

type NewChatNavigatorParamList = {
    [SCREENS.NEW_CHAT.ROOT]: undefined;
    [SCREENS.NEW_CHAT.NEW_CHAT_CONFIRM]: undefined;
    [SCREENS.NEW_CHAT.NEW_CHAT_EDIT_NAME]: undefined;
};

type DetailsNavigatorParamList = {
    [SCREENS.DETAILS_ROOT]: {
        login: string;
        reportID: string;
    };
};

type ProfileNavigatorParamList = {
    [SCREENS.DYNAMIC_PROFILE]: {
        accountID: string;
        reportID: string;
        login?: string;
    };
};

type NewReportWorkspaceSelectionNavigatorParamList = {
    [SCREENS.NEW_REPORT_WORKSPACE_SELECTION.DYNAMIC_ROOT]: {
        isMovingExpenses?: boolean;
    };
};

type ReportDetailsNavigatorParamList = {
    [SCREENS.REPORT_DETAILS.DYNAMIC_ROOT]: {
        reportID: string;
    };
    [SCREENS.REPORT_DETAILS.DYNAMIC_SHARE_CODE]: {
        reportID: string;
        shouldShowQRCodeOnly?: string;
    };
    [SCREENS.REPORT_DETAILS.DYNAMIC_EXPORT]: {
        reportID: string;
        policyID: string;
        connectionName: ConnectionName;
    };
    [SCREENS.REPORT_DETAILS.DYNAMIC_SHARE_REPORT]: {
        reportID: string;
    };
};

type ReportCardActivateNavigatorParamList = {
    [SCREENS.REPORT_CARD_ACTIVATE]: {
        reportID: string;
        cardID: string;
        reportActionID?: string;
    };
};

type ReportChangeWorkspaceNavigatorParamList = {
    [SCREENS.REPORT_CHANGE_WORKSPACE.DYNAMIC_ROOT]: {
        reportID: string;
    };
};

type ReportSettingsNavigatorParamList = {
    [SCREENS.REPORT_SETTINGS.DYNAMIC_ROOT]: {
        reportID: string;
    };
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_NAME]: {
        reportID: string;
    };
    [SCREENS.REPORT_SETTINGS.DYNAMIC_NOTIFICATION_PREFERENCES]: {
        notificationReportID: string;
    };
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_WRITE_CAPABILITY]: {
        reportID: string;
    };
    [SCREENS.REPORT_SETTINGS.DYNAMIC_SETTINGS_VISIBILITY]: {
        reportID: string;
    };
    [SCREENS.REPORT_SETTINGS.COLUMNS]: {
        reportID: string;
    };
};

type ReportDescriptionNavigatorParamList = {
    [SCREENS.DYNAMIC_REPORT_DESCRIPTION]: {
        reportID: string;
    };
};

type ReportHistoryNavigatorParamList = {
    [SCREENS.DYNAMIC_REPORT_HISTORY]: {
        reportID: string;
    };
};

type ChronosScheduleOOONavigatorParamList = {
    [SCREENS.CHRONOS_SCHEDULE_OOO_ROOT]: {
        reportID: string;
    };
};

type ParticipantsNavigatorParamList = {
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_ROOT]: {
        reportID: string;
    };
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_INVITE]: {
        reportID: string;
    };
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_DETAILS]: {
        reportID: string;
        accountID: string;
    };
    [SCREENS.REPORT_PARTICIPANTS.DYNAMIC_ROLE]: {
        reportID: string;
        accountID: string;
    };
};

type RoomMembersNavigatorParamList = {
    [SCREENS.ROOM_MEMBERS.DYNAMIC_ROOT]: {
        reportID: string;
    };
    [SCREENS.ROOM_MEMBERS.DYNAMIC_INVITE]: {
        reportID: string;
        role?: 'accountant';
    };
    [SCREENS.ROOM_MEMBERS.DYNAMIC_DETAILS]: {
        reportID: string;
        accountID: string;
    };
};

type MoneyRequestNavigatorParamList = {
    [SCREENS.MONEY_REQUEST.CREATE_BILL]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SEND_FROM]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_EDIT_REPORT]: {
        action: IOUAction;
        iouType: IOUType;
        reportID: string;
        shouldTurnOffSelectionMode?: boolean;
        transactionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_REPORT]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_COMPANY_INFO]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_PARTICIPANTS]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;

        /** Whether to limit the destination list to workspaces only (e.g. "Submit to my employer" on the Submit plan) */
        isWorkspacesOnly?: string;

        /** Whether owned workspace chats should be left out of the picker (sent as the string 'true' when on) */
        shouldExcludeWorkspaces?: string;

        /** Whether the page was opened from the confirmation's "To" row, so a selection returns to it (sent as the string 'true' when on) */
        isFromConfirmation?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DATE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESCRIPTION]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_CATEGORY]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportActionID?: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_VENDOR]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportActionID?: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_VENDOR_CREATE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportActionID?: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_REUSE_ROUTE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_CATEGORY_CREATE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAX_AMOUNT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAG]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID: string;
        orderWeight: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TAX_RATE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_EDIT_MULTIPLE]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_EDIT_MULTIPLE_CATEGORY]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_EDIT_MULTIPLE_TAG]: {
        tagListIndex: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_EDIT_MULTIPLE_TAX]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_EDIT_MULTIPLE_ATTENDEES]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_WAYPOINT]: {
        iouType: IOUType;
        reportID: string;
        action: IOUAction;
        pageIndex: string;
        transactionID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_MERCHANT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID?: string;
    };
    [SCREENS.IOU_SEND.ENABLE_PAYMENTS]: undefined;
    [SCREENS.IOU_SEND.ADD_DEBIT_CARD]: undefined;
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_MAP]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: Routes;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_MANUAL]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_GPS]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_DISTANCE_ODOMETER]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.ODOMETER_IMAGE]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
        imageType: OdometerImageType;
        isEditingConfirmation?: string;
    };
    [SCREENS.MONEY_REQUEST.GPS_TRIP_EDIT]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.CREATE]: {
        iouType: IOUType;
        reportID: string;
        transactionID: string;

        // These are not used in the screen, but are needed for the navigation
        // for IOURequestStepDistance and IOURequestStepAmount components
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: never;
        action: never;
        pageIndex?: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.START]: {
        iouType: IOUType;
        reportID: string;
        transactionID: string;
        iouRequestType: IOURequestType;
    };
    [SCREENS.MONEY_REQUEST.STEP_AMOUNT]: {
        iouType: IOUType;
        reportID: string;
        transactionID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: Routes;
        action: IOUAction;
        pageIndex?: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DISTANCE_RATE]: {
        action: IOUAction;
        iouType: ValueOf<typeof CONST.IOU.TYPE>;
        transactionID: string;
        reportID: string;
        reportActionID?: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_CONFIRMATION]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        pageIndex?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
        participantsAutoAssigned?: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SCAN]: {
        action: IOUAction;
        iouType: IOUType;
        transactionID: string;
        reportID: string;
        backToReport?: string;

        /** Page of a draft receipt taken over several photos that the new photo replaces, counted from 1 */
        receiptPage?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_RECEIPT_VIEW]: {
        transactionID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_ADD_RECEIPT_PAGE]: {
        /** ID of the draft transaction whose receipt gets more pages */
        transactionID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_HOLD_REASON]: {
        /** ID of the transaction the page was opened for */
        transactionID: string;

        /** ID of the report that user is providing hold reason to */
        /** Deliberately not named `reportID` so it cannot inherit the base path's report. */
        holdReportID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE]: {
        /** Deliberately not named `reportID` so it cannot inherit the base path's report. */
        splitReportID: string;
        /** Deliberately not named `transactionID` so it cannot collide with the `transactionID` query param used by the expense step screens nested under this dynamic route. */
        originalTransactionID: string;
        splitExpenseTransactionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_SEARCH]: {
        splitReportID: string;
        originalTransactionID: string;
        splitExpenseTransactionID?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_CREATE_DATE_RANGE]: {
        splitReportID: string;
        originalTransactionID: string;
    };
    [SCREENS.MONEY_REQUEST.REJECT]: {
        /** ID of the transaction the page was opened for */
        transactionID: string;

        /** ID of the report that user is providing hold reason to */
        reportID: string;

        /** Link to previous page */
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: ExpensifyRoute;
    };
    [SCREENS.MONEY_REQUEST.REPORT_REJECT]: {
        /** ID of the expense report being rejected */
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ATTENDEES]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_ACCOUNTANT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_UPGRADE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        upgradeBackTo?: Routes;
        upgradePath?: ValueOf<typeof CONST.UPGRADE_PATHS>;
        shouldSubmitExpense?: boolean;
        shouldReturnToConfirmation?: boolean;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_TIME_EDIT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.DYNAMIC_STEP_SUBRATE_EDIT]: {
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        reportID: string;
        backToReport?: string;
        action: IOUAction;
        pageIndex: string;
        transactionID: string;
    };
    [SCREENS.MONEY_REQUEST.DISTANCE_CREATE]: {
        iouType: IOUType;
        reportID: string;
        transactionID: string;

        // This is not used in the screen, but is needed for navigation in IOURequestStepDistanceMap.
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: never;
        action: IOUAction;
        pageIndex?: string;
        backToReport?: string;
        reportActionID?: string;
    };
    [SCREENS.SET_DEFAULT_WORKSPACE]: {
        navigateTo?: Routes;
    };
    [SCREENS.MONEY_REQUEST.STEP_TIME_RATE]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_HOURS]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID: string;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.STEP_HOURS_EDIT]: {
        action: IOUAction;
        iouType: Exclude<IOUType, typeof CONST.IOU.TYPE.REQUEST | typeof CONST.IOU.TYPE.SEND>;
        transactionID: string;
        reportID: string;
        reportActionID: string;
        backToReport?: string;
    };
};

type WorkspaceConfirmationNavigatorParamList = {
    [SCREENS.WORKSPACE_CONFIRMATION.DYNAMIC_ROOT]: undefined;
    [SCREENS.WORKSPACE_CONFIRMATION.OWNER_SELECTOR]: undefined;
    [SCREENS.WORKSPACE_CONFIRMATION.PLAN_TYPE_SELECTOR]: undefined;
    [SCREENS.WORKSPACE_CONFIRMATION.SUCCESS]: undefined;
    [SCREENS.CURRENCY.DYNAMIC_SELECTION]: undefined;
};

type WorkspaceDuplicateNavigatorParamList = {
    [SCREENS.WORKSPACE_DUPLICATE.ROOT]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE_DUPLICATE.SELECT_FEATURES]: {
        policyID: string;
    };
};

type PolicyCopySettingsNavigatorParamList = {
    [SCREENS.POLICY_COPY_SETTINGS.ROOT]: {
        policyID: string;
    };
    [SCREENS.POLICY_COPY_SETTINGS.SELECT_FEATURES]: {
        policyID: string;
    };
    [SCREENS.POLICY_COPY_SETTINGS.UPGRADE]: {
        policyID: string;
    };
    [SCREENS.POLICY_COPY_SETTINGS.CONFIRM]: {
        policyID: string;
    };
};

type NewTaskNavigatorParamList = {
    [SCREENS.NEW_TASK.DYNAMIC_ROOT]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.NEW_TASK.DYNAMIC_TASK_ASSIGNEE]: undefined;
    [SCREENS.NEW_TASK.DYNAMIC_TASK_SHARE_DESTINATION_SELECTOR]: undefined;
    [SCREENS.NEW_TASK.DYNAMIC_TASK_DETAILS]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.NEW_TASK.DYNAMIC_TASK_TITLE]: undefined;
    [SCREENS.NEW_TASK.DYNAMIC_TASK_DESCRIPTION]: undefined;
};

type TeachersUniteNavigatorParamList = {
    [SCREENS.SAVE_THE_WORLD.ROOT]: undefined;
    [SCREENS.I_KNOW_A_TEACHER]: undefined;
    [SCREENS.I_AM_A_TEACHER]: undefined;
};

type TaskDetailsNavigatorParamList = {
    [SCREENS.DYNAMIC_TASK_TITLE]: {
        reportID: string;
    };
    [SCREENS.DYNAMIC_TASK_ASSIGNEE]: {
        reportID: string;
    };
};

type EnablePaymentsNavigatorParamList = {
    [SCREENS.ENABLE_PAYMENTS_ROOT]: undefined;
};

type SplitDetailsNavigatorParamList = {
    [SCREENS.SPLIT_DETAILS.DYNAMIC_ROOT]: {
        reportID: string;
        reportActionID: string;
    };
    [SCREENS.SPLIT_DETAILS.EDIT_REQUEST]: {
        field: string;
        reportID: string;
        reportActionID: string;
        currency: string;
        tagIndex: string;
    };
};

type AddPersonalBankAccountNavigatorParamList = {
    [SCREENS.ADD_PERSONAL_BANK_ACCOUNT_ROOT]: {
        subPage?: string;

        /** Whether the user is editing one of the sub pages */
        action?: 'edit';
    };
};

type ReimbursementAccountNavigatorParamList = {
    [SCREENS.REIMBURSEMENT_ACCOUNT_ROOT]: {
        stepToOpen?: ReimbursementAccountStepToOpen;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
        policyID?: string;
        bankAccountID?: string;
        isChangingBankAccount?: boolean;
    };
    [SCREENS.REIMBURSEMENT_ACCOUNT_USD]: {
        page?: string;
        subPage?: string;
        action?: 'edit';
        policyID?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- backTo is a temporary param will be removed after https://github.com/Expensify/App/issues/73825 is done
        backTo?: Routes;
    };
    [SCREENS.REIMBURSEMENT_ACCOUNT_NON_USD]: {
        page?: string;
        subPage?: string;
        action?: 'edit';
        policyID?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- backTo is a temporary param will be removed after https://github.com/Expensify/App/issues/73825 is done
        backTo?: Routes;
    };
    [SCREENS.REIMBURSEMENT_ACCOUNT_ABA_WITHDRAWAL]: {
        subPage?: string;
        policyID?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- backTo is a temporary param will be removed after https://github.com/Expensify/App/issues/73825 is done
        backTo?: Routes;
    };
    [SCREENS.DYNAMIC_REIMBURSEMENT_ACCOUNT_VERIFY_ACCOUNT]: {
        policyID?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- backTo is a temporary param will be removed after https://github.com/Expensify/App/issues/73825 is done
        backTo?: Routes;
        /** Option picked before validation */
        setupType?: ValueOf<typeof CONST.BANK_ACCOUNT.SETUP_TYPE>;
        /** Whether to start the non-USD flow after validation */
        isNonUSDSetup?: string;
    };
};

type ReimbursementAccountEnterSignerInfoNavigatorParamList = {
    [SCREENS.DYNAMIC_REIMBURSEMENT_ACCOUNT_ENTER_SIGNER_INFO]: {
        policyID: string;
        bankAccountID: string;
        isCompleted: string;
        subPage?: string;
        action?: 'edit';
    };
};

type ConnectExistingBankAccountNavigatorParamList = {
    [SCREENS.CONNECT_EXISTING_BUSINESS_BANK_ACCOUNT_ROOT]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- backTo is a temporary param will be removed after https://github.com/Expensify/App/issues/73825 is done
        backTo?: Routes;
        /** Identifies the entry point that opened this screen, so shared logic can branch on intent */
        source?: ValueOf<typeof CONST.BANK_ACCOUNT.CONNECT_EXISTING_SOURCE>;
    };
};

type WalletStatementNavigatorParamList = {
    [SCREENS.WALLET_STATEMENT_ROOT]: {
        /** The statement year and month as one string, i.e. 202110 */
        yearMonth: string;
    };
};

type FlagCommentNavigatorParamList = {
    [SCREENS.DYNAMIC_FLAG_COMMENT]: {
        reportID: string;
        reportActionID: string;
    };
};

type EditRequestNavigatorParamList = {
    [SCREENS.EDIT_REQUEST.DYNAMIC_REPORT_FIELD]: {
        fieldID: string;
        reportID: string;
        policyID: string;
    };
};

type SignInNavigatorParamList = {
    [SCREENS.SIGN_IN_ROOT]: undefined;
};

type FeatureTrainingNavigatorParamList = {
    [SCREENS.FEATURE_TRAINING_ROOT]: undefined;
    [SCREENS.AUTO_SUBMIT_ROOT]: undefined;
    [SCREENS.DYNAMIC_CHANGE_POLICY_EDUCATIONAL_ROOT]: undefined;
    [SCREENS.DYNAMIC_PAYMENT_DETAILS_ROOT]: {
        reportID: string;
    };
};

type ReferralDetailsNavigatorParamList = {
    [SCREENS.DYNAMIC_REFERRAL_DETAILS]: {
        contentType: ValueOf<typeof CONST.REFERRAL_PROGRAM.CONTENT_TYPES>;
    };
};

type PrivateNotesNavigatorParamList = {
    [SCREENS.DYNAMIC_PRIVATE_NOTES_LIST]: {
        reportID: string;
    };
    [SCREENS.DYNAMIC_PRIVATE_NOTES_EDIT]: {
        reportID: string;
        accountID: string;
    };
};

type TransactionDuplicateNavigatorParamList = {
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REVIEW]: {
        reportID: string;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_MERCHANT]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CATEGORY]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_TAG]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_DESCRIPTION]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_TAX_CODE]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_BILLABLE]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_REIMBURSABLE]: {
        reportID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TRANSACTION_DUPLICATE.DYNAMIC_CONFIRMATION]: {
        reportID: string;
    };
};

type MergeTransactionNavigatorParamList = {
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_LIST_PAGE]: {
        transactionID: string;
        isOnSearch?: boolean;
    };
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_RECEIPT_PAGE]: {
        transactionID: string;
        isOnSearch?: boolean;
    };
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_DETAILS_PAGE]: {
        transactionID: string;
        isOnSearch?: boolean;
    };
    [SCREENS.MERGE_TRANSACTION.DYNAMIC_CONFIRMATION_PAGE]: {
        transactionID: string;
        isOnSearch?: boolean;
    };
};

type WorkspacesDomainModalNavigatorParamList = {
    [SCREENS.WORKSPACES_VERIFY_DOMAIN]: {
        domainAccountID: number;
    };
    [SCREENS.WORKSPACES_DOMAIN_VERIFIED]: {
        domainAccountID: number;
    };
    [SCREENS.WORKSPACES_ADD_DOMAIN]: undefined;
    [SCREENS.WORKSPACES_DOMAIN_ADDED]: {
        domainAccountID: number;
    };
    [SCREENS.WORKSPACES_DOMAIN_ACCESS_RESTRICTED]: {
        domainAccountID: number;
    };
    [SCREENS.WORKSPACES_DOMAIN_ALREADY_EXISTS]: {
        domainAccountID: number;
    };
};

type AvatarCropNavigatorParamList = {
    [SCREENS.AVATAR_CROP.DYNAMIC_ROOT]: undefined;
};

type RightModalNavigatorParamList = {
    [SCREENS.RIGHT_MODAL.SETTINGS]: NavigatorScreenParams<SettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TWO_FACTOR_AUTH]: NavigatorScreenParams<TwoFactorAuthNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.NEW_CHAT]: NavigatorScreenParams<NewChatNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.DETAILS]: NavigatorScreenParams<DetailsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.PROFILE]: NavigatorScreenParams<ProfileNavigatorParamList>;
    [SCREENS.SETTINGS.SHARE_CODE]: undefined;
    [SCREENS.RIGHT_MODAL.NEW_REPORT_WORKSPACE_SELECTION]: NavigatorScreenParams<NewReportWorkspaceSelectionNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_DETAILS]: NavigatorScreenParams<ReportDetailsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_CARD_ACTIVATE]: NavigatorScreenParams<ReportCardActivateNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_CHANGE_WORKSPACE]: NavigatorScreenParams<ReportChangeWorkspaceNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_SETTINGS]: NavigatorScreenParams<ReportSettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SETTINGS_CATEGORIES]: NavigatorScreenParams<SettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SETTINGS_TAGS]: NavigatorScreenParams<SettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.EXPENSIFY_CARD]: NavigatorScreenParams<SettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.DOMAIN_CARD]: NavigatorScreenParams<SettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TRAVEL_CVV]: NavigatorScreenParams<TravelCVVNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_DESCRIPTION]: NavigatorScreenParams<ReportDescriptionNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_HISTORY]: NavigatorScreenParams<ReportHistoryNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.CHRONOS_SCHEDULE_OOO]: NavigatorScreenParams<ChronosScheduleOOONavigatorParamList>;
    [SCREENS.RIGHT_MODAL.PARTICIPANTS]: NavigatorScreenParams<ParticipantsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.ROOM_MEMBERS]: NavigatorScreenParams<RoomMembersNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.MONEY_REQUEST]: NavigatorScreenParams<MoneyRequestNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.WORKSPACE_CONFIRMATION]: NavigatorScreenParams<WorkspaceConfirmationNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.WORKSPACE_DUPLICATE]: NavigatorScreenParams<WorkspaceDuplicateNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.POLICY_COPY_SETTINGS]: NavigatorScreenParams<PolicyCopySettingsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.NEW_TASK]: NavigatorScreenParams<NewTaskNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TEACHERS_UNITE]: NavigatorScreenParams<TeachersUniteNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TASK_DETAILS]: NavigatorScreenParams<TaskDetailsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.ENABLE_PAYMENTS]: NavigatorScreenParams<EnablePaymentsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SPLIT_DETAILS]: NavigatorScreenParams<SplitDetailsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.ADD_PERSONAL_BANK_ACCOUNT]: NavigatorScreenParams<AddPersonalBankAccountNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.WALLET_STATEMENT]: NavigatorScreenParams<WalletStatementNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.FLAG_COMMENT]: NavigatorScreenParams<FlagCommentNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.EDIT_REQUEST]: NavigatorScreenParams<EditRequestNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SIGN_IN]: NavigatorScreenParams<SignInNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.REFERRAL]: NavigatorScreenParams<ReferralDetailsNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.PRIVATE_NOTES]: NavigatorScreenParams<PrivateNotesNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TRANSACTION_DUPLICATE]: NavigatorScreenParams<TransactionDuplicateNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.TRAVEL]: NavigatorScreenParams<TravelNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SEARCH_REPORT_ACTIONS]: NavigatorScreenParams<SearchReportActionsParamList>;
    [SCREENS.RIGHT_MODAL.RESTRICTED_ACTION]: NavigatorScreenParams<RestrictedActionParamList>;
    [SCREENS.RIGHT_MODAL.SEARCH_ADVANCED_FILTERS]: NavigatorScreenParams<SearchAdvancedFiltersParamList>;
    [SCREENS.RIGHT_MODAL.RECRUITING_MERGE_IMPORT_SETTINGS]: NavigatorScreenParams<MergeATSFiltersNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.RECRUITING_MERGE_APPROVAL]: NavigatorScreenParams<MergeATSApprovalNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SEARCH_SAVE]: undefined;
    [SCREENS.RIGHT_MODAL.SEARCH_SAVED_SEARCH]: NavigatorScreenParams<SearchSavedSearchParamList>;
    [SCREENS.RIGHT_MODAL.MISSING_PERSONAL_DETAILS]: NavigatorScreenParams<MissingPersonalDetailsParamList>;
    [SCREENS.RIGHT_MODAL.DEBUG]: NavigatorScreenParams<DebugParamList>;
    [SCREENS.RIGHT_MODAL.AVATAR_CROP]: NavigatorScreenParams<AvatarCropNavigatorParamList>;
    [SCREENS.MONEY_REQUEST.DYNAMIC_SPLIT_EXPENSE_EDIT]: {
        reportID: string;
        /** Inherited from the base path's `originalTransactionID` query param (see DYNAMIC_SPLIT_EXPENSE). */
        originalTransactionID: string;
        editSplitExpenseTransactionID?: string;
    };
    [SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE]: NavigatorScreenParams<{reportId: string | undefined}>;
    [SCREENS.RIGHT_MODAL.SCHEDULE_CALL]: NavigatorScreenParams<ScheduleCallParamList>;
    [SCREENS.RIGHT_MODAL.REPORT_CHANGE_APPROVER]: NavigatorScreenParams<ReportChangeApproverParamList>;
    [SCREENS.RIGHT_MODAL.MERGE_TRANSACTION]: NavigatorScreenParams<MergeTransactionNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.EXPENSE_REPORT]: {
        reportID: string;
        /** When 'true', the report opens scrolled to its latest message instead of the top (used by the "X Replies" link). */
        shouldScrollToLatest?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.RIGHT_MODAL.AGENT_REPORT]: {
        reportID: string;
    };
    [SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT]: {
        reportID: string;
        /** When 'true', the report opens scrolled to its latest message instead of the top (used by the "X Replies" link). */
        shouldScrollToLatest?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.RIGHT_MODAL.SEARCH_REPORT]: {
        reportID: string;
        reportActionID?: string;
        /** The expense thread that holds `reportActionID` when a one-expense report shows that thread's comment inline */
        transactionThreadReportID?: string;
        anchorTransactionID?: string;
        shouldReplaceWithExpenseReportRHP?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.RIGHT_MODAL.DOMAIN]: NavigatorScreenParams<WorkspacesDomainModalNavigatorParamList>;
    [SCREENS.RIGHT_MODAL.SEARCH_COLUMNS]: NavigatorScreenParams<SearchColumnsParamList>;
    [SCREENS.RIGHT_MODAL.INSIGHTS_DETAILS]: NavigatorScreenParams<InsightsDetailsParamList>;
    [SCREENS.RIGHT_MODAL.MULTIFACTOR_AUTHENTICATION]: NavigatorScreenParams<MultifactorAuthenticationParamList>;
};

type TravelNavigatorParamList = {
    [SCREENS.TRAVEL.MY_TRIPS]: {
        policyID: string;
    };
    [SCREENS.TRAVEL.TRAVEL_DOT_LINK_WEB_VIEW]: {
        token: string;
        isTestAccount?: string;
        redirectUrl?: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_TRIP_SUMMARY]: {
        reportID: string;
        transactionID: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_TRIP_DETAILS]: {
        reportID: string;
        transactionID: string;
        sequenceIndex: string;
        pnr: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_BOOKING_REJECT]: {
        reportID: string;
        pnrID: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_DOMAIN_PERMISSION_INFO]: {
        domain: string;
        policyID?: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_WORKSPACE_CONFIRMATION]: undefined;
    [SCREENS.TRAVEL.DYNAMIC_PUBLIC_DOMAIN_ERROR]: {
        policyID?: string;
    };
    [SCREENS.TRAVEL.DYNAMIC_UPGRADE]: undefined;
    [SCREENS.TRAVEL.DYNAMIC_VERIFY_ACCOUNT]: {
        policyID?: string;
    };
    [SCREENS.TRAVEL.ENABLE]: {policyID: string; subPage?: string; action?: 'edit'};
};

/** The Concierge page shows the same report screen as the Inbox, for the Concierge DM and its threads */
type ConciergeSplitNavigatorParamList = {
    [SCREENS.CONCIERGE_SIDEBAR]: undefined;
    [SCREENS.REPORT]: ReportsSplitNavigatorParamList[typeof SCREENS.REPORT];
};

type ReportsSplitNavigatorParamList = {
    [SCREENS.INBOX]: undefined;
    [SCREENS.REPORT]: {
        reportID: string;
        reportActionID?: string;
        openOnAdminRoom?: boolean;
        referrer?: string;
        /** Submit-via-PDF secure access link key. When present, the viewer is validated and joined to the report. */
        secureKey?: string;
        /**
         * Set when reportID is a client-generated optimistic ID for a chat that doesn't exist on the server yet
         * Suppresses openReport until the report exists locally.
         */
        isPendingCreation?: string;
        /** The report the user was viewing when they opened Concierge from the side-pane button (native), so Concierge can act on it. */
        sourceReportID?: string;
        /** The workspace whose page the user was viewing when they opened Concierge from the side-pane button (native), so Concierge can act on it. */
        sourcePolicyID?: string;
        /** When 'true', a money-request report opens scrolled to its latest message instead of the top (used by the "X Replies" link). */
        shouldScrollToLatest?: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.REPORT_ATTACHMENTS]: AttachmentModalScreensParamList[typeof SCREENS.REPORT_ATTACHMENTS];
};

type SettingsSplitNavigatorParamList = {
    [SCREENS.SETTINGS.ROOT]: undefined;
    [SCREENS.SETTINGS.PREFERENCES.ROOT]: undefined;
    [SCREENS.SETTINGS.SECURITY]: undefined;
    [SCREENS.SETTINGS.COPILOT]: undefined;
    [SCREENS.SETTINGS.PROFILE.ROOT]?: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.SETTINGS.WALLET.ROOT]: undefined;
    [SCREENS.SETTINGS.AGENTS.ROOT]: undefined;
    [SCREENS.SETTINGS.CONNECTIONS.ROOT]: undefined;
    [SCREENS.SETTINGS.RULES.ROOT]: undefined;
    [SCREENS.SETTINGS.ABOUT]: undefined;
    [SCREENS.SETTINGS.HELP]: undefined;
    [SCREENS.SETTINGS.TROUBLESHOOT]: undefined;
    [SCREENS.SETTINGS.SAVE_THE_WORLD]: undefined;
    [SCREENS.SETTINGS.SUBSCRIPTION.ROOT]?: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
};

type WorkspaceSplitNavigatorParamList = {
    [SCREENS.WORKSPACE.INITIAL]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.PROFILE]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.EXPENSIFY_CARD]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.COMPANY_CARDS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.MCP]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RECEIPT_PARTNERS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.CONNECTIONS]: {
        policyID: string;
        newConnectionName?: ConnectionName;
        integrationToDisconnect?: ConnectionName;
        shouldDisconnectIntegrationBeforeConnecting?: boolean;
        isIntuitEnterpriseSuite?: string;
        tab?: ValueOf<typeof CONST.TAB.CONNECTIONS>;
        isSandbox?: string;
    };
    [SCREENS.WORKSPACE.DYNAMIC_RECEIPT_PARTNERS_INVITE]: {
        policyID: string;
        integration: string;
    };
    [SCREENS.WORKSPACE.RECEIPT_PARTNERS_CHANGE_BILLING_ACCOUNT]: {
        policyID: string;
        integration: ValueOf<typeof CONST.POLICY.RECEIPT_PARTNERS.NAME>;
    };

    [SCREENS.WORKSPACE.DYNAMIC_RECEIPT_PARTNERS_INVITE_EDIT]: {
        policyID: string;
        integration: string;
    };
    [SCREENS.WORKSPACE.DYNAMIC_WORKSPACE_COMPANY_CARDS_ADD_NEW]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.COMPANY_CARDS_IMPORT_SPREADSHEET]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.COMPANY_CARDS_IMPORTED]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.COMPANY_CARDS_LAYOUT_NAME]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.PER_DIEM]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.WORKFLOWS]: {
        policyID: string;
        /** Query param that deep-links straight to a Workflows tab. Falls back to the persisted tab, then Submissions. */
        tab?: ValueOf<typeof CONST.TAB.WORKFLOWS>;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_NEW]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_EDIT]: {
        policyID: string;
        firstApproverEmail: string;
        memberEmail?: string;
        memberToMove?: string;
    };
    [SCREENS.WORKSPACE.DYNAMIC_WORKFLOWS_APPROVALS_EXPENSES_FROM]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER]: {
        policyID: string;
        approverIndex: number;
        chooserApproverEmail?: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVER_CHANGE]: {
        policyID: string;
        approverIndex: number;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_APPROVAL_LIMIT]: {
        policyID: string;
        approverIndex: number;

        /** Whether the page was reached by picking a new approver, rather than by opening an approver already in the workflow */
        isAddingApprover?: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_APPROVALS_FORK]: {
        policyID: string;
        firstApproverEmail: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_FREQUENCY]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_CURRENCY_CONVERSION_FEES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_REIMBURSEMENT_COUNTRIES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_MONTHLY_OFFSET]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_WEEKLY_OFFSET]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.WORKFLOWS_AUTO_REPORTING_SEMI_MONTHLY_OFFSET]: {
        policyID: string;
        submission: ValueOf<typeof CONST.POLICY.SEMI_MONTHLY_SUBMISSIONS>;
    };
    [SCREENS.WORKSPACE.INVOICES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.MEMBERS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.AGENTS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ROOMS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.CATEGORIES]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.VENDORS]: {
        policyID: string;
    };
    [SCREENS.SETTINGS_CATEGORIES.SETTINGS_CATEGORIES_ROOT]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.MORE_FEATURES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.HR]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RECRUITING]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.TAGS]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.SETTINGS_TAGS.SETTINGS_TAGS_ROOT]: {
        policyID: string;
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.WORKSPACE.TAXES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.REPORTS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.DISTANCE_RATES]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.TRAVEL]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.ROOT]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_ADVANCED]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_ACCOUNT_SELECTOR]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_INVOICE_ACCOUNT_SELECTOR]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_FX_EXPENSE_ACCOUNT_SELECTOR]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CLASSES_DISPLAYED_AS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_CUSTOMERS_DISPLAYED_AS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.ACCOUNTING.QUICKBOOKS_ONLINE_LOCATIONS_DISPLAYED_AS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RULES]: {
        policyID: string;

        /** Preselects a Rules tab. The page otherwise restores the last one used. */
        tab?: string;
    };
    [SCREENS.WORKSPACE.TIME_TRACKING]: {
        policyID: string;
    };
};

type DomainSplitNavigatorParamList = {
    [SCREENS.DOMAIN.INITIAL]: {
        domainAccountID: number;
    };
    [SCREENS.DOMAIN.SAML]: {
        domainAccountID: number;
    };
    [SCREENS.DOMAIN.ADMINS]: {
        domainAccountID: number;
    };
    [SCREENS.DOMAIN.MEMBERS]: {
        domainAccountID: number;
    };
    [SCREENS.DOMAIN.RESET_DOMAIN]: {
        domainAccountID: number;
        accountID: number;
    };
    [SCREENS.DOMAIN.GROUPS]: {
        domainAccountID: number;
    };
};

type OnboardingModalNavigatorParamList = {
    [SCREENS.ONBOARDING.PERSONAL_DETAILS]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
    };
    [SCREENS.ONBOARDING.PRIVATE_DOMAIN]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
        isJoinWorkspaceTask?: string;
        reportID?: string;
    };
    [SCREENS.ONBOARDING.WORKSPACES]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
        isJoinWorkspaceTask?: string;
        shouldCreateJoinWorkspaceTaskOnExit?: string;
    };
    [SCREENS.ONBOARDING.PURPOSE]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
    };
    [SCREENS.ONBOARDING.EMPLOYEES]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
    };
    [SCREENS.ONBOARDING.ACCOUNTING]: undefined;
    [SCREENS.ONBOARDING.INTERESTED_FEATURES]: undefined;
    [SCREENS.ONBOARDING.WORK_EMAIL]: {isJoinWorkspaceTask?: string; reportID?: string};
    [SCREENS.ONBOARDING.WORK_EMAIL_VALIDATION]: {isJoinWorkspaceTask?: string; reportID?: string};
    [SCREENS.ONBOARDING.PERSONAL_TRACK_GOAL]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: string;
    };
};

type MigratedUserModalNavigatorParamList = {
    [SCREENS.MIGRATED_USER_WELCOME_MODAL.DYNAMIC_ROOT]: undefined;
};

type SubmitPlanModalNavigatorParamList = {
    [SCREENS.SUBMIT_PLAN_WELCOME_MODAL.DYNAMIC_ROOT]: undefined;
};

type TestDriveDemoNavigatorParamList = {
    [SCREENS.TEST_DRIVE_DEMO.ROOT]: undefined;
};

type WorkspaceNavigatorParamList = {
    [SCREENS.WORKSPACES_LIST]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.DOMAINS_LIST]: undefined;
    [NAVIGATORS.WORKSPACE_SPLIT_NAVIGATOR]: NavigatorScreenParams<WorkspaceSplitNavigatorParamList>;
    [NAVIGATORS.DOMAIN_SPLIT_NAVIGATOR]: NavigatorScreenParams<DomainSplitNavigatorParamList>;
};

type TabNavigatorParamList = {
    [SCREENS.HOME]: undefined;
    [NAVIGATORS.REPORTS_SPLIT_NAVIGATOR]:
        | (NavigatorScreenParams<ReportsSplitNavigatorParamList> & {
              shouldDeferInitialReportActions?: true;
          })
        | {
              shouldDeferInitialReportActions?: true;
          }
        | undefined;
    [NAVIGATORS.CONCIERGE_SPLIT_NAVIGATOR]: NavigatorScreenParams<ConciergeSplitNavigatorParamList> | undefined;
    [NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR]: NavigatorScreenParams<SearchFullscreenNavigatorParamList>;
    [NAVIGATORS.SETTINGS_SPLIT_NAVIGATOR]: NavigatorScreenParams<SettingsSplitNavigatorParamList>;
    [NAVIGATORS.WORKSPACE_NAVIGATOR]: NavigatorScreenParams<WorkspaceNavigatorParamList>;
    [SCREENS.INSIGHTS]:
        | {
              dashboardID: string;
          }
        | undefined;
    [SCREENS.NATIVE_TAB_ITEM.EXPENSES]: undefined;
    [SCREENS.NATIVE_TAB_ITEM.REPORTS]: undefined;
    [SCREENS.NATIVE_TAB_ITEM.MORE]: undefined;
};

type SharedScreensParamList = {
    [SCREENS.HOME]: undefined;
    [SCREENS.TRANSITION_BETWEEN_APPS]: {
        email?: string;
        accountID?: number;
        error?: string;
        shortLivedAuthToken?: string;
        shortLivedToken?: string;
        authTokenType?: ValueOf<typeof CONST.AUTH_TOKEN_TYPES>;

        exitTo?: Routes;
        shouldForceLogin: string;
        domain?: Routes;
        delegatorEmail?: string;
        isSAML?: boolean;
    };
    [SCREENS.VALIDATE_LOGIN]: {
        accountID: string;
        validateCode: string;

        exitTo?: Routes;
    };
};

type ShareNavigatorParamList = {
    [SCREENS.SHARE.ROOT]: undefined;
    [SCREENS.SHARE.SHARE_DETAILS]: {reportOrAccountID: string};
    [SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT]: {reportOrAccountID: string};
    [SCREENS.SHARE.SUBMIT_DETAILS]: {reportOrAccountID: string};
};

type PublicScreensParamList = SharedScreensParamList & {
    // Hosts the public SignInPage (see PublicScreens), mirroring the authenticated top-level navigator name.
    [NAVIGATORS.TAB_NAVIGATOR]: NavigatorScreenParams<TabNavigatorParamList>;
    [SCREENS.UNLINK_LOGIN]: {
        accountID?: string;
        validateCode?: string;
    };
    [SCREENS.SAML_SIGN_IN]: undefined;
    [SCREENS.CONNECTION_COMPLETE]: undefined;
    [SCREENS.BANK_CONNECTION_COMPLETE]: undefined;
    [NAVIGATORS.TEST_TOOLS_MODAL_NAVIGATOR]: NavigatorScreenParams<TestToolsModalModalNavigatorParamList>;
};

type AttachmentModalScreensParamList = {
    [SCREENS.REPORT_ATTACHMENTS]: AttachmentModalContainerModalProps & {
        source?: AvatarSource;
        reportID?: string;
        reportActionID?: string;
        accountID?: number;
        attachmentID?: string;
        type?: ValueOf<typeof CONST.ATTACHMENT_TYPE>;
        fallbackSource?: AvatarSource;
        isAuthTokenRequired?: boolean;
        originalFileName?: string;
        attachmentLink?: string;
        headerTitle?: string;
        hashKey?: number;
        maybeIcon?: boolean;
        file?: FileObject;
        shouldDisableSendButton?: boolean;
    };
    [SCREENS.REPORT_ADD_ATTACHMENT]: AttachmentModalContainerModalProps & {
        reportID?: string;
        reportActionID?: string;
        accountID?: number;
        attachmentID?: string;
        source?: AvatarSource;
        file?: FileObject | FileObject[];
        dataTransferItems?: WebDataTransferItem[];
        type?: ValueOf<typeof CONST.ATTACHMENT_TYPE>;
        isAuthTokenRequired?: boolean;
        originalFileName?: string;
        attachmentLink?: string;
        hashKey?: number;
        headerTitle?: string;
        shouldDisableSendButton?: boolean;
        onConfirm?: (file: FileObject | FileObject[]) => void;
    };
    [SCREENS.DYNAMIC_PROFILE_AVATAR]: AttachmentModalContainerModalProps & {
        accountID: number;
        source?: AvatarSource;
        originalFileName?: string;
    };
    [SCREENS.WORKSPACE_AVATAR]: AttachmentModalContainerModalProps & {
        policyID: string;
        letter?: UpperCaseCharacters;
    };
    [SCREENS.WORKSPACE_DOCUMENT]: AttachmentModalContainerModalProps & {
        policyID: string;
    };
    [SCREENS.BILLING_RECEIPT]: AttachmentModalContainerModalProps & {purchaseID: string};
    [SCREENS.REPORT_AVATAR]: AttachmentModalContainerModalProps & {
        reportID: string;
        policyID?: string;
    };
    [SCREENS.TRANSACTION_RECEIPT]: AttachmentModalContainerModalProps & {
        reportID: string;
        transactionID: string;
        readonly?: string;
        isFromReviewDuplicates?: string;
        action?: IOUAction;
        iouType?: IOUType;
        mergeTransactionID?: string;
        imageType?: OdometerImageType;
        isEditingConfirmation?: boolean;
        backToReport?: string;
    };
    [SCREENS.MONEY_REQUEST.RECEIPT_PREVIEW]: AttachmentModalContainerModalProps & {
        reportID: string;
        transactionID: string;
        action: IOUAction;
        iouType: IOUType;
        readonly: string;
    };
    [SCREENS.MONEY_REQUEST.ODOMETER_PREVIEW]: AttachmentModalContainerModalProps & {
        reportID: string;
        transactionID: string;
        action: IOUAction;
        iouType: IOUType;
        readonly: string;
        imageType: OdometerImageType;
        isEditingConfirmation: boolean;
        backToReport?: string;
    };
    [SCREENS.SHARE.SHARE_DETAILS_ATTACHMENT]: AttachmentModalContainerModalProps & {
        source?: AvatarSource;
        fallbackSource?: AvatarSource;
        originalFileName?: string;
        headerTitle?: string;
    };
};

type AuthScreensParamList = SharedScreensParamList &
    AttachmentModalScreensParamList & {
        [SCREENS.CONCIERGE]: undefined;
        [SCREENS.TALK_TO_HUMAN]: undefined;
        [SCREENS.TRACK_EXPENSE]: undefined;
        [SCREENS.SUBMIT_EXPENSE]: undefined;
        [SCREENS.WORKSPACE_JOIN_USER]: {
            policyID: string;
            email: string;
        };
        [SCREENS.NOT_FOUND]: undefined;
        [SCREENS.SEARCH_ROUTER.ROOT]: undefined;
        [NAVIGATORS.TAB_NAVIGATOR]: NavigatorScreenParams<TabNavigatorParamList>;
        [NAVIGATORS.RIGHT_MODAL_NAVIGATOR]: NavigatorScreenParams<RightModalNavigatorParamList>;
        [NAVIGATORS.ONBOARDING_MODAL_NAVIGATOR]: NavigatorScreenParams<OnboardingModalNavigatorParamList>;
        [NAVIGATORS.FEATURE_TRAINING_MODAL_NAVIGATOR]: NavigatorScreenParams<FeatureTrainingNavigatorParamList>;
        [NAVIGATORS.MIGRATED_USER_MODAL_NAVIGATOR]: NavigatorScreenParams<MigratedUserModalNavigatorParamList>;
        [NAVIGATORS.SUBMIT_PLAN_MODAL_NAVIGATOR]: NavigatorScreenParams<SubmitPlanModalNavigatorParamList>;
        [NAVIGATORS.TEST_DRIVE_DEMO_NAVIGATOR]: NavigatorScreenParams<TestDriveDemoNavigatorParamList>;
        [SCREENS.CONNECTION_COMPLETE]: undefined;
        [NAVIGATORS.SHARE_MODAL_NAVIGATOR]: NavigatorScreenParams<ShareNavigatorParamList>;
        [SCREENS.BANK_CONNECTION_COMPLETE]: undefined;
        [SCREENS.DYNAMIC_CARD_AUTHENTICATION]: {
            policyID?: string;
        };
        [NAVIGATORS.TEST_TOOLS_MODAL_NAVIGATOR]: NavigatorScreenParams<TestToolsModalModalNavigatorParamList>;
        [SCREENS.PRE_MOUNT_BUFFER]: undefined;
    };

type SearchReportActionsParamList = {
    [SCREENS.SEARCH.TRANSACTION_HOLD_REASON_RHP]: {
        /** ID of the transaction the page was opened for */
        transactionID: string;

        /** ID of the report that user is providing hold reason to */
        reportID: string;

        /** Link to previous page */
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo: ExpensifyRoute;

        /** Hash that includes info about what is searched for */
        searchHash?: number;
    };
    [SCREENS.SEARCH.DYNAMIC_MONEY_REQUEST_REPORT_HOLD_TRANSACTIONS]: {
        /** Selected transactions' report ID  */
        reportID: string;
    };
    [SCREENS.SEARCH.SEARCH_REJECT_REASON_RHP]: Record<string, never>;
    [SCREENS.SEARCH.SEARCH_CHANGE_WORKSPACE_RHP]: Record<string, never>;
    [SCREENS.SEARCH.MONEY_REQUEST_REPORT_REJECT_TRANSACTIONS]: {
        /** Selected transactions' report ID  */
        reportID: string;
    };
    [SCREENS.SEARCH.CHANGE_APPROVER.ROOT]: undefined;
    [SCREENS.SEARCH.CHANGE_APPROVER.ADD_APPROVER]: undefined;
    [SCREENS.SEARCH.CHANGE_APPROVER.REASSIGN_APPROVER]: undefined;
};

type SearchFullscreenNavigatorParamList = {
    [SCREENS.SEARCH.ROOT]: {
        q: SearchQueryString;
        rawQuery?: SearchQueryString;
        name?: string;
        groupBy?: string;
        searchKey?: SearchKey;
        resolveCardFeed?: 'true';
    };
    [SCREENS.SEARCH.SAVED_EMPTY]: undefined;
};

type MergeATSFiltersNavigatorParamList = {
    [SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RECRUITING_MERGE_IMPORT_SETTINGS_FILTER]: {
        policyID: string;
        filterType: ValueOf<typeof CONST.MERGE.ATS_FILTER_TYPE>;
    };
};

type MergeATSApprovalNavigatorParamList = {
    [SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVAL_MODE]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RECRUITING_MERGE_APPROVER_FIELD]: {
        policyID: string;
    };
    [SCREENS.WORKSPACE.RECRUITING_MERGE_FINAL_APPROVER]: {
        policyID: string;
    };
};

type SearchAdvancedFiltersParamList = {
    [SCREENS.SEARCH.ADVANCED_FILTERS_RHP]: Record<string, never>;
    [SCREENS.SEARCH.ADVANCED_FILTERS_CONTENT_RHP]: {
        filterKey: string;
        applyDirectly?: string;
    };
    [SCREENS.SEARCH.NL_FILTER_RHP]: Record<string, never>;
};

type SearchSavedSearchParamList = {
    [SCREENS.SEARCH.SAVED_SEARCH_RENAME_RHP]: {
        id: string;
    };
};

type SearchColumnsParamList = {
    [SCREENS.SEARCH.COLUMNS_RHP]: Record<string, never>;
};

type InsightsDetailsParamList = {
    [SCREENS.INSIGHTS_DETAILS]: {
        dashboardID: string;

        /** Chart the clicked point was plotted on */
        graphKey: string;

        /** The clicked member's account ID, merchant, category, tag, violation, or the first day of the clicked period */
        item: string;

        /** First day of a period the panel covers instead of the dashboard's Date range */
        start?: string;

        /** Last day of the clicked period, trimmed to the date range like the chart's label */
        end?: string;

        /** Whether the panel summarizes a day, week, month, quarter or year */
        period?: string;

        /** Tag level of the clicked tag, absent when the chart groups by every level of the tag together */
        level?: string;

        /** Encoded parent tags of the clicked dependent tag */
        parent?: string;

        /** Last day the dashboard counted expenses through, so Top expenses stops on the same day as the chart. Missing when the panel is opened from a link. */
        asOf?: string;

        /** Whether the clicked chart counted the submitters' or the approvers' violations, absent for charts without a violation stage control */
        stage?: string;
    };
    [SCREENS.INSIGHTS_EXCLUDE]: {
        dashboardID: string;

        /** Ranking chart whose excluded items the panel edits */
        graphKey: string;
    };
};

type RestrictedActionParamList = {
    [SCREENS.RESTRICTED_ACTION_ROOT]: {
        policyID: string;
    };
};

type MissingPersonalDetailsParamList = {
    [SCREENS.DYNAMIC_MISSING_PERSONAL_DETAILS]: {
        cardID: string;
        subPage?: string;
        action?: 'edit';
        walletEnrollmentID?: string;
    };
    [SCREENS.DYNAMIC_MISSING_PERSONAL_DETAILS_CONFIRM_VALIDATE_CODE]: {
        cardID: string;
        walletEnrollmentID?: string;
    };
};

type AddExistingExpensesParamList = {
    [SCREENS.ADD_EXISTING_EXPENSES_ROOT]: {
        reportID: string;
        backToReport?: string;
    };
};

type DebugParamList = {
    [SCREENS.DEBUG.REPORT]: {
        reportID: string;
    };
    [SCREENS.DEBUG.REPORT_ACTION]: {
        reportID: string;
        reportActionID: string;
    };
    [SCREENS.DEBUG.REPORT_ACTION_CREATE]: {
        reportID: string;
    };
    [SCREENS.DEBUG.DYNAMIC_DETAILS_CONSTANT_PICKER_PAGE]: {
        formType: string;
        fieldName: string;
        fieldValue?: string;
        policyID?: string;
    };
    [SCREENS.DEBUG.DYNAMIC_DETAILS_DATE_TIME_PICKER_PAGE]: {
        fieldName: string;
        fieldValue?: string;
    };
    [SCREENS.DEBUG.TRANSACTION]: {
        transactionID: string;
    };
    [SCREENS.DEBUG.TRANSACTION_VIOLATION_CREATE]: {
        transactionID: string;
    };
    [SCREENS.DEBUG.TRANSACTION_VIOLATION]: {
        transactionID: string;
        index: string;
    };
};

type ScheduleCallParamList = {
    [SCREENS.SCHEDULE_CALL.BOOK]: {
        reportID: string;
    };
    [SCREENS.SCHEDULE_CALL.CONFIRMATION]: {
        reportID: string;
    };
};

type ReportChangeApproverParamList = {
    [SCREENS.REPORT_CHANGE_APPROVER.DYNAMIC_ROOT]: {
        reportID: string;
    };
    [SCREENS.REPORT_CHANGE_APPROVER.ADD_APPROVER]: {
        reportID: string;
    };
    [SCREENS.REPORT_CHANGE_APPROVER.REASSIGN_APPROVER]: {
        reportID: string;
    };
};

type TestToolsModalModalNavigatorParamList = {
    [SCREENS.TEST_TOOLS_MODAL.ROOT]: {
        // eslint-disable-next-line core/no-restricted-syntax -- `backTo` usages in this file are legacy. Do not add new `backTo` params to screens. See contributingGuides/NAVIGATION.md
        backTo?: Routes;
    };
    [SCREENS.TEST_TOOLS_MODAL.SERVER]: {
        // eslint-disable-next-line core/no-restricted-syntax -- not a new `backTo`: this screen reads the one TEST_TOOLS_MODAL.ROOT already carries
        backTo?: Routes;
    };
};

type MultifactorAuthenticationParamList = {
    [SCREENS.MULTIFACTOR_AUTHENTICATION.AUTHORIZE_TRANSACTION]: {
        transactionID: string;
    };
    [SCREENS.MULTIFACTOR_AUTHENTICATION.REVIEW_TRANSACTION]: {
        transactionID: string;
    };
    [SCREENS.MULTIFACTOR_AUTHENTICATION.REVOKE]: undefined;
};

type MultifactorAuthenticationModalNavigatorParamList = {
    [SCREENS.MULTIFACTOR_AUTHENTICATION.VALIDATE_CODE]: undefined;
    [SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_SUCCESS]: undefined;
    [SCREENS.MULTIFACTOR_AUTHENTICATION.OUTCOME_FAILURE]: undefined;
    [SCREENS.MULTIFACTOR_AUTHENTICATION.PROMPT]: {
        promptType: MultifactorAuthenticationPromptType;
    };
};

type RootNavigatorParamList = PublicScreensParamList & AuthScreensParamList & SearchFullscreenNavigatorParamList;

type OnboardingFlowName = keyof OnboardingModalNavigatorParamList;

type SplitNavigatorName = keyof SplitNavigatorParamList;

type SearchFullscreenNavigatorName = typeof NAVIGATORS.SEARCH_FULLSCREEN_NAVIGATOR;

type FullScreenName =
    | SplitNavigatorName
    | SearchFullscreenNavigatorName
    | typeof NAVIGATORS.TAB_NAVIGATOR
    | typeof SCREENS.HOME
    | typeof SCREENS.INSIGHTS
    | typeof NAVIGATORS.WORKSPACE_NAVIGATOR;

type WorkspaceNavigatorRouteName = keyof WorkspaceNavigatorParamList;

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace ReactNavigation {
        // eslint-disable-next-line @typescript-eslint/consistent-type-definitions, @typescript-eslint/no-empty-object-type
        interface RootParamList extends RootNavigatorParamList {}
    }
}

export type {
    AddPersonalBankAccountNavigatorParamList,
    AddExistingExpensesParamList,
    AuthScreensParamList,
    BackToParams,
    DebugParamList,
    DomainCardNavigatorParamList,
    EditRequestNavigatorParamList,
    EnablePaymentsNavigatorParamList,
    TabNavigatorParamList,
    FeatureTrainingNavigatorParamList,
    FlagCommentNavigatorParamList,
    FullScreenName,
    GoBackAction,
    MissingPersonalDetailsParamList,
    MoneyRequestNavigatorParamList,
    NavigationPartialRoute,
    NavigationRef,
    NavigationStateRoute,
    NavigationRoute,
    NewChatNavigatorParamList,
    NewTaskNavigatorParamList,
    OnboardingFlowName,
    OnboardingModalNavigatorParamList,
    ParticipantsNavigatorParamList,
    PrivateNotesNavigatorParamList,
    ProfileNavigatorParamList,
    PublicScreensParamList,
    ReferralDetailsNavigatorParamList,
    ReimbursementAccountNavigatorParamList,
    ReimbursementAccountEnterSignerInfoNavigatorParamList,
    ConnectExistingBankAccountNavigatorParamList,
    NewReportWorkspaceSelectionNavigatorParamList,
    ReportDescriptionNavigatorParamList,
    ReportHistoryNavigatorParamList,
    ChronosScheduleOOONavigatorParamList,
    ReportDetailsNavigatorParamList,
    ReportChangeWorkspaceNavigatorParamList,
    ReportSettingsNavigatorParamList,
    ReportsSplitNavigatorParamList,
    ConciergeSplitNavigatorParamList,
    RestrictedActionParamList,
    ShareNavigatorParamList,
    RightModalNavigatorParamList,
    AvatarCropNavigatorParamList,
    RoomMembersNavigatorParamList,
    RootNavigatorParamList,
    MergeATSApprovalNavigatorParamList,
    SearchAdvancedFiltersParamList,
    SearchReportActionsParamList,
    SearchSavedSearchParamList,
    SearchFullscreenNavigatorParamList,
    SettingsNavigatorParamList,
    SettingsSplitNavigatorParamList,
    SignInNavigatorParamList,
    SplitDetailsNavigatorParamList,
    SplitNavigatorBySidebar,
    SplitNavigatorName,
    SplitNavigatorParamList,
    SplitNavigatorSidebarScreen,
    StackNavigationAction,
    State,
    TaskDetailsNavigatorParamList,
    TeachersUniteNavigatorParamList,
    TransactionDuplicateNavigatorParamList,
    TravelCVVNavigatorParamList,
    TravelNavigatorParamList,
    WalletStatementNavigatorParamList,
    WorkspaceSplitNavigatorParamList,
    WorkspaceNavigatorParamList,
    MigratedUserModalNavigatorParamList,
    SubmitPlanModalNavigatorParamList,
    WorkspaceConfirmationNavigatorParamList,
    WorkspaceDuplicateNavigatorParamList,
    PolicyCopySettingsNavigatorParamList,
    TwoFactorAuthNavigatorParamList,
    ScheduleCallParamList,
    TestDriveDemoNavigatorParamList,
    SetParamsAction,
    WorkspaceNavigatorRouteName,
    ReportChangeApproverParamList,
    TestToolsModalModalNavigatorParamList,
    MergeTransactionNavigatorParamList,
    MergeATSFiltersNavigatorParamList,
    AttachmentModalScreensParamList,
    ReportCardActivateNavigatorParamList,
    WorkspacesDomainModalNavigatorParamList,
    DomainSplitNavigatorParamList,
    SearchColumnsParamList,
    InsightsDetailsParamList,
    MultifactorAuthenticationParamList,
    MultifactorAuthenticationModalNavigatorParamList,
};
