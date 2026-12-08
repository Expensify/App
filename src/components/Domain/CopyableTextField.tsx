import ActivityIndicator from '@components/ActivityIndicator';
import Button from '@components/Button';
import CopyTextToClipboard from '@components/CopyTextToClipboard';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useRecordableAccessibilityLabel from '@hooks/useRecordableAccessibilityLabel';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {ForwardedFSClassProps} from '@libs/Fullstory/types';

import CONST from '@src/CONST';

import type {StyleProp, TextStyle, ViewStyle} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

type CopyableTextFieldProps = ForwardedFSClassProps & {
    /** Text to display and to copy */
    value?: string;

    /** Should an activity indicator be shown instead of the text and button */
    isLoading?: boolean;

    /** Custom styles for the outer most View */
    style?: StyleProp<ViewStyle>;

    textStyle?: StyleProp<TextStyle>;

    /** Whether the text field should be expandable */
    shouldDisplayShowMoreButton?: boolean;
};

function CopyableTextField({value, isLoading = false, style, textStyle, shouldDisplayShowMoreButton = false, forwardedFSClass}: CopyableTextFieldProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();

    const [expanded, setExpanded] = useState(false);
    // On Android, Text labels itself with its string children, which FullStory records even when the text is masked
    const valueAccessibilityLabel = useRecordableAccessibilityLabel(value ?? '', forwardedFSClass);
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow']);

    return (
        <View style={[styles.qbdSetupLinkBox, styles.border, styles.gap4, styles.justifyContentCenter, styles.alignItemsCenter, style]}>
            {isLoading ? (
                <ActivityIndicator color={theme.text} />
            ) : (
                <>
                    <View style={[styles.w100, styles.flexRow, styles.gap2, styles.justifyContentBetween, styles.alignItemsCenter]}>
                        <Text
                            style={[styles.copyableTextField, textStyle]}
                            numberOfLines={!shouldDisplayShowMoreButton || expanded ? undefined : 4}
                            fsClass={forwardedFSClass}
                            accessibilityLabel={valueAccessibilityLabel}
                        >
                            {value ?? ''}
                        </Text>
                        <CopyTextToClipboard
                            urlToCopy={value ?? ''}
                            styles={styles.copyableTextFieldButton}
                            iconStyles={styles.mr0}
                            shouldHaveActiveBackground
                            shouldUseButtonBackground
                            inline={false}
                        />
                    </View>
                    {shouldDisplayShowMoreButton && (
                        <Button
                            sentryLabel={CONST.SENTRY_LABEL.DOMAIN.COPYABLE_TEXT_FIELD.SHOW_MORE_TOGGLE}
                            size={CONST.BUTTON_SIZE.SMALL}
                            onPress={() => setExpanded((current) => !current)}
                        >
                            <Button.Text>{translate(expanded ? 'common.showLess' : 'common.showMore')}</Button.Text>
                            <Button.Icon src={expanded ? icons.UpArrow : icons.DownArrow} />
                        </Button>
                    )}
                </>
            )}
        </View>
    );
}

export default CopyableTextField;
