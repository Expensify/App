import PrevNextButtons from '@components/PrevNextButtons';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import React, {useState} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';

import type {SuggestedItemKey} from './useSuggestedItems';

import SuggestedRow from './SuggestedRow';
import useSuggestedItems from './useSuggestedItems';

const SWIPE_ACTIVATION_OFFSET = 15;

const SWIPE_THRESHOLD = 50;

type SuggestedSectionProps = {
    /** Suggested only shows once Getting started is known to be hidden, so the two never show together */
    isGettingStartedVisible: boolean | undefined;
};

function SuggestedSection({isGettingStartedVisible}: SuggestedSectionProps) {
    // Skip the suggestions' reads while Getting started shows
    if (isGettingStartedVisible !== false) {
        return null;
    }

    return <SuggestedSectionContent />;
}

function SuggestedSectionContent() {
    const {translate} = useLocalize();
    const styles = useThemeStyles();
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    // TODO: save dismissals on the server so they sync between devices, https://github.com/Expensify/App/issues/106895
    const [dismissedKeys, setDismissedKeys] = useState<SuggestedItemKey[]>([]);
    const items = useSuggestedItems().filter(({key}) => !dismissedKeys.includes(key));
    const [selection, setSelection] = useState<{key?: SuggestedItemKey; index: number}>({index: 0});

    const selectedKeyIndex = items.findIndex((suggestion) => suggestion.key === selection.key);
    const index = selectedKeyIndex === -1 ? Math.min(selection.index, items.length - 1) : selectedKeyIndex;
    const item = items.at(index);
    const selectIndex = (newIndex: number) => setSelection({key: items.at(newIndex)?.key, index: newIndex});

    // Remember the suggestion shown, so one that becomes eligible later doesn't take its place
    if (item && (item.key !== selection.key || index !== selection.index)) {
        setSelection({key: item.key, index});
    }

    const swipeGesture = usePanGesture({
        enabled: items.length > 1 && canUseTouchScreen(),
        activeOffsetX: [-SWIPE_ACTIVATION_OFFSET, SWIPE_ACTIVATION_OFFSET],
        failOffsetY: [-SWIPE_ACTIVATION_OFFSET, SWIPE_ACTIVATION_OFFSET],
        runOnJS: true,
        onDeactivate: ({translationX, canceled}) => {
            if (canceled || Math.abs(translationX) < SWIPE_THRESHOLD) {
                return;
            }
            const newIndex = translationX < 0 ? index + 1 : index - 1;
            if (newIndex < 0 || newIndex >= items.length) {
                return;
            }
            selectIndex(newIndex);
        },
    });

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
                <GestureDetector
                    gesture={swipeGesture}
                    // Lets touches that start here still scroll the page on mobile web
                    touchAction="pan-y"
                >
                    <View collapsable={false}>
                        <SuggestedRow
                            key={item.key}
                            item={item}
                            onDismiss={() => setDismissedKeys((keys) => [...keys, item.key])}
                        />
                    </View>
                </GestureDetector>
            </WidgetContainer>
        </View>
    );
}

export default SuggestedSection;
