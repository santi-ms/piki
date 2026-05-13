
-- One chat thread per order.
create unique index if not exists chat_conversations_order_unique
  on public.chat_conversations(order_id)
  where order_id is not null;

-- Drop the customer-only policies in favour of broader ones that also
-- include the business owner of the order tied to the conversation.
drop policy if exists chat_conversations_own on public.chat_conversations;
drop policy if exists chat_messages_own on public.chat_messages;

create policy chat_conv_select on public.chat_conversations
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.orders o
      join public.businesses b on b.id = o.business_id
      where o.id = chat_conversations.order_id and b.owner_id = auth.uid()
    )
    or is_admin()
  );

create policy chat_conv_insert on public.chat_conversations
  for insert to authenticated
  with check (user_id = auth.uid());

create policy chat_conv_update on public.chat_conversations
  for update to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.orders o
      join public.businesses b on b.id = o.business_id
      where o.id = chat_conversations.order_id and b.owner_id = auth.uid()
    )
    or is_admin()
  )
  with check (
    user_id = auth.uid()
    or exists (
      select 1 from public.orders o
      join public.businesses b on b.id = o.business_id
      where o.id = chat_conversations.order_id and b.owner_id = auth.uid()
    )
    or is_admin()
  );

create policy chat_msg_select on public.chat_messages
  for select to authenticated
  using (
    exists (
      select 1 from public.chat_conversations c
      where c.id = chat_messages.conversation_id and (
        c.user_id = auth.uid()
        or exists (
          select 1 from public.orders o
          join public.businesses b on b.id = o.business_id
          where o.id = c.order_id and b.owner_id = auth.uid()
        )
        or is_admin()
      )
    )
  );

create policy chat_msg_insert on public.chat_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.chat_conversations c
      where c.id = chat_messages.conversation_id and (
        c.user_id = auth.uid()
        or exists (
          select 1 from public.orders o
          join public.businesses b on b.id = o.business_id
          where o.id = c.order_id and b.owner_id = auth.uid()
        )
      )
    )
  );

create policy chat_msg_update on public.chat_messages
  for update to authenticated
  using (
    exists (
      select 1 from public.chat_conversations c
      where c.id = chat_messages.conversation_id and (
        c.user_id = auth.uid()
        or exists (
          select 1 from public.orders o
          join public.businesses b on b.id = o.business_id
          where o.id = c.order_id and b.owner_id = auth.uid()
        )
      )
    )
  );

-- Helper: caller (either the order's customer OR its business owner)
-- gets the conversation id, creating it lazily if it doesn't exist yet.
create or replace function public.get_or_create_order_chat(p_order_id uuid)
returns uuid
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_customer uuid;
  v_owner uuid;
  v_conv uuid;
begin
  if v_user is null then
    raise exception 'Tenés que iniciar sesión.' using errcode = '28000';
  end if;

  select o.customer_id, b.owner_id
    into v_customer, v_owner
    from orders o
    join businesses b on b.id = o.business_id
    where o.id = p_order_id;
  if v_customer is null then
    raise exception 'Pedido no encontrado.';
  end if;
  if v_user <> v_customer and v_user <> v_owner then
    raise exception 'No tenés acceso a este chat.';
  end if;

  select id into v_conv from chat_conversations where order_id = p_order_id;
  if v_conv is null then
    insert into chat_conversations (user_id, order_id)
    values (v_customer, p_order_id)
    returning id into v_conv;
  end if;
  return v_conv;
end;
$$;

grant execute on function public.get_or_create_order_chat(uuid) to authenticated;

-- Update last_message_at on the conversation whenever a message lands.
create or replace function public.bump_conversation_last_message()
returns trigger
language plpgsql
security definer
set search_path = 'public'
as $$
begin
  update chat_conversations
    set last_message_at = new.created_at
    where id = new.conversation_id;
  return new;
end;
$$;

drop trigger if exists chat_messages_bump on public.chat_messages;
create trigger chat_messages_bump
  after insert on public.chat_messages
  for each row execute function public.bump_conversation_last_message();

-- Make chat_messages realtime so the other side hears new messages live.
alter publication supabase_realtime add table public.chat_messages;
