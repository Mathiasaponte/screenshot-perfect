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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          entity_id: string | null
          entity_type: string
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: []
      }
      branches: {
        Row: {
          address: string
          business_id: string
          city: string
          created_at: string
          id: string
          latitude: number | null
          longitude: number | null
          name: string
          postal_code: string
          state: string
          status: string
        }
        ComputedFields: never
        Insert: {
          address?: string
          business_id: string
          city?: string
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name: string
          postal_code?: string
          state?: string
          status?: string
        }
        Update: {
          address?: string
          business_id?: string
          city?: string
          created_at?: string
          id?: string
          latitude?: number | null
          longitude?: number | null
          name?: string
          postal_code?: string
          state?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "branches_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          category: string
          contact_name: string
          created_at: string
          email: string
          id: string
          name: string
          phone: string
          status: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          name: string
          phone?: string
          status?: string
        }
        Update: {
          category?: string
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          name?: string
          phone?: string
          status?: string
        }
        Relationships: []
      }
      destination_history: {
        Row: {
          changed_by: string | null
          created_at: string
          device_id: string
          id: string
          new_url: string
          previous_url: string | null
        }
        ComputedFields: never
        Insert: {
          changed_by?: string | null
          created_at?: string
          device_id: string
          id?: string
          new_url: string
          previous_url?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          device_id?: string
          id?: string
          new_url?: string
          previous_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destination_history_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      destinations: {
        Row: {
          destination_type: string
          destination_url: string
          device_id: string
          id: string
          is_active: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          destination_type?: string
          destination_url: string
          device_id: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Update: {
          destination_type?: string
          destination_url?: string
          device_id?: string
          id?: string
          is_active?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "destinations_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: true
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      device_events: {
        Row: {
          access_type: string
          branch_id: string | null
          business_id: string | null
          destination_url: string | null
          device_id: string
          event_type: string
          id: string
          occurred_at: string
          physical_code: string | null
          user_agent: string
        }
        ComputedFields: never
        Insert: {
          access_type?: string
          branch_id?: string | null
          business_id?: string | null
          destination_url?: string | null
          device_id: string
          event_type: string
          id?: string
          occurred_at?: string
          physical_code?: string | null
          user_agent?: string
        }
        Update: {
          access_type?: string
          branch_id?: string | null
          business_id?: string | null
          destination_url?: string | null
          device_id?: string
          event_type?: string
          id?: string
          occurred_at?: string
          physical_code?: string | null
          user_agent?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_events_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      devices: {
        Row: {
          branch_id: string | null
          business_id: string | null
          created_at: string
          device_type: string
          id: string
          installation_location: string
          installed_at: string | null
          internal_code: string
          lot_id: string | null
          physical_code: string | null
          public_code: string
          received_at: string | null
          retired_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          branch_id?: string | null
          business_id?: string | null
          created_at?: string
          device_type: string
          id?: string
          installation_location?: string
          installed_at?: string | null
          internal_code?: string
          lot_id?: string | null
          physical_code?: string | null
          public_code?: string
          received_at?: string | null
          retired_at?: string | null
          status?: string
        }
        Update: {
          branch_id?: string | null
          business_id?: string | null
          created_at?: string
          device_type?: string
          id?: string
          installation_location?: string
          installed_at?: string | null
          internal_code?: string
          lot_id?: string | null
          physical_code?: string | null
          public_code?: string
          received_at?: string | null
          retired_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "devices_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "devices_lot_id_fkey"
            columns: ["lot_id"]
            isOneToOne: false
            referencedRelation: "plate_lots"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          created_by: string | null
          device_id: string
          id: string
          movement_type: string
          notes: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          device_id: string
          id?: string
          movement_type: string
          notes?: string
          quantity?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          device_id?: string
          id?: string
          movement_type?: string
          notes?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      plate_lots: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          first_code: string
          id: string
          last_code: string
          quantity: number
        }
        ComputedFields: never
        Insert: {
          code?: string
          created_at?: string
          created_by?: string | null
          first_code: string
          id?: string
          last_code: string
          quantity: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          first_code?: string
          id?: string
          last_code?: string
          quantity?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          preferences: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string
          full_name?: string
          id: string
          preferences?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          preferences?: NonNullable<Json>
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      dashboard_summary: { Args: { days?: number }; Returns: Json }
      device_activity: { Args: Record<PropertyKey, never>; Returns: Json }
      import_plates: {
        Args: { _codes: string[]; _lot_id?: string; _received?: boolean }
        Returns: Json
      }
      is_internal: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      mark_plate_received: { Args: { _device_id: string }; Returns: undefined }
      normalize_physical_code: { Args: { raw: string }; Returns: string }
      provision_operator: { Args: { _user_id: string }; Returns: string }
      record_inventory_movement: {
        Args: {
          _branch_id?: string
          _business_id?: string
          _device_id: string
          _movement: string
          _notes?: string
          _retire?: boolean
        }
        Returns: string
      }
      register_plate: {
        Args: { _lot_id?: string; _physical_code: string; _received?: boolean }
        Returns: string
      }
      reserve_plate_lot: {
        Args: { _quantity: number; _start_code: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "owner" | "operator"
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
    Enums: {
      app_role: ["owner", "operator"],
    },
  },
} as const
