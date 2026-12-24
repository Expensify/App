import React from 'react';

import type OverlayProps from './types';

import BaseOverlay from './BaseOverlay';

function Overlay({...rest}: OverlayProps) {
    return <BaseOverlay {...rest} />;
}

export default Overlay;
