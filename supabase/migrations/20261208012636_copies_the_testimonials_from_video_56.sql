INSERT INTO public.video_testimonials (youtube_id, first_name, rating, testimonial, position)
SELECT 'fJxKc270ncE', first_name, rating, testimonial, position
FROM public.video_testimonials
WHERE youtube_id = 'c8Za0ftw150'
ORDER BY position ASC, created_at ASC;