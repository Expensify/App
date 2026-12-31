import {render, screen} from '@testing-library/react-native';

import type PressableProps from '@components/Pressable/GenericPressable/types';
import PressableWithFeedback from '@components/Pressable/PressableWithFeedback';
import PressResponder from '@components/Pressable/PressResponder/PressResponder';
import usePressResponderProps from '@components/Pressable/PressResponder/usePressResponderProps';
import useResponderRef from '@components/Pressable/PressResponder/useResponderRef';
import Text from '@components/Text';

import CONST from '@src/CONST';

import type {ComponentRef, ReactNode, Ref} from 'react';
import type {GestureResponderEvent, View as RNViewType} from 'react-native';

import React, {useImperativeHandle} from 'react';
import {View} from 'react-native';

import createMock from '../utils/createMock';

type ProbeProps = {
    consumerOnPress?: PressableProps['onPress'];
    consumerNativeID?: string;
    consumerAccessibilityState?: {expanded?: boolean; disabled?: boolean};
    consumerRef?: PressableProps['ref'];
};

type ProbeHandle = {
    capturedProps: ReturnType<typeof usePressResponderProps>;
    capturedRef: PressableProps['ref'];
};

type ProbeForwardedProps = ProbeProps & {probeRef?: Ref<ProbeHandle>};

function Probe({consumerOnPress, consumerNativeID, consumerAccessibilityState, consumerRef, probeRef}: ProbeForwardedProps) {
    const merged = usePressResponderProps({onPress: consumerOnPress, nativeID: consumerNativeID, accessibilityState: consumerAccessibilityState});
    const mergedRef = useResponderRef(consumerRef);
    useImperativeHandle(probeRef, () => ({capturedProps: merged, capturedRef: mergedRef}), [merged, mergedRef]);
    return (
        <PressableWithFeedback
            ref={mergedRef}
            onPress={merged.onPress ?? (() => {})}
            nativeID={merged.nativeID}
            accessibilityState={merged.accessibilityState}
            accessibilityLabel="probe"
            sentryLabel={CONST.SENTRY_LABEL.HEADER.MORE_BUTTON}
        >
            <Text>probe</Text>
        </PressableWithFeedback>
    );
}

function Tooltip({children}: {children: ReactNode}) {
    return <View>{children}</View>;
}

function IconButton({children}: {children: ReactNode}) {
    return <View>{children}</View>;
}

describe('PressResponder', () => {
    describe('without a <PressResponder> ancestor', () => {
        it('usePressResponderProps returns the consumer props unchanged', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const consumerHandler = jest.fn();
            render(
                <Probe
                    consumerOnPress={consumerHandler}
                    consumerNativeID="local-id"
                    probeRef={probeRef}
                />,
            );
            expect(probeRef.current?.capturedProps.nativeID).toBe('local-id');
            expect(probeRef.current?.capturedProps.onPress).toBe(consumerHandler);
        });

        it('useResponderRef returns the consumer ref unchanged', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const consumerRef = React.createRef<ComponentRef<typeof RNViewType>>();
            render(
                <Probe
                    consumerRef={consumerRef as PressableProps['ref']}
                    probeRef={probeRef}
                />,
            );
            expect(probeRef.current?.capturedRef).toBe(consumerRef);
        });
    });

    describe('with a <PressResponder> ancestor that publishes props', () => {
        it('publishes nativeID and ariaControls to the descendant', () => {
            const probeRef = React.createRef<ProbeHandle>();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    nativeID="ancestor-id"
                    ariaControls="content-id"
                    onPress={() => {}}
                >
                    <Probe probeRef={probeRef} />
                </PressResponder>,
            );
            expect(probeRef.current?.capturedProps.nativeID).toBe('ancestor-id');
            expect(probeRef.current?.capturedProps.ariaControls).toBe('content-id');
        });

        it('merges accessibilityState (ancestor wins on conflict, consumer keys are kept otherwise)', () => {
            const probeRef = React.createRef<ProbeHandle>();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    accessibilityState={{expanded: true}}
                    onPress={() => {}}
                >
                    <Probe
                        consumerAccessibilityState={{expanded: false, disabled: true}}
                        probeRef={probeRef}
                    />
                </PressResponder>,
            );
            expect(probeRef.current?.capturedProps.accessibilityState).toEqual({expanded: true, disabled: true});
        });

        it('chains consumer onPress before the responder onPress', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const calls: string[] = [];
            const consumerOnPress = () => {
                calls.push('consumer');
            };
            const responderOnPress = () => {
                calls.push('responder');
            };
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    onPress={responderOnPress}
                >
                    <Probe
                        consumerOnPress={consumerOnPress}
                        probeRef={probeRef}
                    />
                </PressResponder>,
            );
            probeRef.current?.capturedProps.onPress?.(createMock<GestureResponderEvent>({}));
            expect(calls).toEqual(['consumer', 'responder']);
        });

        it('returns the consumer onPress unchanged when no responder onPress is published', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const consumerOnPress = jest.fn();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    nativeID="just-aria"
                >
                    <Probe
                        consumerOnPress={consumerOnPress}
                        probeRef={probeRef}
                    />
                </PressResponder>,
            );
            expect(probeRef.current?.capturedProps.onPress).toBe(consumerOnPress);
        });

        it('flows props through arbitrary wrapper depth (no cloneElement required)', () => {
            const probeRef = React.createRef<ProbeHandle>();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    nativeID="deep-ancestor"
                    onPress={() => {}}
                >
                    <IconButton>
                        <Tooltip>
                            <Probe probeRef={probeRef} />
                        </Tooltip>
                    </IconButton>
                </PressResponder>,
            );
            expect(probeRef.current?.capturedProps.nativeID).toBe('deep-ancestor');
        });

        it('renders the published ariaHasPopup and ariaControls as aria attributes on the pressable', () => {
            // Given an ancestor that publishes the popup kind and the id of the content it opens
            // When a pressable renders under it
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    ariaHasPopup={CONST.ROLE.MENU}
                    ariaControls="content-id"
                >
                    <PressableWithFeedback
                        testID="pressable"
                        accessibilityLabel="pressable"
                        sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    >
                        <Text>child</Text>
                    </PressableWithFeedback>
                </PressResponder>,
            );

            // Then its host element gets them as aria-haspopup and aria-controls
            const host = screen.getByTestId('pressable');
            expect(host.props['aria-haspopup']).toBe(CONST.ROLE.MENU);
            expect(host.props['aria-controls']).toBe('content-id');
        });
    });

    describe('ref handling', () => {
        it('merges the consumer ref with the responder ref', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const responderRef = React.createRef<ComponentRef<typeof RNViewType>>();
            const consumerRef = React.createRef<ComponentRef<typeof RNViewType>>();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={responderRef as PressableProps['ref']}
                    onPress={() => {}}
                >
                    <Probe
                        consumerRef={consumerRef as PressableProps['ref']}
                        probeRef={probeRef}
                    />
                </PressResponder>,
            );
            expect(responderRef.current).toBeTruthy();
            expect(consumerRef.current).toBe(responderRef.current);
        });

        it('returns the consumer ref unchanged when responder has no ref', () => {
            const probeRef = React.createRef<ProbeHandle>();
            const consumerRef = React.createRef<ComponentRef<typeof RNViewType>>();
            render(
                <PressResponder
                    sentryLabel={CONST.SENTRY_LABEL.TEST.LABEL}
                    ref={undefined}
                    nativeID="no-ref"
                    onPress={() => {}}
                >
                    <Probe
                        consumerRef={consumerRef as PressableProps['ref']}
                        probeRef={probeRef}
                    />
                </PressResponder>,
            );
            expect(consumerRef.current).toBeTruthy();
        });
    });
});
