/** Stands in for a member ranking with no one to rank because rules or an AI agent handled every report of its stage. That is a good result, so it is celebrated rather than shown as an empty chart. */
import ImageSVG from '@components/ImageSVG';
import Text from '@components/Text';

import {useMemoizedLazyIllustrations} from '@hooks/useLazyAsset';
import useLocalize from '@hooks/useLocalize';
import useThemeStyles from '@hooks/useThemeStyles';

import React from 'react';
import {View} from 'react-native';

type InsightsFullyAutomatedStateProps = {
    /** Sentence saying how the reports of the chart's stage were handled */
    description: string;
    testID?: string;
};

function InsightsFullyAutomatedState({description, testID}: InsightsFullyAutomatedStateProps) {
    const styles = useThemeStyles();
    const {translate} = useLocalize();
    const illustrations = useMemoizedLazyIllustrations(['Fireworks']);

    return (
        <View
            testID={testID}
            style={styles.forYouEmptyStateContainer}
        >
            <ImageSVG
                src={illustrations.Fireworks}
                width={styles.emptyStateFireworksStaticIllustration.width}
                height={styles.emptyStateFireworksStaticIllustration.height}
            />
            <View style={styles.forYouEmptyStateTextContainer}>
                <Text style={styles.forYouEmptyStateTitle}>{translate('insightsPage.fullyAutomated.title')}</Text>
                <Text style={styles.forYouEmptyStateDescription}>{description}</Text>
            </View>
        </View>
    );
}

export default InsightsFullyAutomatedState;
