export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      app_state: {
        Row: {
          base_updated_at: string | null
          state: Json
          updated_at: string
          user_id: string
        }
        Insert: {
          base_updated_at?: string | null
          state?: Json
          updated_at?: string
          user_id: string
        }
        Update: {
          base_updated_at?: string | null
          state?: Json
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      contas_pagar: {
        Row: {
          categoria: string
          codigo_barras: string
          criado_em: string
          descricao: string
          forma_pagamento: string
          fornecedor: string
          id: string
          observacao: string
          pago_em: string | null
          user_id: string
          valor: number
          vencimento: string
        }
        Insert: {
          categoria?: string
          codigo_barras?: string
          criado_em?: string
          descricao?: string
          forma_pagamento?: string
          fornecedor: string
          id?: string
          observacao?: string
          pago_em?: string | null
          user_id?: string
          valor: number
          vencimento: string
        }
        Update: {
          categoria?: string
          codigo_barras?: string
          criado_em?: string
          descricao?: string
          forma_pagamento?: string
          fornecedor?: string
          id?: string
          observacao?: string
          pago_em?: string | null
          user_id?: string
          valor?: number
          vencimento?: string
        }
        Relationships: []
      }
      contas_pagar_alerta_config: {
        Row: {
          ativo: boolean
          atualizado_em: string
          avisar_no_dia: boolean
          avisar_vencidas: boolean
          dias_antes: number
          telefone: string
          user_id: string
        }
        Insert: {
          ativo?: boolean
          atualizado_em?: string
          avisar_no_dia?: boolean
          avisar_vencidas?: boolean
          dias_antes?: number
          telefone?: string
          user_id?: string
        }
        Update: {
          ativo?: boolean
          atualizado_em?: string
          avisar_no_dia?: boolean
          avisar_vencidas?: boolean
          dias_antes?: number
          telefone?: string
          user_id?: string
        }
        Relationships: []
      }
      contas_pagar_envios: {
        Row: {
          criado_em: string
          erro: string | null
          id: number
          mensagem: string
          ok: boolean
          remetente: string | null
          telefone: string
          teste: boolean
          user_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      lancamentos: {
        Row: {
          categoria: string
          chave_externa: string | null
          criado_em: string
          data: string
          descricao: string
          id: string
          observacao: string
          origem: string
          tipo: string
          user_id: string
          valor: number
        }
        Insert: {
          categoria: string
          chave_externa?: string | null
          criado_em?: string
          data: string
          descricao?: string
          id?: string
          observacao?: string
          origem?: string
          tipo: string
          user_id?: string
          valor: number
        }
        Update: {
          categoria?: string
          chave_externa?: string | null
          criado_em?: string
          data?: string
          descricao?: string
          id?: string
          observacao?: string
          origem?: string
          tipo?: string
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      cardapioweb_integracao: {
        Row: {
          ativo: boolean
          saidas_desde: string | null
          sincronizar_desde: string
          ultima_sync: string | null
          ultima_tentativa: string | null
          ultimo_erro: string | null
          user_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      saipos_integracao: {
        Row: {
          ativo: boolean
          sincronizar_desde: string
          ultima_sync: string | null
          ultima_tentativa: string | null
          ultimo_erro: string | null
          user_id: string
        }
        Insert: never
        Update: never
        Relationships: []
      }
      profiles: {
        Row: {
          ativo: boolean
          criado_em: string
          dono: boolean
          id: string
          nome_restaurante: string
          role: string
          ultimo_acesso: string | null
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          id: string
          nome_restaurante?: string
          role?: string
          ultimo_acesso?: string | null
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          id?: string
          nome_restaurante?: string
          role?: string
          ultimo_acesso?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      is_admin: { Args: { _uid: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
