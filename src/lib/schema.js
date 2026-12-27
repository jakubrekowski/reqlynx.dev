/** Dane strukturalne (JSON-LD, schema.org) dla wyszukiwarek i asystentów AI. */
import site from '../data/site.json';
import projects from '../data/projects.json';

/** Pełny adres. Podstrony bez ukośnika na końcu, tak jak w linkach na stronie. */
export const absolute = (path) => new URL(path === '/' ? path : path.replace(/\/$/, ''), import.meta.env.SITE).href;

const HOME = absolute('/');
const ORG = `${HOME}#organization`;
const PERSON = `${HOME}#jakub`;
const SITE = `${HOME}#website`;

export const projectUrl = (project) => absolute(`/projects/${project.id}`);

const { company } = site;
const profiles = site.footer.links.map((l) => l.href);

const organization = {
  '@type': 'Organization',
  '@id': ORG,
  name: site.brand,
  alternateName: 'ReqLynx',
  legalName: company.legalName,
  url: HOME,
  logo: { '@type': 'ImageObject', url: absolute('/brand/icons/app-icon-512.png'), width: 512, height: 512 },
  image: absolute('/og/home.png'),
  description: site.hero.text,
  email: site.mail,
  vatID: company.vatId,
  taxID: company.vatId.slice(2),
  address: {
    '@type': 'PostalAddress',
    streetAddress: company.street,
    postalCode: company.postalCode,
    addressLocality: company.city,
    addressCountry: company.country,
  },
  contactPoint: { '@type': 'ContactPoint', contactType: 'sales', email: site.mail, url: absolute('/#contact') },
  founder: { '@id': PERSON },
};

const person = {
  '@type': 'Person',
  '@id': PERSON,
  name: 'Jakub Rekowski',
  url: HOME,
  jobTitle: site.jobTitle,
  worksFor: { '@id': ORG },
  sameAs: profiles,
  knowsAbout: [...new Set(projects.flatMap((p) => p.tags))],
};

const website = {
  '@type': 'WebSite',
  '@id': SITE,
  url: HOME,
  name: site.brand,
  inLanguage: 'en',
  publisher: { '@id': ORG },
};

export const homeSchema = () => [
  organization,
  person,
  website,
  {
    '@type': 'WebPage',
    '@id': `${HOME}#page`,
    url: HOME,
    name: site.title,
    description: site.hero.text,
    inLanguage: 'en',
    isPartOf: { '@id': SITE },
    about: { '@id': ORG },
    primaryImageOfPage: { '@type': 'ImageObject', url: absolute('/og/home.png') },
    mainEntity: {
      '@type': 'ItemList',
      name: site.projects.heading,
      itemListElement: projects.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: projectUrl(p) })),
    },
  },
];

export const projectSchema = (project) => {
  const url = projectUrl(project);
  const image = absolute(`/og/${project.id}.png`);
  return [
    organization,
    person,
    website,
    {
      '@type': 'WebPage',
      '@id': `${url}#page`,
      url,
      name: project.name,
      description: project.summary,
      inLanguage: 'en',
      isPartOf: { '@id': SITE },
      primaryImageOfPage: { '@type': 'ImageObject', url: image, width: 1200, height: 630 },
      breadcrumb: { '@id': `${url}#breadcrumb` },
      mainEntity: { '@id': `${url}#project` },
    },
    {
      '@type': 'CreativeWork',
      '@id': `${url}#project`,
      name: project.name,
      description: project.summary,
      abstract: project.overview,
      // adres samego produktu, jeśli jest publiczny
      url: project.link ?? url,
      image: [image, ...(project.screenshots ?? []).map(absolute)],
      dateCreated: project.year,
      keywords: project.tags.join(', '),
      creator: { '@id': PERSON },
      provider: { '@id': ORG },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${url}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: site.brand, item: HOME },
        { '@type': 'ListItem', position: 2, name: project.name, item: url },
      ],
    },
  ];
};

// "<" zamienione, żeby treść nie mogła zamknąć znacznika script
export const toJsonLd = (nodes) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
