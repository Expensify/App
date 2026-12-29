/** Combines the dashboard header, controls, and content in one downloadable PNG. */
import createDownloadLink from '@libs/fileDownload/createDownloadLink';

import type ExportInsightsDashboard from './types';

import {captureInsightsSections, encodeInsightsPNG} from './captureInsightsSections.web';
import {INSIGHTS_EXPORT_PADDING, INSIGHTS_EXPORT_SCALE} from './types';

const exportInsightsDashboard: ExportInsightsDashboard = async ({headerRef, controlsRef, contentRef, backgroundColor, fileName}) => {
    const header = headerRef.current;
    const controls = controlsRef.current;
    const content = contentRef.current;
    if (!(header instanceof HTMLElement) || !(controls instanceof HTMLElement) || !(content instanceof HTMLElement)) {
        throw new Error('Insights content is not mounted');
    }

    const {bounds, captures} = await captureInsightsSections([header, controls, content], backgroundColor);
    const [headerImage, controlsImage, contentImage] = captures;
    const [headerBounds, controlsBounds, contentBounds] = bounds;
    const padding = INSIGHTS_EXPORT_PADDING * INSIGHTS_EXPORT_SCALE;
    const canvas = document.createElement('canvas');
    canvas.width = headerImage.width;
    canvas.height = headerImage.height + controlsImage.height + contentImage.height + padding * 3;
    const context = canvas.getContext('2d');
    if (!context) {
        throw new Error('Could not create Insights image');
    }
    context.fillStyle = backgroundColor;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(headerImage, 0, 0);
    context.drawImage(controlsImage, (controlsBounds.left - headerBounds.left) * INSIGHTS_EXPORT_SCALE, headerImage.height + padding);
    context.drawImage(contentImage, (contentBounds.left - headerBounds.left) * INSIGHTS_EXPORT_SCALE, headerImage.height + controlsImage.height + padding * 2);
    const blob = await encodeInsightsPNG(canvas);
    createDownloadLink(URL.createObjectURL(blob), fileName);
};

export default exportInsightsDashboard;
