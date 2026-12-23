import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import {clearMoneyRequest, initMoneyRequest, setMoneyRequestMerchant, startDistanceRequest, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {isAnonymousUser, signOutAndRedirectToSignIn} from '@libs/actions/Session';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import {getErrorMessage} from '@libs/ErrorUtils';
import getUserSecurityGroup from '@libs/getUserSecurityGroup';
import {getGpsPoints, isTripStopped, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import Log from '@libs/Log';
import runAfterClosingTopmostModal from '@libs/Navigation/helpers/runAfterClosingTopmostModal';
import Navigation from '@libs/Navigation/Navigation';
import {getIsOffline} from '@libs/NetworkState';
import {getDefaultExpensePolicy, getPreferredPolicyRestriction, getSingleGroupPolicyID} from '@libs/PolicyUtils';
import {generateReportID} from '@libs/ReportUtils';

import startGpsTrip from '@pages/iou/request/step/IOURequestStepDistanceGPS/startGpsTrip';

import Tab from '@userActions/Tab';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';
import type {OnyxValue} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {hasOnlyPersonalPoliciesSelector} from '@selectors/Policy';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import {getBackgroundPermissionsAsync, getForegroundPermissionsAsync, hasServicesEnabledAsync} from 'expo-location';
import Onyx from 'react-native-onyx';
import {checkLocationAccuracy} from 'react-native-permissions';

import useLocalize from './useLocalize';

/** Must match the names dispatched in Mobile-Expensify/iOS/Expensify/AppIntents */
const APP_INTENT_NAMES = {
    SCAN_RECEIPT: 'scanReceipt',
    LOG_EXPENSE: 'logExpense',
    START_TRIP: 'startTrip',
    STOP_TRIP: 'stopTrip',
} as const;

const APP_INTENT_OUTCOMES = {
    OPENED: 'opened',
    /** The user kept an open form with unsaved changes, so the intent did nothing */
    KEPT_FORM: 'keptForm',
    SIGN_IN_REQUIRED: 'signInRequired',
    UNKNOWN_INTENT: 'unknownIntent',
    FAILED: 'failed',
} as const;

type AppIntentResult = {
    outcome: ValueOf<typeof APP_INTENT_OUTCOMES>;
    /** Never the values themselves, because this is logged */
    hasAmount?: boolean;
    hasMerchant?: boolean;
};

function getStringParam(invocation: AppIntentInvocation, key: string): string | undefined {
    const value = invocation.params[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function getNumberParam(invocation: AppIntentInvocation, key: string): number | undefined {
    const value = invocation.params[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function getOutcome(didRun: boolean) {
    return didRun ? APP_INTENT_OUTCOMES.OPENED : APP_INTENT_OUTCOMES.KEPT_FORM;
}

function navigateToGpsScreen(reportID: string | undefined) {
    return runAfterClosingTopmostModal(() =>
        Navigation.navigate(
            ROUTES.DISTANCE_REQUEST_CREATE_TAB_GPS.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID ?? generateReportID()),
        ),
    );
}

/** Whether the GPS screen would start a trip without asking for anything */
async function hasLocationAccessForTracking() {
    const [areServicesEnabled, foregroundPermission, backgroundPermission] = await Promise.all([hasServicesEnabledAsync(), getForegroundPermissionsAsync(), getBackgroundPermissionsAsync()]);
    return areServicesEnabled && foregroundPermission.granted && backgroundPermission.granted && (await checkLocationAccuracy()) === 'full';
}

type IntentOnyxValues = {
    session: OnyxValue<typeof ONYXKEYS.SESSION>;
    policies: OnyxValue<typeof ONYXKEYS.COLLECTION.POLICY>;
    activePolicyID: OnyxValue<typeof ONYXKEYS.NVP_ACTIVE_POLICY_ID>;
    personalPolicyID: OnyxValue<typeof ONYXKEYS.PERSONAL_POLICY_ID>;
    myDomainSecurityGroups: OnyxValue<typeof ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS>;
    securityGroups: OnyxValue<typeof ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP>;
    drafts: OnyxValue<typeof ONYXKEYS.COLLECTION.TRANSACTION_DRAFT>;
    currentDate: OnyxValue<typeof ONYXKEYS.CURRENT_DATE>;
    gpsDraftDetails: OnyxValue<typeof ONYXKEYS.GPS_DRAFT_DETAILS>;
    currencyList: OnyxValue<typeof ONYXKEYS.CURRENCY_LIST>;
};

function buildIntentContext({
    session,
    policies,
    activePolicyID,
    personalPolicyID,
    myDomainSecurityGroups,
    securityGroups,
    drafts,
    currentDate,
    gpsDraftDetails,
    currencyList,
}: IntentOnyxValues) {
    const login = session?.email ?? '';
    const getPolicy = (policyID: string | undefined) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
    const {isRestrictedToPreferredPolicy, preferredPolicyID} = getPreferredPolicyRestriction(getUserSecurityGroup(login, myDomainSecurityGroups, securityGroups));

    return {
        session,
        defaultExpensePolicy: getDefaultExpensePolicy({
            preferredPolicy: getPolicy(preferredPolicyID),
            isRestrictedToPreferredPolicy,
            activePolicy: getPolicy(activePolicyID),
            singleGroupPolicy: getPolicy(getSingleGroupPolicyID(policies, login)),
            login,
        }),
        personalPolicy: getPolicy(personalPolicyID),
        hasOnlyPersonalPolicies: hasOnlyPersonalPoliciesSelector(policies),
        draftTransactionIDs: validTransactionDraftIDsSelector(drafts),
        currentDate,
        gpsDraftDetails,
        currencyList,
    };
}

type IntentContext = ReturnType<typeof buildIntentContext>;

async function scanReceipt({draftTransactionIDs}: IntentContext): Promise<AppIntentResult> {
    const didRun = await runAfterClosingTopmostModal(() => {
        Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.SCAN);
        startMoneyRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, false, undefined, true);
    });
    return {outcome: getOutcome(didRun)};
}

// Builds the draft before opening the Manual tab, so the start page keeps the amount and merchant instead of resetting it
async function logExpense(context: IntentContext, invocation: AppIntentInvocation): Promise<AppIntentResult> {
    const amount = getNumberParam(invocation, 'amount');
    const hasAmount = amount !== undefined && amount > 0;
    // iOS also offers currencies Expensify does not support
    const currency = getStringParam(invocation, 'currency');
    const currencyDetails = currency ? context.currencyList?.[currency] : undefined;
    const supportedCurrency = hasAmount && currencyDetails && !currencyDetails.retired ? currency : undefined;
    const merchant = getStringParam(invocation, 'merchant');

    const didRun = await runAfterClosingTopmostModal(() => {
        const reportID = generateReportID();
        const transactionID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;

        clearMoneyRequest(transactionID, context.draftTransactionIDs);
        initMoneyRequest({
            reportID,
            policy: context.defaultExpensePolicy,
            personalPolicy: context.personalPolicy,
            isFromGlobalCreate: true,
            isFromFloatingActionButton: true,
            newIouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
            report: undefined,
            parentReport: undefined,
            currentDate: context.currentDate,
            overrideCurrency: supportedCurrency,
            hasOnlyPersonalPolicies: context.hasOnlyPersonalPolicies,
            draftTransactionIDs: context.draftTransactionIDs,
            defaultAmount: hasAmount ? convertToBackendAmount(amount) : undefined,
        });
        if (merchant) {
            setMoneyRequestMerchant(transactionID, merchant, true);
        }

        Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.MANUAL);
        Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, transactionID, reportID));
    });
    return {outcome: getOutcome(didRun), hasAmount, hasMerchant: !!merchant};
}

// Starts tracking right away if nothing has to be asked. A running or unsaved trip is opened instead of starting over.
async function startTrip({gpsDraftDetails, session, defaultExpensePolicy, personalPolicy, draftTransactionIDs}: IntentContext, translate: LocalizedTranslate): Promise<AppIntentResult> {
    if (gpsDraftDetails?.isTracking || isTripStopped(gpsDraftDetails)) {
        return {outcome: getOutcome(await navigateToGpsScreen(gpsDraftDetails?.reportID))};
    }

    const didRun = await runAfterClosingTopmostModal(async () => {
        const reportID = generateReportID();
        if (await hasLocationAccessForTracking()) {
            try {
                const unit = DistanceRequestUtils.getRate({
                    transaction: undefined,
                    policy: defaultExpensePolicy,
                    useTransactionDistanceUnit: false,
                    personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                }).unit;
                await startGpsTrip({translate, reportID, unit, accountID: session?.accountID});
            } catch (error) {
                Log.warn('[AppIntents] Could not start the GPS trip', {error: getErrorMessage(error)});
            }
        }

        // Also clears the draft of a GPS expense the user closed without saving
        startDistanceRequest(CONST.IOU.TYPE.CREATE, reportID, draftTransactionIDs, CONST.IOU.REQUEST_TYPE.DISTANCE_GPS, false, undefined, true);
    });
    return {outcome: getOutcome(didRun)};
}

async function stopTrip({gpsDraftDetails}: IntentContext): Promise<AppIntentResult> {
    if (gpsDraftDetails?.isTracking) {
        stopGpsTrip(getIsOffline(), getGpsPoints(gpsDraftDetails));
    }
    return {outcome: getOutcome(await navigateToGpsScreen(gpsDraftDetails?.reportID))};
}

/**
 * Returns a function that runs one Siri or Shortcuts App Intent
 */
function useRunAppIntent() {
    const {translate} = useLocalize();

    const runAppIntent = async (invocation: AppIntentInvocation): Promise<AppIntentResult> => {
        // Read on demand, because after a cold start the values may not have loaded at render
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- AppIntentsHandler is mounted in AuthScreens, outside any SearchScopeProvider, so its policies never came from a Search snapshot
        const [session, policies, activePolicyID, personalPolicyID, myDomainSecurityGroups, securityGroups, drafts, currentDate, gpsDraftDetails, currencyList] = await Onyx.multiGet([
            ONYXKEYS.SESSION,
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            ONYXKEYS.PERSONAL_POLICY_ID,
            ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS,
            ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP,
            ONYXKEYS.COLLECTION.TRANSACTION_DRAFT,
            ONYXKEYS.CURRENT_DATE,
            ONYXKEYS.GPS_DRAFT_DETAILS,
            ONYXKEYS.CURRENCY_LIST,
        ]);
        const context = buildIntentContext({session, policies, activePolicyID, personalPolicyID, myDomainSecurityGroups, securityGroups, drafts, currentDate, gpsDraftDetails, currencyList});

        if (isAnonymousUser(context.session)) {
            signOutAndRedirectToSignIn(context.session);
            return {outcome: APP_INTENT_OUTCOMES.SIGN_IN_REQUIRED};
        }

        switch (invocation.name) {
            case APP_INTENT_NAMES.SCAN_RECEIPT:
                return scanReceipt(context);
            case APP_INTENT_NAMES.LOG_EXPENSE:
                return logExpense(context, invocation);
            case APP_INTENT_NAMES.START_TRIP:
                return startTrip(context, translate);
            case APP_INTENT_NAMES.STOP_TRIP:
                return stopTrip(context);
            default:
                Log.warn('[AppIntents] Received an unknown invocation', {name: invocation.name});
                return {outcome: APP_INTENT_OUTCOMES.UNKNOWN_INTENT};
        }
    };

    return runAppIntent;
}

export default useRunAppIntent;
export {APP_INTENT_NAMES, APP_INTENT_OUTCOMES};
export type {AppIntentResult};
