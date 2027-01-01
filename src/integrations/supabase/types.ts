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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      admin_chat_messages: {
        Row: {
          author_id: string
          body: string
          created_at: string
          edited_at: string | null
          id: string
          recipient_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          recipient_id?: string | null
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          recipient_id?: string | null
        }
        Relationships: []
      }
      admin_chat_reads: {
        Row: {
          message_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          message_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          message_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_chat_reads_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "admin_chat_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      agreement_acceptances: {
        Row: {
          accepted_at: string
          agreement_version: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          agreement_version?: string
          id?: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          agreement_version?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      announcement_dismissals: {
        Row: {
          announcement_id: string
          dismissed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          dismissed_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          dismissed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_dismissals_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcement_reads: {
        Row: {
          announcement_id: string
          read_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          announcement_id: string
          read_at?: string
          user_id: string
        }
        Update: {
          announcement_id?: string
          read_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcement_reads_announcement_id_fkey"
            columns: ["announcement_id"]
            isOneToOne: false
            referencedRelation: "announcements"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          is_draft: boolean
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          is_draft?: boolean
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          is_draft?: boolean
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          body: string
          created_at: string
          created_by: string | null
          excerpt: string
          header_image_url: string | null
          id: string
          is_draft: boolean
          product_url: string | null
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body?: string
          created_at?: string
          created_by?: string | null
          excerpt?: string
          header_image_url?: string | null
          id?: string
          is_draft?: boolean
          product_url?: string | null
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          body?: string
          created_at?: string
          created_by?: string | null
          excerpt?: string
          header_image_url?: string | null
          id?: string
          is_draft?: boolean
          product_url?: string | null
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      calculator_plans: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          payload: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at?: string
          id?: string
          payload: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          payload?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      competitor_brands: {
        Row: {
          bag_weight_lbs: number | null
          brand: string
          calories_per_cup: number | null
          created_at: string | null
          id: string
          owner: string | null
          price_per_bag: number | null
          sort_order: number | null
        }
        ComputedFields: never
        Insert: {
          bag_weight_lbs?: number | null
          brand: string
          calories_per_cup?: number | null
          created_at?: string | null
          id?: string
          owner?: string | null
          price_per_bag?: number | null
          sort_order?: number | null
        }
        Update: {
          bag_weight_lbs?: number | null
          brand?: string
          calories_per_cup?: number | null
          created_at?: string | null
          id?: string
          owner?: string | null
          price_per_bag?: number | null
          sort_order?: number | null
        }
        Relationships: []
      }
      contact_activity: {
        Row: {
          contact_id: string
          detail: NonNullable<Json>
          id: string
          kind: string
          occurred_at: string
          share_token: string | null
          title: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          detail?: NonNullable<Json>
          id?: string
          kind: string
          occurred_at?: string
          share_token?: string | null
          title?: string | null
          user_id: string
        }
        Update: {
          contact_id?: string
          detail?: NonNullable<Json>
          id?: string
          kind?: string
          occurred_at?: string
          share_token?: string | null
          title?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_activity_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_calculator_plans: {
        Row: {
          contact_id: string
          created_at: string
          plan: NonNullable<Json>
          saved_at: string
          updated_at: string
          updated_by: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          plan: NonNullable<Json>
          saved_at?: string
          updated_at?: string
          updated_by?: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          plan?: NonNullable<Json>
          saved_at?: string
          updated_at?: string
          updated_by?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_calculator_plans_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: true
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contact_orders: {
        Row: {
          contact_id: string
          created_at: string
          id: string
          items: string
          order_date: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id: string
          created_at?: string
          id?: string
          items?: string
          order_date: string
          user_id: string
        }
        Update: {
          contact_id?: string
          created_at?: string
          id?: string
          items?: string
          order_date?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "contact_orders_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      contacts: {
        Row: {
          address_line1: string | null
          address_line2: string | null
          autoship: boolean | null
          city: string | null
          client_id: string | null
          created_at: string
          email: string | null
          first_name: string
          first_order_date: string | null
          id: string
          is_client: boolean
          is_field_rep: boolean
          last_name: string
          last_order_date: string | null
          notes: string | null
          phone: string | null
          plan_printed_at: string | null
          postal_code: string | null
          rep_id: string | null
          state: string | null
          total_orders: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line1?: string | null
          address_line2?: string | null
          autoship?: boolean | null
          city?: string | null
          client_id?: string | null
          created_at?: string
          email?: string | null
          first_name: string
          first_order_date?: string | null
          id?: string
          is_client?: boolean
          is_field_rep?: boolean
          last_name?: string
          last_order_date?: string | null
          notes?: string | null
          phone?: string | null
          plan_printed_at?: string | null
          postal_code?: string | null
          rep_id?: string | null
          state?: string | null
          total_orders?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line1?: string | null
          address_line2?: string | null
          autoship?: boolean | null
          city?: string | null
          client_id?: string | null
          created_at?: string
          email?: string | null
          first_name?: string
          first_order_date?: string | null
          id?: string
          is_client?: boolean
          is_field_rep?: boolean
          last_name?: string
          last_order_date?: string | null
          notes?: string | null
          phone?: string | null
          plan_printed_at?: string | null
          postal_code?: string | null
          rep_id?: string | null
          state?: string | null
          total_orders?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      copy_link_clicks: {
        Row: {
          category_badge: string | null
          id: string
          occurred_at: string
          user_id: string
          video_name: string | null
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id: string
          video_name?: string | null
          youtube_id: string
        }
        Update: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id?: string
          video_name?: string | null
          youtube_id?: string
        }
        Relationships: []
      }
      favorites: {
        Row: {
          category_badge: string
          created_at: string
          id: string
          user_id: string
          video_id: string
          video_name: string | null
        }
        ComputedFields: never
        Insert: {
          category_badge: string
          created_at?: string
          id?: string
          user_id: string
          video_id: string
          video_name?: string | null
        }
        Update: {
          category_badge?: string
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
          video_name?: string | null
        }
        Relationships: []
      }
      food_products: {
        Row: {
          bag_price: number | null
          bag_price_retail: number | null
          bag_weight_lbs: number | null
          brand: string
          chews_per_container: number | null
          created_at: string | null
          id: string
          kcal_cup: number | null
          kcal_kg: number | null
          product_group: string
          retail_price: number | null
          size: string | null
          sort_order: number | null
          system_price: number | null
          wholesale_price: number | null
        }
        ComputedFields: never
        Insert: {
          bag_price?: number | null
          bag_price_retail?: number | null
          bag_weight_lbs?: number | null
          brand: string
          chews_per_container?: number | null
          created_at?: string | null
          id?: string
          kcal_cup?: number | null
          kcal_kg?: number | null
          product_group: string
          retail_price?: number | null
          size?: string | null
          sort_order?: number | null
          system_price?: number | null
          wholesale_price?: number | null
        }
        Update: {
          bag_price?: number | null
          bag_price_retail?: number | null
          bag_weight_lbs?: number | null
          brand?: string
          chews_per_container?: number | null
          created_at?: string | null
          id?: string
          kcal_cup?: number | null
          kcal_kg?: number | null
          product_group?: string
          retail_price?: number | null
          size?: string | null
          sort_order?: number | null
          system_price?: number | null
          wholesale_price?: number | null
        }
        Relationships: []
      }
      pending_premium_emails: {
        Row: {
          created_at: string
          email: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
        }
        Update: {
          created_at?: string
          email?: string
        }
        Relationships: []
      }
      premium_promotion_grants: {
        Row: {
          expires_at: string
          granted_at: string
          purge_at: string | null
          purged_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          granted_at?: string
          purge_at?: string | null
          purged_at?: string | null
          user_id: string
        }
        Update: {
          expires_at?: string
          granted_at?: string
          purge_at?: string | null
          purged_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      premium_subscriptions: {
        Row: {
          email: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          email: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          email?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          affiliate_id: string | null
          chat_color: string | null
          created_at: string
          default_library_category: string | null
          first_name: string
          id: string
          last_name: string
          phone: string | null
          sms_consent: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_id?: string | null
          chat_color?: string | null
          created_at?: string
          default_library_category?: string | null
          first_name: string
          id: string
          last_name: string
          phone?: string | null
          sms_consent?: boolean
          updated_at?: string
        }
        Update: {
          affiliate_id?: string | null
          chat_color?: string | null
          created_at?: string
          default_library_category?: string | null
          first_name?: string
          id?: string
          last_name?: string
          phone?: string | null
          sms_consent?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      release_form_shares: {
        Row: {
          archived: boolean
          created_at: string
          deleted_by_user: boolean
          id: string
          recipient_name: string | null
          signature_data_url: string | null
          signed: boolean
          signed_at: string | null
          signer_email: string | null
          signer_first_name: string | null
          signer_last_name: string | null
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          created_at?: string
          deleted_by_user?: boolean
          id?: string
          recipient_name?: string | null
          signature_data_url?: string | null
          signed?: boolean
          signed_at?: string | null
          signer_email?: string | null
          signer_first_name?: string | null
          signer_last_name?: string | null
          token: string
          user_id: string
        }
        Update: {
          archived?: boolean
          created_at?: string
          deleted_by_user?: boolean
          id?: string
          recipient_name?: string | null
          signature_data_url?: string | null
          signed?: boolean
          signed_at?: string | null
          signer_email?: string | null
          signer_first_name?: string | null
          signer_last_name?: string | null
          token?: string
          user_id?: string
        }
        Relationships: []
      }
      share_bundles: {
        Row: {
          contact_id: string | null
          created_at: string
          id: string
          page_ids: string[]
          purchased: boolean
          recipient_name: string | null
          snapshot_affiliate_id: string | null
          title: string | null
          token: string
          tracked: boolean
          user_id: string
          video_ids: string[]
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          created_at?: string
          id?: string
          page_ids?: string[]
          purchased?: boolean
          recipient_name?: string | null
          snapshot_affiliate_id?: string | null
          title?: string | null
          token: string
          tracked?: boolean
          user_id: string
          video_ids: string[]
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          id?: string
          page_ids?: string[]
          purchased?: boolean
          recipient_name?: string | null
          snapshot_affiliate_id?: string | null
          title?: string | null
          token?: string
          tracked?: boolean
          user_id?: string
          video_ids?: string[]
        }
        Relationships: [
          {
            foreignKeyName: "share_bundles_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      share_page_events: {
        Row: {
          device: string | null
          event_type: string
          id: string
          occurred_at: string
          page_type: string
          share_token: string | null
          user_id: string
          visitor_id: string | null
          watch_pct: number | null
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          device?: string | null
          event_type: string
          id?: string
          occurred_at?: string
          page_type: string
          share_token?: string | null
          user_id: string
          visitor_id?: string | null
          watch_pct?: number | null
          youtube_id?: string | null
        }
        Update: {
          device?: string | null
          event_type?: string
          id?: string
          occurred_at?: string
          page_type?: string
          share_token?: string | null
          user_id?: string
          visitor_id?: string | null
          watch_pct?: number | null
          youtube_id?: string | null
        }
        Relationships: []
      }
      share_tokens: {
        Row: {
          contact_id: string | null
          created_at: string
          id: string
          purchased: boolean
          recipient_name: string | null
          snapshot_affiliate_id: string | null
          title: string | null
          token: string
          tracked: boolean
          user_id: string
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          contact_id?: string | null
          created_at?: string
          id?: string
          purchased?: boolean
          recipient_name?: string | null
          snapshot_affiliate_id?: string | null
          title?: string | null
          token: string
          tracked?: boolean
          user_id: string
          youtube_id: string
        }
        Update: {
          contact_id?: string | null
          created_at?: string
          id?: string
          purchased?: boolean
          recipient_name?: string | null
          snapshot_affiliate_id?: string | null
          title?: string | null
          token?: string
          tracked?: boolean
          user_id?: string
          youtube_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "share_tokens_contact_id_fkey"
            columns: ["contact_id"]
            isOneToOne: false
            referencedRelation: "contacts"
            referencedColumns: ["id"]
          },
        ]
      }
      sign_in_events: {
        Row: {
          id: string
          occurred_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          occurred_at?: string
          user_id: string
        }
        Update: {
          id?: string
          occurred_at?: string
          user_id?: string
        }
        Relationships: []
      }
      signup_failures: {
        Row: {
          created_at: string
          email: string | null
          error_code: string | null
          error_message: string
          error_status: number | null
          id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          error_code?: string | null
          error_message: string
          error_status?: number | null
          id?: string
          user_agent?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          error_code?: string | null
          error_message?: string
          error_status?: number | null
          id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      support_replies: {
        Row: {
          author_id: string
          author_role: string
          body: string
          created_at: string
          edited_at: string | null
          id: string
          is_resolution: boolean
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          author_role?: string
          body: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_resolution?: boolean
          ticket_id: string
        }
        Update: {
          author_id?: string
          author_role?: string
          body?: string
          created_at?: string
          edited_at?: string | null
          id?: string
          is_resolution?: boolean
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_replies_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_reply_reads: {
        Row: {
          read_at: string
          reply_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          read_at?: string
          reply_id: string
          user_id: string
        }
        Update: {
          read_at?: string
          reply_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_reply_reads_reply_id_fkey"
            columns: ["reply_id"]
            isOneToOne: false
            referencedRelation: "support_replies"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_to: string | null
          category: string
          created_at: string
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          message: string
          phone: string | null
          status: string
          subject: string
          updated_at: string
          user_acknowledged: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          message: string
          phone?: string | null
          status?: string
          subject: string
          updated_at?: string
          user_acknowledged?: boolean
          user_id: string
        }
        Update: {
          assigned_to?: string | null
          category?: string
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          message?: string
          phone?: string | null
          status?: string
          subject?: string
          updated_at?: string
          user_acknowledged?: boolean
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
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
      video_admin_comment_seen: {
        Row: {
          admin_user_id: string
          seen_at: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          seen_at?: string
        }
        Update: {
          admin_user_id?: string
          seen_at?: string
        }
        Relationships: []
      }
      video_aliases: {
        Row: {
          created_at: string
          new_id: string
          note: string | null
          old_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          new_id: string
          note?: string | null
          old_id: string
        }
        Update: {
          created_at?: string
          new_id?: string
          note?: string | null
          old_id?: string
        }
        Relationships: []
      }
      video_completions: {
        Row: {
          category_badge: string | null
          id: string
          occurred_at: string
          user_id: string
          video_name: string | null
          watch_pct: number
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id: string
          video_name?: string | null
          watch_pct?: number
          youtube_id: string
        }
        Update: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id?: string
          video_name?: string | null
          watch_pct?: number
          youtube_id?: string
        }
        Relationships: []
      }
      video_page_links: {
        Row: {
          product_url: string
          updated_at: string
          updated_by: string | null
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          product_url: string
          updated_at?: string
          updated_by?: string | null
          youtube_id: string
        }
        Update: {
          product_url?: string
          updated_at?: string
          updated_by?: string | null
          youtube_id?: string
        }
        Relationships: []
      }
      video_reviews: {
        Row: {
          created_at: string
          id: string
          rating: number
          review: string | null
          reviewer_name: string
          updated_at: string
          user_id: string
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rating: number
          review?: string | null
          reviewer_name?: string
          updated_at?: string
          user_id: string
          youtube_id: string
        }
        Update: {
          created_at?: string
          id?: string
          rating?: number
          review?: string | null
          reviewer_name?: string
          updated_at?: string
          user_id?: string
          youtube_id?: string
        }
        Relationships: []
      }
      video_submission_admin_notes: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          note: string
          submission_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          note: string
          submission_id: string
          updated_at?: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          note?: string
          submission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_submission_admin_notes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "video_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_submission_member_notes: {
        Row: {
          admin_user_id: string
          created_at: string
          id: string
          note: string
          submission_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admin_user_id: string
          created_at?: string
          id?: string
          note: string
          submission_id: string
          updated_at?: string
        }
        Update: {
          admin_user_id?: string
          created_at?: string
          id?: string
          note?: string
          submission_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_submission_member_notes_submission_id_fkey"
            columns: ["submission_id"]
            isOneToOne: false
            referencedRelation: "video_submissions"
            referencedColumns: ["id"]
          },
        ]
      }
      video_submissions: {
        Row: {
          admin_notes: string | null
          created_at: string
          description: string | null
          file_name: string | null
          file_size: number | null
          id: string
          mime_type: string | null
          notes_seen_at: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          source_type: string
          status: string
          storage_path: string | null
          title: string
          updated_at: string
          user_id: string
          user_notes: string | null
          youtube_id: string | null
        }
        ComputedFields: never
        Insert: {
          admin_notes?: string | null
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes_seen_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_type: string
          status?: string
          storage_path?: string | null
          title: string
          updated_at?: string
          user_id: string
          user_notes?: string | null
          youtube_id?: string | null
        }
        Update: {
          admin_notes?: string | null
          created_at?: string
          description?: string | null
          file_name?: string | null
          file_size?: number | null
          id?: string
          mime_type?: string | null
          notes_seen_at?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          source_type?: string
          status?: string
          storage_path?: string | null
          title?: string
          updated_at?: string
          user_id?: string
          user_notes?: string | null
          youtube_id?: string | null
        }
        Relationships: []
      }
      video_testimonials: {
        Row: {
          created_at: string
          first_name: string
          id: string
          position: number
          rating: number
          testimonial: string
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name: string
          id?: string
          position?: number
          rating?: number
          testimonial: string
          youtube_id: string
        }
        Update: {
          created_at?: string
          first_name?: string
          id?: string
          position?: number
          rating?: number
          testimonial?: string
          youtube_id?: string
        }
        Relationships: []
      }
      video_views: {
        Row: {
          category_badge: string | null
          id: string
          occurred_at: string
          user_id: string
          video_name: string | null
          youtube_id: string
        }
        ComputedFields: never
        Insert: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id: string
          video_name?: string | null
          youtube_id: string
        }
        Update: {
          category_badge?: string | null
          id?: string
          occurred_at?: string
          user_id?: string
          video_name?: string | null
          youtube_id?: string
        }
        Relationships: []
      }
      watched_videos: {
        Row: {
          created_at: string
          id: string
          user_id: string
          video_id: string
          video_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
          video_id: string
          video_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
          video_id?: string
          video_name?: string | null
        }
        Relationships: []
      }
      workflow_triggers: {
        Row: {
          fired_at: string
          id: string
          trigger_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          fired_at?: string
          id?: string
          trigger_type: string
          user_id: string
        }
        Update: {
          fired_at?: string
          id?: string
          trigger_type?: string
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
      member_email_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          affiliate_id: string
          email: string
          user_id: string
        }[]
      }
      replace_video_id: {
        Args: { _new: string; _note?: string; _old: string }
        Returns: undefined
      }
      resolve_share_bundle: { Args: { _token: string }; Returns: Json }
      resolve_share_token: { Args: { _token: string }; Returns: Json }
      resolve_video_aliases: { Args: { _ids: string[] }; Returns: Json }
      restore_calculator_plan: { Args: { _code: string }; Returns: Json }
      save_calculator_plan: {
        Args: { _code?: string; _payload: Json }
        Returns: Json
      }
    }
    Enums: {
      app_role:
        | "admin"
        | "moderator"
        | "user"
        | "premium"
        | "super_admin"
        | "contributor"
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
      app_role: [
        "admin",
        "moderator",
        "user",
        "premium",
        "super_admin",
        "contributor",
      ],
    },
  },
} as const
