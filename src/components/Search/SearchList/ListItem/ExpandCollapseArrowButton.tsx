import Icon from '@components/Icon';
import {PressableWithFeedback} from '@components/Pressable';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

type ExpandCollapseArrowButtonProps = {
    isExpanded?: boolean;

    onPress: () => void;
};

function ExpandCollapseArrowButton({isExpanded, onPress}: ExpandCollapseArrowButtonProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const {isLargeScreenWidth} = useResponsiveLayout();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['UpArrow', 'DownArrow']);

    return (
        <PressableWithFeedback
            onPress={onPress}
            style={[styles.pl3, styles.justifyContentCenter, styles.alignItemsEnd]}
            accessibilityRole={CONST.ROLE.BUTTON}
            accessibilityLabel={isExpanded ? translate('common.collapse') : translate('common.expand')}
            sentryLabel={CONST.SENTRY_LABEL.SEARCH.REPORT_EXPAND_COLLAPSE}
        >
            {({hovered}) => (
                <Icon
                    src={isExpanded ? icons.UpArrow : icons.DownArrow}
                    fill={theme.icon}
                    additionalStyles={!hovered && styles.opacitySemiTransparent}
                    size={isLargeScreenWidth ? CONST.ICON_SIZE.SMALL : undefined}
                />
            )}
        </PressableWithFeedback>
    );
}

export default ExpandCollapseArrowButton;
