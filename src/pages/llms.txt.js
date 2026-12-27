/** Streszczenie strony dla asystentów AI (llmstxt.org). Powstaje z tych samych danych co strona. */
import site from '../data/site.json';
import projects from '../data/projects.json';
import { clients } from '../data/wall.js';
import { absolute, projectUrl } from '../lib/schema.js';

const { company } = site;

export const GET = () =>
  new Response(`# ${site.brand}

> ${site.hero.text}

- Owner: Jakub Rekowski, ${site.jobTitle.toLowerCase()}
- Registered business: ${company.legalName}, ${company.street}, ${company.postalCode} ${company.city}, Poland, VAT ${company.vatId}
- E-mail: ${site.mail}
- Book a 30-minute call: ${site.call}
${site.footer.links.map((l) => `- ${l.label}: ${l.href}`).join('\n')}

## What Jakub does

${site.roles.map((r) => `- ${r.heading}: ${r.text}`).join('\n')}

## Clients

${clients.map((c) => `- ${c.name}: ${c.text}`).join('\n')}

## Projects

${projects.map((p) => `- [${p.name}](${projectUrl(p)}): ${p.summary} ${p.org}, ${p.year}. Role: ${p.role}. Built with ${p.tags.join(', ')}.${p.status === 'Decommissioned' ? ' No longer running.' : ''}`).join('\n')}

## Contact

- [Contact form](${absolute('/#contact')})
`, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
