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

/** Names of the invocations dispatched by the Swift App Intents in Mobile-Expensify/iOS/Expensify/AppIntents */
const APP_INTENT_NAMES = {
    SCAN_RECEIPT: 'scanReceipt',
    LOG_EXPENSE: 'logExpense',
    START_TRIP: 'startTrip',
    STOP_TRIP: 'stopTrip',
} as const;

/** How an App Intent ended, logged once per intent so Sentry can count who uses them and how often they work */
const APP_INTENT_OUTCOMES = {
    OPENED: 'opened',
    /** The user kept the form with unsaved changes that was open, so the intent did nothing */
    KEPT_FORM: 'keptForm',
    SIGN_IN_REQUIRED: 'signInRequired',
    UNKNOWN_INTENT: 'unknownIntent',
    FAILED: 'failed',
} as const;

type AppIntentResult = {
    outcome: ValueOf<typeof APP_INTENT_OUTCOMES>;
    /** Only whether Siri collected them, never the values, which are the user's data */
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

/** Whether a trip can start without any prompt: the GPS screen asks for each of these the same way before it starts one */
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

// Builds the manual expense draft before opening the Manual tab, so the start page finds it already initialized
// for this reportID and keeps the amount and merchant instead of resetting the draft. It runs only after an open
// flow is closed, so that flow's cleanup cannot clear the new draft.
async function logExpense(context: IntentContext, invocation: AppIntentInvocation): Promise<AppIntentResult> {
    // A request without a usable amount still opens the expense, so the user types the amount and the currency
    // falls back to the workspace one, instead of a zero in whatever currency came with it
    const amount = getNumberParam(invocation, 'amount');
    const hasAmount = amount !== undefined && amount > 0;
    // iOS offers every ISO currency, retired ones such as ADP included, so a currency Expensify does not offer falls back too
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

// Starts tracking right away only when the GPS screen would start it without asking anything. Otherwise it opens the
// GPS screen, where the Start button walks the user through the prompts. A trip that is running, or stopped but not
// saved yet, is opened as it is, the way the GPS screen offers to resume it rather than start over.
async function startTrip({gpsDraftDetails, session, defaultExpensePolicy, personalPolicy, draftTransactionIDs}: IntentContext, translate: LocalizedTranslate): Promise<AppIntentResult> {
    if (gpsDraftDetails?.isTracking || isTripStopped(gpsDraftDetails)) {
        return {outcome: getOutcome(await navigateToGpsScreen(gpsDraftDetails?.reportID))};
    }

    // Tracking starts only after an open form is closed, so a user who keeps that form is left with no trip recording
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

        // Clears the expense draft the way Track distance does, so the new trip does not inherit the date and fields of a
        // GPS expense the user closed without saving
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
 * Returns the function that does what a Siri or Shortcuts App Intent asked for, such as opening a new expense with the
 * amount Siri collected. The intents are declared in Mobile-Expensify/iOS/Expensify/AppIntents, and AppIntentsHandler
 * calls the function for each one the native queue sends.
 */
function useRunAppIntent() {
    const {translate} = useLocalize();

    const runAppIntent = async (invocation: AppIntentInvocation): Promise<AppIntentResult> => {
        // Onyx is read when a request runs instead of subscribed to. AppIntentsHandler stays mounted for requests a user
        // makes now and then, and right after Siri cold-starts the app, a value captured at render may not have loaded yet.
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

        // Every create button sends an anonymous session to sign in first, so Siri does too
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
