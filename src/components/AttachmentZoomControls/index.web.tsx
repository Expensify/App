/** Receipt controls live outside the scrolling or gesture surface. */
import Button from '@components/Button';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

import {MAX_ZOOM, MIN_ZOOM, ZOOM_STEP} from './constants';

type AttachmentZoomControlsProps = {
    zoom: number;
    onZoomChange: (zoom: number) => void;
    onReset: () => void;
};

function AttachmentZoomControls({zoom, onZoomChange, onReset}: AttachmentZoomControlsProps) {
    const styles = useThemeStyles();
    const icons = useMemoizedLazyExpensifyIcons(['ArrowCollapse', 'Minus', 'Plus']);
    const {translate, numberFormat} = useLocalize();
    return (
        <View style={[styles.pAbsolute, styles.t5, styles.r4, styles.flexRow, styles.alignItemsCenter, styles.gap1, styles.p1, styles.borderRadiusNormal, styles.appBG, styles.zIndex10]}>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                accessibilityLabel={translate('attachmentView.fit')}
                onPress={onReset}
                sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_ZOOM.RESET}
            >
                <Button.Icon src={icons.ArrowCollapse} />
            </Button>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                accessibilityLabel={translate('attachmentView.zoomOut')}
                isDisabled={zoom <= MIN_ZOOM}
                onPress={() => onZoomChange(zoom - ZOOM_STEP)}
                sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_ZOOM.OUT}
            >
                <Button.Icon src={icons.Minus} />
            </Button>
            <input
                type="range"
                role={CONST.ROLE.SLIDER}
                aria-label={translate('common.zoom')}
                aria-valuetext={numberFormat(zoom, {style: 'percent'})}
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={ZOOM_STEP}
                value={zoom}
                tabIndex={0}
                data-sentry-label={CONST.SENTRY_LABEL.ATTACHMENT_ZOOM.SLIDER}
                onChange={(event) => onZoomChange(Number(event.currentTarget.value))}
            />
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                accessibilityLabel={translate('attachmentView.zoomIn')}
                isDisabled={zoom >= MAX_ZOOM}
                onPress={() => onZoomChange(zoom + ZOOM_STEP)}
                sentryLabel={CONST.SENTRY_LABEL.ATTACHMENT_ZOOM.IN}
            >
                <Button.Icon src={icons.Plus} />
            </Button>
        </View>
    );
}

export default AttachmentZoomControls;
