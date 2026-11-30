import ActivityIndicator from '@components/ActivityIndicator';
import FullPageOfflineBlockingView from '@components/BlockingViews/FullPageOfflineBlockingView';
import Button from '@components/Button';
import DestinationPicker from '@components/DestinationPicker';
import FixedFooter from '@components/FixedFooter';
import ScreenWrapper from '@components/ScreenWrapper';
import type {ListItem, SelectionListWithSectionsHandle} from '@components/SelectionList/SelectionListWithSections/types';
import WorkspaceEmptyStateSection from '@components/WorkspaceEmptyStateSection';

import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useDefaultExpensePolicy from '@hooks/useDefaultExpensePolicy';
import useDynamicBackPath from '@hooks/useDynamicBackPath';
import useHeaderAreaHeight from '@hooks/useHeaderAreaHeight';
import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useNetwork from '@hooks/useNetwork';
import useOnyx from '@hooks/useOnyx';
import usePersonalPolicy from '@hooks/usePersonalPolicy';
import useThemeStyles from '@hooks/useThemeStyles';

import {fetchPerDiemRates} from '@libs/actions/Policy/PerDiem';
import {setTransactionReport} from '@libs/actions/Transaction';
import {getInitialPerDiemTargetReport} from '@libs/IOUUtils';
import createDynamicRoute from '@libs/Navigation/helpers/dynamicRoutesUtils/createDynamicRoute';
import Navigation from '@libs/Navigation/Navigation';
import {getAvailablePerDiemRate} from '@libs/PolicyPerDiemUtils';
import {getPerDiemCustomUnit, getPolicyByCustomUnitID, isPolicyAdmin} from '@libs/PolicyUtils';
import {findSelfDMReportID, getPolicyExpenseChat} from '@libs/ReportUtils';
import {shouldRestrictUserBillableActions} from '@libs/SubscriptionUtils';

import variables from '@styles/variables';

import {
    getIOURequestPolicyID,
    setCustomUnitID,
    setCustomUnitRateID,
    setMoneyRequestCategory,
    setMoneyRequestCurrency,
    setMoneyRequestParticipantsFromReport,
} from '@userActions/IOU/MoneyRequest';
import {clearSubrates} from '@userActions/IOU/PerDiem';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import ROUTES, {DYNAMIC_ROUTES} from '@src/ROUTES';
import SCREENS from '@src/SCREENS';
import type {Report} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';
import isLoadingOnyxValue from '@src/types/utils/isLoadingOnyxValue';

import type {ForwardedRef} from 'react';
import type {OnyxEntry} from 'react-native-onyx';

import React, {useEffect, useImperativeHandle, useRef} from 'react';
import {View} from 'react-native';
import Onyx from 'react-native-onyx';

import type {WithFullTransactionOrNotFoundProps} from './withFullTransactionOrNotFound';
import type {WithWritableReportOrNotFoundProps} from './withWritableReportOrNotFound';

import StepScreenWrapper from './StepScreenWrapper';
import withFullTransactionOrNotFound from './withFullTransactionOrNotFound';
import withWritableReportOrNotFound from './withWritableReportOrNotFound';

type IOURequestStepDestinationRef = {
    focus?: () => void;
};

type DynamicIOURequestStepDestinationProps = WithWritableReportOrNotFoundProps<
    typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION | typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT | typeof SCREENS.MONEY_REQUEST.CREATE
> &
    WithFullTransactionOrNotFoundProps<
        typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION | typeof SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT | typeof SCREENS.MONEY_REQUEST.CREATE
    > & {
        openedFromStartPage?: boolean;
        explicitPolicyID?: string;
        ref: ForwardedRef<IOURequestStepDestinationRef>;
    };

function DynamicIOURequestStepDestination({
    report,
    route: {
        params: {transactionID, action, iouType, reportID, backToReport},
        name,
    },
    transaction,
    openedFromStartPage = false,
    explicitPolicyID,
    ref,
}: DynamicIOURequestStepDestinationProps) {
    const isEditPage = name === SCREENS.MONEY_REQUEST.DYNAMIC_STEP_DESTINATION_EDIT;
    const editBackPath = useDynamicBackPath(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESTINATION_EDIT.path);
    const [customUnitPolicyID, allPoliciesMetadata] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {selector: (policies) => getPolicyByCustomUnitID(transaction, policies)?.id});
    const reportPolicyID = getIOURequestPolicyID(transaction, report);
    const policyID = !reportPolicyID || reportPolicyID === CONST.POLICY.ID_FAKE ? (customUnitPolicyID ?? transaction?.comment?.customUnit?.customUnitPolicyID) : reportPolicyID;
    const [policy, policyMetadata] = useOnyx(`${ONYXKEYS.COLLECTION.POLICY}${explicitPolicyID ?? policyID}`);
    const {accountID} = useCurrentUserPersonalDetails();
    const defaultExpensePolicy = useDefaultExpensePolicy();
    const personalPolicy = usePersonalPolicy();
    const headerAreaHeight = useHeaderAreaHeight();
    const customUnit = getPerDiemCustomUnit(policy);
    const hasPerDiemRates = !isEmptyObject(customUnit?.rates);
    const selectedDestination = transaction?.comment?.customUnit?.customUnitRateID;
    const [selfDMReport] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${findSelfDMReportID()}`);

    const styles = useThemeStyles();
    const illustrations = useMemoizedLazyIllustrations(['EmptyStateExpenses']);
    const {translate} = useLocalize();

    const destinationSelectionListRef = useRef<SelectionListWithSectionsHandle | null>(null);

    useImperativeHandle(ref, () => ({
        focus: destinationSelectionListRef.current?.focusTextInput,
    }));

    const isLoadingPolicy = isLoadingOnyxValue(policyMetadata, allPoliciesMetadata);
    const shouldShowNotFoundPage = !isLoadingPolicy && isEmptyObject(policy);

    const {isOffline} = useNetwork();
    const isLoading = !isOffline && (!customUnit?.rates || isLoadingPolicy);
    const hasAvailableRates = Object.values(customUnit?.rates ?? {}).some((rate) => getAvailablePerDiemRate(rate) !== undefined);
    const shouldShowEmptyState = !hasAvailableRates && !isOffline && !isLoading;
    const shouldShowOfflineView = !hasAvailableRates && isOffline;

    const navigateBack = () => {
        if (isEditPage) {
            Navigation.goBack(editBackPath);
            return;
        }
        Navigation.goBack();
    };

    const updateDestination = async (destination: ListItem & {currency: string}) => {
        if (openedFromStartPage && policy) {
            const [userBillingGracePeriodEnds, ownerBillingGracePeriodEnd, amountOwed] = await Onyx.multiGet([
                ONYXKEYS.COLLECTION.SHARED_NVP_PRIVATE_USER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_OWNER_BILLING_GRACE_PERIOD_END,
                ONYXKEYS.NVP_PRIVATE_AMOUNT_OWED,
            ]);
            if (shouldRestrictUserBillableActions(policy, ownerBillingGracePeriodEnd, userBillingGracePeriodEnds, amountOwed, accountID)) {
                Navigation.navigate(ROUTES.RESTRICTED_ACTION.getRoute(policy.id));
                return;
            }
        }

        if (isEmptyObject(customUnit)) {
            return;
        }
        const applyDestination = (initialTargetReport: OnyxEntry<Report>) => {
            let targetReport = initialTargetReport;
            let targetIouType = iouType;
            let transactionReportID;
            if (selectedDestination !== destination.keyForList) {
                if (openedFromStartPage) {
                    ({targetReport, targetIouType, transactionReportID} = getInitialPerDiemTargetReport(
                        targetReport,
                        selfDMReport,
                        targetIouType,
                        defaultExpensePolicy,
                        personalPolicy,
                        transaction?.isFromGlobalCreate ?? false,
                    ));
                    setTransactionReport(transactionID, {reportID: transactionReportID}, true);
                    setMoneyRequestParticipantsFromReport(transactionID, targetReport, accountID, targetIouType !== CONST.IOU.TYPE.TRACK);
                    setCustomUnitID(transactionID, customUnit.customUnitID, policy?.id);
                    setMoneyRequestCategory(transactionID, customUnit?.defaultCategory ?? '', undefined);
                }
                setCustomUnitRateID(transactionID, destination.keyForList ?? '', transaction, policy, false, personalPolicy?.outputCurrency);
                setMoneyRequestCurrency(transactionID, destination.currency);
                clearSubrates(transactionID);
            }

            if (isEditPage) {
                navigateBack();
            } else {
                // Time is a dynamic route: build it on the start base when the destination is shown inline on the start page
                // (single per-diem policy) and on the destination base otherwise, so Time's back returns to the right step.
                // Only the shape of this base reaches the stack - the base route already exists and keeps its own params.
                const timeBase = openedFromStartPage
                    ? ROUTES.MONEY_REQUEST_CREATE.getRoute(action, targetIouType, transactionID, targetReport?.reportID ?? reportID, backToReport)
                    : createDynamicRoute(
                          DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESTINATION.path,
                          ROUTES.MONEY_REQUEST_CREATE.getRoute(action, targetIouType, transactionID, targetReport?.reportID ?? reportID, backToReport),
                      );
                Navigation.navigate(createDynamicRoute(DYNAMIC_ROUTES.MONEY_REQUEST_STEP_TIME.path, timeBase));
            }
        };

        if (!explicitPolicyID || !transaction?.isFromGlobalCreate) {
            applyDestination(report);
            return;
        }

        // The workspace chat is only needed on submit, so read it once here instead of subscribing to every report
        // eslint-disable-next-line rulesdir/no-onyx-get-snapshot-key -- replaces getPolicyExpenseChat's module-level Onyx.connect fallback, which never read a Search snapshot
        const reports = await Onyx.get(ONYXKEYS.COLLECTION.REPORT);
        applyDestination(getPolicyExpenseChat(accountID, policy?.id, reports));
    };

    const tabTitles = {
        [CONST.IOU.TYPE.REQUEST]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.SUBMIT]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.SEND]: translate('iou.paySomeone', ''),
        [CONST.IOU.TYPE.PAY]: translate('iou.paySomeone', ''),
        [CONST.IOU.TYPE.SPLIT]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.SPLIT_EXPENSE]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.TRACK]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.INVOICE]: translate('workspace.invoices.sendInvoice'),
        [CONST.IOU.TYPE.CREATE]: translate('iou.createExpense'),
    };

    useEffect(() => {
        if (hasPerDiemRates || isOffline || !policy?.id) {
            return;
        }
        fetchPerDiemRates(policy.id);
    }, [hasPerDiemRates, isOffline, policy?.id]);

    useEffect(() => {
        // When the rates are not available for the policy, the transaction does not have valid customUnitID and moneyRequestCategory
        // So, we set these in the transaction when the rates are fetched in fetchPerDiemRates
        const perDiemUnit = getPerDiemCustomUnit(policy);
        // Wait until the draft transaction has actually become a per diem request before writing per diem defaults.
        // On the start page, switching tabs to per diem re-initializes the draft transaction via initMoneyRequest's
        // Onyx.set. If this effect merges customUnitID/category while the draft is still the previous (e.g. manual)
        // transaction, those merges are queued against the stale value and clobber the per diem Onyx.set, wiping
        // comment.customUnit.attributes.dates (the start/end date-time). Gating on the per diem request type lets the
        // effect re-run after the transaction settles so the merges land on top of the per diem draft instead.
        if (
            transaction?.iouRequestType !== CONST.IOU.REQUEST_TYPE.PER_DIEM ||
            !perDiemUnit ||
            transaction?.comment?.customUnit?.customUnitID === perDiemUnit.customUnitID ||
            !!transaction?.category
        ) {
            return;
        }
        setCustomUnitID(transactionID, perDiemUnit?.customUnitID ?? CONST.CUSTOM_UNITS.FAKE_P2P_ID);
        setMoneyRequestCategory(transactionID, perDiemUnit?.defaultCategory ?? '', undefined);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [transactionID, policy?.customUnits, transaction?.iouRequestType]);

    const keyboardVerticalOffset = openedFromStartPage ? headerAreaHeight + variables.tabSelectorButtonHeight + variables.tabSelectorButtonPadding : 0;

    return (
        <ScreenWrapper
            includePaddingTop={false}
            keyboardVerticalOffset={keyboardVerticalOffset}
            testID="IOURequestStepDestination-container"
            shouldShowOfflineIndicator={false}
        >
            <StepScreenWrapper
                headerTitle={isEditPage ? translate('common.destination') : tabTitles[iouType]}
                onBackButtonPress={navigateBack}
                shouldShowWrapper={!openedFromStartPage}
                shouldShowNotFoundPage={shouldShowNotFoundPage}
                testID="DynamicIOURequestStepDestination"
            >
                {isLoading && (
                    <ActivityIndicator
                        size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                        style={[styles.flex1]}
                    />
                )}
                {shouldShowOfflineView && <FullPageOfflineBlockingView>{null}</FullPageOfflineBlockingView>}
                {shouldShowEmptyState && (
                    <View style={[styles.flex1]}>
                        <WorkspaceEmptyStateSection
                            shouldStyleAsCard={false}
                            icon={illustrations.EmptyStateExpenses}
                            title={translate('workspace.perDiem.requestEmptyList.title')}
                            subtitle={
                                isPolicyAdmin(policy) ? translate('workspace.perDiem.requestEmptyList.adminSubtitle') : translate('workspace.perDiem.requestEmptyList.subtitle', policy?.name)
                            }
                            containerStyle={[styles.flex1, styles.justifyContentCenter, styles.alignSelfCenter]}
                        />
                        {isPolicyAdmin(policy) && (
                            <FixedFooter style={[styles.mtAuto, styles.pt5]}>
                                <Button
                                    variant={CONST.BUTTON_VARIANT.SUCCESS}
                                    size={CONST.BUTTON_SIZE.LARGE}
                                    style={[styles.w100]}
                                    onPress={() => {
                                        if (!policy?.id) {
                                            return;
                                        }
                                        const backToRoute = openedFromStartPage
                                            ? ROUTES.MONEY_REQUEST_CREATE_TAB_PER_DIEM.getRoute(action, iouType, transactionID, reportID, backToReport)
                                            : createDynamicRoute(
                                                  DYNAMIC_ROUTES.MONEY_REQUEST_STEP_DESTINATION.path,
                                                  ROUTES.MONEY_REQUEST_CREATE.getRoute(action, iouType, transactionID, reportID, backToReport),
                                              );
                                        requestAnimationFrame(() => {
                                            Navigation.navigate(ROUTES.WORKSPACE_PER_DIEM.getRoute(policy.id, backToRoute));
                                        });
                                    }}
                                    sentryLabel={CONST.SENTRY_LABEL.IOU_REQUEST_STEP.EDIT_PER_DIEM_RATES_BUTTON}
                                >
                                    <Button.KeyboardShortcut />
                                    <Button.Text>{translate('workspace.perDiem.editPerDiemRates')}</Button.Text>
                                </Button>
                            </FixedFooter>
                        )}
                    </View>
                )}
                {!shouldShowEmptyState && !isLoading && !shouldShowOfflineView && !!policy?.id && (
                    <DestinationPicker
                        ref={destinationSelectionListRef}
                        selectedDestination={selectedDestination}
                        policyID={policy.id}
                        onSubmit={(destination) => {
                            updateDestination(destination);
                        }}
                    />
                )}
            </StepScreenWrapper>
        </ScreenWrapper>
    );
}

const DynamicIOURequestStepDestinationWithFullTransactionOrNotFound = withFullTransactionOrNotFound(DynamicIOURequestStepDestination);

const DynamicIOURequestStepDestinationWithWritableReportOrNotFound = withWritableReportOrNotFound(DynamicIOURequestStepDestinationWithFullTransactionOrNotFound);
export default DynamicIOURequestStepDestinationWithWritableReportOrNotFound;
