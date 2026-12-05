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
          notes: string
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
          notes?: string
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
          notes?: string
          phone?: string
          status?: string
        }
        Relationships: []
      }
      change_requests: {
        Row: {
          applied_at: string | null
          assignment_id: string | null
          branch_id: string | null
          branch_name: string
          business_id: string | null
          business_name: string
          channel: string
          completed_by: string | null
          completed_operator_name: string
          created_at: string
          created_by: string | null
          device_id: string
          id: string
          notes: string
          operator_name: string
          physical_code: string | null
          previous_url: string | null
          requested_by: string
          requested_url: string
          status: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          assignment_id?: string | null
          branch_id?: string | null
          branch_name?: string
          business_id?: string | null
          business_name?: string
          channel?: string
          completed_by?: string | null
          completed_operator_name?: string
          created_at?: string
          created_by?: string | null
          device_id: string
          id?: string
          notes?: string
          operator_name?: string
          physical_code?: string | null
          previous_url?: string | null
          requested_by?: string
          requested_url: string
          status?: string
        }
        Update: {
          applied_at?: string | null
          assignment_id?: string | null
          branch_id?: string | null
          branch_name?: string
          business_id?: string | null
          business_name?: string
          channel?: string
          completed_by?: string | null
          completed_operator_name?: string
          created_at?: string
          created_by?: string | null
          device_id?: string
          id?: string
          notes?: string
          operator_name?: string
          physical_code?: string | null
          previous_url?: string | null
          requested_by?: string
          requested_url?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "change_requests_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "device_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "change_requests_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
        ]
      }
      destination_history: {
        Row: {
          assignment_id: string | null
          branch_id: string | null
          branch_name: string | null
          business_id: string | null
          business_name: string | null
          changed_by: string | null
          channel: string | null
          created_at: string
          device_id: string
          id: string
          new_url: string
          notes: string | null
          operator_name: string | null
          physical_code: string | null
          previous_url: string | null
          request_id: string | null
          requested_by: string | null
        }
        ComputedFields: never
        Insert: {
          assignment_id?: string | null
          branch_id?: string | null
          branch_name?: string | null
          business_id?: string | null
          business_name?: string | null
          changed_by?: string | null
          channel?: string | null
          created_at?: string
          device_id: string
          id?: string
          new_url: string
          notes?: string | null
          operator_name?: string | null
          physical_code?: string | null
          previous_url?: string | null
          request_id?: string | null
          requested_by?: string | null
        }
        Update: {
          assignment_id?: string | null
          branch_id?: string | null
          branch_name?: string | null
          business_id?: string | null
          business_name?: string | null
          changed_by?: string | null
          channel?: string | null
          created_at?: string
          device_id?: string
          id?: string
          new_url?: string
          notes?: string | null
          operator_name?: string | null
          physical_code?: string | null
          previous_url?: string | null
          request_id?: string | null
          requested_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "destination_history_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "device_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_history_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_history_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_history_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "destination_history_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "change_requests"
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
      device_assignments: {
        Row: {
          assigned_by: string | null
          assigned_operator_name: string
          branch_id: string | null
          branch_name: string
          business_id: string
          business_name: string
          device_id: string
          end_reason: string | null
          ended_at: string | null
          ended_by: string | null
          ended_operator_name: string
          id: string
          physical_code: string | null
          source: string
          started_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by?: string | null
          assigned_operator_name?: string
          branch_id?: string | null
          branch_name?: string
          business_id: string
          business_name: string
          device_id: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          ended_operator_name?: string
          id?: string
          physical_code?: string | null
          source?: string
          started_at?: string
        }
        Update: {
          assigned_by?: string | null
          assigned_operator_name?: string
          branch_id?: string | null
          branch_name?: string
          business_id?: string
          business_name?: string
          device_id?: string
          end_reason?: string | null
          ended_at?: string | null
          ended_by?: string | null
          ended_operator_name?: string
          id?: string
          physical_code?: string | null
          source?: string
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "device_assignments_branch_id_fkey"
            columns: ["branch_id"]
            isOneToOne: false
            referencedRelation: "branches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_assignments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "device_assignments_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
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
          last_movement: string | null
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
          last_movement?: string | null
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
          last_movement?: string | null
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
          new_status: string | null
          notes: string
          operator_name: string | null
          previous_status: string | null
          quantity: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          device_id: string
          id?: string
          movement_type: string
          new_status?: string | null
          notes?: string
          operator_name?: string | null
          previous_status?: string | null
          quantity?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          device_id?: string
          id?: string
          movement_type?: string
          new_status?: string | null
          notes?: string
          operator_name?: string | null
          previous_status?: string | null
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
          cost_total: number | null
          cost_unit: number | null
          created_at: string
          created_by: string | null
          documentation: NonNullable<Json>
          first_code: string
          id: string
          last_code: string
          notes: string
          ordered_on: string | null
          production_due_on: string | null
          quantity: number
          received_on: string | null
          shipped_on: string | null
          status: string
          supplier: string
        }
        ComputedFields: never
        Insert: {
          code?: string
          cost_total?: number | null
          cost_unit?: never
          created_at?: string
          created_by?: string | null
          documentation?: NonNullable<Json>
          first_code: string
          id?: string
          last_code: string
          notes?: string
          ordered_on?: string | null
          production_due_on?: string | null
          quantity: number
          received_on?: string | null
          shipped_on?: string | null
          status?: string
          supplier?: string
        }
        Update: {
          code?: string
          cost_total?: number | null
          cost_unit?: never
          created_at?: string
          created_by?: string | null
          documentation?: NonNullable<Json>
          first_code?: string
          id?: string
          last_code?: string
          notes?: string
          ordered_on?: string | null
          production_due_on?: string | null
          quantity?: number
          received_on?: string | null
          shipped_on?: string | null
          status?: string
          supplier?: string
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
      redirect_rate_buckets: {
        Row: {
          bucket_key: string
          hits: number
          window_start: string
        }
        ComputedFields: never
        Insert: {
          bucket_key: string
          hits?: number
          window_start: string
        }
        Update: {
          bucket_key?: string
          hits?: number
          window_start?: string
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
      analytics_report: {
        Args: { _business_id?: string; _from: string; _to: string }
        Returns: Json
      }
      cancel_change_request: {
        Args: { _request_id: string }
        Returns: undefined
      }
      change_plate_destination: {
        Args: {
          _channel?: string
          _device_id: string
          _is_active?: boolean
          _notes?: string
          _request_id?: string
          _requested_by?: string
          _type?: string
          _url: string
        }
        Returns: string
      }
      create_change_request: {
        Args: {
          _channel?: string
          _device_id: string
          _notes?: string
          _requested_by?: string
          _url: string
        }
        Returns: string
      }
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
      redirect_rate_hit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number }
        Returns: boolean
      }
      register_plate: {
        Args: { _lot_id?: string; _physical_code: string; _received?: boolean }
        Returns: string
      }
      reserve_plate_lot: {
        Args: { _quantity: number; _start_code: string }
        Returns: string
      }
      save_lot_details: {
        Args: {
          _cost_total?: number
          _documentation?: Json
          _lot_id: string
          _notes?: string
          _ordered_on?: string
          _production_due_on?: string
          _shipped_on?: string
          _status?: string
          _supplier: string
        }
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
