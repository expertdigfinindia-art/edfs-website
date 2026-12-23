-- EDFS database for Supabase.
-- Run this whole file ONCE in Supabase > SQL Editor on a new project.
-- The browser never touches the tables directly. Every read and write goes through
-- the functions below, and each one checks who is signed in.

create schema if not exists private;

-- ---------- Tables ----------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text not null default '',
  city text not null default '',
  role text not null default 'customer' check (role in ('admin','employee','customer')),
  department text check (department in ('Relationship','Credit','Accounts','Partner')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  check ((role = 'employee') = (department is not null))
);

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  site jsonb not null,
  offers jsonb not null default '[]'
);

create table public.cases (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  customer_id uuid references public.profiles(id) on delete set null,
  name text not null,
  phone text not null,
  city text not null,
  product text not null,
  team text not null,
  message text not null default '',
  status text not null default 'New',
  reply text not null default '',
  notes text not null default '',
  checklist text not null default '',
  provider text not null default '',
  due date,
  renewal date,
  assignee_id uuid references public.profiles(id) on delete set null,
  partner_id uuid references public.profiles(id) on delete set null,
  requested numeric(15,2), sanctioned numeric(15,2), disbursed numeric(15,2),
  fee numeric(15,2), received numeric(15,2), cost numeric(15,2),
  version int not null default 1
);
create index on public.cases (customer_id);
create index on public.cases (assignee_id);
create index on public.cases (partner_id);
create index on public.cases (phone, created_at);
create index on public.cases (created_at);

create table public.case_history (
  id bigint generated always as identity primary key,
  case_id bigint not null references public.cases(id) on delete cascade,
  stamp timestamptz not null default now(),
  actor text not null,
  stage text not null
);
create index on public.case_history (case_id);

-- Lock the tables: row level security on, no policies, no grants.
alter table public.profiles enable row level security;
alter table public.site_settings enable row level security;
alter table public.cases enable row level security;
alter table public.case_history enable row level security;
revoke all on public.profiles, public.site_settings, public.cases, public.case_history from anon, authenticated;

-- ---------- Accounts ----------
-- Everyone who signs up starts as a customer. Only an admin can change that.
create function private.sync_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, lower(coalesce(new.email, '')))
  on conflict (id) do update set email = excluded.email;
  return new;
end $$;
create trigger edfs_sync_profile after insert or update of email on auth.users
  for each row execute function private.sync_profile();
insert into public.profiles (id, email) select id, lower(coalesce(email, '')) from auth.users;

create function private.me() returns public.profiles
language sql stable security definer set search_path = '' as $$
  select p from public.profiles p where p.id = auth.uid() and p.active
$$;

-- Run by hand in the SQL Editor to create the first administrator:
--   select private.make_admin('you@example.com');
create function private.make_admin(p_email text) returns text
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set role = 'admin', department = null, active = true where email = lower(trim(p_email));
  if not found then raise exception 'No account with that email. Register on the website first.'; end if;
  return 'Done. Sign out and in again on the website.';
end $$;

-- ---------- Checks ----------
create function private.fail(msg text default 'Check the details and try again.') returns void
language plpgsql set search_path = '' as $$ begin raise exception '%', msg; end $$;

create function private.txt(p jsonb, k text, max_len int, needed boolean default false) returns text
language plpgsql immutable set search_path = '' as $$
declare v text := trim(coalesce(p->>k, ''));
begin
  if length(v) > max_len or (needed and v = '') then
    raise exception 'Check the details and try again.';
  end if;
  return v;
end $$;

create function private.money(p jsonb, k text) returns numeric
language plpgsql immutable set search_path = '' as $$
declare v text := trim(coalesce(p->>k, ''));
begin
  if v = '' then return null; end if;
  if v !~ '^\d{1,13}(\.\d{1,2})?$' then raise exception 'Enter amounts as plain numbers.'; end if;
  return v::numeric;
end $$;

create function private.day(p jsonb, k text) returns date
language plpgsql immutable set search_path = '' as $$
declare v text := trim(coalesce(p->>k, ''));
begin
  if v = '' then return null; end if;
  if v !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Enter a valid date.'; end if;
  return make_date(left(v,4)::int, substr(v,6,2)::int, right(v,2)::int);
exception when datetime_field_overflow then raise exception 'Enter a valid date.';
end $$;

-- ---------- What each person can see ----------
create function private.visible_cases(u public.profiles) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(row_data order by id desc), '[]') from (
    select c.id,
      jsonb_build_object('id', c.id, 'product', c.product, 'status', c.status,
        'created', to_char(c.created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'))
      || case
        when u.role = 'customer' then
          jsonb_build_object('message', c.message, 'reply', c.reply, 'checklist', c.checklist)
        when u.department = 'Partner' then
          jsonb_build_object('name', c.name)
        when u.department = 'Accounts' then
          jsonb_build_object('version', c.version, 'team', c.team, 'provider', c.provider, 'assignee', a.email,
            'requested', c.requested, 'sanctioned', c.sanctioned, 'disbursed', c.disbursed,
            'fee', c.fee, 'received', c.received, 'cost', c.cost)
        else
          jsonb_build_object('version', c.version, 'team', c.team, 'name', c.name, 'phone', c.phone, 'city', c.city,
            'message', c.message, 'reply', c.reply, 'notes', c.notes, 'checklist', c.checklist,
            'provider', c.provider, 'due', c.due, 'renewal', c.renewal, 'owner', o.email,
            'assignee', a.email, 'partner', r.email,
            'requested', c.requested, 'sanctioned', c.sanctioned, 'disbursed', c.disbursed)
          || case when u.role = 'admin' then jsonb_build_object('fee', c.fee, 'received', c.received, 'cost', c.cost,
            'history', (select coalesce(jsonb_agg(jsonb_build_object(
                'stamp', to_char(h.stamp at time zone 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
                'actor', h.actor, 'stage', h.stage) order by h.id desc), '[]')
              from public.case_history h where h.case_id = c.id)) else '{}'::jsonb end
      end as row_data
    from public.cases c
    left join public.profiles o on o.id = c.customer_id
    left join public.profiles a on a.id = c.assignee_id
    left join public.profiles r on r.id = c.partner_id
    where u.role = 'admin'
      or (u.role = 'customer' and c.customer_id = u.id)
      or (u.role = 'employee' and (u.department = 'Accounts'
        or (u.department = 'Partner' and c.partner_id = u.id)
        or (u.department in ('Relationship','Credit') and c.assignee_id = u.id)))
  ) t
$$;

create function public.get_state() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.me(); s public.site_settings;
begin
  select * into s from public.site_settings where id = 1;
  return jsonb_build_object('site', s.site, 'offers', s.offers,
    'user', case when u.id is null then null else jsonb_build_object('email', u.email, 'name', u.full_name,
      'phone', u.phone, 'city', u.city, 'admin', u.role = 'admin', 'role', u.department) end,
    'leads', case when u.id is null then '[]'::jsonb else private.visible_cases(u) end,
    'staff', case when u.role = 'admin' then (select coalesce(jsonb_agg(jsonb_build_object('email', p.email,
        'role', p.department, 'active', p.active) order by p.email), '[]')
      from public.profiles p where p.role = 'employee') else '[]'::jsonb end);
end $$;

-- ---------- Actions ----------
create function public.submit_enquiry(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.me(); v_team text; v_phone text := private.txt(p, 'phone', 10, true);
  v_product text := private.txt(p, 'product', 300, true); v_lang text := private.txt(p, 'language', 12); v_id bigint;
begin
  if v_phone !~ '^[6-9]\d{9}$' then perform private.fail('Enter a 10-digit Indian mobile number.'); end if;
  if p->>'consent' is distinct from 'on' then perform private.fail('Please tick the consent box.'); end if;
  select x->>0 into v_team from public.site_settings s, jsonb_array_elements(s.site->'products') x where x->>1 = v_product limit 1;
  if v_team is null then perform private.fail('Choose a service from the list.'); end if;
  -- Slow down spam: five a day per number, two hundred an hour overall.
  if (select count(*) from public.cases where phone = v_phone and created_at > now() - interval '1 day') >= 5
     or (select count(*) from public.cases where created_at > now() - interval '1 hour') >= 200 then
    perform private.fail('Too many enquiries. Please try again later or call us.');
  end if;
  insert into public.cases (customer_id, partner_id, name, phone, city, product, team, message, requested)
  values (case when u.role = 'customer' then u.id end, case when u.department = 'Partner' then u.id end,
    private.txt(p, 'name', 80, true), v_phone, private.txt(p, 'city', 80, true), v_product, v_team,
    case when v_lang = '' then '' else '[' || v_lang || '] ' end || private.txt(p, 'message', 500),
    private.money(p, 'requested'))
  returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create function public.update_case(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.me(); c public.cases; handler boolean; v_email text;
begin
  select * into c from public.cases where id = (p->>'id')::bigint for update;
  handler := coalesce(u.role = 'admin' or (u.department in ('Relationship','Credit') and c.assignee_id = u.id), false);
  if c.id is null or not (handler or coalesce(u.department = 'Accounts', false)) then
    perform private.fail('You do not have access to this case.');
  end if;
  if (p->>'version')::int is distinct from c.version then
    perform private.fail('Someone else changed this case. Reopen Cases and try again.');
  end if;

  if handler then
    if coalesce(p->>'status', '') not in ('New','Contacted','In progress','Documents pending','Under review',
      'Submitted','Sanctioned','Disbursed','Policy issued','Completed','Closed') then
      perform private.fail('Choose a valid stage.');
    end if;
    c.status := p->>'status';
    c.reply := private.txt(p, 'reply', 1000);
    c.notes := private.txt(p, 'notes', 2000);
    if p ? 'checklist' then c.checklist := private.txt(p, 'checklist', 1000); end if;
    if p ? 'provider' then c.provider := private.txt(p, 'provider', 150); end if;
    if p ? 'due' then c.due := private.day(p, 'due'); end if;
    if p ? 'renewal' then c.renewal := private.day(p, 'renewal'); end if;
    if p ? 'requested' then c.requested := private.money(p, 'requested'); end if;
    if p ? 'sanctioned' then c.sanctioned := private.money(p, 'sanctioned'); end if;
    if p ? 'disbursed' then c.disbursed := private.money(p, 'disbursed'); end if;
  end if;

  if u.role = 'admin' or u.department = 'Accounts' then
    if p ? 'fee' then c.fee := private.money(p, 'fee'); end if;
    if p ? 'received' then c.received := private.money(p, 'received'); end if;
    if p ? 'cost' then c.cost := private.money(p, 'cost'); end if;
  end if;

  if u.role = 'admin' then
    if p ? 'assignee' then
      v_email := private.txt(p, 'assignee', 200);
      if v_email is distinct from coalesce((select email from public.profiles where id = c.assignee_id), '') then
        c.assignee_id := (select id from public.profiles where email = v_email and active and department in ('Relationship','Credit'));
        if v_email <> '' and c.assignee_id is null then perform private.fail('Choose an active Relationship or Credit employee.'); end if;
      end if;
    end if;
    if p ? 'partner' then
      v_email := private.txt(p, 'partner', 200);
      if v_email is distinct from coalesce((select email from public.profiles where id = c.partner_id), '') then
        c.partner_id := (select id from public.profiles where email = v_email and active and department = 'Partner');
        if v_email <> '' and c.partner_id is null then perform private.fail('Choose an active Partner.'); end if;
      end if;
    end if;
  end if;

  if coalesce(c.received, 0) > coalesce(c.fee, 0) or coalesce(c.disbursed, 0) > coalesce(c.sanctioned, 0) then
    perform private.fail('Check receipts against fees and disbursements against sanctions.');
  end if;

  update public.cases set status = c.status, reply = c.reply, notes = c.notes, checklist = c.checklist,
    provider = c.provider, due = c.due, renewal = c.renewal, requested = c.requested, sanctioned = c.sanctioned,
    disbursed = c.disbursed, fee = c.fee, received = c.received, cost = c.cost,
    assignee_id = c.assignee_id, partner_id = c.partner_id, version = version + 1 where id = c.id;
  insert into public.case_history (case_id, actor, stage) values (c.id, u.email, c.status);
  return '{"ok":true}';
end $$;

create function public.update_profile(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.me(); v_phone text := private.txt(p, 'phone', 10);
begin
  if u.id is null then perform private.fail('Please sign in.'); end if;
  if v_phone <> '' and v_phone !~ '^[6-9]\d{9}$' then perform private.fail('Enter a 10-digit Indian mobile number.'); end if;
  update public.profiles set full_name = private.txt(p, 'name', 80, true), phone = v_phone, city = private.txt(p, 'city', 80) where id = u.id;
  return '{"ok":true}';
end $$;

create function private.need_admin() returns public.profiles
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.me();
begin
  if u.role is distinct from 'admin' then raise exception 'Administrators only.'; end if;
  return u;
end $$;

create function public.list_users(p jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := lower(private.txt(p, 'q', 200));
begin
  perform private.need_admin();
  return (select coalesce(jsonb_agg(to_jsonb(t)), '[]') from (
    select x.id, x.email, x.full_name as name, x.role, x.department, x.active,
      (select count(*) from public.cases c where c.customer_id = x.id or c.assignee_id = x.id) as cases
    from public.profiles x
    where q = '' or strpos(lower(x.email || ' ' || x.full_name || ' ' || x.phone), q) > 0
    order by array_position(array['admin','employee','customer'], x.role), x.email limit 200) t);
end $$;

create function public.set_user_access(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare u public.profiles := private.need_admin(); v_access text := coalesce(p->>'access', '');
begin
  if (p->>'id')::uuid = u.id then perform private.fail('You cannot change your own access.'); end if;
  if v_access not in ('admin','customer','Relationship','Credit','Accounts','Partner') then perform private.fail(); end if;
  -- An employee must have confirmed that the email address is theirs.
  if v_access <> 'customer' and not exists (select 1 from auth.users where id = (p->>'id')::uuid and email_confirmed_at is not null) then
    perform private.fail('This person must confirm their email address first.');
  end if;
  update public.profiles set
    role = case when v_access in ('admin','customer') then v_access else 'employee' end,
    department = case when v_access in ('admin','customer') then null else v_access end,
    active = coalesce((p->>'active')::boolean, true)
  where id = (p->>'id')::uuid;
  if not found then perform private.fail('User not found.'); end if;
  return '{"ok":true}';
end $$;

create function public.save_site(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x jsonb; clean jsonb;
begin
  perform private.need_admin();
  if jsonb_typeof(p->'products') is distinct from 'array' or jsonb_array_length(p->'products') not between 1 and 200 then
    perform private.fail('Add at least one product.');
  end if;
  for x in select * from jsonb_array_elements(p->'products') loop
    if jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 3
      or exists (select 1 from jsonb_array_elements_text(x) v where v is null or trim(v) = '' or length(v) > 300) then
      perform private.fail('Complete every product field (300 characters at most).');
    end if;
  end loop;
  if (select count(distinct e->>1) <> count(*) from jsonb_array_elements(p->'products') e) then
    perform private.fail('Use unique product names.');
  end if;
  clean := jsonb_build_object('headline', private.txt(p, 'headline', 1000, true), 'intro', private.txt(p, 'intro', 1000, true),
    'contact', private.txt(p, 'contact', 1000, true), 'about', private.txt(p, 'about', 1000, true), 'products', p->'products');
  update public.site_settings set site = clean where id = 1;
  return '{"ok":true}';
end $$;

create function public.save_offers(p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare x jsonb; i int;
begin
  perform private.need_admin();
  if jsonb_typeof(p->'rows') is distinct from 'array' or jsonb_array_length(p->'rows') > 100 then perform private.fail(); end if;
  for x in select * from jsonb_array_elements(p->'rows') loop
    if jsonb_typeof(x) <> 'array' or jsonb_array_length(x) <> 9
      or exists (select 1 from jsonb_array_elements_text(x) v where v is null or trim(v) = '' or length(v) > 300) then
      perform private.fail('Complete every lender field.');
    end if;
    for i in 2..5 loop
      if x->>i !~ '^\d{1,12}(\.\d{1,4})?$' then perform private.fail('Enter lender figures as plain numbers.'); end if;
    end loop;
    if (x->>2)::numeric > 100 or (x->>3)::numeric not between 1 and 50 or (x->>5)::numeric > 100 then
      perform private.fail('Check the rate, years and EMI percentage.');
    end if;
  end loop;
  update public.site_settings set offers = p->'rows' where id = 1;
  return '{"ok":true}';
end $$;

-- ---------- Private document storage ----------
-- Files are saved as <case number>/<random name>.pdf
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('case-documents', 'case-documents', false, 5242880, array['application/pdf']);

create function private.can_open_documents(object_name text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare u public.profiles := private.me();
begin
  if u.id is null or object_name !~ '^\d{1,15}/[0-9a-f-]{36}\.pdf$' then return false; end if;
  return exists (select 1 from public.cases c where c.id = split_part(object_name, '/', 1)::bigint
    and (u.role = 'admin' or (u.role = 'customer' and c.customer_id = u.id)
      or (u.department in ('Relationship','Credit') and c.assignee_id = u.id)));
end $$;

create function private.has_document_room(object_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) < 10 from storage.objects
  where bucket_id = 'case-documents' and split_part(name, '/', 1) = split_part(object_name, '/', 1)
$$;

create policy edfs_read_documents on storage.objects for select to authenticated
  using (bucket_id = 'case-documents' and private.can_open_documents(name));
create policy edfs_add_documents on storage.objects for insert to authenticated
  with check (bucket_id = 'case-documents' and private.can_open_documents(name) and private.has_document_room(name));

-- ---------- Who may call what ----------
revoke execute on all functions in schema private from public, anon, authenticated;
grant usage on schema private to authenticated;
grant execute on function private.can_open_documents(text), private.has_document_room(text) to authenticated;

revoke execute on function public.get_state(), public.submit_enquiry(jsonb), public.update_case(jsonb),
  public.update_profile(jsonb), public.list_users(jsonb), public.set_user_access(jsonb),
  public.save_site(jsonb), public.save_offers(jsonb) from public, anon, authenticated;
grant execute on function public.get_state(), public.submit_enquiry(jsonb) to anon, authenticated;
grant execute on function public.update_case(jsonb), public.update_profile(jsonb), public.list_users(jsonb),
  public.set_user_access(jsonb), public.save_site(jsonb), public.save_offers(jsonb) to authenticated;

-- ---------- Website text (from your existing site) ----------
insert into public.site_settings (id, site) values (1, $edfs${
 "headline": "Finance, insurance and tax help in one place.",
 "intro": "Plan a loan, protect your family or get help running your business. Choose a service and request a call from our Bhubaneswar team.",
 "contact": "Bhubaneswar, Odisha",
 "about": "Expert Digital Financial Services helps individuals and businesses with funding, insurance enquiries, tax matters and business planning.",
 "products": [
  [
   "Loans",
   "Business loan",
   "Fund expansion, equipment or everyday business costs."
  ],
  [
   "Loans",
   "Home loan",
   "Plan a home purchase, construction or renovation."
  ],
  [
   "Loans",
   "Personal loan",
   "Discuss funding for planned or unexpected expenses."
  ],
  [
   "Loans",
   "Loan against property",
   "Explore borrowing against residential or commercial property."
  ],
  [
   "Business",
   "Working capital",
   "Discuss cash credit and overdraft options for payment gaps."
  ],
  [
   "Business",
   "Project finance",
   "Plan funding for a new unit or expansion."
  ],
  [
   "Insurance",
   "Health insurance",
   "Explore hospital cover for yourself or your family."
  ],
  [
   "Insurance",
   "Life insurance",
   "Discuss financial protection for your dependants."
  ],
  [
   "Insurance",
   "Motor insurance",
   "Ask about cover for a car or two-wheeler."
  ],
  [
   "Business consultancy",
   "Business setup",
   "Discuss entity selection, registration and a plan for starting operations."
  ],
  [
   "Business consultancy",
   "DPR and CMA reports",
   "Prepare project costs, cash flow projections and bank finance proposals."
  ],
  [
   "Business consultancy",
   "Virtual CFO",
   "Review working capital, budgets, management reports and profitability."
  ],
  [
   "Business consultancy",
   "MSME and startup support",
   "Discuss registrations, funding plans and operational needs."
  ],
  [
   "Business consultancy",
   "Valuation and due diligence",
   "Discuss a proposed investment, business sale or transaction review."
  ],
  [
   "Tax services",
   "Income tax and ITR",
   "Get help with individual or business returns and tax planning."
  ],
  [
   "Tax services",
   "GST services",
   "Discuss GST registration, returns, reconciliation and input tax credit issues."
  ],
  [
   "Tax services",
   "TDS and TCS",
   "Get help with quarterly statements, corrections and reconciliations."
  ],
  [
   "Tax services",
   "Tax notices and appeals",
   "Discuss an income tax or GST notice and the response deadline."
  ],
  [
   "Tax services",
   "Tax audit support",
   "Organise records, schedules and reconciliations for a tax audit."
  ]
 ]
}$edfs$::jsonb);
