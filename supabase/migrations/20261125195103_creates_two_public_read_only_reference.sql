-- Table 1: food_products — premium food sizes, calories, prices, supplement containers.
CREATE TABLE IF NOT EXISTS public.food_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL,
  size text,
  product_group text NOT NULL,
  kcal_kg numeric DEFAULT 0,
  kcal_cup numeric DEFAULT 0,
  chews_per_container int DEFAULT 0,
  retail_price numeric DEFAULT 0,
  wholesale_price numeric DEFAULT 0,
  bag_weight_lbs numeric DEFAULT 0,
  bag_price numeric DEFAULT 0,
  system_price numeric DEFAULT 0,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.food_products TO anon;
GRANT SELECT ON public.food_products TO authenticated;
GRANT ALL ON public.food_products TO service_role;

ALTER TABLE public.food_products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read food products" ON public.food_products
  FOR SELECT TO anon USING (true);
CREATE POLICY "Auth read food products" ON public.food_products
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.food_products (brand, size, product_group, kcal_kg, kcal_cup, chews_per_container, retail_price, wholesale_price, bag_weight_lbs, sort_order) VALUES
-- All Life Stage Dog Food Nutritional System
('All Life Stage Dog Food Nutritional System', 'Small', 'all_life_stage', 3706, 458, 0, 47.70, 41.34, 8, 1),
('All Life Stage Dog Food Nutritional System', 'Large', 'all_life_stage', 3706, 458, 0, 90.48, 78.99, 20, 2),
('All Life Stage Dog Food Nutritional System', 'XL',    'all_life_stage', 3706, 458, 0, 174.10, 155.44, 40, 3),
-- Small Breed Puppy Food Nutritional System
('Small Breed Puppy Food Nutritional System', 'Small', 'small_breed_puppy', 3865, 469, 0, 62.19, 55.47, 6.6, 1),
('Small Breed Puppy Food Nutritional System', 'Large', 'small_breed_puppy', 3865, 469, 0, 94.26, 83.03, 17.6, 2),
-- Large Breed Puppy Food Nutritional System
('Large Breed Puppy Food Nutritional System', 'Small', 'large_breed_puppy', 3700, 407, 0, 63.09, 55.91, 6.6, 1),
('Large Breed Puppy Food Nutritional System', 'Large', 'large_breed_puppy', 3700, 407, 0, 114.35, 103.72, 17.6, 2),
('Large Breed Puppy Food Nutritional System', 'XL',    'large_breed_puppy', 3700, 407, 0, 181.90, 162.81, 35.3, 3),
-- Weight Loss Dog Food Nutritional System
('Weight Loss Dog Food Nutritional System', 'Small', 'weight_loss', 3439, 330, 0, 63.09, 55.79, 6.6, 1),
('Weight Loss Dog Food Nutritional System', 'Large', 'weight_loss', 3439, 330, 0, 98.18, 86.60, 17.6, 2),
('Weight Loss Dog Food Nutritional System', 'XL',    'weight_loss', 3439, 330, 0, 202.82, 186.04, 35.3, 3),
-- All Life Stage Grain Free (prices TBD)
('All Life Stage Grain Free Nutritional System', 'Small', 'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 1),
('All Life Stage Grain Free Nutritional System', 'Large', 'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 2),
('All Life Stage Grain Free Nutritional System', 'XL',    'all_life_stage_grain_free', 3884, 501, 0, 0, 0, 0, 3),
-- Lamb and Rice (prices TBD)
('Lamb and Rice Dog Food Nutritional System', 'Small', 'lamb_rice', 3709, 427, 0, 0, 0, 0, 1),
('Lamb and Rice Dog Food Nutritional System', 'Large', 'lamb_rice', 3709, 427, 0, 0, 0, 0, 2),
('Lamb and Rice Dog Food Nutritional System', 'XL',    'lamb_rice', 3709, 427, 0, 0, 0, 0, 3),
-- Performance Dog Food
('Performance Dog Food for All Life Stages Nutritional System', null, 'performance', 3918, 502, 0, 0, 124.00, 40.0, 1),
-- Other Dog Foods
('Dream Wild Freeze-Dried Chicken & Turkey Recipe Adult Dog Food', '1.5lb', 'other_dog_foods', 4607, 299, 0, 57.75, 53.56, 1.5, 1),
('Dream Wild Freeze-Dried Chicken & Turkey Recipe Adult Dog Food', '3lb',   'other_dog_foods', 4607, 299, 0, 107.11, 101.86, 3.0, 2),
('Whelping Wonders', '40lb', 'other_dog_foods', 3795, 470, 0, 0, 119.00, 40.0, 3),
('Pork & Venison Canned Recipe', '5.5 ounce', 'canned', 0, 163, 0, 44.21, 40.92, 0, 1),
('Pork & Venison Canned Recipe', '13 ounce',  'canned', 0, 386, 0, 61.44, 57.10, 0, 2),
-- Companion Supplements: one Small (45ct) + one Large (90ct) container per food system.
('Companion Supplement All Life Stage Dog Food', 'Small', 'companion_supplement_all_life_stage', 0, 0, 45, 34.65, 30.46, 0, 1),
('Companion Supplement All Life Stage Dog Food', 'Large', 'companion_supplement_all_life_stage', 0, 0, 90, 49.35, 45.15, 0, 2),
('Companion Supplement Weight Loss Dog Food', 'Small', 'companion_supplement_weight_loss', 0, 0, 45, 36.75, 33.60, 0, 1),
('Companion Supplement Weight Loss Dog Food', 'Large', 'companion_supplement_weight_loss', 0, 0, 90, 53.56, 49.35, 0, 2),
('Companion Supplement Lamb Dog Food', 'Small', 'companion_supplement_lamb_rice', 0, 0, 45, 36.75, 32.56, 0, 1),
('Companion Supplement Lamb Dog Food', 'Large', 'companion_supplement_lamb_rice', 0, 0, 90, 51.45, 47.25, 0, 2),
('Companion Supplement Grain Free Dog Food', 'Small', 'companion_supplement_all_life_stage_grain_free', 0, 0, 45, 36.75, 32.56, 0, 1),
('Companion Supplement Grain Free Dog Food', 'Large', 'companion_supplement_all_life_stage_grain_free', 0, 0, 90, 51.45, 47.25, 0, 2),
('Companion Supplement Small Breed Puppy Food', 'Small', 'companion_supplement_small_breed_puppy', 0, 0, 45, 33.00, 29.00, 0, 1),
('Companion Supplement Small Breed Puppy Food', 'Large', 'companion_supplement_small_breed_puppy', 0, 0, 90, 47.00, 43.00, 0, 2),
('Companion Supplement Large Breed Puppy Food', 'Small', 'companion_supplement_large_breed_puppy', 0, 0, 45, 33.00, 29.00, 0, 1),
('Companion Supplement Large Breed Puppy Food', 'Large', 'companion_supplement_large_breed_puppy', 0, 0, 90, 47.00, 43.00, 0, 2);

-- Table 2: competitor_brands — competitor food data for the comparison feature.
CREATE TABLE IF NOT EXISTS public.competitor_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand text NOT NULL,
  calories_per_cup numeric DEFAULT 0,
  bag_weight_lbs numeric DEFAULT 0,
  price_per_bag numeric DEFAULT 0,
  owner text,
  sort_order int DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

GRANT SELECT ON public.competitor_brands TO anon;
GRANT SELECT ON public.competitor_brands TO authenticated;
GRANT ALL ON public.competitor_brands TO service_role;

ALTER TABLE public.competitor_brands ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public read competitor brands" ON public.competitor_brands
  FOR SELECT TO anon USING (true);
CREATE POLICY "Auth read competitor brands" ON public.competitor_brands
  FOR SELECT TO authenticated USING (true);

INSERT INTO public.competitor_brands (brand, owner, sort_order) VALUES
('4health', 'Tractor Supply', 1),
('Acana', 'Mars', 2),
('Alpo', 'Nestlé Purina', 3),
('American Journey', 'Chewy', 4),
('Annamaet', 'Annamaet', 5),
('Authority', 'PetSmart', 6),
('AvoDerm', 'Breeder''s Choice', 7),
('Badlands Ranch', 'Badlands Ranch', 8),
('Beneful', 'Nestlé Purina', 9),
('Beyond', 'Nestlé Purina', 10),
('Bil-Jac', 'Bil-Jac', 11),
('Blue Basics', 'General Mills', 12),
('Blue Buffalo', 'General Mills', 13),
('Blue Freedom', 'General Mills', 14),
('Blue Life Protection', 'General Mills', 15),
('Blue Wilderness', 'General Mills', 16),
('California Natural', 'Mars', 17),
('Canidae', 'Canidae', 18),
('Carna4', 'Carna4', 19),
('Castor & Pollux', 'Nestlé Purina', 20),
('Cesar', 'Mars', 21),
('Crave', 'Mars', 22),
('Diamond', 'Diamond', 23),
('Diamond Naturals', 'Diamond', 24),
('Dog Chow', 'Nestlé Purina', 25),
('Dr. Tim''s', 'Dr. Tim''s', 26),
('Eagle Pack', 'WellPet', 27),
('Earthborn Holistic', 'Midwestern', 28),
('Eukanuba', 'Mars', 29),
('Evo', 'Mars', 30),
('Farmina N&D', 'Farmina', 31),
('Farmina Vet Life', 'Farmina', 32),
('Finicky Dog', 'KLN', 33),
('FirstMate', 'FirstMate', 34),
('Freshpet', 'Freshpet', 35),
('Fromm', 'Fromm', 36),
('Fussie Dog', 'Pets Global', 37),
('Gather', 'Petcurean', 38),
('Go! Solutions', 'Petcurean', 39),
('Gravy Train', 'Post', 40),
('Greenies', 'Mars', 41),
('Halo', 'Halo', 42),
('HealthWise', 'Mars', 43),
('Hill''s Healthy Advantage', 'Colgate-Palmolive', 44),
('Hill''s Prescription Diet', 'Colgate-Palmolive', 45),
('Hill''s Science Diet', 'Colgate-Palmolive', 46),
('Holistic Select', 'WellPet', 47),
('Iams', 'Mars', 48),
('Inception', 'Pets Global', 49),
('Innova', 'Mars', 50),
('Instinct', 'Instinct', 51),
('James Wellbeloved', 'Mars', 52),
('Jinx', 'Jinx', 53),
('JustFoodForDogs', 'Independent', 54),
('Kibbles ''n Bits', 'Post', 55),
('Kirkland Signature', 'Costco', 56),
('Lucy Pet', 'Lucy Pet', 57),
('Merrick', 'Nestlé Purina', 58),
('Mighty Dog', 'Nestlé Purina', 59),
('Muenster', 'Muenster', 60),
('Natural Balance', 'Post', 61),
('Nature''s Logic', 'Mid America', 62),
('Nature''s Recipe', 'Post', 63),
('Now Fresh', 'Petcurean', 64),
('Nulo', 'Nulo', 65),
('Nutra-Nuggets', 'Diamond', 66),
('NutriSource', 'KLN', 67),
('Nutro', 'Mars', 68),
('Ollie', 'Ollie', 69),
('Open Farm', 'Open Farm', 70),
('Organix', 'Nestlé Purina', 71),
('Orijen', 'Mars', 72),
('Pedigree', 'Mars', 73),
('Premium Edge', 'Diamond', 74),
('Primal', 'Independent', 75),
('Pro Pac', 'Midwestern', 76),
('PureVita', 'KLN', 77),
('Purina ONE', 'Nestlé Purina', 78),
('Purina Pro Plan', 'Nestlé Purina', 79),
('Rachael Ray Nutrish', 'Post', 80),
('Redbarn', 'Redbarn', 81),
('Retriever', 'Tractor Supply', 82),
('Royal Canin', 'Mars', 83),
('Simply Nourish', 'PetSmart', 84),
('Solid Gold', 'Solid Gold', 85),
('Sportmix', 'Midwestern', 86),
('Spot & Tango', 'Spot & Tango', 87),
('Stella & Chewy''s', 'Independent', 88),
('Sundays', 'Sundays', 89),
('Taste of the Wild', 'Diamond', 90),
('Tender & True', 'Tender & True', 91),
('The Farmer''s Dog', 'Independent', 92),
('The Honest Kitchen', 'The Honest Kitchen', 93),
('Victor', 'Mid America', 94),
('Wag', 'Amazon', 95),
('Wellness', 'WellPet', 96),
('Wellness CORE', 'WellPet', 97),
('WholeHearted', 'Petco', 98),
('Zignature', 'Pets Global', 99),
('Ziwi Peak', 'Ziwi', 100);