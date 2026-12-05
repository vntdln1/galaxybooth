-- Store the provider transaction reference when Trakteer marks an export order as paid.
alter table public.galaxy_export_orders
add column payment_reference text unique;
