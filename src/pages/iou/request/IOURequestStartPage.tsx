import ActivityIndicator from '@components/ActivityIndicator';
import CollapsibleHeaderOnKeyboardGroup from '@components/CollapsibleHeaderOnKeyboard/Group';
import CollapsibleHeaderOnKeyboardGroupMember from '@components/CollapsibleHeaderOnKeyboard/GroupMember';
import DragAndDropProvider from '@components/DragAndDrop/Provider';
import FocusTrapContainerElement from '@components/FocusTrap/FocusTrapContainerElement';
import HeaderWithBackButtonAndTitle from '@components/Header/composed/HeaderWithBackButtonAndTitle';
import ScreenWrapper from '@components/ScreenWrapper';
import TabSelector from '@components/TabSelector/TabSelector';
import type {TabSelectorProps} from '@components/TabSelector/types';

import useAndroidBackButtonHandler from '@hooks/useAndroidBackButtonHandler';
import useCreateFlowDiscardGuard from '@hooks/useCreateFlowDiscardGuard';
import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';
import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import usePolicy from '@hooks/usePolicy';
import useResetIOUType from '@hooks/useResetIOUType';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobileSafari} from '@libs/Browser';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';
import getNonEmptyStringOnyxID from '@libs/getNonEmptyStringOnyxID';
import {shouldShowPerDiemTabOption} from '@libs/IOUUtils';
import Navigation from '@libs/Navigation/Navigation';
import {createOnyxTabNavigator, TabScreenWithFocusTrapWrapper} from '@libs/Navigation/OnyxTabNavigator';
import {isPerDiemEligiblePolicy, isTimeTrackingEnabled} from '@libs/PolicyUtils';
import {getPayeeName} from '@libs/ReportUtils';
import {endSpan} from '@libs/telemetry/activeSpans';
import {cancelTracking} from '@libs/telemetry/submitFollowUpAction';
import {isPerDiemRequest, isScanRequest} from '@libs/TransactionUtils';

import AccessOrNotFoundWrapper from '@pages/workspace/AccessOrNotFoundWrapper';

import CONST from '@src/CONST';
import type {IOUType} from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type SCREENS from '@src/SCREENS';
import {createIOURequestStartPoliciesSelector} from '@src/selectors/Policy';
import {getReportPolicyID} from '@src/selectors/Report';
import {iouRequestStartDraftSelector} from '@src/selectors/TransactionDraft';
import type {SelectedTabRequest} from '@src/types/onyx';
import {isEmptyObject} from '@src/types/utils/EmptyObject';

import type {TupleToUnion} from 'type-fest';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';

import type {WithWritableReportOrNotFoundProps} from './step/withWritableReportOrNotFound';

import CreateFlowTabSwitchGuard from './CreateFlowTabSwitchGuard';
import DynamicIOURequestStepDistance from './step/DynamicIOURequestStepDistance';
import {IOURequestStepAmountWithTransactionOnly} from './step/IOURequestStepAmount';
import {IOURequestStepConfirmationContentWithWritableReportOrNotFound as IOURequestStepConfirmationContent} from './step/IOURequestStepConfirmation';
import useActiveFieldRefocus from './step/IOURequestStepConfirmation/useActiveFieldRefocus';
import IOURequestStepHours from './step/IOURequestStepHours';
import IOURequestStepPerDiem from './step/IOURequestStepPerDiem';
import IOURequestStepPerDiemWorkspace from './step/IOURequestStepPerDiemWorkspace';
import IOURequestStepScan from './step/IOURequestStepScan';
import {ReceiptCaptureProvider, useReceiptCaptureState} from './step/IOURequestStepScan/components/ReceiptCaptureContext';
import IOURequestStepTimeWorkspace from './step/IOURequestStepTimeWorkspace';

const tabNames = [CONST.TAB_REQUEST.MANUAL, CONST.TAB_REQUEST.SCAN, CONST.TAB_REQUEST.DISTANCE, CONST.TAB_REQUEST.PER_DIEM, CONST.TAB_REQUEST.TIME] as const;
const {OnyxTabNavigator, TopTab} = createOnyxTabNavigator(tabNames);

type IOURequestStartPageProps = WithWritableReportOrNotFoundProps<typeof SCREENS.MONEY_REQUEST.CREATE> & {
    defaultSelectedTab: TupleToUnion<typeof tabNames>;
};

function CollapsibleTabSelector(props: TabSelectorProps) {
    const styles = useThemeStyles();
    const {isReceiptCaptureShown} = useReceiptCaptureState();

    return (
        <CollapsibleHeaderOnKeyboardGroupMember>
            <View
                style={isReceiptCaptureShown && styles.opacity0}
                pointerEvents={isReceiptCaptureShown ? 'none' : 'auto'}
            >
                <TabSelector {...props} />
            </View>
        </CollapsibleHeaderOnKeyboardGroupMember>
    );
}

function IOURequestStartPage({
    route,
    route: {
        params: {iouType, reportID},
    },
    navigation,
    // This is currently only being used for testing
    defaultSelectedTab = CONST.TAB_REQUEST.SCAN,
}: IOURequestStartPageProps) {
    const styles = useThemeStyles();
    const {translate, formatPhoneNumber} = useLocalize();
    const shouldUseTab = iouType !== CONST.IOU.TYPE.SEND && iouType !== CONST.IOU.TYPE.PAY && iouType !== CONST.IOU.TYPE.INVOICE;
    const [report] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${reportID}`);
    const [reportDraft] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT_DRAFT}${reportID}`);
    const policy = usePolicy(report?.policyID);
    const [lastSelectedTab] = useOnyx(`${ONYXKEYS.COLLECTION.SELECTED_TAB}${CONST.TAB.IOU_REQUEST_TYPE}`);
    // Derive selectedTab directly instead of using state
    const selectedTab = lastSelectedTab;

    // This page stays mounted under the confirmation page, and a scan writes the receipt and participants to the draft in the
    // same update that opens it. Reading only the fields used here keeps that write from re-rendering this page and every tab.
    const [transaction] = useOnyx(`${ONYXKEYS.COLLECTION.TRANSACTION_DRAFT}${getNonEmptyStringOnyxID(route?.params.transactionID)}`, {
        selector: iouRequestStartDraftSelector,
    });
    // The Report or To row can move the expense to another workspace than the one it was started in, and the per diem
    // tab depends on the workspace the expense is going to.
    const [destinationPolicyID] = useOnyx(`${ONYXKEYS.COLLECTION.REPORT}${getNonEmptyStringOnyxID(transaction?.reportID)}`, {selector: getReportPolicyID});
    const destinationPolicy = usePolicy(destinationPolicyID) ?? policy;
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    const [iouRequestStartPolicies] = useOnyx(ONYXKEYS.COLLECTION.POLICY, {
        selector: createIOURequestStartPoliciesSelector(currentUserPersonalDetails.login, iouType === CONST.IOU.TYPE.INVOICE),
    });
    const tabTitles = {
        [CONST.IOU.TYPE.REQUEST]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.SUBMIT]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.SEND]: translate('iou.paySomeone', getPayeeName(report, translate, currentUserPersonalDetails.accountID, formatPhoneNumber)),
        [CONST.IOU.TYPE.PAY]: translate('iou.paySomeone', getPayeeName(report, translate, currentUserPersonalDetails.accountID, formatPhoneNumber)),
        [CONST.IOU.TYPE.SPLIT]: translate('iou.splitExpense'),
        [CONST.IOU.TYPE.SPLIT_EXPENSE]: translate('iou.splitExpense'),
        [CONST.IOU.TYPE.TRACK]: translate('iou.createExpense'),
        [CONST.IOU.TYPE.INVOICE]: translate('workspace.invoices.sendInvoice'),
        [CONST.IOU.TYPE.CREATE]: translate('iou.createExpense'),
    };

    const isFromGlobalCreate = isEmptyObject(report?.reportID);
    const doesPerDiemPolicyExist = !!iouRequestStartPolicies?.hasPerDiemPolicy;
    const moreThanOnePerDiemExist = !!iouRequestStartPolicies?.hasMultiplePerDiemPolicies;
    const hasDestinationPolicyPerDiemEnabled = isPerDiemEligiblePolicy(destinationPolicy);
    // The time tab stays on the workspace the flow started in: opening it rebuilds the draft on the starting report, and
    // its form reads the rate from that report's workspace.
    const hasCurrentPolicyTimeTrackingEnabled = policy ? isTimeTrackingEnabled(policy) : false;
    const shouldShowPerDiemOptionFor = (type: IOUType) => shouldShowPerDiemTabOption(type, isFromGlobalCreate, hasDestinationPolicyPerDiemEnabled, doesPerDiemPolicyExist);
    const shouldShowTimeOptionFor = (type: IOUType) =>
        (type === CONST.IOU.TYPE.SUBMIT || type === CONST.IOU.TYPE.CREATE) &&
        ((!isFromGlobalCreate && hasCurrentPolicyTimeTrackingEnabled) || (isFromGlobalCreate && !!iouRequestStartPolicies?.hasTimePolicy));
    const shouldShowPerDiemOption = shouldShowPerDiemOptionFor(iouType);
    const shouldShowTimeOption = shouldShowTimeOptionFor(iouType);

    // Mirrors the tabs rendered below, for the IOU type they would be rendered for.
    const getAvailableTabs = (type: IOUType): Set<SelectedTabRequest> => {
        if (!shouldUseTab) {
            return new Set();
        }
        const tabs = new Set<SelectedTabRequest>([CONST.TAB_REQUEST.MANUAL, CONST.TAB_REQUEST.SCAN]);
        if (type === CONST.IOU.TYPE.SPLIT) {
            tabs.add(CONST.TAB_REQUEST.DISTANCE);
        }
        if (shouldShowPerDiemOptionFor(type)) {
            tabs.add(CONST.TAB_REQUEST.PER_DIEM);
        }
        if (shouldShowTimeOptionFor(type)) {
            tabs.add(CONST.TAB_REQUEST.TIME);
        }
        return tabs;
    };
    // A stale persisted selectedTab that isn't valid for this iouType is rejected against these.
    const availableTabs = getAvailableTabs(iouType);

    // A quick-action deeplink (e.g. iOS home-screen "Scan receipt") bypasses startMoneyRequest
    // and leaves the previous flow's draft in place under OPTIMISTIC_TRANSACTION_ID. Detect it
    // by comparing the draft's reportID to the URL's so we don't inherit its stale iouRequestType.
    const [latchedDraftStaleness, setLatchedDraftStaleness] = useState<{reportID: string; isStale: boolean}>();
    if (latchedDraftStaleness?.reportID !== reportID) {
        setLatchedDraftStaleness({reportID, isStale: !!transaction?.reportID && transaction.reportID !== reportID});
    }
    const isStaleTransactionDraft = latchedDraftStaleness?.isStale ?? false;

    let transactionRequestType;
    if (transaction?.iouRequestType && !isStaleTransactionDraft) {
        transactionRequestType = transaction.iouRequestType;
    } else if (!shouldUseTab) {
        transactionRequestType = CONST.IOU.REQUEST_TYPE.MANUAL;
    } else // selectedTab must be valid for the currently-rendered tab set; otherwise let
    // OnyxTabNavigator.onTabSelected initialize from the URL (which is authoritative).
    if (selectedTab && availableTabs.has(selectedTab)) {
        transactionRequestType = selectedTab;
    } else {
        transactionRequestType = undefined;
    }

    const resetIOUTypeIfChanged = useResetIOUType({
        reportID,
        report,
        transaction,
        transactionRequestType,
        iouType,
        policy,
        onIOUTypeReset: (initialIOUType) => navigation.setParams({iouType: initialIOUType}),
        isTabOfferedForIOUType: (requestType, type) => getAvailableTabs(type).has(requestType),
    });

    useEffect(() => {
        // Don't end span for scan flows - it will be ended when camera initializes (or canceled if permission is denied).
        if (transactionRequestType === CONST.IOU.REQUEST_TYPE.SCAN) {
            return;
        }
        endSpan(CONST.TELEMETRY.SPAN_OPEN_CREATE_EXPENSE);
        // Tab switches change transactionRequestType but shouldn't re-trigger endSpan.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    /**
     * Cleans up before the flow closes. Returns whether a tab had been opened early under the RHP and was just removed.
     */
    const prepareToCloseFlow = () => {
        // The confirmation is embedded with its header hidden, so it can't cancel the span on its own way out.
        // Cancel any active span unconditionally (mirrors IOURequestStepConfirmation.navigateBack). No-op when no
        // tracking session is active.
        cancelTracking();

        // Restore the pre-inserted fullscreen tab while the RHP is still on top so the clean
        // REMOVE_FULLSCREEN_UNDER_RHP branch is used. Otherwise closeRHPFlow pops the RHP first and the
        // confirmation's unmount cleanup restores the original tab a frame later, briefly flashing the
        // pre-inserted Search/Spend tab. This is a no-op when nothing was pre-inserted.
        const hadPreInsertedFullscreen = Navigation.getIsFullscreenPreInsertedUnderRHP();
        Navigation.removePreInsertedFullscreenIfNeeded();
        return hadPreInsertedFullscreen;
    };

    // Every flow that reaches this page embeds the confirmation as its landing step except INVOICE, which stays on the
    // amount-first flow. (`shouldUseTab` also excludes the deprecated SEND type, but nothing builds a create route with
    // it, so PAY is the only type this has to add back.)
    // The pay quick action still writes SKIP_CONFIRMATION, but IOURequestStepAmount is its only reader and no longer
    // mounts for PAY - the embedded confirmation carries the amount inline, so there is no separate step left to skip.
    const shouldEmbedConfirmation = shouldUseTab || iouType === CONST.IOU.TYPE.PAY;

    // The prompt is shown from this page, so this page remembers the field Cancel puts the cursor back in
    const {setActiveField, clearActiveFieldUnlessFocused, refocusActiveField} = useActiveFieldRefocus();

    // This page is the first screen of the flow, so closing the RHP from any step asks first when the flow holds user input.
    // INVOICE doesn't use it: its first screen is the embedded amount step, which has its own guard.
    const {isFlowDirty, isDiscardModalVisible, setHasUnsavedInput} = useCreateFlowDiscardGuard({
        isEnabled: shouldEmbedConfirmation,
        requestType: transactionRequestType,
        // Runs only after the user picks Discard, so Cancel leaves the tracking and the tab under the RHP as they were.
        // When a tab was removed, close the RHP a frame later, for the same reason as in navigateBack below.
        onBeforeClose: () => {
            if (!prepareToCloseFlow()) {
                return;
            }
            return new Promise<void>((resolve) => {
                requestAnimationFrame(() => resolve());
            });
        },
        onCancel: refocusActiveField,
    });

    const navigateBack = () => {
        if (isFlowDirty) {
            // The guard asks first, and cleans up only if the user picks Discard
            Navigation.closeRHPFlow();
            return;
        }

        if (!prepareToCloseFlow()) {
            Navigation.closeRHPFlow();
            return;
        }

        // Close the RHP a frame later. Closed in the same update as the restore, Android dismisses it with the
        // pre-insert's `none` animation instead of the restored slide.
        requestAnimationFrame(() => Navigation.closeRHPFlow());
    };

    const [headerWithBackBtnContainerElement, setHeaderWithBackButtonContainerElement] = useState<HTMLElement | null>(null);
    const [tabBarContainerElement, setTabBarContainerElement] = useState<HTMLElement | null>(null);
    const [activeTabContainerElement, setActiveTabContainerElement] = useState<HTMLElement | null>(null);

    const focusTrapContainerElements = [headerWithBackBtnContainerElement, tabBarContainerElement, activeTabContainerElement].filter((element) => !!element);

    const onBackButtonPress = () => {
        navigateBack();
        return true;
    };

    useAndroidBackButtonHandler(onBackButtonPress);

    // The picker goes by the workspace the flow started in: picking a workspace in it moves the draft there, and going by
    // the draft would swap the picker for the form it opens.
    const shouldShowWorkspaceSelectForPerDiem = moreThanOnePerDiemExist && !isPerDiemEligiblePolicy(policy);

    // The embedded confirmation renders its body without a ScreenWrapper of its own, so that this page's focus trap
    // stays the sole owner of the header + tab bar + content Tab cycle. Its viewport sizing has to move here with it:
    // shouldEnableMaxHeight gates the keyboard-open height clamp and `marginTop: viewportOffsetTop`, and together with
    // shouldAvoidScrollOnVirtualViewport (true by default here) it gates useTackInputFocus on mobile WebKit. Same
    // condition the standalone confirmation uses - mobile Safari opts out, and canUseTouchScreen() is false on desktop.
    // The per diem tab embeds the confirmation too, unless it is showing the workspace selector first.
    const isEmbeddedConfirmationTab = !shouldUseTab || selectedTab === CONST.TAB_REQUEST.MANUAL || (selectedTab === CONST.TAB_REQUEST.PER_DIEM && !shouldShowWorkspaceSelectForPerDiem);
    const shouldEnableEmbeddedConfirmationMaxHeight = shouldEmbedConfirmation && isEmbeddedConfirmationTab && canUseTouchScreen() && !isMobileSafari();

    let manualContent: React.ReactNode;
    if (!shouldEmbedConfirmation) {
        manualContent = (
            <IOURequestStepAmountWithTransactionOnly
                shouldKeepUserInput
                shouldHideHeader
                route={route}
                navigation={navigation}
                report={report}
                reportDraft={reportDraft}
            />
        );
    } else if (shouldUseTab && (isScanRequest(transaction) || isPerDiemRequest(transaction))) {
        // Only the tabbed flows can land here with a stale draft, and only they run the reset that clears it
        // (`resetIOUTypeIfChanged` is wired to `onTabSelected` below). PAY renders no tabs, so it must skip this
        // branch or a leftover scan/per-diem draft would strand it on a loader with no way out but the back button.
        // When switching from the Scan or Per diem tab, the shared draft is briefly still a scan/per-diem request
        // until the tab-switch reset rebuilds it as manual. Mounting the embedded confirmation against that stale
        // draft does throwaway work that is immediately discarded once the reset lands - for scan a heavy first
        // render (scan loader, reading the receipt blob), and for per diem the confirmation renders per-diem UI
        // (wrong fields, and the "Confirm page shows per diem" bug). Wait for the reset so the manual confirmation
        // mounts once against the rebuilt manual draft.
        // The header and tab bar remain visible above this loader, so per UI-1 use ActivityIndicator (users can still go back) instead of FullScreenLoadingIndicator.
        manualContent = (
            <View style={[styles.flex1, styles.fullScreenLoading]}>
                <ActivityIndicator
                    testID="manualTabPendingReset"
                    size={CONST.ACTIVITY_INDICATOR_SIZE.LARGE}
                />
            </View>
        );
    } else {
        manualContent = (
            <IOURequestStepConfirmationContent
                route={route}
                navigation={navigation}
                shouldHideHeader
                isDiscardModalVisible={isDiscardModalVisible}
                onUnsavedAmountInputChange={setHasUnsavedInput}
                onActiveFieldChange={setActiveField}
                onFormFocus={clearActiveFieldUnlessFocused}
            />
        );
    }

    return (
        <AccessOrNotFoundWrapper
            reportID={reportID}
            iouType={iouType}
            policyID={policy?.id}
            accessVariants={[CONST.IOU.ACCESS_VARIANTS.CREATE]}
            canSendInvoice={iouRequestStartPolicies?.canSendInvoiceFromAnyWorkspace}
        >
            <ScreenWrapper
                shouldEnableKeyboardAvoidingView
                shouldEnableMaxHeight={(selectedTab === CONST.TAB_REQUEST.PER_DIEM && shouldShowWorkspaceSelectForPerDiem) || shouldEnableEmbeddedConfirmationMaxHeight}
                shouldEnableMinHeight={canUseTouchScreen()}
                testID="IOURequestStartPage"
                focusTrapSettings={{containerElements: focusTrapContainerElements}}
            >
                {/* The confirmation screen is shown on the start page for the manual tab, so we do not want to disable the drag and drop provider in that case */}
                <DragAndDropProvider isDisabled={selectedTab !== CONST.TAB_REQUEST.SCAN && selectedTab !== CONST.TAB_REQUEST.MANUAL}>
                    <ReceiptCaptureProvider>
                        <CollapsibleHeaderOnKeyboardGroup>
                            <View style={styles.flex1}>
                                <CollapsibleHeaderOnKeyboardGroupMember>
                                    <FocusTrapContainerElement
                                        onContainerElementChanged={setHeaderWithBackButtonContainerElement}
                                        style={[styles.w100]}
                                    >
                                        <HeaderWithBackButtonAndTitle
                                            title={tabTitles[iouType]}
                                            onBackButtonPress={navigateBack}
                                        />
                                    </FocusTrapContainerElement>
                                </CollapsibleHeaderOnKeyboardGroupMember>

                                {shouldUseTab ? (
                                    <OnyxTabNavigator
                                        id={CONST.TAB.IOU_REQUEST_TYPE}
                                        defaultSelectedTab={defaultSelectedTab}
                                        onTabSelected={(newTab) => {
                                            // The form stays mounted under its hidden tab, so Cancel on the new tab mustn't put the cursor back in it
                                            setActiveField();
                                            resetIOUTypeIfChanged(newTab);
                                        }}
                                        tabBar={CollapsibleTabSelector}
                                        onTabBarFocusTrapContainerElementChanged={setTabBarContainerElement}
                                        onActiveTabFocusTrapContainerElementChanged={setActiveTabContainerElement}
                                        lazyLoadEnabled
                                        shouldReapplyInterruptedTabPress
                                    >
                                        <TopTab.Screen name={CONST.TAB_REQUEST.MANUAL}>
                                            {() => (
                                                <TabScreenWithFocusTrapWrapper>
                                                    <CreateFlowTabSwitchGuard
                                                        hasUnsavedChanges={isFlowDirty}
                                                        onCancel={refocusActiveField}
                                                    />
                                                    {manualContent}
                                                </TabScreenWithFocusTrapWrapper>
                                            )}
                                        </TopTab.Screen>
                                        <TopTab.Screen name={CONST.TAB_REQUEST.SCAN}>
                                            {() => (
                                                <TabScreenWithFocusTrapWrapper>
                                                    <CreateFlowTabSwitchGuard hasUnsavedChanges={isFlowDirty} />
                                                    <IOURequestStepScan
                                                        route={route}
                                                        navigation={navigation}
                                                    />
                                                </TabScreenWithFocusTrapWrapper>
                                            )}
                                        </TopTab.Screen>
                                        {iouType === CONST.IOU.TYPE.SPLIT && (
                                            <TopTab.Screen name={CONST.TAB_REQUEST.DISTANCE}>
                                                {() => (
                                                    <TabScreenWithFocusTrapWrapper>
                                                        <CreateFlowTabSwitchGuard hasUnsavedChanges={isFlowDirty} />
                                                        <DynamicIOURequestStepDistance
                                                            route={route}
                                                            navigation={navigation}
                                                        />
                                                    </TabScreenWithFocusTrapWrapper>
                                                )}
                                            </TopTab.Screen>
                                        )}
                                        {!!shouldShowPerDiemOption && (
                                            <TopTab.Screen name={CONST.TAB_REQUEST.PER_DIEM}>
                                                {() => (
                                                    <TabScreenWithFocusTrapWrapper>
                                                        <CreateFlowTabSwitchGuard
                                                            hasUnsavedChanges={isFlowDirty}
                                                            onCancel={refocusActiveField}
                                                        />
                                                        {shouldShowWorkspaceSelectForPerDiem ? (
                                                            <IOURequestStepPerDiemWorkspace
                                                                route={route}
                                                                navigation={navigation}
                                                            />
                                                        ) : (
                                                            <IOURequestStepPerDiem
                                                                explicitPolicyID={moreThanOnePerDiemExist ? undefined : iouRequestStartPolicies?.firstPerDiemPolicyID}
                                                                route={route}
                                                                navigation={navigation}
                                                                isDiscardModalVisible={isDiscardModalVisible}
                                                                onActiveFieldChange={setActiveField}
                                                                onFormFocus={clearActiveFieldUnlessFocused}
                                                            />
                                                        )}
                                                    </TabScreenWithFocusTrapWrapper>
                                                )}
                                            </TopTab.Screen>
                                        )}
                                        {shouldShowTimeOption && (
                                            <TopTab.Screen name={CONST.TAB_REQUEST.TIME}>
                                                {() => (
                                                    <TabScreenWithFocusTrapWrapper>
                                                        {isFromGlobalCreate && iouRequestStartPolicies?.hasMultipleTimePolicies ? (
                                                            <>
                                                                {/* The hours step below registers the Time tab's guard itself, so only the workspace list needs this one */}
                                                                <CreateFlowTabSwitchGuard hasUnsavedChanges={isFlowDirty} />
                                                                <IOURequestStepTimeWorkspace
                                                                    route={route}
                                                                    navigation={navigation}
                                                                />
                                                            </>
                                                        ) : (
                                                            <IOURequestStepHours
                                                                route={route}
                                                                navigation={navigation}
                                                                explicitPolicyID={isFromGlobalCreate ? iouRequestStartPolicies?.firstTimePolicyID : undefined}
                                                            />
                                                        )}
                                                    </TabScreenWithFocusTrapWrapper>
                                                )}
                                            </TopTab.Screen>
                                        )}
                                    </OnyxTabNavigator>
                                ) : (
                                    <FocusTrapContainerElement
                                        onContainerElementChanged={setActiveTabContainerElement}
                                        style={[styles.flexColumn, styles.flex1]}
                                    >
                                        {manualContent}
                                    </FocusTrapContainerElement>
                                )}
                            </View>
                        </CollapsibleHeaderOnKeyboardGroup>
                    </ReceiptCaptureProvider>
                </DragAndDropProvider>
            </ScreenWrapper>
        </AccessOrNotFoundWrapper>
    );
}

export default IOURequestStartPage;
