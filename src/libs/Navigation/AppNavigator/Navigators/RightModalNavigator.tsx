import {DialogLabelProvider, useDialogLabelData} from '@components/DialogLabelContext';
import NoDropZone from '@components/DragAndDrop/NoDropZone';
import FocusTrapExtraContainersContext from '@components/FocusTrap/FocusTrapExtraContainersContext';
import RHPResizeHandle from '@components/RHPResizeHandle';
import {expandedRHPProgress, thirdOverlayProgress, useWideRHPActions, useWideRHPState} from '@components/WideRHPContextProvider';

import useOnyx from '@hooks/useOnyx';
import useResizableSingleRHP from '@hooks/useResizableSingleRHP';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useSidePanelState from '@hooks/useSidePanelState';
import useSingleRHPWidth from '@hooks/useSingleRHPWidth';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {abandonReviewDuplicateTransactions} from '@libs/actions/Transaction';
import {clearTwoFactorAuthData} from '@libs/actions/TwoFactorAuthActions';
import {homeTodoPanelOpacity, homeTodoPanelTranslateX, isHomeTodoPanelMoving, subscribeToHomeTodoPanelMoving} from '@libs/HomeTodoReportTransition';
import hideKeyboardOnSwipe from '@libs/Navigation/AppNavigator/hideKeyboardOnSwipe';
import * as ModalStackNavigators from '@libs/Navigation/AppNavigator/ModalStackNavigators';
import useModalStackScreenOptions from '@libs/Navigation/AppNavigator/ModalStackNavigators/useModalStackScreenOptions';
import useRHPScreenOptions from '@libs/Navigation/AppNavigator/useRHPScreenOptions';
import calculateSuperWideRHPWidth from '@libs/Navigation/helpers/calculateSuperWideRHPWidth';
import calculateWideRHPWidth from '@libs/Navigation/helpers/calculateWideRHPWidth';
import getSidePanelRHPShrink from '@libs/Navigation/helpers/getSidePanelRHPShrink';
import RHP_FLOATING_CARD_INSET from '@libs/Navigation/helpers/rhpFloatingCardInset';
import Navigation, {navigationRef} from '@libs/Navigation/Navigation';
import Animations from '@libs/Navigation/PlatformStackNavigation/navigationOptions/animation';
import type {PlatformStackScreenProps} from '@libs/Navigation/PlatformStackNavigation/types';
import TransitionTracker from '@libs/Navigation/TransitionTracker';
import {isRecord} from '@libs/ObjectUtils';

import createRightModalNavigator from '@navigation/AppNavigator/createRightModalNavigator';
import type {AuthScreensParamList, RightModalNavigatorParamList} from '@navigation/types';

import {PINContextProvider} from '@pages/MissingPersonalDetails/PINContext';
import SearchAdvancedFiltersProvider from '@pages/Search/SearchAdvancedFiltersProvider';
import {MergeATSApprovalDraftProvider} from '@pages/workspace/recruiting/approver/MergeATSApprovalDraftContext';
import {MergeATSFiltersDraftProvider} from '@pages/workspace/recruiting/merge/filters/MergeATSFiltersDraftContext';

import type {OverlayEdgeBand, OverlayPositionValue} from '@styles/index';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import NAVIGATORS from '@src/NAVIGATORS';
import ONYXKEYS from '@src/ONYXKEYS';
import SCREENS from '@src/SCREENS';
import type ReactComponentModule from '@src/types/utils/ReactComponentModule';

import type {ComponentRef} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React, {useEffect, useRef, useState, useSyncExternalStore} from 'react';
// eslint-disable-next-line no-restricted-imports
import {Animated, DeviceEventEmitter, StyleSheet, View} from 'react-native';
import Reanimated, {useAnimatedStyle} from 'react-native-reanimated';

import getRHPFrameStyle from './getRHPFrameStyle';
import {NarrowPaneContextProvider} from './NarrowPaneContext';
import RHPOverlay from './Overlay/RHPOverlay';

type RightModalNavigatorProps = PlatformStackScreenProps<AuthScreensParamList, typeof NAVIGATORS.RIGHT_MODAL_NAVIGATOR>;

const Stack = createRightModalNavigator<RightModalNavigatorParamList, typeof NAVIGATORS.RIGHT_MODAL_NAVIGATOR>();

const defaultSingleRHPWidth = variables.rhpWidth;

// The card wrapper swallows taps in the margin above and below a floating card, so these bands make that margin dismiss it.
const FLOATING_CARD_TOP_GAP_BAND: OverlayEdgeBand = {edge: 'top', height: variables.rhpFloatingCardMargin};
const FLOATING_CARD_BOTTOM_GAP_BAND: OverlayEdgeBand = {edge: 'bottom', height: variables.rhpFloatingCardMargin};

function MissingPersonalDetailsWithPINContext(props: Record<string, unknown>) {
    return (
        <PINContextProvider>
            <ModalStackNavigators.MissingPersonalDetailsModalStackNavigator {...props} />
        </PINContextProvider>
    );
}

function SearchAdvancedFiltersWithContext(props: Record<string, unknown>) {
    return (
        <SearchAdvancedFiltersProvider>
            <ModalStackNavigators.SearchAdvancedFiltersModalStackNavigator {...props} />
        </SearchAdvancedFiltersProvider>
    );
}

function MergeATSFiltersWithDraftContext(props: Record<string, unknown>) {
    return (
        <MergeATSFiltersDraftProvider>
            <ModalStackNavigators.MergeATSFiltersModalStackNavigator {...props} />
        </MergeATSFiltersDraftProvider>
    );
}

function MergeATSApprovalWithDraftContext(props: Record<string, unknown>) {
    return (
        <MergeATSApprovalDraftProvider>
            <ModalStackNavigators.MergeATSApprovalModalStackNavigator {...props} />
        </MergeATSApprovalDraftProvider>
    );
}

const loadRHPReportScreen = () => require<ReactComponentModule>('../../../../pages/inbox/RHPReportScreen').default;
const loadSearchMoneyRequestReportPage = () => require<ReactComponentModule>('../../../../pages/Search/SearchMoneyRequestReportPage').default;
const loadViolationFixerPage = () => require<ReactComponentModule>('../../../../pages/ViolationFixer/ViolationFixerPage').default;
const loadSearchSavePage = () => require<ReactComponentModule>('../../../../pages/Search/SearchSavePage').default;

type RightModalDialogFrameProps = {
    /** Whether the RHP container should carry dialog semantics (role=dialog + aria-modal) — true on wide layout. */
    hasDialogSemantics: boolean;

    /** Animated style applied to the RHP container. */
    style: React.ComponentProps<typeof Animated.View>['style'];

    /** Style of the box around the stack navigator. */
    contentStyle: StyleProp<ViewStyle>;

    /** Callback ref for the container node so the provider can observe node identity changes. */
    onContainerRef: (node: ComponentRef<typeof View> | null) => void;

    /** Handle straddling the card's left edge, outside the card's clip, with the style of a box around both that becomes the dialog. */
    resizeHandle?: {element: React.ReactNode; dialogStyle: StyleProp<ViewStyle>};

    /** RHP stack navigator rendered inside the dialog frame. */
    children: React.ReactNode;
};

/**
 * Applies dialog naming as React props on the RHP container.
 * Imperative setAttribute('aria-label') is invisible to JAWS's virtual buffer; declarative props are not.
 *
 * Wide RHPs always keep role=dialog + aria-modal (including untitled routes like SEARCH_REPORT).
 * aria-label is applied only once the visible title is registered so JAWS can announce a named dialog;
 * Header also announces "{title}, dialog" via a polite live region when the title is ready.
 *
 * Screen readers that honor aria-modal (VoiceOver in Safari, Firefox) hide everything outside the dialog's DOM subtree,
 * so with a resize handle the dialog is a box around both the card and the handle.
 */
function RightModalDialogFrame({hasDialogSemantics, style, contentStyle, onContainerRef, resizeHandle, children}: RightModalDialogFrameProps) {
    const styles = useThemeStyles();
    const {dialogAriaLabel} = useDialogLabelData();
    const hasName = !!dialogAriaLabel;
    const isDialogAroundHandle = !!resizeHandle;
    const isCardDialog = hasDialogSemantics && !isDialogAroundHandle;
    const isOuterDialog = hasDialogSemantics && isDialogAroundHandle;
    // Moves the whole panel when a Home to-do review swaps reports. It applies only during the swap, because on web a
    // transform changes where the panel's `position: fixed` children are placed.
    const isHomeTodoPanelMovingNow = useSyncExternalStore(subscribeToHomeTodoPanelMoving, isHomeTodoPanelMoving);
    const homeTodoPanelStyle = useAnimatedStyle(() => ({
        opacity: homeTodoPanelOpacity.get(),
        transform: [{translateX: homeTodoPanelTranslateX.get()}],
    }));

    return (
        // The outer box always renders, so a handle appearing or disappearing doesn't remount the stack navigator.
        <Reanimated.View
            ref={isDialogAroundHandle ? onContainerRef : undefined}
            role={isOuterDialog ? CONST.ROLE.DIALOG : undefined}
            aria-modal={isOuterDialog || undefined}
            aria-label={isOuterDialog && hasName ? dialogAriaLabel : undefined}
            // Focusable so SRs / claimDialogFocus can land on the dialog when it has no nested controls.
            tabIndex={isOuterDialog ? -1 : undefined}
            // Reanimated copies style objects on web, so react-native-web no longer recognizes the `box-none` style and
            // the full-screen box would catch clicks meant for the overlay behind it. The prop keeps clicks passing through.
            pointerEvents="box-none"
            style={[resizeHandle?.dialogStyle ?? [StyleSheet.absoluteFill, styles.pointerEventsBoxNone], isHomeTodoPanelMovingNow && homeTodoPanelStyle]}
        >
            <Animated.View
                ref={isDialogAroundHandle ? undefined : onContainerRef}
                role={isCardDialog ? CONST.ROLE.DIALOG : undefined}
                aria-modal={isCardDialog || undefined}
                aria-label={isCardDialog && hasName ? dialogAriaLabel : undefined}
                tabIndex={isCardDialog ? -1 : undefined}
                style={style}
            >
                <View style={contentStyle}>{children}</View>
            </Animated.View>
            {resizeHandle?.element}
        </Reanimated.View>
    );
}

function RightModalNavigator({navigation, route}: RightModalNavigatorProps) {
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, shouldUseNarrowLayout} = useResponsiveLayout();
    const [is2FAEnabled = false] = useOnyx(ONYXKEYS.ACCOUNT, {selector: (account) => !!account?.requiresTwoFactorAuth});
    const [containerNode, setContainerNode] = useState<ComponentRef<typeof View> | null>(null);
    const [setContainerNodeFromRef] = useState(() => (node: ComponentRef<typeof View> | null) => {
        setContainerNode(node);
    });
    const isExecutingRef = useRef<boolean>(false);
    const screenOptions = useRHPScreenOptions();
    const {
        superWideRHPRouteKeys,
        wideRHPRouteKeys,
        shouldRenderTertiaryOverlay,
        shouldRenderSecondaryOverlayForRHPOnWideRHP,
        shouldRenderSecondaryOverlayForRHPOnSuperWideRHP,
        isWideRHPFocused,
        isSuperWideRHPFocused,
    } = useWideRHPState();
    const {getRHPScreenCountToClose} = useWideRHPActions();
    const {windowWidth} = useWindowDimensions();
    const modalStackScreenOptions = useModalStackScreenOptions();
    const styles = useThemeStyles();
    const {sidePanelOffset} = useSidePanelState();

    // When a fullscreen route is pre-inserted under the RHP, disable the slide-out animation
    // so the dismiss reveals the destination instantly. If the pre-insert is later cleaned up
    // (user backs out without submitting), restore the default animation for that session.
    useEffect(() => {
        const disableSub = DeviceEventEmitter.addListener(CONST.MODAL_EVENTS.DISABLE_RHP_ANIMATION, () => {
            navigation.setOptions({animation: Animations.NONE});
        });
        const restoreSub = DeviceEventEmitter.addListener(CONST.MODAL_EVENTS.RESTORE_RHP_ANIMATION, () => {
            navigation.setOptions({animation: Animations.SLIDE_FROM_RIGHT});
        });
        return () => {
            disableSub.remove();
            restoreSub.remove();
        };
    }, [navigation]);

    // Animation should be disabled when we open the wide rhp from the narrow one.
    // When the wide rhp page is opened as first one, it will be animated with the entire RightModalNavigator.
    const animationEnabledOnSearchReport = superWideRHPRouteKeys.length > 0 || wideRHPRouteKeys.length > 0 || isSmallScreenWidth;

    // When the Concierge/Help Side Panel is open on a wide (extra large) layout, it shifts the whole RHP
    // left by its width via paddingRight (see useModalCardStyleInterpolator + SidePanelContextProvider).
    // The super wide RHP already spans almost the full window, so without shrinking it by the same amount
    // its left edge would be pushed off-screen once the Side Panel opens. Subtract the Side Panel offset
    // from the super wide width only (progress === 2) so the sheet's left edge stays put while the Side
    // Panel animates open/closed, and never below what its panes need. See https://github.com/Expensify/App/issues/99035
    const superWideRHPSidePanelOffset = Animated.multiply(
        expandedRHPProgress.interpolate({inputRange: [0, 1, 2], outputRange: [0, 0, 1], extrapolate: 'clamp'}),
        getSidePanelRHPShrink(sidePanelOffset.current, windowWidth),
    );

    const animatedWidth = Animated.subtract(
        expandedRHPProgress.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [defaultSingleRHPWidth, calculateWideRHPWidth(windowWidth), calculateSuperWideRHPWidth(windowWidth)],
        }),
        superWideRHPSidePanelOffset,
    );

    const overlayPositionLeft = -1 * calculateSuperWideRHPWidth(windowWidth);

    // The committed width, so the overlays beside a resized single card catch up with its edge once a drag ends.
    const {width: resizableSingleRHPWidth} = useSingleRHPWidth();

    // Width of the focused card. The super wide animated width already gives up the Side Panel offset.
    let focusedRHPWidth: OverlayPositionValue = resizableSingleRHPWidth;
    if (isSuperWideRHPFocused) {
        focusedRHPWidth = animatedWidth;
    } else if (isWideRHPFocused) {
        focusedRHPWidth = calculateWideRHPWidth(windowWidth);
    }

    // Where the focused card starts, measured from the right window edge and from the left.
    const tertiaryOverlayColumn = Animated.add(sidePanelOffset.current, Animated.add(focusedRHPWidth, RHP_FLOATING_CARD_INSET));
    const tertiaryOverlayCardBandLeft = Animated.subtract(windowWidth, tertiaryOverlayColumn);

    // With a report or expense stacked in the RHP every card draws its own modal, so the frame is invisible.
    const shouldUseCenteredFrame =
        !shouldUseNarrowLayout &&
        (superWideRHPRouteKeys.length > 0 || wideRHPRouteKeys.length > 0 || shouldRenderSecondaryOverlayForRHPOnWideRHP || shouldRenderSecondaryOverlayForRHPOnSuperWideRHP);

    const frameStyle = getRHPFrameStyle({styles, animatedWidth, singleRHPWidth: resizableSingleRHPWidth, shouldUseNarrowLayout, shouldUseCenteredFrame});
    const {isResizable: isResizableSingleRHP, isFloating: isResizableFloatingRHP} = useResizableSingleRHP();
    const [resizeHandleElement, setResizeHandleElement] = useState<HTMLDivElement | null>(null);
    // A single card stacked on a wide one sizes itself (see useModalStackScreenOptions), so only the lone floating card needs the fixed stack box.
    const stackContentStyle = styles.singleRHPStackBox(isResizableFloatingRHP);

    const screenListeners = {
        blur: () => {
            // The route name does not narrow the root params union, so read the params as unknown and check them.
            const rhpParams: unknown = navigation.getState().routes.find((innerRoute) => innerRoute.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR)?.params;
            const isTransactionDuplicateStillOpen = isRecord(rhpParams) && rhpParams.screen === SCREENS.RIGHT_MODAL.TRANSACTION_DUPLICATE;

            if (isTransactionDuplicateStillOpen || route.params?.screen !== SCREENS.RIGHT_MODAL.TRANSACTION_DUPLICATE) {
                return;
            }
            // Delay clearing review duplicate data till the RHP is completely closed
            // to avoid not found showing briefly in confirmation page when RHP is closing
            TransitionTracker.runAfterTransitions({callback: () => abandonReviewDuplicateTransactions()});
        },
    };

    const handleOverlayPress = () => {
        if (isExecutingRef.current) {
            return;
        }
        isExecutingRef.current = true;
        const currentState = navigationRef.getRootState();

        // There is a brief moment when the RHP is not in the state anymore but the overlay is still visible (closing RHP animation)
        // We need to block overlay press function in such case because it would go back from the currently active full screen.
        // Without this, the bug described in https://github.com/Expensify/App/issues/78440 would occur.
        if (currentState.routes.at(-1)?.name === NAVIGATORS.RIGHT_MODAL_NAVIGATOR) {
            const rhpScreenCountToClose = getRHPScreenCountToClose();
            if (rhpScreenCountToClose > 0) {
                Navigation.closeRHPFlow(rhpScreenCountToClose);
            } else {
                navigation.goBack();
            }
            setTimeout(() => {
                isExecutingRef.current = false;
            }, CONST.ANIMATED_TRANSITION);
        } else {
            isExecutingRef.current = false;
        }
    };

    // Wide RHP screens go back to the nearest narrow or wider screen, which dismissToPreviousRHP would skip when it is narrow.
    const dismissToScreenBelow = () => {
        const rhpScreenCountToClose = getRHPScreenCountToClose();
        if (rhpScreenCountToClose > 0) {
            Navigation.closeRHPFlow(rhpScreenCountToClose);
            return;
        }
        Navigation.dismissToPreviousRHP();
    };

    // Pressing the dimmed gap around the focused card goes back one level when a card is stacked below, and closes the RHP when it is not.
    const floatingCardGapProgress = shouldRenderTertiaryOverlay ? thirdOverlayProgress : undefined;
    const handleFloatingCardGapPress = shouldRenderTertiaryOverlay ? dismissToScreenBelow : handleOverlayPress;
    // The gap on the right stops before the Side Panel, which shares that edge.
    const floatingCardGapRightBandLeft = Animated.subtract(Animated.subtract(windowWidth, sidePanelOffset.current), variables.rhpFloatingCardMargin);

    return (
        <NarrowPaneContextProvider>
            {/* The handle is a sibling of the screens, so their focus traps would otherwise keep Tab from reaching it. */}
            <FocusTrapExtraContainersContext.Provider value={resizeHandleElement ? [resizeHandleElement] : []}>
                <NoDropZone>
                    {!shouldUseNarrowLayout && (
                        <RHPOverlay
                            positionLeftValue={overlayPositionLeft}
                            onPress={handleOverlayPress}
                        />
                    )}
                    {/* This one is to limit the outer Animated.View and allow the background to be pressable */}
                    {/* Without it, the transparent half of the narrow format RHP card would cover the pressable part of the overlay */}
                    <DialogLabelProvider
                        containerNode={containerNode}
                        hasDialogSemantics={!isSmallScreenWidth}
                    >
                        <RightModalDialogFrame
                            hasDialogSemantics={!isSmallScreenWidth}
                            onContainerRef={setContainerNodeFromRef}
                            style={frameStyle}
                            contentStyle={stackContentStyle}
                            resizeHandle={
                                isResizableSingleRHP
                                    ? {element: <RHPResizeHandle ref={setResizeHandleElement} />, dialogStyle: styles.rhpResizableDialog(resizableSingleRHPWidth)}
                                    : undefined
                            }
                        >
                            <Stack.Navigator
                                parentRoute={route}
                                screenOptions={screenOptions}
                                screenListeners={screenListeners}
                                id={NAVIGATORS.RIGHT_MODAL_NAVIGATOR}
                            >
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SETTINGS}
                                    component={ModalStackNavigators.SettingsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TWO_FACTOR_AUTH}
                                    component={ModalStackNavigators.TwoFactorAuthenticatorStackNavigator}
                                    listeners={{
                                        beforeRemove: () => {
                                            TransitionTracker.runAfterTransitions({callback: () => clearTwoFactorAuthData(is2FAEnabled, true), waitForUpcomingTransition: true});
                                        },
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.NEW_CHAT}
                                    component={ModalStackNavigators.NewChatModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.PROFILE}
                                    component={ModalStackNavigators.ProfileModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.DEBUG}
                                    component={ModalStackNavigators.DebugModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.AVATAR_CROP}
                                    component={ModalStackNavigators.AvatarCropModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.NEW_REPORT_WORKSPACE_SELECTION}
                                    component={ModalStackNavigators.NewReportWorkspaceSelectionModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_DETAILS}
                                    component={ModalStackNavigators.ReportDetailsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_CARD_ACTIVATE}
                                    component={ModalStackNavigators.ReportCardActivateStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_CHANGE_WORKSPACE}
                                    component={ModalStackNavigators.ReportChangeWorkspaceModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_CHANGE_APPROVER}
                                    component={ModalStackNavigators.ReportChangeApproverModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_SETTINGS}
                                    component={ModalStackNavigators.ReportSettingsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_DESCRIPTION}
                                    component={ModalStackNavigators.ReportDescriptionModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REPORT_HISTORY}
                                    component={ModalStackNavigators.ReportHistoryModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.CHRONOS_SCHEDULE_OOO}
                                    component={ModalStackNavigators.ChronosScheduleOOOModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SETTINGS_CATEGORIES}
                                    component={ModalStackNavigators.CategoriesModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SETTINGS_TAGS}
                                    component={ModalStackNavigators.TagsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.EXPENSIFY_CARD}
                                    component={ModalStackNavigators.ExpensifyCardModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.DOMAIN_CARD}
                                    component={ModalStackNavigators.DomainCardModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TRAVEL_CVV}
                                    component={ModalStackNavigators.TravelCVVModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.PARTICIPANTS}
                                    component={ModalStackNavigators.ReportParticipantsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.ROOM_MEMBERS}
                                    component={ModalStackNavigators.RoomMembersModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.MONEY_REQUEST}
                                    component={ModalStackNavigators.MoneyRequestModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.WORKSPACE_CONFIRMATION}
                                    component={ModalStackNavigators.WorkspaceConfirmationModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.WORKSPACE_DUPLICATE}
                                    component={ModalStackNavigators.WorkspaceDuplicateModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.POLICY_COPY_SETTINGS}
                                    component={ModalStackNavigators.PolicyCopySettingsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.NEW_TASK}
                                    component={ModalStackNavigators.NewTaskModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TEACHERS_UNITE}
                                    component={ModalStackNavigators.NewTeachersUniteNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TASK_DETAILS}
                                    component={ModalStackNavigators.TaskModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.ENABLE_PAYMENTS}
                                    component={ModalStackNavigators.EnablePaymentsStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SPLIT_DETAILS}
                                    component={ModalStackNavigators.SplitDetailsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.ADD_PERSONAL_BANK_ACCOUNT}
                                    component={ModalStackNavigators.AddPersonalBankAccountModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.WALLET_STATEMENT}
                                    component={ModalStackNavigators.WalletStatementStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.FLAG_COMMENT}
                                    component={ModalStackNavigators.FlagCommentStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.EDIT_REQUEST}
                                    component={ModalStackNavigators.EditRequestStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SIGN_IN}
                                    component={ModalStackNavigators.SignInModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.REFERRAL}
                                    component={ModalStackNavigators.ReferralModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.PRIVATE_NOTES}
                                    component={ModalStackNavigators.PrivateNotesModalStackNavigator}
                                    options={hideKeyboardOnSwipe}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TRANSACTION_DUPLICATE}
                                    component={ModalStackNavigators.TransactionDuplicateStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.MERGE_TRANSACTION}
                                    component={ModalStackNavigators.MergeTransactionStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.TRAVEL}
                                    component={ModalStackNavigators.TravelModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_REPORT_ACTIONS}
                                    component={ModalStackNavigators.SearchReportActionsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.RESTRICTED_ACTION}
                                    component={ModalStackNavigators.RestrictedActionModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_SAVE}
                                    getComponent={loadSearchSavePage}
                                    options={modalStackScreenOptions}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.RECRUITING_MERGE_IMPORT_SETTINGS}
                                    component={MergeATSFiltersWithDraftContext}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.RECRUITING_MERGE_APPROVAL}
                                    component={MergeATSApprovalWithDraftContext}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_ADVANCED_FILTERS}
                                    component={SearchAdvancedFiltersWithContext}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_SAVED_SEARCH}
                                    component={ModalStackNavigators.SearchSavedSearchModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.MISSING_PERSONAL_DETAILS}
                                    component={MissingPersonalDetailsWithPINContext}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.ADD_EXISTING_EXPENSE}
                                    component={ModalStackNavigators.AddExistingExpenseModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SCHEDULE_CALL}
                                    component={ModalStackNavigators.ScheduleCallModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_REPORT}
                                    getComponent={loadRHPReportScreen}
                                    options={(props) => {
                                        const options = modalStackScreenOptions(props);
                                        return {...options, animation: animationEnabledOnSearchReport ? Animations.SLIDE_FROM_RIGHT : Animations.NONE};
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.EXPENSE_REPORT}
                                    getComponent={loadSearchMoneyRequestReportPage}
                                    options={(props) => {
                                        const options = modalStackScreenOptions(props);
                                        return {...options, animation: isSmallScreenWidth ? Animations.SLIDE_FROM_RIGHT : Animations.NONE};
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.AGENT_REPORT}
                                    getComponent={loadRHPReportScreen}
                                    options={(props) => {
                                        const options = modalStackScreenOptions(props);
                                        return {...options, animation: isSmallScreenWidth ? Animations.SLIDE_FROM_RIGHT : Animations.NONE};
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.VIOLATION_FIXER}
                                    getComponent={loadViolationFixerPage}
                                    options={(props) => {
                                        const options = modalStackScreenOptions(props);
                                        return {...options, animation: isSmallScreenWidth ? Animations.SLIDE_FROM_RIGHT : Animations.NONE};
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_MONEY_REQUEST_REPORT}
                                    getComponent={loadSearchMoneyRequestReportPage}
                                    options={(props) => {
                                        const options = modalStackScreenOptions(props);
                                        return {...options, animation: isSmallScreenWidth ? Animations.SLIDE_FROM_RIGHT : Animations.NONE};
                                    }}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.DOMAIN}
                                    component={ModalStackNavigators.WorkspacesDomainModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.SEARCH_COLUMNS}
                                    component={ModalStackNavigators.SearchColumnsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.INSIGHTS_DETAILS}
                                    component={ModalStackNavigators.InsightsDetailsModalStackNavigator}
                                />
                                <Stack.Screen
                                    name={SCREENS.RIGHT_MODAL.MULTIFACTOR_AUTHENTICATION}
                                    component={ModalStackNavigators.MultifactorAuthenticationStackNavigator}
                                />
                            </Stack.Navigator>
                        </RightModalDialogFrame>
                    </DialogLabelProvider>
                    {/* The tertiary overlay covers RHP screens wider than the focused one and dismisses to the screen below. */}
                    {/* It paints nothing: the dim behind a stacked card is drawn by WideRHPOverlayWrapper from inside the */}
                    {/* screen below, so it follows that card's rounded corners instead of being a rectangle over the top. */}
                    {/* This one only exists because react-navigation's card wrapper swallows clicks on the dimmed area. */}
                    {!shouldUseNarrowLayout && shouldRenderTertiaryOverlay && (
                        <RHPOverlay
                            progress={thirdOverlayProgress}
                            positionRightValue={tertiaryOverlayColumn}
                            onPress={dismissToScreenBelow}
                            transparent
                        />
                    )}
                    {/* Keeps the dimmed margin above, below and to the right of the focused card pressable. */}
                    {!shouldUseNarrowLayout && shouldUseCenteredFrame && (
                        <>
                            <RHPOverlay
                                progress={floatingCardGapProgress}
                                positionLeftValue={tertiaryOverlayCardBandLeft}
                                edgeBand={FLOATING_CARD_TOP_GAP_BAND}
                                onPress={handleFloatingCardGapPress}
                                transparent
                            />
                            <RHPOverlay
                                progress={floatingCardGapProgress}
                                positionLeftValue={tertiaryOverlayCardBandLeft}
                                edgeBand={FLOATING_CARD_BOTTOM_GAP_BAND}
                                onPress={handleFloatingCardGapPress}
                                transparent
                            />
                            <RHPOverlay
                                progress={floatingCardGapProgress}
                                positionLeftValue={floatingCardGapRightBandLeft}
                                positionRightValue={sidePanelOffset.current}
                                onPress={handleFloatingCardGapPress}
                                transparent
                            />
                        </>
                    )}
                </NoDropZone>
            </FocusTrapExtraContainersContext.Provider>
        </NarrowPaneContextProvider>
    );
}

export default RightModalNavigator;
