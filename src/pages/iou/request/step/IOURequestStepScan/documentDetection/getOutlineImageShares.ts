/**
 * Turns the live outline, in the camera preview's points, into shares of the captured image's width and height, so the
 * still detector can look where the user saw the outline. The preview shows the whole frame at the photo's aspect ratio,
 * so a share of the preview is the same share of the photo. An outline hidden while the phone moves was not seen, so it
 * gives none.
 */
import type {ViewSize} from './getCaptureZoomBox';
import type {DocumentEdge, QuadPoint} from './types';

function getOutlineImageShares(edge: DocumentEdge | null | undefined, previewSize: ViewSize, isHidden = false): QuadPoint[] | undefined {
    if (isHidden || !edge?.length || !previewSize.width || !previewSize.height) {
        return undefined;
    }
    return edge.map((point) => ({x: point.x / previewSize.width, y: point.y / previewSize.height}));
}

export default getOutlineImageShares;
