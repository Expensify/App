import type ImageManipulatorConfig from './type';

type GetImageManipulator = (config: ImageManipulatorConfig) => Promise<File>;

// Web loads index.web.ts and native loads index.native.ts. Only tools without a platform, such as the chart
// renderer's TypeScript project, resolve this file, and they never resize images.
const getImageManipulator: GetImageManipulator = () => Promise.reject(new Error('Image resizing is not supported on this platform'));

export default getImageManipulator;
