import { supabase } from './supabase'

export type AccountType = 'asset' | 'liability' | 'equity' | 'income' | 'expense'

export interface AccountRow {
  id: string
  code: string
  name_ru: string
  name_en: string
  name_uz: string
  account_type: AccountType
  is_active: boolean
  account_mappings_nsfo: { nsfo_code: string; valid_to: string | null }[]
  account_mappings_ifrs: { ifrs_code: string; ifrs_label_en: string; valid_to: string | null }[]
}

/** Chart of accounts with the currently valid НСФО and IFRS mappings. */
export async function fetchAccounts(): Promise<AccountRow[]> {
  const { data, error } = await supabase
    .from('accounts')
    .select(
      `id, code, name_ru, name_en, name_uz, account_type, is_active,
       account_mappings_nsfo ( nsfo_code, valid_to ),
       account_mappings_ifrs ( ifrs_code, ifrs_label_en, valid_to )`,
    )
    .order('code', { ascending: true })

  if (error) throw error
  return (data ?? []) as unknown as AccountRow[]
}

/** The open-ended mapping (valid_to is null) is the one in force. */
export function currentMapping<T extends { valid_to: string | null }>(mappings: T[]): T | undefined {
  return mappings.find((m) => m.valid_to === null)
}
