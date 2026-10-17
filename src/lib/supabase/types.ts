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
      addresses: {
        Row: {
          apartment: string | null
          city: string
          created_at: string
          id: string
          is_default: boolean
          label: string
          location: unknown
          neighborhood: string | null
          number: string | null
          province: string
          reference: string | null
          street: string
          user_id: string
        }
        Insert: {
          apartment?: string | null
          city?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label: string
          location: unknown
          neighborhood?: string | null
          number?: string | null
          province?: string
          reference?: string | null
          street: string
          user_id: string
        }
        Update: {
          apartment?: string | null
          city?: string
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          location?: unknown
          neighborhood?: string | null
          number?: string | null
          province?: string
          reference?: string | null
          street?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_deposits: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
        }
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_deposits_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_deposits_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_deposits_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "business_deposits_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      business_hours: {
        Row: {
          business_id: string
          closes_at: string
          day_of_week: number
          id: string
          is_closed: boolean
          opens_at: string
        }
        Insert: {
          business_id: string
          closes_at: string
          day_of_week: number
          id?: string
          is_closed?: boolean
          opens_at: string
        }
        Update: {
          business_id?: string
          closes_at?: string
          day_of_week?: number
          id?: string
          is_closed?: boolean
          opens_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_hours_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_hours_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_hours_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_staff: {
        Row: {
          business_id: string
          created_at: string
          created_by: string | null
          id: string
          role: string
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          role: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_staff_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_staff_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_staff_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_staff_invites: {
        Row: {
          business_id: string
          code: string
          created_at: string
          created_by: string
          expires_at: string
          id: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          business_id: string
          code: string
          created_at?: string
          created_by: string
          expires_at: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          business_id?: string
          code?: string
          created_at?: string
          created_by?: string
          expires_at?: string
          id?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "business_staff_invites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_staff_invites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "business_staff_invites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          accepts_cash: boolean
          accepts_scheduled: boolean
          admin_paused: boolean
          avg_prep_time_minutes: number | null
          category_id: string
          city: string
          city_id: string | null
          commission_rate: number
          commission_rate_bonus: number
          commission_rate_bonus_until: string | null
          cover_url: string | null
          created_at: string
          cuit: string | null
          delivery_radius_km: number | null
          description: string | null
          dni_responsable_url: string | null
          email: string | null
          entrega_desde: string | null
          id: string
          is_open_now: boolean
          location: unknown
          logo_url: string | null
          min_order_amount: number | null
          mp_access_token: string | null
          mp_refresh_token: string | null
          mp_token_expires_at: string | null
          mp_user_id: number | null
          name: string
          neighborhood: string | null
          number: string | null
          owner_id: string
          phone: string
          pricing_model: string
          rating_avg: number | null
          rating_count: number
          return_policy: string | null
          settles_via_platform: boolean
          slug: string
          solo_encargo: boolean
          sort_order: number | null
          status: Database["public"]["Enums"]["business_status"]
          street: string
          temporarily_closed: boolean
          updated_at: string
        }
        Insert: {
          accepts_cash?: boolean
          accepts_scheduled?: boolean
          admin_paused?: boolean
          avg_prep_time_minutes?: number | null
          category_id: string
          city?: string
          city_id?: string | null
          commission_rate?: number
          commission_rate_bonus?: number
          commission_rate_bonus_until?: string | null
          cover_url?: string | null
          created_at?: string
          cuit?: string | null
          delivery_radius_km?: number | null
          description?: string | null
          dni_responsable_url?: string | null
          email?: string | null
          entrega_desde?: string | null
          id?: string
          is_open_now?: boolean
          location: unknown
          logo_url?: string | null
          min_order_amount?: number | null
          mp_access_token?: string | null
          mp_refresh_token?: string | null
          mp_token_expires_at?: string | null
          mp_user_id?: number | null
          name: string
          neighborhood?: string | null
          number?: string | null
          owner_id: string
          phone: string
          pricing_model?: string
          rating_avg?: number | null
          rating_count?: number
          return_policy?: string | null
          settles_via_platform?: boolean
          slug: string
          solo_encargo?: boolean
          sort_order?: number | null
          status?: Database["public"]["Enums"]["business_status"]
          street: string
          temporarily_closed?: boolean
          updated_at?: string
        }
        Update: {
          accepts_cash?: boolean
          accepts_scheduled?: boolean
          admin_paused?: boolean
          avg_prep_time_minutes?: number | null
          category_id?: string
          city?: string
          city_id?: string | null
          commission_rate?: number
          commission_rate_bonus?: number
          commission_rate_bonus_until?: string | null
          cover_url?: string | null
          created_at?: string
          cuit?: string | null
          delivery_radius_km?: number | null
          description?: string | null
          dni_responsable_url?: string | null
          email?: string | null
          entrega_desde?: string | null
          id?: string
          is_open_now?: boolean
          location?: unknown
          logo_url?: string | null
          min_order_amount?: number | null
          mp_access_token?: string | null
          mp_refresh_token?: string | null
          mp_token_expires_at?: string | null
          mp_user_id?: number | null
          name?: string
          neighborhood?: string | null
          number?: string | null
          owner_id?: string
          phone?: string
          pricing_model?: string
          rating_avg?: number | null
          rating_count?: number
          return_policy?: string | null
          settles_via_platform?: boolean
          slug?: string
          solo_encargo?: boolean
          sort_order?: number | null
          status?: Database["public"]["Enums"]["business_status"]
          street?: string
          temporarily_closed?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "businesses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "businesses_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          created_at: string
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
        }
        Insert: {
          created_at?: string
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          created_at?: string
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      chat_conversations: {
        Row: {
          created_at: string
          id: string
          is_resolved: boolean
          last_message_at: string
          order_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_resolved?: boolean
          last_message_at?: string
          order_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_resolved?: boolean
          last_message_at?: string
          order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_conversations_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_conversations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          content: string
          conversation_id: string
          created_at: string
          id: string
          is_read: boolean
          sender_id: string
        }
        Insert: {
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_id: string
        }
        Update: {
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          is_read?: boolean
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      cities: {
        Row: {
          active: boolean
          center_lat: number
          center_lng: number
          created_at: string
          free_delivery_enabled: boolean
          id: string
          is_pre_launch: boolean
          launch_commission_days: number
          launch_commission_rate: number | null
          launch_commission_until: string | null
          name: string
          province: string
          service_radius_km: number
          slug: string
          wheel_enabled: boolean
        }
        Insert: {
          active?: boolean
          center_lat: number
          center_lng: number
          created_at?: string
          free_delivery_enabled?: boolean
          id?: string
          is_pre_launch?: boolean
          launch_commission_days?: number
          launch_commission_rate?: number | null
          launch_commission_until?: string | null
          name: string
          province?: string
          service_radius_km?: number
          slug: string
          wheel_enabled?: boolean
        }
        Update: {
          active?: boolean
          center_lat?: number
          center_lng?: number
          created_at?: string
          free_delivery_enabled?: boolean
          id?: string
          is_pre_launch?: boolean
          launch_commission_days?: number
          launch_commission_rate?: number | null
          launch_commission_until?: string | null
          name?: string
          province?: string
          service_radius_km?: number
          slug?: string
          wheel_enabled?: boolean
        }
        Relationships: []
      }
      city_waitlist: {
        Row: {
          city_id: string
          created_at: string
          email: string | null
          full_name: string
          id: string
          notified_at: string | null
          phone: string
        }
        Insert: {
          city_id: string
          created_at?: string
          email?: string | null
          full_name: string
          id?: string
          notified_at?: string | null
          phone: string
        }
        Update: {
          city_id?: string
          created_at?: string
          email?: string | null
          full_name?: string
          id?: string
          notified_at?: string | null
          phone?: string
        }
        Relationships: [
          {
            foreignKeyName: "city_waitlist_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
        ]
      }
      coupon_usages: {
        Row: {
          coupon_id: string
          created_at: string
          discount_applied: number
          id: string
          order_id: string
          user_id: string
        }
        Insert: {
          coupon_id: string
          created_at?: string
          discount_applied: number
          id?: string
          order_id: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          discount_applied?: number
          id?: string
          order_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "coupon_usages_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_usages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coupon_usages_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coupons: {
        Row: {
          business_id: string | null
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          max_discount: number | null
          max_uses: number | null
          max_uses_per_user: number | null
          min_order_amount: number | null
          type: Database["public"]["Enums"]["coupon_type"]
          uses_count: number
          valid_from: string
          valid_until: string | null
          value: number
        }
        Insert: {
          business_id?: string | null
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number | null
          max_uses?: number | null
          max_uses_per_user?: number | null
          min_order_amount?: number | null
          type: Database["public"]["Enums"]["coupon_type"]
          uses_count?: number
          valid_from?: string
          valid_until?: string | null
          value: number
        }
        Update: {
          business_id?: string | null
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_active?: boolean
          max_discount?: number | null
          max_uses?: number | null
          max_uses_per_user?: number | null
          min_order_amount?: number | null
          type?: Database["public"]["Enums"]["coupon_type"]
          uses_count?: number
          valid_from?: string
          valid_until?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "coupons_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "coupons_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "coupons_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      favorites: {
        Row: {
          business_id: string
          created_at: string
          user_id: string
        }
        Insert: {
          business_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          business_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "favorites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "favorites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "favorites_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      fcm_tokens: {
        Row: {
          created_at: string
          id: string
          last_used_at: string
          platform: string
          token: string
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string
          platform?: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      fleets: {
        Row: {
          active: boolean
          city_id: string | null
          company_share_pct: number
          created_at: string
          id: string
          name: string
          owner_email: string | null
          owner_user_id: string | null
          slug: string
        }
        Insert: {
          active?: boolean
          city_id?: string | null
          company_share_pct?: number
          created_at?: string
          id?: string
          name: string
          owner_email?: string | null
          owner_user_id?: string | null
          slug: string
        }
        Update: {
          active?: boolean
          city_id?: string | null
          company_share_pct?: number
          created_at?: string
          id?: string
          name?: string
          owner_email?: string | null
          owner_user_id?: string | null
          slug?: string
        }
        Relationships: [
          {
            foreignKeyName: "fleets_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fleets_owner_user_id_fkey"
            columns: ["owner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_points: {
        Row: {
          created_at: string
          delta: number
          detalle: string | null
          id: string
          motivo: string
          order_id: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          delta: number
          detalle?: string | null
          id?: string
          motivo: string
          order_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          detalle?: string | null
          id?: string
          motivo?: string
          order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_points_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_points_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_redemptions: {
        Row: {
          coupon_id: string | null
          created_at: string
          id: string
          puntos: number
          reward_id: string
          user_id: string
        }
        Insert: {
          coupon_id?: string | null
          created_at?: string
          id?: string
          puntos: number
          reward_id: string
          user_id: string
        }
        Update: {
          coupon_id?: string | null
          created_at?: string
          id?: string
          puntos?: number
          reward_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_redemptions_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_redemptions_reward_id_fkey"
            columns: ["reward_id"]
            isOneToOne: false
            referencedRelation: "loyalty_rewards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loyalty_redemptions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      loyalty_rewards: {
        Row: {
          business_id: string | null
          created_at: string
          descripcion: string | null
          id: string
          is_active: boolean
          min_order_amount: number | null
          nombre: string
          puntos: number
          stock: number | null
          tipo: string
          valor: number | null
        }
        Insert: {
          business_id?: string | null
          created_at?: string
          descripcion?: string | null
          id?: string
          is_active?: boolean
          min_order_amount?: number | null
          nombre: string
          puntos: number
          stock?: number | null
          tipo: string
          valor?: number | null
        }
        Update: {
          business_id?: string | null
          created_at?: string
          descripcion?: string | null
          id?: string
          is_active?: boolean
          min_order_amount?: number | null
          nombre?: string
          puntos?: number
          stock?: number | null
          tipo?: string
          valor?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "loyalty_rewards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "loyalty_rewards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "loyalty_rewards_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          base_subtotal: number
          base_unit_price: number
          created_at: string
          id: string
          notes: string | null
          order_id: string
          product_id: string | null
          product_image_url: string | null
          product_name: string
          quantity: number
          selected_options: Json | null
          subtotal: number
          unit_price: number
        }
        Insert: {
          base_subtotal: number
          base_unit_price: number
          created_at?: string
          id?: string
          notes?: string | null
          order_id: string
          product_id?: string | null
          product_image_url?: string | null
          product_name: string
          quantity: number
          selected_options?: Json | null
          subtotal: number
          unit_price: number
        }
        Update: {
          base_subtotal?: number
          base_unit_price?: number
          created_at?: string
          id?: string
          notes?: string | null
          order_id?: string
          product_id?: string | null
          product_image_url?: string | null
          product_name?: string
          quantity?: number
          selected_options?: Json | null
          subtotal?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          base_subtotal: number
          business_coupon_reimbursed_at?: string | null
          business_coupon_reimbursement?: number
          business_id: string
          business_payout: number
          cancelled_at?: string | null
          cash_change_for?: number | null
          cash_service_fee?: number
          commission_amount: number
          commission_debt_recovered?: number
          commission_debtor?: string
          coupon_id?: string | null
          created_at?: string
          customer_id: string
          customer_notes?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online?: boolean
          delivery_fee: number
          discount?: number
          discount_by_business?: boolean
          distance_km?: number | null
          external_delivery?: boolean
          external_delivery_assigned_at?: string | null
          external_delivery_by?: string | null
          external_delivery_cost?: number | null
          external_delivery_name?: string | null
          external_delivery_note?: string | null
          external_delivery_phone?: string | null
          extra_prep_minutes?: number
          guest_token?: string
          id?: string
          is_scheduled?: boolean
          last_offered_at?: string | null
          markup_amount?: number
          mercadopago_payment_id?: string | null
          mp_preference_id?: string | null
          order_number?: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pending_business_at?: string | null
          picked_up_at?: string | null
          ready_at?: string | null
          refund_failed_at?: string | null
          refund_failure_reason?: string | null
          rejected_by?: string | null
          rejected_by_name?: string | null
          rejection_reason?: string | null
          rider_arrived_at_business_at?: string | null
          rider_id?: string | null
          rider_payout_delivery_fee?: number
          scheduled_for?: string | null
          stale_alerted_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          base_subtotal?: number
          business_coupon_reimbursed_at?: string | null
          business_coupon_reimbursement?: number
          business_id?: string
          business_payout?: number
          cancelled_at?: string | null
          cash_change_for?: number | null
          cash_service_fee?: number
          commission_amount?: number
          commission_debt_recovered?: number
          commission_debtor?: string
          coupon_id?: string | null
          created_at?: string
          customer_id?: string
          customer_notes?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivery_address_id?: string
          delivery_address_snapshot?: Json
          delivery_charged_online?: boolean
          delivery_fee?: number
          discount?: number
          discount_by_business?: boolean
          distance_km?: number | null
          external_delivery?: boolean
          external_delivery_assigned_at?: string | null
          external_delivery_by?: string | null
          external_delivery_cost?: number | null
          external_delivery_name?: string | null
          external_delivery_note?: string | null
          external_delivery_phone?: string | null
          extra_prep_minutes?: number
          guest_token?: string
          id?: string
          is_scheduled?: boolean
          last_offered_at?: string | null
          markup_amount?: number
          mercadopago_payment_id?: string | null
          mp_preference_id?: string | null
          order_number?: number
          payment_method?: Database["public"]["Enums"]["payment_method"]
          payment_status?: Database["public"]["Enums"]["payment_status"]
          pending_business_at?: string | null
          picked_up_at?: string | null
          ready_at?: string | null
          refund_failed_at?: string | null
          refund_failure_reason?: string | null
          rejected_by?: string | null
          rejected_by_name?: string | null
          rejection_reason?: string | null
          rider_arrived_at_business_at?: string | null
          rider_id?: string | null
          rider_payout_delivery_fee?: number
          scheduled_for?: string | null
          stale_alerted_at?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "orders_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_delivery_address_id_fkey"
            columns: ["delivery_address_id"]
            isOneToOne: false
            referencedRelation: "addresses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rejected_by_fkey"
            columns: ["rejected_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "orders_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_payout_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "orders_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      piki_cron_config: {
        Row: {
          key: string
          value: string
        }
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "platform_settings_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          business_id: string
          created_at: string
          display_order: number
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          business_id: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "product_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "product_categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      product_option_group_links: {
        Row: {
          display_order: number
          group_id: string
          id: string
          max_select: number
          min_select: number
          product_id: string
        }
        Insert: {
          display_order?: number
          group_id: string
          id?: string
          max_select?: number
          min_select?: number
          product_id: string
        }
        Update: {
          display_order?: number
          group_id?: string
          id?: string
          max_select?: number
          min_select?: number
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_option_group_links_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "product_option_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_option_group_links_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_option_groups: {
        Row: {
          business_id: string
          created_at: string
          display_order: number
          id: string
          name: string
        }
        Insert: {
          business_id: string
          created_at?: string
          display_order?: number
          id?: string
          name: string
        }
        Update: {
          business_id?: string
          created_at?: string
          display_order?: number
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_option_groups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "product_option_groups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "product_option_groups_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      product_options: {
        Row: {
          base_price_delta: number
          created_at: string
          display_order: number
          group_id: string
          id: string
          is_available: boolean
          name: string
          price_delta: number
        }
        Insert: {
          base_price_delta: number
          created_at?: string
          display_order?: number
          group_id: string
          id?: string
          is_available?: boolean
          name: string
          price_delta?: number
        }
        Update: {
          base_price_delta?: number
          created_at?: string
          display_order?: number
          group_id?: string
          id?: string
          is_available?: boolean
          name?: string
          price_delta?: number
        }
        Relationships: [
          {
            foreignKeyName: "product_options_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "product_option_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          base_compare_at_price: number | null
          base_price: number
          business_id: string
          compare_at_price: number | null
          created_at: string
          description: string | null
          display_order: number
          id: string
          image_thumb_url: string | null
          image_url: string | null
          is_available: boolean
          name: string
          price: number
          product_category_id: string | null
          updated_at: string
        }
        Insert: {
          base_compare_at_price?: number | null
          base_price: number
          business_id: string
          compare_at_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_thumb_url?: string | null
          image_url?: string | null
          is_available?: boolean
          name: string
          price: number
          product_category_id?: string | null
          updated_at?: string
        }
        Update: {
          base_compare_at_price?: number | null
          base_price?: number
          business_id?: string
          compare_at_price?: number | null
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_thumb_url?: string | null
          image_url?: string | null
          is_available?: boolean
          name?: string
          price?: number
          product_category_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_product_category_id_fkey"
            columns: ["product_category_id"]
            isOneToOne: false
            referencedRelation: "product_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          deletion_requested_at: string | null
          early_access: boolean
          full_name: string
          id: string
          phone: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          early_access?: boolean
          full_name: string
          id: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          deletion_requested_at?: string | null
          early_access?: boolean
          full_name?: string
          id?: string
          phone?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
        }
        Relationships: []
      }
      promo_pushes: {
        Row: {
          is_active: boolean
          mensaje: string
          slot: string
          titulo: string
          ultima_vez: string | null
          url: string
        }
        Insert: {
          is_active?: boolean
          mensaje: string
          slot: string
          titulo: string
          ultima_vez?: string | null
          url?: string
        }
        Update: {
          is_active?: boolean
          mensaje?: string
          slot?: string
          titulo?: string
          ultima_vez?: string | null
          url?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          window_start: string
        }
        Insert: {
          count?: number
          key: string
          window_start?: string
        }
        Update: {
          count?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          business_comment: string | null
          business_id: string
          business_stars: number | null
          created_at: string
          customer_id: string
          id: string
          order_id: string
          rider_comment: string | null
          rider_customer_comment: string | null
          rider_customer_thumbs_up: boolean | null
          rider_id: string | null
          rider_stars: number | null
        }
        Insert: {
          business_comment?: string | null
          business_id: string
          business_stars?: number | null
          created_at?: string
          customer_id: string
          id?: string
          order_id: string
          rider_comment?: string | null
          rider_customer_comment?: string | null
          rider_customer_thumbs_up?: boolean | null
          rider_id?: string | null
          rider_stars?: number | null
        }
        Update: {
          business_comment?: string | null
          business_id?: string
          business_stars?: number | null
          created_at?: string
          customer_id?: string
          id?: string
          order_id?: string
          rider_comment?: string | null
          rider_customer_comment?: string | null
          rider_customer_thumbs_up?: boolean | null
          rider_id?: string | null
          rider_stars?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ratings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_balances"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ratings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "business_settlements_summary"
            referencedColumns: ["business_id"]
          },
          {
            foreignKeyName: "ratings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "ratings_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_payout_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "ratings_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_deposits: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
          rider_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          rider_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          rider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_deposits_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_deposits_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "rider_deposits_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_payout_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "rider_deposits_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_payouts: {
        Row: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
          rider_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          rider_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          notes?: string | null
          paid_at?: string
          recorded_by?: string | null
          reference?: string | null
          rider_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rider_payouts_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rider_payouts_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "rider_payouts_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "rider_payout_balances"
            referencedColumns: ["rider_id"]
          },
          {
            foreignKeyName: "rider_payouts_rider_id_fkey"
            columns: ["rider_id"]
            isOneToOne: false
            referencedRelation: "riders"
            referencedColumns: ["id"]
          },
        ]
      }
      riders: {
        Row: {
          availability: Database["public"]["Enums"]["rider_availability"]
          city_id: string | null
          created_at: string
          current_location: unknown
          dni: string
          dni_back_url: string | null
          dni_front_url: string | null
          fleet_id: string | null
          id: string
          last_location_update: string | null
          last_seen_at: string | null
          license_url: string | null
          payout_alias: string | null
          payout_cbu: string | null
          payout_holder: string | null
          rating_avg: number | null
          rating_count: number
          reactivation_requested_at: string | null
          status: Database["public"]["Enums"]["rider_status"]
          suspended_at: string | null
          suspended_reason: string | null
          total_deliveries: number
          updated_at: string
          user_id: string
          vehicle_photo_url: string | null
          vehicle_plate: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        Insert: {
          availability?: Database["public"]["Enums"]["rider_availability"]
          city_id?: string | null
          created_at?: string
          current_location?: unknown
          dni: string
          dni_back_url?: string | null
          dni_front_url?: string | null
          fleet_id?: string | null
          id?: string
          last_location_update?: string | null
          last_seen_at?: string | null
          license_url?: string | null
          payout_alias?: string | null
          payout_cbu?: string | null
          payout_holder?: string | null
          rating_avg?: number | null
          rating_count?: number
          reactivation_requested_at?: string | null
          status?: Database["public"]["Enums"]["rider_status"]
          suspended_at?: string | null
          suspended_reason?: string | null
          total_deliveries?: number
          updated_at?: string
          user_id: string
          vehicle_photo_url?: string | null
          vehicle_plate?: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        Update: {
          availability?: Database["public"]["Enums"]["rider_availability"]
          city_id?: string | null
          created_at?: string
          current_location?: unknown
          dni?: string
          dni_back_url?: string | null
          dni_front_url?: string | null
          fleet_id?: string | null
          id?: string
          last_location_update?: string | null
          last_seen_at?: string | null
          license_url?: string | null
          payout_alias?: string | null
          payout_cbu?: string | null
          payout_holder?: string | null
          rating_avg?: number | null
          rating_count?: number
          reactivation_requested_at?: string | null
          status?: Database["public"]["Enums"]["rider_status"]
          suspended_at?: string | null
          suspended_reason?: string | null
          total_deliveries?: number
          updated_at?: string
          user_id?: string
          vehicle_photo_url?: string | null
          vehicle_plate?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"]
        }
        Relationships: [
          {
            foreignKeyName: "riders_city_id_fkey"
            columns: ["city_id"]
            isOneToOne: false
            referencedRelation: "cities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "riders_fleet_id_fkey"
            columns: ["fleet_id"]
            isOneToOne: false
            referencedRelation: "fleets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "riders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      spatial_ref_sys: {
        Row: {
          auth_name: string | null
          auth_srid: number | null
          proj4text: string | null
          srid: number
          srtext: string | null
        }
        Insert: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid: number
          srtext?: string | null
        }
        Update: {
          auth_name?: string | null
          auth_srid?: number | null
          proj4text?: string | null
          srid?: number
          srtext?: string | null
        }
        Relationships: []
      }
      wheel_spins: {
        Row: {
          coupon_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["wheel_kind"]
          order_id: string | null
          prize_label: string
          user_id: string
        }
        Insert: {
          coupon_id: string
          created_at?: string
          id?: string
          kind: Database["public"]["Enums"]["wheel_kind"]
          order_id?: string | null
          prize_label: string
          user_id: string
        }
        Update: {
          coupon_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["wheel_kind"]
          order_id?: string | null
          prize_label?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wheel_spins_coupon_id_fkey"
            columns: ["coupon_id"]
            isOneToOne: false
            referencedRelation: "coupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wheel_spins_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "wheel_spins_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      business_balances: {
        Row: {
          balance: number | null
          business_id: string | null
          business_name: string | null
          commission_owed: number | null
          deposited: number | null
          recovered_via_mp: number | null
          slug: string | null
        }
        Relationships: []
      }
      business_settlements_summary: {
        Row: {
          business_id: string | null
          business_name: string | null
          delivered_count_lifetime: number | null
          slug: string | null
          total_settled_lifetime: number | null
          total_settled_month: number | null
          total_settled_today: number | null
        }
        Relationships: []
      }
      geography_columns: {
        Row: {
          coord_dimension: number | null
          f_geography_column: unknown
          f_table_catalog: unknown
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Relationships: []
      }
      geometry_columns: {
        Row: {
          coord_dimension: number | null
          f_geometry_column: unknown
          f_table_catalog: string | null
          f_table_name: unknown
          f_table_schema: unknown
          srid: number | null
          type: string | null
        }
        Insert: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Update: {
          coord_dimension?: number | null
          f_geometry_column?: unknown
          f_table_catalog?: string | null
          f_table_name?: unknown
          f_table_schema?: unknown
          srid?: number | null
          type?: string | null
        }
        Relationships: []
      }
      rider_balances: {
        Row: {
          balance: number | null
          commission_owed: number | null
          deposited: number | null
          rider_id: string | null
          user_id: string | null
        }
        Insert: {
          balance?: never
          commission_owed?: never
          deposited?: never
          rider_id?: string | null
          user_id?: string | null
        }
        Update: {
          balance?: never
          commission_owed?: never
          deposited?: never
          rider_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      rider_payout_balances: {
        Row: {
          balance: number | null
          earned: number | null
          paid: number | null
          rider_id: string | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "riders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      _postgis_deprecate: {
        Args: { newname: string; oldname: string; version: string }
        Returns: undefined
      }
      _postgis_index_extent: {
        Args: { col: string; tbl: unknown }
        Returns: unknown
      }
      _postgis_pgsql_version: { Args: never; Returns: string }
      _postgis_scripts_pgsql_version: { Args: never; Returns: string }
      _postgis_selectivity: {
        Args: { att_name: string; geom: unknown; mode?: string; tbl: unknown }
        Returns: number
      }
      _postgis_stats: {
        Args: { ""?: string; att_name: string; tbl: unknown }
        Returns: string
      }
      _st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_crosses: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      _st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      _st_intersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      _st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      _st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      _st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_sortablehash: { Args: { geom: unknown }; Returns: number }
      _st_touches: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      _st_voronoi: {
        Args: {
          clip?: unknown
          g1: unknown
          return_polygons?: boolean
          tolerance?: number
        }
        Returns: unknown
      }
      _st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      addauth: { Args: { "": string }; Returns: boolean }
      addgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              new_dim: number
              new_srid_in: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              schema_name: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              new_dim: number
              new_srid: number
              new_type: string
              table_name: string
              use_typmod?: boolean
            }
            Returns: string
          }
      admin_cancel_order: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_create_business_for_user:
        | {
            Args: {
              p_category_slug: string
              p_description?: string
              p_full_name: string
              p_name: string
              p_neighborhood?: string
              p_number?: string
              p_owner_id: string
              p_phone: string
              p_street: string
            }
            Returns: string
          }
        | {
            Args: {
              p_category_slug: string
              p_city_slug?: string
              p_description?: string
              p_full_name: string
              p_name: string
              p_neighborhood?: string
              p_number?: string
              p_owner_id: string
              p_phone: string
              p_street: string
            }
            Returns: string
          }
      admin_delete_coupon: { Args: { p_id: string }; Returns: undefined }
      admin_extend_business_bonus: {
        Args: { p_business_id: string; p_new_until: string }
        Returns: {
          accepts_cash: boolean
          accepts_scheduled: boolean
          admin_paused: boolean
          avg_prep_time_minutes: number | null
          category_id: string
          city: string
          city_id: string | null
          commission_rate: number
          commission_rate_bonus: number
          commission_rate_bonus_until: string | null
          cover_url: string | null
          created_at: string
          cuit: string | null
          delivery_radius_km: number | null
          description: string | null
          dni_responsable_url: string | null
          email: string | null
          entrega_desde: string | null
          id: string
          is_open_now: boolean
          location: unknown
          logo_url: string | null
          min_order_amount: number | null
          mp_access_token: string | null
          mp_refresh_token: string | null
          mp_token_expires_at: string | null
          mp_user_id: number | null
          name: string
          neighborhood: string | null
          number: string | null
          owner_id: string
          phone: string
          pricing_model: string
          rating_avg: number | null
          rating_count: number
          return_policy: string | null
          settles_via_platform: boolean
          slug: string
          solo_encargo: boolean
          sort_order: number | null
          status: Database["public"]["Enums"]["business_status"]
          street: string
          temporarily_closed: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_get_user_email: { Args: { p_user_id: string }; Returns: string }
      admin_register_business_deposit: {
        Args: {
          p_amount: number
          p_business_id: string
          p_notes?: string
          p_paid_at?: string
          p_reference?: string
        }
        Returns: {
          amount: number
          business_id: string
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
        }
        SetofOptions: {
          from: "*"
          to: "business_deposits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_register_rider_deposit: {
        Args: {
          p_amount: number
          p_notes?: string
          p_paid_at?: string
          p_reference?: string
          p_rider_id: string
        }
        Returns: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
          rider_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rider_deposits"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_register_rider_payout: {
        Args: {
          p_amount: number
          p_notes?: string
          p_paid_at?: string
          p_reference?: string
          p_rider_id: string
        }
        Returns: {
          amount: number
          created_at: string
          id: string
          notes: string | null
          paid_at: string
          recorded_by: string | null
          reference: string | null
          rider_id: string
        }
        SetofOptions: {
          from: "*"
          to: "rider_payouts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_release_order_rider: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_business_status: {
        Args: {
          p_id: string
          p_status: Database["public"]["Enums"]["business_status"]
        }
        Returns: {
          accepts_cash: boolean
          accepts_scheduled: boolean
          admin_paused: boolean
          avg_prep_time_minutes: number | null
          category_id: string
          city: string
          city_id: string | null
          commission_rate: number
          commission_rate_bonus: number
          commission_rate_bonus_until: string | null
          cover_url: string | null
          created_at: string
          cuit: string | null
          delivery_radius_km: number | null
          description: string | null
          dni_responsable_url: string | null
          email: string | null
          entrega_desde: string | null
          id: string
          is_open_now: boolean
          location: unknown
          logo_url: string | null
          min_order_amount: number | null
          mp_access_token: string | null
          mp_refresh_token: string | null
          mp_token_expires_at: string | null
          mp_user_id: number | null
          name: string
          neighborhood: string | null
          number: string | null
          owner_id: string
          phone: string
          pricing_model: string
          rating_avg: number | null
          rating_count: number
          return_policy: string | null
          settles_via_platform: boolean
          slug: string
          solo_encargo: boolean
          sort_order: number | null
          status: Database["public"]["Enums"]["business_status"]
          street: string
          temporarily_closed: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "businesses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_set_rider_status: {
        Args: {
          p_id: string
          p_status: Database["public"]["Enums"]["rider_status"]
        }
        Returns: {
          availability: Database["public"]["Enums"]["rider_availability"]
          city_id: string | null
          created_at: string
          current_location: unknown
          dni: string
          dni_back_url: string | null
          dni_front_url: string | null
          fleet_id: string | null
          id: string
          last_location_update: string | null
          last_seen_at: string | null
          license_url: string | null
          payout_alias: string | null
          payout_cbu: string | null
          payout_holder: string | null
          rating_avg: number | null
          rating_count: number
          reactivation_requested_at: string | null
          status: Database["public"]["Enums"]["rider_status"]
          suspended_at: string | null
          suspended_reason: string | null
          total_deliveries: number
          updated_at: string
          user_id: string
          vehicle_photo_url: string | null
          vehicle_plate: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        SetofOptions: {
          from: "*"
          to: "riders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_upsert_coupon: {
        Args: {
          p_code: string
          p_description: string
          p_id?: string
          p_is_active?: boolean
          p_max_discount?: number
          p_max_uses?: number
          p_max_uses_per_user?: number
          p_min_order_amount?: number
          p_type: Database["public"]["Enums"]["coupon_type"]
          p_valid_from?: string
          p_valid_until?: string
          p_value: number
        }
        Returns: {
          business_id: string | null
          code: string
          created_at: string
          description: string | null
          id: string
          is_active: boolean
          max_discount: number | null
          max_uses: number | null
          max_uses_per_user: number | null
          min_order_amount: number | null
          type: Database["public"]["Enums"]["coupon_type"]
          uses_count: number
          valid_from: string
          valid_until: string | null
          value: number
        }
        SetofOptions: {
          from: "*"
          to: "coupons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_business_operator: {
        Args: { p_order_id: string }
        Returns: undefined
      }
      business_accept_order: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_assign_external_rider: {
        Args: {
          p_cost?: number
          p_name?: string
          p_order_id: string
          p_phone?: string
        }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_bulk_update_prices: {
        Args: {
          p_business_id: string
          p_category_id?: string
          p_percent?: number
          p_round_to?: number
        }
        Returns: number
      }
      business_cash_blocked: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      business_clear_external_rider: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_delete_coupon: {
        Args: { p_business_id: string; p_id: string }
        Returns: undefined
      }
      business_extend_prep_time: {
        Args: { p_extra_minutes: number; p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_is_debt_blocked: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      business_mark_delivered: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_mark_external_picked_up: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_mark_ready: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_recoverable_debt: {
        Args: { p_business_id: string; p_exclude_order_id?: string }
        Returns: number
      }
      business_reject_order: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_request_rider: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_top_products: {
        Args: { p_business_id: string; p_days?: number }
        Returns: {
          product_name: string
          revenue: number
          units: number
        }[]
      }
      business_update_external_rider_cost: {
        Args: { p_cost: number; p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      business_upsert_coupon: {
        Args: {
          p_business_id: string
          p_code: string
          p_description: string
          p_id?: string
          p_is_active?: boolean
          p_max_uses?: number
          p_max_uses_per_user?: number
          p_min_order_amount?: number
          p_type: Database["public"]["Enums"]["coupon_type"]
          p_valid_until?: string
          p_value: number
        }
        Returns: string
      }
      calc_delivery_fee: { Args: { distance_km: number }; Returns: number }
      cambiar_modelo_de_cobro: {
        Args: { p_business_id: string; p_modelo: string }
        Returns: undefined
      }
      cancel_stale_pending_orders: { Args: never; Returns: number }
      canjear_codigo_equipo: {
        Args: { p_code: string }
        Returns: {
          business_id: string
          business_name: string
          business_slug: string
          mensaje: string
          ok: boolean
        }[]
      }
      canjear_premio: { Args: { p_reward_id: string }; Returns: Json }
      catalogo_de_premios: {
        Args: never
        Returns: {
          comercio_nombre: string
          comercio_slug: string
          descripcion: string
          id: string
          me_alcanza: boolean
          min_order_amount: number
          nombre: string
          puntos: number
          stock: number
          tipo: string
          valor: number
        }[]
      }
      check_rate_limit: {
        Args: { p_key: string; p_max: number; p_window_seconds: number }
        Returns: boolean
      }
      city_waitlist_signup: {
        Args: {
          p_city_slug: string
          p_email?: string
          p_full_name: string
          p_phone: string
        }
        Returns: undefined
      }
      comercio_abrir_cerrar: {
        Args: { p_abierto: boolean; p_business_id: string }
        Returns: {
          is_open_now: boolean
          temporarily_closed: boolean
        }[]
      }
      en_cierre_nocturno: {
        Args: { p_at?: string }
        Returns: boolean
      }
      compute_order_item_options: {
        Args: {
          p_business_id: string
          p_option_ids: Json
          p_product_id: string
        }
        Returns: Json
      }
      crear_codigo_equipo: { Args: { p_business_id: string }; Returns: string }
      crear_grupo_de_opciones: {
        Args: { p_business_id: string; p_nombre: string; p_opciones: Json }
        Returns: string
      }
      create_order: {
        Args: {
          p_address_id?: string
          p_business_id: string
          p_cash_change_for?: number
          p_coupon_code?: string
          p_customer_notes?: string
          p_items: Json
          p_new_address?: Json
          p_payment_method: Database["public"]["Enums"]["payment_method"]
          p_scheduled_for?: string
        }
        Returns: string
      }
      create_rating: {
        Args: {
          p_business_comment?: string
          p_business_stars: number
          p_order_id: string
          p_rider_comment?: string
          p_rider_stars?: number
        }
        Returns: string
      }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      customer_cancel_order: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      disablelongtransactions: { Args: never; Returns: string }
      dropgeometrycolumn:
        | {
            Args: {
              catalog_name: string
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | {
            Args: {
              column_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { column_name: string; table_name: string }; Returns: string }
      dropgeometrytable:
        | {
            Args: {
              catalog_name: string
              schema_name: string
              table_name: string
            }
            Returns: string
          }
        | { Args: { schema_name: string; table_name: string }; Returns: string }
        | { Args: { table_name: string }; Returns: string }
      effective_commission_rate: {
        Args: { p_business: Database["public"]["Tables"]["businesses"]["Row"] }
        Returns: number
      }
      enablelongtransactions: { Args: never; Returns: string }
      enviar_promo_diaria: { Args: { p_slot: string }; Returns: number }
      equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      es_dueno_comercio: { Args: { p_business_id: string }; Returns: boolean }
      es_usuario_anonimo: { Args: { p_user: string }; Returns: boolean }
      fleet_deliveries: {
        Args: { p_fleet_id: string; p_limit?: number }
        Returns: {
          business_name: string
          created_at: string
          delivered_at: string
          delivery_fee: number
          order_number: number
          rider_name: string
          status: Database["public"]["Enums"]["order_status"]
        }[]
      }
      fleet_riders: {
        Args: { p_fleet_id: string }
        Returns: {
          availability: Database["public"]["Enums"]["rider_availability"]
          envios_mes: number
          last_seen_at: string
          nombre: string
          rating_avg: number
          rider_id: string
          status: Database["public"]["Enums"]["rider_status"]
          total_deliveries: number
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
          viajes_mes: number
        }[]
      }
      fleet_stats: {
        Args: { p_agrupar?: string; p_fleet_id: string }
        Returns: {
          periodo: string
          total_envios: number
          viajes: number
        }[]
      }
      free_delivery_customer_fee: { Args: { p_fee: number }; Returns: number }
      geog_lat: { Args: { g: unknown }; Returns: number }
      geog_lng: { Args: { g: unknown }; Returns: number }
      geometry: { Args: { "": string }; Returns: unknown }
      geometry_above: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_below: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_cmp: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_contained_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_contains_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_distance_box: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_distance_centroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      geometry_eq: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_ge: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_gt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_le: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_left: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_lt: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overabove: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overbelow: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overlaps_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overleft: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_overright: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_right: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_same_3d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geometry_within: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      geomfromewkt: { Args: { "": string }; Returns: unknown }
      get_business_location: { Args: { p_business_id: string }; Returns: Json }
      get_or_create_order_chat: {
        Args: { p_order_id: string }
        Returns: string
      }
      get_or_create_support_chat: { Args: never; Returns: string }
      get_order_map_data: { Args: { p_order_id: string }; Returns: Json }
      get_order_rider_location: {
        Args: { p_order_id: string }
        Returns: {
          lat: number
          lng: number
          updated_at: string
        }[]
      }
      gettransactionid: { Args: never; Returns: unknown }
      is_admin: { Args: never; Returns: boolean }
      is_free_delivery_now: {
        Args: { p_business_id: string; p_subtotal?: number }
        Returns: boolean
      }
      is_free_delivery_promo_active: { Args: never; Returns: boolean }
      is_within_business_hours: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      is_within_business_hours_at: {
        Args: { p_at: string; p_business_id: string }
        Returns: boolean
      }
      longtransactionsenabled: { Args: never; Returns: boolean }
      mark_stale_riders_offline: { Args: never; Returns: number }
      mi_saldo_de_puntos: { Args: never; Returns: number }
      mis_movimientos_de_puntos: {
        Args: never
        Returns: {
          created_at: string
          delta: number
          detalle: string
          motivo: string
        }[]
      }
      my_addresses: {
        Args: never
        Returns: {
          apartment: string
          at_center: boolean
          id: string
          is_default: boolean
          label: string
          lat: number
          lng: number
          neighborhood: string
          number: string
          reference: string
          street: string
        }[]
      }
      my_coupons: {
        Args: never
        Returns: {
          code: string
          description: string
          max_discount: number
          min_order_amount: number
          type: Database["public"]["Enums"]["coupon_type"]
          valid_until: string
          value: number
        }[]
      }
      my_role: {
        Args: never
        Returns: Database["public"]["Enums"]["user_role"]
      }
      nombres_del_equipo: {
        Args: { p_business_id: string }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      phone_is_taken: { Args: { p_phone: string }; Returns: boolean }
      populate_geometry_columns:
        | { Args: { tbl_oid: unknown; use_typmod?: boolean }; Returns: number }
        | { Args: { use_typmod?: boolean }; Returns: string }
      postgis_constraint_dims: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_srid: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: number
      }
      postgis_constraint_type: {
        Args: { geomcolumn: string; geomschema: string; geomtable: string }
        Returns: string
      }
      postgis_extensions_upgrade: { Args: never; Returns: string }
      postgis_full_version: { Args: never; Returns: string }
      postgis_geos_version: { Args: never; Returns: string }
      postgis_lib_build_date: { Args: never; Returns: string }
      postgis_lib_revision: { Args: never; Returns: string }
      postgis_lib_version: { Args: never; Returns: string }
      postgis_libjson_version: { Args: never; Returns: string }
      postgis_liblwgeom_version: { Args: never; Returns: string }
      postgis_libprotobuf_version: { Args: never; Returns: string }
      postgis_libxml_version: { Args: never; Returns: string }
      postgis_proj_version: { Args: never; Returns: string }
      postgis_scripts_build_date: { Args: never; Returns: string }
      postgis_scripts_installed: { Args: never; Returns: string }
      postgis_scripts_released: { Args: never; Returns: string }
      postgis_svn_version: { Args: never; Returns: string }
      postgis_type_name: {
        Args: {
          coord_dimension: number
          geomname: string
          use_new_name?: boolean
        }
        Returns: string
      }
      postgis_version: { Args: never; Returns: string }
      postgis_wagyu_version: { Args: never; Returns: string }
      precio_para_cliente: {
        Args: { p_base: number; p_modelo: string }
        Returns: number
      }
      puede_operar_comercio: {
        Args: { p_business_id: string }
        Returns: boolean
      }
      quote_delivery: {
        Args: {
          p_address_id?: string
          p_business_id: string
          p_lat?: number
          p_lng?: number
          p_subtotal?: number
        }
        Returns: Json
      }
      recompute_businesses_open_state: { Args: never; Returns: number }
      register_as_business:
        | {
            Args: {
              p_category_slug: string
              p_description?: string
              p_lat?: number
              p_lng?: number
              p_name: string
              p_neighborhood?: string
              p_number?: string
              p_phone: string
              p_street: string
            }
            Returns: {
              accepts_cash: boolean
              accepts_scheduled: boolean
              admin_paused: boolean
              avg_prep_time_minutes: number | null
              category_id: string
              city: string
              city_id: string | null
              commission_rate: number
              commission_rate_bonus: number
              commission_rate_bonus_until: string | null
              cover_url: string | null
              created_at: string
              cuit: string | null
              delivery_radius_km: number | null
              description: string | null
              dni_responsable_url: string | null
              email: string | null
              entrega_desde: string | null
              id: string
              is_open_now: boolean
              location: unknown
              logo_url: string | null
              min_order_amount: number | null
              mp_access_token: string | null
              mp_refresh_token: string | null
              mp_token_expires_at: string | null
              mp_user_id: number | null
              name: string
              neighborhood: string | null
              number: string | null
              owner_id: string
              phone: string
              pricing_model: string
              rating_avg: number | null
              rating_count: number
              return_policy: string | null
              settles_via_platform: boolean
              slug: string
              solo_encargo: boolean
              sort_order: number | null
              status: Database["public"]["Enums"]["business_status"]
              street: string
              temporarily_closed: boolean
              updated_at: string
            }
            SetofOptions: {
              from: "*"
              to: "businesses"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_category_slug: string
              p_cuit?: string
              p_description?: string
              p_dni_responsable_url?: string
              p_lat?: number
              p_lng?: number
              p_name: string
              p_neighborhood?: string
              p_number?: string
              p_phone: string
              p_street: string
            }
            Returns: {
              accepts_cash: boolean
              accepts_scheduled: boolean
              admin_paused: boolean
              avg_prep_time_minutes: number | null
              category_id: string
              city: string
              city_id: string | null
              commission_rate: number
              commission_rate_bonus: number
              commission_rate_bonus_until: string | null
              cover_url: string | null
              created_at: string
              cuit: string | null
              delivery_radius_km: number | null
              description: string | null
              dni_responsable_url: string | null
              email: string | null
              entrega_desde: string | null
              id: string
              is_open_now: boolean
              location: unknown
              logo_url: string | null
              min_order_amount: number | null
              mp_access_token: string | null
              mp_refresh_token: string | null
              mp_token_expires_at: string | null
              mp_user_id: number | null
              name: string
              neighborhood: string | null
              number: string | null
              owner_id: string
              phone: string
              pricing_model: string
              rating_avg: number | null
              rating_count: number
              return_policy: string | null
              settles_via_platform: boolean
              slug: string
              solo_encargo: boolean
              sort_order: number | null
              status: Database["public"]["Enums"]["business_status"]
              street: string
              temporarily_closed: boolean
              updated_at: string
            }
            SetofOptions: {
              from: "*"
              to: "businesses"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_category_slug: string
              p_city_slug?: string
              p_cuit?: string
              p_description?: string
              p_dni_responsable_url?: string
              p_lat?: number
              p_lng?: number
              p_name: string
              p_neighborhood?: string
              p_number?: string
              p_phone: string
              p_street: string
            }
            Returns: {
              accepts_cash: boolean
              accepts_scheduled: boolean
              admin_paused: boolean
              avg_prep_time_minutes: number | null
              category_id: string
              city: string
              city_id: string | null
              commission_rate: number
              commission_rate_bonus: number
              commission_rate_bonus_until: string | null
              cover_url: string | null
              created_at: string
              cuit: string | null
              delivery_radius_km: number | null
              description: string | null
              dni_responsable_url: string | null
              email: string | null
              entrega_desde: string | null
              id: string
              is_open_now: boolean
              location: unknown
              logo_url: string | null
              min_order_amount: number | null
              mp_access_token: string | null
              mp_refresh_token: string | null
              mp_token_expires_at: string | null
              mp_user_id: number | null
              name: string
              neighborhood: string | null
              number: string | null
              owner_id: string
              phone: string
              pricing_model: string
              rating_avg: number | null
              rating_count: number
              return_policy: string | null
              settles_via_platform: boolean
              slug: string
              solo_encargo: boolean
              sort_order: number | null
              status: Database["public"]["Enums"]["business_status"]
              street: string
              temporarily_closed: boolean
              updated_at: string
            }
            SetofOptions: {
              from: "*"
              to: "businesses"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      register_as_rider: {
        Args: {
          p_dni: string
          p_dni_back_url?: string
          p_dni_front_url?: string
          p_fleet_slug?: string
          p_license_url?: string
          p_vehicle_photo_url?: string
          p_vehicle_plate?: string
          p_vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        Returns: {
          availability: Database["public"]["Enums"]["rider_availability"]
          city_id: string | null
          created_at: string
          current_location: unknown
          dni: string
          dni_back_url: string | null
          dni_front_url: string | null
          fleet_id: string | null
          id: string
          last_location_update: string | null
          last_seen_at: string | null
          license_url: string | null
          payout_alias: string | null
          payout_cbu: string | null
          payout_holder: string | null
          rating_avg: number | null
          rating_count: number
          reactivation_requested_at: string | null
          status: Database["public"]["Enums"]["rider_status"]
          suspended_at: string | null
          suspended_reason: string | null
          total_deliveries: number
          updated_at: string
          user_id: string
          vehicle_photo_url: string | null
          vehicle_plate: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        SetofOptions: {
          from: "*"
          to: "riders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reset_temporarily_closed: { Args: never; Returns: number }
      rider_arrived_at_business: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rider_claim_order: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rider_is_debt_blocked: { Args: { p_rider_id: string }; Returns: boolean }
      rider_mark_delivered: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rider_mark_in_transit: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rider_mark_picked_up: {
        Args: { p_order_id: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      rider_payout_for_fee: { Args: { p_fee: number }; Returns: number }
      rider_pedir_reactivacion: { Args: never; Returns: Json }
      rider_return_order: {
        Args: { p_order_id: string; p_reason?: string }
        Returns: {
          accepted_at: string | null
          base_subtotal: number
          business_coupon_reimbursed_at: string | null
          business_coupon_reimbursement: number
          business_id: string
          business_payout: number
          cancelled_at: string | null
          cash_change_for: number | null
          cash_service_fee: number
          commission_amount: number
          commission_debt_recovered: number
          commission_debtor: string
          coupon_id: string | null
          created_at: string
          customer_id: string
          customer_notes: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivery_address_id: string
          delivery_address_snapshot: Json
          delivery_charged_online: boolean
          delivery_fee: number
          discount: number
          discount_by_business: boolean
          distance_km: number | null
          external_delivery: boolean
          external_delivery_assigned_at: string | null
          external_delivery_by: string | null
          external_delivery_cost: number | null
          external_delivery_name: string | null
          external_delivery_note: string | null
          external_delivery_phone: string | null
          extra_prep_minutes: number
          guest_token: string
          id: string
          is_scheduled: boolean
          last_offered_at: string | null
          markup_amount: number
          mercadopago_payment_id: string | null
          mp_preference_id: string | null
          order_number: number
          payment_method: Database["public"]["Enums"]["payment_method"]
          payment_status: Database["public"]["Enums"]["payment_status"]
          pending_business_at: string | null
          picked_up_at: string | null
          ready_at: string | null
          refund_failed_at: string | null
          refund_failure_reason: string | null
          rejected_by: string | null
          rejected_by_name: string | null
          rejection_reason: string | null
          rider_arrived_at_business_at: string | null
          rider_id: string | null
          rider_payout_delivery_fee: number
          scheduled_for: string | null
          stale_alerted_at: string | null
          status: Database["public"]["Enums"]["order_status"]
          subtotal: number
          total: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "orders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_businesses_by_product: {
        Args: { p_query: string }
        Returns: string[]
      }
      seguir_pedido: {
        Args: { p_order: string; p_token: string }
        Returns: Json
      }
      set_business_hours: {
        Args: { p_business_id: string; p_rows: Json }
        Returns: undefined
      }
      set_product_option_groups: {
        Args: { p_links: Json; p_product_id: string }
        Returns: number
      }
      set_rider_availability: {
        Args: { p_avail: Database["public"]["Enums"]["rider_availability"] }
        Returns: {
          availability: Database["public"]["Enums"]["rider_availability"]
          city_id: string | null
          created_at: string
          current_location: unknown
          dni: string
          dni_back_url: string | null
          dni_front_url: string | null
          fleet_id: string | null
          id: string
          last_location_update: string | null
          last_seen_at: string | null
          license_url: string | null
          payout_alias: string | null
          payout_cbu: string | null
          payout_holder: string | null
          rating_avg: number | null
          rating_count: number
          reactivation_requested_at: string | null
          status: Database["public"]["Enums"]["rider_status"]
          suspended_at: string | null
          suspended_reason: string | null
          total_deliveries: number
          updated_at: string
          user_id: string
          vehicle_photo_url: string | null
          vehicle_plate: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        SetofOptions: {
          from: "*"
          to: "riders"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_3dclosestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3ddistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dintersects: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_3dlongestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmakebox: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_3dmaxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_3dshortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_addpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_angle:
        | { Args: { line1: unknown; line2: unknown }; Returns: number }
        | {
            Args: { pt1: unknown; pt2: unknown; pt3: unknown; pt4?: unknown }
            Returns: number
          }
      st_area:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_asencodedpolyline: {
        Args: { geom: unknown; nprecision?: number }
        Returns: string
      }
      st_asewkt: { Args: { "": string }; Returns: string }
      st_asgeojson:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | {
            Args: {
              geom_column?: string
              maxdecimaldigits?: number
              pretty_bool?: boolean
              r: Record<string, unknown>
            }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_asgml:
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
            }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
        | {
            Args: {
              geog: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown
              id?: string
              maxdecimaldigits?: number
              nprefix?: string
              options?: number
              version: number
            }
            Returns: string
          }
      st_askml:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; nprefix?: string }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_aslatlontext: {
        Args: { geom: unknown; tmpl?: string }
        Returns: string
      }
      st_asmarc21: { Args: { format?: string; geom: unknown }; Returns: string }
      st_asmvtgeom: {
        Args: {
          bounds: unknown
          buffer?: number
          clip_geom?: boolean
          extent?: number
          geom: unknown
        }
        Returns: unknown
      }
      st_assvg:
        | {
            Args: { geog: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | {
            Args: { geom: unknown; maxdecimaldigits?: number; rel?: number }
            Returns: string
          }
        | { Args: { "": string }; Returns: string }
      st_astext: { Args: { "": string }; Returns: string }
      st_astwkb:
        | {
            Args: {
              geom: unknown
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
        | {
            Args: {
              geom: unknown[]
              ids: number[]
              prec?: number
              prec_m?: number
              prec_z?: number
              with_boxes?: boolean
              with_sizes?: boolean
            }
            Returns: string
          }
      st_asx3d: {
        Args: { geom: unknown; maxdecimaldigits?: number; options?: number }
        Returns: string
      }
      st_azimuth:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: number }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_boundingdiagonal: {
        Args: { fits?: boolean; geom: unknown }
        Returns: unknown
      }
      st_buffer:
        | {
            Args: { geom: unknown; options?: string; radius: number }
            Returns: unknown
          }
        | {
            Args: { geom: unknown; quadsegs: number; radius: number }
            Returns: unknown
          }
      st_centroid: { Args: { "": string }; Returns: unknown }
      st_clipbybox2d: {
        Args: { box: unknown; geom: unknown }
        Returns: unknown
      }
      st_closestpoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_collect: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_concavehull: {
        Args: {
          param_allow_holes?: boolean
          param_geom: unknown
          param_pctconvex: number
        }
        Returns: unknown
      }
      st_contains: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_containsproperly: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_coorddim: { Args: { geometry: unknown }; Returns: number }
      st_coveredby:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_covers:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_crosses: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_curvetoline: {
        Args: { flags?: number; geom: unknown; tol?: number; toltype?: number }
        Returns: unknown
      }
      st_delaunaytriangles: {
        Args: { flags?: number; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_difference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_disjoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_distance:
        | {
            Args: { geog1: unknown; geog2: unknown; use_spheroid?: boolean }
            Returns: number
          }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
      st_distancesphere:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: number }
        | {
            Args: { geom1: unknown; geom2: unknown; radius: number }
            Returns: number
          }
      st_distancespheroid: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_dwithin: {
        Args: {
          geog1: unknown
          geog2: unknown
          tolerance: number
          use_spheroid?: boolean
        }
        Returns: boolean
      }
      st_equals: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_expand:
        | { Args: { box: unknown; dx: number; dy: number }; Returns: unknown }
        | {
            Args: { box: unknown; dx: number; dy: number; dz?: number }
            Returns: unknown
          }
        | {
            Args: {
              dm?: number
              dx: number
              dy: number
              dz?: number
              geom: unknown
            }
            Returns: unknown
          }
      st_force3d: { Args: { geom: unknown; zvalue?: number }; Returns: unknown }
      st_force3dm: {
        Args: { geom: unknown; mvalue?: number }
        Returns: unknown
      }
      st_force3dz: {
        Args: { geom: unknown; zvalue?: number }
        Returns: unknown
      }
      st_force4d: {
        Args: { geom: unknown; mvalue?: number; zvalue?: number }
        Returns: unknown
      }
      st_generatepoints:
        | { Args: { area: unknown; npoints: number }; Returns: unknown }
        | {
            Args: { area: unknown; npoints: number; seed: number }
            Returns: unknown
          }
      st_geogfromtext: { Args: { "": string }; Returns: unknown }
      st_geographyfromtext: { Args: { "": string }; Returns: unknown }
      st_geohash:
        | { Args: { geog: unknown; maxchars?: number }; Returns: string }
        | { Args: { geom: unknown; maxchars?: number }; Returns: string }
      st_geomcollfromtext: { Args: { "": string }; Returns: unknown }
      st_geometricmedian: {
        Args: {
          fail_if_not_converged?: boolean
          g: unknown
          max_iter?: number
          tolerance?: number
        }
        Returns: unknown
      }
      st_geometryfromtext: { Args: { "": string }; Returns: unknown }
      st_geomfromewkt: { Args: { "": string }; Returns: unknown }
      st_geomfromgeojson:
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": Json }; Returns: unknown }
        | { Args: { "": string }; Returns: unknown }
      st_geomfromgml: { Args: { "": string }; Returns: unknown }
      st_geomfromkml: { Args: { "": string }; Returns: unknown }
      st_geomfrommarc21: { Args: { marc21xml: string }; Returns: unknown }
      st_geomfromtext: { Args: { "": string }; Returns: unknown }
      st_gmltosql: { Args: { "": string }; Returns: unknown }
      st_hasarc: { Args: { geometry: unknown }; Returns: boolean }
      st_hausdorffdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_hexagon: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_hexagongrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_interpolatepoint: {
        Args: { line: unknown; point: unknown }
        Returns: number
      }
      st_intersection: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_intersects:
        | { Args: { geog1: unknown; geog2: unknown }; Returns: boolean }
        | { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_isvaliddetail: {
        Args: { flags?: number; geom: unknown }
        Returns: Database["public"]["CompositeTypes"]["valid_detail"]
        SetofOptions: {
          from: "*"
          to: "valid_detail"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      st_length:
        | { Args: { geog: unknown; use_spheroid?: boolean }; Returns: number }
        | { Args: { "": string }; Returns: number }
      st_letters: { Args: { font?: Json; letters: string }; Returns: unknown }
      st_linecrossingdirection: {
        Args: { line1: unknown; line2: unknown }
        Returns: number
      }
      st_linefromencodedpolyline: {
        Args: { nprecision?: number; txtin: string }
        Returns: unknown
      }
      st_linefromtext: { Args: { "": string }; Returns: unknown }
      st_linelocatepoint: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_linetocurve: { Args: { geometry: unknown }; Returns: unknown }
      st_locatealong: {
        Args: { geometry: unknown; leftrightoffset?: number; measure: number }
        Returns: unknown
      }
      st_locatebetween: {
        Args: {
          frommeasure: number
          geometry: unknown
          leftrightoffset?: number
          tomeasure: number
        }
        Returns: unknown
      }
      st_locatebetweenelevations: {
        Args: { fromelevation: number; geometry: unknown; toelevation: number }
        Returns: unknown
      }
      st_longestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makebox2d: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makeline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_makevalid: {
        Args: { geom: unknown; params: string }
        Returns: unknown
      }
      st_maxdistance: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: number
      }
      st_minimumboundingcircle: {
        Args: { inputgeom: unknown; segs_per_quarter?: number }
        Returns: unknown
      }
      st_mlinefromtext: { Args: { "": string }; Returns: unknown }
      st_mpointfromtext: { Args: { "": string }; Returns: unknown }
      st_mpolyfromtext: { Args: { "": string }; Returns: unknown }
      st_multilinestringfromtext: { Args: { "": string }; Returns: unknown }
      st_multipointfromtext: { Args: { "": string }; Returns: unknown }
      st_multipolygonfromtext: { Args: { "": string }; Returns: unknown }
      st_node: { Args: { g: unknown }; Returns: unknown }
      st_normalize: { Args: { geom: unknown }; Returns: unknown }
      st_offsetcurve: {
        Args: { distance: number; line: unknown; params?: string }
        Returns: unknown
      }
      st_orderingequals: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_overlaps: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: boolean
      }
      st_perimeter: {
        Args: { geog: unknown; use_spheroid?: boolean }
        Returns: number
      }
      st_pointfromtext: { Args: { "": string }; Returns: unknown }
      st_pointm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
        }
        Returns: unknown
      }
      st_pointz: {
        Args: {
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_pointzm: {
        Args: {
          mcoordinate: number
          srid?: number
          xcoordinate: number
          ycoordinate: number
          zcoordinate: number
        }
        Returns: unknown
      }
      st_polyfromtext: { Args: { "": string }; Returns: unknown }
      st_polygonfromtext: { Args: { "": string }; Returns: unknown }
      st_project: {
        Args: { azimuth: number; distance: number; geog: unknown }
        Returns: unknown
      }
      st_quantizecoordinates: {
        Args: {
          g: unknown
          prec_m?: number
          prec_x: number
          prec_y?: number
          prec_z?: number
        }
        Returns: unknown
      }
      st_reduceprecision: {
        Args: { geom: unknown; gridsize: number }
        Returns: unknown
      }
      st_relate: { Args: { geom1: unknown; geom2: unknown }; Returns: string }
      st_removerepeatedpoints: {
        Args: { geom: unknown; tolerance?: number }
        Returns: unknown
      }
      st_segmentize: {
        Args: { geog: unknown; max_segment_length: number }
        Returns: unknown
      }
      st_setsrid:
        | { Args: { geog: unknown; srid: number }; Returns: unknown }
        | { Args: { geom: unknown; srid: number }; Returns: unknown }
      st_sharedpaths: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_shortestline: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_simplifypolygonhull: {
        Args: { geom: unknown; is_outer?: boolean; vertex_fraction: number }
        Returns: unknown
      }
      st_split: { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
      st_square: {
        Args: { cell_i: number; cell_j: number; origin?: unknown; size: number }
        Returns: unknown
      }
      st_squaregrid: {
        Args: { bounds: unknown; size: number }
        Returns: Record<string, unknown>[]
      }
      st_srid:
        | { Args: { geog: unknown }; Returns: number }
        | { Args: { geom: unknown }; Returns: number }
      st_subdivide: {
        Args: { geom: unknown; gridsize?: number; maxvertices?: number }
        Returns: unknown[]
      }
      st_swapordinates: {
        Args: { geom: unknown; ords: unknown }
        Returns: unknown
      }
      st_symdifference: {
        Args: { geom1: unknown; geom2: unknown; gridsize?: number }
        Returns: unknown
      }
      st_symmetricdifference: {
        Args: { geom1: unknown; geom2: unknown }
        Returns: unknown
      }
      st_tileenvelope: {
        Args: {
          bounds?: unknown
          margin?: number
          x: number
          y: number
          zoom: number
        }
        Returns: unknown
      }
      st_touches: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_transform:
        | {
            Args: { from_proj: string; geom: unknown; to_proj: string }
            Returns: unknown
          }
        | {
            Args: { from_proj: string; geom: unknown; to_srid: number }
            Returns: unknown
          }
        | { Args: { geom: unknown; to_proj: string }; Returns: unknown }
      st_triangulatepolygon: { Args: { g1: unknown }; Returns: unknown }
      st_union:
        | { Args: { geom1: unknown; geom2: unknown }; Returns: unknown }
        | {
            Args: { geom1: unknown; geom2: unknown; gridsize: number }
            Returns: unknown
          }
      st_voronoilines: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_voronoipolygons: {
        Args: { extend_to?: unknown; g1: unknown; tolerance?: number }
        Returns: unknown
      }
      st_within: { Args: { geom1: unknown; geom2: unknown }; Returns: boolean }
      st_wkbtosql: { Args: { wkb: string }; Returns: unknown }
      st_wkttosql: { Args: { "": string }; Returns: unknown }
      st_wrapx: {
        Args: { geom: unknown; move: number; wrap: number }
        Returns: unknown
      }
      suspender_riders_inactivos: { Args: { p_dias?: number }; Returns: number }
      top_products: {
        Args: { p_city_slug: string; p_limit?: number }
        Returns: {
          business_name: string
          business_open: boolean
          business_slug: string
          image_url: string
          name: string
          price: number
          product_id: string
          unidades: number
        }[]
      }
      trigger_promo_cena_diaria: { Args: never; Returns: number }
      trigger_ruleta_viernes: { Args: never; Returns: number }
      trigger_stale_orders_sweep: { Args: never; Returns: number }
      unlockrows: { Args: { "": string }; Returns: number }
      update_business_location: {
        Args: { p_business_id: string; p_lat: number; p_lng: number }
        Returns: undefined
      }
      update_rider_location: {
        Args: { p_lat: number; p_lng: number }
        Returns: undefined
      }
      updategeometrysrid: {
        Args: {
          catalogn_name: string
          column_name: string
          new_srid_in: number
          schema_name: string
          table_name: string
        }
        Returns: string
      }
      validar_horario_programado: {
        Args: {
          p_business: Database["public"]["Tables"]["businesses"]["Row"]
          p_scheduled_for: string
        }
        Returns: undefined
      }
      validate_coupon:
        | { Args: { p_code: string; p_subtotal: number }; Returns: Json }
        | {
            Args: { p_business_id: string; p_code: string; p_subtotal: number }
            Returns: Json
          }
      validate_delivery_distance: {
        Args: { p_address_loc: unknown; p_business_id: string }
        Returns: number
      }
      welcome_coupon_id: { Args: { p_code: string }; Returns: string }
      wheel_city_ok: { Args: { p_city_slug: string }; Returns: boolean }
      wheel_friday_pending_users: {
        Args: never
        Returns: {
          user_id: string
        }[]
      }
      wheel_prizes: {
        Args: { p_kind: Database["public"]["Enums"]["wheel_kind"] }
        Returns: Json
      }
      wheel_spin: {
        Args: {
          p_city_slug?: string
          p_kind: Database["public"]["Enums"]["wheel_kind"]
        }
        Returns: Json
      }
      wheel_status: { Args: { p_city_slug?: string }; Returns: Json }
      wheel_user_fuera_de_zona: { Args: { p_user: string }; Returns: boolean }
    }
    Enums: {
      business_status: "pending_approval" | "active" | "suspended" | "rejected"
      coupon_type: "percentage" | "fixed_amount" | "free_delivery"
      order_status:
        | "pending_payment"
        | "pending_business"
        | "rejected_by_business"
        | "preparing"
        | "ready_for_pickup"
        | "awaiting_rider"
        | "picked_up"
        | "in_transit"
        | "delivered"
        | "cancelled"
      payment_method: "mercadopago" | "cash"
      payment_status: "pending" | "paid" | "failed" | "refunded"
      rider_availability: "offline" | "online" | "on_delivery"
      rider_status: "pending_approval" | "active" | "suspended" | "rejected"
      user_role: "customer" | "business" | "rider" | "admin"
      vehicle_type: "moto" | "auto" | "bicicleta" | "a_pie"
      wheel_kind: "viernes" | "creditos" | "compensacion"
    }
    CompositeTypes: {
      geometry_dump: {
        path: number[] | null
        geom: unknown
      }
      valid_detail: {
        valid: boolean | null
        reason: string | null
        location: unknown
      }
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
      business_status: ["pending_approval", "active", "suspended", "rejected"],
      coupon_type: ["percentage", "fixed_amount", "free_delivery"],
      order_status: [
        "pending_payment",
        "pending_business",
        "rejected_by_business",
        "preparing",
        "ready_for_pickup",
        "awaiting_rider",
        "picked_up",
        "in_transit",
        "delivered",
        "cancelled",
      ],
      payment_method: ["mercadopago", "cash"],
      payment_status: ["pending", "paid", "failed", "refunded"],
      rider_availability: ["offline", "online", "on_delivery"],
      rider_status: ["pending_approval", "active", "suspended", "rejected"],
      user_role: ["customer", "business", "rider", "admin"],
      vehicle_type: ["moto", "auto", "bicicleta", "a_pie"],
      wheel_kind: ["viernes", "creditos", "compensacion"],
    },
  },
} as const
