import Icon from '@components/Icon';
import type {ExpensifyIconName} from '@components/Icon/ExpensifyIconLoader';
import type {PopoverMenuItem} from '@components/PopoverMenu';
import PopoverMenu from '@components/PopoverMenu';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import usePopoverPosition from '@hooks/usePopoverPosition';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import type {AnchorPosition} from '@styles/index';
import variables from '@styles/variables';

import CONST from '@src/CONST';
import type {InsightsGraphKey} from '@src/types/onyx';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ComponentRef} from 'react';

import React, {useRef, useState} from 'react';
import {View} from 'react-native';

import type {HomeInsightConfig} from './useHomeInsightConfigs';

type InsightTitleDropdownProps = {
    /** The insight options to list in the dropdown, in display order */
    configs: HomeInsightConfig[];

    selectedKey: InsightsGraphKey;

    /** Called with the newly selected insight key */
    onSelect: (key: InsightsGraphKey) => void;
};

const ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.LEFT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
} as const;

function InsightTitleDropdown({configs, selectedKey, onSelect}: InsightTitleDropdownProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow', 'UpArrow', 'CalendarSolid', 'User', 'Folder', 'Basket', 'Tag']) as Partial<Record<ExpensifyIconName, IconAsset>>;
    const {calculatePopoverPosition} = usePopoverPosition();

    const triggerRef = useRef<ComponentRef<typeof View>>(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [menuPosition, setMenuPosition] = useState<AnchorPosition>({horizontal: 0, vertical: 0});

    const selectedConfig = configs.find((config) => config.chart.graphKey === selectedKey) ?? configs.at(0);
    const title = selectedConfig ? translate(selectedConfig.chart.titleKey) : '';

    const openMenu = () => {
        if (!triggerRef.current) {
            return;
        }
        calculatePopoverPosition(triggerRef, ANCHOR_ALIGNMENT).then((position) => {
            setMenuPosition(position);
            setIsMenuOpen(true);
        });
    };
    const closeMenu = () => setIsMenuOpen(false);

    const menuItems: PopoverMenuItem[] = configs.map((config) => ({
        text: translate(config.chart.titleKey),
        icon: icons[config.icon],
        isSelected: config.chart.graphKey === selectedKey,
        onSelected: () => onSelect(config.chart.graphKey),
        sentryLabel: config.sentryLabel,
    }));

    return (
        <View style={styles.alignSelfStart}>
            <PressableWithFeedback
                ref={triggerRef}
                onPress={openMenu}
                role={CONST.ROLE.BUTTON}
                accessibilityLabel={title}
                sentryLabel={CONST.SENTRY_LABEL.HOME_PAGE.INSIGHT_TITLE_DROPDOWN}
                style={[styles.flexRow, styles.alignItemsCenter, styles.gap1]}
            >
                <Text style={styles.getWidgetContainerTitleStyle(theme.text)}>{title}</Text>
                <Icon
                    src={isMenuOpen ? icons.UpArrow : icons.DownArrow}
                    fill={theme.icon}
                    width={variables.iconSizeSmall}
                    height={variables.iconSizeSmall}
                />
            </PressableWithFeedback>
            <PopoverMenu
                isVisible={isMenuOpen}
                onClose={closeMenu}
                onItemSelected={closeMenu}
                menuItems={menuItems}
                anchorRef={triggerRef}
                anchorPosition={menuPosition}
                anchorAlignment={ANCHOR_ALIGNMENT}
                shouldShowRadioButton
                enableEdgeToEdgeBottomSafeAreaPadding
            />
        </View>
    );
}

export default InsightTitleDropdown;
