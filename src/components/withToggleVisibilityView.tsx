import useThemeStyles from '@hooks/useThemeStyles';

import getComponentDisplayName from '@libs/getComponentDisplayName';

import type {ComponentType} from 'react';

import React from 'react';
import {View} from 'react-native';

type WithToggleVisibilityViewProps = {
    isVisible?: boolean;
};

type WithToggleVisibilityViewImplProps<TProps> = {
    WrappedComponent: ComponentType<TProps>;
    wrappedProps: TProps & WithToggleVisibilityViewProps;
    isVisible?: boolean;
};

function WithToggleVisibilityViewImpl<TProps>({WrappedComponent, wrappedProps, isVisible = false}: WithToggleVisibilityViewImplProps<TProps>) {
    const styles = useThemeStyles();
    return (
        <View
            style={!isVisible && styles.visuallyHidden}
            collapsable={false}
        >
            <WrappedComponent
                {...wrappedProps}
                isVisible={isVisible}
            />
        </View>
    );
}

export default function withToggleVisibilityView<TProps>(WrappedComponent: ComponentType<TProps>): ComponentType<TProps & WithToggleVisibilityViewProps> {
    function WithToggleVisibilityView(props: TProps & WithToggleVisibilityViewProps) {
        return (
            <WithToggleVisibilityViewImpl
                WrappedComponent={WrappedComponent}
                wrappedProps={props}
                isVisible={props.isVisible}
            />
        );
    }

    WithToggleVisibilityView.displayName = `WithToggleVisibilityViewWithRef(${getComponentDisplayName(WrappedComponent)})`;

    return WithToggleVisibilityView;
}

export type {WithToggleVisibilityViewProps};
