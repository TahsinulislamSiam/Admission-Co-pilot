/**
 * Written exam papers that ship with the app.
 *
 * These are practice papers, not board questions: each one lists a few written
 * questions the way an HSC/admission written test does. A student writes the
 * answers by hand, scans the sheet to a PDF and uploads it against the paper.
 *
 * An admin can add more papers and questions from Admin → Written exams; the
 * seed is only here so the section is not empty on a fresh install.
 */

const instruction =
  'Answer every question on your own paper. Write clearly, show your work and number each answer. ' +
  'Then scan all pages into one PDF and upload it here.'

export const writtenPapersSeed = [
  {
    id: 'wp-phy1',
    title: 'Physics 1st Paper — Written Practice',
    subject: 'physics',
    paper: '1st Paper',
    durationMin: 60,
    instructions: instruction,
    published: true,
    createdAt: '2026-12-09T07:00:00.000Z',
    questions: [
      {
        id: 'wq-phy1-1',
        position: 1,
        marks: 10,
        prompt:
          'Define velocity and acceleration. A car starts from rest and reaches 72 km/h in 8 s; find its acceleration and the distance travelled.',
        guidance: 'Define with units, then solve in SI units with the formula stated.',
      },
      {
        id: 'wq-phy1-2',
        position: 2,
        marks: 10,
        prompt:
          'State Newton’s second law of motion. A 4 kg block on a frictionless surface is pulled by a 12 N force; find the acceleration and the velocity after 3 s.',
        guidance: 'Write the law in words, then apply F = ma with a free-body sketch.',
      },
      {
        id: 'wq-phy1-3',
        position: 3,
        marks: 10,
        prompt:
          'Explain why the period of a simple pendulum is independent of its mass, and calculate the length of a pendulum whose period is 2 s (g = 9.8 m/s²).',
        guidance: 'Refer to the restoring force and the small-angle approximation.',
      },
    ],
  },
  {
    id: 'wp-chem1',
    title: 'Chemistry 1st Paper — Written Practice',
    subject: 'chemistry',
    paper: '1st Paper',
    durationMin: 45,
    instructions: instruction,
    published: true,
    createdAt: '2026-12-09T07:05:00.000Z',
    questions: [
      {
        id: 'wq-chem1-1',
        position: 1,
        marks: 10,
        prompt:
          'Describe the Rutherford scattering experiment and explain what the results showed about the structure of the atom.',
        guidance: 'Mention the observations (most alpha particles pass straight, some deflect sharply) and the conclusions.',
      },
      {
        id: 'wq-chem1-2',
        position: 2,
        marks: 10,
        prompt:
          'State the periodic law. Explain how atomic radius and electronegativity change across a period and why.',
        guidance: 'Give the trend for each property with the underlying reason (nuclear charge and shielding).',
      },
      {
        id: 'wq-chem1-3',
        position: 3,
        marks: 10,
        prompt:
          'Write the balanced equations for the reaction of dilute hydrochloric acid with magnesium, and calculate the volume of hydrogen produced at STP from 2.4 g of magnesium.',
        guidance: 'Show the mole ratio and use molar mass Mg = 24 g/mol.',
      },
    ],
  },
  {
    id: 'wp-eng1',
    title: 'English 1st Paper — Written Practice',
    subject: 'english',
    paper: '1st Paper',
    durationMin: 40,
    instructions: instruction,
    published: true,
    createdAt: '2026-12-09T07:10:00.000Z',
    questions: [
      {
        id: 'wq-eng1-1',
        position: 1,
        marks: 10,
        prompt:
          'Write a paragraph of about 150 words on “Why students should read beyond their syllabus”. Use at least two supporting examples.',
        guidance: 'Clear topic sentence, two developed examples, a closing line.',
      },
      {
        id: 'wq-eng1-2',
        position: 2,
        marks: 15,
        prompt:
          'Write a short application to your principal requesting permission to hold a science fair in your college.',
        guidance: 'Follow the standard application layout: addressee, subject, salutation, body, closing.',
      },
    ],
  },
]

export default writtenPapersSeed
