-- Robota.ua sends 0 for an unstated salary; the adapter stored it as "0–0" and the UI showed "Salary listed".
UPDATE jobs
SET salary_text = NULL
WHERE salary_text = '0–0';

-- A pharmaceutical quality role matched the software-QA title rule because its teaser had no recognised context.
UPDATE jobs
SET relevant = 0
WHERE display_source = 'Robota.ua'
  AND lower(description) LIKE '%biologics%'
  AND lower(description) LIKE '%combination product%';
