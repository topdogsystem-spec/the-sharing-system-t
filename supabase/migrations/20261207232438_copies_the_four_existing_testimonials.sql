INSERT INTO public.video_testimonials (youtube_id, first_name, rating, testimonial, position)
SELECT 'EGPcGAPUMgE', first_name, rating, testimonial, position
FROM public.video_testimonials
WHERE youtube_id = 'o0xcXMqVnt8'
ORDER BY position ASC, created_at ASC;