import React from 'react';
import type {Freeze as FreezeComponent} from 'react-freeze';

const Freeze: typeof FreezeComponent = (props) => React.createElement(React.Fragment, null, props.children);

export {
    // eslint-disable-next-line import/prefer-default-export
    Freeze,
};
