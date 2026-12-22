/**
 * The card that announces the flat navigation: the look of the product marketing window, with a pointer on its left
 * side that points at the navigation bar.
 */
import Button from '@components/Button';
import ImageSVG from '@components/ImageSVG';
import Text from '@components/Text';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useTheme from '@hooks/useTheme';
import useThemeStyles from '@hooks/useThemeStyles';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import {View} from 'react-native';

type FlatNavAnnouncementCardProps = {
    /** Distance from the top of the navigation bar to the middle of the row the pointer points at */
    anchorCenterY: number;

    onDismiss: () => void;
};

function FlatNavAnnouncementCard({anchorCenterY, onDismiss}: FlatNavAnnouncementCardProps) {
    const styles = useThemeStyles();
    const theme = useTheme();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Binoculars']);
    // The card takes the palette opposite to the app's, as the product marketing window does.
    const isLightCard = theme.colorScheme === CONST.COLOR_SCHEME.DARK;
    const cardColorStyle = isLightCard ? styles.productMarketingWindowContainerLight : styles.productMarketingWindowContainerDark;

    return (
        <View
            style={[styles.flatNavAnnouncementCard(anchorCenterY), styles.productMarketingWindowContainer, styles.productMarketingWindowContainerWide, cardColorStyle, styles.p5]}
            testID="FlatNavAnnouncementCard"
        >
            <View
                style={[styles.flatNavAnnouncementPointer, cardColorStyle]}
                pointerEvents="none"
            />
            <View
                style={[
                    styles.productMarketingWindowIllustrationContainer,
                    isLightCard ? styles.productMarketingWindowIllustrationContainerLight : styles.productMarketingWindowIllustrationContainerDark,
                    styles.mb4,
                ]}
            >
                <ImageSVG
                    src={illustrations.Binoculars}
                    width={variables.productMarketingWindowIllustrationSize}
                    height={variables.productMarketingWindowIllustrationSize}
                    contentFit="contain"
                />
            </View>
            <Text
                variant="textStrong"
                style={isLightCard ? styles.productMarketingWindowHeadingLight : styles.productMarketingWindowHeadingDark}
            >
                {translate('flatNavAnnouncement.title')}
            </Text>
            <Text
                variant="label"
                style={[isLightCard ? styles.productMarketingWindowBodyLight : styles.productMarketingWindowBodyDark, styles.mt0Half]}
            >
                {translate('flatNavAnnouncement.body')}
            </Text>
            <Button
                size={CONST.BUTTON_SIZE.SMALL}
                style={styles.mt4}
                innerStyles={isLightCard ? styles.productMarketingWindowDismissButtonLight : styles.productMarketingWindowDismissButtonDark}
                hoverStyles={styles.productMarketingWindowDismissButtonHovered}
                onPress={onDismiss}
                sentryLabel={CONST.SENTRY_LABEL.FLAT_NAV_ANNOUNCEMENT.DISMISS}
            >
                <Button.Text style={isLightCard ? styles.productMarketingWindowDismissButtonTextLight : styles.productMarketingWindowDismissButtonTextDark}>
                    {translate('common.dismiss')}
                </Button.Text>
            </Button>
        </View>
    );
}

export default FlatNavAnnouncementCard;
