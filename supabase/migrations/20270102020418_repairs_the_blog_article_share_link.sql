-- The article's page id is derived from its slug, and the slug was edited
-- after this bundle was shared, so the bundle pointed at an address that no
-- longer exists. Move it onto the article's current page id.
UPDATE public.share_bundles
SET page_ids = array_replace(
      page_ids,
      'blog:first-blog-article-of-the-new-year',
      'blog:3-reasons-dream-wild-cat-foods-6-fish-blend-matters-to-your-cat'
    )
WHERE 'blog:first-blog-article-of-the-new-year' = ANY(page_ids);

UPDATE public.favorites
SET video_id = 'blog:3-reasons-dream-wild-cat-foods-6-fish-blend-matters-to-your-cat'
WHERE video_id = 'blog:first-blog-article-of-the-new-year';