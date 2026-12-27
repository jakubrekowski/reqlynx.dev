import projects from '../../data/projects.json';
import { homeImage, projectImage } from '../../lib/og.js';

export const getStaticPaths = () => [
  { params: { id: 'home' } },
  ...projects.map((project) => ({ params: { id: project.id }, props: { project } })),
];

export const GET = async ({ props }) =>
  new Response(await (props.project ? projectImage(props.project) : homeImage()), { headers: { 'Content-Type': 'image/jpeg' } });
