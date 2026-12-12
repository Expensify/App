import type {LocaleContextProps} from '@components/LocaleContextProvider';
import type {PersonalDetailsByLogin} from '@components/PersonalDetailsByLoginProvider';

import type {CurrencyListActionsContextType} from '@hooks/useCurrencyList';

import type {WriteReadyBarrier} from '@libs/API';

import type {CurrentUser} from '@userActions/Policy/Policy';

import type {IOUAction} from '@src/CONST';
import type CONST from '@src/CONST';
import type * as OnyxTypes from '@src/types/onyx';
import type {Accountant} from '@src/types/onyx/IOU';
import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';

import type BasePolicyParams from './BasePolicyParams';
import type RequestMoneyParticipantParams from './RequestMoneyParticipantParams';
import type {TrackExpenseTransactionParams} from './TrackExpenseTransactionParams';

type TrackExpenseAccountantParams = {
    accountant?: Accountant;
    newAccountIDs: number[] | undefined;
    newLogins: string[] | undefined;
    formatPhoneNumber: LocaleContextProps['formatPhoneNumber'];
};

type CreateTrackExpenseParams = {
    report: OnyxEntry<OnyxTypes.Report>;
    existingIOUReport?: OnyxEntry<OnyxTypes.Report>;
    /** Carried from an earlier batch iteration so later items update the same preview before Onyx flushes. */
    existingReportPreviewAction?: OnyxEntry<OnyxTypes.ReportAction<typeof CONST.REPORT.ACTIONS.TYPE.REPORT_PREVIEW>>;
    isDraftPolicy: boolean;
    action?: IOUAction;
    participantParams: RequestMoneyParticipantParams;
    policyParams?: BasePolicyParams;
    transactionParams: TrackExpenseTransactionParams;
    existingTransaction?: OnyxEntry<OnyxTypes.Transaction>;
    /** The draft of the transaction being tracked, used to build the expense when no existing transaction is given. Remove optional when all callers pass it. Tracked in https://github.com/Expensify/App/issues/108339 */
    existingTransactionDraft?: OnyxEntry<OnyxTypes.Transaction>;
    accountantParams?: TrackExpenseAccountantParams;
    isRetry?: boolean;
    shouldPlaySound?: boolean;
    /** Retry-path cleanup only; the action itself never reads this. */
    draftTransactionIDs?: string[];
    optimisticChatReportID?: string;
    optimisticTransactionID?: string;
    currentReportActionID?: string;
    existingTransactionThreadReportID?: string;
    existingTransactionThreadCreatedReportActionID?: string;
    existingActionableWhisperReportActionID?: string;
    isASAPSubmitBetaEnabled: boolean;
    currentUser: CurrentUser;
    currentUserPersonalDetails: CurrentUserPersonalDetails;
    introSelected: OnyxEntry<OnyxTypes.IntroSelected>;
    activePolicy?: OnyxEntry<OnyxTypes.Policy>;
    conciergeChat: OnyxEntry<OnyxTypes.Report>;
    quickAction: OnyxEntry<OnyxTypes.QuickAction>;
    recentWaypoints: OnyxEntry<OnyxTypes.RecentWaypoint[]>;
    isSelfTourViewed: boolean;
    defaultWorkspaceName?: string;
    currentUserLocalCurrency: string | undefined;
    previousOdometerDraft?: OnyxEntry<OnyxTypes.OdometerDraft>;
    delegateAccountID: number | undefined;
    reportActionsList: OnyxCollection<OnyxTypes.ReportActions> | undefined;
    isDraftChatReport: boolean;
    getCurrencyDecimals: CurrencyListActionsContextType['getCurrencyDecimals'];
    /** Readiness barrier the API write waits on, handed down by whoever triggered the navigation. */
    writeBarrier?: WriteReadyBarrier;
    rules: OnyxCollection<OnyxTypes.Rule>;
    personalDetailsByLogins: PersonalDetailsByLogin | undefined;

    /** Current "Reuse route" list value, so the just used route can be saved locally */
    reusableDistanceRoutes?: OnyxTypes.ReusableDistanceRoute[];
    /** Defers instant auto-submit so earlier items in a batch do not close the report before remaining items arrive. */
    shouldDeferAutoSubmit?: boolean;
};

/** Saved with a failed track's receipt error, because the failure deletes the whisper and a retry needs its ID to rebuild it. */
type TrackExpenseRetryParams = {
    actionableWhisperReportActionID: string;
};

export type {CreateTrackExpenseParams, TrackExpenseAccountantParams, TrackExpenseRetryParams};
