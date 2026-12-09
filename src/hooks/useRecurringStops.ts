import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

// Deleting a recurring item means "stop this series from here on", not just "remove this one
// row" — otherwise copies already auto-seeded into later months (from having browsed ahead
// before deleting) keep existing, and the item looks like it "came back" in the future even
// though it was deleted. Recorded server-side as the first absolute month (year*12+month) the
// item should no longer appear in, so it survives a reload, sign-out/in, or a different device,
// and the auto-seed effect below can check it before recreating anything.
export const useRecurringStops = (ownerId: string | null) => {
  const [recurringStops, setRecurringStops] = useState<Map<string, number>>(new Map());
  const [loading, setLoading] = useState(true);

  const fetchStops = async () => {
    if (!ownerId) return;
    const { data } = await supabase.from('recurring_stops').select('item_key, stop_absolute').eq('user_id', ownerId);
    if (data) setRecurringStops(new Map(data.map(r => [r.item_key, r.stop_absolute])));
    setLoading(false);
  };

  useEffect(() => {
    if (!ownerId) {
      setRecurringStops(new Map());
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchStops();

    const channel = supabase
      .channel(`recurring-stops-${ownerId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'recurring_stops', filter: `user_id=eq.${ownerId}` },
        () => { fetchStops(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  const stopRecurring = async (itemKey: string, stopAbsolute: number) => {
    if (!ownerId) return;
    // The earliest stop point always wins, so a later, less restrictive delete can't accidentally
    // resurrect an item that was already stopped further in the past.
    const existing = recurringStops.get(itemKey);
    const next = existing === undefined ? stopAbsolute : Math.min(existing, stopAbsolute);
    setRecurringStops(prev => new Map(prev).set(itemKey, next));
    await supabase
      .from('recurring_stops')
      .upsert({ user_id: ownerId, item_key: itemKey, stop_absolute: next }, { onConflict: 'user_id,item_key' });
  };

  return { recurringStops, recurringStopsLoading: loading, stopRecurring };
};
