import FormHelpMessage from '@components/FormHelpMessage';
import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useScrollContext from '@hooks/useScrollContext';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import {isMobile} from '@libs/Browser';

import formSpacingStyles from '@styles/formSpacingStyles';

import CONST from '@src/CONST';

import type {ComponentRef, ReactElement} from 'react';
import type {PickerSelectProps} from 'react-native-picker-select';

import lodashDefer from 'lodash/defer';
import React, {useEffect, useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';
import RNPickerSelect from 'react-native-picker-select';

import type {BasePickerProps} from './types';

import getAccessibilityLabelConfig from './getAccessibilityLabelConfig';

type IconToRender = () => ReactElement;

/**
 * Non-generic implementation so OXC's React Compiler can memoize the component.
 * OXC bails on type params inside components ("Unsupported declaration type for hoisting").
 */
function BasePickerImpl({
    items,
    backgroundColor,
    inputID,
    value,
    onInputChange,
    icon,
    label = '',
    accessibilityLabel,
    isDisabled = false,
    errorText = '',
    hintText = '',
    containerStyles,
    placeholder = {},
    size = 'normal',
    shouldAllowDisabledStyle = true,
    shouldFocusPicker = false,
    shouldShowOnlyTextWhenDisabled = true,
    onBlur = () => {},
    additionalPickerEvents = () => {},
    ref,
}: BasePickerProps<unknown>) {
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow']);
    const {translate} = useLocalize();
    const theme = useTheme();
    const styles = useThemeStyles();
    const {shouldAnnounceSelectedLabel, shouldUseCustomAccessibilityLabel} = getAccessibilityLabelConfig();
    const [isHighlighted, setIsHighlighted] = useState(false);

    // reference to the root View
    const root = useRef<ComponentRef<typeof View>>(null);

    // reference to @react-native-picker/picker
    const picker = useRef<RNPickerSelect>(null);

    useEffect(() => {
        if (!!value || items?.length !== 1 || !onInputChange) {
            return;
        }

        // When there is only 1 element in the selector, we do the user a favor and automatically select it for them
        // so they don't have to spend extra time selecting the only possible value.
        const item = items.at(0);
        if (item) {
            onInputChange(item.value, 0);
        }

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [items]);

    const context = useScrollContext();

    /**
     * Forms use inputID to set values. But BasePicker passes an index as the second parameter to onValueChange
     * We are overriding this behavior to make BasePicker work with Form
     */
    const onValueChange = (inputValue: unknown, index: number) => {
        if (inputID) {
            onInputChange?.(inputValue);
            return;
        }

        onInputChange?.(inputValue, index);
    };

    const enableHighlight = () => {
        setIsHighlighted(true);
    };

    const disableHighlight = () => {
        setIsHighlighted(false);
    };

    let iconToRender: IconToRender;
    if (icon) {
        iconToRender = () => icon(size);
    } else {
        iconToRender = () => (
            <Icon
                fill={theme.icon}
                src={icons.DownArrow}
                {...(size === 'small'
                    ? {
                          width: styles.pickerSmall().icon.width,
                          height: styles.pickerSmall().icon.height,
                      }
                    : {})}
            />
        );
    }

    useImperativeHandle(ref, () => ({
        /**
         * Focuses the picker (if configured to do so)
         *
         * This method is used by Form
         */
        focus() {
            if (!shouldFocusPicker) {
                return;
            }

            // Defer the focusing to work around a bug on Mobile Safari, where focusing the `select` element in the
            // same task when we scrolled to it left that element in a glitched state, where the dropdown list can't
            // be opened until the element gets re-focused
            lodashDefer(() => {
                picker.current?.focus();
            });
        },

        /**
         * Like measure(), but measures the view relative to an ancestor
         *
         * This method is used by Form when scrolling to the input
         *
         * @param relativeToNativeComponentRef - reference to an ancestor
         * @param onSuccess - callback called on success
         * @param onFail - callback called on failure
         */
        measureLayout(relativeToNativeComponentRef, onSuccess, onFail) {
            if (!root.current) {
                return;
            }

            root.current.measureLayout(relativeToNativeComponentRef, onSuccess, onFail);
        },
    }));

    const itemColor = theme.text;

    // Windows will reuse the text color of the select for each one of the options
    // so we might need to color accordingly so it doesn't blend with the background.
    const pickerPlaceholder = Object.keys(placeholder).length > 0 ? {...placeholder, color: itemColor} : {};

    const hasError = !!errorText;

    // Disable Tab focus on mobile to prevent soft keyboard navigation jumping to picker (#25759)
    const pickerTabIndex = isMobile() ? -1 : 0;

    const selectedItem = items.find((item) => item.value === value);
    const selectedLabel = selectedItem?.label ?? '';
    const defaultAccessibilityLabel = accessibilityLabel ?? label ?? selectedLabel;
    let enhancedAccessibilityLabel;
    if (!defaultAccessibilityLabel) {
        enhancedAccessibilityLabel = selectedLabel || '';
    } else {
        enhancedAccessibilityLabel = selectedLabel
            ? `${defaultAccessibilityLabel}${shouldAnnounceSelectedLabel ? `, ${selectedLabel}` : ''}, ${translate(isHighlighted ? 'common.expanded' : 'common.collapsed')}`
            : defaultAccessibilityLabel;
    }

    if (isDisabled && shouldShowOnlyTextWhenDisabled) {
        return (
            <View>
                {!!label && (
                    <Text
                        style={[styles.textLabelSupporting, styles.mb1]}
                        numberOfLines={1}
                    >
                        {label}
                    </Text>
                )}
                <Text numberOfLines={1}>{typeof value === 'string' || typeof value === 'number' ? value : null}</Text>
                {!!hintText && <Text style={[styles.textLabel, styles.colorMuted, formSpacingStyles.fieldHelpMessage]}>{hintText}</Text>}
            </View>
        );
    }

    const actualAccessibilityLabel = shouldUseCustomAccessibilityLabel ? enhancedAccessibilityLabel : defaultAccessibilityLabel;

    return (
        <>
            <View
                ref={root}
                style={[
                    styles.pickerContainer,
                    isDisabled && shouldAllowDisabledStyle && styles.inputDisabled,
                    containerStyles,
                    isHighlighted && styles.borderColorFocus,
                    hasError && styles.borderColorDanger,
                ]}
            >
                {!!label && <Text style={[styles.pickerLabel, styles.textLabelSupporting, styles.pointerEventsNone]}>{label}</Text>}
                <RNPickerSelect
                    onValueChange={onValueChange}
                    // We add a text color to prevent white text on white background dropdown items on Windows
                    items={items.map((item) => ({...item, color: itemColor}))}
                    style={size === 'normal' ? styles.picker(isDisabled, backgroundColor) : styles.pickerSmall(isDisabled, backgroundColor)}
                    useNativeAndroidPickerStyle={false}
                    placeholder={pickerPlaceholder}
                    value={value}
                    Icon={iconToRender}
                    disabled={isDisabled}
                    fixAndroidTouchableBug
                    onOpen={enableHighlight}
                    onClose={disableHighlight}
                    textInputProps={{
                        allowFontScaling: false,
                        accessibilityRole: CONST.ROLE.COMBOBOX,
                        accessibilityLabel: actualAccessibilityLabel,
                        importantForAccessibility: 'no-hide-descendants',
                    }}
                    touchableDoneProps={{
                        accessibilityRole: CONST.ROLE.BUTTON,
                        accessibilityLabel: translate('common.dismiss'),
                    }}
                    touchableWrapperProps={{
                        accessible: true,
                        accessibilityRole: CONST.ROLE.COMBOBOX,
                        accessibilityLabel: actualAccessibilityLabel,
                    }}
                    doneText={translate('common.done')}
                    dismissText={translate('common.dismiss')}
                    pickerProps={{
                        ref: picker,
                        tabIndex: pickerTabIndex,
                        onFocus: enableHighlight,
                        onBlur: () => {
                            disableHighlight();
                            onBlur();
                        },
                        accessibilityLabel: actualAccessibilityLabel,
                        accessibilityRole: CONST.ROLE.COMBOBOX,
                        ...additionalPickerEvents(enableHighlight, (inputValue, index) => {
                            onValueChange(inputValue, index);
                            disableHighlight();
                        }),
                    }}
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the picker library types this prop as a ref to the ScrollView component type, not to its mounted instance, so no scroll view ref matches it; fixing it needs the picker library's type and scroll callback, then a version bump here (BasePicker is the only caller). The context ref is passed through unchanged as before
                    scrollViewRef={context?.scrollViewRef as PickerSelectProps['scrollViewRef']}
                    scrollViewContentOffsetY={context?.contentOffsetY}
                />
            </View>
            <FormHelpMessage
                message={errorText}
                style={formSpacingStyles.fieldHelpMessage}
            />
            {!!hintText && <Text style={[styles.textLabel, styles.colorMuted, formSpacingStyles.fieldHelpMessage]}>{hintText}</Text>}
        </>
    );
}

function BasePicker<TPickerValue>(props: BasePickerProps<TPickerValue>) {
    return <BasePickerImpl {...(props as BasePickerProps<unknown>)} />;
}

export default BasePicker;
