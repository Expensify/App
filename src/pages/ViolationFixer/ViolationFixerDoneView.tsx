import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import CONST from '@src/CONST';

import React from 'react';
import Animated, {ZoomIn} from 'react-native-reanimated';

type ViolationFixerDoneViewProps = {
    /** How many cards the user ignored, which the description mentions */
    ignoredCount: number;
};

/** The page the violation fixer shows once every card is saved or ignored. */
function ViolationFixerDoneView({ignoredCount}: ViolationFixerDoneViewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['ThumbsUpStars']);

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content>
                {/* A small graphic that springs in, so finishing the queue feels like a reward without taking over the page. */}
                <Animated.View entering={ZoomIn.springify()}>
                    <ConfirmationPage.Illustration
                        illustration={illustrations.ThumbsUpStars}
                        illustrationStyle={StyleUtils.getWidthAndHeightStyle(variables.violationFixerDoneIllustrationSize)}
                    />
                </Animated.View>
                <ConfirmationPage.Heading>{translate('violationFixer.allDoneTitle')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>
                    {ignoredCount > 0 ? translate('violationFixer.allDoneSkippedDescription', {count: ignoredCount}) : translate('violationFixer.allDoneDescription')}
                </ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                <ConfirmationPage.PrimaryButton
                    text={translate('common.done')}
                    sentryLabel={CONST.SENTRY_LABEL.VIOLATION_FIXER.DONE_CLOSE_BUTTON}
                    onPress={() => Navigation.goBack()}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default ViolationFixerDoneView;
