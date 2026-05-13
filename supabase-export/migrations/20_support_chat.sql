-- Support chat: a conversation with order_id IS NULL is a customer<->admin
-- support thread. Each customer has at most one support thread.

create unique index if not exists chat_conversations_support_unique
  on public.chat_conversations(user_id)
  where order_id is null;

-- Allow admins to insert/update messages on conversations they can read.
drop policy if exists chat_msg_insert on public.chat_messages;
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
        or is_admin()
      )
    )
  );

drop policy if exists chat_msg_update on public.chat_messages;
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
        or is_admin()
      )
    )
  );

-- RPC: customer fetches (or creates) their own support conversation.
create or replace function public.get_or_create_support_chat()
returns uuid
language plpgsql
security definer
set search_path = 'public'
as $$
declare
  v_user uuid := auth.uid();
  v_conv uuid;
begin
  if v_user is null then
    raise exception 'Tenés que iniciar sesión.' using errcode = '28000';
  end if;

  select id into v_conv
    from chat_conversations
    where user_id = v_user and order_id is null
    limit 1;

  if v_conv is null then
    insert into chat_conversations (user_id, order_id)
    values (v_user, null)
    returning id into v_conv;
  end if;

  return v_conv;
end;
$$;

grant execute on function public.get_or_create_support_chat() to authenticated;
