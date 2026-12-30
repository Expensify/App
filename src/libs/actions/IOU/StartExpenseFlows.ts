/**
 * Starters for the expense-creation flows: the add-expense dropdown options, the draft-transaction/participant-selector flow, the draft-workspace confirmation flow, and the per diem workspace flow.
 */
import type {DropdownOption} from '@components/ButtonWithDropdownMenu/types';
import type {LocalizedTranslate} from '@components/LocaleContextProvider';

import type useWorkspaceCreationParams from '@hooks/useWorkspaceCreationParams';

import isTeachersUnitePolicyID from '@libs/isTeachersUnitePolicyID';
import Log from '@libs/Log';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import isReportTopmostSplitNavigator from '@libs/Navigation/helpers/isReportTopmostSplitNavigator';
import Navigation from '@libs/Navigation/Navigation';
import {canCreateReportOnPolicy} from '@libs/PolicyUtils';
import {getOriginalMessage, isMoneyRequestAction} from '@libs/ReportActionsUtils';
import {getPolicyExpenseChat, getReportOrDraftReport, getTransactionCommentObject, getTransactionDetails} from '@libs/ReportUtils';
import type {BillingRestrictionPolicy} from '@libs/SubscriptionUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';
import {isInvalidMerchantValue} from '@libs/ValidationUtils';

import {createDraftWorkspace, createWorkspace, generatePolicyID} from '@userActions/Policy/Policy';
import {openUnreportedExpense} from '@userActions/Report';
import {setTransactionReport} from '@userActions/Transaction';
import {removeDraftTransactionsByIDs} from '@userActions/TransactionEdit';

import CONST from '@src/CONST';
import type {IOUAction, IOURequestType, IOUType} from '@src/CONST';
import type {Route} from '@src/ROUTES';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import type {BillingGraceEndPeriod, IntroSelected, Policy, Report, Transaction} from '@src/types/onyx';
import type {CustomUnit} from '@src/types/onyx/Policy';
import type {ReportActions} from '@src/types/onyx/ReportAction';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {OnyxCollection, OnyxEntry} from 'react-native-onyx';
import type {ValueOf} from 'type-fest';

import {
    createDraftTransaction,
    setCustomUnitID,
    setMoneyRequestCategory,
    setMoneyRequestParticipants,
    setMoneyRequestParticipantsFromReport,
    setMoneyRequestReportID,
    startDistanceRequest,
    startMoneyRequest,
} from './MoneyRequest';
import {resetPerDiemCustomUnit} from './PerDiem';

let isCreatingSubmitWorkspace = false;

/**
 * Sends the user to the restricted action screen when the workspace's required payment is overdue, so every billable
 * entry point gates on the same check instead of repeating it. Returns whether it navigated, so the caller can bail out.
 *
 * Takes the resolved policy rather than an ID on purpose: callers pass the snapshot they already hold, instead of a
 * separately-timed `allPolicies` cache, which can lag a caller's own snapshot and let the gate fail open.
 */
function navigateToRestrictedActionIfNeeded(
    policy: OnyxEntry<BillingRestrictionPolicy>,
    ownerBillingGracePeriodEnd: OnyxEntry<number>,
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>,
    amountOwed: OnyxEntry<number>,
    currentUserAccountID: number,
): boolean {
    if (!policy || !shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
        return false;
    }
    Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
    return true;
}

type AddExpenseDropdownSentryLabels = {
    createExpense: SentryLabel;
    trackDistance: SentryLabel;
    addExistingExpense: SentryLabel;
};

/**
 * Returns the dropdown options for the add expense button
 * @param iouReport - The IOU report to add an expense to
 * @param policy - The policy of the IOU report
 * @param backToReport - The report to return to after adding an expense
 * @param sentryLabels - The Sentry labels of the options, which differ per menu that shows them
 * @returns The dropdown options for the add expense button
 */
type GetAddExpenseDropdownOptionsParams = {
    translate: LocalizedTranslate;
    icons: Record<'Location' | 'ReceiptPlus' | 'Plus', IconAsset>;
    sentryLabels: AddExpenseDropdownSentryLabels;
    iouReportID: string | undefined;
    policy: OnyxEntry<Policy>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    draftTransactionIDs: string[] | undefined;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd: OnyxEntry<number>;
    iouRequestBackToReport?: string;
    unreportedExpenseBackToReport?: string;
    lastDistanceExpenseType?: IOURequestType;
    currentUserAccountID: number;
    blockDistanceRequestIfNeeded?: () => boolean;
};

function getAddExpenseDropdownOptions({
    translate,
    icons,
    sentryLabels,
    iouReportID,
    policy,
    userBillingGracePeriodEnds,
    draftTransactionIDs,
    amountOwed,
    ownerBillingGracePeriodEnd,
    iouRequestBackToReport,
    unreportedExpenseBackToReport,
    lastDistanceExpenseType,
    currentUserAccountID,
    blockDistanceRequestIfNeeded,
}: GetAddExpenseDropdownOptionsParams): Array<DropdownOption<ValueOf<typeof CONST.REPORT.ADD_EXPENSE_OPTIONS>>> {
    const isReportTeachersUnite = isTeachersUnitePolicyID(getReportOrDraftReport({reportID: iouReportID, reportDraft: {}})?.policyID ?? policy?.id);

    return [
        // Teachers Unite only supports expenses via split expense
        ...(isReportTeachersUnite
            ? []
            : [
                  {
                      value: CONST.REPORT.ADD_EXPENSE_OPTIONS.CREATE_NEW_EXPENSE,
                      text: translate('iou.createExpense'),
                      icon: icons.Plus,
                      sentryLabel: sentryLabels.createExpense,
                      onSelected: () => {
                          if (!iouReportID) {
                              return;
                          }
                          if (
                              policy &&
                              policy.type !== CONST.POLICY.TYPE.PERSONAL &&
                              navigateToRestrictedActionIfNeeded(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)
                          ) {
                              return;
                          }
                          startMoneyRequest(CONST.IOU.TYPE.SUBMIT, iouReportID, draftTransactionIDs, undefined, false, iouRequestBackToReport);
                      },
                  },
                  {
                      value: CONST.REPORT.ADD_EXPENSE_OPTIONS.TRACK_DISTANCE_EXPENSE,
                      text: translate('iou.trackDistance'),
                      icon: icons.Location,
                      sentryLabel: sentryLabels.trackDistance,
                      onSelected: () => {
                          if (!iouReportID) {
                              return;
                          }
                          if (navigateToRestrictedActionIfNeeded(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                              return;
                          }
                          if (blockDistanceRequestIfNeeded?.()) {
                              return;
                          }
                          startDistanceRequest(CONST.IOU.TYPE.SUBMIT, iouReportID, draftTransactionIDs, lastDistanceExpenseType, false, iouRequestBackToReport);
                      },
                  },
              ]),
        {
            value: CONST.REPORT.ADD_EXPENSE_OPTIONS.ADD_EXISTING_EXPENSE,
            text: translate('iou.addExistingExpense'),
            icon: icons.ReceiptPlus,
            sentryLabel: sentryLabels.addExistingExpense,
            onSelected: () => {
                if (navigateToRestrictedActionIfNeeded(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                    return;
                }
                openUnreportedExpense(iouReportID, unreportedExpenseBackToReport);
            },
        },
    ];
}

function createDraftWorkspaceAndNavigateToConfirmationScreen(
    introSelected: OnyxEntry<IntroSelected>,
    transactionID: string,
    actionName: IOUAction,
    workspaceName: string,
    currentUserAccountID: number,
    currentUserEmail: string,
    currentUserLocalCurrency: string,
): void {
    const isCategorizing = actionName === CONST.IOU.ACTION.CATEGORIZE;
    const {expenseChatReportID, policyID, policyName} = createDraftWorkspace({
        introSelected,
        workspaceName,
        currentUserAccountID,
        currentUserEmail,
        currency: currentUserLocalCurrency,
    });
    setMoneyRequestParticipants(transactionID, [
        {
            selected: true,
            accountID: 0,
            isPolicyExpenseChat: true,
            reportID: expenseChatReportID,
            policyID,
            searchText: policyName,
        },
    ]);
    setMoneyRequestReportID(transactionID, expenseChatReportID);
    // The participants and reportID above are written with Onyx.merge, which lands a microtask after this press handler.
    // Navigating synchronously would render the confirmation screen before the merge, so it would see no participants and
    // auto-open the Choose recipient picker. Defer navigation by a microtask plus an animation frame so the merge is applied first.
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        if (isCategorizing) {
            Navigation.navigate(
                createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action: actionName, iouType: CONST.IOU.TYPE.SUBMIT, transactionID, reportID: expenseChatReportID})),
            );
            return;
        }
        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(actionName, CONST.IOU.TYPE.SUBMIT, transactionID, expenseChatReportID, undefined, true));
    });
}

type CreateWorkspaceAndNavigateToConfirmationParams = {
    transactionID: string;
    action: IOUAction;
    workspaceOptions: Parameters<typeof createWorkspace>[0];
    backTo?: Route;
    /** Release the caller's duplicate-press guard only once the queued navigation runs. */
    onBeforeNavigate: () => void;
};

function createWorkspaceAndNavigateToConfirmation({transactionID, action, workspaceOptions, backTo, onBeforeNavigate}: CreateWorkspaceAndNavigateToConfirmationParams): void {
    const {expenseChatReportID, policyID, policyName} = createWorkspace(workspaceOptions);
    setMoneyRequestParticipants(transactionID, [{selected: true, accountID: 0, isPolicyExpenseChat: true, reportID: expenseChatReportID, policyID, searchText: policyName}]);
    setMoneyRequestReportID(transactionID, expenseChatReportID);
    // Confirmation needs the participant merges to finish before it renders.
    Navigation.setNavigationActionToMicrotaskQueue(() => {
        onBeforeNavigate();
        Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, CONST.IOU.TYPE.SUBMIT, transactionID, expenseChatReportID, undefined, true, backTo));
    });
}

type CreateDraftTransactionParams = {
    reportID: string | undefined;
    actionName: IOUAction;
    reportActionID: string | undefined;
    reportActions: OnyxEntry<ReportActions>;
    introSelected: OnyxEntry<IntroSelected>;
    draftTransactionIDs: string[] | undefined;
    activePolicy: OnyxEntry<Policy>;
    userBillingGracePeriodEnds: OnyxCollection<BillingGraceEndPeriod>;
    amountOwed: OnyxEntry<number>;
    ownerBillingGracePeriodEnd?: OnyxEntry<number>;
    /**
     * The preferred workspace, set only when the user is restricted to submitting there. Kept as one value
     * (not a separate flag + ID) so the fast path that skips the participant picker — where the billing gate
     * normally runs — can't be taken with the gate accidentally left off.
     */
    restrictedPreferredPolicy?: BillingRestrictionPolicy;
    /** True when the user's domain group restricts workspace creation, so the flow shows `showRestrictedPolicyCreationModal` instead of creating a workspace on the fly */
    isRestrictedPolicyCreation?: boolean;
    showRestrictedPolicyCreationModal?: () => void;
    transaction: OnyxEntry<Transaction>;
    currentUserAccountID: number;
    currentUserEmail: string;
    currentUserLocalCurrency: string;
    /**
     * For the SUBMIT action, which destination the user picked from the track-expense whisper:
     * - 'friend' (default): show the existing recipient picker (individuals + workspaces).
     * - 'employer': route to a submit-enabled workspace, auto-selecting/creating one as needed.
     */
    submitDestination?: ValueOf<typeof CONST.IOU.SUBMIT_DESTINATION>;
    /** Localized default name for a workspace created on the fly (e.g. "Submit to my employer" with no existing workspace). */
    defaultWorkspaceName?: string;
    filteredPoliciesCount: number;
    /**
     * The single accessible workspace, from the same caller snapshot that produced the count above. This is the only
     * handle on that workspace — there is deliberately no parallel `firstPolicyID`, so "I have a workspace to submit
     * to" and "I have the policy to gate on" are the same fact and cannot come apart.
     */
    firstPolicy: BillingRestrictionPolicy | undefined;
    /** Required when the employer destination needs a new workspace. */
    workspaceCreationParams?: ReturnType<typeof useWorkspaceCreationParams>;
};

function createDraftTransactionAndNavigateToParticipantSelector({
    reportID,
    actionName,
    reportActionID,
    reportActions,
    introSelected,
    draftTransactionIDs,
    activePolicy,
    userBillingGracePeriodEnds,
    amountOwed,
    ownerBillingGracePeriodEnd,
    restrictedPreferredPolicy,
    isRestrictedPolicyCreation,
    showRestrictedPolicyCreationModal,
    transaction,
    currentUserAccountID,
    currentUserEmail,
    currentUserLocalCurrency,
    submitDestination = CONST.IOU.SUBMIT_DESTINATION.FRIEND,
    defaultWorkspaceName = '',
    filteredPoliciesCount,
    firstPolicy,
    workspaceCreationParams,
}: CreateDraftTransactionParams): void {
    if (isCreatingSubmitWorkspace && actionName === CONST.IOU.ACTION.SUBMIT && submitDestination === CONST.IOU.SUBMIT_DESTINATION.EMPLOYER) {
        return;
    }
    const transactionID = transaction?.transactionID;
    if (!transactionID || !reportID) {
        return;
    }

    const linkedTrackedExpenseReportAction = Object.values(reportActions ?? {})
        .filter(Boolean)
        .find((action) => isMoneyRequestAction(action) && getOriginalMessage(action)?.IOUTransactionID === transactionID);

    const {created, amount, currency, merchant, mccGroup} = getTransactionDetails(transaction) ?? {};
    const isMerchantValid = !isInvalidMerchantValue(merchant);
    const baseComment = getTransactionCommentObject(transaction);
    // Use modifiedAttendees if present (for edited transactions), otherwise use the attendees from comment
    const comment = {
        ...baseComment,
        attendees: transaction?.modifiedAttendees ?? baseComment.attendees,
    };

    removeDraftTransactionsByIDs(draftTransactionIDs);

    // `transaction` is an OnyxEntry, so spreading it widens the object to a partial and the `as Transaction` assertion is required.
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- see above
    createDraftTransaction({
        ...transaction,
        actionableWhisperReportActionID: reportActionID,
        linkedTrackedExpenseReportAction,
        linkedTrackedExpenseReportID: reportID,
        created,
        modifiedCreated: undefined,
        modifiedAmount: undefined,
        modifiedCurrency: undefined,
        amount,
        isAmountSet: true,
        currency,
        comment,
        merchant,
        modifiedMerchant: '',
        isMerchantSet: !!isMerchantValid,
        modifiedAttendees: undefined,
        mccGroup,
        participants: [],
    } as Transaction);

    if (actionName === CONST.IOU.ACTION.CATEGORIZE) {
        if (navigateToRestrictedActionIfNeeded(activePolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
            return;
        }

        // Read before the eligibility check: once it fails, its type guard narrows activePolicy to undefined, so the name is lost
        const activePolicyName = activePolicy?.name;
        if (canCreateReportOnPolicy(activePolicy, currentUserEmail)) {
            const policyExpenseReportID = getPolicyExpenseChat(currentUserAccountID, activePolicy.id)?.reportID;
            setMoneyRequestParticipants(transactionID, [
                {
                    selected: true,
                    accountID: 0,
                    isPolicyExpenseChat: true,
                    reportID: policyExpenseReportID,
                    policyID: activePolicy.id,
                    searchText: activePolicy.name,
                },
            ]);
            if (policyExpenseReportID) {
                Navigation.navigate(
                    createDynamicRoute(
                        DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action: actionName, iouType: CONST.IOU.TYPE.SUBMIT, transactionID, reportID: policyExpenseReportID}),
                        ROUTES.REPORT_WITH_ID.getRoute(reportID),
                    ),
                );
            } else {
                Log.warn('policyExpenseReportID is not valid during expense categorizing');
            }
            return;
        }
        if (filteredPoliciesCount === 0 || filteredPoliciesCount > 1) {
            Navigation.navigate(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_UPGRADE.getRoute({
                        action: actionName,
                        iouType: CONST.IOU.TYPE.SUBMIT,
                        transactionID,
                        reportID,
                        upgradePath: actionName === CONST.IOU.ACTION.CATEGORIZE ? CONST.UPGRADE_PATHS.CATEGORIES : '',
                        shouldSubmitExpense: true,
                    }),
                    ROUTES.REPORT_WITH_ID.getRoute(reportID),
                ),
            );
            return;
        }

        const policyExpenseReportID = getPolicyExpenseChat(currentUserAccountID, firstPolicy?.id)?.reportID;
        setMoneyRequestParticipants(transactionID, [
            {
                selected: true,
                accountID: 0,
                isPolicyExpenseChat: true,
                reportID: policyExpenseReportID,
                policyID: firstPolicy?.id,
                searchText: activePolicyName,
            },
        ]);
        if (policyExpenseReportID) {
            Navigation.navigate(
                createDynamicRoute(
                    DYNAMIC_ROUTES.MONEY_REQUEST_STEP_CATEGORY.getRoute({action: actionName, iouType: CONST.IOU.TYPE.SUBMIT, transactionID, reportID: policyExpenseReportID}),
                    ROUTES.REPORT_WITH_ID.getRoute(reportID),
                ),
            );
        } else {
            Log.warn('policyExpenseReportID is not valid during expense categorizing');
        }
        return;
    }

    if (actionName === CONST.IOU.ACTION.SHARE) {
        Navigation.navigate(
            createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_ACCOUNTANT.getRoute(actionName, CONST.IOU.TYPE.SUBMIT, transactionID, reportID), ROUTES.REPORT_WITH_ID.getRoute(reportID)),
        );
        return;
    }

    // "Submit to my employer" routes the expense into a workspace the user can submit to, based on how many they belong to.
    // Per issue #92704 the count spans every group workspace the user can submit to (Collect/Control/Submit), so we reuse the
    // shared canCreateReportOnPolicy-based count (filteredPoliciesCount/firstPolicy) that also backs the workspaces-only picker.
    if (actionName === CONST.IOU.ACTION.SUBMIT && submitDestination === CONST.IOU.SUBMIT_DESTINATION.EMPLOYER) {
        if (filteredPoliciesCount === 0) {
            if (isRestrictedPolicyCreation) {
                showRestrictedPolicyCreationModal?.();
                return;
            }

            if (!workspaceCreationParams) {
                Log.warn('Workspace creation data is missing for Submit to my employer');
                return;
            }

            // Return to the visible expense thread rather than replacing it with the self DM.
            const visibleReportID = isReportTopmostSplitNavigator() ? Navigation.getTopmostReportId() : undefined;
            isCreatingSubmitWorkspace = true;
            createWorkspaceAndNavigateToConfirmation({
                transactionID,
                action: actionName,
                workspaceOptions: {
                    ...workspaceCreationParams,
                    policyOwner: undefined,
                    makeMeAdmin: true,
                    policyName: defaultWorkspaceName,
                    policyID: generatePolicyID(),
                    engagementChoice: CONST.ONBOARDING_CHOICES.EMPLOYER,
                    currency: currentUserLocalCurrency,
                    file: undefined,
                    shouldAddOnboardingTasks: false,
                    introSelected,
                    activePolicy,
                    currentUserAccountIDParam: currentUserAccountID,
                    currentUserEmailParam: currentUserEmail,
                    shouldAddGuideWelcomeMessage: false,
                    type: CONST.POLICY.TYPE.SUBMIT,
                },
                backTo: ROUTES.REPORT_WITH_ID.getRoute(visibleReportID ?? reportID),
                onBeforeNavigate: () => {
                    isCreatingSubmitWorkspace = false;
                },
            });
            return;
        }

        // Exactly one accessible workspace: skip the destination picker and submit straight to that workspace.
        if (filteredPoliciesCount === 1 && firstPolicy) {
            // The destination picker we skip here is where the billing restriction is normally enforced, so gate it here too.
            if (navigateToRestrictedActionIfNeeded(firstPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                return;
            }

            const policyExpenseReport = getPolicyExpenseChat(currentUserAccountID, firstPolicy.id);
            if (policyExpenseReport) {
                // The draft inherits the source expense's unreported ID from the self DM. The picker we skip here is what
                // normally rebinds it to the destination chat, so without this the confirmation page still reads the draft
                // as unreported: it renders "None" for the report and resolves the policy from the self DM instead of the
                // destination workspace.
                setMoneyRequestReportID(transactionID, policyExpenseReport.reportID);
                setMoneyRequestParticipantsFromReport(transactionID, policyExpenseReport, currentUserAccountID).then(() => {
                    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.SUBMIT, CONST.IOU.TYPE.SUBMIT, transactionID, policyExpenseReport.reportID));
                });
                return;
            }
        }

        // Multiple accessible workspaces: show the destination picker limited to workspaces only (no individual recipients).
        Navigation.navigate(
            createDynamicRoute(
                DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                    action: actionName,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    transactionID,
                    reportID,
                    isWorkspacesOnly: true,
                }),
                ROUTES.REPORT_WITH_ID.getRoute(reportID),
            ),
        );
        return;
    }

    if (actionName === CONST.IOU.ACTION.SUBMIT || filteredPoliciesCount > 0) {
        // Check if user is restricted to preferred workspace for submit tracked expenses
        if (restrictedPreferredPolicy) {
            // This branch skips the participant picker as well, so it needs the same billing-restriction gate.
            if (navigateToRestrictedActionIfNeeded(restrictedPreferredPolicy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, currentUserAccountID)) {
                return;
            }

            const policyExpenseReport = getPolicyExpenseChat(currentUserAccountID, restrictedPreferredPolicy.id);

            if (policyExpenseReport) {
                // Same picker-skip as the single-workspace branch above, so the draft needs the same rebinding.
                setMoneyRequestReportID(transactionID, policyExpenseReport.reportID);
                setMoneyRequestParticipantsFromReport(transactionID, policyExpenseReport, currentUserAccountID).then(() => {
                    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(CONST.IOU.ACTION.SUBMIT, CONST.IOU.TYPE.SUBMIT, transactionID, policyExpenseReport.reportID));
                });
                return;
            }
        }

        const isSubmittingToFriend = actionName === CONST.IOU.ACTION.SUBMIT && submitDestination === CONST.IOU.SUBMIT_DESTINATION.FRIEND;
        Navigation.navigate(
            createDynamicRoute(
                DYNAMIC_ROUTES.MONEY_REQUEST_STEP_PARTICIPANTS.getRoute({
                    action: actionName,
                    iouType: CONST.IOU.TYPE.SUBMIT,
                    transactionID,
                    reportID,
                    shouldExcludeWorkspaces: isSubmittingToFriend,
                }),
                ROUTES.REPORT_WITH_ID.getRoute(reportID),
            ),
        );
        return;
    }

    if (isRestrictedPolicyCreation) {
        showRestrictedPolicyCreationModal?.();
        return;
    }

    return createDraftWorkspaceAndNavigateToConfirmationScreen(introSelected, transactionID, actionName, '', currentUserAccountID, currentUserEmail, currentUserLocalCurrency);
}

type StartPerDiemExpenseOnWorkspaceParams = {
    action: IOUAction;

    /** The type the expense is created as. A tracked expense sits on the self DM instead of the workspace chat. */
    iouType: IOUType;

    transactionID: string;

    /** The reportID saved on the draft, which is the unreported ID for a tracked expense */
    transactionReportID: string | undefined;

    /** The workspace chat, or the self DM for a tracked expense */
    targetReport: Report;

    policyID: string;
    perDiemUnit: CustomUnit;

    /** Whether the draft already uses this workspace's rates, so its destination and subrates still apply */
    isSameWorkspace: boolean;

    currentUserAccountID: number;
};

/**
 * Saves the picked workspace on a per diem draft before opening the confirmation page, which starts the flow over when a
 * draft from global create has no participants.
 */
async function startPerDiemExpenseOnWorkspace({
    action,
    iouType,
    transactionID,
    transactionReportID,
    targetReport,
    policyID,
    perDiemUnit,
    isSameWorkspace,
    currentUserAccountID,
}: StartPerDiemExpenseOnWorkspaceParams) {
    setTransactionReport(transactionID, {reportID: transactionReportID}, true);
    const participantsWrite =
        iouType === CONST.IOU.TYPE.TRACK
            ? setMoneyRequestParticipantsFromReport(transactionID, targetReport, currentUserAccountID, false)
            : setMoneyRequestParticipants(transactionID, [
                  {
                      selected: true,
                      accountID: 0,
                      isPolicyExpenseChat: true,
                      reportID: targetReport.reportID,
                      policyID,
                  },
              ]);
    if (isSameWorkspace) {
        setCustomUnitID(transactionID, perDiemUnit.customUnitID, policyID);
    } else {
        // The destination and subrates belong to the previous workspace.
        resetPerDiemCustomUnit(transactionID, perDiemUnit.customUnitID, policyID);
    }
    setMoneyRequestCategory(transactionID, perDiemUnit.defaultCategory ?? '', undefined);

    // Every write above merges into the same draft in one batch, so waiting for this one covers them all.
    await participantsWrite;
    Navigation.navigate(ROUTES.MONEY_REQUEST_STEP_CONFIRMATION.getRoute(action, iouType, transactionID, targetReport.reportID));
}

export {createDraftTransactionAndNavigateToParticipantSelector, createWorkspaceAndNavigateToConfirmation, getAddExpenseDropdownOptions, startPerDiemExpenseOnWorkspace};
