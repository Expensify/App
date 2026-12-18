import type {RoundedCorners} from 'victory-native';

import lodashIsObject from 'lodash/isObject';

import parseAttribute from './parseAttribute';
import scalePixels from './scalePixels';

/**
 * Translate VictoryChart's `cornerRadius` attribute into victory-native's `roundedCorners` shape.
 * `pixelScale` multiplies every radius, so charts rendered at another size than their design size keep
 * their corners proportional.
 */
function parseCornerRadius(attribute: string, isHorizontal: boolean, pixelScale = 1): RoundedCorners | undefined {
    const cornerRadius = parseAttribute(attribute);
    if (typeof cornerRadius === 'number') {
        return {
            topLeft: cornerRadius * pixelScale,
            topRight: cornerRadius * pixelScale,
            bottomLeft: cornerRadius * pixelScale,
            bottomRight: cornerRadius * pixelScale,
        };
    }
    if (lodashIsObject(cornerRadius)) {
        let topLeft: number | undefined;
        let topRight: number | undefined;
        let bottomLeft: number | undefined;
        let bottomRight: number | undefined;
        if ('topLeft' in cornerRadius) {
            topLeft = Number(cornerRadius.topLeft);
        } else if ('top' in cornerRadius) {
            topLeft = Number(cornerRadius.top);
        }
        if ('topRight' in cornerRadius) {
            topRight = Number(cornerRadius.topRight);
        } else if ('top' in cornerRadius) {
            topRight = Number(cornerRadius.top);
        }
        if ('bottomLeft' in cornerRadius) {
            bottomLeft = Number(cornerRadius.bottomLeft);
        } else if ('bottom' in cornerRadius) {
            bottomLeft = Number(cornerRadius.bottom);
        }
        if ('bottomRight' in cornerRadius) {
            bottomRight = Number(cornerRadius.bottomRight);
        } else if ('bottom' in cornerRadius) {
            bottomRight = Number(cornerRadius.bottom);
        }

        // In horizontal mode the chart is rotated 90°, so each design-space corner maps to the
        // adjacent physical corner; rotate the radii to keep the visual rounding consistent.
        return {
            topLeft: isHorizontal ? scalePixels(bottomLeft, pixelScale) : scalePixels(topLeft, pixelScale),
            topRight: isHorizontal ? scalePixels(topLeft, pixelScale) : scalePixels(topRight, pixelScale),
            bottomLeft: isHorizontal ? scalePixels(bottomRight, pixelScale) : scalePixels(bottomLeft, pixelScale),
            bottomRight: isHorizontal ? scalePixels(topRight, pixelScale) : scalePixels(bottomRight, pixelScale),
        };
    }
    return undefined;
}

export default parseCornerRadius;
