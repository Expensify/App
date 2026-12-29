import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import formSpacingStyles from '@styles/formSpacingStyles';
import variables from '@styles/variables';

import {callIfAuthenticated, getLinkRouteIfAuthenticated} from '@userActions/Session';

import ONYXKEYS from '@src/ONYXKEYS';
import type {Route} from '@src/ROUTES';
import type IconAsset from '@src/types/utils/IconAsset';
import type {WithRequiredSentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentRef, ReactNode, Ref, RefObject} from 'react';
import type {LayoutChangeEvent, StyleProp, ViewStyle} from 'react-native';
import type {AnimatedStyle} from 'react-native-reanimated';

import {authTokenTypeSelector} from '@selectors/Session';
import React from 'react';
import {View} from 'react-native';
import Animated from 'react-native-reanimated';

import FormHelpMessage from './FormHelpMessage';
import Icon from './Icon';
import MenuItem from './MenuItem';
import {MENU_ITEM_ACCESSIBILITY_ANNOUNCEMENT, useMenuItemAccessibilityAnnouncement} from './MenuItem/MenuItemAccessibilityContext';

type DropdownFieldRowProps = WithRequiredSentryLabel & {
    /** Name of the field. Renders small above the value, or as the placeholder when there is no value */
    name: string;

    /** Value the field holds. Empty renders the row in its placeholder state */
    value?: string;

    /** How many lines the value may take. Defaults to 1, and `0` lets it grow unbounded */
    numberOfLinesValue?: number;

    /** Value the field holds when plain text can't express it, e.g. the attendee pills. Requires `accessibilityLabel` */
    valueComponent?: ReactNode;

    /** Whether `valueComponent` stands for a filled-in field. Ignored when `valueComponent` is not given */
    hasValueComponent?: boolean;

    /** Pre-computed label for the row. Required alongside `valueComponent`, which the row can't read text out of */
    accessibilityLabel?: string;

    /** Short trailing hint shown before the caret, e.g. `Required` */
    rightLabel?: string;

    /** Icon rendered before `rightLabel` */
    rightLabelIcon?: IconAsset;

    /**
     * Whether `rightLabel` describes the value the field holds (e.g. `Automatic`, for a category Concierge picked)
     * rather than what is still missing from it, and so has to survive the field being filled in.
     */
    shouldKeepRightLabelWhenFilled?: boolean;

    /** Error message rendered below the row. Also turns the row's border red, as it does on a text field */
    errorText?: string;

    /**
     * Whether screen readers read `errorText` itself along with the row, not only that the row needs a review.
     * Forms that check a field as the user leaves it set this, since the message is the only way to learn what is wrong.
     */
    shouldReadErrorWithLabel?: boolean;

    /** Explanatory message rendered below the row, e.g. the commuter mileage a distance row has already deducted */
    hintText?: string;

    /** Opens the field's list, either in the container anchored to this row or on its own page */
    onPress?: () => void;

    /** Renders the row as a link to this route on web, so it can be opened in a new tab. Only for a row that opens its own page */
    linkRoute?: Route;

    /** The pressable row, for a form that scrolls to and focuses its first invalid field */
    rowRef?: Ref<ComponentRef<typeof View>>;

    /** Measured to place the container a dropdown field opens. Sits on the bordered box, not the outer wrapper, so the container lines up with the border. */
    anchorRef?: RefObject<ComponentRef<typeof View> | null>;

    /**
     * Reports the bordered box's layout, not the outer wrapper's, so whatever anchors to the row lines up with its border.
     * `EducationalTooltip` passes this to the child it wraps and only shows once it has been called.
     */
    onLayout?: (event: LayoutChangeEvent) => void;

    /** Whether the row's list is open. Reported to assistive technology. */
    isExpanded?: boolean;

    /** Whether the row is pressed-through but visibly inert (e.g. while the expense is being confirmed) */
    isDisabled?: boolean;

    /** Whether the field can be changed at all. A non-interactive row drops its border, caret and press handler */
    isInteractive?: boolean;

    /** Text a locked row offers to copy, from a button on hover or a long press on touch. Also makes its value selectable */
    copyValue?: string;

    /**
     * Styles for the `Animated.View` wrapping the row, e.g. the highlight animation `useFieldRowHighlightStyle`
     * runs. It is a layer of its own because the row paints its own background over anything drawn behind it, and
     * being the row's parent it fades the row's content along with the fill.
     */
    backgroundStyle?: StyleProp<AnimatedStyle<ViewStyle>>;

    testID?: string;
};

/**
 * Tells screen readers that the row needs a review, the way `MenuItem.BrickRoadIndicator` does on a push row.
 * The error message sits outside the focusable row and this layout draws no dot, so nothing else announces it.
 */
function DropdownFieldRowReviewRequiredAnnouncement() {
    const {translate} = useLocalize();
    useMenuItemAccessibilityAnnouncement(MENU_ITEM_ACCESSIBILITY_ANNOUNCEMENT.REVIEW_REQUIRED, translate('common.yourReviewIsRequired'));
    return null;
}

/** Reads the error message out with the row, since the message itself sits outside the focusable row */
function DropdownFieldRowErrorAnnouncement({message}: {message: string}) {
    useMenuItemAccessibilityAnnouncement(MENU_ITEM_ACCESSIBILITY_ANNOUNCEMENT.ERROR, message);
    return null;
}

/**
 * A selectable form field, rendered as a bordered box like a text input rather than as a push row: the field name
 * stands in for the value while the field is empty, and moves above the value once one is picked.
 *
 * Tapping it opens the field's selector. The caret only says the row holds a value to pick.
 *
 * A field nobody can change stays a field: it keeps the border and reads as a disabled input, losing only the
 * caret and the press handler. That rule lives here rather than in each caller so every locked field looks the
 * same, including a field that is a text input while it can be changed.
 *
 * The row takes no outer margin. Each form spaces its fields itself, the same way it spaces its text inputs.
 */
function DropdownFieldRow({
    name,
    value = '',
    numberOfLinesValue,
    valueComponent,
    hasValueComponent = false,
    accessibilityLabel,
    rightLabel = '',
    rightLabelIcon,
    shouldKeepRightLabelWhenFilled = false,
    errorText = '',
    shouldReadErrorWithLabel = false,
    hintText = '',
    onPress,
    linkRoute,
    rowRef,
    anchorRef,
    onLayout,
    isExpanded,
    isDisabled = false,
    isInteractive = true,
    copyValue,
    backgroundStyle,
    sentryLabel,
    testID,
}: DropdownFieldRowProps) {
    const [session] = useOnyx(ONYXKEYS.SESSION, {selector: authTokenTypeSelector});
    const styles = useThemeStyles();
    const theme = useTheme();

    const hasValue = valueComponent ? hasValueComponent : !!value;
    // `Required` answers "what goes here", so it goes once the field holds a value. A label that describes the value
    // itself has to stay, or a field the app filled in reads as one the user chose.
    const shouldShowRightLabel = !!rightLabel && (shouldKeepRightLabelWhenFilled || !hasValue);
    const shouldShowCopy = !isInteractive && !!copyValue;
    const hasTrailing = shouldShowRightLabel || isInteractive || shouldShowCopy;

    const row = (
        <MenuItem.Row>
            {/* A text input stacks its label right on its value, so the row does too and both kinds of field are 52px tall */}
            <MenuItem.Content style={styles.gap0}>
                {hasValue ? (
                    <>
                        <MenuItem.FieldName numberOfLines={1}>{name}</MenuItem.FieldName>
                        {valueComponent ?? (
                            <MenuItem.FieldValue
                                numberOfLines={numberOfLinesValue}
                                isSelectable={shouldShowCopy}
                            >
                                {value}
                            </MenuItem.FieldValue>
                        )}
                    </>
                ) : (
                    <MenuItem.FieldNamePlaceholder numberOfLines={1}>{name}</MenuItem.FieldNamePlaceholder>
                )}
            </MenuItem.Content>
            {hasTrailing && (
                <MenuItem.Trailing>
                    {shouldShowRightLabel && (
                        <>
                            {!!rightLabelIcon && (
                                <Icon
                                    src={rightLabelIcon}
                                    fill={theme.icon}
                                    width={variables.iconSizeSmall}
                                    height={variables.iconSizeSmall}
                                />
                            )}
                            <MenuItem.RightLabel>{rightLabel}</MenuItem.RightLabel>
                        </>
                    )}
                    {isInteractive && <MenuItem.DownCaret />}
                    {shouldShowCopy && <MenuItem.Copy value={copyValue} />}
                </MenuItem.Trailing>
            )}
        </MenuItem.Row>
    );

    const messages = (
        <>
            {!!errorText && (
                <FormHelpMessage
                    message={errorText}
                    style={formSpacingStyles.fieldMessage}
                />
            )}
            {!!hintText && (
                <FormHelpMessage
                    isError={false}
                    shouldShowRedDotIndicator={false}
                    message={hintText}
                    style={formSpacingStyles.fieldMessage}
                />
            )}
        </>
    );

    const borderedBox = (
        <Animated.View style={[styles.moneyRequestFieldRowFill, backgroundStyle]}>
            <MenuItem.Root
                ref={rowRef}
                style={[styles.moneyRequestFieldRow, !isInteractive && styles.moneyRequestFieldRowDisabled, !!errorText && styles.borderColorDanger]}
                // A locked field has nothing to open, so it is handed no press handler at all: `MenuItem.Root`
                // reads that as a non-interactive row and drops the button role and the focus stop with it.
                // Otherwise the press is guarded like every other `MenuItem` preset, so an anonymous user gets
                // the sign-in prompt rather than the field's selector.
                onPress={isInteractive ? callIfAuthenticated(onPress, session) : undefined}
                linkRoute={getLinkRouteIfAuthenticated(linkRoute, session)}
                isDisabled={isDisabled}
                shouldAllowTextSelection={shouldShowCopy}
                accessibilityLabel={accessibilityLabel}
                accessibilityState={isExpanded === undefined ? undefined : {expanded: isExpanded}}
                sentryLabel={sentryLabel}
                testID={testID}
            >
                {!!errorText && <DropdownFieldRowReviewRequiredAnnouncement />}
                {!!errorText && shouldReadErrorWithLabel && <DropdownFieldRowErrorAnnouncement message={errorText} />}
                {row}
            </MenuItem.Root>
        </Animated.View>
    );

    return (
        <View>
            {anchorRef || onLayout ? (
                <View
                    ref={anchorRef}
                    onLayout={onLayout}
                >
                    {borderedBox}
                </View>
            ) : (
                borderedBox
            )}
            {messages}
        </View>
    );
}

export default DropdownFieldRow;
export type {DropdownFieldRowProps};
