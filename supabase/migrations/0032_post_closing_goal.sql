-- Team cards: the status strip ("อีก 3 วันปิดรับ") and the co-founder "เป้าหมายแรก".
-- Both optional. A post whose closes_on has passed counts as closed (src/lib/data/community.ts).
alter table public.team_posts add column if not exists closes_on date;
alter table public.cofounder_posts add column if not exists closes_on date;
alter table public.cofounder_posts add column if not exists first_goal text check (char_length(first_goal) <= 60);
