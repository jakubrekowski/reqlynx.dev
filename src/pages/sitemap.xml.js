// Tylko strony do indeksowania. /brand jest robocza, więc jej tu nie ma.
import projects from '../data/projects.json';
import { absolute, projectUrl } from '../lib/schema.js';

export const GET = () => {
  const urls = [absolute('/'), ...projects.map(projectUrl)];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml' } },
  );
};
