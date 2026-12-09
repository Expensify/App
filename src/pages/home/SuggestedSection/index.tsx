import PrevNextButtons from '@components/PrevNextButtons';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import React, {useState} from 'react';
import {View} from 'react-native';

import type {SuggestedItemKey} from './useSuggestedItems';

import SuggestedRow from './SuggestedRow';
import useSuggestedItems from './useSuggestedItems';

type SuggestedSectionProps = {
    /** Suggested only shows once Getting started is known to be hidden, so the two never show together */
    isGettingStartedVisible: boolean | undefined;
};

/** Optional suggestions for features that would help the user, shown one at a time with paging. */
function SuggestedSection({isGettingStartedVisible}: SuggestedSectionProps) {
    // The suggestions read several Onyx keys and, in the mobile apps, the device wallet, so skip them while Getting started shows
    if (isGettingStartedVisible !== false) {
        return null;
    }

    return <SuggestedSectionContent />;
}

function SuggestedSectionContent() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const items = useSuggestedItems();
    const [selection, setSelection] = useState<{key?: SuggestedItemKey; index: number}>({index: 0});

    if (items.length === 0) {
        return null;
    }

    // Follow the suggestion the user is on when others drop out. If it drops out itself, the next one takes its place, or the previous one when it was last.
    const selectedKeyIndex = items.findIndex((suggestion) => suggestion.key === selection.key);
    const index = selectedKeyIndex === -1 ? Math.min(selection.index, items.length - 1) : selectedKeyIndex;
    const item = items.at(index);
    const selectIndex = (newIndex: number) => setSelection({key: items.at(newIndex)?.key, index: newIndex});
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
                    onPrevious={() => selectIndex(index - 1)}
                    onNext={() => selectIndex(index + 1)}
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
