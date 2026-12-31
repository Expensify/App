import type {Image} from 'react-native-nitro-image';
import type {HybridObject, UInt64} from 'react-native-nitro-modules';

type DocumentCorner = {
    x: number;
    y: number;
};

type DetectedDocument = {
    corners: DocumentCorner[];

    confidence: number;

    outline?: DocumentCorner[];
};

type YuvFrame = {
    y: ArrayBuffer;
    u: ArrayBuffer;
    v: ArrayBuffer;

    width: number;
    height: number;

    yRowStride: number;
    uvRowStride: number;

    uvPixelStride: number;

    rotation: number;

    /** Token from open() of the scanner that sent the frame */
    owner: number;
};

type SavedReceipt = {
    width: number;
    height: number;

    detectDurationMs: number;
    warpDurationMs: number;

    lightingDurationMs: number;

    tonesDurationMs: number;

    textDurationMs: number;

    textLines: number;

    dewarpOutcome: string;

    smudgeOutcome: string;

    fingerMarks: number;
};

type CleanedReceipt = {
    image: Image;

    lightingDurationMs: number;

    tonesDurationMs: number;

    textDurationMs: number;

    textLines: number;

    dewarpOutcome: string;

    smudgeOutcome: string;

    fingerMarks: number;
};

interface DocumentDetectorModule extends HybridObject<{ios: 'swift'; android: 'kotlin'}> {
    detect(pixelBuffer: UInt64): DetectedDocument | undefined;

    // Android frames do not expose a buffer pointer the detector can use.
    detectYuv(frame: YuvFrame): DetectedDocument | undefined;

    /** Claims the detector for a scanner and returns the token its frames and release() must carry */
    open(): number;

    /** Frees the detector's model and buffers, unless another scanner has opened the detector since */
    release(owner: number): void;

    /**
     * Finds the receipt in an upright still, such as a captured snapshot or photo, with no frame-to-frame tracking.
     * Corners and outline are shares of the image's width and height. When several papers are in view it returns the
     * largest. With an outline, the live outline the user saw at the shutter in shares of the image, it looks only there,
     * so the crop is the receipt the outline showed, and finding nothing there returns no receipt.
     */
    detectInImage(image: Image, outline: DocumentCorner[] | undefined): Promise<DetectedDocument | undefined>;

    /**
     * Maps the four-cornered area of an upright image onto a rectangle, which straightens a receipt seen at an angle.
     * The corners are in pixels, clockwise from the top left. The result's longer side is at most maxLongSide.
     */
    warpImage(image: Image, quad: DocumentCorner[], maxLongSide: number): Promise<Image>;

    /**
     * Evens the light on a straightened receipt: lifts the shadow a phone or hand casts, and takes the extra light of glare
     * off paper and print. Blown-out pixels and paper close to the receipt's well-lit level are left as they are, so it
     * adds no contrast, keeps the colors and makes nothing up. The image must be upright, such as the result of warpImage.
     */
    evenLighting(image: Image): Promise<Image>;

    /**
     * Gives an evened receipt the look of a photocopy: takes out the color cast, turns it grey, and drives the paper to
     * white and the print towards black, without a hard threshold. Holds back the contrast when the faintest print would
     * otherwise turn white. The image must be the result of evenLighting, since one mapping is used for the whole receipt.
     */
    enhanceTones(image: Image): Promise<Image>;

    cleanUpReceipt(image: Image, timeBudgetMs: number): Promise<CleanedReceipt>;

    readonly isEnhanceAndSaveSupported: boolean;

    enhanceAndSaveReceipt(
        image: Image,
        minConfidence: number,
        maxLongSide: number,
        path: string,
        quality: number,
        outline: DocumentCorner[] | undefined,
        timeLimitMs: number,
    ): Promise<SavedReceipt | undefined>;
}

export type {DocumentCorner, DetectedDocument, YuvFrame, SavedReceipt, CleanedReceipt, DocumentDetectorModule};
