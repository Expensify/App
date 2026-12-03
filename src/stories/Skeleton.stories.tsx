import AvatarSkeleton from '@components/AvatarSkeleton';
import Skeleton from '@components/Skeleton';

import useTheme from '@hooks/useTheme';

import type {Meta} from 'storybook-react-rsbuild';

import React from 'react';
import {View} from 'react-native';

const ROW_COUNT = 10;
const ROW_HEIGHT = 64;
const ROW_WIDTH = 360;
const SPEED_SECONDS = 1.2;

type ComparisonProps = {shouldAnimate: boolean};

function ViewRow() {
    return (
        <>
            <Skeleton.Circle
                diameter={40}
                x={8}
                y={12}
            />
            <Skeleton.Rect
                width={200}
                height={8}
                x={64}
                y={12}
            />
            <Skeleton.Rect
                width={280}
                height={8}
                x={64}
                y={28}
            />
            <Skeleton.Rect
                width={160}
                height={8}
                x={64}
                y={44}
            />
        </>
    );
}

function Comparison({shouldAnimate}: ComparisonProps) {
    const theme = useTheme();
    return (
        <View style={{width: ROW_WIDTH, height: ROW_COUNT * ROW_HEIGHT}}>
            {Array.from({length: ROW_COUNT}, (_, index) => (
                <Skeleton
                    key={index}
                    width={ROW_WIDTH}
                    height={ROW_HEIGHT}
                    speed={SPEED_SECONDS}
                    shouldAnimate={shouldAnimate}
                    backgroundColor={theme.skeletonLHNIn}
                    foregroundColor={theme.skeletonLHNOut}
                >
                    <ViewRow />
                </Skeleton>
            ))}
        </View>
    );
}

function Geometry() {
    const theme = useTheme();
    return (
        <View style={{width: ROW_WIDTH}}>
            <AvatarSkeleton />
            <Skeleton
                width="100%"
                height={ROW_HEIGHT}
                backgroundColor={theme.skeletonLHNIn}
                foregroundColor={theme.skeletonLHNOut}
            >
                <Skeleton.Circle
                    x={8}
                    y={8}
                    diameter={40}
                />
                <Skeleton.Rect
                    x={64}
                    y={12}
                    width="100%"
                    height={8}
                />
                <Skeleton.Rect
                    x={64}
                    y={32.5}
                    width="50%"
                    height={8}
                />
            </Skeleton>
        </View>
    );
}

const meta: Meta<typeof Comparison> = {
    title: 'Components/Skeleton',
    component: Comparison,
    argTypes: {shouldAnimate: {control: 'boolean'}},
    parameters: {
        docs: {
            description: {
                component:
                    'Each list has 10 loaders and 40 shapes. Pulse: 10 opacity loops and 80 static shapes; static: no loops. The foreground copy fades over the static base without animating individual shapes.',
            },
        },
    },
};

function Pulse(args: ComparisonProps) {
    return <Comparison {...args} />;
}
Pulse.args = {shouldAnimate: true};
function Static(args: ComparisonProps) {
    return <Comparison {...args} />;
}
Static.args = {shouldAnimate: false};

export default meta;
export {Pulse, Static, Geometry};
