-- The construction module's site logs (ADR-0037): pours with their cubes,
-- and the inspections of each element. Two more event kinds; the table and
-- its rules are unchanged.

alter table public.build_event drop constraint build_event_kind_check;

alter table public.build_event add constraint build_event_kind_check
  check (kind in (
    'item.saved', 'store.saved', 'batch.saved', 'movement.recorded',
    'element.saved', 'palm.saved', 'load.saved', 'pulltest.saved',
    'signoff.saved', 'reading.saved', 'calc.saved', 'limits.saved',
    'talk.saved', 'permit.saved', 'guide.approved', 'handover.done',
    'pour.saved', 'inspection.saved'
  ));
