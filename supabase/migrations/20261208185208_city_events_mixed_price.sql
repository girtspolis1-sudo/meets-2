-- A price text that is free and paid at once ("Ieeja koncertā - bezmaksas; Ieejas maksa ballē:
-- 5 EUR") was stored as free by the city imports. sync-city-events now gives such a text
-- price_status 'mixed' (priceOf); this sets the same for the events already stored (the
-- Rēzeknes novads pages are read only once, so the import would not correct them itself).
update public.events
set price_status = 'mixed', updated_at = now()
where price_status = 'free'
  and date_to >= current_date
  and price_text ~* '(bez maksas|bezmaksas|ieeja brīva)'
  and price_text ~* '\d+([.,]\d{1,2})?\s*(eur\M|€)|€\s*\d';
