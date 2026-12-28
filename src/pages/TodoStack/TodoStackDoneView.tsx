/** The page a to-do stack shows once every card is done or skipped. */
import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';
import LottieAnimations from '@components/LottieAnimations';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Accessibility from '@libs/Accessibility';
import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';

type TodoStackDoneViewProps = {
    /** What the stack tells the user once it's done, such as how many skipped to-dos still wait */
    description: string;
    closeSentryLabel: SentryLabel;
};

function TodoStackDoneView({description, closeSentryLabel}: TodoStackDoneViewProps) {
    const styles = useThemeStyles();
    const StyleUtils = useStyleUtils();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['ThumbsUpStars']);
    const isReduceMotionEnabled = Accessibility.useReducedMotion();

    return (
        <ConfirmationPage>
            <ConfirmationPage.Content>
                {/* A small thumbs up that pops in once with its stars, so finishing the queue feels like a reward without taking over
                    the page. The animation starts from an empty frame, so with reduced motion the still picture shows instead. */}
                <ConfirmationPage.Illustration
                    illustration={isReduceMotionEnabled ? illustrations.ThumbsUpStars : LottieAnimations.ThumbsUpStars}
                    illustrationStyle={StyleUtils.getWidthAndHeightStyle(variables.todoStackDoneIllustrationSize)}
                    shouldLoop={false}
                />
                <ConfirmationPage.Heading>{translate('todoStack.allDoneTitle')}</ConfirmationPage.Heading>
                <ConfirmationPage.Description style={styles.textSupporting}>{description}</ConfirmationPage.Description>
            </ConfirmationPage.Content>
            <FixedFooter>
                <ConfirmationPage.PrimaryButton
                    text={translate('common.done')}
                    sentryLabel={closeSentryLabel}
                    onPress={() => Navigation.goBack()}
                />
            </FixedFooter>
        </ConfirmationPage>
    );
}

export default TodoStackDoneView;
