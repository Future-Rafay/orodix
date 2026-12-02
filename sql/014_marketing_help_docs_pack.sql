create table if not exists public.help_categories (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  module text not null check (module in ('getting-started','catalog','customers','invoicing','pos','ecommerce','inventory','reports','settings')),
  slug text not null,
  sort_order integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, slug)
);

create table if not exists public.help_articles (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  category_id uuid references public.help_categories(id) on delete set null,
  module text not null check (module in ('getting-started','catalog','customers','invoicing','pos','ecommerce','inventory','reports','settings')),
  slug text not null,
  status text not null default 'draft' check (status in ('draft','published','archived')),
  sort_order integer not null default 100,
  related_slugs text[] not null default '{}',
  created_by uuid references auth.users(id) on delete set null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (tenant_id, slug)
);

create table if not exists public.help_article_translations (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid references public.tenants(id) on delete cascade,
  article_id uuid not null references public.help_articles(id) on delete cascade,
  locale text not null check (locale in ('en','de','fr')),
  title text not null,
  summary text not null,
  content_markdown text not null,
  search_vector tsvector generated always as (
    to_tsvector('simple', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(content_markdown, ''))
  ) stored,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (article_id, locale)
);

create index if not exists help_categories_tenant_module_idx
  on public.help_categories (tenant_id, module, sort_order);
create index if not exists help_articles_tenant_module_idx
  on public.help_articles (tenant_id, module, status, sort_order);
create index if not exists help_article_translations_locale_idx
  on public.help_article_translations (locale);
create index if not exists help_article_translations_search_idx
  on public.help_article_translations using gin (search_vector);

alter table public.help_categories enable row level security;
alter table public.help_articles enable row level security;
alter table public.help_article_translations enable row level security;

drop trigger if exists touch_help_categories_updated_at on public.help_categories;
create trigger touch_help_categories_updated_at before update on public.help_categories for each row execute function public.touch_updated_at();
drop trigger if exists touch_help_articles_updated_at on public.help_articles;
create trigger touch_help_articles_updated_at before update on public.help_articles for each row execute function public.touch_updated_at();
drop trigger if exists touch_help_article_translations_updated_at on public.help_article_translations;
create trigger touch_help_article_translations_updated_at before update on public.help_article_translations for each row execute function public.touch_updated_at();

drop policy if exists public_can_read_published_help_categories on public.help_categories;
create policy public_can_read_published_help_categories
on public.help_categories
for select
to anon, authenticated
using (is_active = true and tenant_id is null);

drop policy if exists public_can_read_published_help_articles on public.help_articles;
create policy public_can_read_published_help_articles
on public.help_articles
for select
to anon, authenticated
using (status = 'published' and tenant_id is null);

drop policy if exists public_can_read_published_help_translations on public.help_article_translations;
create policy public_can_read_published_help_translations
on public.help_article_translations
for select
to anon, authenticated
using (
  tenant_id is null
  and exists (
    select 1
    from public.help_articles article
    where article.id = help_article_translations.article_id
      and article.status = 'published'
      and article.tenant_id is null
  )
);

drop policy if exists tenant_managers_can_manage_help_categories on public.help_categories;
create policy tenant_managers_can_manage_help_categories
on public.help_categories
for all
to authenticated
using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]))
with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_managers_can_manage_help_articles on public.help_articles;
create policy tenant_managers_can_manage_help_articles
on public.help_articles
for all
to authenticated
using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]))
with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

drop policy if exists tenant_managers_can_manage_help_translations on public.help_article_translations;
create policy tenant_managers_can_manage_help_translations
on public.help_article_translations
for all
to authenticated
using (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]))
with check (tenant_id is not null and public.has_any_tenant_role(tenant_id, array['owner','admin','manager']::public.app_role[]));

create or replace function public.search_help_articles(
  p_locale text,
  p_query text default null,
  p_module text default null
)
returns table (
  article_id uuid,
  slug text,
  module text,
  title text,
  summary text,
  rank real
)
language sql
stable
security definer
set search_path = public
as $$
  select
    article.id as article_id,
    article.slug,
    article.module,
    translation.title,
    translation.summary,
    case
      when nullif(trim(coalesce(p_query, '')), '') is null then 0
      else ts_rank(translation.search_vector, plainto_tsquery('simple', p_query))
    end as rank
  from public.help_articles article
  join public.help_article_translations translation on translation.article_id = article.id
  where article.status = 'published'
    and article.tenant_id is null
    and translation.tenant_id is null
    and translation.locale = p_locale
    and (p_module is null or article.module = p_module)
    and (
      nullif(trim(coalesce(p_query, '')), '') is null
      or translation.search_vector @@ plainto_tsquery('simple', p_query)
    )
  order by rank desc, article.sort_order asc, translation.title asc;
$$;
