export const SITE_URL = 'https://see-algorithms.com';

export const SUMMARY_COST = {
  // Simple trees/graphs (3 credits)
  BST: 3,
  BinaryHeap: 3,
  DFS: 3,
  BFS: 3,
  // Complex trees/graphs (5 credits)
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

export const INITIAL_CREDITS = 50;

export const PRICING_PLANS = [
  {
    id: 'free',
    name: 'Free',
    usd: 0,
    inr: 0,
    credits: INITIAL_CREDITS,
    saveLimit: 5,
  },
  {
    id: 'plus-15d',
    name: 'Plus',
    usd: 4.99,
    inr: 299,
    duration: 15,
    credits: 300,
    saveLimit: 10,
  },
  {
    id: 'pro-30d',
    name: 'Pro',
    usd: 8.99,
    inr: 499,
    duration: 30,
    credits: 600,
    saveLimit: 20,
  },
];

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

export const baseUrlPg = () => {
  return process.env.NODE_ENV === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
}
