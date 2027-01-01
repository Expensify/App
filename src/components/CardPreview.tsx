import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {getCardFeedTextColor} from '@libs/CardUtils';

import variables from '@styles/variables';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';
import type IconAsset from '@src/types/utils/IconAsset';

import type {ReactNode} from 'react';
import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {View} from 'react-native';

import ImageSVG from './ImageSVG';
import Text from './Text';

type CardPreviewProps = {
    /** Optional overlay image rendered on top of the card. */
    overlayImage?: IconAsset;

    /** Styles for overlay container (absolute positioning, size, etc.). */
    overlayContainerStyle?: StyleProp<ViewStyle>;

    /** Content printed on the card face, e.g. CardPreview.CardHolder */
    children?: ReactNode;
};

/** Cardholder name printed on the card face */
function CardHolder() {
    const styles = useThemeStyles();
    const [privatePersonalDetails] = useOnyx(ONYXKEYS.PRIVATE_PERSONAL_DETAILS);
    const [session] = useOnyx(ONYXKEYS.SESSION);

    const {legalFirstName, legalLastName} = privatePersonalDetails ?? {};
    const cardHolder = legalFirstName && legalLastName ? `${legalFirstName} ${legalLastName}` : (session?.email ?? '');

    return (
        <Text
            style={[styles.walletCardHolder, {color: getCardFeedTextColor(CONST.EXPENSIFY_CARD.BANK)}]}
            numberOfLines={1}
            ellipsizeMode="tail"
            fsClass={CONST.FULLSTORY.CLASS.MASK}
        >
            {cardHolder}
        </Text>
    );
}

function CardPreview({overlayImage, overlayContainerStyle, children}: CardPreviewProps) {
    const styles = useThemeStyles();
    const lazyIllustrations = useMemoizedLazyIllustrations(['ExpensifyCardImage']);

    return (
        <View
            style={[
                styles.pRelative,
                styles.alignSelfCenter,
                {
                    width: variables.cardPreviewWidth,
                    ...(overlayImage ? {height: variables.cardScarfOverlayHeight} : {}),
                },
            ]}
        >
            <View style={styles.walletCard}>
                <ImageSVG
                    contentFit="contain"
                    src={lazyIllustrations.ExpensifyCardImage}
                    pointerEvents="none"
                    height={variables.cardPreviewHeight}
                    width={variables.cardPreviewWidth}
                />
                {children}
            </View>
            {!!overlayImage && (
                <View
                    pointerEvents="none"
                    style={[styles.pAbsolute, overlayContainerStyle]}
                >
                    <ImageSVG
                        src={overlayImage}
                        contentFit="contain"
                        width="100%"
                        height="100%"
                    />
                </View>
            )}
        </View>
    );
}

CardPreview.CardHolder = CardHolder;

export default CardPreview;
