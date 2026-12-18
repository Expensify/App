import ImageSVG from '@components/ImageSVG';
import QRCode from '@components/QRCode';
import Text from '@components/Text';

import {useMemoizedLazyExpensifyIcons} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';
import useWindowDimensions from '@hooks/useWindowDimensions';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import type {LayoutChangeEvent} from 'react-native';
import type {Svg} from 'react-native-svg';

import React, {useImperativeHandle, useRef, useState} from 'react';
import {View} from 'react-native';

import type {QRShareProps} from './types';

const QR_CODE_LANDSCAPE_SIZE_RATIO = 0.25;
const MAX_QR_CODE_LANDSCAPE_SIZE = CONST.QR.DEFAULT_LOGO_SIZE;

function QRShare({
    url,
    title,
    subtitle,
    logo,
    svgLogo,
    svgLogoFillColor,
    logoBackgroundColor,
    logoRatio,
    logoMarginRatio,
    shouldShowExpensifyLogo = true,
    additionalStyles,
    size,
    ref,
    children,
}: QRShareProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    // The box is sized to the RHP's default width, so it has to tell full-screen mobile apart from an RHP, which shouldUseNarrowLayout lumps together
    // eslint-disable-next-line rulesdir/prefer-shouldUseNarrowLayout-instead-of-isSmallScreenWidth
    const {isSmallScreenWidth, isInLandscapeMode} = useResponsiveLayout();
    const {windowWidth, windowHeight} = useWindowDimensions();
    const qrCodeContainerWidth = isSmallScreenWidth ? windowWidth : variables.rhpWidth;
    const icons = useMemoizedLazyExpensifyIcons(['ExpensifyWordmark']);

    const landscapeQrCodeSize = isInLandscapeMode ? Math.min(QR_CODE_LANDSCAPE_SIZE_RATIO * windowHeight, MAX_QR_CODE_LANDSCAPE_SIZE) : undefined;

    const {formatPhoneNumber, translate} = useLocalize();

    const [qrCodeSize, setQrCodeSize] = useState<number>(qrCodeContainerWidth - styles.ph5.paddingHorizontal * 2 - variables.qrShareHorizontalPadding * 2);
    const svgRef = useRef<Svg | undefined>(undefined);

    useImperativeHandle(
        ref,
        () => ({
            getSvg: () => svgRef.current,
        }),
        [],
    );

    const onLayout = (event: LayoutChangeEvent) => {
        const containerWidth = event.nativeEvent.layout.width - variables.qrShareHorizontalPadding * 2 || 0;
        setQrCodeSize(Math.max(1, containerWidth));
    };

    return (
        <View
            style={[styles.shareCodeContainer, !isSmallScreenWidth && styles.shareCodeContainerWideLayout, additionalStyles]}
            onLayout={onLayout}
        >
            {shouldShowExpensifyLogo && (
                <View style={styles.expensifyQrLogo}>
                    <ImageSVG
                        contentFit="contain"
                        src={icons.ExpensifyWordmark}
                        fill={theme.QRLogo}
                    />
                </View>
            )}

            <QRCode
                getRef={(svg) => (svgRef.current = svg)}
                url={url}
                svgLogo={svgLogo}
                svgLogoFillColor={svgLogoFillColor}
                logoBackgroundColor={logoBackgroundColor}
                logo={logo}
                size={size ?? landscapeQrCodeSize ?? qrCodeSize}
                logoRatio={logoRatio}
                logoMarginRatio={logoMarginRatio}
                accessibilityLabel={translate('qrCodes.qrCode')}
            />

            {!!title && (
                <Text
                    variant="h1"
                    numberOfLines={2}
                    style={styles.qrShareTitle}
                >
                    {formatPhoneNumber(title)}
                </Text>
            )}

            {!!subtitle && (
                <Text
                    variant="label"
                    numberOfLines={2}
                    style={[styles.mt1, styles.textAlignCenter]}
                    color={theme.textSupporting}
                >
                    {formatPhoneNumber(subtitle)}
                </Text>
            )}

            {children}
        </View>
    );
}

export default QRShare;
