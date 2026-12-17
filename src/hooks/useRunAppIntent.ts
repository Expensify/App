import {initGpsDraft} from '@libs/actions/GPSDraftDetails';
import {clearMoneyRequest, initMoneyRequest, setMoneyRequestMerchant, startMoneyRequest} from '@libs/actions/IOU/MoneyRequest';
import {convertToBackendAmount} from '@libs/CurrencyUtils';
import DistanceRequestUtils from '@libs/DistanceRequestUtils';
import getUserSecurityGroup from '@libs/getUserSecurityGroup';
import {getGpsPoints, stopGpsTrip} from '@libs/GPSDraftDetailsUtils';
import Log from '@libs/Log';
import Navigation from '@libs/Navigation/Navigation';
import {getIsOffline} from '@libs/NetworkState';
import {getDefaultExpensePolicy, getPreferredPolicyRestriction, getSingleGroupPolicyID} from '@libs/PolicyUtils';
import {generateReportID} from '@libs/ReportUtils';

import {BACKGROUND_LOCATION_TASK_OPTIONS, BACKGROUND_LOCATION_TRACKING_TASK_NAME} from '@pages/iou/request/step/IOURequestStepDistanceGPS/const';
import {startGpsTripNotification} from '@pages/iou/request/step/IOURequestStepDistanceGPS/GPSNotifications';

import Tab from '@userActions/Tab';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES from '@src/ROUTES';

import type {AppIntentInvocation} from '@expensify/react-native-app-intents';

import {hasOnlyPersonalPoliciesSelector} from '@selectors/Policy';
import {validTransactionDraftIDsSelector} from '@selectors/TransactionDraft';
import {getBackgroundPermissionsAsync, getForegroundPermissionsAsync, hasServicesEnabledAsync, hasStartedLocationUpdatesAsync, startLocationUpdatesAsync} from 'expo-location';
import Onyx from 'react-native-onyx';

import useCurrentUserPersonalDetails from './useCurrentUserPersonalDetails';
import useLocalize from './useLocalize';

/** Names of the invocations dispatched by the Swift App Intents in Mobile-Expensify/iOS/Expensify/AppIntents */
const APP_INTENT_NAMES = {
    SCAN_RECEIPT: 'scanReceipt',
    LOG_EXPENSE: 'logExpense',
    START_TRIP: 'startTrip',
    STOP_TRIP: 'stopTrip',
} as const;

function toOptionalString(value: unknown): string | undefined {
    return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function getStringParam(invocation: AppIntentInvocation, key: string): string | undefined {
    return toOptionalString(invocation.params[key]);
}

function getNumberParam(invocation: AppIntentInvocation, key: string): number | undefined {
    const value = invocation.params[key];
    return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/**
 * Siri can run a request while another flow is open in the right-hand pane. Opening a create-expense tab on top of it
 * would reuse that pane's tab navigator, which cannot push a screen, so the pane is closed first.
 */
function runAfterClosingModal(callback: () => void) {
    if (!Navigation.isTopmostRouteModalScreen()) {
        callback();
        return;
    }
    Navigation.dismissModal({afterTransition: callback});
}

/**
 * Returns the function that does what a Siri or Shortcuts App Intent asked for, such as opening a new expense with the
 * amount Siri collected. The intents are declared in Mobile-Expensify/iOS/Expensify/AppIntents, and AppIntentsHandler
 * calls the function for each one the native queue sends.
 */
function useRunAppIntent() {
    const {translate} = useLocalize();
    const {accountID, login = ''} = useCurrentUserPersonalDetails();

    // Onyx is read when a request runs instead of subscribed to. This component stays mounted for requests a user makes
    // now and then, and right after Siri cold-starts the app, a value captured at render may not have loaded yet.
    const readExpenseDefaults = async () => {
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- AppIntentsHandler is mounted in AuthScreens, outside any SearchScopeProvider, so its policies never came from a Search snapshot
        const [policies, activePolicyID, personalPolicyID, session, myDomainSecurityGroups, securityGroups] = await Onyx.multiGet([
            ONYXKEYS.COLLECTION.POLICY,
            ONYXKEYS.NVP_ACTIVE_POLICY_ID,
            ONYXKEYS.PERSONAL_POLICY_ID,
            ONYXKEYS.SESSION,
            ONYXKEYS.MY_DOMAIN_SECURITY_GROUPS,
            ONYXKEYS.COLLECTION.SHARED_NVP_SECURITY_GROUP,
        ]);
        const getPolicy = (policyID: string | undefined) => policies?.[`${ONYXKEYS.COLLECTION.POLICY}${policyID}`];
        const {isRestrictedToPreferredPolicy, preferredPolicyID} = getPreferredPolicyRestriction(getUserSecurityGroup(session?.email, myDomainSecurityGroups, securityGroups));

        return {
            defaultExpensePolicy: getDefaultExpensePolicy({
                preferredPolicy: getPolicy(preferredPolicyID),
                isRestrictedToPreferredPolicy,
                activePolicy: getPolicy(activePolicyID),
                singleGroupPolicy: getPolicy(getSingleGroupPolicyID(policies, login)),
                login,
            }),
            personalPolicy: getPolicy(personalPolicyID),
            hasOnlyPersonalPolicies: hasOnlyPersonalPoliciesSelector(policies),
        };
    };

    const scanReceipt = async () => {
        const draftTransactionIDs = validTransactionDraftIDsSelector(await Onyx.get(ONYXKEYS.COLLECTION.TRANSACTION_DRAFT));
        runAfterClosingModal(() => {
            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.SCAN);
            startMoneyRequest(CONST.IOU.TYPE.CREATE, generateReportID(), draftTransactionIDs, CONST.IOU.REQUEST_TYPE.SCAN, false, undefined, true);
        });
    };

    // Builds the manual expense draft before opening the Manual tab, so the start page finds it already initialized
    // for this reportID and keeps the amount and merchant instead of resetting the draft. It runs only after an open
    // flow is closed, so that flow's cleanup cannot clear the new draft.
    const logExpense = async (amount: number | undefined, currency: string | undefined, merchant: string | undefined) => {
        const [drafts, currentDate] = await Onyx.multiGet([ONYXKEYS.COLLECTION.TRANSACTION_DRAFT, ONYXKEYS.CURRENT_DATE]);
        const draftTransactionIDs = validTransactionDraftIDsSelector(drafts);
        const {defaultExpensePolicy, personalPolicy, hasOnlyPersonalPolicies} = await readExpenseDefaults();

        runAfterClosingModal(() => {
            const reportID = generateReportID();
            const transactionID = CONST.IOU.OPTIMISTIC_TRANSACTION_ID;
            const expenseCurrency = currency ?? defaultExpensePolicy?.outputCurrency ?? personalPolicy?.outputCurrency ?? CONST.CURRENCY.USD;

            clearMoneyRequest(transactionID, draftTransactionIDs);
            initMoneyRequest({
                reportID,
                policy: defaultExpensePolicy,
                personalPolicy,
                isFromGlobalCreate: true,
                isFromFloatingActionButton: true,
                newIouRequestType: CONST.IOU.REQUEST_TYPE.MANUAL,
                report: undefined,
                parentReport: undefined,
                currentDate,
                overrideCurrency: expenseCurrency,
                hasOnlyPersonalPolicies,
                draftTransactionIDs,
                defaultAmount: amount !== undefined ? convertToBackendAmount(amount) : undefined,
            });
            if (merchant) {
                setMoneyRequestMerchant(transactionID, merchant, true);
            }

            Tab.setSelectedTab(CONST.TAB.IOU_REQUEST_TYPE, CONST.IOU.REQUEST_TYPE.MANUAL);
            Navigation.navigate(ROUTES.MONEY_REQUEST_CREATE_TAB_MANUAL.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, transactionID, reportID));
        });
    };

    const navigateToGpsScreen = (reportID: string) => {
        runAfterClosingModal(() =>
            Navigation.navigate(ROUTES.DISTANCE_REQUEST_CREATE_TAB_GPS.getRoute(CONST.IOU.ACTION.CREATE, CONST.IOU.TYPE.CREATE, CONST.IOU.OPTIMISTIC_TRANSACTION_ID, reportID)),
        );
    };

    // Starts tracking right away when location access was already granted. Otherwise it only opens the GPS screen,
    // where the Start button walks the user through the permission prompts.
    const startTrip = async () => {
        const gpsDraftDetails = await Onyx.get(ONYXKEYS.GPS_DRAFT_DETAILS);
        if (gpsDraftDetails?.isTracking) {
            navigateToGpsScreen(gpsDraftDetails.reportID ?? generateReportID());
            return;
        }

        const reportID = generateReportID();
        const [areServicesEnabled, foregroundPermission, backgroundPermission] = await Promise.all([
            hasServicesEnabledAsync(),
            getForegroundPermissionsAsync(),
            getBackgroundPermissionsAsync(),
        ]);

        if (areServicesEnabled && foregroundPermission.granted && backgroundPermission.granted) {
            try {
                if (!(await hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TRACKING_TASK_NAME))) {
                    await startLocationUpdatesAsync(BACKGROUND_LOCATION_TRACKING_TASK_NAME, BACKGROUND_LOCATION_TASK_OPTIONS);
                }
                const {defaultExpensePolicy, personalPolicy} = await readExpenseDefaults();
                const unit = DistanceRequestUtils.getRate({
                    transaction: undefined,
                    policy: defaultExpensePolicy,
                    useTransactionDistanceUnit: false,
                    personalPolicyOutputCurrency: personalPolicy?.outputCurrency,
                }).unit;
                initGpsDraft(reportID, unit, accountID);
                startGpsTripNotification(translate, reportID, unit);
            } catch (error) {
                Log.warn('[AppIntents] Could not start the GPS trip', {error});
            }
        }

        navigateToGpsScreen(reportID);
    };

    const stopTrip = async () => {
        const gpsDraftDetails = await Onyx.get(ONYXKEYS.GPS_DRAFT_DETAILS);
        if (gpsDraftDetails?.isTracking) {
            stopGpsTrip(getIsOffline(), getGpsPoints(gpsDraftDetails));
        }
        navigateToGpsScreen(gpsDraftDetails?.reportID ?? generateReportID());
    };

    const runAppIntent = async (invocation: AppIntentInvocation) => {
        switch (invocation.name) {
            case APP_INTENT_NAMES.SCAN_RECEIPT:
                await scanReceipt();
                return;
            case APP_INTENT_NAMES.LOG_EXPENSE: {
                // A request without a usable amount still opens the expense, so the user types the amount and the currency
                // falls back to the workspace one, instead of a zero in whatever currency came with it
                const amount = getNumberParam(invocation, 'amount');
                const hasAmount = amount !== undefined && amount > 0;
                await logExpense(hasAmount ? amount : undefined, hasAmount ? getStringParam(invocation, 'currency') : undefined, getStringParam(invocation, 'merchant'));
                return;
            }
            case APP_INTENT_NAMES.START_TRIP:
                await startTrip();
                return;
            case APP_INTENT_NAMES.STOP_TRIP:
                await stopTrip();
                return;
            default:
                Log.warn('[AppIntents] Received an unknown invocation', {name: invocation.name});
        }
    };

    return runAppIntent;
}

export default useRunAppIntent;
