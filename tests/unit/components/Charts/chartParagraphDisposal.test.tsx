import {render} from '@testing-library/react-native';

import ChartXAxisLabels from '@components/Charts/components/ChartXAxisLabels';
import type {WrappedLabelConfig} from '@components/Charts/types';
import {getFontLineMetrics, measureTextWidth} from '@components/Charts/utils';

import type {SkTypefaceFontProvider} from 'react-native-skia';

import React from 'react';

import createMock from '../../../utils/createMock';

type BuiltParagraphRecord = {
    text: string;
    hasMaxLines: boolean;
    layout: jest.Mock;
    getLongestLine: jest.Mock;
    getLineMetrics: jest.Mock;
    dispose: jest.Mock;
};

type BuilderRecord = {
    hasMaxLines: boolean;
    reset: jest.Mock;
    dispose: jest.Mock;
};

type MockBuilder = {
    reset: jest.Mock;
    dispose: jest.Mock;
    pushStyle: jest.Mock<MockBuilder, []>;
    addText: jest.Mock<MockBuilder, [string]>;
    pop: jest.Mock<MockBuilder, []>;
    build: jest.Mock<BuiltParagraphRecord, []>;
};

type ParagraphProps = {
    paragraph: BuiltParagraphRecord;
    x: number;
    y: number;
    width: number;
};

const FONT_SIZE = 12;
const LINE_HEIGHT = 14;

const mockBuiltParagraphs: BuiltParagraphRecord[] = [];
const mockBuilders: BuilderRecord[] = [];
const mockParagraphComponent = jest.fn<null, [ParagraphProps]>(() => null);
let mockNextLayoutError: Error | null = null;
let mockNextLineMetricsError: Error | null = null;
let mockLineMetricsResult: Array<{ascent: number; descent: number}> = [{ascent: -10, descent: 3}];

jest.mock('react-native-skia', () => ({
    FontStyle: {Normal: 0},
    FontWeight: {Normal: 400},
    TextAlign: {Center: 2},
    vec: (x: number, y: number) => ({x, y}),
    Group: ({children}: {children?: React.ReactNode}) => children ?? null,
    Paragraph: (props: ParagraphProps) => mockParagraphComponent(props),
    Skia: {
        Color: (color: string) => color,
        ParagraphBuilder: {
            Make: jest.fn((style: {maxLines?: number} | undefined): MockBuilder => {
                let pendingText = '';
                const hasMaxLines = !!style?.maxLines;
                const builderRecord: BuilderRecord = {
                    hasMaxLines,
                    reset: jest.fn(() => {
                        pendingText = '';
                    }),
                    dispose: jest.fn(),
                };
                mockBuilders.push(builderRecord);

                const builder: MockBuilder = {
                    reset: builderRecord.reset,
                    dispose: builderRecord.dispose,
                    pushStyle: jest.fn(() => builder),
                    addText: jest.fn((text: string) => {
                        pendingText += text;
                        return builder;
                    }),
                    pop: jest.fn(() => builder),
                    build: jest.fn(() => {
                        const text = pendingText;
                        const record: BuiltParagraphRecord = {
                            text,
                            hasMaxLines,
                            layout: jest.fn(() => {
                                if (!mockNextLayoutError) {
                                    return;
                                }
                                const err = mockNextLayoutError;
                                mockNextLayoutError = null;
                                throw err;
                            }),
                            getLongestLine: jest.fn(() => text.length * 8),
                            getLineMetrics: jest.fn(() => {
                                if (!mockNextLineMetricsError) {
                                    return mockLineMetricsResult;
                                }
                                const err = mockNextLineMetricsError;
                                mockNextLineMetricsError = null;
                                throw err;
                            }),
                            dispose: jest.fn(),
                        };
                        mockBuiltParagraphs.push(record);
                        return record;
                    }),
                };
                return builder;
            }),
        },
    },
}));

function renderAxisLabels({
    labels,
    labelSkipInterval,
    fontManager,
    wrapConfig,
}: {
    labels: string[];
    labelSkipInterval: number;
    fontManager: SkTypefaceFontProvider;
    wrapConfig?: WrappedLabelConfig;
}) {
    return render(
        <ChartXAxisLabels
            labels={labels}
            labelWidths={labels.map((label) => label.length * 8)}
            regularLabelMaxWidth={100}
            firstLabelMaxWidth={100}
            lastLabelMaxWidth={100}
            ellipsisWidth={10}
            labelRotation={0}
            labelSkipInterval={labelSkipInterval}
            fontSize={FONT_SIZE}
            fontManager={fontManager}
            labelColor="#000000"
            xScale={(value: number) => value * 50}
            chartBoundsBottom={200}
            canvasWidth={600}
            wrapConfig={wrapConfig}
        />,
    );
}

describe('Chart Skia paragraph disposal and skipped X-axis label avoidance', () => {
    beforeEach(() => {
        mockBuiltParagraphs.length = 0;
        mockBuilders.length = 0;
        mockParagraphComponent.mockClear();
        mockNextLayoutError = null;
        mockNextLineMetricsError = null;
        mockLineMetricsResult = [{ascent: -10, descent: 3}];
    });

    describe('measureTextWidth', () => {
        it('disposes the temporary paragraph after measuring and keeps the cached builder alive', () => {
            // Given two labels measured with the same font manager
            const fontManager = createMock<SkTypefaceFontProvider>({});

            // When both measurements use the cached builder
            const firstWidth = measureTextWidth('Jan 1', fontManager, FONT_SIZE);
            const secondWidth = measureTextWidth('Feb 15', fontManager, FONT_SIZE);

            // Then each result survives disposal of its own paragraph
            expect(firstWidth).toBe(40);
            expect(secondWidth).toBe(48);
            expect(mockBuiltParagraphs).toHaveLength(2);
            expect(mockBuiltParagraphs.at(0)?.dispose).toHaveBeenCalledTimes(1);
            expect(mockBuiltParagraphs.at(1)?.dispose).toHaveBeenCalledTimes(1);

            // Other labels measured with this font manager still need the cached builder.
            expect(mockBuilders).toHaveLength(1);
            expect(mockBuilders.at(0)?.reset).toHaveBeenCalledTimes(1);
            expect(mockBuilders.at(0)?.dispose).not.toHaveBeenCalled();
        });

        it('still disposes the temporary paragraph when layout throws', () => {
            // Given a failure after the paragraph has been built
            const fontManager = createMock<SkTypefaceFontProvider>({});
            mockNextLayoutError = new Error('layout failure');

            // When layout interrupts measurement
            expect(() => measureTextWidth('Boom', fontManager, FONT_SIZE)).toThrow('layout failure');
            // Then cleanup still runs without invalidating the cached builder
            expect(mockBuiltParagraphs).toHaveLength(1);
            expect(mockBuiltParagraphs.at(0)?.dispose).toHaveBeenCalledTimes(1);
            expect(mockBuilders.at(0)?.dispose).not.toHaveBeenCalled();
        });
    });

    describe('getFontLineMetrics', () => {
        it('disposes the metrics paragraph after reading ascent and descent', () => {
            // Given a font whose ascent is negative in Skia
            const fontManager = createMock<SkTypefaceFontProvider>({});

            // When the axis requests positive distances from the baseline
            const metrics = getFontLineMetrics(fontManager, FONT_SIZE);

            // Then the numeric metrics remain usable after disposal
            expect(metrics).toEqual({ascent: 10, descent: 3});
            expect(mockBuiltParagraphs).toHaveLength(1);
            expect(mockBuiltParagraphs.at(0)?.text).toBe('Ag');
            expect(mockBuiltParagraphs.at(0)?.dispose).toHaveBeenCalledTimes(1);
            expect(mockBuilders.at(0)?.dispose).not.toHaveBeenCalled();
        });

        it('still disposes the metrics paragraph when getLineMetrics throws', () => {
            // Given a paragraph that fails to return its line metrics
            const fontManager = createMock<SkTypefaceFontProvider>({});
            mockNextLineMetricsError = new Error('metrics failure');

            // When the error propagates to the caller
            expect(() => getFontLineMetrics(fontManager, FONT_SIZE)).toThrow('metrics failure');
            // Then the temporary paragraph is still released
            expect(mockBuiltParagraphs).toHaveLength(1);
            expect(mockBuiltParagraphs.at(0)?.dispose).toHaveBeenCalledTimes(1);
        });
    });

    describe('ChartXAxisLabels', () => {
        it('builds zero paragraphs for skipped X-axis indices while keeping first and last visible labels', () => {
            // Given enough labels to skip two between visible ticks
            const fontManager = createMock<SkTypefaceFontProvider>({});
            const labels = ['1st', '2nd', '3rd', '4th', '5th', '6th', '7th'];

            // When the axis draws every third tick
            renderAxisLabels({labels, labelSkipInterval: 3, fontManager});

            // Then only visible labels need paragraphs, in their original order
            const renderedTexts = mockParagraphComponent.mock.calls.map(([props]) => props.paragraph.text);
            expect(renderedTexts).toEqual(['1st', '4th', '7th']);

            const nonMetricsBuilt = mockBuiltParagraphs.filter((para) => para.text !== 'Ag');
            expect(nonMetricsBuilt.map((para) => para.text)).toEqual(['1st', '4th', '7th']);

            // The 'Ag' metrics paragraph from getFontLineMetrics is disposed.
            const metricsBuilt = mockBuiltParagraphs.filter((para) => para.text === 'Ag');
            expect(metricsBuilt).toHaveLength(1);
            expect(metricsBuilt.at(0)?.dispose).toHaveBeenCalledTimes(1);
        });

        it('builds all non-empty labels when labelSkipInterval is 1 and skips empty labels', () => {
            // Given an empty label between two named ticks
            const fontManager = createMock<SkTypefaceFontProvider>({});
            const labels = ['Jan', '', 'Mar'];

            // When the axis has room for every tick
            renderAxisLabels({labels, labelSkipInterval: 1, fontManager});

            // Then the gap requires no paragraph and both neighbors still render
            const nonMetricsBuilt = mockBuiltParagraphs.filter((para) => para.text !== 'Ag');
            expect(nonMetricsBuilt.map((para) => para.text)).toEqual(['Jan', 'Mar']);
            expect(mockParagraphComponent.mock.calls.map(([props]) => props.paragraph.text)).toEqual(['Jan', 'Mar']);
        });

        it('leaves wrapped bar labels unchanged even when labelSkipInterval is greater than 1', () => {
            // Given bar names that can wrap within each column
            const fontManager = createMock<SkTypefaceFontProvider>({});
            const labels = ['Amazon Web Services', 'Starbucks Coffee', 'Uber Technologies'];

            // When the single-line layout would skip the middle label
            renderAxisLabels({
                labels,
                labelSkipInterval: 2,
                fontManager,
                wrapConfig: {columnWidth: 80, maxLines: 2, lineHeight: LINE_HEIGHT, hasLabel: labels.map((label) => label.length > 0)},
            });

            // Then wrapping still receives every full name
            const wrappedBuilt = mockBuiltParagraphs.filter((para) => para.hasMaxLines);
            expect(wrappedBuilt.map((para) => para.text)).toEqual(labels);
            expect(mockParagraphComponent.mock.calls.map(([props]) => props.paragraph.text)).toEqual(labels);
        });
    });
});
