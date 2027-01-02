import type {PopoverMenuItem} from '@components/PopoverMenu';
import type {SwitchProps} from '@components/Switch';

import type {StartWithLoading} from '@hooks/usePressLoading';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import type {ButtonVariant} from '@styles/utils/types';

import type CONST from '@src/CONST';
import type {Errors} from '@src/types/onyx/OnyxCommon';
import type AnchorAlignment from '@src/types/utils/AnchorAlignment';
import type DeepValueOf from '@src/types/utils/DeepValueOf';
import type IconAsset from '@src/types/utils/IconAsset';
import type {PressEvent} from '@src/types/utils/PlatformTypes';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, RefObject} from 'react';
import type {StyleProp, TextStyle, View, ViewStyle} from 'react-native';
import type {ValueOf} from 'type-fest';

type WorkspaceMemberBulkActionType = DeepValueOf<typeof CONST.POLICY.MEMBERS_BULK_ACTION_TYPES>;

type WorkspacesBulkActionType = DeepValueOf<typeof CONST.POLICY.WORKSPACES_BULK_ACTION_TYPES>;

type RoomMemberBulkActionType = DeepValueOf<typeof CONST.REPORT.ROOM_MEMBERS_BULK_ACTION_TYPES>;

type DomainMemberBulkActionType = DeepValueOf<typeof CONST.DOMAIN.MEMBERS.BULK_ACTION_TYPES> | undefined;

type WorkspaceDistanceRatesBulkActionType = DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>;

type WorkspaceTaxRatesBulkActionType = DeepValueOf<typeof CONST.POLICY.BULK_ACTION_TYPES>;

type ReportExportType = DeepValueOf<typeof CONST.REPORT.EXPORT_OPTIONS>;

type OnboardingHelpType = DeepValueOf<typeof CONST.ONBOARDING_HELP>;

type DropdownOption<TValueType> = WithRequiredSentryLabel & {
    value: TValueType;
    text: string;
    icon?: IconAsset;
    shouldShowButtonRightIcon?: boolean;
    iconWidth?: number;
    iconHeight?: number;
    iconDescription?: string;
    additionalIconStyles?: StyleProp<ViewStyle>;
    /** Gets menuHidden only when picked from the menu with shouldPassMenuHidden set */
    onSelected?: (menuHidden?: Promise<void>) => void | Promise<void>;
    disabled?: boolean;
    iconFill?: string;
    interactive?: boolean;
    numberOfLinesTitle?: number;
    titleStyle?: StyleProp<TextStyle>;
    shouldCloseModalOnSelect?: boolean;
    /** Set it for an option that reads Onyx, so onSelected runs at the press and gets menuHidden to wait on */
    shouldPassMenuHidden?: boolean;
    description?: string;
    /** Whether to show the description above the title (e.g. a gray label on top of a prominent value) */
    shouldShowDescriptionOnTop?: boolean;
    descriptionTextStyle?: StyleProp<TextStyle>;
    wrapperStyle?: StyleProp<ViewStyle>;
    displayInDefaultIconColor?: boolean;
    /** Whether the selected index should be updated when the option is selected even if we have onSelected callback */
    shouldUpdateSelectedIndex?: boolean;
    subMenuItems?: PopoverMenuItem[];
    backButtonText?: string;
    avatarSize?: ValueOf<typeof CONST.AVATAR_SIZE>;
    shouldShow?: boolean;
    shouldShowLoadingSpinnerIcon?: boolean;
    /** Whether to render a divider before this option */
    addSeparatorBefore?: boolean;

    /** When set, renders a Switch on the right of the option as an inline toggle row. The menu builds the Switch from this data so no JSX is threaded through the option config. */
    switchProps?: SwitchProps;

    /** Tooltip shown on hover over the row, explaining why its switch is locked (web only) */
    switchTooltipText?: string;

    /** Errors to display under the option (e.g. when an inline toggle's save fails) */
    errors?: Errors | null;

    /** Callback to dismiss the option's errors */
    onCloseError?: () => void;

    /** Whether to show the default right chevron icon (e.g. for a row that opens another page) */
    shouldShowRightIcon?: boolean;

    /** Style for the row that holds the title and the Switch (e.g. to vertically center a toggle against wrapped text) */
    innerContainerStyle?: StyleProp<ViewStyle>;
    /** The type of brick road indicator to show */
    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
    /** Whether selecting this option should bypass the delete confirmation modal */
    shouldSkipDeleteModal?: boolean;

    /** Whether selecting this option should avoid restoring focus to the dropdown before a follow-up modal opens on iOS */
    shouldSkipFocusRestore?: boolean;

    /** Whether to ignore compact popover menu styling for this item */
    shouldIgnoreCompactStyle?: boolean;

    /** Text shown above `subMenuItems` once the sub-menu is open */
    subMenuHeaderText?: string;
};

type ButtonWithDropdownMenuProps<TValueType> = WithRequiredSentryLabel & {
    forwardedFSClass?: ForwardedFSClassProps['forwardedFSClass'];
    /** The custom text to display on the main button instead of selected option */
    customText?: string;

    menuHeaderText?: string;

    /** Callback to execute when the main button is pressed. A split button passes `startWithLoading`, which shows the spinner before the work wrapped in it runs. */
    onPress: (event: PressEvent | undefined, value: TValueType, startWithLoading?: StartWithLoading) => void;

    onOptionSelected?: (option: DropdownOption<TValueType>) => void;

    /** Callback when the options popover is shown */
    onOptionsMenuShow?: () => void;

    /** Callback when the options popover is shown */
    onOptionsMenuHide?: () => void;

    /** Call the onPress function on main button when Enter key is pressed */
    pressOnEnter?: boolean;

    /** Whether we should show a loading state for the main button */
    isLoading?: boolean;

    size?: ValueOf<typeof CONST.BUTTON_SIZE>;

    /** Should the confirmation button be disabled? */
    isDisabled?: boolean;

    /** Whether the button should stay visually normal even when disabled. */
    stayNormalOnDisable?: boolean;

    style?: StyleProp<ViewStyle>;

    /** Additional styles for the inner button when isSplitButton is false (wrapper uses style). */
    buttonStyle?: StyleProp<ViewStyle>;

    disabledStyle?: StyleProp<ViewStyle>;

    /** Menu options to display */
    /** e.g. [{text: 'Pay with Expensify', icon: Wallet}] */
    options: Array<DropdownOption<TValueType>>;

    /** The anchor alignment of the popover menu */
    anchorAlignment?: AnchorAlignment;

    /** Whether the popover menu should flip to the opposite side of the button when it doesn't fit, instead of being clamped to the window edge */
    shouldSwitchPositionIfOverflow?: boolean;

    buttonRef?: RefObject<ComponentRef<typeof View> | null>;

    /** The priority to assign the enter key event listener to buttons. 0 is the highest priority. */
    enterKeyEventListenerPriority?: number;

    /** The visual variant of the button (success/danger) */
    variant?: ButtonVariant;

    /** Whether the dropdown menu should be shown even if it has only one option */
    shouldAlwaysShowDropdownMenu?: boolean;

    wrapperStyle?: StyleProp<ViewStyle>;
    isSplitButton?: boolean;

    /** Whether to use keyboard shortcuts for confirmation or not */
    useKeyboardShortcuts?: boolean;

    /** Decides which index in menuItems should be selected */
    defaultSelectedIndex?: number;

    shouldShowRadioButton?: boolean;

    /** Used to locate the component in the tests */
    testID?: string;

    /** The second line text displays under the first line */
    secondLineText?: string;

    /** Callback to execute when a dropdown submenu option is selected */
    onSubItemSelected?: (selectedItem: PopoverMenuItem, index: number, event?: PressEvent) => void;

    /** Icon for main button */
    icon?: IconAsset;

    shouldPopoverUseScrollView?: boolean;

    /** Container style to be applied to the popover of the dropdown menu */
    containerStyles?: StyleProp<ViewStyle>;

    /** Whether to use modal padding style for the popover menu */
    shouldUseModalPaddingStyle?: boolean;

    shouldUseShortForm?: boolean;

    /** Whether to display the option icon when only one option is available */
    shouldUseOptionIcon?: boolean;

    /** Used to apply styles specifically to the header text */
    headerTextStyles?: StyleProp<TextStyle>;

    brickRoadIndicator?: ValueOf<typeof CONST.BRICK_ROAD_INDICATOR_STATUS>;
    ref?: React.Ref<ButtonWithDropdownMenuRef>;

    /** Whether to put the header text after the back button */
    shouldPutHeaderTextAfterBackButton?: boolean;
};

type ButtonWithDropdownMenuRef = {
    setIsMenuVisible: (visible: boolean) => void;
};

export type {
    WorkspaceMemberBulkActionType,
    WorkspacesBulkActionType,
    DomainMemberBulkActionType,
    RoomMemberBulkActionType,
    WorkspaceDistanceRatesBulkActionType,
    DropdownOption,
    ButtonWithDropdownMenuProps,
    WorkspaceTaxRatesBulkActionType,
    ReportExportType,
    OnboardingHelpType,
    ButtonWithDropdownMenuRef,
};
