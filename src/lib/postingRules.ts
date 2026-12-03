import { supabase } from './supabase'

interface RuleAccount {
  code: string
  name_ru: string
  name_en: string
  name_uz: string
}

export interface PostingRule {
  id: string
  event_type: string
  description_ru: string
  description_en: string
  valid_from: string
  valid_to: string | null
  approved_at: string | null
  debit: RuleAccount
  credit: RuleAccount
}

export async function fetchPostingRules(): Promise<PostingRule[]> {
  const { data, error } = await supabase
    .from('posting_rules')
    .select(
      `id, event_type, description_ru, description_en, valid_from, valid_to, approved_at,
       debit:accounts!posting_rules_debit_account_fkey ( code, name_ru, name_en, name_uz ),
       credit:accounts!posting_rules_credit_account_fkey ( code, name_ru, name_en, name_uz )`,
    )
    .order('event_type')
    .order('valid_from', { ascending: false })
  if (error) throw error
  return (data ?? []) as unknown as PostingRule[]
}
