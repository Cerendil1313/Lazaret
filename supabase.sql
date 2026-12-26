-- ═══════════════════════════════════════════════════════════════════════════
--  LAZARET — base en ligne (Supabase)
--  À exécuter EN ENTIER dans SQL Editor. Peut être relancé sans rien perdre.
--  Le jeu n'appelle que les fonctions public.lazaret_… ; les tables sont fermées.
-- ═══════════════════════════════════════════════════════════════════════════
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;
create schema if not exists lazaret_prive;
revoke all on schema lazaret_prive from public;

-- ───────── tables ─────────
create table if not exists public.lazaret_joueurs(
  id uuid primary key default gen_random_uuid(),
  pseudo text not null, pseudo_cle text not null unique, mdp text not null,
  echecs int not null default 0, bloque timestamptz,
  cote int not null default 1200, lp int not null default 0, lp_max int not null default 0,
  parties int not null default 0, victoires int not null default 0, serie int not null default 0,
  vitrine jsonb not null default '{}'::jsonb,
  cree timestamptz not null default now(), vu timestamptz not null default now());
create table if not exists public.lazaret_sessions(
  cle text primary key, joueur uuid not null references public.lazaret_joueurs(id) on delete cascade,
  cree timestamptz not null default now(), vu timestamptz not null default now());
create table if not exists public.lazaret_sauvegardes(
  joueur uuid primary key references public.lazaret_joueurs(id) on delete cascade,
  donnees jsonb not null, rev int not null default 1, maj timestamptz not null default now());
create table if not exists public.lazaret_file(
  joueur uuid primary key references public.lazaret_joueurs(id) on delete cascade,
  cote int not null, regles int not null, camp jsonb not null,
  depuis timestamptz not null default now(), vu timestamptz not null default now());
create table if not exists public.lazaret_salons(
  code text primary key, joueur uuid not null references public.lazaret_joueurs(id) on delete cascade,
  regles int not null, camp jsonb not null, cree timestamptz not null default now(), vu timestamptz not null default now());
create table if not exists public.lazaret_matchs(
  id uuid primary key default gen_random_uuid(),
  j0 uuid not null references public.lazaret_joueurs(id) on delete cascade,
  j1 uuid not null references public.lazaret_joueurs(id) on delete cascade,
  classe_ boolean not null default true, regles int not null, graine bigint not null, camps jsonb not null, canal text not null,
  etat text not null default 'en_cours',            -- en_cours | fini | litige | annule
  dit0 smallint, dit1 smallint,                      -- vainqueur annoncé par chacun (0, 1, 2 = égalité)
  vainqueur smallint, raison text, bilan jsonb,
  autos0 int not null default 0, autos1 int not null default 0,
  vu0 timestamptz not null default now(), vu1 timestamptz not null default now(),
  coup0 timestamptz not null default now(), coup1 timestamptz not null default now(),
  cree timestamptz not null default now(), maj timestamptz not null default now());
create index if not exists lazaret_matchs_j0 on public.lazaret_matchs(j0,cree desc);
create index if not exists lazaret_matchs_j1 on public.lazaret_matchs(j1,cree desc);
create table if not exists public.lazaret_coups(
  match uuid not null references public.lazaret_matchs(id) on delete cascade,
  camp smallint not null, k int not null, action jsonb not null, empreinte text, quand timestamptz not null default now(),
  primary key(match,camp,k));
alter table public.lazaret_joueurs enable row level security;
alter table public.lazaret_sessions enable row level security;
alter table public.lazaret_sauvegardes enable row level security;
alter table public.lazaret_file enable row level security;
alter table public.lazaret_salons enable row level security;
alter table public.lazaret_matchs add column if not exists tour0 jsonb;   -- ce que chaque camp voit : { a: qui doit jouer (1 = camp 0, 2 = camp 1, 0 = partie finie), n: [coups du camp 0, du camp 1] }
alter table public.lazaret_matchs add column if not exists tour1 jsonb;
alter table public.lazaret_matchs enable row level security;
alter table public.lazaret_coups enable row level security;
revoke all on public.lazaret_joueurs, public.lazaret_sessions, public.lazaret_sauvegardes, public.lazaret_file, public.lazaret_salons, public.lazaret_matchs, public.lazaret_coups from public;
do $$ declare r text; begin foreach r in array array['anon','authenticated'] loop if exists(select 1 from pg_roles where rolname=r) then execute 'revoke all on public.lazaret_joueurs, public.lazaret_sessions, public.lazaret_sauvegardes, public.lazaret_file, public.lazaret_salons, public.lazaret_matchs, public.lazaret_coups from '||r; end if; end loop; end $$;

-- ───────── réglages ─────────
create or replace function lazaret_prive.reglages() returns jsonb language sql immutable as $$
  select jsonb_build_object('regles',1, 'delai_coup',55, 'autos_max',3, 'file_vie',7, 'ecart_base',100, 'ecart_seconde',30, 'ecart_libre',20, 'present',15, 'parti',45, 'litige',240) $$;
-- delai_coup : secondes sans coup avant qu'on puisse jouer à la place de l'absent (le jeu, lui, compte 45 s)
-- ecart_libre : après ce nombre de secondes, on prend n'importe quel joueur en attente
-- present : vu depuis moins de tant de secondes, il est là ; parti : au-delà, une victoire annoncée seul est admise ; litige : match figé depuis tout ce temps, personne ne gagne

-- ───────── outils privés ─────────
create or replace function lazaret_prive.cle(jeton text) returns text language sql immutable as $$
  select encode(extensions.digest(coalesce(jeton,''),'sha256'),'hex') $$;
create or replace function lazaret_prive.qui(jeton text) returns uuid language plpgsql security definer set search_path=public,extensions as $$
declare r uuid; begin
  update lazaret_sessions set vu=now() where cle=lazaret_prive.cle(jeton) returning joueur into r;
  if r is null then raise exception 'SESSION' using errcode='P0001'; end if;
  update lazaret_joueurs set vu=now() where id=r and vu<now()-interval '20 seconds';
  return r; end $$;
create or replace function lazaret_prive.ouvrir(j uuid) returns text language plpgsql security definer set search_path=public,extensions as $$
declare t text:=encode(extensions.gen_random_bytes(24),'hex'); begin
  insert into lazaret_sessions(cle,joueur) values(lazaret_prive.cle(t),j);
  delete from lazaret_sessions where joueur=j and cle not in(select cle from lazaret_sessions where joueur=j order by vu desc limit 10);
  return t; end $$;
create or replace function lazaret_prive.fiche(j lazaret_joueurs) returns jsonb language sql stable as $$
  select jsonb_build_object('id',j.id,'pseudo',j.pseudo,'lp',j.lp,'lp_max',j.lp_max,'parties',j.parties,'victoires',j.victoires,'serie',j.serie,'vitrine',j.vitrine) $$;

-- LP : même calcul que jeu/reseau/commun.js
create or replace function lazaret_prive.nouveaux_lp(lp int, cote int, cote_adv int, gagne boolean, serie int) returns int language plpgsql immutable as $$
declare e numeric:=1/(1+power(10::numeric,(cote_adv-cote)/400.0)); ratt numeric; plancher int; d int; begin
  ratt:=greatest(-6,least(12,((cote-900)*3-lp)/25.0));
  if gagne then return lp+greatest(8,round(18+10*(1-e)+ratt+case when serie>=3 then 5 else 0 end)::int); end if;
  d:=greatest(6,round(16+10*e-ratt)::int); plancher:=case when lp>=1800 then 1800 else (lp/100)*100 end;
  if lp-d>=plancher then return lp-d; end if;
  if lp>plancher then return plancher; end if;             -- premier passage à 0 : protégé
  return greatest(0,plancher-25); end $$;                    -- déjà à 0 : division inférieure, 75 LP

create or replace function lazaret_prive.finir(m uuid, v smallint, pourquoi text) returns void language plpgsql security definer set search_path=public as $$
declare x lazaret_matchs; a lazaret_joueurs; b lazaret_joueurs; ea numeric; ka int; kb int; sa numeric; la int; lb int; begin
  select * into x from lazaret_matchs where id=m for update;
  if x.etat<>'en_cours' then return; end if;
  select * into a from lazaret_joueurs where id=least(x.j0,x.j1) for update; select * into b from lazaret_joueurs where id=greatest(x.j0,x.j1) for update;
  if a.id<>x.j0 then select * into a from lazaret_joueurs where id=x.j0; select * into b from lazaret_joueurs where id=x.j1; end if;
  if not x.classe_ or v=2 then
    update lazaret_matchs set etat='fini',vainqueur=v,raison=pourquoi,maj=now(),bilan=jsonb_build_object('lp0',a.lp,'lp1',b.lp,'avant0',a.lp,'avant1',b.lp) where id=m; return;
  end if;
  ea:=1/(1+power(10::numeric,(b.cote-a.cote)/400.0)); sa:=case when v=0 then 1 else 0 end;
  ka:=case when a.parties<10 then 48 else 26 end; kb:=case when b.parties<10 then 48 else 26 end;
  la:=lazaret_prive.nouveaux_lp(a.lp,a.cote,b.cote,v=0,a.serie+1); lb:=lazaret_prive.nouveaux_lp(b.lp,b.cote,a.cote,v=1,b.serie+1);
  update lazaret_joueurs set cote=greatest(600,cote+round(ka*(sa-ea))::int),lp=la,lp_max=greatest(lp_max,la),parties=parties+1,victoires=victoires+(case when v=0 then 1 else 0 end),serie=case when v=0 then serie+1 else 0 end where id=a.id;
  update lazaret_joueurs set cote=greatest(600,cote-round(kb*(sa-ea))::int),lp=lb,lp_max=greatest(lp_max,lb),parties=parties+1,victoires=victoires+(case when v=1 then 1 else 0 end),serie=case when v=1 then serie+1 else 0 end where id=b.id;
  update lazaret_matchs set etat='fini',vainqueur=v,raison=pourquoi,maj=now(),bilan=jsonb_build_object('avant0',a.lp,'avant1',b.lp,'lp0',la,'lp1',lb) where id=m;
end $$;

create or replace function lazaret_prive.vue_match(x lazaret_matchs, moi smallint) returns jsonb language sql stable set search_path=public as $$
  select jsonb_build_object('id',x.id,'moi',moi,'classe',x.classe_,'graine',x.graine,'camps',x.camps,'canal',x.canal,'etat',x.etat,'vainqueur',x.vainqueur,'raison',x.raison,'bilan',x.bilan,
    'age',extract(epoch from now()-x.cree),
    'fiches',jsonb_build_array((select lazaret_prive.fiche(j) from lazaret_joueurs j where j.id=x.j0),(select lazaret_prive.fiche(j) from lazaret_joueurs j where j.id=x.j1))) $$;

create or replace function lazaret_prive.creer(a uuid, ca jsonb, b uuid, cb jsonb, r int, compte boolean) returns uuid language plpgsql security definer set search_path=public,extensions as $$
declare m uuid; inverse boolean:=random()<0.5; begin
  update lazaret_matchs set etat='annule',maj=now() where etat='en_cours' and (j0 in(a,b) or j1 in(a,b)) and not exists(select 1 from lazaret_coups c where c.match=lazaret_matchs.id);
  insert into lazaret_matchs(j0,j1,camps,regles,classe_,graine,canal) values(
    case when inverse then b else a end, case when inverse then a else b end,
    case when inverse then jsonb_build_array(cb,ca) else jsonb_build_array(ca,cb) end, r, compte,
    (('x'||encode(extensions.gen_random_bytes(4),'hex'))::bit(32)::int::bigint & 2147483647), encode(extensions.gen_random_bytes(12),'hex')) returning id into m;
  delete from lazaret_file where joueur in(a,b); return m; end $$;

create or replace function lazaret_prive.camp_valide(c jsonb) returns boolean language sql immutable as $$
  select jsonb_typeof(c)='object' and jsonb_typeof(c->'deck')='array' and jsonb_array_length(c->'deck')=30 and length(c::text)<12000 and coalesce(length(c->>'classe'),0) between 3 and 20 $$;

-- ───────── compte ─────────
create or replace function public.lazaret_inscrire(pseudo text, mdp text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
#variable_conflict use_variable
declare p text:=regexp_replace(trim(coalesce(pseudo,'')),'\s+',' ','g'); j lazaret_joueurs; begin
  if length(p)<3 or length(p)>16 or p !~ '^[[:alnum:]À-ÿ _.\-]+$' then return jsonb_build_object('erreur','PSEUDO'); end if;
  if length(coalesce(mdp,''))<6 or length(mdp)>72 then return jsonb_build_object('erreur','MDP'); end if;
  begin insert into lazaret_joueurs(pseudo,pseudo_cle,mdp) values(p,lower(p),extensions.crypt(mdp,extensions.gen_salt('bf',8))) returning * into j;
  exception when unique_violation then return jsonb_build_object('erreur','PRIS'); end;
  return jsonb_build_object('jeton',lazaret_prive.ouvrir(j.id),'joueur',lazaret_prive.fiche(j)); end $$;
create or replace function public.lazaret_connecter(pseudo text, mdp text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
#variable_conflict use_variable
declare j lazaret_joueurs; begin
  select * into j from lazaret_joueurs where pseudo_cle=lower(regexp_replace(trim(coalesce(pseudo,'')),'\s+',' ','g')) for update;
  if j.id is null then return jsonb_build_object('erreur','INCONNU'); end if;
  if j.bloque>now() then return jsonb_build_object('erreur','ATTENDRE'); end if;
  if j.mdp<>extensions.crypt(coalesce(mdp,''),j.mdp) then
    update lazaret_joueurs set echecs=case when echecs>=4 then 0 else echecs+1 end, bloque=case when echecs>=4 then now()+interval '2 minutes' else null end where id=j.id;
    return jsonb_build_object('erreur','INCONNU'); end if;
  update lazaret_joueurs set echecs=0,bloque=null,vu=now() where id=j.id;
  return jsonb_build_object('jeton',lazaret_prive.ouvrir(j.id),'joueur',lazaret_prive.fiche(j)); end $$;
create or replace function public.lazaret_deconnecter(jeton text) returns void language sql security definer set search_path=public as $$
  delete from lazaret_sessions where cle=lazaret_prive.cle(jeton) $$;
create or replace function public.lazaret_profil(jeton text, vitrine jsonb default null) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare j lazaret_joueurs; m lazaret_matchs; me uuid:=lazaret_prive.qui(jeton); begin
  if vitrine is not null and jsonb_typeof(vitrine)='object' and length(vitrine::text)<2000 then update lazaret_joueurs set vitrine=lazaret_profil.vitrine where id=me; end if;
  select * into j from lazaret_joueurs where id=me;
  select * into m from lazaret_matchs where etat='en_cours' and (j0=me or j1=me) and maj>now()-interval '6 minutes' order by cree desc limit 1;
  return jsonb_build_object('joueur',lazaret_prive.fiche(j),'regles',(lazaret_prive.reglages()->>'regles')::int,
    'match',case when m.id is null then null else lazaret_prive.vue_match(m,(case when m.j0=me then 0 else 1 end)::smallint) end,
    'en_ligne',(select count(*) from lazaret_joueurs where vu>now()-interval '2 minutes')); end $$;
create or replace function public.lazaret_charger(jeton text) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare s lazaret_sauvegardes; me uuid:=lazaret_prive.qui(jeton); begin
  select * into s from lazaret_sauvegardes where joueur=me; return jsonb_build_object('donnees',s.donnees,'rev',coalesce(s.rev,0)); end $$;
create or replace function public.lazaret_sauver(jeton text, donnees jsonb, rev int) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); actuel int; begin
  if jsonb_typeof(donnees)<>'object' or length(donnees::text)>200000 then return jsonb_build_object('erreur','TAILLE'); end if;
  select s.rev into actuel from lazaret_sauvegardes s where joueur=me for update;
  if actuel is not null and actuel<>coalesce(rev,0) then return jsonb_build_object('erreur','CONFLIT','rev',actuel); end if;
  insert into lazaret_sauvegardes(joueur,donnees,rev) values(me,donnees,1) on conflict(joueur) do update set donnees=excluded.donnees,rev=lazaret_sauvegardes.rev+1,maj=now() returning lazaret_sauvegardes.rev into actuel;
  return jsonb_build_object('rev',actuel); end $$;
create or replace function public.lazaret_classement(jeton text default null, combien int default 50) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid; r jsonb; mien int; begin
  if jeton is not null then select joueur into me from lazaret_sessions where cle=lazaret_prive.cle(jeton); end if;
  select coalesce(jsonb_agg(t order by t.place),'[]'::jsonb) into r from(select row_number() over(order by lp desc,victoires desc,cree) as place,pseudo,lp,victoires,parties,vitrine,(id=me) as moi from lazaret_joueurs where parties>0 order by lp desc,victoires desc,cree limit least(greatest(combien,1),100)) t;
  if me is not null then select p into mien from(select id,row_number() over(order by lp desc,victoires desc,cree) as p from lazaret_joueurs where parties>0) z where id=me; end if;
  return jsonb_build_object('liste',r,'ma_place',mien,'total',(select count(*) from lazaret_joueurs where parties>0)); end $$;

-- ───────── recherche d'adversaire ─────────
-- Le jeu rappelle cette fonction toutes les 1,5 s. On prend la cote la plus proche ; l'écart permis grandit avec l'attente,
-- puis tombe : s'il n'y a qu'un seul autre joueur en attente, c'est lui.
create or replace function public.lazaret_chercher(jeton text, camp jsonb, regles int) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); g jsonb:=lazaret_prive.reglages(); f lazaret_file; o lazaret_file; m lazaret_matchs; mid uuid; ma_cote int; begin
  if regles<>(g->>'regles')::int then return jsonb_build_object('erreur','VERSION'); end if;
  if not lazaret_prive.camp_valide(camp) then return jsonb_build_object('erreur','DECK'); end if;
  perform pg_advisory_xact_lock(727274);
  select * into m from lazaret_matchs where etat='en_cours' and classe_ and (j0=me or j1=me) and cree>now()-interval '25 seconds' and not exists(select 1 from lazaret_coups c where c.match=lazaret_matchs.id) order by cree desc limit 1;
  if m.id is not null then delete from lazaret_file where joueur=me; return jsonb_build_object('etat','trouve','match',lazaret_prive.vue_match(m,(case when m.j0=me then 0 else 1 end)::smallint)); end if;
  select cote into ma_cote from lazaret_joueurs where id=me;
  insert into lazaret_file(joueur,cote,regles,camp) values(me,ma_cote,regles,camp)
    on conflict(joueur) do update set vu=now(),camp=excluded.camp,cote=excluded.cote,regles=excluded.regles,depuis=case when lazaret_file.vu<now()-make_interval(secs=>(g->>'file_vie')::int) then now() else lazaret_file.depuis end returning * into f;
  delete from lazaret_file where vu<now()-interval '2 minutes';
  select q.* into o from lazaret_file q where q.joueur<>me and q.regles=f.regles and q.vu>now()-make_interval(secs=>(g->>'file_vie')::int)
    and (greatest(extract(epoch from now()-q.depuis),extract(epoch from now()-f.depuis))>(g->>'ecart_libre')::int
      or abs(q.cote-f.cote)<=(g->>'ecart_base')::int+(g->>'ecart_seconde')::int*greatest(extract(epoch from now()-q.depuis),extract(epoch from now()-f.depuis)))
    order by abs(q.cote-f.cote), q.depuis limit 1;
  if o.joueur is null then return jsonb_build_object('etat','attente','secondes',round(extract(epoch from now()-f.depuis)),'en_file',(select count(*) from lazaret_file where vu>now()-make_interval(secs=>(g->>'file_vie')::int)),'en_ligne',(select count(*) from lazaret_joueurs where vu>now()-interval '2 minutes')); end if;
  mid:=lazaret_prive.creer(me,f.camp,o.joueur,o.camp,f.regles,true);
  select * into m from lazaret_matchs where id=mid;
  return jsonb_build_object('etat','trouve','match',lazaret_prive.vue_match(m,(case when m.j0=me then 0 else 1 end)::smallint)); end $$;
create or replace function public.lazaret_quitter_file(jeton text) returns void language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); begin delete from lazaret_file where joueur=me; delete from lazaret_salons where joueur=me; end $$;

-- ───────── match amical avec un code ─────────
create or replace function public.lazaret_salon(jeton text, code text, camp jsonb, regles int) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); c text:=upper(coalesce(code,'')); s lazaret_salons; m lazaret_matchs; mid uuid; alpha text:='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; begin
  if regles<>(lazaret_prive.reglages()->>'regles')::int then return jsonb_build_object('erreur','VERSION'); end if;
  if not lazaret_prive.camp_valide(camp) then return jsonb_build_object('erreur','DECK'); end if;
  perform pg_advisory_xact_lock(727275);
  delete from lazaret_salons where vu<now()-interval '10 minutes';
  if c='' then
    delete from lazaret_salons where joueur=me;
    loop c:=''; for i in 1..5 loop c:=c||substr(alpha,1+(get_byte(extensions.gen_random_bytes(1),0) % 32),1); end loop;
      begin insert into lazaret_salons(code,joueur,regles,camp) values(c,me,regles,camp); exit; exception when unique_violation then null; end; end loop;
    return jsonb_build_object('etat','attente','code',c);
  end if;
  select * into s from lazaret_salons where lazaret_salons.code=c for update;
  if s.code is null then -- le créateur revient voir : son salon a peut-être servi
    select * into m from lazaret_matchs where etat='en_cours' and not classe_ and (j0=me or j1=me) and cree>now()-interval '40 seconds' order by cree desc limit 1;
    if m.id is not null then return jsonb_build_object('etat','trouve','match',lazaret_prive.vue_match(m,(case when m.j0=me then 0 else 1 end)::smallint)); end if;
    return jsonb_build_object('erreur','CODE'); end if;
  if s.joueur=me then update lazaret_salons set vu=now(),camp=lazaret_salon.camp where lazaret_salons.code=c; return jsonb_build_object('etat','attente','code',c); end if;
  if s.regles<>regles then return jsonb_build_object('erreur','VERSION'); end if;
  mid:=lazaret_prive.creer(me,camp,s.joueur,s.camp,regles,false); delete from lazaret_salons where lazaret_salons.code=c;
  select * into m from lazaret_matchs where id=mid;
  return jsonb_build_object('etat','trouve','match',lazaret_prive.vue_match(m,(case when m.j0=me then 0 else 1 end)::smallint)); end $$;

-- ───────── le match : chacun tient son journal de coups ─────────
create or replace function lazaret_prive.le_match(m uuid, me uuid) returns lazaret_matchs language plpgsql security definer set search_path=public as $$
declare x lazaret_matchs; begin select * into x from lazaret_matchs where id=m for update;
  if x.id is null or (x.j0<>me and x.j1<>me) then raise exception 'MATCH' using errcode='P0001'; end if; return x; end $$;
create or replace function lazaret_prive.suite(m uuid, c smallint, depuis int) returns jsonb language sql stable set search_path=public as $$
  select coalesce(jsonb_agg(jsonb_build_object('k',k,'action',action,'empreinte',empreinte) order by k),'[]'::jsonb) from lazaret_coups where match=m and camp=c and k>depuis $$;
drop function if exists public.lazaret_lire(text,uuid,int,int);
-- Ce que dit un camp ne vaut que si son compte de coups est à jour ; sinon null.
create or replace function lazaret_prive.dit(x lazaret_matchs, c int) returns int language sql stable set search_path=public as $$
  select (t->>'a')::int from (select case when c=0 then x.tour0 else x.tour1 end t) q
  where (t->'n'->>0)::int=(select count(*) from lazaret_coups where match=x.id and camp=0) and (t->'n'->>1)::int=(select count(*) from lazaret_coups where match=x.id and camp=1) $$;
create or replace function lazaret_prive.tour(s jsonb) returns jsonb language sql immutable as $$
  select case when s->>'a' in('0','1','2','3') and s->'n'->>0 ~ '^\d{1,3}$' and s->'n'->>1 ~ '^\d{1,3}$' then jsonb_build_object('a',(s->>'a')::int,'n',jsonb_build_array((s->'n'->>0)::int,(s->'n'->>1)::int)) end $$;
-- Litige : les deux camps ne racontent pas la même fin. Aucun LP, sauf pour celui qui en est à son deuxième en dix matchs classés face à quelqu'un qui n'en a pas : il perd.
create or replace function lazaret_prive.litige(m uuid) returns void language plpgsql security definer set search_path=public as $$
declare x lazaret_matchs; n int[]:='{0,0}'; q uuid; i int; begin
  select * into x from lazaret_matchs where id=m; if x.etat<>'en_cours' then return; end if;
  for i in 1..2 loop q:=case when i=1 then x.j0 else x.j1 end;
    n[i]:=(select count(*) from (select y.etat,y.raison from lazaret_matchs y where (y.j0=q or y.j1=q) and y.classe_ and y.id<>m and y.etat<>'en_cours' order by y.cree desc limit 9) z where z.etat='litige' or z.raison='litige'); end loop;
  if x.classe_ and (n[1]>0)<>(n[2]>0) then perform lazaret_prive.finir(m,(case when n[1]>0 then 1 else 0 end)::smallint,'litige');
  else update lazaret_matchs set etat='litige',maj=now() where id=m; end if; end $$;
create or replace function public.lazaret_lire(jeton text, match uuid, vus int, miens int default null, suite jsonb default null) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); x lazaret_matchs; c smallint; r jsonb; begin
  select * into x from lazaret_matchs where id=match; if x.id is null or (x.j0<>me and x.j1<>me) then raise exception 'MATCH' using errcode='P0001'; end if;
  c:=case when x.j0=me then 0 else 1 end;
  if c=0 then update lazaret_matchs set vu0=now() where id=x.id and vu0<now()-interval '2 seconds'; else update lazaret_matchs set vu1=now() where id=x.id and vu1<now()-interval '2 seconds'; end if;
  suite:=lazaret_prive.tour(suite);
  if suite is not null and x.etat='en_cours' and suite is distinct from (case when c=0 then x.tour0 else x.tour1 end) then
    if c=0 then update lazaret_matchs set tour0=suite where id=x.id; else update lazaret_matchs set tour1=suite where id=x.id; end if; end if;
  r:=jsonb_build_object('coups',lazaret_prive.suite(x.id,(1-c)::smallint,coalesce(vus,0)),'etat',x.etat,'vainqueur',x.vainqueur,'raison',x.raison,'bilan',x.bilan,
    'absence',extract(epoch from now()-(case when c=0 then x.vu1 else x.vu0 end)));
  if miens is not null then r:=r||jsonb_build_object('miens',lazaret_prive.suite(x.id,c,miens)); end if;   -- reprise après rechargement, ou coup joué à ma place
  return r; end $$;
drop function if exists public.lazaret_coup(text,uuid,int,jsonb,text,int);
create or replace function public.lazaret_coup(jeton text, match uuid, k int, action jsonb, empreinte text default null, vus int default 0, suite jsonb default null) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); x lazaret_matchs; c smallint; n int; begin
  x:=lazaret_prive.le_match(match,me); c:=case when x.j0=me then 0 else 1 end;
  if x.etat<>'en_cours' then return jsonb_build_object('erreur','FINI','etat',x.etat,'vainqueur',x.vainqueur,'bilan',x.bilan); end if;
  if jsonb_typeof(action)<>'object' or length(action::text)>1500 then return jsonb_build_object('erreur','COUP'); end if;
  select coalesce(max(z.k),0) into n from lazaret_coups z where z.match=x.id and z.camp=c;
  if k<=n then return jsonb_build_object('n',n,'deja',lazaret_prive.suite(x.id,c,k-1),'coups',lazaret_prive.suite(x.id,(1-c)::smallint,coalesce(vus,0))); end if;
  if k<>n+1 or k>900 then return jsonb_build_object('erreur','ORDRE','n',n); end if;
  insert into lazaret_coups(match,camp,k,action,empreinte) values(x.id,c,k,action,left(empreinte,24));
  -- un nouveau coup efface toute victoire annoncée trop tôt
  if c=0 then update lazaret_matchs set coup0=now(),vu0=now(),autos0=0,maj=now(),dit0=null,dit1=null,tour0=coalesce(lazaret_prive.tour(suite),tour0) where id=x.id; else update lazaret_matchs set coup1=now(),vu1=now(),autos1=0,maj=now(),dit0=null,dit1=null,tour1=coalesce(lazaret_prive.tour(suite),tour1) where id=x.id; end if;
  return jsonb_build_object('n',k,'coups',lazaret_prive.suite(x.id,(1-c)::smallint,coalesce(vus,0))); end $$;
-- L'adversaire ne joue plus : après le délai, un coup automatique est joué à sa place ; au troisième d'affilée il perd.
-- S'il est là, on l'écoute d'abord : tant qu'il voit que ce n'est pas son tour (ou qu'il n'a encore rien dit), personne ne joue pour lui.
create or replace function public.lazaret_relance(jeton text, match uuid, k int) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); g jsonb:=lazaret_prive.reglages(); x lazaret_matchs; c smallint; a smallint; n int; dernier timestamptz; nb int; begin
  x:=lazaret_prive.le_match(match,me); c:=case when x.j0=me then 0 else 1 end; a:=1-c;
  if x.etat<>'en_cours' then return jsonb_build_object('erreur','FINI'); end if;
  select coalesce(max(z.k),0) into n from lazaret_coups z where z.match=x.id and z.camp=a;
  if k<=n then return jsonb_build_object('coups',lazaret_prive.suite(x.id,a,k-1)); end if;
  dernier:=greatest(x.coup0,x.coup1);
  if k<>n+1 or now()-dernier<make_interval(secs=>(g->>'delai_coup')::int) then return jsonb_build_object('attendre',greatest(1,round((g->>'delai_coup')::int-extract(epoch from now()-dernier)))); end if;
  if now()-(case when a=0 then x.vu0 else x.vu1 end)<make_interval(secs=>(g->>'present')::int) then
    n:=lazaret_prive.dit(x,a);
    if n is null or (n & (1<<a))=0 then
      if now()-dernier>make_interval(secs=>(g->>'litige')::int) then perform lazaret_prive.litige(x.id); end if;   -- les deux ne voient pas la même table : personne ne gagne
      return jsonb_build_object('attendre',5); end if; end if;
  insert into lazaret_coups(match,camp,k,action) values(x.id,a,k,'{"t":"auto"}'::jsonb);
  if a=0 then update lazaret_matchs set coup0=now(),autos0=autos0+1,maj=now() where id=x.id returning autos0 into nb; else update lazaret_matchs set coup1=now(),autos1=autos1+1,maj=now() where id=x.id returning autos1 into nb; end if;
  if nb>=(g->>'autos_max')::int then perform lazaret_prive.finir(x.id,c,'absence'); end if;
  return jsonb_build_object('coups',lazaret_prive.suite(x.id,a,k-1)); end $$;
-- Chacun annonce le vainqueur. D'accord : le match compte. Désaccord : litige, aucun LP.
-- Un seul a parlé : son annonce ne vaut que si l'autre est parti, ou si l'autre voit lui aussi la partie finie depuis 25 s.
create or replace function public.lazaret_resultat(jeton text, match uuid, vainqueur int) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); x lazaret_matchs; c smallint; autre smallint; g jsonb:=lazaret_prive.reglages(); absent interval; begin
  x:=lazaret_prive.le_match(match,me); c:=case when x.j0=me then 0 else 1 end;
  if x.etat='en_cours' and vainqueur in(0,1,2) then
    if c=0 then update lazaret_matchs set dit0=coalesce(dit0,vainqueur::smallint),maj=case when dit0 is null then now() else maj end where id=x.id returning * into x; else update lazaret_matchs set dit1=coalesce(dit1,vainqueur::smallint),maj=case when dit1 is null then now() else maj end where id=x.id returning * into x; end if;
    autre:=case when c=0 then x.dit1 else x.dit0 end;
    if autre is not null then
      if x.dit0=x.dit1 then perform lazaret_prive.finir(x.id,x.dit0,'combat'); else perform lazaret_prive.litige(x.id); end if;
    elsif vainqueur=1-c then perform lazaret_prive.finir(x.id,vainqueur::smallint,'combat');       -- le perdant l'admet : inutile d'attendre
    else absent:=now()-(case when c=0 then x.vu1 else x.vu0 end);
      if (select count(*) from lazaret_coups z where z.match=x.id)>=10 and (absent>make_interval(secs=>(g->>'parti')::int) or (lazaret_prive.dit(x,1-c)=0 and now()-x.maj>interval '25 seconds')) then perform lazaret_prive.finir(x.id,vainqueur::smallint,'combat');
      elsif now()-x.maj>make_interval(secs=>(g->>'litige')::int) then perform lazaret_prive.litige(x.id); end if; end if;
  end if;
  select * into x from lazaret_matchs where id=x.id; return lazaret_prive.vue_match(x,c); end $$;
create or replace function public.lazaret_abandonner(jeton text, match uuid) returns jsonb language plpgsql security definer set search_path=public as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); x lazaret_matchs; c smallint; begin
  x:=lazaret_prive.le_match(match,me); c:=case when x.j0=me then 0 else 1 end; perform lazaret_prive.finir(x.id,(1-c)::smallint,'abandon');
  select * into x from lazaret_matchs where id=x.id; return lazaret_prive.vue_match(x,c); end $$;
create or replace function public.lazaret_effacer_compte(jeton text, mdp text) returns jsonb language plpgsql security definer set search_path=public,extensions as $$
#variable_conflict use_variable
declare me uuid:=lazaret_prive.qui(jeton); ok boolean; begin
  select j.mdp=extensions.crypt(coalesce(lazaret_effacer_compte.mdp,''),j.mdp) into ok from lazaret_joueurs j where id=me;
  if not ok then return jsonb_build_object('erreur','MDP'); end if; delete from lazaret_joueurs where id=me; return jsonb_build_object('fait',true); end $$;

-- ───────── droits ─────────
do $$ declare f record; begin
  for f in select p.oid::regprocedure as s from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'lazaret\_%' loop
    execute format('revoke all on function %s from public',f.s);
    if exists(select 1 from pg_roles where rolname='anon') then execute format('grant execute on function %s to anon',f.s); end if;
    if exists(select 1 from pg_roles where rolname='authenticated') then execute format('grant execute on function %s to authenticated',f.s); end if;
  end loop;
  for f in select p.oid::regprocedure as s from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='lazaret_prive' loop execute format('revoke all on function %s from public',f.s); end loop;
end $$;
-- ménage : les vieux matchs s'effacent quand un nouveau commence
create or replace function lazaret_prive.menage() returns trigger language plpgsql security definer set search_path=public as $$
begin if random()<0.05 then delete from lazaret_matchs where cree<now()-interval '30 days'; delete from lazaret_sessions where vu<now()-interval '180 days'; end if; return null; end $$;
drop trigger if exists lazaret_menage on public.lazaret_matchs;
create trigger lazaret_menage after insert on public.lazaret_matchs for each statement execute function lazaret_prive.menage();
select 'LAZARET : la base est prête' as message;
