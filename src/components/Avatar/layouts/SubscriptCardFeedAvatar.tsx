import AvatarFromIcon from '@components/Avatar/AvatarFromIcon';
import AvatarTooltip from '@components/Avatar/tooltips/AvatarTooltip';
import Icon from '@components/Icon';
import PlaidCardFeedIcon from '@components/PlaidCardFeedIcon';

import {useCompanyCardFeedIcons} from '@hooks/useCompanyCardIcons';
import useStyleUtils from '@hooks/useStyleUtils';
import useTheme from '@hooks/useTheme';
import useThemeIllustrations from '@hooks/useThemeIllustrations';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardFeedIcon, getPlaidInstitutionIconUrl, getPlaidInstitutionId} from '@libs/CardUtils';

import variables from '@styles/variables';

import type {Icon as IconType} from '@src/types/onyx/OnyxCommon';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import type {BaseAvatarProps} from './types';

import SubscriptAvatarFrame from './SubscriptAvatarFrame';

type SubscriptCardFeedAvatarProps = BaseAvatarProps & {
    primaryAvatar: IconType;

    /**
     * Bank name of the card feed displayed as the avatar subscript.
     * Raw text is accepted because getCardFeedIcon resolves legacy and unknown values.
     */
    cardFeed: string;

    cardFeedIconSize?: {width: number; height: number};

    containerStyle?: StyleProp<ViewStyle>;
};

/** `SubscriptCardFeedAvatar` renders a primary avatar with a card-feed icon overlaid as a subscript in the bottom-right corner. */
function SubscriptCardFeedAvatar({
    primaryAvatar,
    cardFeed,
    size,
    backdropColor,
    fallbackDisplayName,
    containerStyle,
    cardFeedIconSize = {
        width: variables.cardAvatarWidth,
        height: variables.cardAvatarHeight,
    },
}: SubscriptCardFeedAvatarProps) {
    const theme = useTheme();
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const illustrations = useThemeIllustrations();
    const companyCardFeedIcons = useCompanyCardFeedIcons();

    return (
        <SubscriptAvatarFrame
            size={size}
            containerStyle={containerStyle}
            primary={
                <AvatarTooltip
                    avatar={primaryAvatar}
                    fallbackDisplayName={fallbackDisplayName}
                >
                    <AvatarFromIcon
                        containerStyles={StyleUtils.getWidthAndHeightStyle(StyleUtils.getAvatarSize(size))}
                        icon={primaryAvatar}
                        size={size}
                        testID="Avatar-Subscript-MainAvatar"
                    />
                </AvatarTooltip>
            }
            secondary={
                <View
                    style={[
                        // Nullish coalescing thinks that empty strings are truthy, thus I'm using OR operator
                        StyleUtils.getBorderColorStyle(backdropColor || theme.sidebar),
                        StyleUtils.getAvatarSubscriptIconContainerStyle(cardFeedIconSize.width, cardFeedIconSize.height),
                        styles.dFlex,
                        styles.justifyContentCenter,
                    ]}
                >
                    {getPlaidInstitutionId(cardFeed) ? (
                        <PlaidCardFeedIcon
                            plaidUrl={getPlaidInstitutionIconUrl(cardFeed)}
                            isSmall
                            width={cardFeedIconSize.width}
                            height={cardFeedIconSize.height}
                            style={styles.alignSelfCenter}
                            testID="Avatar-Subscript-CardIcon"
                        />
                    ) : (
                        <Icon
                            src={getCardFeedIcon(cardFeed, illustrations, companyCardFeedIcons)}
                            width={cardFeedIconSize.width}
                            height={cardFeedIconSize.height}
                            additionalStyles={styles.alignSelfCenter}
                            testID="Avatar-Subscript-CardIcon"
                        />
                    )}
                </View>
            }
        />
    );
}

export default SubscriptCardFeedAvatar;
