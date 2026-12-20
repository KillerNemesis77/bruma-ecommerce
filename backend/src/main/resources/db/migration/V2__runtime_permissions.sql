-- Docker inicializa los dos roles. El perfil local también admite una BD con propietario único.
do $$
begin
  if current_user = 'bruma_migrator' then
    grant select, insert, update on accounts, products, orders to bruma_app;
    grant select, insert on audit_log, stock_movements, order_items to bruma_app;
    grant select, update on campaign to bruma_app;
    grant usage, select on all sequences in schema public to bruma_app;
  end if;
end $$;
