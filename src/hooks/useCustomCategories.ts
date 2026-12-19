import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';

export interface CustomCategory {
  kind: 'bill' | 'shopping';
  name: string;
}

// Categories the user created by hand. The category grid used to be rebuilt purely from existing
// transactions, so a category only existed once an expense had been logged with it; saving them
// here lets a category appear the moment it is created. Kept per kind (Checklist / Spending).
export const useCustomCategories = (ownerId: string | null) => {
  const [customCategories, setCustomCategories] = useState<CustomCategory[]>([]);

  const fetchCategories = async () => {
    if (!ownerId) return;
    const { data } = await supabase.from('custom_categories').select('kind, name').eq('user_id', ownerId);
    if (data) setCustomCategories(data as CustomCategory[]);
  };

  useEffect(() => {
    if (!ownerId) {
      setCustomCategories([]);
      return;
    }

    fetchCategories();

    const channel = supabase
      .channel(`custom-categories-${ownerId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'custom_categories', filter: `user_id=eq.${ownerId}` },
        () => { fetchCategories(); }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId]);

  const addCustomCategory = async (name: string, kind: 'bill' | 'shopping') => {
    if (!ownerId) return;
    setCustomCategories(prev =>
      prev.some(c => c.kind === kind && c.name === name) ? prev : [...prev, { kind, name }]
    );
    await supabase
      .from('custom_categories')
      .upsert({ user_id: ownerId, kind, name }, { onConflict: 'user_id,kind,name', ignoreDuplicates: true });
  };

  return { customCategories, addCustomCategory };
};
