import {useCompanyCardBankIcons, useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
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

    /** Overrides the miniature width. Read only with `isSmall`. */
    width?: number;

    /** Overrides the miniature height. Read only with `isSmall`. */
    height?: number;
};

function PlaidCardFeedIcon({plaidUrl, style, isLarge, isSmall, useSkeleton = false, width: miniatureWidth, height: miniatureHeight}: PlaidCardFeedIconProps) {
    const [brokenUrl, setBrokenUrl] = useState<string | null>(null);
    const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
    const isBrokenImage = brokenUrl === plaidUrl;
    const loading = loadedUrl !== plaidUrl && !isBrokenImage;
    const styles = useThemeStyles();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();
    const companyCardBankIcons = useCompanyCardBankIcons();
    const width = isLarge ? variables.cardPreviewWidth : variables.cardIconWidth;
    const height = isLarge ? variables.cardPreviewHeight : variables.cardIconHeight;

    const plaidImageStyle = isLarge ? styles.plaidIcon : styles.plaidIconSmall;
    const iconWidth = isSmall ? (miniatureWidth ?? variables.cardMiniatureWidth) : width;
    const iconHeight = isSmall ? (miniatureHeight ?? variables.cardMiniatureHeight) : height;
    const plaidLoadedStyle = isSmall ? styles.plaidIconExtraSmall : plaidImageStyle;

    return (
        <View style={[style]}>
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
                        <View style={[styles.justifyContentCenter, {width: iconWidth, height: iconHeight}]}>
                            <ActivityIndicator size={isSmall ? 10 : 20} />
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
