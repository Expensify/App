import useCurrentUserPersonalDetails from '@hooks/useCurrentUserPersonalDetails';

import getComponentDisplayName from '@libs/getComponentDisplayName';

import type {CurrentUserPersonalDetails} from '@src/types/onyx/PersonalDetails';

import type {ComponentType} from 'react';

import React from 'react';

type HOCProps = {
    currentUserPersonalDetails: CurrentUserPersonalDetails;
};

type WithCurrentUserPersonalDetailsProps = HOCProps;

type WithCurrentUserPersonalDetailsImplProps<TProps> = {
    WrappedComponent: ComponentType<TProps & HOCProps>;
    wrappedProps: TProps;
};

function WithCurrentUserPersonalDetailsImpl<TProps>({WrappedComponent, wrappedProps}: WithCurrentUserPersonalDetailsImplProps<TProps>) {
    const currentUserPersonalDetails = useCurrentUserPersonalDetails();
    return (
        <WrappedComponent
            {...wrappedProps}
            currentUserPersonalDetails={currentUserPersonalDetails}
        />
    );
}

export default function <TProps extends WithCurrentUserPersonalDetailsProps>(
    WrappedComponent: ComponentType<TProps> & ComponentType<Omit<NoInfer<TProps>, keyof HOCProps> & HOCProps>,
): ComponentType<Omit<TProps, keyof HOCProps>> {
    function WithCurrentUserPersonalDetails(props: Omit<TProps, keyof HOCProps>) {
        return (
            <WithCurrentUserPersonalDetailsImpl
                WrappedComponent={WrappedComponent}
                wrappedProps={props}
            />
        );
    }

    WithCurrentUserPersonalDetails.displayName = `WithCurrentUserPersonalDetails(${getComponentDisplayName(WrappedComponent)})`;

    return WithCurrentUserPersonalDetails;
}

export type {WithCurrentUserPersonalDetailsProps};
