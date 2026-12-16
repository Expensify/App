import {render, renderHook, screen} from '@testing-library/react-native';

import MenuItem from '@components/MenuItem';
import OnyxListItemProvider from '@components/OnyxListItemProvider';
import PressableWithSecondaryInteraction from '@components/PressableWithSecondaryInteraction';

import useThemeStyles from '@hooks/useThemeStyles';

import CONST from '@src/CONST';
import ONYXKEYS from '@src/ONYXKEYS';

import type {PressableStateCallbackType, StyleProp, ViewStyle} from 'react-native';

import React from 'react';
import {StyleSheet} from 'react-native';
import Onyx from 'react-native-onyx';

import waitForBatchedUpdatesWithAct from '../utils/waitForBatchedUpdatesWithAct';

describe('MenuItem.Root selected styling', () => {
    beforeAll(() => {
        Onyx.init({keys: ONYXKEYS});
    });

    it('keeps a callback-provided selection background above the pressed background', async () => {
        // Given a selected row with a persistent highlight
        const {result} = renderHook(useThemeStyles);
        const styles = result.current;
        render(
            <OnyxListItemProvider>
                <MenuItem.Root
                    accessibilityLabel="Selected goal"
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    onPress={() => {}}
                    style={() => [styles.purposeMenuItem, styles.activeComponentBG]}
                >
                    <MenuItem.Row>
                        <MenuItem.Content>
                            <MenuItem.Title>Selected goal</MenuItem.Title>
                        </MenuItem.Content>
                    </MenuItem.Row>
                </MenuItem.Root>
            </OnyxListItemProvider>,
        );
        await waitForBatchedUpdatesWithAct();

        // When the pressable resolves its idle and pressed styles
        const pressable = screen.UNSAFE_getByType(PressableWithSecondaryInteraction);
        const resolveStyle = pressable.props.style as (state: PressableStateCallbackType) => StyleProp<ViewStyle>;
        const state: PressableStateCallbackType = {pressed: false, isScreenReaderActive: false, isDisabled: false, focused: false, hovered: false};

        // Then the selection remains visible in both states instead of being replaced by press feedback
        expect(StyleSheet.flatten(resolveStyle(state))).toEqual(expect.objectContaining(styles.activeComponentBG));
        expect(StyleSheet.flatten(resolveStyle({...state, pressed: true}))).toEqual(expect.objectContaining(styles.activeComponentBG));
    });
});
