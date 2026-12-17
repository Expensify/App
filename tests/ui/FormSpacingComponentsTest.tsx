import {render, screen} from '@testing-library/react-native';

import FormFields from '@components/Form/FormFields';
import FormHeader from '@components/Form/FormHeader';
import FormSection from '@components/Form/FormSection';
import Text from '@components/Text';

import formSpacingStyles from '@styles/formSpacingStyles';

import React from 'react';

// The divider is the only view in a section with this margin pair, so finding it in the rendered tree tells whether it is drawn
const SECTION_DIVIDER_STYLE = JSON.stringify(formSpacingStyles.sectionDivider);

function isSectionDividerRendered() {
    return JSON.stringify(screen.toJSON()).includes(SECTION_DIVIDER_STYLE);
}

describe('FormFields', () => {
    it('gives conditional fields that are not rendered no place in the gap', () => {
        // Given a form where some fields only show under a condition, because FormFields puts its gap between every
        // direct child, so a hidden field must not leave an empty child behind
        const shouldShowState = false;
        const optionalField: string | null = null;

        // When the fields render
        render(
            <FormFields>
                <Text>Street</Text>
                {shouldShowState && <Text>State</Text>}
                {optionalField}
                <Text>Zip code</Text>
            </FormFields>,
        );

        // Then only the visible fields are children of the spaced container, so the two fields sit one gap apart
        expect(screen.toJSON()).toMatchObject({props: {style: formSpacingStyles.fieldGap}, children: [expect.anything(), expect.anything()]});
    });
});

describe('FormSection', () => {
    it('shows the divider line above a section that follows other fields', () => {
        // Given a section after other fields, which design separates from them with a divider line
        // When the section renders with its divider
        render(
            <FormSection>
                <FormSection.Divider />
                <FormSection.Title>Home address</FormSection.Title>
                <FormFields>
                    <Text>Address line 1</Text>
                </FormFields>
            </FormSection>,
        );

        // Then the divider is drawn and the title is announced as a heading, so screen readers can jump between sections
        expect(isSectionDividerRendered()).toBe(true);
        const title = screen.getByRole('header', {name: 'Home address'});
        expect(title.props['aria-level']).toBe(3);
    });

    it('leaves the divider out for the first section of a form', () => {
        // Given the first section of a form, which has nothing above it to separate from, so design wants no line there
        // When it renders without a divider
        render(
            <FormSection>
                <FormSection.Title>Basic details</FormSection.Title>
                <FormFields>
                    <Text>Legal first name</Text>
                </FormFields>
            </FormSection>,
        );

        // Then no divider is drawn, but the title and fields still render
        expect(isSectionDividerRendered()).toBe(false);
        expect(screen.getByRole('header', {name: 'Basic details'})).toBeTruthy();
        expect(screen.getByText('Legal first name')).toBeTruthy();
    });
});

describe('FormHeader', () => {
    it('announces the title as the form heading and keeps the gap to the first field without a description', () => {
        // Given a form title without a description, which design still wants 24px above the first field
        // When the header renders with only a title
        render(
            <FormHeader>
                <FormHeader.Title>Enter your address</FormHeader.Title>
            </FormHeader>,
        );

        // Then the title is a level 2 heading under the page header, and the header keeps its bottom gap on its own
        const title = screen.getByRole('header', {name: 'Enter your address'});
        expect(title.props['aria-level']).toBe(2);
        expect(screen.toJSON()).toMatchObject({props: {style: formSpacingStyles.header}});
    });

    it('renders the description under the title', () => {
        // Given a form with a description, which explains the step and sits between the title and the fields
        // When the header renders with both parts
        render(
            <FormHeader>
                <FormHeader.Title>Enter your legal name</FormHeader.Title>
                <FormHeader.Description>Use the name on your ID</FormHeader.Description>
            </FormHeader>,
        );

        // Then both are shown, and only the title is a heading
        expect(screen.getByText('Use the name on your ID')).toBeTruthy();
        expect(screen.getAllByRole('header')).toHaveLength(1);
    });
});
