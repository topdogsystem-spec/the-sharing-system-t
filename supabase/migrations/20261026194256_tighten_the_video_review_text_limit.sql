-- Tighten the review text limit from 500 to 250 characters. Truncate any
-- existing reviews that exceed the new limit first so the constraint can be
-- added without violating existing rows.
UPDATE public.video_reviews
SET review = substr(review, 1, 250)
WHERE review IS NOT NULL AND char_length(review) > 250;

ALTER TABLE public.video_reviews DROP CONSTRAINT IF EXISTS video_reviews_review_check;
ALTER TABLE public.video_reviews ADD CONSTRAINT video_reviews_review_check
  CHECK (review IS NULL OR char_length(review) <= 250);