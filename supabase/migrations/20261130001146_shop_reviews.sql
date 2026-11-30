-- 024: one current review per account and shop. No changes to historical bookings.
begin;
create table private.shop_reviews(
 id uuid not null unique default gen_random_uuid(),
 user_id uuid not null references public.profiles(id) on delete restrict,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 reservation_id uuid not null,
 rating integer not null check(rating between 1 and 5),
 comment text not null check(comment=btrim(comment) and char_length(comment) between 1 and 1000),
 revision bigint not null check(revision>0),
 created_at timestamptz not null default clock_timestamp(),updated_at timestamptz not null default clock_timestamp(),
 primary key(user_id,barbershop_id),
 foreign key(reservation_id,barbershop_id) references public.reservations(id,barbershop_id) on delete restrict
);
create index shop_reviews_recent on private.shop_reviews(barbershop_id,created_at desc,id desc);
create index shop_reviews_reservation on private.shop_reviews(reservation_id,barbershop_id);
create table private.shop_review_operations(
 user_id uuid not null references public.profiles(id) on delete restrict,request_id uuid not null,
 barbershop_id uuid not null references public.barbershops(id) on delete restrict,
 fingerprint text not null check(length(fingerprint)=64),revision bigint not null check(revision>0),
 occurred_at timestamptz not null default clock_timestamp(),primary key(user_id,request_id)
);
create index shop_review_operations_shop on private.shop_review_operations(barbershop_id);
alter table private.shop_reviews enable row level security;
alter table private.shop_review_operations enable row level security;
revoke all on private.shop_reviews,private.shop_review_operations from public,anon,authenticated,service_role;

create function public.get_shop_reviews(p_barbershop_id uuid,p_cursor uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();n bigint;mean numeric;own_review jsonb;items jsonb;eligible boolean;anchor timestamptz;next_id uuid;
begin
 perform private.booking_actor(actor);
 if p_barbershop_id is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 if not exists(select 1 from public.barbershop_booking_settings where barbershop_id=p_barbershop_id and publication_state in('published','paused')) then raise exception using errcode='PT404',message='NOT_AVAILABLE';end if;
 if p_cursor is not null then
  select created_at into anchor from private.shop_reviews where id=p_cursor and barbershop_id=p_barbershop_id;
  if not found then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 end if;
 select count(*),round(avg(rating),2) into n,mean from private.shop_reviews where barbershop_id=p_barbershop_id;
 select jsonb_build_object('rating',rating,'comment',comment,'revision',revision,'updatedAt',to_char(updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) into own_review from private.shop_reviews where user_id=actor and barbershop_id=p_barbershop_id;
 select exists(select 1 from public.reservations r join private.booking_care c on c.reservation_id=r.id and c.barbershop_id=r.barbershop_id where r.client_user_id=actor and r.barbershop_id=p_barbershop_id and r.state='confirmed' and c.attendance='completed') into eligible;
 select coalesce(jsonb_agg(jsonb_build_object('id',s.id,'rating',s.rating,'comment',s.comment,'author','Cliente '||upper(left(btrim(p.display_name),1))||'.','mine',s.user_id=actor,'updatedAt',to_char(s.updated_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')) order by s.created_at desc,s.id desc),'[]'::jsonb) into items
 from (select * from private.shop_reviews where barbershop_id=p_barbershop_id and(p_cursor is null or (created_at,id)<(anchor,p_cursor)) order by created_at desc,id desc limit 20) s join public.profiles p on p.id=s.user_id;
 if jsonb_array_length(items)=20 then
  next_id:=(items->19->>'id')::uuid;
  if not exists(select 1 from private.shop_reviews where barbershop_id=p_barbershop_id and(created_at,id)<((select created_at from private.shop_reviews where id=next_id),next_id)) then next_id:=null;end if;
 end if;
 return jsonb_build_object('barbershopId',p_barbershop_id,'count',n,'average',mean,'own',own_review,'canReview',eligible,'items',items,'nextCursor',next_id);
end $fn$;

create function public.save_own_shop_review(p_barbershop_id uuid,p_rating integer,p_comment text,p_expected_revision bigint,p_request_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();body text:=regexp_replace(p_comment,'^[[:space:]]+|[[:space:]]+$','','g');fingerprint_value text;op private.shop_review_operations;existing private.shop_reviews;proof uuid;version bigint;
begin
 perform private.booking_actor(actor);
 if p_barbershop_id is null or p_request_id is null or p_rating is null or p_rating not between 1 and 5 or body is null or char_length(body) not between 1 and 1000 or p_expected_revision is null or p_expected_revision<0 then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 fingerprint_value:=encode(extensions.digest(convert_to(jsonb_build_object('shop',p_barbershop_id,'rating',p_rating,'comment',body,'expected',p_expected_revision)::text,'UTF8'),'sha256'),'hex');
 perform pg_advisory_xact_lock(hashtextextended('024-reviews:'||actor::text,0));
 select * into op from private.shop_review_operations where user_id=actor and request_id=p_request_id;
 if found then
  if op.fingerprint<>fingerprint_value then raise exception using errcode='23505',message='IDEMPOTENCY_CONFLICT';end if;
  return jsonb_build_object('revision',op.revision);
 end if;
 perform 1 from public.barbershop_booking_settings where barbershop_id=p_barbershop_id and publication_state in('published','paused') for share;
 if not found then raise exception using errcode='PT404',message='NOT_AVAILABLE';end if;
 select r.id into proof from public.reservations r join private.booking_care c on c.reservation_id=r.id and c.barbershop_id=r.barbershop_id where r.client_user_id=actor and r.barbershop_id=p_barbershop_id and r.state='confirmed' and c.attendance='completed' order by r.ends_at desc,r.id limit 1 for share of r,c;
 if not found then raise exception using errcode='42501',message='REVIEW_NOT_ELIGIBLE';end if;
 select * into existing from private.shop_reviews where user_id=actor and barbershop_id=p_barbershop_id for update;
 if coalesce(existing.revision,0)<>p_expected_revision then raise exception using errcode='PT409',message='REVIEW_CHANGED';end if;
 version:=p_expected_revision+1;
 insert into private.shop_reviews(user_id,barbershop_id,reservation_id,rating,comment,revision) values(actor,p_barbershop_id,proof,p_rating,body,version)
 on conflict(user_id,barbershop_id) do update set reservation_id=excluded.reservation_id,rating=excluded.rating,comment=excluded.comment,revision=excluded.revision,updated_at=clock_timestamp();
 insert into private.shop_review_operations(user_id,request_id,barbershop_id,fingerprint,revision) values(actor,p_request_id,p_barbershop_id,fingerprint_value,version);
 return jsonb_build_object('revision',version);
end $fn$;
create function public.get_own_shop_review_operation(p_request_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare actor uuid:=auth.uid();version bigint;
begin
 perform private.booking_actor(actor);
 if p_request_id is null then raise exception using errcode='22023',message='INVALID_INPUT';end if;
 select revision into version from private.shop_review_operations where user_id=actor and request_id=p_request_id;
 if not found then return jsonb_build_object('state','not-found');end if;
 return jsonb_build_object('state','committed','revision',version);
end $fn$;
alter table private.shop_reviews owner to postgres;
alter table private.shop_review_operations owner to postgres;
alter function public.get_shop_reviews(uuid,uuid) owner to postgres;
alter function public.save_own_shop_review(uuid,integer,text,bigint,uuid) owner to postgres;
alter function public.get_own_shop_review_operation(uuid) owner to postgres;
revoke all on function public.get_shop_reviews(uuid,uuid),public.save_own_shop_review(uuid,integer,text,bigint,uuid),public.get_own_shop_review_operation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.get_shop_reviews(uuid,uuid),public.save_own_shop_review(uuid,integer,text,bigint,uuid),public.get_own_shop_review_operation(uuid) to authenticated;
notify pgrst,'reload schema';
commit;
