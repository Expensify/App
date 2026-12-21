import getComponentDisplayName from '@libs/getComponentDisplayName';
import addViewportResizeListener from '@libs/VisualViewport';

import type {ComponentType} from 'react';

import React, {useEffect, useState} from 'react';

type ViewportOffsetTopProps = {
    /**
     * Offset of the top edge of the visual viewport from the top edge of the layout viewport
     * in CSS pixels, when the visual viewport is resized.
     */
    viewportOffsetTop: number;
};

type WithViewportOffsetTopImplProps<TProps> = {
    WrappedComponent: ComponentType<TProps & ViewportOffsetTopProps>;
    wrappedProps: TProps;
};

function WithViewportOffsetTopImpl<TProps>({WrappedComponent, wrappedProps}: WithViewportOffsetTopImplProps<TProps>) {
    const [viewportOffsetTop, setViewportOffsetTop] = useState(0);

    useEffect(() => {
        const updateDimensions = (event: Event) => {
            const targetOffsetTop = (event.target instanceof VisualViewport && event.target.offsetTop) || 0;
            setViewportOffsetTop(targetOffsetTop);
        };

        const removeViewportResizeListener = addViewportResizeListener(updateDimensions);

        return () => {
            removeViewportResizeListener();
        };
    }, []);

    return (
        <WrappedComponent
            {...wrappedProps}
            viewportOffsetTop={viewportOffsetTop}
        />
    );
}

// The first ComponentType infers the wrapped component's props, and NoInfer checks the injected value without changing that inference.
export default function withViewportOffsetTop<TProps extends ViewportOffsetTopProps>(
    WrappedComponent: ComponentType<TProps> & ComponentType<Omit<NoInfer<TProps>, keyof ViewportOffsetTopProps> & ViewportOffsetTopProps>,
) {
    function WithViewportOffsetTop(props: Omit<TProps, keyof ViewportOffsetTopProps>) {
        return (
            <WithViewportOffsetTopImpl
                WrappedComponent={WrappedComponent}
                wrappedProps={props}
            />
        );
    }

    WithViewportOffsetTop.displayName = `WithViewportOffsetTop(${getComponentDisplayName(WrappedComponent)})`;

    return WithViewportOffsetTop;
}
