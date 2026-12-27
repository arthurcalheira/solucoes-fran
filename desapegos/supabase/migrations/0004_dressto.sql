alter table products drop constraint products_brand_check;
alter table products add constraint products_brand_check check (brand in ('farm','dressto','renner','riachuelo','cea','outras'));
