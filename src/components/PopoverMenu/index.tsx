import CompactMenuContext from '@components/CompactMenuContext';
import FocusableMenuItem from '@components/FocusableMenuItem';
import FocusTrapForModal from '@components/FocusTrap/FocusTrapForModal';
import MenuItem from '@components/MenuItem';
import type {MenuItemProps} from '@components/MenuItem';
import type ReanimatedModalProps from '@components/Modal/ReanimatedModal/types';
import type BaseModalProps from '@components/Modal/types';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PopoverWithMeasuredContent from '@components/PopoverWithMeasuredContent';
import ScrollView from '@components/ScrollView';
import SearchBar from '@components/SearchBar';
import isRoleHandlingOwnEnter from '@components/SelectionList/utils/isRoleHandlingOwnEnter';
import Text from '@components/Text';

import useAccessibilityAnnouncement from '@hooks/useAccessibilityAnnouncement';
import useActiveElementRole from '@hooks/useActiveElementRole';
import useArrowKeyFocusManager from '@hooks/useArrowKeyFocusManager';
import useBottomSafeSafeAreaPaddingStyle from '@hooks/useBottomSafeSafeAreaPaddingStyle';
import useKeyboardShortcut from '@hooks/useKeyboardShortcut';
import useKeyboardState from '@hooks/useKeyboardState';
import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePrevious from '@hooks/usePrevious';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import {isSafari} from '@libs/Browser';
import type {ForwardedFSClassProps} from '@libs/Fullstory/types';
import getPlatform from '@libs/getPlatform';
import {addKeyDownPressListener, removeKeyDownPressListener} from '@libs/KeyboardShortcut/KeyDownPressListener';
import {hasOwnKey} from '@libs/ObjectUtils';

import variables from '@styles/variables';

import {close} from '@userActions/Modal';

import CONST from '@src/CONST';
import type {AnchorPosition} from '@src/styles';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent, WebElement} from '@src/types/utils/PlatformTypes';
import type WithSentryLabel from '@src/types/utils/SentryLabel';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ReactNode, RefObject} from 'react';
import type {LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, StyleProp, TextStyle, ViewStyle} from 'react-native';

import {deepEqual} from 'fast-equals';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {StyleSheet, View} from 'react-native';

import usePopoverMenuFocusManagement from './usePopoverMenuFocusManagement';

/** A row that can't be pressed (`interactive: false`), such as a header, needs no label. */
type PopoverMenuItemSentryLabel = WithRequiredSentryLabel | ({interactive: false} & WithSentryLabel);

type PopoverMenuItem = MenuItemProps &
    PopoverMenuItemSentryLabel & {
        /** Text label */
        text: string;

        /** Badge text to be shown near the right end. */
        badgeText?: string;

        /** Gets menuHidden when shouldPassMenuHidden is set */
        onSelected?: (menuHidden?: Promise<void>) => void | Promise<void>;
        subMenuItems?: PopoverMenuItem[];

        /** Header text to be displayed when this item's sub menu is opened */
        subMenuHeaderText?: string;

        /** Back button text to be shown if sub menu items are opened */
        backButtonText?: string;

        /** Determines whether the menu item is disabled or not */
        disabled?: boolean;

        /** Determines whether the menu item's onSelected() function is called after the modal is hidden
         *  It is meant to be used in situations where, after clicking on the modal, another one is opened.
         */
        shouldCallAfterModalHide?: boolean;

        /** Whether onSelected runs at the press and gets menuHidden, which resolves once the menu has closed */
        shouldPassMenuHidden?: boolean;

        shouldCloseAllModals?: boolean;
        pendingAction?: PendingAction;

        /** Errors to display under the menu item (e.g. when an inline toggle's save fails) */
        errors?: Errors | null;

        /** Callback to dismiss the item's errors */
        onCloseError?: () => void;

        rightIcon?: IconAsset;

        key?: string;

        /** Whether to ignore key and use a fallback key for React rendering instead. */
        shouldIgnoreKeyForRendering?: boolean;

        /** Whether to keep the modal open after clicking on the menu item */
        shouldKeepModalOpen?: boolean;

        testID?: string;

        /** Whether to show a loading spinner icon for the menu item */
        shouldShowLoadingSpinnerIcon?: boolean;

        shouldCloseModalOnSelect?: boolean;

        /** Whether selecting this item should avoid restoring focus to the popover before a follow-up modal opens on iOS */
        shouldSkipFocusRestore?: boolean;

        /** Whether to render a divider before this menu item */
        addSeparatorBefore?: boolean;

        /** Additional data for the menu item */
        additionalData?: Record<string, unknown>;
    };

type ModalAnimationProps = Pick<ReanimatedModalProps, 'animationInDelay' | 'animationIn' | 'animationInTiming' | 'animationOut' | 'animationOutTiming'>;

type PopoverMenuSearchInputOptions = {
    /** Accessible label for the controlled search input */
    label: string;

    /** Current value of the controlled search input */
    value: string;

    /** Callback fired when the controlled search input changes */
    onChangeText: (value: string) => void;

    /** Whether to display the standard empty state below the search input */
    shouldShowEmptyState?: boolean;

    /** Styles applied to the search input container */
    style?: StyleProp<ViewStyle>;
};

type PopoverMenuProps = Partial<ModalAnimationProps> & {
    forwardedFSClass?: ForwardedFSClassProps['forwardedFSClass'];
    /** Callback method fired when the user requests to close the modal */
    onClose: () => void;

    /** Optional callback passed to popover's children container */
    onLayout?: (e: LayoutChangeEvent) => void;

    /** Callback method fired when the modal is shown */
    onModalShow?: () => void;

    /** Callback method fired when the modal is hidden */
    onModalHide?: () => void;

    /** State that determines whether to display the modal or not */
    isVisible: boolean;

    /** Callback to fire when a CreateMenu item is selected */
    onItemSelected?: (selectedItem: PopoverMenuItem, index: number, event?: PressEvent) => void;

    menuItems: PopoverMenuItem[];

    /** Optional non-interactive text to display as a header for any create menu */
    headerText?: string;

    /** Optional controlled search configuration. Search is disabled when omitted. */
    searchInputOptions?: PopoverMenuSearchInputOptions;

    disableAnimation?: boolean;

    /** The horizontal and vertical anchors points for the popover */
    anchorPosition: AnchorPosition;

    anchorRef: RefObject<ComponentRef<typeof View> | WebElement<HTMLDivElement> | null>;

    /** Where the popover should be positioned relative to the anchor points. */
    anchorAlignment?: AnchorAlignment;

    /** Whether the popover should flip to the opposite side of the anchor when it doesn't fit, instead of being clamped to the window edge */
    shouldSwitchPositionIfOverflow?: boolean;

    /** Whether we don't want to show overlay */
    withoutOverlay?: boolean;

    /** Should we announce the Modal visibility changes? */
    shouldSetModalVisibility?: boolean;

    /** Whether we want to show the popover on the right side of the screen */
    fromSidebarMediumScreen?: boolean;

    shouldHandleNavigationBack?: boolean;

    /**
     * Whether the modal should enable the new focus manager.
     * We are attempting to migrate to a new refocus manager, adding this property for gradual migration.
     * */
    shouldEnableNewFocusManagement?: boolean;

    /**
     * Whether to return focus to the trigger when the menu is dismissed without navigating.
     * Defaults to the inverse of `shouldEnableNewFocusManagement`, because that manager owns the restore when it is on.
     * Set it explicitly for a trigger the manager cannot restore — it only tracks text inputs, so a button is left with nothing to return to.
     */
    shouldReturnFocus?: boolean;

    /** How to re-focus after the modal is dismissed */
    restoreFocusType?: BaseModalProps['restoreFocusType'];

    shouldShowRadioButton?: boolean;

    /** The style of content container which wraps all child views */
    containerStyles?: StyleProp<ViewStyle>;

    /** Used to apply styles specifically to the header text */
    headerStyles?: StyleProp<TextStyle>;

    /** Modal container styles  */
    innerContainerStyle?: ViewStyle;

    /** These styles will be applied to the scroll view content container which wraps all of the child views */
    scrollContainerStyle?: StyleProp<ViewStyle>;

    shouldUseScrollView?: boolean;

    /**
     * Whether we should set a max height to the popover content.
     * Ignored in landscape mode to prevent content from being unreachable.
     * */
    shouldEnableMaxHeight?: boolean;

    /** Whether to update the focused index on a row select */
    shouldUpdateFocusedIndex?: boolean;

    /** Should we apply padding style in modal itself. If this value is false, we will handle it in ScreenWrapper */
    shouldUseModalPaddingStyle?: boolean;

    /** Whether we want to avoid the safari exception of ignoring shouldCallAfterModalHide  */
    shouldAvoidSafariException?: boolean;

    /** Whether to preserve focus on sub items after selection */
    shouldMaintainFocusAfterSubItemSelect?: boolean;

    /** Used to locate the component in the tests */
    testID?: string;

    /** Whether to put the header text after the back button */
    shouldPutHeaderTextAfterBackButton?: boolean;

    /** Badge style to be shown near the right end. */
    badgeStyle?: StyleProp<ViewStyle>;

    /**
     * Temporary flag to disable safe area bottom spacing in modals and to allow edge-to-edge content.
     * Modals should not always apply bottom safe area padding, instead it should be applied to the scrollable/bottom-docked content directly.
     * This flag can be removed, once all components/screens have switched to edge-to-edge safe area handling.
     */
    enableEdgeToEdgeBottomSafeAreaPadding?: boolean;
};

type PopoverMenuContentProps = {
    shouldUseScrollView: boolean;
    contentContainerStyle: StyleProp<ViewStyle>;
    children: ReactNode;
    addBottomSafeAreaPadding?: boolean;
    scrollViewRef?: RefObject<ComponentRef<typeof ScrollView> | null>;
    keyboardShouldPersistTaps?: 'always';
    onLayout?: (event: LayoutChangeEvent) => void;
    onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
};

function PopoverMenuContent({
    shouldUseScrollView,
    contentContainerStyle,
    children,
    addBottomSafeAreaPadding,
    scrollViewRef,
    keyboardShouldPersistTaps,
    onLayout,
    onScroll,
}: PopoverMenuContentProps): React.JSX.Element {
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth -- must match Popover's own dock decision (bottom-docked only when isSmallScreenWidth)
    const {isSmallScreenWidth} = useResponsiveLayout();
    const {isKeyboardActive} = useKeyboardState();
    const shouldAddBottomSafeAreaPadding = addBottomSafeAreaPadding && isSmallScreenWidth && !isKeyboardActive;
    const bottomSafeAreaPaddingStyle = useBottomSafeSafeAreaPaddingStyle({
        addBottomSafeAreaPadding: shouldAddBottomSafeAreaPadding,
        style: contentContainerStyle,
    });

    if (shouldUseScrollView) {
        return (
            <ScrollView
                ref={scrollViewRef}
                contentContainerStyle={contentContainerStyle}
                addBottomSafeAreaPadding={shouldAddBottomSafeAreaPadding}
                keyboardShouldPersistTaps={keyboardShouldPersistTaps}
                onLayout={onLayout}
                onScroll={onScroll}
                scrollEventThrottle={onScroll ? 16 : undefined}
            >
                {children}
            </ScrollView>
        );
    }

    return <View style={bottomSafeAreaPaddingStyle}>{children}</View>;
}

function getSelectedItemIndex(menuItems: PopoverMenuItem[]) {
    return menuItems.findIndex((option) => option.isSelected);
}

/**
 * Return a stable string key for a menu item.
 * Prefers explicit `key` property on the item. If missing, falls back to `text`.
 *
 * IMPORTANT: the key must be stable and unique across the whole menu tree for the
 * path-resolution algorithm to work reliably when menu arrays change.
 */
const getItemKey = (item: PopoverMenuItem) => item.key ?? item.text;

/**
 * Build a key-path (array of keys) by walking the `root` using `indexPath`.
 *
 * The `indexPath` is an array of indexes which represent the path previously
 * selected by the user (e.g. [1, 2] means: at root index 1, then its subMenuItems index 2).
 *
 * We iterate down the `root` following `indexPath` and collect getItemKey(node)
 * for each visited node. If any index is out-of-bounds for a level, we stop
 * and return the keys collected so far (could be empty).
 */
function buildKeyPathFromIndexPath(root: PopoverMenuItem[], indexPath: readonly number[]): string[] {
    const keys: string[] = [];
    let level: PopoverMenuItem[] | undefined = root;

    for (const idx of indexPath) {
        const node: PopoverMenuItem | undefined = level?.[idx];
        if (!node) {
            break;
        }
        keys.push(getItemKey(node));
        level = node.subMenuItems;
    }
    return keys;
}

/**
 * Try to resolve a key-path against the current `root` and return the corresponding index-path
 * and the `itemsAtLeaf` (the subMenuItems array of the final matched node, or an empty array).
 *
 * Returns `{found: false}` if any key in keyPath cannot be found at the expected level.
 */
function resolveIndexPathByKeyPath(root: PopoverMenuItem[], keyPath: string[]) {
    let level: PopoverMenuItem[] = root;
    const indexes: number[] = [];

    for (const key of keyPath) {
        const i = level.findIndex((n) => getItemKey(n) === key);
        if (i === -1) {
            return {found: false as const};
        }
        indexes.push(i);
        const next = level.at(i)?.subMenuItems;
        level = next ?? [];
    }
    return {found: true as const, indexes, itemsAtLeaf: level};
}

function PopoverMenu(props: PopoverMenuProps) {
    const wasVisible = usePrevious(props.isVisible);
    // Do not render the PopoverMenu before it gets opened. Until then both values are false
    if (!wasVisible && !props.isVisible) {
        return null;
    }
    return <BasePopoverMenu {...props} />;
}

function BasePopoverMenu({
    menuItems,
    onItemSelected,
    isVisible,
    anchorPosition,
    anchorRef,
    onClose,
    onLayout,
    onModalShow,
    onModalHide,
    headerText,
    forwardedFSClass,
    searchInputOptions,
    fromSidebarMediumScreen,
    shouldHandleNavigationBack,
    anchorAlignment = {
        horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
        vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.BOTTOM,
    },
    shouldSwitchPositionIfOverflow = false,
    animationIn = 'fadeIn',
    animationInDelay,
    animationOut = 'fadeOut',
    animationInTiming = CONST.MENU_ANIMATION_DURATION,
    animationOutTiming,
    disableAnimation = true,
    withoutOverlay = false,
    shouldSetModalVisibility = true,
    shouldEnableNewFocusManagement,
    shouldReturnFocus,
    restoreFocusType,
    shouldShowRadioButton = false,
    containerStyles,
    badgeStyle,
    headerStyles,
    innerContainerStyle,
    scrollContainerStyle,
    shouldUseScrollView = false,
    shouldEnableMaxHeight = true,
    shouldUpdateFocusedIndex = true,
    shouldUseModalPaddingStyle,
    shouldAvoidSafariException = false,
    shouldMaintainFocusAfterSubItemSelect: shouldPreserveFocusOnSubItems = true,
    enableEdgeToEdgeBottomSafeAreaPadding,
    testID,
    shouldPutHeaderTextAfterBackButton = false,
}: PopoverMenuProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    // We need to use isSmallScreenWidth instead of shouldUseNarrowLayout to apply correct popover styles
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const {windowHeight} = useWindowDimensions();
    const [currentMenuItems, setCurrentMenuItems] = useState(menuItems);
    const currentMenuItemsFocusedIndex = getSelectedItemIndex(currentMenuItems);
    const [enteredSubMenuIndexes, setEnteredSubMenuIndexes] = useState<readonly number[]>(CONST.EMPTY_ARRAY);
    const isWeb = getPlatform() === CONST.PLATFORM.WEB;
    const isSearchEnabled = !!searchInputOptions;
    const activeElementRole = useActiveElementRole();
    // Menus that do not synchronize focusedIndex can otherwise select a stale item when a different row has actual focus.
    const shouldFocusedControlHandleEnter = isSearchEnabled || !shouldUpdateFocusedIndex;
    const isInteractiveElementFocused = shouldFocusedControlHandleEnter && isRoleHandlingOwnEnter(activeElementRole);
    const [isSearchInputFocused, setIsSearchInputFocused] = useState(false);
    const [arrowFocusedItemAnnouncement, setArrowFocusedItemAnnouncement] = useState({message: '', key: 0});
    const scrollViewRef = useRef<ComponentRef<typeof ScrollView>>(null);
    const rowLayoutsRef = useRef(new Map<number, {height: number; y: number}>());
    const scrollOffsetRef = useRef(0);
    const scrollViewHeightRef = useRef(0);
    const handleFocusedIndexChange = (index: number, shouldScroll: boolean) => {
        if (!isSearchEnabled || !shouldScroll) {
            return;
        }
        if (isWeb && isSearchInputFocused) {
            const focusedItem = currentMenuItems.at(index);
            if (focusedItem) {
                const message = [focusedItem.text, focusedItem.description, focusedItem.badgeText]
                    .filter((value): value is string => typeof value === 'string' && value.length > 0)
                    .join(', ');
                setArrowFocusedItemAnnouncement((previousAnnouncement) => ({message, key: previousAnnouncement.key + 1}));
            }
        }
        const rowLayout = rowLayoutsRef.current.get(index);
        if (!rowLayout || scrollViewHeightRef.current === 0) {
            return;
        }
        const rowBottom = rowLayout.y + rowLayout.height;
        const viewportBottom = scrollOffsetRef.current + scrollViewHeightRef.current;
        if (rowLayout.y < scrollOffsetRef.current) {
            scrollViewRef.current?.scrollTo({y: rowLayout.y, animated: false});
        } else if (rowBottom > viewportBottom) {
            scrollViewRef.current?.scrollTo({
                y: Math.max(0, rowBottom - scrollViewHeightRef.current),
                animated: false,
            });
        }
    };
    const [hasKeyBeenPressed, setHasKeyBeenPressed] = useState(false);
    const [focusedIndex, setFocusedIndex] = useArrowKeyFocusManager({
        initialFocusedIndex: currentMenuItemsFocusedIndex,
        maxIndex: currentMenuItems.length - 1,
        isActive: isVisible,
        onFocusedIndexChange: handleFocusedIndexChange,
        setHasKeyBeenPressed: isSearchEnabled ? () => setHasKeyBeenPressed(true) : undefined,
    });
    useAccessibilityAnnouncement(arrowFocusedItemAnnouncement.message, isWeb && isVisible && isSearchInputFocused && !!arrowFocusedItemAnnouncement.message, {
        shouldAnnounceOnNative: false,
        shouldAnnounceOnWeb: true,
        announcementKey: arrowFocusedItemAnnouncement.key,
        politeness: 'polite',
    });
    const expensifyIcons = useMemoizedLazyExpensifyIcons(['BackArrow', 'ReceiptScan', 'MoneyCircle']);
    const prevMenuItems = usePrevious(menuItems);
    let headerMenuItems = menuItems;
    let currentHeaderText = headerText ?? '';
    let shouldAlwaysShowHeaderText = true;
    if (enteredSubMenuIndexes.length > 0) {
        for (const index of enteredSubMenuIndexes) {
            const item = headerMenuItems.at(index);
            if (!item?.subMenuItems) {
                break;
            }
            currentHeaderText = item.subMenuHeaderText ?? '';
            shouldAlwaysShowHeaderText = !!item.subMenuHeaderText;
            headerMenuItems = item.subMenuItems;
        }
    }

    const {
        effectiveRestoreFocusType,
        handleModalHide: handleFocusManagementModalHide,
        prepareForSelection,
        requestCloseAfterFocusPolicyCommit,
        shouldUseNewFocusManagement,
    } = usePopoverMenuFocusManagement({isVisible, menuItems, restoreFocusType, shouldEnableNewFocusManagement});

    const getPreviousSubMenu = () => {
        let currentItems = menuItems;
        for (let i = 0; i < enteredSubMenuIndexes.length - 1; i++) {
            const nextItems = currentItems[enteredSubMenuIndexes[i]].subMenuItems;
            if (!nextItems) {
                return currentItems;
            }
            currentItems = nextItems;
        }
        return currentItems;
    };

    const isRadioButtonMode = enteredSubMenuIndexes.length === 0 ? shouldShowRadioButton : !!getPreviousSubMenu().at(enteredSubMenuIndexes.at(-1) ?? -1)?.shouldShowRadioButton;
    // Browser row focus must follow Tab navigation, while native menus keep the caller's touch-focus safeguard.
    const shouldUpdateFocusedIndexOnRowFocus = shouldUpdateFocusedIndex || (isWeb && (isSearchEnabled || (isRadioButtonMode && hasKeyBeenPressed)));
    // In radio-button mode, suppress the visual highlight until the user starts navigating,
    // even though the selected item is already focused (for immediate Enter/arrow support).
    useEffect(() => {
        if (!isVisible || !isRadioButtonMode) {
            return;
        }
        const handleKeyDown = (e: KeyboardEvent) => {
            // Native Tab focus must finish before a searchable menu updates its logical focus.
            // Otherwise, focus synchronization moves to the selected row first and the browser advances past it.
            if (isSearchEnabled && e.key === CONST.KEYBOARD_SHORTCUTS.TAB.shortcutKey) {
                return;
            }
            const isNavigationKey = [
                CONST.KEYBOARD_SHORTCUTS.ARROW_UP,
                CONST.KEYBOARD_SHORTCUTS.ARROW_DOWN,
                CONST.KEYBOARD_SHORTCUTS.ARROW_LEFT,
                CONST.KEYBOARD_SHORTCUTS.ARROW_RIGHT,
                CONST.KEYBOARD_SHORTCUTS.TAB,
            ].some(({shortcutKey}) => shortcutKey === e.key);
            if (!isNavigationKey) {
                return;
            }
            setHasKeyBeenPressed(true);
        };
        addKeyDownPressListener(handleKeyDown);
        return () => removeKeyDownPressListener(handleKeyDown);
    }, [isVisible, isRadioButtonMode, isSearchEnabled]);

    const selectItem = (index: number, event?: PressEvent) => {
        const selectedItem = currentMenuItems.at(index);
        if (!selectedItem) {
            return;
        }
        if (selectedItem?.subMenuItems) {
            setCurrentMenuItems([...selectedItem.subMenuItems]);
            setEnteredSubMenuIndexes([...enteredSubMenuIndexes, index]);
            const selectedSubMenuItemIndex = selectedItem?.subMenuItems.findIndex((option) => option.isSelected);
            setFocusedIndex(selectedSubMenuItemIndex);
            if (selectedItem.shouldShowRadioButton) {
                setHasKeyBeenPressed(false);
            }
        } else if (selectedItem.shouldCloseModalOnSelect === false) {
            onItemSelected?.(selectedItem, index, event);
            selectedItem.onSelected?.();
            setFocusedIndex(-1);
        } else {
            const shouldSuppressFocusRestore = prepareForSelection(selectedItem);
            onItemSelected?.(selectedItem, index, event);
            const closeAfterSelection = (onModalClose: () => void | Promise<void>) => {
                if (shouldSuppressFocusRestore) {
                    requestCloseAfterFocusPolicyCommit(onModalClose, selectedItem.shouldCloseAllModals);
                } else {
                    close(onModalClose, undefined, selectedItem.shouldCloseAllModals);
                }
            };
            if (selectedItem.shouldPassMenuHidden) {
                const {promise: menuHidden, resolve} = Promise.withResolvers<void>();
                closeAfterSelection(resolve);
                selectedItem.onSelected?.(menuHidden);
            } else if (selectedItem.shouldCallAfterModalHide && (!isSafari() || shouldAvoidSafariException)) {
                closeAfterSelection(() => selectedItem.onSelected?.());
            } else {
                selectedItem.onSelected?.();
            }
        }
    };

    const renderBackButtonItem = () => {
        const previousMenuItems = getPreviousSubMenu();
        const previouslySelectedItem = previousMenuItems[enteredSubMenuIndexes[enteredSubMenuIndexes.length - 1]];
        const hasBackButtonText = !!previouslySelectedItem?.backButtonText;
        const backButtonTitle = hasBackButtonText ? previouslySelectedItem?.backButtonText : previouslySelectedItem?.text;

        return (
            <MenuItem
                sentryLabel={CONST.SENTRY_LABEL.POPOVER_MENU.BACK_BUTTON}
                key={previouslySelectedItem?.text}
                icon={expensifyIcons.BackArrow}
                iconFill={(isHovered) => (isHovered ? theme.iconHovered : theme.icon)}
                style={hasBackButtonText ? styles.pv0 : undefined}
                additionalIconStyles={[{width: variables.iconSizeNormal, height: variables.iconSizeNormal}, styles.opacitySemiTransparent, styles.mr1]}
                iconStyles={[{width: variables.iconSizeNormal, height: variables.iconSizeNormal}]}
                wrapperStyle={styles.pv3}
                innerContainerStyle={styles.alignItemsCenter}
                title={backButtonTitle}
                accessibilityLabel={`${translate('common.goBack')}, ${backButtonTitle}`}
                titleStyle={hasBackButtonText ? styles.createMenuHeaderText : undefined}
                shouldShowBasicTitle={hasBackButtonText}
                shouldCheckActionAllowedOnPress={false}
                description={previouslySelectedItem?.description}
                onPress={() => {
                    setCurrentMenuItems(previousMenuItems);
                    setFocusedIndex(-1);
                    setEnteredSubMenuIndexes((prevState) => prevState.slice(0, -1));
                }}
            />
        );
    };

    const renderedMenuItems = currentMenuItems.map((item, menuIndex) => {
        const {
            text,
            onSelected,
            subMenuItems,
            shouldCallAfterModalHide,
            shouldPassMenuHidden,
            shouldSkipFocusRestore,
            key,
            shouldIgnoreKeyForRendering,
            testID: menuItemTestID,
            shouldShowLoadingSpinnerIcon,
            badgeText,
            addSeparatorBefore,
            sentryLabel,
            onPress,
            onSecondaryInteraction,
            interactive,
            ...menuItemProps
        } = item;
        // Only an interactive item handles presses, and its type requires a label. Its own onPress wins over selecting it.
        const pressProps = interactive === false ? {} : {sentryLabel, onPress: onPress ?? ((event: PressEvent) => selectItem(menuIndex, event)), onSecondaryInteraction};
        let icon: Exclude<PopoverMenuItem['icon'], string>;
        if (typeof item.icon !== 'string') {
            icon = item.icon;
        } else if (hasOwnKey(expensifyIcons, item.icon)) {
            icon = expensifyIcons[item.icon];
        } else {
            icon = undefined;
        }

        const reactKey = shouldIgnoreKeyForRendering ? `${item.text}_${menuIndex}` : (key ?? `${item.text}_${menuIndex}`);
        // In radio-button mode, suppress visual focus highlight until the user starts keyboard navigation.
        const isVisuallyFocused = focusedIndex === menuIndex && (!isRadioButtonMode || hasKeyBeenPressed);
        const renderedMenuItem = (
            <>
                {/* Compact popovers need tighter divider spacing than full-page sections. */}
                {addSeparatorBefore === true && menuIndex > 0 && <View style={[styles.sectionDividerLine, styles.mh4, styles.mv2]} />}
                <OfflineWithFeedback
                    pendingAction={item.pendingAction}
                    errors={item.errors}
                    onClose={item.onCloseError}
                    errorRowStyles={styles.ph5}
                >
                    <FocusableMenuItem
                        key={reactKey}
                        pressableTestID={menuItemTestID ?? `PopoverMenuItem-${item.text}`}
                        title={text}
                        focused={isVisuallyFocused}
                        shouldSyncFocus={!isSearchInputFocused}
                        shouldCheckActionAllowedOnPress={false}
                        iconRight={item.rightIcon}
                        shouldShowRightIcon={!!item.rightIcon}
                        brickRoadIndicator={item.brickRoadIndicator}
                        onFocus={() => {
                            if (!shouldUpdateFocusedIndexOnRowFocus) {
                                return;
                            }
                            setFocusedIndex(menuIndex);
                        }}
                        badgeText={badgeText}
                        badgeStyle={StyleSheet.flatten(badgeStyle)}
                        wrapperStyle={[
                            StyleUtils.getItemBackgroundColorStyle(
                                !isRadioButtonMode && !!item.isSelected,
                                isVisuallyFocused,
                                item.disabled ?? false,
                                theme.activeComponentBG,
                                theme.hoverComponentBG,
                            ),
                            shouldUseScrollView && (!isSearchEnabled || menuIndex !== 0) && !shouldUseModalPaddingStyle && StyleUtils.getOptionMargin(menuIndex, currentMenuItems.length - 1),
                        ]}
                        shouldRemoveHoverBackground={item.isSelected}
                        titleStyle={StyleSheet.flatten([styles.flex1, item.titleStyle])}
                        icon={icon}
                        role={CONST.ROLE.BUTTON}
                        // Spread other props dynamically
                        {...menuItemProps}
                        interactive={interactive}
                        {...pressProps}
                        shouldShowRadioButton={isRadioButtonMode}
                        hasSubMenuItems={!!subMenuItems?.length}
                        shouldShowLoadingSpinnerIcon={shouldShowLoadingSpinnerIcon}
                    />
                </OfflineWithFeedback>
            </>
        );
        if (!isSearchEnabled) {
            return <React.Fragment key={reactKey}>{renderedMenuItem}</React.Fragment>;
        }
        return (
            <View
                key={reactKey}
                onLayout={(event) => rowLayoutsRef.current.set(menuIndex, event.nativeEvent.layout)}
            >
                {renderedMenuItem}
            </View>
        );
    });

    const renderHeaderText = () => {
        if (!currentHeaderText || (enteredSubMenuIndexes.length !== 0 && !shouldAlwaysShowHeaderText)) {
            return;
        }
        // Measurement renders this text before the masked popover wrapper mounts.
        return (
            <Text
                key={`${currentHeaderText}_${shouldPutHeaderTextAfterBackButton}`}
                fsClass={forwardedFSClass}
                style={[styles.createMenuHeaderText, styles.ph5, styles.pv3, headerStyles]}
            >
                {currentHeaderText}
            </Text>
        );
    };

    useKeyboardShortcut(
        CONST.KEYBOARD_SHORTCUTS.ENTER,
        () => {
            if (focusedIndex === -1) {
                return;
            }
            const staysOpenOnSelect = currentMenuItems.at(focusedIndex)?.shouldCloseModalOnSelect === false;

            selectItem(focusedIndex);
            // Keep focus on a stay-open item (e.g. an inline toggle) so the next arrow key continues from it; otherwise reset.
            setFocusedIndex(staysOpenOnSelect ? focusedIndex : -1);
        },
        {isActive: isVisible && !isInteractiveElementFocused},
    );

    const keyboardShortcutSpaceCallback = (e?: PressEvent) => {
        if (!shouldUseScrollView) {
            e?.preventDefault();
        }

        if (focusedIndex === -1 || currentMenuItems.at(focusedIndex)?.role !== CONST.ROLE.SWITCH) {
            return;
        }
        selectItem(focusedIndex);
        setFocusedIndex(focusedIndex);
    };

    // On web, pressing the space bar after interacting with the parent view
    // can cause the parent view to scroll when the space bar is pressed.
    useKeyboardShortcut(CONST.KEYBOARD_SHORTCUTS.SPACE, keyboardShortcutSpaceCallback, {
        isActive: isWeb && isVisible,
        shouldPreventDefault: false,
    });

    const handleModalHide = () => {
        onModalHide?.();
        setHasKeyBeenPressed(false);
        handleFocusManagementModalHide();
        const keyPath = buildKeyPathFromIndexPath(menuItems, enteredSubMenuIndexes);
        const resolved = resolveIndexPathByKeyPath(menuItems, keyPath);

        if (resolved.found) {
            setFocusedIndex(getSelectedItemIndex(resolved.itemsAtLeaf));
        } else {
            setFocusedIndex(currentMenuItemsFocusedIndex);
        }
    };

    // When the menu items are changed, we want to reset the sub-menu to make sure
    // we are not accessing the wrong sub-menu parent or possibly undefined when rendering the back button.
    // We use useLayoutEffect so the reset happens before the repaint
    useLayoutEffect(() => {
        if ((!isSearchEnabled && menuItems.length === 0) || deepEqual(menuItems, prevMenuItems)) {
            return;
        }

        // The following logic is designed to check whether the submenu was open, and if so, we check whether the path to this
        // submenu remained after the menuItems changes. If we were able to recreate the submenu from the new items, we leave it open;
        // if not, we close it. This is necessary in order to close the submenu only if its parent element has been removed from menuItems.
        const keyPath = buildKeyPathFromIndexPath(prevMenuItems ?? menuItems, enteredSubMenuIndexes);

        if (keyPath.length === 0) {
            setEnteredSubMenuIndexes(CONST.EMPTY_ARRAY);
            setCurrentMenuItems(menuItems);
            if (isSearchEnabled) {
                // Rows reused after filtering may not emit another onLayout event, so preserve measurements for the remaining visual positions.
                for (const rowIndex of rowLayoutsRef.current.keys()) {
                    if (rowIndex >= menuItems.length) {
                        rowLayoutsRef.current.delete(rowIndex);
                    }
                }
                scrollOffsetRef.current = 0;
                scrollViewRef.current?.scrollTo({y: 0, animated: false});
                setFocusedIndex(menuItems.length > 0 ? 0 : -1);
                setHasKeyBeenPressed(false);
            } else if (!isVisible) {
                setFocusedIndex(getSelectedItemIndex(menuItems));
            } else if (focusedIndex >= 0) {
                // A new row can shift the focused action without changing what Enter should select.
                const focusedItem = currentMenuItems.at(focusedIndex);
                if (focusedItem?.key !== undefined && !focusedItem.shouldIgnoreKeyForRendering) {
                    const matchesFocusedKey = (item: PopoverMenuItem) => item.key === focusedItem.key && !item.shouldIgnoreKeyForRendering;
                    const nextFocusedIndex = menuItems.findIndex(matchesFocusedKey);
                    const hasUniqueCurrentKey = currentMenuItems.findIndex(matchesFocusedKey) === currentMenuItems.findLastIndex(matchesFocusedKey);
                    const hasUnambiguousNextIndex = nextFocusedIndex === menuItems.findLastIndex(matchesFocusedKey);
                    if (hasUniqueCurrentKey && hasUnambiguousNextIndex) {
                        setFocusedIndex(nextFocusedIndex);
                    }
                }
            }
            return;
        }

        const resolved = resolveIndexPathByKeyPath(menuItems, keyPath);

        if (resolved.found && shouldPreserveFocusOnSubItems) {
            setEnteredSubMenuIndexes(resolved.indexes);
            setCurrentMenuItems(resolved.itemsAtLeaf);
            if (!isVisible) {
                setFocusedIndex(getSelectedItemIndex(resolved.itemsAtLeaf));
            }
            return;
        }

        setEnteredSubMenuIndexes(CONST.EMPTY_ARRAY);
        setCurrentMenuItems(menuItems);
        if (!isVisible) {
            setFocusedIndex(getSelectedItemIndex(menuItems));
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [menuItems, setFocusedIndex, isSearchEnabled]);

    let menuContainerStyle;
    if (isSmallScreenWidth) {
        menuContainerStyle =
            shouldEnableMaxHeight && !isInLandscapeMode
                ? [
                      {
                          maxHeight: CONST.POPOVER_MENU_MAX_HEIGHT_MOBILE,
                      },
                  ]
                : [];
    } else {
        const stylesArray: ViewStyle[] = [
            styles.createMenuContainer,
            {
                width: variables.compactPopoverMenuWidth,
            },
            styles.pv2,
        ];
        if (shouldUseScrollView && shouldEnableMaxHeight && !isInLandscapeMode) {
            stylesArray.push({
                maxHeight: Math.max(windowHeight - variables.compactPopoverMenuVerticalMargin, CONST.POPOVER_MENU_MAX_HEIGHT),
            });
        }
        menuContainerStyle = stylesArray;
    }

    const flattenedScrollContainerStyle: ViewStyle = StyleSheet.flatten([isSmallScreenWidth ? styles.pv4 : styles.pv2, isSearchEnabled && styles.pt0, scrollContainerStyle]) ?? {};
    const {paddingTop, paddingBottom, paddingVertical, ...restScrollContainerStyle} = flattenedScrollContainerStyle;
    const {
        paddingVertical: menuContainerPaddingVertical,
        paddingTop: menuContainerPaddingTop,
        paddingBottom: menuContainerPaddingBottom,
        ...restMenuContainerStyle
    } = StyleSheet.flatten(menuContainerStyle) ?? {};

    const {
        paddingVertical: containerPaddingVertical,
        paddingTop: containerPaddingTop,
        paddingBottom: containerPaddingBottom,
        ...restContainerStyles
    } = StyleSheet.flatten(containerStyles) ?? {};

    const scrollViewPaddingStyles = {
        paddingTop: paddingTop ?? containerPaddingTop ?? menuContainerPaddingTop,
        paddingBottom: paddingBottom ?? containerPaddingBottom ?? menuContainerPaddingBottom,
        paddingVertical: paddingVertical ?? containerPaddingVertical ?? menuContainerPaddingVertical ?? 0,
    };

    return (
        <PopoverWithMeasuredContent
            forwardedFSClass={forwardedFSClass}
            anchorPosition={anchorPosition}
            anchorRef={anchorRef}
            anchorAlignment={anchorAlignment}
            shouldSwitchPositionIfOverflow={shouldSwitchPositionIfOverflow}
            onClose={() => {
                setCurrentMenuItems(menuItems);
                setEnteredSubMenuIndexes(CONST.EMPTY_ARRAY);
                onClose();
            }}
            isVisible={isVisible}
            onModalHide={handleModalHide}
            onModalShow={onModalShow}
            avoidKeyboard={isSearchEnabled}
            outerStyle={isSearchEnabled && isSmallScreenWidth ? styles.w100 : undefined}
            animationIn={animationIn}
            animationOut={animationOut}
            animationInDelay={animationInDelay}
            animationInTiming={animationInTiming}
            animationOutTiming={animationOutTiming}
            disableAnimation={disableAnimation}
            fromSidebarMediumScreen={fromSidebarMediumScreen}
            withoutOverlay={withoutOverlay}
            shouldSetModalVisibility={shouldSetModalVisibility}
            shouldEnableNewFocusManagement={shouldUseNewFocusManagement}
            shouldReturnFocus={shouldReturnFocus}
            restoreFocusType={effectiveRestoreFocusType}
            innerContainerStyle={{...styles.pv0, ...innerContainerStyle}}
            shouldUseModalPaddingStyle={shouldUseModalPaddingStyle}
            shouldHandleNavigationBack={shouldHandleNavigationBack}
            testID={testID}
            shouldWrapModalChildrenInScrollViewIfBottomDockedInLandscapeMode={!shouldUseScrollView}
            enableEdgeToEdgeBottomSafeAreaPadding={enableEdgeToEdgeBottomSafeAreaPadding}
        >
            <FocusTrapForModal
                active={isVisible}
                shouldReturnFocus={shouldReturnFocus ?? !shouldUseNewFocusManagement}
                launcherRef={anchorRef}
            >
                <CompactMenuContext.Provider value>
                    <View
                        onLayout={onLayout}
                        style={[restMenuContainerStyle, restContainerStyles, isWeb ? styles.flex1 : styles.flexGrow1]}
                    >
                        {isSearchEnabled && enteredSubMenuIndexes.length === 0 && (
                            <View style={isSmallScreenWidth ? styles.pt4 : styles.pt2}>
                                {renderHeaderText()}
                                <SearchBar
                                    label={searchInputOptions.label}
                                    inputValue={searchInputOptions.value}
                                    onChangeText={searchInputOptions.onChangeText}
                                    onFocus={() => {
                                        setArrowFocusedItemAnnouncement((previousAnnouncement) => ({...previousAnnouncement, message: ''}));
                                        setIsSearchInputFocused(true);
                                    }}
                                    onBlur={() => {
                                        // Native focus becomes the source of truth after leaving search, so an earlier arrow highlight must not redirect Tab.
                                        setHasKeyBeenPressed(false);
                                        setArrowFocusedItemAnnouncement((previousAnnouncement) => ({...previousAnnouncement, message: ''}));
                                        setIsSearchInputFocused(false);
                                    }}
                                    shouldShowEmptyState={searchInputOptions.shouldShowEmptyState}
                                    shouldShowIcon={false}
                                    style={[styles.mw100, searchInputOptions.style]}
                                />
                            </View>
                        )}
                        <PopoverMenuContent
                            shouldUseScrollView={shouldUseScrollView}
                            contentContainerStyle={[scrollViewPaddingStyles, restScrollContainerStyle]}
                            addBottomSafeAreaPadding={enableEdgeToEdgeBottomSafeAreaPadding}
                            scrollViewRef={isSearchEnabled ? scrollViewRef : undefined}
                            keyboardShouldPersistTaps={isSearchEnabled ? 'always' : undefined}
                            onLayout={
                                isSearchEnabled
                                    ? (event) => {
                                          scrollViewHeightRef.current = event.nativeEvent.layout.height;
                                      }
                                    : undefined
                            }
                            onScroll={
                                isSearchEnabled
                                    ? (event) => {
                                          scrollOffsetRef.current = event.nativeEvent.contentOffset.y;
                                      }
                                    : undefined
                            }
                        >
                            {(!isSearchEnabled || enteredSubMenuIndexes.length > 0) && !shouldPutHeaderTextAfterBackButton && renderHeaderText()}
                            {enteredSubMenuIndexes.length > 0 && renderBackButtonItem()}
                            {(!isSearchEnabled || enteredSubMenuIndexes.length > 0) && shouldPutHeaderTextAfterBackButton && renderHeaderText()}
                            {renderedMenuItems}
                        </PopoverMenuContent>
                    </View>
                </CompactMenuContext.Provider>
            </FocusTrapForModal>
        </PopoverWithMeasuredContent>
    );
}

export default PopoverMenu;
export type {PopoverMenuItem, PopoverMenuProps};
export {getItemKey, buildKeyPathFromIndexPath, resolveIndexPathByKeyPath};
