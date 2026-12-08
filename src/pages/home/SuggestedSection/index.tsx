import PrevNextButtons from '@components/PrevNextButtons';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import React, {useState} from 'react';
import {View} from 'react-native';

import SuggestedRow from './SuggestedRow';
import useSuggestedItems from './useSuggestedItems';

type SuggestedSectionProps = {
    /** Suggested only shows once Getting started is known to be hidden, so the two never show together */
    isGettingStartedVisible: boolean | undefined;
};

/** Optional suggestions for features that would help the user, shown one at a time with paging. */
function SuggestedSection({isGettingStartedVisible}: SuggestedSectionProps) {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const items = useSuggestedItems();
    const [selectedIndex, setSelectedIndex] = useState(0);

    if (isGettingStartedVisible !== false || items.length === 0) {
        return null;
    }

    // A completed suggestion drops out of the list, so keep the index inside it
    const index = Math.min(selectedIndex, items.length - 1);
    const item = items.at(index);
    if (!item) {
        return null;
    }

    const pagination =
        items.length > 1 ? (
            <View style={[styles.flexRow, styles.alignItemsCenter, styles.gap2]}>
                <Text style={styles.textLabelSupporting}>{translate('common.currentOfTotal', {current: index + 1, total: items.length})}</Text>
                <PrevNextButtons
                    isPrevButtonDisabled={index === 0}
                    isNextButtonDisabled={index === items.length - 1}
                    onPrevious={() => setSelectedIndex(index - 1)}
                    onNext={() => setSelectedIndex(index + 1)}
                />
            </View>
        ) : undefined;

    return (
        <View testID="suggested-section">
            <WidgetContainer
                title={translate('homePage.suggestedSection.title')}
                titleRightContent={pagination}
                containerStyles={styles.getWidgetContainerBottomPaddingStyle(shouldUseNarrowLayout)}
            >
                <SuggestedRow
                    key={item.key}
                    item={item}
                />
            </WidgetContainer>
        </View>
    );
}

export default SuggestedSection;
