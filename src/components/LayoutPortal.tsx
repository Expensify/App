/**
 * Like `Portal` from `@gorhom/portal`, but hands the content to the host in a layout effect instead of an effect. The host
 * then renders it before the browser paints, so the content changes in the same frame as the component that renders it.
 * It takes the host's methods from `usePortal` instead of reading them from context, so it also reaches a host whose
 * `PortalProvider` is not one of its parents.
 */
import type {usePortal} from '@gorhom/portal';
import type {ReactNode} from 'react';

import React, {useId, useLayoutEffect} from 'react';

/** The methods `usePortal` returns for the host to render into */
type LayoutPortalTarget = Pick<ReturnType<typeof usePortal>, 'addPortal' | 'removePortal'>;

type LayoutPortalProps = {
    /** The methods `usePortal` returns for the host to render into */
    portal: LayoutPortalTarget;

    /** The content to render in the host */
    children: ReactNode;
};

function LayoutPortal({portal: {addPortal, removePortal}, children}: LayoutPortalProps) {
    const name = useId();
    useLayoutEffect(() => {
        // The host renders its portals as a list without keys. A key per portal keeps a new portal from taking over the instances, and the focus, of one removed in the same commit.
        addPortal(name, <React.Fragment key={name}>{children}</React.Fragment>);
    });
    useLayoutEffect(() => () => removePortal(name), [name, removePortal]);
    return null;
}

export default LayoutPortal;
export type {LayoutPortalTarget};
