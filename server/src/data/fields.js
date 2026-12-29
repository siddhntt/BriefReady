// Defines the fixed Round 2 missing-field checklist and question priority categories.
export const REQUIRED_FIELDS = [
  {
    field: 'business',
    label: 'Business or purpose',
    category: 'scope',
    missingText: 'Business or purpose of the website',
    defaultQuestion: 'What is the business or main purpose of this website?',
  },
  {
    field: 'pages',
    label: 'Pages needed',
    category: 'scope',
    missingText: 'Pages needed for the website',
    defaultQuestion:
      'Which pages should the website include (for example Home, About, Services, Contact)?',
  },
  {
    field: 'text_writer',
    label: 'Who writes the text',
    category: 'other',
    missingText: 'Who writes the website text',
    defaultQuestion: 'Who will write the text for the website pages (you or our team)?',
  },
  {
    field: 'photos',
    label: 'Who provides photos',
    category: 'other',
    missingText: 'Who provides the photos',
    defaultQuestion: 'Will you provide the photos for the website, or should we source them?',
  },
  {
    field: 'deadline',
    label: 'Deadline',
    category: 'deadline',
    missingText: 'Target deadline',
    defaultQuestion: 'What is the target deadline for the website?',
  },
  {
    field: 'design_style',
    label: 'Design style',
    category: 'design',
    missingText: 'Preferred design style',
    defaultQuestion: 'What design style do you have in mind (colours, layout references, or mood)?',
  },
  {
    field: 'contact_method',
    label: 'Contact method',
    category: 'scope',
    conditionalOnContact: true,
    missingText: 'Contact method for the contact page',
    defaultQuestion:
      'For the contact page, should visitors use a phone number, a form, or both — and where should messages go?',
  },
];

export const CATEGORY_PRIORITY = {
  deadline: 1,
  scope: 2,
  design: 3,
  other: 4,
};
