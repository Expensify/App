import getComponentDisplayName from '@libs/getComponentDisplayName';
import type {PlatformStackNavigationProp} from '@libs/Navigation/PlatformStackNavigation/types';
import type {RootNavigatorParamList} from '@libs/Navigation/types';

import type {ComponentType} from 'react';

import {useNavigation} from '@react-navigation/native';
import React, {useEffect, useState} from 'react';

type WithNavigationTransitionEndProps = {didScreenTransitionEnd: boolean};

type WithNavigationTransitionEndImplProps<TProps> = {
    WrappedComponent: ComponentType<TProps>;
    wrappedProps: TProps;
};

function WithNavigationTransitionEndImpl<TProps>({WrappedComponent, wrappedProps}: WithNavigationTransitionEndImplProps<TProps>) {
    const [didScreenTransitionEnd, setDidScreenTransitionEnd] = useState(false);
    const navigation = useNavigation<PlatformStackNavigationProp<RootNavigatorParamList>>();

    useEffect(() => {
        const unsubscribeTransitionEnd = navigation.addListener('transitionEnd', () => {
            setDidScreenTransitionEnd(true);
        });

        return unsubscribeTransitionEnd;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <WrappedComponent
            {...wrappedProps}
            didScreenTransitionEnd={didScreenTransitionEnd}
        />
    );
}

export default function <TProps>(WrappedComponent: ComponentType<TProps>): React.ComponentType<TProps> {
    function WithNavigationTransitionEnd(props: TProps) {
        return (
            <WithNavigationTransitionEndImpl
                WrappedComponent={WrappedComponent}
                wrappedProps={props}
            />
        );
    }

    WithNavigationTransitionEnd.displayName = `WithNavigationTransitionEnd(${getComponentDisplayName(WrappedComponent)})`;

    return WithNavigationTransitionEnd;
}

export type {WithNavigationTransitionEndProps};
