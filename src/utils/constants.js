export const SITE_URL = 'https://see-algorithms.com';

export const SUMMARY_COST = {
  // Simple trees/graphs (3 credits)
  BST: 3,
  BinaryHeap: 3,
  // Complex trees/graphs (5 credits)
  DFS: 5,
  BFS: 5,
  Dijkstras: 5,
  Prims: 5,
  TopSort: 5,
  Eulerian: 5,
  AVL: 5,
  RedBlackTree: 5,
  SplayTree: 5,
  BTree: 5,
  'B+Tree': 5,
  HuffmanCoding: 5,
};

export const PRICING_PLANS = [
  { id: 'basic', usd: 2.99, inr: 199, credits: 100, name: 'Basic' },
  { id: 'pro', usd: 4.99, inr: 299, credits: 200, name: 'Pro', recommended: true },
  { id: 'premium', usd: 8.99, inr: 499, credits: 400, name: 'Premium' },
];

export const AD_FREE_PLANS = [
  {
    id: 'adfree-30d',
    name: '30 Days',
    duration: 30,
    label: '30 days of ad-free access',
    usd: 2.99,
    inr: 199,
  },
  {
    id: 'adfree-6m',
    name: '6 Months',
    duration: 180,
    label: '180 days of ad-free access',
    usd: 14.99,
    inr: 899,
    recommended: true,
  },
  {
    id: 'adfree-1y',
    name: '1 Year',
    duration: 365,
    label: '365 days of ad-free access',
    usd: 24.99,
    inr: 1499,
  },
];

export const INITIAL_CREDITS = 50;

export const SITE_AUTHOR = {
  name: 'Akshay Karande',
  url: 'https://see-algorithms.com/author',
  github: 'https://github.com/akshay9136',
  linkedIn: 'https://www.linkedin.com/in/akshay-karande-365604130/',
  image: '/author.jpeg',
};

export const LEGAL_ENTITY = 'Akshay Vilas Karande';

export const PERSON_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  '@id': `${SITE_URL}/#person-akshay`,
  name: SITE_AUTHOR.name,
  url: SITE_AUTHOR.url,
  image: `${SITE_URL}${SITE_AUTHOR.image}`,
  sameAs: [SITE_AUTHOR.github, SITE_AUTHOR.linkedIn],
  jobTitle: 'Software Engineer & Educator',
  worksFor: {
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: 'See Algorithms',
    url: SITE_URL,
  },
  knowsAbout: [
    'Algorithms',
    'Data Structures',
    'Computer Science Education',
    'Interactive Visualizations',
    'Sorting Algorithms',
    'Graph Algorithms',
    'Self-Balancing Trees',
  ],
  description:
    'Software Engineer and Educator who built See Algorithms to make algorithm learning accessible through interactive visualizations.',
};
