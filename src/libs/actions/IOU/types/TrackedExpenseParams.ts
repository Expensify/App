import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CreateWorkspaceParams} from '@libs/API/parameters';

import type {BuildPolicyDataKeys, CurrentUser} from '@userActions/Policy/Policy';

import type ONYXKEYS from '@src/ONYXKEYS';
import type * as OnyxTypes from '@src/types/onyx';
import type {Attendee} from '@src/types/onyx/IOU';
import type {OnyxData} from '@src/types/onyx/Request';
import type {Receipt} from '@src/types/onyx/Transaction';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type BaseTransactionParams from './BaseTransactionParams';
import type {TrackExpenseAccountantParams} from './CreateTrackExpenseParams';

type TrackedExpenseReportInformation = {
    moneyRequestPreviewReportActionID: string | undefined;
    moneyRequestReportID: string | undefined;
    moneyRequestCreatedReportActionID: string | undefined;
    actionableWhisperReportActionID: string | undefined;
    linkedTrackedExpenseReportAction: OnyxTypes.ReportAction;
    linkedTrackedExpenseReportID: string;
    transactionThreadReportID: string | undefined;
    reportPreviewReportActionID: string | undefined;
    chatReportID: string | undefined;

    /** The chat at `chatReportID` as it is in Onyx, so sharing can skip an accountant who is already in it. Only read when sharing, and undefined while the chat is still a draft. */
    chatReport?: OnyxEntry<OnyxTypes.Report>;
    isLinkedTrackedExpenseReportArchived: boolean | undefined;
};

type BuildOnyxDataForTrackExpenseKeys =
    | typeof ONYXKEYS.COLLECTION.REPORT
    | typeof ONYXKEYS.COLLECTION.REPORT_ACTIONS
    | typeof ONYXKEYS.COLLECTION.REPORT_METADATA
    | typeof ONYXKEYS.COLLECTION.RAM_ONLY_REPORT_LOADING_STATE
    | typeof ONYXKEYS.COLLECTION.TRANSACTION
    | typeof ONYXKEYS.NVP_QUICK_ACTION_GLOBAL_CREATE
    | typeof ONYXKEYS.COLLECTION.SNAPSHOT
    | typeof ONYXKEYS.SEARCH_SNAPSHOT_ACCESS
    | typeof ONYXKEYS.COLLECTION.TRANSACTION_VIOLATIONS
    | typeof ONYXKEYS.REUSABLE_DISTANCE_ROUTES;

type TrackedExpenseTransactionParams = Omit<BaseTransactionParams, 'taxCode' | 'taxAmount' | 'taxValue'> & {
    waypoints?: string;
    distance?: number;
    transactionID: string | undefined;
    receipt?: Receipt;
    taxCode: string;
    taxAmount: number;
    taxValue?: string;
    attendees?: Attendee[];

    /** Distance in meters of the alternate map route the user picked, so the backend doesn't fall back to the primary route */
    selectedRouteDistance?: number;
};

type TrackedExpensePolicyParams = {
    policy: OnyxEntry<OnyxTypes.Policy>;
    policyID: string | undefined;
    isDraftPolicy?: boolean;
};

type TrackedExpenseOnyxKeys =
    | BuildOnyxDataForTrackExpenseKeys
    | BuildPolicyDataKeys
    | typeof ONYXKEYS.NVP_RECENT_WAYPOINTS
    | typeof ONYXKEYS.NVP_LAST_DISTANCE_EXPENSE_TYPE
    | typeof ONYXKEYS.GPS_DRAFT_DETAILS
    | typeof ONYXKEYS.SELF_DM_REPORT_ID
    | typeof ONYXKEYS.ODOMETER_DRAFT;

type TrackedExpenseParams = {
    onyxData?: OnyxData<TrackedExpenseOnyxKeys>;
    reportInformation: TrackedExpenseReportInformation;
    transactionParams: TrackedExpenseTransactionParams;
    policyParams: TrackedExpensePolicyParams;
    createdWorkspaceParams?: CreateWorkspaceParams;
    accountantParams?: TrackExpenseAccountantParams;
    currentUser: CurrentUser;
    reportActionsList: OnyxCollection<OnyxTypes.ReportActions>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;
    /** Defers instant auto-submit so earlier items in a batch do not close the report before remaining items arrive. */
    shouldDeferAutoSubmit?: boolean;
};

export type {TrackedExpenseParams, TrackedExpensePolicyParams, TrackedExpenseTransactionParams, TrackedExpenseReportInformation, BuildOnyxDataForTrackExpenseKeys, TrackedExpenseOnyxKeys};
