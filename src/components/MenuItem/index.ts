/**
 * MenuItem — single entry point for both the legacy monolith and the compound API.
 *
 * The default export is the legacy `MenuItem` (so the existing `@components/MenuItem`
 * imports keep working), extended with the compound sub-components following the
 * composition-over-configuration pattern.
 *
 * The row's accessibility label is derived from the text leaves, top line first, followed by the facts
 * trailing leaves register. Gesture hints go to `accessibilityHint` instead, which native reads apart.
 *
 * @example Simple navigation row
 * ```tsx
 * import MenuItem from '@components/MenuItem';
 *
 * <MenuItem.Root onPress={onNavigate}>
 *     <MenuItem.Row>
 *         <MenuItem.Leading>
 *             <MenuItem.Icon src={icons.Gear} />
 *         </MenuItem.Leading>
 *         <MenuItem.Content>
 *             <MenuItem.Title>{translate('common.settings')}</MenuItem.Title>
 *         </MenuItem.Content>
 *         <MenuItem.Trailing>
 *             <MenuItem.Chevron />
 *         </MenuItem.Trailing>
 *     </MenuItem.Row>
 * </MenuItem.Root>
 * ```
 */
import MenuItemContent from './layout/MenuItemContent';
import MenuItemGroup from './layout/MenuItemGroup';
import MenuItemHighlight from './layout/MenuItemHighlight';
import MenuItemLeading from './layout/MenuItemLeading';
import MenuItemRoot from './layout/MenuItemRoot';
import MenuItemRow from './layout/MenuItemRow';
import MenuItemTrailing from './layout/MenuItemTrailing';
import MenuItemDescription from './leaves/content/MenuItemDescription';
import MenuItemFieldName from './leaves/content/MenuItemFieldName';
import MenuItemFieldNamePlaceholder from './leaves/content/MenuItemFieldNamePlaceholder';
import MenuItemFieldValue from './leaves/content/MenuItemFieldValue';
import MenuItemFieldValueHTML from './leaves/content/MenuItemFieldValueHTML';
import MenuItemLabel from './leaves/content/MenuItemLabel';
import MenuItemTitle from './leaves/content/MenuItemTitle';
import MenuItemHelpText from './leaves/helpText/MenuItemHelpText';
import MenuItemHelpTextHTML from './leaves/helpText/MenuItemHelpTextHTML';
import MenuItemIcon from './leaves/leading/MenuItemIcon';
import MenuItemIconNarrow from './leaves/leading/MenuItemIconNarrow';
import MenuItemSpinner from './leaves/leading/MenuItemSpinner';
import MenuItemSpinnerNarrow from './leaves/leading/MenuItemSpinnerNarrow';
import MenuItemBrickRoadIndicator from './leaves/trailing/icons/MenuItemBrickRoadIndicator';
import MenuItemChevron from './leaves/trailing/icons/MenuItemChevron';
import MenuItemDownCaret from './leaves/trailing/icons/MenuItemDownCaret';
import MenuItemNewWindowIcon from './leaves/trailing/icons/MenuItemNewWindowIcon';
import MenuItemTrailingIcon from './leaves/trailing/icons/MenuItemTrailingIcon';
import MenuItemCopy from './leaves/trailing/MenuItemCopy';
import MenuItemExternalLink from './leaves/trailing/MenuItemExternalLink';
import MenuItemRightLabel from './leaves/trailing/MenuItemRightLabel';
import LegacyMenuItem from './MenuItem';

// eslint-disable-next-line @typescript-eslint/no-deprecated -- The barrel attaches the compound API to the legacy component. This is not a usage.
const MenuItem = Object.assign(LegacyMenuItem, {
    Root: MenuItemRoot,
    Group: MenuItemGroup,
    Highlight: MenuItemHighlight,
    Row: MenuItemRow,
    Leading: MenuItemLeading,
    Content: MenuItemContent,
    Trailing: MenuItemTrailing,
    Icon: MenuItemIcon,
    IconNarrow: MenuItemIconNarrow,
    Spinner: MenuItemSpinner,
    SpinnerNarrow: MenuItemSpinnerNarrow,
    Label: MenuItemLabel,
    Title: MenuItemTitle,
    Description: MenuItemDescription,
    FieldName: MenuItemFieldName,
    FieldNamePlaceholder: MenuItemFieldNamePlaceholder,
    FieldValue: MenuItemFieldValue,
    FieldValueHTML: MenuItemFieldValueHTML,
    BrickRoadIndicator: MenuItemBrickRoadIndicator,
    Chevron: MenuItemChevron,
    DownCaret: MenuItemDownCaret,
    NewWindowIcon: MenuItemNewWindowIcon,
    TrailingIcon: MenuItemTrailingIcon,
    RightLabel: MenuItemRightLabel,
    Copy: MenuItemCopy,
    ExternalLink: MenuItemExternalLink,
    HelpText: MenuItemHelpText,
    HelpTextHTML: MenuItemHelpTextHTML,
});

export default MenuItem;
export type {MenuItemBaseProps, MenuItemProps} from './MenuItem';
