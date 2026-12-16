import FullScreenLoadingIndicator from '@components/FullscreenLoadingIndicator';

import usePolicyConnectionsPrefetch from '@hooks/usePolicyConnectionsPrefetch';
import useResponsiveLayout from '@hooks/useResponsiveLayout';

import type {ComponentType} from 'react';

import isBoolean from 'lodash/isBoolean';

import type {WithPolicyProps} from './withPolicy';

import withPolicy from './withPolicy';

type WithPolicyConnectionsProps = WithPolicyProps & {
    isConnectionDataFetchNeeded: boolean;
};

type WithPolicyConnectionsImplProps<TProps extends WithPolicyConnectionsProps> = {
    WrappedComponent: ComponentType<TProps>;
    shouldBlockView: boolean;
    wrappedProps: TProps;
};

/**
 * Higher-order component that fetches the connections data and populates
 * the corresponding field of the policy object if the field is empty. It then passes the policy object
 * to the wrapped component.
 *
 * Use this HOC when you need the policy object with its connections field populated.
 *
 * Only the active policy gets the complete policy data upon app start that includes the connections data.
 * For other policies, the connections data needs to be fetched when it's needed.
 */
function WithPolicyConnectionsImpl<TProps extends WithPolicyConnectionsProps>({WrappedComponent, shouldBlockView, wrappedProps}: WithPolicyConnectionsImplProps<TProps>) {
    const {isFetchNeeded: isConnectionDataFetchNeeded, hasBeenFetched: hasConnectionsDataBeenFetched} = usePolicyConnectionsPrefetch(wrappedProps.policy, true);
    const {shouldUseNarrowLayout} = useResponsiveLayout();
    const isFetchingData = isConnectionDataFetchNeeded && !!wrappedProps.policy?.id && !isBoolean(hasConnectionsDataBeenFetched);

    if (isFetchingData && shouldBlockView) {
        return <FullScreenLoadingIndicator shouldUseGoBackButton={shouldUseNarrowLayout} />;
    }

    return (
        <WrappedComponent
            {...wrappedProps}
            isConnectionDataFetchNeeded={isConnectionDataFetchNeeded}
        />
    );
}

function withPolicyConnections<TProps extends WithPolicyConnectionsProps>(WrappedComponent: ComponentType<TProps>, shouldBlockView = true) {
    function WithPolicyConnections(props: TProps) {
        return (
            <WithPolicyConnectionsImpl
                WrappedComponent={WrappedComponent}
                shouldBlockView={shouldBlockView}
                wrappedProps={props}
            />
        );
    }

    return withPolicy(WithPolicyConnections);
}

export default withPolicyConnections;

export type {WithPolicyConnectionsProps};
