import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

const combine = (itemKey: string, monthKey: string) => `${itemKey}|${monthKey}`;

// Deleting one month's instance of a recurring item should keep it gone for that month, even
// after the app reloads — without stopping the item from recurring in other months. Recorded
// server-side (not just in memory) so it survives a reload, a sign-out/in, or a different device.
export const useRecurringSkips = (ownerId: string | null) => {
  const [skippedRecurring, setSkippedRecurring] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);

  const fetchSkips = async () => {
    if (!ownerId) return;
    const { data } = await supabase.from('recurring_skips').select('item_key, month_key').eq('user_id', ownerId);
    if (data) setSkippedRecurring(new Set(data.map(r => combine(r.item_key, r.month_key))));
    setLoading(false);
  };

  useEffect(() => {
    if (!ownerId) {
      setSkippedRecurring(new Set());
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchSkips();

    const channel = supabase
      .channel(`recurring-skips-${ownerId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'recurring_skips', filter: `user_id=eq.${ownerId}` },
        () => { fetchSkips(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  const skipRecurring = async (itemKey: string, monthKey: string) => {
    if (!ownerId) return;
    setSkippedRecurring(prev => new Set(prev).add(combine(itemKey, monthKey)));
    await supabase.from('recurring_skips').insert({ user_id: ownerId, item_key: itemKey, month_key: monthKey });
  };

  return { skippedRecurring, skippedRecurringLoading: loading, skipRecurring };
};
