import PrevNextButtons from '@components/PrevNextButtons';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useResponsiveLayout from '@hooks/useResponsiveLayout';
import useThemeStyles from '@hooks/useThemeStyles';

import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import CONST from '@src/CONST';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {Easing, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {SuggestedItemKey} from './useSuggestedItems';

import SuggestedRow from './SuggestedRow';
import SuggestedSlide from './SuggestedSlide';
import useSuggestedItems from './useSuggestedItems';

const SWIPE_ACTIVATION_OFFSET = 15;

const SWIPE_THRESHOLD = 50;

// Same curve as modals
const SLIDE_EASING = Easing.bezier(0.76, 0.0, 0.24, 1.0);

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

    const lastIndex = items.length - 1;
    const selectedKeyIndex = items.findIndex((suggestion) => suggestion.key === selection.key);
    const index = selectedKeyIndex === -1 ? Math.min(selection.index, lastIndex) : selectedKeyIndex;
    const item = items.at(index);

    // Remember the suggestion shown, so one that becomes eligible later doesn't take its place
    if (item && (item.key !== selection.key || index !== selection.index)) {
        setSelection({key: item.key, index});
    }

    const [isSliding, setIsSliding] = useState(false);
    const position = useSharedValue(index);
    const width = useSharedValue(0);

    // Changes to the list, such as a dismissed suggestion, move to the new index without sliding
    useEffect(() => {
        if (isSliding) {
            return;
        }
        position.set(index);
    }, [index, isSliding, position]);

    const slideToIndex = (newIndex: number) => {
        const targetIndex = Math.max(0, Math.min(newIndex, lastIndex));
        setIsSliding(true);
        setSelection({key: items.at(targetIndex)?.key, index: targetIndex});
        position.set(
            withTiming(targetIndex, {duration: CONST.ANIMATED_TRANSITION, easing: SLIDE_EASING}, (isFinished) => {
                if (!isFinished) {
                    return;
                }
                scheduleOnRN(setIsSliding, false);
            }),
        );
    };

    const swipeGesture = usePanGesture({
        enabled: items.length > 1 && canUseTouchScreen(),
        activeOffsetX: [-SWIPE_ACTIVATION_OFFSET, SWIPE_ACTIVATION_OFFSET],
        failOffsetY: [-SWIPE_ACTIVATION_OFFSET, SWIPE_ACTIVATION_OFFSET],
        onActivate: () => {
            scheduleOnRN(setIsSliding, true);
        },
        onUpdate: ({translationX}) => {
            if (width.get() === 0) {
                return;
            }
            position.set(Math.max(0, Math.min(index - translationX / width.get(), lastIndex)));
        },
        onDeactivate: ({translationX, canceled}) => {
            const isSwipe = !canceled && Math.abs(translationX) >= SWIPE_THRESHOLD;
            const step = translationX < 0 ? 1 : -1;
            scheduleOnRN(slideToIndex, isSwipe ? index + step : index);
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
                    isNextButtonDisabled={index === lastIndex}
                    onPrevious={() => slideToIndex(index - 1)}
                    onNext={() => slideToIndex(index + 1)}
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
                    <View
                        collapsable={false}
                        style={styles.overflowHidden}
                        onLayout={(event) => width.set(event.nativeEvent.layout.width)}
                    >
                        {items.map((suggestion, suggestionIndex) =>
                            isSliding || suggestionIndex === index ? (
                                <SuggestedSlide
                                    key={suggestion.key}
                                    index={suggestionIndex}
                                    isCurrent={suggestionIndex === index}
                                    position={position}
                                    width={width}
                                >
                                    <SuggestedRow
                                        item={suggestion}
                                        onDismiss={() => setDismissedKeys((keys) => [...keys, suggestion.key])}
                                    />
                                </SuggestedSlide>
                            ) : null,
                        )}
                    </View>
                </GestureDetector>
            </WidgetContainer>
        </View>
    );
}

export default SuggestedSection;
