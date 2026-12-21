import {clearMoneyRequest, initMoneyRequest, setMoneyRequestMerchant, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {isAnonymousUser, signOutAndRedirectToSignIn} from '@libs/actions/Session';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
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

function getStringParam(invocation: AppIntentInvocation, key: string): string | undefined {
    const value = invocation.params[key];
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function getNumberParam(invocation: AppIntentInvocation, key: string): number | undefined {
    const value = invocation.params[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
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

/**
 * Returns the function that does what a Siri or Shortcuts App Intent asked for, such as opening a new expense with the
 * amount Siri collected. The intents are declared in Mobile-Expensify/iOS/Expensify/AppIntents, and AppIntentsHandler
 * calls the function for each one the native queue sends.
 */
function useRunAppIntent() {
    const {translate} = useLocalize();

    // Onyx is read when a request runs instead of subscribed to. AppIntentsHandler stays mounted for requests a user
    // makes now and then, and right after Siri cold-starts the app, a value captured at render may not have loaded yet.
    const readIntentContext = async () => {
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
    };

    type IntentContext = Awaited<ReturnType<typeof readIntentContext>>;

    const scanReceipt = ({draftTransactionIDs}: IntentContext) =>
        runAfterClosingTopmostModal(() => {
            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.SCAN);
            startMoneyRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, false, undefined, true);
        });

    // Builds the manual expense draft before opening the Manual tab, so the start page finds it already initialized
    // for this reportID and keeps the amount and merchant instead of resetting the draft. It runs only after an open
    // flow is closed, so that flow's cleanup cannot clear the new draft.
    const logExpense = (context: IntentContext, amount: number | undefined, currency: string | undefined, merchant: string | undefined) =>
        runAfterClosingTopmostModal(() => {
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
                overrideCurrency: currency,
                hasOnlyPersonalPolicies: context.hasOnlyPersonalPolicies,
                draftTransactionIDs: context.draftTransactionIDs,
                defaultAmount: amount !== undefined ? convertToBackendAmount(amount) : undefined,
            });
            if (merchant) {
                setMoneyRequestMerchant(transactionID, merchant, true);
            }

            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.MANUAL);
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, transactionID, reportID));
        });

    // Starts tracking right away only when the GPS screen would start it without asking anything. Otherwise it opens the
    // GPS screen, where the Start button walks the user through the prompts. A trip that is running, or stopped but not
    // saved yet, is opened as it is, the way the GPS screen offers to resume it rather than start over.
    const startTrip = async ({gpsDraftDetails, session, defaultExpensePolicy, personalPolicy}: IntentContext) => {
        if (gpsDraftDetails?.isTracking || isTripStopped(gpsDraftDetails)) {
            await navigateToGpsScreen(gpsDraftDetails?.reportID);
            return;
        }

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
                Log.warn('[AppIntents] Could not start the GPS trip', {error});
            }
        }

        await navigateToGpsScreen(reportID);
    };

    const stopTrip = async ({gpsDraftDetails}: IntentContext) => {
        if (gpsDraftDetails?.isTracking) {
            stopGpsTrip(getIsOffline(), getGpsPoints(gpsDraftDetails));
        }
        await navigateToGpsScreen(gpsDraftDetails?.reportID);
    };

    const runAppIntent = async (invocation: AppIntentInvocation) => {
        const context = await readIntentContext();

        // Every create button sends an anonymous session to sign in first, so Siri does too
        if (isAnonymousUser(context.session)) {
            signOutAndRedirectToSignIn(context.session);
            return;
        }

        switch (invocation.name) {
            case APP_INTENT_NAMES.SCAN_RECEIPT:
                await scanReceipt(context);
                return;
            case APP_INTENT_NAMES.LOG_EXPENSE: {
                // A request without a usable amount still opens the expense, so the user types the amount and the currency
                // falls back to the workspace one, instead of a zero in whatever currency came with it
                const amount = getNumberParam(invocation, 'amount');
                const hasAmount = amount !== undefined && amount > 0;
                // iOS offers every ISO currency, retired ones such as ADP included, so a currency Expensify does not offer falls back too
                const currency = getStringParam(invocation, 'currency');
                const currencyDetails = currency ? context.currencyList?.[currency] : undefined;
                const supportedCurrency = currencyDetails && !currencyDetails.retired ? currency : undefined;
                await logExpense(context, hasAmount ? amount : undefined, hasAmount ? supportedCurrency : undefined, getStringParam(invocation, 'merchant'));
                return;
            }
            case APP_INTENT_NAMES.START_TRIP:
                await startTrip(context);
                return;
            case APP_INTENT_NAMES.STOP_TRIP:
                await stopTrip(context);
                return;
            default:
                Log.warn('[AppIntents] Received an unknown invocation', {name: invocation.name});
        }
    };

    return runAppIntent;
}

export default useRunAppIntent;
export {APP_INTENT_NAMES};
