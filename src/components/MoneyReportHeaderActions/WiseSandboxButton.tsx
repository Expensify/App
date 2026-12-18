/**
 * The report header button that opens the Wise sandbox test tool for a sandbox payment. Never shown on production.
 */
import Button from '@components/Button';
import FilterPopupButton from '@components/Search/FilterDropdowns/FilterPopupButton';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';

import type {WiseSandboxPanelProps} from './WiseSandboxPanel';

import WiseSandboxPanel from './WiseSandboxPanel';

const POPOVER_ANCHOR_ALIGNMENT = {
    horizontal: CONST.MODAL.ANCHOR_ORIGIN_HORIZONTAL.RIGHT,
    vertical: CONST.MODAL.ANCHOR_ORIGIN_VERTICAL.TOP,
} as const;

/** The panel stays open after a press so testers see the payment move */
function WiseSandboxButton({reportID, transferState}: WiseSandboxPanelProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const icons = useMemoizedLazyExpensifyIcons(['DownArrow']);

    const renderPanel = () => (
        <WiseSandboxPanel
            reportID={reportID}
            transferState={transferState}
        />
    );

    return (
        <FilterPopupButton
            popoverAnchorAlignment={POPOVER_ANCHOR_ALIGNMENT}
            PopoverComponent={renderPanel}
            renderButton={({ref, onPress}) => (
                <Button
                    ref={ref}
                    size={CONST.BUTTON_SIZE.MEDIUM}
                    innerStyles={[StyleUtils.getDropDownButtonHeight(CONST.DROPDOWN_BUTTON_SIZE.MEDIUM), styles.dropDownButtonCartIconView]}
                    sentryLabel={CONST.SENTRY_LABEL.WISE_SANDBOX_PANEL.OPEN}
                    onPress={onPress}
                >
                    <Button.Text>{translate('iou.wiseSandboxPanel.title')}</Button.Text>
                    <Button.Icon src={icons.DownArrow} />
                </Button>
            )}
        />
    );
}

export default WiseSandboxButton;
