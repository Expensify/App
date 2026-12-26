import {PixelRatio} from 'react-native';

/**
 * Whether two layout sizes differ by at most one device pixel. The same content can measure one pixel more or less after it moves,
 * so a component that is positioned by its own size has to ignore such a change to settle.
 */
function isWithinOnePixel(size: number, otherSize: number): boolean {
    return Math.abs(PixelRatio.getPixelSizeForLayoutSize(size) - PixelRatio.getPixelSizeForLayoutSize(otherSize)) <= 1;
}

export default isWithinOnePixel;
