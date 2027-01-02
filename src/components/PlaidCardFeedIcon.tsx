import {useCompanyCardBankIcons, useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React, {useState} from 'react';
import {View} from 'react-native';

import ActivityIndicator from './ActivityIndicator';
import Icon from './Icon';
import Image from './Image';
import CardIconSkeleton from './Skeletons/CardIconSkeleton';

type PlaidCardFeedIconProps = {
    plaidUrl: string;
    style?: StyleProp<ViewStyle>;
    isLarge?: boolean;
    isSmall?: boolean;
    useSkeleton?: boolean;
    /** Width in px for isSmall badges; standalone icons keep their preset. */
    width?: number;
    /** Height in px for isSmall badges; standalone icons keep their preset. */
    height?: number;
    testID?: string;
};

function PlaidCardFeedIcon({plaidUrl, style, isLarge, isSmall, useSkeleton = false, width, height, testID}: PlaidCardFeedIconProps) {
    const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const isBrokenImage = brokenUrl === plaidUrl;
    const loading = loadedUrl !== plaidUrl && !isBrokenImage;
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const companyCardBankIcons = useCompanyCardBankIcons();
    const presetWidth = isLarge ? variables.cardPreviewWidth : variables.cardIconWidth;
    const presetHeight = isLarge ? variables.cardPreviewHeight : variables.cardIconHeight;

    const plaidImageStyle = isLarge ? styles.plaidIcon : styles.plaidIconSmall;
    const iconWidth = isSmall ? (width ?? variables.cardMiniatureWidth) : presetWidth;
    const iconHeight = isSmall ? (height ?? variables.cardMiniatureHeight) : presetHeight;
    const smallLogoSize = Math.round(iconHeight * (variables.iconSizeXSmall / variables.cardMiniatureHeight));
    const plaidLoadedStyle = isSmall ? [styles.plaidIconExtraSmall, StyleUtils.getWidthAndHeightStyle(smallLogoSize)] : plaidImageStyle;

    return (
        <View
            style={[style]}
            testID={testID}
        >
            {isBrokenImage ? (
                <Icon
                    src={illustrations.GenericCompanyCardLarge}
                    height={iconHeight}
                    width={iconWidth}
                    additionalStyles={isSmall ? styles.cardMiniature : styles.cardIcon}
                />
            ) : (
                <>
                    {/* eslint-disable-next-line react-native-a11y/has-valid-accessibility-ignores-invert-colors -- Custom Image wrapper does not support this prop. */}
                    <Image
                        source={{uri: plaidUrl}}
                        style={plaidLoadedStyle}
                        cachePolicy="memory-disk"
                        onError={() => setBrokenUrl(plaidUrl)}
                        onLoadEnd={() => setLoadedUrl(plaidUrl)}
                    />
                    {loading && useSkeleton && (
                        <CardIconSkeleton
                            width={iconWidth}
                            height={iconHeight}
                        />
                    )}
                    {loading && !useSkeleton && (
                        <View style={[styles.justifyContentCenter, StyleUtils.getWidthAndHeightStyle(iconWidth, iconHeight)]}>
                            <ActivityIndicator size={isSmall ? Math.min(variables.iconSizeXSmall, iconHeight) : variables.iconSizeNormal} />
                        </View>
                    )}
                    {!loading && (
                        <Icon
                            src={isLarge ? companyCardFeedIcons.PlaidCompanyCardDetailLarge : companyCardBankIcons.PlaidCompanyCardDetail}
                            height={iconHeight}
                            width={iconWidth}
                            additionalStyles={isSmall && styles.cardMiniature}
                        />
                    )}
                </>
            )}
        </View>
    );
}

export default PlaidCardFeedIcon;
