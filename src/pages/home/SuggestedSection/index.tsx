import PrevNextButtons from '@components/PrevNextButtons';
import Text from '@components/Text';
import WidgetContainer from '@components/WidgetContainer';

import useLocalize from '@hooks/useLocalize';
import useOnyx from '@hooks/useOnyx';
import useThemeStyles from '@hooks/useThemeStyles';

import {dismissHomeSuggestion, startHomeSuggestionPeriod} from '@libs/actions/HomeSuggestions';
import {canUseTouchScreen} from '@libs/DeviceCapabilities';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import React, {useEffect, useState} from 'react';
import {View} from 'react-native';
import {GestureDetector, usePanGesture} from 'react-native-gesture-handler';
import {Easing, useSharedValue, withTiming} from 'react-native-reanimated';
import {scheduleOnRN} from 'react-native-worklets';

import type {SuggestedItemKey} from './useSuggestedItems';

import getSuggestionStatus from './getSuggestionStatus';
import SuggestedRow from './SuggestedRow';
import SuggestedSlide from './SuggestedSlide';
import {trackSuggestionDismissed, trackSuggestionShown} from './trackSuggestedEvents';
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
    const [homeSuggestions] = useOnyx(ONYXKEYS.NVP_HOME_SUGGESTIONS);
    const [isLoadingApp = true] = useOnyx(ONYXKEYS.IS_LOADING_APP);
    const [now] = useState(() => new Date());
    const getStatus = (key: SuggestedItemKey) => getSuggestionStatus(homeSuggestions?.[key], now);
    const items = useSuggestedItems().filter(({key}) => getStatus(key) !== 'hidden');
    const [selection, setSelection] = useState<{key?: SuggestedItemKey; index: number}>({index: 0});

    const lastIndex = items.length - 1;
    const selectedKeyIndex = items.findIndex((suggestion) => suggestion.key === selection.key);
    const index = selectedKeyIndex === -1 ? Math.min(selection.index, lastIndex) : selectedKeyIndex;
    const item = items.at(index);
    const shownKey = item?.key;
    const shouldStartPeriod = !!shownKey && getStatus(shownKey) === 'new';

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

    useEffect(() => {
        if (!shownKey) {
            return;
        }
        trackSuggestionShown(shownKey);
    }, [shownKey]);

    // The 30-day period starts when the user sees the suggestion. Waits for the app to load, so it doesn't overwrite the state saved on another device.
    useEffect(() => {
        if (!shownKey || !shouldStartPeriod || isLoadingApp) {
            return;
        }
        startHomeSuggestionPeriod(homeSuggestions, shownKey);
    }, [shownKey, shouldStartPeriod, isLoadingApp, homeSuggestions]);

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
            >
                <GestureDetector
                    gesture={swipeGesture}
                    // Lets touches that start here still scroll the page on mobile web
                    touchAction="pan-y"
                >
                    <View
                        collapsable={false}
                        // The slides sit side by side, so the row is as tall as the tallest one and the height doesn't change while they move
                        style={[styles.flexRow, styles.overflowHidden]}
                        onLayout={(event) => width.set(event.nativeEvent.layout.width)}
                    >
                        {items.map((suggestion, suggestionIndex) => (
                            <SuggestedSlide
                                key={suggestion.key}
                                isCurrent={suggestionIndex === index}
                                position={position}
                                width={width}
                            >
                                <SuggestedRow
                                    item={suggestion}
                                    onDismiss={() => {
                                        trackSuggestionDismissed(suggestion.key);
                                        dismissHomeSuggestion(homeSuggestions, suggestion.key);
                                    }}
                                />
                            </SuggestedSlide>
                        ))}
                    </View>
                </GestureDetector>
            </WidgetContainer>
        </View>
    );
}

export default SuggestedSection;
