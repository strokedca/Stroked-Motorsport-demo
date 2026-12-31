import {publicRows, sitemapResponse} from '../lib/public-events.mjs';
import {sitemapPaths} from '../lib/community-pages.mjs';
export const onRequestGet = async ({request}) => {
  // A story outage must not take the whole sitemap down.
  const stories = await publicRows('stories').catch(() => []);
  return sitemapResponse(request, fetch, [...sitemapPaths, ...stories.map(story => '/stories/'+story.slug)]);
};
