import {describe, expect, it} from 'bun:test';

import isContributorDetails from '@github/libs/isContributorDetails';

import {CONTRIBUTOR_DETAILS_BODY, VALID_PROPOSAL_BODY} from './proposalPoliceFixtures';

const EMAIL = 'new.contributor@example.com';
const UPWORK_LINK = 'https://www.upwork.com/freelancers/~010203040506070809';

function buildContributorDetails(email: string, upworkLink: string): string {
    return ['Contributor details', `Your Expensify account email: ${email}`, `Upwork Profile Link: ${upworkLink}`].join('\n');
}

describe('isContributorDetails', () => {
    it('accepts the format MelvinBot asks for with the placeholders replaced', () => {
        expect(isContributorDetails(CONTRIBUTOR_DETAILS_BODY)).toBe(true);
        expect(isContributorDetails(buildContributorDetails(EMAIL, UPWORK_LINK))).toBe(true);
    });

    it('accepts the values people really paste in', () => {
        // The link Upwork's "share profile" button copies
        expect(isContributorDetails(buildContributorDetails('first.last+expensify@mail.example.co.uk', `${UPWORK_LINK}?mp_source=share`))).toBe(true);
        // A profile with a custom URL, and one copied without "www."
        expect(isContributorDetails(buildContributorDetails(EMAIL, 'https://www.upwork.com/freelancers/newcontributor'))).toBe(true);
        expect(isContributorDetails(buildContributorDetails(EMAIL, 'https://upwork.com/freelancers/~010203040506070809/'))).toBe(true);
        // The placeholders are written as <REPLACE ... HERE>, and some people keep the angle brackets
        expect(isContributorDetails(buildContributorDetails(`<${EMAIL}>`, `<${UPWORK_LINK}>`))).toBe(true);
        // GitHub turns a pasted email address into a Markdown link
        expect(isContributorDetails(buildContributorDetails(`[${EMAIL}](mailto:${EMAIL})`, UPWORK_LINK))).toBe(true);
    });

    it('ignores spacing, blank lines, line endings, and the case of the labels', () => {
        expect(isContributorDetails(`\n  Contributor details  \n\nYour Expensify account email:   ${EMAIL}\n\nUpwork Profile Link:${UPWORK_LINK}\n\n`)).toBe(true);
        // A byte order mark in front, as one real reply had
        expect(isContributorDetails(`\uFEFF${buildContributorDetails(EMAIL, UPWORK_LINK)}\r\n`)).toBe(true);
        expect(isContributorDetails(buildContributorDetails(EMAIL, UPWORK_LINK).replaceAll('\n', '\r\n'))).toBe(true);
        expect(isContributorDetails(`Contributor Details\nYour Expensify Account Email: ${EMAIL}\nUpwork profile link: ${UPWORK_LINK}`)).toBe(true);
    });

    it('rejects the format with a placeholder left in', () => {
        expect(isContributorDetails(buildContributorDetails('<REPLACE EMAIL HERE>', '<REPLACE LINK HERE>'))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(EMAIL, '<REPLACE LINK HERE>'))).toBe(false);
        expect(isContributorDetails(buildContributorDetails('<REPLACE EMAIL HERE>', UPWORK_LINK))).toBe(false);
    });

    it('rejects contributor details that come with anything else', () => {
        // Adding the three lines to a claim on the job must not carry the claim past the spam check
        expect(isContributorDetails(`${CONTRIBUTOR_DETAILS_BODY}\n\nPlease assign me, I can start today.`)).toBe(false);
        expect(isContributorDetails(`I would like to work on this issue.\n\n${CONTRIBUTOR_DETAILS_BODY}`)).toBe(false);
        expect(isContributorDetails(`${CONTRIBUTOR_DETAILS_BODY} Please assign me.`)).toBe(false);
        expect(isContributorDetails(`${CONTRIBUTOR_DETAILS_BODY}\n\n${VALID_PROPOSAL_BODY}`)).toBe(false);
    });

    it('rejects a claim on the job written where a value belongs', () => {
        expect(isContributorDetails(buildContributorDetails('please assign me to this issue', UPWORK_LINK))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(`${EMAIL} (please assign me)`, UPWORK_LINK))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(EMAIL, 'I applied on Upwork, please assign me'))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(EMAIL, `${UPWORK_LINK} and I can start today`))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(EMAIL, 'https://example.com/hire-me'))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(`[please assign me](mailto:${EMAIL})`, UPWORK_LINK))).toBe(false);
        expect(isContributorDetails(buildContributorDetails(EMAIL, `[please assign me](${UPWORK_LINK})`))).toBe(false);
    });

    it('rejects the lines out of order or with one missing', () => {
        expect(isContributorDetails(`Your Expensify account email: ${EMAIL}\nUpwork Profile Link: ${UPWORK_LINK}`)).toBe(false);
        expect(isContributorDetails(`Contributor details\nUpwork Profile Link: ${UPWORK_LINK}\nYour Expensify account email: ${EMAIL}`)).toBe(false);
        expect(isContributorDetails(`Contributor details\nYour Expensify account email: ${EMAIL}`)).toBe(false);
    });

    it('rejects a plain claim on the job and ordinary comments', () => {
        expect(isContributorDetails("I'm interested in working on this one, please assign me.")).toBe(false);
        expect(isContributorDetails('I would like to take on this issue. Please see my Upwork application.')).toBe(false);
        expect(isContributorDetails('Where do I post my contributor details?')).toBe(false);
        expect(isContributorDetails(VALID_PROPOSAL_BODY)).toBe(false);
    });

    it('rejects empty and missing bodies', () => {
        expect(isContributorDetails('')).toBe(false);
        expect(isContributorDetails(undefined)).toBe(false);
        expect(isContributorDetails(null)).toBe(false);
    });
});
