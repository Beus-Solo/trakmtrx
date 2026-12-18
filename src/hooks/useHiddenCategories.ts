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

  return { hiddenCategories, hideCategory };
};
