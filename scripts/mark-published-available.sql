UPDATE properties SET status='available', updated_at=CURRENT_TIMESTAMP WHERE published=1 AND archived=0 AND status='on hold' AND (id,slug,updated_at) IN (VALUES
('39537c8d-a31c-46b7-88ea-b8992e2bd6bb','sri-lakshmi-varahi-avenue','2026-12-05 19:02:09'),
('9a83d594-bdf7-4279-9b06-f6548ccebcb9','sri-sai-lakshmi-brindavanam-pothireddypalem','2026-12-05 19:02:06'),
('a707e60e-08b6-4892-bb03-60f8855b511b','brundavanam-pothireddypalem-gnr','2026-12-05 19:02:04'),
('b4907714-d196-4d88-84af-7818c4003a36','anjani-balaji-icon-allipuram','2026-12-05 19:02:07'),
('d392bceb-de0f-4a8a-ab25-8a14321d0ba6','gundlapalem-layout','2026-12-05 19:02:03'),
('d7f33655-9256-400d-8ac0-3b284a7ef71e','sree-balaji-ikon-kanuparthipadu','2026-12-05 19:02:08'),
('db5a31cd-bc3b-4f0a-b32e-689d84746453','gopala-brundavanam-sullurpeta','2026-12-05 19:02:02'));
UPDATE site_settings SET value=CAST(value AS INTEGER)+1 WHERE key='revision' AND changes()>0;
