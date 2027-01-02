import type {Freeze as FreezeComponent} from 'react-freeze';

import React from 'react';

function Freeze({children}: Parameters<typeof FreezeComponent>[0]) {
    return React.createElement(React.Fragment, null, children);
}

export {
    // eslint-disable-next-line hosted/prefer-default-export
    Freeze,
};
