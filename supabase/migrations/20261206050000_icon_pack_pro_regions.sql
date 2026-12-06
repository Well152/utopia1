-- Pacote de ícones "pro" (ícones próprios duotone) e fusos corretos dos servidores
alter table site_settings drop constraint if exists site_settings_icon_pack_check;
alter table site_settings add constraint site_settings_icon_pack_check check (icon_pack in ('pro','classic','modern','minimal','fantasy'));
update site_settings set icon_pack = 'pro' where icon_pack is distinct from 'pro';
update region_settings set utc_offset = -3 where key = 'SA';
update region_settings set utc_offset = -4 where key = 'NA';
update region_settings set utc_offset = 2 where key = 'EU';
