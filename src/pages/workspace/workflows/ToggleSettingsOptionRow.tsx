import Accordion from '@components/Accordion';
import Icon from '@components/Icon';
import OfflineWithFeedback from '@components/OfflineWithFeedback';
import PressableWithoutFeedback from '@components/Pressable/PressableWithoutFeedback';
import RenderHTML from '@components/RenderHTML';
import Switch from '@components/Switch';
import Text from '@components/Text';
import Tooltip from '@components/Tooltip';

import useAccordionAnimation from '@hooks/useAccordionAnimation';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import Parser from '@libs/Parser';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {Errors, PendingAction} from '@src/types/onyx/OnyxCommon';
import type IconAsset from '@src/types/utils/IconAsset';
import type {SentryLabel} from '@src/types/utils/SentryLabel';

import type {ComponentProps, ReactNode} from 'react';
import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React, {useEffect} from 'react';
import {View} from 'react-native';

type ToggleSettingOptionRowProps = {
    /** Icon to be shown for the option */
    icon?: IconAsset;

    /** Icon to be shown for the option row */
    rowIcon?: IconAsset;

    title?: string;

    /** Replaces the default title and inline subtitle. A subtitle placed below the switch still renders. */
    children?: ReactNode;
    subtitle?: string | ReactNode;
    switchAccessibilityLabel: string;

    /** Label for Sentry tracking of the switch, from `CONST.SENTRY_LABEL`. Each feature passes its own so their interactions aren't grouped together. */
    switchSentryLabel: SentryLabel;

    /** subtitle should show below switch and title */
    shouldPlaceSubtitleBelowSwitch?: boolean;

    /** When true with shouldPlaceSubtitleBelowSwitch, uses tighter title/subtitle spacing to match MenuItem rows */
    shouldUseCompactSubtitleSpacing?: boolean;

    /**
     * Pins the switch near the top of the row instead of centering it against the whole title+subtitle block. Use this
     * where rows of differing subtitle heights swap in and out of the same spot (e.g. tabs), so the switch stays put.
     */
    shouldAnchorSwitchToTop?: boolean;

    shouldEscapeText?: boolean;

    /** Whether should render subtitle as HTML or as Text */
    shouldParseSubtitle?: boolean;

    /** Handles presses on links in a parsed subtitle instead of the default link navigation */
    onSubtitleLinkPress?: ComponentProps<typeof RenderHTML>['onLinkPress'];

    /** Used to apply styles to the outermost container */
    wrapperStyle?: StyleProp<ViewStyle>;

    /** Used to apply styles to the row holding the title and the switch, leaving the sub menu items below it untouched */
    toggleContainerStyles?: StyleProp<ViewStyle>;

    titleStyle?: StyleProp<TextStyle>;

    /** Optional accessibility role for the title. Only set when the title is a section heading (e.g. CONST.ROLE.HEADER); omit for regular rows. */
    titleAccessibilityRole?: typeof CONST.ROLE.HEADER;

    subtitleStyle?: StyleProp<TextStyle>;

    /** Style for the container of a parsed (HTML) subtitle. Use it to match the spacing `subtitleStyle` gives a plain-text subtitle. */
    parsedSubtitleContainerStyle?: StyleProp<ViewStyle>;
    accordionStyle?: StyleProp<ViewStyle>;
    isActive: boolean;

    /** Callback to be called when the switch is toggled. A union of two function types, so async handlers and sync callers that return a value both fit. */
    onToggle: ((isEnabled: boolean) => void) | ((isEnabled: boolean) => Promise<void>);

    /** SubMenuItems will be shown when the option is enabled */
    subMenuItems?: React.ReactNode;

    /** If there is a pending action, we will grey out the option */
    pendingAction?: PendingAction;

    /** Skips this row's own pending-action opacity, e.g. when an ancestor already dims it, to avoid stacking the dim */
    shouldDisableOpacity?: boolean;

    /** Any error message to show */
    errors?: Errors;

    /** Callback to close the error messages */
    onCloseError?: () => void;

    disabled?: boolean;

    /** Whether to show the lock icon even if the switch is enabled */
    showLockIcon?: boolean;

    /** Callback to fire when the switch is toggled in disabled state */
    disabledAction?: () => void | Promise<void>;

    /** Text to display in tooltip when the toggle is disabled */
    disabledText?: string;

    /** Callback to fire when the content area is pressed (only works when isActive is true) */
    onPress?: () => void;
};
const ICON_SIZE = 48;

function ToggleSettingOptionRow({
    icon,
    rowIcon,
    title,
    children,
    subtitle,
    subtitleStyle,
    parsedSubtitleContainerStyle,
    accordionStyle,
    switchAccessibilityLabel,
    switchSentryLabel,
    shouldPlaceSubtitleBelowSwitch,
    shouldUseCompactSubtitleSpacing = false,
    shouldAnchorSwitchToTop = false,
    shouldEscapeText = undefined,
    shouldParseSubtitle = false,
    onSubtitleLinkPress,
    wrapperStyle,
    toggleContainerStyles,
    titleStyle,
    titleAccessibilityRole,
    onToggle,
    subMenuItems,
    isActive,
    disabledAction,
    pendingAction,
    shouldDisableOpacity = false,
    errors,
    onCloseError,
    disabled = false,
    showLockIcon = false,
    disabledText,
    onPress,
}: ToggleSettingOptionRowProps) {
    const styles = useThemeStyles();
    const {isAccordionExpanded, shouldAnimateAccordionSection} = useAccordionAnimation(isActive);
    const theme = useTheme();

    // We are disabling the announcement for subtitle if subtitle and switchAccessibilityLabel are equal
    const areSubtitleAndSwitchAccessibilityLabelEqual = switchAccessibilityLabel === subtitle;

    useEffect(() => {
        isAccordionExpanded.set(isActive);
    }, [isAccordionExpanded, isActive]);

    const subtitleHtml =
        !subtitle || !shouldParseSubtitle || typeof subtitle !== 'string'
            ? ''
            : Parser.replace(subtitle, {
                  shouldEscapeText,
              });

    let textToWrap = '';
    if (shouldParseSubtitle) {
        textToWrap = subtitleHtml;
    }
    const processedSubtitle = textToWrap ? `<comment><muted-text-label>${textToWrap}</muted-text-label></comment>` : '';

    const subtitleSpacingStyle = (() => {
        if (!shouldPlaceSubtitleBelowSwitch) {
            return {...styles.mt1, ...styles.mr5};
        }

        return shouldUseCompactSubtitleSpacing ? styles.mt1 : styles.mt3;
    })();

    let subTitleView;
    if (typeof subtitle === 'string') {
        if (!!subtitle && shouldParseSubtitle) {
            subTitleView = (
                <View style={[styles.flexRow, styles.renderHTML, styles.textAlignLeft, subtitleSpacingStyle, parsedSubtitleContainerStyle]}>
                    <RenderHTML
                        html={processedSubtitle}
                        onLinkPress={onSubtitleLinkPress}
                    />
                </View>
            );
        } else {
            /**
             * We hide the subtitle from screen readers to avoid double announcements
             * 'aria-hidden' is used for compatibility with iOS mWeb, while 'accessible={false}' works on iOS native.
             */
            subTitleView = (
                <Text
                    accessible={!areSubtitleAndSwitchAccessibilityLabelEqual}
                    aria-hidden={areSubtitleAndSwitchAccessibilityLabelEqual}
                    style={[styles.mutedNormalTextLabel, subtitleSpacingStyle, subtitleStyle]}
                >
                    {subtitle}
                </Text>
            );
        }
    } else {
        subTitleView = subtitle;
    }

    const contentArea = (
        <View style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}>
            {!!icon && (
                <Icon
                    src={icon}
                    height={ICON_SIZE}
                    width={ICON_SIZE}
                    additionalStyles={[styles.mr3]}
                />
            )}
            {children ?? (
                <View style={[styles.flexColumn, styles.flex1, styles.mr6]}>
                    <Text
                        style={[styles.textNormal, styles.lh20, styles.textAlignVerticalCenter, titleStyle]}
                        accessibilityRole={titleAccessibilityRole}
                    >
                        {title}
                    </Text>
                    {!shouldPlaceSubtitleBelowSwitch && subtitle && subTitleView}
                </View>
            )}
        </View>
    );

    const shouldMakeContentPressable = isActive && onPress;
    const shouldShowTooltip = disabled && !!disabledText;

    // Keeps a top-anchored switch level with where it sits today on a single-line subtitle, so only multi-line rows shift.
    const anchoredSwitchStyle = shouldAnchorSwitchToTop ? styles.mt2 : undefined;

    const switchComponent = (
        <Switch
            disabledAction={disabledAction}
            accessibilityLabel={
                typeof subtitle === 'string' && subtitle && !areSubtitleAndSwitchAccessibilityLabelEqual ? `${switchAccessibilityLabel}, ${subtitle}` : switchAccessibilityLabel
            }
            sentryLabel={switchSentryLabel}
            onToggle={(isOn) => {
                shouldAnimateAccordionSection.set(true);
                onToggle(isOn);
            }}
            isOn={isActive}
            disabled={disabled}
            showLockIcon={showLockIcon}
        />
    );

    return (
        <OfflineWithFeedback
            pendingAction={pendingAction}
            shouldDisableOpacity={shouldDisableOpacity}
            errors={errors}
            errorRowStyles={[styles.mt2]}
            style={[wrapperStyle]}
            onClose={onCloseError}
        >
            <View style={[styles.flexRow, styles.alignItemsCenter]}>
                {!!rowIcon && (
                    <Icon
                        src={rowIcon}
                        height={variables.iconSizeNormal}
                        width={variables.iconSizeNormal}
                        additionalStyles={[styles.mr5]}
                        fill={theme.icon}
                    />
                )}
                <View style={[styles.pRelative, styles.flex1]}>
                    <View
                        style={[
                            styles.flexRow,
                            shouldAnchorSwitchToTop ? styles.alignItemsStart : styles.alignItemsCenter,
                            styles.justifyContentBetween,
                            shouldPlaceSubtitleBelowSwitch && !shouldUseCompactSubtitleSpacing && styles.mnh40,
                            toggleContainerStyles,
                        ]}
                    >
                        <PressableWithoutFeedback
                            style={[styles.flexRow, styles.alignItemsCenter, styles.flex1]}
                            onPress={shouldMakeContentPressable ? onPress : undefined}
                            accessibilityLabel={title}
                            role={shouldMakeContentPressable ? CONST.ROLE.BUTTON : CONST.ROLE.PRESENTATION}
                            accessible={false}
                            sentryLabel={CONST.SENTRY_LABEL.WORKSPACE.TOGGLE_SETTINGS_ROW}
                        >
                            {contentArea}
                        </PressableWithoutFeedback>
                        {shouldShowTooltip ? (
                            <Tooltip text={disabledText}>
                                <View style={anchoredSwitchStyle}>{switchComponent}</View>
                            </Tooltip>
                        ) : (
                            <View style={anchoredSwitchStyle}>{switchComponent}</View>
                        )}
                    </View>
                    {shouldPlaceSubtitleBelowSwitch && subtitle && subTitleView}
                    <Accordion
                        isExpanded={isAccordionExpanded}
                        style={accordionStyle}
                        isToggleTriggered={shouldAnimateAccordionSection}
                    >
                        {subMenuItems}
                    </Accordion>
                </View>
            </View>
        </OfflineWithFeedback>
    );
}

export type {ToggleSettingOptionRowProps};
export default ToggleSettingOptionRow;
