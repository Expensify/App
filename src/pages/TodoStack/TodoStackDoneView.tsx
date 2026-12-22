import ConfirmationPage from '@components/ConfirmationPage';
import FixedFooter from '@components/FixedFooter';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useStyleUtils from '@hooks/useStyleUtils';
import useThemeStyles from '@hooks/useThemeStyles';

import Navigation from '@libs/Navigation/Navigation';

import variables from '@styles/variables';

import type {SentryLabel} from '@src/types/utils/SentryLabel';

import React from 'react';
import Animated, {ZoomIn} from 'react-native-reanimated';

type TodoStackDoneViewProps = {
    /** What the stack tells the user once it's done, such as how many skipped to-dos still wait */
    description: string;

    /** Label of the button that closes the stack */
    closeSentryLabel: SentryLabel;
};

/** The page a to-do stack shows once every card is done or skipped. */
function TodoStackDoneView({description, closeSentryLabel}: TodoStackDoneViewProps) {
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
                        illustrationStyle={StyleUtils.getWidthAndHeightStyle(variables.todoStackDoneIllustrationSize)}
                    />
                </Animated.View>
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
