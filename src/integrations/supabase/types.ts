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
    PostgrestVersion: "14.15"
  }
  public: {
    Tables: {
      activity_log: {
        Row: {
          action: string
          created_at: string
          detail: string
          id: string
          item_count: number
          po_number: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          detail?: string
          id?: string
          item_count?: number
          po_number?: string
        }
        Update: {
          action?: string
          created_at?: string
          detail?: string
          id?: string
          item_count?: number
          po_number?: string
        }
        Relationships: []
      }
      doc_settings: {
        Row: {
          created_at: string
          id: string
          setting_key: string
          setting_value: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          setting_key: string
          setting_value?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          setting_key?: string
          setting_value?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      drug_catalog: {
        Row: {
          created_at: string
          form: string
          id: string
          match_key: string
          name: string
          source: string
          spec: string
          strength: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          form?: string
          id?: string
          match_key: string
          name?: string
          source?: string
          spec?: string
          strength?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          form?: string
          id?: string
          match_key?: string
          name?: string
          source?: string
          spec?: string
          strength?: string
          updated_at?: string
        }
        Relationships: []
      }
      po_document_cache: {
        Row: {
          access_count: number
          created_at: string
          item_count: number
          items: NonNullable<Json>
          last_accessed_at: string
          meta: NonNullable<Json>
          po_number: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          access_count?: number
          created_at?: string
          item_count?: number
          items?: NonNullable<Json>
          last_accessed_at?: string
          meta?: NonNullable<Json>
          po_number: string
          updated_at?: string
        }
        Update: {
          access_count?: number
          created_at?: string
          item_count?: number
          items?: NonNullable<Json>
          last_accessed_at?: string
          meta?: NonNullable<Json>
          po_number?: string
          updated_at?: string
        }
        Relationships: []
      }
      po_document_versions: {
        Row: {
          created_at: string
          id: string
          item_count: number
          items: NonNullable<Json>
          meta: NonNullable<Json>
          note: string
          po_number: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_count?: number
          items?: NonNullable<Json>
          meta?: NonNullable<Json>
          note?: string
          po_number: string
          updated_at?: string
          version?: number
        }
        Update: {
          created_at?: string
          id?: string
          item_count?: number
          items?: NonNullable<Json>
          meta?: NonNullable<Json>
          note?: string
          po_number?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      po_items: {
        Row: {
          created_at: string
          form: string
          id: string
          match_key: string
          matched: boolean
          name: string
          po_number: string
          seq: number
          spec: string
          strength: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          form?: string
          id?: string
          match_key?: string
          matched?: boolean
          name?: string
          po_number: string
          seq?: number
          spec?: string
          strength?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          form?: string
          id?: string
          match_key?: string
          matched?: boolean
          name?: string
          po_number?: string
          seq?: number
          spec?: string
          strength?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "po_items_po_number_fkey"
            columns: ["po_number"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["po_number"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          created_at: string
          item_count: number
          po_number: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          item_count?: number
          po_number: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          item_count?: number
          po_number?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      sign_in_attempts: {
        Row: {
          attempts: number
          key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          key: string
          window_start?: string
        }
        Update: {
          attempts?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      return_sign_in_attempt: { Args: { _key: string }; Returns: undefined }
      take_sign_in_attempt: {
        Args: { _key: string; _limit: number; _window: string }
        Returns: boolean
      }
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
