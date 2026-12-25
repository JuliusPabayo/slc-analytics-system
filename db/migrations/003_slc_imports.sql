-- SLCs can import for their own campus + college. college_id records that limit on the batch:
-- NULL = an Admin import covering every college in the file; set = an SLC import limited to that college.
ALTER TABLE import_batch ADD COLUMN IF NOT EXISTS college_id INT REFERENCES college(id);
