import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export const useHiddenCategories = (ownerId: string | null) => {
  const [hiddenCategories, setHiddenCategories] = useState<string[]>([]);

  const fetchHidden = async () => {
    if (!ownerId) return;
    const { data } = await supabase.from('hidden_categories').select('category').eq('user_id', ownerId);
    if (data) setHiddenCategories(data.map(r => r.category));
  };

  useEffect(() => {
    if (!ownerId) {
      setHiddenCategories([]);
      return;
    }

    fetchHidden();

    const channel = supabase
      .channel(`hidden-categories-${ownerId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'hidden_categories', filter: `user_id=eq.${ownerId}` },
        () => { fetchHidden(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  // Checklist and Spending keep their own category lists, so a category removed from one stays
  // available in the other. The kind is stored as a prefix on the name (`shopping::Food`), which
  // needs no schema change; an older entry with no prefix still hides the name in both lists.
  const hideCategory = async (category: string, kind: 'bill' | 'shopping') => {
    if (!ownerId) return;
    const stored = `${kind}::${category}`;
    setHiddenCategories(prev => (prev.includes(stored) ? prev : [...prev, stored]));
    await supabase.from('hidden_categories').insert({ user_id: ownerId, category: stored });
  };

  // Bringing back a category that was removed — needed so adding one again by hand really shows it.
  // An older, unprefixed entry hid the name in both lists; re-showing it here keeps it hidden in the
  // other list by turning that entry into a prefixed one for the other kind.
  const unhideCategory = async (category: string, kind: 'bill' | 'shopping') => {
    if (!ownerId) return;
    const prefixed = `${kind}::${category}`;
    const other = kind === 'bill' ? 'shopping' : 'bill';
    const wasLegacy = hiddenCategories.includes(category);
    setHiddenCategories(prev => {
      const next = prev.filter(c => c !== prefixed && c !== category);
      if (wasLegacy) next.push(`${other}::${category}`);
      return next;
    });
    await supabase.from('hidden_categories').delete().eq('user_id', ownerId).in('category', [prefixed, category]);
    if (wasLegacy) await supabase.from('hidden_categories').insert({ user_id: ownerId, category: `${other}::${category}` });
  };

  return { hiddenCategories, hideCategory, unhideCategory };
};
