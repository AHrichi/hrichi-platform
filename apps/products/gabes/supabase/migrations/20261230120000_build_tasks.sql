-- Tasks (ADR-0054): who does what, on which day, where, with which guide.
-- Two more event kinds in the build log: the owner plans a task
-- ('task.saved', the latest wins), and anyone on the building team takes
-- it forward ('task.progress': started, done, stuck, reopened).

alter table public.build_event drop constraint build_event_kind_check;

alter table public.build_event add constraint build_event_kind_check
  check (kind in (
    'item.saved', 'store.saved', 'batch.saved', 'movement.recorded',
    'element.saved', 'palm.saved', 'load.saved', 'pulltest.saved',
    'signoff.saved', 'reading.saved', 'calc.saved', 'limits.saved',
    'talk.saved', 'permit.saved', 'guide.approved', 'handover.done',
    'pour.saved', 'inspection.saved',
    'upkeep.saved', 'upkeep.done', 'diary.saved',
    'task.saved', 'task.progress'
  ));

-- The crew may take a task forward, not plan one (the app's CREW_KINDS).
drop policy build_event_insert on public.build_event;
create policy build_event_insert on public.build_event
  for insert to authenticated
  with check (
    recorded_by = (select auth.uid())
    and (
      (select private.has_permission('build.manage'))
      or (
        (select private.has_permission('build.record'))
        and kind in (
          'movement.recorded', 'reading.saved', 'pour.saved',
          'inspection.saved', 'upkeep.done', 'task.progress'
        )
      )
    )
  );
