/** Error state shown in place of the Details panel's content when its request fails */
import FullPageErrorView from '@components/BlockingViews/FullPageErrorView';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import variables from '@styles/variables';

import type {StyleProp, ViewStyle} from 'react-native';

import React from 'react';

type InsightsDetailsSectionErrorProps = {
    /** Whether the request got no response, which shows a refresh prompt instead of an error */
    isStale: boolean;

    /** Style of the view around the error */
    style?: StyleProp<ViewStyle>;

    onRetry: () => void;
};

function InsightsDetailsSectionError({isStale, style, onRetry}: InsightsDetailsSectionErrorProps) {
    const {translate} = useLocalize();
    const {shouldUseNarrowLayout} = useResponsiveLayout();

    if (isStale) {
        return (
            <FullPageErrorView
                shouldShow
                style={style}
                title={translate('search.searchResults.staleResults.title')}
                subtitle={translate('search.searchResults.staleResults.subtitle')}
                illustration="ChartSync"
                illustrationWidth={variables.iconSizeUltraLarge}
                illustrationHeight={variables.iconSizeUltraLarge}
                buttonTranslationKey="search.searchResults.staleResults.buttonText"
                onButtonPress={onRetry}
            />
        );
    }

    return (
        <FullPageErrorView
            shouldShow
            style={style}
            title={translate('errorPage.title', {isBreakLine: shouldUseNarrowLayout})}
            subtitle={translate('errorPage.subtitle')}
            buttonTranslationKey="common.tryAgain"
            onButtonPress={onRetry}
        />
    );
}

export default InsightsDetailsSectionError;
