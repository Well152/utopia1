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
      boss_invocations: {
        Row: {
          boss_key: string
          created_at: string
          id: string
          note: string | null
          region: string
          user_id: string
        }
        Insert: {
          boss_key: string
          created_at?: string
          id?: string
          note?: string | null
          region?: string
          user_id: string
        }
        Update: {
          boss_key?: string
          created_at?: string
          id?: string
          note?: string | null
          region?: string
          user_id?: string
        }
        Relationships: []
      }
      boss_kills: {
        Row: {
          boss_key: string
          created_at: string
          id: string
          kill_date: string
          spawn_time: string
          user_id: string
        }
        Insert: {
          boss_key: string
          created_at?: string
          id?: string
          kill_date?: string
          spawn_time: string
          user_id: string
        }
        Update: {
          boss_key?: string
          created_at?: string
          id?: string
          kill_date?: string
          spawn_time?: string
          user_id?: string
        }
        Relationships: []
      }
      boss_overrides: {
        Row: {
          boss_key: string
          hidden: boolean
          nome: string | null
          spawns: string[] | null
          spawns_by_region: Json
          updated_at: string
        }
        Insert: {
          boss_key: string
          hidden?: boolean
          nome?: string | null
          spawns?: string[] | null
          spawns_by_region?: Json
          updated_at?: string
        }
        Update: {
          boss_key?: string
          hidden?: boolean
          nome?: string | null
          spawns?: string[] | null
          spawns_by_region?: Json
          updated_at?: string
        }
        Relationships: []
      }
      boss_reactions: {
        Row: {
          boss_key: string
          created_at: string
          emoji: string
          id: string
          user_id: string
        }
        Insert: {
          boss_key: string
          created_at?: string
          emoji: string
          id?: string
          user_id: string
        }
        Update: {
          boss_key?: string
          created_at?: string
          emoji?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      chat_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          content: string | null
          created_at: string
          id: string
          user_id: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          content?: string | null
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          content?: string | null
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_bosses: {
        Row: {
          boss_key: string
          camada: string
          created_at: string
          hidden: boolean
          id: string
          level: string
          local: string
          mundo: string
          nome: string
          spawns: string[]
          spawns_by_region: Json
          updated_at: string
        }
        Insert: {
          boss_key: string
          camada?: string
          created_at?: string
          hidden?: boolean
          id?: string
          level?: string
          local: string
          mundo: string
          nome: string
          spawns?: string[]
          spawns_by_region?: Json
          updated_at?: string
        }
        Update: {
          boss_key?: string
          camada?: string
          created_at?: string
          hidden?: boolean
          id?: string
          level?: string
          local?: string
          mundo?: string
          nome?: string
          spawns?: string[]
          spawns_by_region?: Json
          updated_at?: string
        }
        Relationships: []
      }
      custom_roles: {
        Row: {
          color: string
          created_at: string
          icon: string
          id: string
          name: string
          priority: number
          updated_at: string
        }
        Insert: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          name: string
          priority?: number
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          icon?: string
          id?: string
          name?: string
          priority?: number
          updated_at?: string
        }
        Relationships: []
      }
      direct_messages: {
        Row: {
          attachment_name: string | null
          attachment_path: string | null
          attachment_size: number | null
          attachment_type: string | null
          content: string | null
          created_at: string
          id: string
          read_at: string | null
          recipient_id: string
          sender_id: string
        }
        Insert: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          content?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id: string
          sender_id: string
        }
        Update: {
          attachment_name?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          attachment_type?: string | null
          content?: string | null
          created_at?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          sender_id?: string
        }
        Relationships: []
      }
      mir4_name_links: {
        Row: {
          char_index: number | null
          clan: string | null
          confidence: number
          detected_at: string
          evidence: string | null
          id: string
          new_name: string
          new_name_lower: string
          old_name: string
          old_name_lower: string
          power: number
          region: string | null
          server: string | null
        }
        Insert: {
          char_index?: number | null
          clan?: string | null
          confidence?: number
          detected_at?: string
          evidence?: string | null
          id?: string
          new_name: string
          new_name_lower: string
          old_name: string
          old_name_lower: string
          power?: number
          region?: string | null
          server?: string | null
        }
        Update: {
          char_index?: number | null
          clan?: string | null
          confidence?: number
          detected_at?: string
          evidence?: string | null
          id?: string
          new_name?: string
          new_name_lower?: string
          old_name?: string
          old_name_lower?: string
          power?: number
          region?: string | null
          server?: string | null
        }
        Relationships: []
      }
      mir4_snapshots: {
        Row: {
          char_index: number | null
          clan: string | null
          class_name: string | null
          created_at: string
          id: string
          nick: string
          nick_lower: string
          power: number
          rank: number | null
          region: string | null
          server: string | null
          source: string
          world_id: number | null
        }
        Insert: {
          char_index?: number | null
          clan?: string | null
          class_name?: string | null
          created_at?: string
          id?: string
          nick: string
          nick_lower: string
          power?: number
          rank?: number | null
          region?: string | null
          server?: string | null
          source?: string
          world_id?: number | null
        }
        Update: {
          char_index?: number | null
          clan?: string | null
          class_name?: string | null
          created_at?: string
          id?: string
          nick?: string
          nick_lower?: string
          power?: number
          rank?: number | null
          region?: string | null
          server?: string | null
          source?: string
          world_id?: number | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          bio: string | null
          classe: string | null
          created_at: string
          id: string
          lang: string
          last_seen_at: string | null
          nome: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          bio?: string | null
          classe?: string | null
          created_at?: string
          id: string
          lang?: string
          last_seen_at?: string | null
          nome?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          bio?: string | null
          classe?: string | null
          created_at?: string
          id?: string
          lang?: string
          last_seen_at?: string | null
          nome?: string
          updated_at?: string
        }
        Relationships: []
      }
      region_settings: {
        Row: {
          enabled: boolean
          flag: string
          key: string
          label: string
          sort: number
          updated_at: string
          utc_offset: number
        }
        Insert: {
          enabled?: boolean
          flag?: string
          key: string
          label: string
          sort?: number
          updated_at?: string
          utc_offset?: number
        }
        Update: {
          enabled?: boolean
          flag?: string
          key?: string
          label?: string
          sort?: number
          updated_at?: string
          utc_offset?: number
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          accent_hue: number
          announcement: string | null
          background_url: string | null
          bg_hex: string | null
          border_hex: string | null
          card_columns: number
          card_hex: string | null
          content_density: string
          danger_hex: string | null
          default_lang: string
          default_region: string
          effect_strength: number
          font_body: string
          font_display: string
          footer_text: string | null
          foreground_hex: string | null
          header_style: string
          icon_color: string | null
          icon_overrides: Json
          icon_pack: string
          icon_size: number
          icon_stroke: number
          id: boolean
          layout_preset: string
          login_bg_url: string | null
          login_subtitle: string | null
          login_title: string | null
          logo_url: string | null
          muted_hex: string | null
          radius_px: number
          shadow_strength: number
          show_chat: boolean
          show_google: boolean
          show_invocations: boolean
          show_nft: boolean
          site_name: string
          success_hex: string | null
          tagline: string
          theme_preset: string
          updated_at: string
          warning_hex: string | null
        }
        Insert: {
          accent_hue?: number
          announcement?: string | null
          background_url?: string | null
          bg_hex?: string | null
          border_hex?: string | null
          card_columns?: number
          card_hex?: string | null
          content_density?: string
          danger_hex?: string | null
          default_lang?: string
          default_region?: string
          effect_strength?: number
          font_body?: string
          font_display?: string
          footer_text?: string | null
          foreground_hex?: string | null
          header_style?: string
          icon_color?: string | null
          icon_overrides?: Json
          icon_pack?: string
          icon_size?: number
          icon_stroke?: number
          id?: boolean
          layout_preset?: string
          login_bg_url?: string | null
          login_subtitle?: string | null
          login_title?: string | null
          logo_url?: string | null
          muted_hex?: string | null
          radius_px?: number
          shadow_strength?: number
          show_chat?: boolean
          show_google?: boolean
          show_invocations?: boolean
          show_nft?: boolean
          site_name?: string
          success_hex?: string | null
          tagline?: string
          theme_preset?: string
          updated_at?: string
          warning_hex?: string | null
        }
        Update: {
          accent_hue?: number
          announcement?: string | null
          background_url?: string | null
          bg_hex?: string | null
          border_hex?: string | null
          card_columns?: number
          card_hex?: string | null
          content_density?: string
          danger_hex?: string | null
          default_lang?: string
          default_region?: string
          effect_strength?: number
          font_body?: string
          font_display?: string
          footer_text?: string | null
          foreground_hex?: string | null
          header_style?: string
          icon_color?: string | null
          icon_overrides?: Json
          icon_pack?: string
          icon_size?: number
          icon_stroke?: number
          id?: boolean
          layout_preset?: string
          login_bg_url?: string | null
          login_subtitle?: string | null
          login_title?: string | null
          logo_url?: string | null
          muted_hex?: string | null
          radius_px?: number
          shadow_strength?: number
          show_chat?: boolean
          show_google?: boolean
          show_invocations?: boolean
          show_nft?: boolean
          site_name?: string
          success_hex?: string | null
          tagline?: string
          theme_preset?: string
          updated_at?: string
          warning_hex?: string | null
        }
        Relationships: []
      }
      user_role_assignments: {
        Row: {
          created_at: string
          id: string
          role_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_role_assignments_role_id_fkey"
            columns: ["role_id"]
            isOneToOne: false
            referencedRelation: "custom_roles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "owner" | "admin" | "gm" | "mod" | "vip" | "member"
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
      app_role: ["owner", "admin", "gm", "mod", "vip", "member"],
    },
  },
} as const
