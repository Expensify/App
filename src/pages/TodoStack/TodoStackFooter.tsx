/** The footer of a to-do stack: an optional hint, then the card's buttons side by side. */
import FixedFooter from '@components/FixedFooter';
import Icon from '@components/Icon';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {PropsWithChildren} from 'react';

import React from 'react';
import {View} from 'react-native';

type TodoStackFooterProps = PropsWithChildren<{
    /** Shown above the buttons, such as why the card can only be skipped */
    hint?: string;
}>;

function TodoStackFooter({hint, children}: TodoStackFooterProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const icons = useMemoizedLazyExpensifyIcons(['Info']);

    return (
        <FixedFooter style={styles.pt4}>
            {!!hint && (
                <View style={[styles.flexRow, styles.alignItemsCenter, styles.justifyContentCenter, styles.gap2, styles.mb4]}>
                    <Icon
                        src={icons.Info}
                        fill={theme.icon}
                        width={variables.iconSizeSmall}
                        height={variables.iconSizeSmall}
                    />
                    <Text style={[styles.textLabelSupporting, styles.textAlignCenter, styles.flexShrink1]}>{hint}</Text>
                </View>
            )}
            <View style={[styles.flexRow, styles.gap2]}>{children}</View>
        </FixedFooter>
    );
}

export default TodoStackFooter;
