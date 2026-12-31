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
      _attic_comm_campaign_recipients: {
        Row: {
          campaign_id: string
          guardian_id: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          guardian_id: string
        }
        Update: {
          campaign_id?: string
          guardian_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comm_campaign_recipients_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "_attic_comm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comm_campaign_recipients_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      _attic_comm_campaigns: {
        Row: {
          body_html: string | null
          body_text: string | null
          created_at: string
          created_by: string
          id: string
          sent_at: string | null
          status: string
          subject: string
          target_ref: string | null
          target_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          created_by: string
          id?: string
          sent_at?: string | null
          status?: string
          subject: string
          target_ref?: string | null
          target_type: string
          title: string
        }
        Update: {
          body_html?: string | null
          body_text?: string | null
          created_at?: string
          created_by?: string
          id?: string
          sent_at?: string | null
          status?: string
          subject?: string
          target_ref?: string | null
          target_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "comm_campaigns_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      _attic_comm_log: {
        Row: {
          campaign_id: string
          email_address: string
          error_detail: string | null
          guardian_id: string
          id: string
          resend_message_id: string | null
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          campaign_id: string
          email_address: string
          error_detail?: string | null
          guardian_id: string
          id?: string
          resend_message_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          campaign_id?: string
          email_address?: string
          error_detail?: string | null
          guardian_id?: string
          id?: string
          resend_message_id?: string | null
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "comm_log_campaign_id_fkey"
            columns: ["campaign_id"]
            isOneToOne: false
            referencedRelation: "_attic_comm_campaigns"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comm_log_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      _attic_hospitace: {
        Row: {
          created_at: string
          datum: string
          hospitant_inst: string | null
          hospitant_jmeno: string
          id: string
          poznamka: string | null
          typ: string
          zaznam_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum: string
          hospitant_inst?: string | null
          hospitant_jmeno: string
          id?: string
          poznamka?: string | null
          typ: string
          zaznam_id?: string | null
        }
        Update: {
          created_at?: string
          datum?: string
          hospitant_inst?: string | null
          hospitant_jmeno?: string
          id?: string
          poznamka?: string | null
          typ?: string
          zaznam_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "hospitace_zaznam_id_fkey"
            columns: ["zaznam_id"]
            isOneToOne: false
            referencedRelation: "tridni_kniha_zaznamy"
            referencedColumns: ["id"]
          },
        ]
      }
      _attic_lunch_allergens: {
        Row: {
          code: number
          name_cs: string
        }
        ComputedFields: never
        Insert: {
          code: number
          name_cs: string
        }
        Update: {
          code?: number
          name_cs?: string
        }
        Relationships: []
      }
      _attic_student_notes: {
        Row: {
          created_at: string
          created_by: string
          id: string
          is_safety_relevant: boolean
          note_text: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          is_safety_relevant?: boolean
          note_text: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          is_safety_relevant?: boolean
          note_text?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_notes_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_notes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      _attic_v_staff_id: {
        Row: {
          id: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
        }
        Update: {
          id?: string | null
        }
        Relationships: []
      }
      absence_requests: {
        Row: {
          cancelled_at: string | null
          cancelled_by_guardian_id: string | null
          created_at: string
          date_from: string
          date_to: string
          entered_by_staff_id: string | null
          id: string
          je_castecna: boolean
          note_internal: string | null
          puvodni_date_to: string | null
          reason: string
          requested_by_guardian_id: string
          reviewed_at: string | null
          reviewed_by: string | null
          status: string
          student_id: string
          time_from: string | null
          time_to: string | null
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          cancelled_by_guardian_id?: string | null
          created_at?: string
          date_from: string
          date_to: string
          entered_by_staff_id?: string | null
          id?: string
          je_castecna?: boolean
          note_internal?: string | null
          puvodni_date_to?: string | null
          reason: string
          requested_by_guardian_id: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id: string
          time_from?: string | null
          time_to?: string | null
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by_guardian_id?: string | null
          created_at?: string
          date_from?: string
          date_to?: string
          entered_by_staff_id?: string | null
          id?: string
          je_castecna?: boolean
          note_internal?: string | null
          puvodni_date_to?: string | null
          reason?: string
          requested_by_guardian_id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: string
          student_id?: string
          time_from?: string | null
          time_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "absence_requests_cancelled_by_guardian_id_fkey"
            columns: ["cancelled_by_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_entered_by_staff_id_fkey"
            columns: ["entered_by_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_requested_by_guardian_id_fkey"
            columns: ["requested_by_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "absence_requests_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      addresses: {
        Row: {
          cislo: string
          country: string
          created_at: string
          guardian_id: string | null
          id: string
          obec: string
          psc: string
          ruian_kod: string | null
          student_id: string | null
          typ: Database["public"]["Enums"]["address_typ"]
          ulice: string | null
          updated_at: string
          validated_at: string | null
        }
        ComputedFields: never
        Insert: {
          cislo: string
          country?: string
          created_at?: string
          guardian_id?: string | null
          id?: string
          obec: string
          psc: string
          ruian_kod?: string | null
          student_id?: string | null
          typ: Database["public"]["Enums"]["address_typ"]
          ulice?: string | null
          updated_at?: string
          validated_at?: string | null
        }
        Update: {
          cislo?: string
          country?: string
          created_at?: string
          guardian_id?: string | null
          id?: string
          obec?: string
          psc?: string
          ruian_kod?: string | null
          student_id?: string | null
          typ?: Database["public"]["Enums"]["address_typ"]
          ulice?: string | null
          updated_at?: string
          validated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "addresses_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "addresses_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          absence_request_id: string | null
          created_at: string
          date: string
          event_id: string | null
          group_id: string
          hodiny: number | null
          id: string
          note: string | null
          slot_id: string | null
          staff_id: string | null
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          absence_request_id?: string | null
          created_at?: string
          date: string
          event_id?: string | null
          group_id: string
          hodiny?: number | null
          id?: string
          note?: string | null
          slot_id?: string | null
          staff_id?: string | null
          status: string
          student_id: string
        }
        Update: {
          absence_request_id?: string | null
          created_at?: string
          date?: string
          event_id?: string | null
          group_id?: string
          hodiny?: number | null
          id?: string
          note?: string | null
          slot_id?: string | null
          staff_id?: string | null
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_absence_request_id_fkey"
            columns: ["absence_request_id"]
            isOneToOne: false
            referencedRelation: "absence_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      bozp_attendance: {
        Row: {
          bozp_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          bozp_id: string
          student_id: string
        }
        Update: {
          bozp_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bozp_attendance_bozp_id_fkey"
            columns: ["bozp_id"]
            isOneToOne: false
            referencedRelation: "bozp_zaznamy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bozp_attendance_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      bozp_zaznamy: {
        Row: {
          created_at: string
          created_by: string | null
          datum: string
          id: string
          je_hromadne: boolean
          popis: string
          school_year: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          datum: string
          id?: string
          je_hromadne?: boolean
          popis: string
          school_year: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          datum?: string
          id?: string
          je_hromadne?: boolean
          popis?: string
          school_year?: string
        }
        Relationships: [
          {
            foreignKeyName: "bozp_zaznamy_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      bulletin_post_recipients: {
        Row: {
          email_at_send: string | null
          guardian_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          email_at_send?: string | null
          guardian_id: string
          post_id: string
        }
        Update: {
          email_at_send?: string | null
          guardian_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletin_post_recipients_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bulletin_post_recipients_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "bulletin_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      bulletin_post_staff_recipients: {
        Row: {
          email_at_send: string | null
          post_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          email_at_send?: string | null
          post_id: string
          staff_id: string
        }
        Update: {
          email_at_send?: string | null
          post_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletin_post_staff_recipients_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "bulletin_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bulletin_post_staff_recipients_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      bulletin_post_students: {
        Row: {
          group_id: string
          post_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          post_id: string
          student_id: string
        }
        Update: {
          group_id?: string
          post_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletin_post_students_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bulletin_post_students_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "bulletin_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bulletin_post_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      bulletin_posts: {
        Row: {
          author_id: string
          body: string
          created_at: string
          email_sent_at: string | null
          event_date: string | null
          event_location: string | null
          id: string
          school_year: string
          send_email: boolean
          title: string
          type: string
          updated_at: string
          valid_from: string
          valid_until: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          body: string
          created_at?: string
          email_sent_at?: string | null
          event_date?: string | null
          event_location?: string | null
          id?: string
          school_year?: string
          send_email?: boolean
          title: string
          type: string
          updated_at?: string
          valid_from: string
          valid_until: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          email_sent_at?: string | null
          event_date?: string | null
          event_location?: string | null
          id?: string
          school_year?: string
          send_email?: boolean
          title?: string
          type?: string
          updated_at?: string
          valid_from?: string
          valid_until?: string
        }
        Relationships: [
          {
            foreignKeyName: "bulletin_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      consent_definitions: {
        Row: {
          body: string
          code: string
          created_at: string
          duration_type: string
          duration_years: number | null
          fixed_until: string | null
          id: string
          is_active: boolean
          legal_basis: string
          requires_reconsent: boolean
          sort_order: number
          special_category: boolean
          subject_type: string
          title: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          body: string
          code: string
          created_at?: string
          duration_type: string
          duration_years?: number | null
          fixed_until?: string | null
          id?: string
          is_active?: boolean
          legal_basis: string
          requires_reconsent?: boolean
          sort_order?: number
          special_category?: boolean
          subject_type?: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          body?: string
          code?: string
          created_at?: string
          duration_type?: string
          duration_years?: number | null
          fixed_until?: string | null
          id?: string
          is_active?: boolean
          legal_basis?: string
          requires_reconsent?: boolean
          sort_order?: number
          special_category?: boolean
          subject_type?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      consent_records: {
        Row: {
          created_at: string
          decided_at: string
          decided_by: string
          definition_id: string
          guardian_id: string
          id: string
          status: string
          student_id: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string
          decided_by?: string
          definition_id: string
          guardian_id: string
          id?: string
          status: string
          student_id: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string
          decided_by?: string
          definition_id?: string
          guardian_id?: string
          id?: string
          status?: string
          student_id?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_records_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "consent_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_records_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_records_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      disciplinary_measures: {
        Row: {
          created_at: string
          created_by: string
          grade: number | null
          id: string
          justification_text: string
          measure_date: string
          measure_type: string
          school_year: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          grade?: number | null
          id?: string
          justification_text: string
          measure_date: string
          measure_type: string
          school_year: string
          student_id: string
        }
        Update: {
          created_at?: string
          created_by?: string
          grade?: number | null
          id?: string
          justification_text?: string
          measure_date?: string
          measure_type?: string
          school_year?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "disciplinary_measures_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "disciplinary_measures_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_channel_groups: {
        Row: {
          created_at: string
          discord_channel_id: string
          group_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discord_channel_id: string
          group_id: string
        }
        Update: {
          created_at?: string
          discord_channel_id?: string
          group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discord_channel_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      dokument_spis: {
        Row: {
          datum_zarazeni: string
          dokument_id: string
          poradi: number | null
          spis_id: string
        }
        ComputedFields: never
        Insert: {
          datum_zarazeni?: string
          dokument_id: string
          poradi?: number | null
          spis_id: string
        }
        Update: {
          datum_zarazeni?: string
          dokument_id?: string
          poradi?: number | null
          spis_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "dokument_spis_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokument_spis_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokument_spis_spis_id_fkey"
            columns: ["spis_id"]
            isOneToOne: false
            referencedRelation: "spisy"
            referencedColumns: ["id"]
          },
        ]
      }
      dokumenty: {
        Row: {
          cislo_jednaci: string
          created_at: string
          datum_isteni: string | null
          datum_pm: string | null
          datum_prijeti: string | null
          datum_vyrizeni: string | null
          datum_vzniku: string
          datum_zahajeni_lhuty: string | null
          datum_zniceni: string | null
          ds_zprava_id: number | null
          id: string
          poradove_cislo: number
          poznamka: string | null
          predmet: string
          prilohy: NonNullable<Json>
          rok: number
          skartacni_lhuta_let: number | null
          skartacni_znak:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer: Database["public"]["Enums"]["dokument_smer"]
          stav: Database["public"]["Enums"]["dokument_stav"]
          storno_duvod: string | null
          storno_nahrazeno_id: string | null
          stornovano_at: string | null
          subjekt_id: string | null
          subjekt_nazev_cache: string | null
          updated_at: string
          vecna_skupina_id: string | null
          zniceni_protokol_id: string | null
          zpracovatel_id: string | null
          zpusob_doruceni: Database["public"]["Enums"]["zpusob_doruceni"] | null
          zpusob_vyrizeni: Database["public"]["Enums"]["zpusob_vyrizeni"] | null
        }
        ComputedFields: never
        Insert: {
          cislo_jednaci: string
          created_at?: string
          datum_isteni?: string | null
          datum_pm?: string | null
          datum_prijeti?: string | null
          datum_vyrizeni?: string | null
          datum_vzniku?: string
          datum_zahajeni_lhuty?: string | null
          datum_zniceni?: string | null
          ds_zprava_id?: number | null
          id?: string
          poradove_cislo: number
          poznamka?: string | null
          predmet: string
          prilohy?: NonNullable<Json>
          rok: number
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer: Database["public"]["Enums"]["dokument_smer"]
          stav?: Database["public"]["Enums"]["dokument_stav"]
          storno_duvod?: string | null
          storno_nahrazeno_id?: string | null
          stornovano_at?: string | null
          subjekt_id?: string | null
          subjekt_nazev_cache?: string | null
          updated_at?: string
          vecna_skupina_id?: string | null
          zniceni_protokol_id?: string | null
          zpracovatel_id?: string | null
          zpusob_doruceni?:
            | Database["public"]["Enums"]["zpusob_doruceni"]
            | null
          zpusob_vyrizeni?:
            | Database["public"]["Enums"]["zpusob_vyrizeni"]
            | null
        }
        Update: {
          cislo_jednaci?: string
          created_at?: string
          datum_isteni?: string | null
          datum_pm?: string | null
          datum_prijeti?: string | null
          datum_vyrizeni?: string | null
          datum_vzniku?: string
          datum_zahajeni_lhuty?: string | null
          datum_zniceni?: string | null
          ds_zprava_id?: number | null
          id?: string
          poradove_cislo?: number
          poznamka?: string | null
          predmet?: string
          prilohy?: NonNullable<Json>
          rok?: number
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer?: Database["public"]["Enums"]["dokument_smer"]
          stav?: Database["public"]["Enums"]["dokument_stav"]
          storno_duvod?: string | null
          storno_nahrazeno_id?: string | null
          stornovano_at?: string | null
          subjekt_id?: string | null
          subjekt_nazev_cache?: string | null
          updated_at?: string
          vecna_skupina_id?: string | null
          zniceni_protokol_id?: string | null
          zpracovatel_id?: string | null
          zpusob_doruceni?:
            | Database["public"]["Enums"]["zpusob_doruceni"]
            | null
          zpusob_vyrizeni?:
            | Database["public"]["Enums"]["zpusob_vyrizeni"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "dokumenty_storno_nahrazeno_id_fkey"
            columns: ["storno_nahrazeno_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_storno_nahrazeno_id_fkey"
            columns: ["storno_nahrazeno_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_subjekt_id_fkey"
            columns: ["subjekt_id"]
            isOneToOne: false
            referencedRelation: "jmenny_rejstrik"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_vecna_skupina_id_fkey"
            columns: ["vecna_skupina_id"]
            isOneToOne: false
            referencedRelation: "vecne_skupiny"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_dokumenty_zniceni_protokol"
            columns: ["zniceni_protokol_id"]
            isOneToOne: false
            referencedRelation: "skartacni_navrhy"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_denni_zmeny: {
        Row: {
          created_at: string
          created_by: string | null
          datum: string
          id: string
          poznamka_odchod: string | null
          prihlasen: boolean
          school_year: string
          student_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          datum: string
          id?: string
          poznamka_odchod?: string | null
          prihlasen: boolean
          school_year: string
          student_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          datum?: string
          id?: string
          poznamka_odchod?: string | null
          prihlasen?: boolean
          school_year?: string
          student_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_denni_zmeny_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_dochazka: {
        Row: {
          cas_odchodu: string | null
          cas_prichodu: string | null
          created_at: string
          datum: string
          id: string
          note: string | null
          odchod_zpusob: string | null
          oddeleni_id: string
          recorded_by: string | null
          status: string
          student_id: string
          updated_at: string
          vyzvedavajici_id: string | null
        }
        ComputedFields: never
        Insert: {
          cas_odchodu?: string | null
          cas_prichodu?: string | null
          created_at?: string
          datum: string
          id?: string
          note?: string | null
          odchod_zpusob?: string | null
          oddeleni_id: string
          recorded_by?: string | null
          status?: string
          student_id: string
          updated_at?: string
          vyzvedavajici_id?: string | null
        }
        Update: {
          cas_odchodu?: string | null
          cas_prichodu?: string | null
          created_at?: string
          datum?: string
          id?: string
          note?: string | null
          odchod_zpusob?: string | null
          oddeleni_id?: string
          recorded_by?: string | null
          status?: string
          student_id?: string
          updated_at?: string
          vyzvedavajici_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "druzina_dochazka_oddeleni_id_fkey"
            columns: ["oddeleni_id"]
            isOneToOne: false
            referencedRelation: "druzina_oddeleni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_dochazka_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_dochazka_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_dochazka_vyzvedavajici_id_fkey"
            columns: ["vyzvedavajici_id"]
            isOneToOne: false
            referencedRelation: "poverena_osoba"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_enrollments: {
        Row: {
          created_at: string
          date_from: string
          date_to: string | null
          dny_dochazky: string[]
          enrolled_by: string
          id: string
          note: string | null
          odchod_doprovod: boolean
          odchod_sam: boolean
          odchod_sam_cas: string | null
          oddeleni_id: string
          school_year: string
          student_id: string
          unenrolled_by: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date_from: string
          date_to?: string | null
          dny_dochazky?: string[]
          enrolled_by: string
          id?: string
          note?: string | null
          odchod_doprovod?: boolean
          odchod_sam?: boolean
          odchod_sam_cas?: string | null
          oddeleni_id: string
          school_year: string
          student_id: string
          unenrolled_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date_from?: string
          date_to?: string | null
          dny_dochazky?: string[]
          enrolled_by?: string
          id?: string
          note?: string | null
          odchod_doprovod?: boolean
          odchod_sam?: boolean
          odchod_sam_cas?: string | null
          oddeleni_id?: string
          school_year?: string
          student_id?: string
          unenrolled_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_enrollments_enrolled_by_fkey"
            columns: ["enrolled_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_enrollments_oddeleni_id_fkey"
            columns: ["oddeleni_id"]
            isOneToOne: false
            referencedRelation: "druzina_oddeleni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_enrollments_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_enrollments_unenrolled_by_fkey"
            columns: ["unenrolled_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_oddeleni: {
        Row: {
          created_at: string
          id: string
          name: string
          school_year: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          school_year: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          school_year?: string
        }
        Relationships: []
      }
      druzina_oddeleni_provoz: {
        Row: {
          cas_do: string
          cas_od: string
          created_at: string
          den_v_tydnu: number
          id: string
          oddeleni_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cas_do: string
          cas_od: string
          created_at?: string
          den_v_tydnu: number
          id?: string
          oddeleni_id: string
          updated_at?: string
        }
        Update: {
          cas_do?: string
          cas_od?: string
          created_at?: string
          den_v_tydnu?: number
          id?: string
          oddeleni_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_oddeleni_provoz_oddeleni_id_fkey"
            columns: ["oddeleni_id"]
            isOneToOne: false
            referencedRelation: "druzina_oddeleni"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_prihlaska_vyzvedavajici: {
        Row: {
          created_at: string
          id: string
          jmeno: string
          prihlaska_id: string
          telefon: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          jmeno: string
          prihlaska_id: string
          telefon: string
        }
        Update: {
          created_at?: string
          id?: string
          jmeno?: string
          prihlaska_id?: string
          telefon?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_prihlaska_vyzvedavajici_prihlaska_id_fkey"
            columns: ["prihlaska_id"]
            isOneToOne: false
            referencedRelation: "druzina_prihlasky"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_prihlasky: {
        Row: {
          created_at: string
          decided_at: string | null
          decided_by: string | null
          dny_dochazky: string[]
          dokument_id: string | null
          guardian_id: string
          id: string
          odchod_doprovod: boolean
          odchod_sam: boolean
          odchod_sam_cas: string | null
          school_year: string
          souhlas_gdpr_rozsireni: boolean | null
          souhlas_uplata: boolean
          souhlas_vnitrni_rad: boolean
          souhlas_vnitrni_rad_verze: string | null
          stav: string
          student_id: string
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dny_dochazky?: string[]
          dokument_id?: string | null
          guardian_id: string
          id?: string
          odchod_doprovod?: boolean
          odchod_sam?: boolean
          odchod_sam_cas?: string | null
          school_year: string
          souhlas_gdpr_rozsireni?: boolean | null
          souhlas_uplata?: boolean
          souhlas_vnitrni_rad?: boolean
          souhlas_vnitrni_rad_verze?: string | null
          stav?: string
          student_id: string
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          dny_dochazky?: string[]
          dokument_id?: string | null
          guardian_id?: string
          id?: string
          odchod_doprovod?: boolean
          odchod_sam?: boolean
          odchod_sam_cas?: string | null
          school_year?: string
          souhlas_gdpr_rozsireni?: boolean | null
          souhlas_uplata?: boolean
          souhlas_vnitrni_rad?: boolean
          souhlas_vnitrni_rad_verze?: string | null
          stav?: string
          student_id?: string
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_prihlasky_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_prihlasky_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_prihlasky_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_prihlasky_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_prihlasky_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_skolni_rok: {
        Row: {
          created_at: string
          id: string
          locked: boolean
          locked_at: string | null
          locked_by: string | null
          oddeleni_id: string
          school_year: string
          unlocked_at: string | null
          unlocked_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          oddeleni_id: string
          school_year: string
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          oddeleni_id?: string
          school_year?: string
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "druzina_skolni_rok_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_skolni_rok_oddeleni_id_fkey"
            columns: ["oddeleni_id"]
            isOneToOne: false
            referencedRelation: "druzina_oddeleni"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_skolni_rok_unlocked_by_fkey"
            columns: ["unlocked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_vyzvedavajici: {
        Row: {
          created_at: string
          enrollment_id: string
          id: string
          jmeno: string
          telefon: string
          zruseno_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          enrollment_id: string
          id?: string
          jmeno: string
          telefon: string
          zruseno_at?: string | null
        }
        Update: {
          created_at?: string
          enrollment_id?: string
          id?: string
          jmeno?: string
          telefon?: string
          zruseno_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "druzina_vyzvedavajici_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "druzina_enrollments"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_zaznamy: {
        Row: {
          cas_do: string | null
          cas_od: string | null
          created_at: string
          datum: string
          den_v_tydnu: string
          id: string
          nazev: string
          oddeleni_id: string
          popis: string | null
          school_year: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cas_do?: string | null
          cas_od?: string | null
          created_at?: string
          datum: string
          den_v_tydnu: string
          id?: string
          nazev: string
          oddeleni_id: string
          popis?: string | null
          school_year: string
          updated_at?: string
        }
        Update: {
          cas_do?: string | null
          cas_od?: string | null
          created_at?: string
          datum?: string
          den_v_tydnu?: string
          id?: string
          nazev?: string
          oddeleni_id?: string
          popis?: string | null
          school_year?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_zaznamy_oddeleni_id_fkey"
            columns: ["oddeleni_id"]
            isOneToOne: false
            referencedRelation: "druzina_oddeleni"
            referencedColumns: ["id"]
          },
        ]
      }
      druzina_zaznamy_changes: {
        Row: {
          changed_at: string
          changed_by: string
          duvod_zmeny: string
          hodnota_po: string
          hodnota_pred: string | null
          id: string
          pole: string
          zaznam_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by: string
          duvod_zmeny: string
          hodnota_po: string
          hodnota_pred?: string | null
          id?: string
          pole: string
          zaznam_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string
          duvod_zmeny?: string
          hodnota_po?: string
          hodnota_pred?: string | null
          id?: string
          pole?: string
          zaznam_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "druzina_zaznamy_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "druzina_zaznamy_changes_zaznam_id_fkey"
            columns: ["zaznam_id"]
            isOneToOne: false
            referencedRelation: "druzina_zaznamy"
            referencedColumns: ["id"]
          },
        ]
      }
      ds_zpravy: {
        Row: {
          chyba: string | null
          created_at: string
          datum_dodani: string | null
          dokument_id: string | null
          ds_zprava_id: number
          id: string
          odesilatel_id_ds: string | null
          odesilatel_nazev: string | null
          predmet: string | null
          raw_payload: NonNullable<Json>
          typ_zpravy: string | null
          zpracovano: boolean
        }
        ComputedFields: never
        Insert: {
          chyba?: string | null
          created_at?: string
          datum_dodani?: string | null
          dokument_id?: string | null
          ds_zprava_id: number
          id?: string
          odesilatel_id_ds?: string | null
          odesilatel_nazev?: string | null
          predmet?: string | null
          raw_payload: NonNullable<Json>
          typ_zpravy?: string | null
          zpracovano?: boolean
        }
        Update: {
          chyba?: string | null
          created_at?: string
          datum_dodani?: string | null
          dokument_id?: string | null
          ds_zprava_id?: number
          id?: string
          odesilatel_id_ds?: string | null
          odesilatel_nazev?: string | null
          predmet?: string | null
          raw_payload?: NonNullable<Json>
          typ_zpravy?: string | null
          zpracovano?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "ds_zpravy_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ds_zpravy_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_audit: {
        Row: {
          akce: string
          at: string
          detail: Json | null
          id: number
          podnet_id: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          akce: string
          at?: string
          detail?: Json | null
          id?: number
          podnet_id: string
          staff_id?: string | null
        }
        Update: {
          akce?: string
          at?: string
          detail?: Json | null
          id?: number
          podnet_id?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duvera_audit_podnet_id_fkey"
            columns: ["podnet_id"]
            isOneToOne: false
            referencedRelation: "duvera_podnet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duvera_audit_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_ctenar: {
        Row: {
          created_at: string
          duvod_enc: string | null
          podnet_id: string
          pridal: string | null
          role: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duvod_enc?: string | null
          podnet_id: string
          pridal?: string | null
          role: string
          staff_id: string
        }
        Update: {
          created_at?: string
          duvod_enc?: string | null
          podnet_id?: string
          pridal?: string | null
          role?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duvera_ctenar_podnet_id_fkey"
            columns: ["podnet_id"]
            isOneToOne: false
            referencedRelation: "duvera_podnet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duvera_ctenar_pridal_fkey"
            columns: ["pridal"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duvera_ctenar_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_kontrola: {
        Row: {
          created_at: string
          datum: string
          druha_osoba: string | null
          id: string
          pocet_listku: number
          poznamka: string | null
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum: string
          druha_osoba?: string | null
          id?: string
          pocet_listku?: number
          poznamka?: string | null
          staff_id: string
        }
        Update: {
          created_at?: string
          datum?: string
          druha_osoba?: string | null
          id?: string
          pocet_listku?: number
          poznamka?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duvera_kontrola_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_mesicni_zprava: {
        Row: {
          data: NonNullable<Json>
          komentar: string | null
          mesic: string
          zverejneno_at: string
          zverejnil: string
        }
        ComputedFields: never
        Insert: {
          data: NonNullable<Json>
          komentar?: string | null
          mesic: string
          zverejneno_at?: string
          zverejnil: string
        }
        Update: {
          data?: NonNullable<Json>
          komentar?: string | null
          mesic?: string
          zverejneno_at?: string
          zverejnil?: string
        }
        Relationships: [
          {
            foreignKeyName: "duvera_mesicni_zprava_zverejnil_fkey"
            columns: ["zverejnil"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_nastaveni: {
        Row: {
          fotky: NonNullable<Json>
          id: boolean
          lhuta_eskalace_dny: number
          lhuta_pripominka_dny: number
          max_vyloucenych: number
          nahradnici: string[]
          retence_mesice: number
          updated_at: string
          uzky_seznam: string[]
        }
        ComputedFields: never
        Insert: {
          fotky?: NonNullable<Json>
          id?: boolean
          lhuta_eskalace_dny?: number
          lhuta_pripominka_dny?: number
          max_vyloucenych?: number
          nahradnici?: string[]
          retence_mesice?: number
          updated_at?: string
          uzky_seznam?: string[]
        }
        Update: {
          fotky?: NonNullable<Json>
          id?: boolean
          lhuta_eskalace_dny?: number
          lhuta_pripominka_dny?: number
          max_vyloucenych?: number
          nahradnici?: string[]
          retence_mesice?: number
          updated_at?: string
          uzky_seznam?: string[]
        }
        Relationships: []
      }
      duvera_overeni: {
        Row: {
          created_at: string
          expires_at: string
          id: string
          kod_hash: string
          pokusy: number
          pouzito_at: string | null
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at: string
          id?: string
          kod_hash: string
          pokusy?: number
          pouzito_at?: string | null
          staff_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          id?: string
          kod_hash?: string
          pokusy?: number
          pouzito_at?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "duvera_overeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_podnet: {
        Row: {
          anonymizovano_at: string | null
          code_hmac: string | null
          created_at: string
          id: string
          pisatel_navrh_uzavrit_at: string | null
          posledni_pisatel_at: string | null
          posledni_skola_at: string | null
          prijato_datum: string
          pripominka_stupen: number
          prvni_reakce_at: string | null
          smazat_po: string | null
          stav: string
          tema: string | null
          trida_text: string | null
          typ_pisatele: string
          uzavreno_at: string | null
          vyrazeno_at: string | null
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          anonymizovano_at?: string | null
          code_hmac?: string | null
          created_at?: string
          id?: string
          pisatel_navrh_uzavrit_at?: string | null
          posledni_pisatel_at?: string | null
          posledni_skola_at?: string | null
          prijato_datum?: string
          pripominka_stupen?: number
          prvni_reakce_at?: string | null
          smazat_po?: string | null
          stav?: string
          tema?: string | null
          trida_text?: string | null
          typ_pisatele?: string
          uzavreno_at?: string | null
          vyrazeno_at?: string | null
          zdroj: string
        }
        Update: {
          anonymizovano_at?: string | null
          code_hmac?: string | null
          created_at?: string
          id?: string
          pisatel_navrh_uzavrit_at?: string | null
          posledni_pisatel_at?: string | null
          posledni_skola_at?: string | null
          prijato_datum?: string
          pripominka_stupen?: number
          prvni_reakce_at?: string | null
          smazat_po?: string | null
          stav?: string
          tema?: string | null
          trida_text?: string | null
          typ_pisatele?: string
          uzavreno_at?: string | null
          vyrazeno_at?: string | null
          zdroj?: string
        }
        Relationships: []
      }
      duvera_pokus: {
        Row: {
          druh: string
          klic: string
          okno: string
          pocet: number
        }
        ComputedFields: never
        Insert: {
          druh: string
          klic: string
          okno: string
          pocet?: number
        }
        Update: {
          druh?: string
          klic?: string
          okno?: string
          pocet?: number
        }
        Relationships: []
      }
      duvera_zavazek: {
        Row: {
          potvrzeno_at: string
          staff_id: string
          verze: number
        }
        ComputedFields: never
        Insert: {
          potvrzeno_at?: string
          staff_id: string
          verze: number
        }
        Update: {
          potvrzeno_at?: string
          staff_id?: string
          verze?: number
        }
        Relationships: [
          {
            foreignKeyName: "duvera_zavazek_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      duvera_zprava: {
        Row: {
          autor: string
          body_enc: string
          created_at: string
          id: string
          interni: boolean
          podnet_id: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          autor: string
          body_enc: string
          created_at?: string
          id?: string
          interni?: boolean
          podnet_id: string
          staff_id?: string | null
        }
        Update: {
          autor?: string
          body_enc?: string
          created_at?: string
          id?: string
          interni?: boolean
          podnet_id?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "duvera_zprava_podnet_id_fkey"
            columns: ["podnet_id"]
            isOneToOne: false
            referencedRelation: "duvera_podnet"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "duvera_zprava_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      email_events: {
        Row: {
          email_address: string
          event_type: string
          guardian_id: string | null
          id: string
          metadata: Json | null
          occurred_at: string
          resend_id: string | null
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          email_address: string
          event_type: string
          guardian_id?: string | null
          id?: string
          metadata?: Json | null
          occurred_at?: string
          resend_id?: string | null
          source_id: string
          source_type: string
        }
        Update: {
          email_address?: string
          event_type?: string
          guardian_id?: string | null
          id?: string
          metadata?: Json | null
          occurred_at?: string
          resend_id?: string | null
          source_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_events_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_applications: {
        Row: {
          budouci_rocnik: number | null
          created_at: string
          dalsi_informace: string | null
          datum_narozeni: string
          dite_bydli_jinde: boolean
          dite_jmeno: string
          dite_kontaktni_adresa_cislo: string | null
          dite_kontaktni_adresa_country: string
          dite_kontaktni_adresa_obec: string | null
          dite_kontaktni_adresa_psc: string | null
          dite_kontaktni_adresa_ruian_kod: string | null
          dite_kontaktni_adresa_ulice: string | null
          dite_kontaktni_adresa_validated_at: string | null
          dite_prijmeni: string
          dite_trvale_bydliste_cislo: string
          dite_trvale_bydliste_obec: string
          dite_trvale_bydliste_psc: string
          dite_trvale_bydliste_ruian_kod: string
          dite_trvale_bydliste_ulice: string | null
          dite_trvale_bydliste_validated_at: string
          dosavadni_skola: string | null
          druhy_zastupce_duvod: string | null
          druhy_zastupce_prohlaseno_at: string | null
          id: string
          individualni_vzdelavani: boolean | null
          jsou_zastupci_rodice: boolean | null
          lekar: string | null
          melo_odklad: boolean
          migrated_at: string | null
          misto_narozeni: string | null
          odklad_lekar_dokument_id: string | null
          odklad_lekar_stav: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_ppp_dokument_id: string | null
          odklad_ppp_stav: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_rezim: string | null
          pohlavi: string | null
          predchozi_skola_izo: string | null
          predchozi_skola_stat: string | null
          predchozi_skola_volba: string | null
          prestup_doporuceni_stav:
            | Database["public"]["Enums"]["enrollment_prestup_doporuceni"]
            | null
          prestup_k_datu: string | null
          prilis_mlade_potvrzeno: boolean
          registracni_cislo: string | null
          registracni_cislo_email_at: string | null
          rodne_cislo: string | null
          soucasna_skola: string | null
          soucasna_trida: string | null
          spadova_skola_izo: string | null
          spadova_skola_navrh: string[]
          spadova_skola_zdroj: string | null
          specificke_potreby: Database["public"]["Enums"]["enrollment_specificke_potreby"]
          spis_id: string | null
          statni_obcanstvi: string | null
          stav: Database["public"]["Enums"]["enrollment_stav"]
          student_id: string | null
          typ: Database["public"]["Enums"]["enrollment_typ"]
          updated_at: string
          vekova_kategorie:
            | Database["public"]["Enums"]["enrollment_vekova_kategorie"]
            | null
          vyzaduje_lekare: boolean
          vyzaduje_ppp: boolean
          vyzaduje_specialistu: boolean
          zdravotni_omezeni: string | null
          zdravotni_pojistovna: string | null
          enrollment_msmt_predvyplneni: {
            izop: string
            kod_zahajeni: string
            odhl: string
          } | null
        }
        ComputedFields: "enrollment_msmt_predvyplneni"
        Insert: {
          budouci_rocnik?: number | null
          created_at?: string
          dalsi_informace?: string | null
          datum_narozeni: string
          dite_bydli_jinde?: boolean
          dite_jmeno: string
          dite_kontaktni_adresa_cislo?: string | null
          dite_kontaktni_adresa_country?: string
          dite_kontaktni_adresa_obec?: string | null
          dite_kontaktni_adresa_psc?: string | null
          dite_kontaktni_adresa_ruian_kod?: string | null
          dite_kontaktni_adresa_ulice?: string | null
          dite_kontaktni_adresa_validated_at?: string | null
          dite_prijmeni: string
          dite_trvale_bydliste_cislo: string
          dite_trvale_bydliste_obec: string
          dite_trvale_bydliste_psc: string
          dite_trvale_bydliste_ruian_kod: string
          dite_trvale_bydliste_ulice?: string | null
          dite_trvale_bydliste_validated_at: string
          dosavadni_skola?: string | null
          druhy_zastupce_duvod?: string | null
          druhy_zastupce_prohlaseno_at?: string | null
          id?: string
          individualni_vzdelavani?: boolean | null
          jsou_zastupci_rodice?: boolean | null
          lekar?: string | null
          melo_odklad?: boolean
          migrated_at?: string | null
          misto_narozeni?: string | null
          odklad_lekar_dokument_id?: string | null
          odklad_lekar_stav?: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_ppp_dokument_id?: string | null
          odklad_ppp_stav?: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_rezim?: string | null
          pohlavi?: string | null
          predchozi_skola_izo?: string | null
          predchozi_skola_stat?: string | null
          predchozi_skola_volba?: string | null
          prestup_doporuceni_stav?:
            | Database["public"]["Enums"]["enrollment_prestup_doporuceni"]
            | null
          prestup_k_datu?: string | null
          prilis_mlade_potvrzeno?: boolean
          registracni_cislo?: string | null
          registracni_cislo_email_at?: string | null
          rodne_cislo?: string | null
          soucasna_skola?: string | null
          soucasna_trida?: string | null
          spadova_skola_izo?: string | null
          spadova_skola_navrh?: string[]
          spadova_skola_zdroj?: string | null
          specificke_potreby?: Database["public"]["Enums"]["enrollment_specificke_potreby"]
          spis_id?: string | null
          statni_obcanstvi?: string | null
          stav?: Database["public"]["Enums"]["enrollment_stav"]
          student_id?: string | null
          typ: Database["public"]["Enums"]["enrollment_typ"]
          updated_at?: string
          vekova_kategorie?:
            | Database["public"]["Enums"]["enrollment_vekova_kategorie"]
            | null
          vyzaduje_lekare?: boolean
          vyzaduje_ppp?: boolean
          vyzaduje_specialistu?: boolean
          zdravotni_omezeni?: string | null
          zdravotni_pojistovna?: string | null
        }
        Update: {
          budouci_rocnik?: number | null
          created_at?: string
          dalsi_informace?: string | null
          datum_narozeni?: string
          dite_bydli_jinde?: boolean
          dite_jmeno?: string
          dite_kontaktni_adresa_cislo?: string | null
          dite_kontaktni_adresa_country?: string
          dite_kontaktni_adresa_obec?: string | null
          dite_kontaktni_adresa_psc?: string | null
          dite_kontaktni_adresa_ruian_kod?: string | null
          dite_kontaktni_adresa_ulice?: string | null
          dite_kontaktni_adresa_validated_at?: string | null
          dite_prijmeni?: string
          dite_trvale_bydliste_cislo?: string
          dite_trvale_bydliste_obec?: string
          dite_trvale_bydliste_psc?: string
          dite_trvale_bydliste_ruian_kod?: string
          dite_trvale_bydliste_ulice?: string | null
          dite_trvale_bydliste_validated_at?: string
          dosavadni_skola?: string | null
          druhy_zastupce_duvod?: string | null
          druhy_zastupce_prohlaseno_at?: string | null
          id?: string
          individualni_vzdelavani?: boolean | null
          jsou_zastupci_rodice?: boolean | null
          lekar?: string | null
          melo_odklad?: boolean
          migrated_at?: string | null
          misto_narozeni?: string | null
          odklad_lekar_dokument_id?: string | null
          odklad_lekar_stav?: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_ppp_dokument_id?: string | null
          odklad_ppp_stav?: Database["public"]["Enums"]["enrollment_doklad_stav"]
          odklad_rezim?: string | null
          pohlavi?: string | null
          predchozi_skola_izo?: string | null
          predchozi_skola_stat?: string | null
          predchozi_skola_volba?: string | null
          prestup_doporuceni_stav?:
            | Database["public"]["Enums"]["enrollment_prestup_doporuceni"]
            | null
          prestup_k_datu?: string | null
          prilis_mlade_potvrzeno?: boolean
          registracni_cislo?: string | null
          registracni_cislo_email_at?: string | null
          rodne_cislo?: string | null
          soucasna_skola?: string | null
          soucasna_trida?: string | null
          spadova_skola_izo?: string | null
          spadova_skola_navrh?: string[]
          spadova_skola_zdroj?: string | null
          specificke_potreby?: Database["public"]["Enums"]["enrollment_specificke_potreby"]
          spis_id?: string | null
          statni_obcanstvi?: string | null
          stav?: Database["public"]["Enums"]["enrollment_stav"]
          student_id?: string | null
          typ?: Database["public"]["Enums"]["enrollment_typ"]
          updated_at?: string
          vekova_kategorie?:
            | Database["public"]["Enums"]["enrollment_vekova_kategorie"]
            | null
          vyzaduje_lekare?: boolean
          vyzaduje_ppp?: boolean
          vyzaduje_specialistu?: boolean
          zdravotni_omezeni?: string | null
          zdravotni_pojistovna?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_applications_odklad_lekar_dokument_id_fkey"
            columns: ["odklad_lekar_dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_applications_odklad_lekar_dokument_id_fkey"
            columns: ["odklad_lekar_dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_applications_odklad_ppp_dokument_id_fkey"
            columns: ["odklad_ppp_dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_applications_odklad_ppp_dokument_id_fkey"
            columns: ["odklad_ppp_dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_applications_registracni_cislo_fkey"
            columns: ["registracni_cislo"]
            isOneToOne: true
            referencedRelation: "enrollment_cisla_zasoba"
            referencedColumns: ["cislo"]
          },
          {
            foreignKeyName: "enrollment_applications_spis_id_fkey"
            columns: ["spis_id"]
            isOneToOne: false
            referencedRelation: "spisy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_applications_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_body: {
        Row: {
          application_id: string
          clen_id: string
          grafomotorika: number
          komunikace: number
          matematika: number
          pozornost: number
          samostatnost: number
          socialni: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          clen_id: string
          grafomotorika: number
          komunikace: number
          matematika: number
          pozornost: number
          samostatnost: number
          socialni: number
          updated_at?: string
        }
        Update: {
          application_id?: string
          clen_id?: string
          grafomotorika?: number
          komunikace?: number
          matematika?: number
          pozornost?: number
          samostatnost?: number
          socialni?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_body_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "enrollment_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_body_clen_id_fkey"
            columns: ["clen_id"]
            isOneToOne: false
            referencedRelation: "enrollment_komise"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_cisla_zasoba: {
        Row: {
          cislo: string
        }
        ComputedFields: never
        Insert: {
          cislo: string
        }
        Update: {
          cislo?: string
        }
        Relationships: []
      }
      enrollment_decisions: {
        Row: {
          application_id: string
          cilovy_school_year: string | null
          created_at: string
          datum_nastupu: string | null
          dokument_id: string | null
          duvod: string | null
          id: number
          rozhodl_user_id: string | null
          rozhodnuti: Database["public"]["Enums"]["enrollment_rozhodnuti"]
        }
        ComputedFields: never
        Insert: {
          application_id: string
          cilovy_school_year?: string | null
          created_at?: string
          datum_nastupu?: string | null
          dokument_id?: string | null
          duvod?: string | null
          id?: never
          rozhodl_user_id?: string | null
          rozhodnuti: Database["public"]["Enums"]["enrollment_rozhodnuti"]
        }
        Update: {
          application_id?: string
          cilovy_school_year?: string | null
          created_at?: string
          datum_nastupu?: string | null
          dokument_id?: string | null
          duvod?: string | null
          id?: never
          rozhodl_user_id?: string | null
          rozhodnuti?: Database["public"]["Enums"]["enrollment_rozhodnuti"]
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_decisions_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "enrollment_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_decisions_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_decisions_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_guardians: {
        Row: {
          address_cislo: string | null
          address_kontaktni_cislo: string | null
          address_kontaktni_country: string
          address_kontaktni_obec: string | null
          address_kontaktni_psc: string | null
          address_kontaktni_ruian_kod: string | null
          address_kontaktni_ulice: string | null
          address_kontaktni_validated_at: string | null
          address_obec: string | null
          address_psc: string | null
          address_ruian_kod: string | null
          address_ulice: string | null
          address_validated_at: string | null
          application_id: string
          auth_user_id: string | null
          created_at: string
          datova_schranka: string | null
          email: string
          existujici_guardian_id: string | null
          first_name: string | null
          id: string
          last_name: string | null
          poradi: number
          potvrzeno_at: string | null
          pozvanka_odeslana_at: string | null
          pribuzensky_vztah: string | null
          role_v_zadosti: Database["public"]["Enums"]["enrollment_guardian_role"]
          stav: Database["public"]["Enums"]["enrollment_guardian_stav"]
          telefon: string | null
        }
        ComputedFields: never
        Insert: {
          address_cislo?: string | null
          address_kontaktni_cislo?: string | null
          address_kontaktni_country?: string
          address_kontaktni_obec?: string | null
          address_kontaktni_psc?: string | null
          address_kontaktni_ruian_kod?: string | null
          address_kontaktni_ulice?: string | null
          address_kontaktni_validated_at?: string | null
          address_obec?: string | null
          address_psc?: string | null
          address_ruian_kod?: string | null
          address_ulice?: string | null
          address_validated_at?: string | null
          application_id: string
          auth_user_id?: string | null
          created_at?: string
          datova_schranka?: string | null
          email: string
          existujici_guardian_id?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          poradi: number
          potvrzeno_at?: string | null
          pozvanka_odeslana_at?: string | null
          pribuzensky_vztah?: string | null
          role_v_zadosti: Database["public"]["Enums"]["enrollment_guardian_role"]
          stav?: Database["public"]["Enums"]["enrollment_guardian_stav"]
          telefon?: string | null
        }
        Update: {
          address_cislo?: string | null
          address_kontaktni_cislo?: string | null
          address_kontaktni_country?: string
          address_kontaktni_obec?: string | null
          address_kontaktni_psc?: string | null
          address_kontaktni_ruian_kod?: string | null
          address_kontaktni_ulice?: string | null
          address_kontaktni_validated_at?: string | null
          address_obec?: string | null
          address_psc?: string | null
          address_ruian_kod?: string | null
          address_ulice?: string | null
          address_validated_at?: string | null
          application_id?: string
          auth_user_id?: string | null
          created_at?: string
          datova_schranka?: string | null
          email?: string
          existujici_guardian_id?: string | null
          first_name?: string | null
          id?: string
          last_name?: string | null
          poradi?: number
          potvrzeno_at?: string | null
          pozvanka_odeslana_at?: string | null
          pribuzensky_vztah?: string | null
          role_v_zadosti?: Database["public"]["Enums"]["enrollment_guardian_role"]
          stav?: Database["public"]["Enums"]["enrollment_guardian_stav"]
          telefon?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_guardians_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "enrollment_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_guardians_existujici_guardian_id_fkey"
            columns: ["existujici_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_hodnoceni: {
        Row: {
          application_id: string
          los: number | null
          navrh: Database["public"]["Enums"]["enrollment_rozhodnuti"] | null
          sourozenec: boolean
          updated_at: string
          vzdalenost: number | null
        }
        ComputedFields: never
        Insert: {
          application_id: string
          los?: number | null
          navrh?: Database["public"]["Enums"]["enrollment_rozhodnuti"] | null
          sourozenec?: boolean
          updated_at?: string
          vzdalenost?: number | null
        }
        Update: {
          application_id?: string
          los?: number | null
          navrh?: Database["public"]["Enums"]["enrollment_rozhodnuti"] | null
          sourozenec?: boolean
          updated_at?: string
          vzdalenost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_hodnoceni_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "enrollment_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_komise: {
        Row: {
          created_at: string
          hodnoti: boolean
          id: string
          jmeno: string
          rok_zapisu: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hodnoti?: boolean
          id?: string
          jmeno: string
          rok_zapisu: number
        }
        Update: {
          created_at?: string
          hodnoti?: boolean
          id?: string
          jmeno?: string
          rok_zapisu?: number
        }
        Relationships: []
      }
      enrollment_komise_log: {
        Row: {
          akce: string
          detail: NonNullable<Json>
          id: number
          kdo: string | null
          kdy: string
          rok_zapisu: number
        }
        ComputedFields: never
        Insert: {
          akce: string
          detail?: NonNullable<Json>
          id?: never
          kdo?: string | null
          kdy?: string
          rok_zapisu: number
        }
        Update: {
          akce?: string
          detail?: NonNullable<Json>
          id?: never
          kdo?: string | null
          kdy?: string
          rok_zapisu?: number
        }
        Relationships: []
      }
      enrollment_komise_vztahy: {
        Row: {
          application_id: string
          clen_id: string
          created_at: string
          duvod: string
        }
        ComputedFields: never
        Insert: {
          application_id: string
          clen_id: string
          created_at?: string
          duvod: string
        }
        Update: {
          application_id?: string
          clen_id?: string
          created_at?: string
          duvod?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_komise_vztahy_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "enrollment_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_komise_vztahy_clen_id_fkey"
            columns: ["clen_id"]
            isOneToOne: false
            referencedRelation: "enrollment_komise"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_legal_rules: {
        Row: {
          created_at: string
          id: string
          odklad_stare_pravidla_od_narozeni: string | null
          poznamka: string | null
          rok_zapisu: number
          zdroj_url: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          odklad_stare_pravidla_od_narozeni?: string | null
          poznamka?: string | null
          rok_zapisu: number
          zdroj_url?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          odklad_stare_pravidla_od_narozeni?: string | null
          poznamka?: string | null
          rok_zapisu?: number
          zdroj_url?: string | null
        }
        Relationships: []
      }
      enrollment_rizeni: {
        Row: {
          dokument_id: string | null
          los_pritomni: string | null
          losovano_at: string | null
          protokol_at: string | null
          rok_zapisu: number
          zverejneno_at: string | null
        }
        ComputedFields: never
        Insert: {
          dokument_id?: string | null
          los_pritomni?: string | null
          losovano_at?: string | null
          protokol_at?: string | null
          rok_zapisu: number
          zverejneno_at?: string | null
        }
        Update: {
          dokument_id?: string | null
          los_pritomni?: string | null
          losovano_at?: string | null
          protokol_at?: string | null
          rok_zapisu?: number
          zverejneno_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollment_rizeni_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollment_rizeni_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollment_settings: {
        Row: {
          id: number
          kapacita: number
          okno_do: string | null
          okno_od: string | null
          termin_nahlizeni: string | null
          termin_seznamu: string | null
          termin_zapisu: string | null
          updated_at: string
          updated_by: string | null
          zapis_otevren: boolean
        }
        ComputedFields: never
        Insert: {
          id?: number
          kapacita?: number
          okno_do?: string | null
          okno_od?: string | null
          termin_nahlizeni?: string | null
          termin_seznamu?: string | null
          termin_zapisu?: string | null
          updated_at?: string
          updated_by?: string | null
          zapis_otevren?: boolean
        }
        Update: {
          id?: number
          kapacita?: number
          okno_do?: string | null
          okno_od?: string | null
          termin_nahlizeni?: string | null
          termin_seznamu?: string | null
          termin_zapisu?: string | null
          updated_at?: string
          updated_by?: string | null
          zapis_otevren?: boolean
        }
        Relationships: []
      }
      enrollment_uzaverky: {
        Row: {
          rok_zapisu: number
          uzavrel: string | null
          uzavreno_at: string
        }
        ComputedFields: never
        Insert: {
          rok_zapisu: number
          uzavrel?: string | null
          uzavreno_at?: string
        }
        Update: {
          rok_zapisu?: number
          uzavrel?: string | null
          uzavreno_at?: string
        }
        Relationships: []
      }
      essl_cj_sekvence: {
        Row: {
          dalsi: number
          rok: number
        }
        ComputedFields: never
        Insert: {
          dalsi?: number
          rok: number
        }
        Update: {
          dalsi?: number
          rok?: number
        }
        Relationships: []
      }
      essl_sz_sekvence: {
        Row: {
          dalsi: number
          kod_agendy: string
          rok: number
        }
        ComputedFields: never
        Insert: {
          dalsi?: number
          kod_agendy: string
          rok: number
        }
        Update: {
          dalsi?: number
          kod_agendy?: string
          rok?: number
        }
        Relationships: []
      }
      essl_transakce: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          dokument_id: string | null
          id: number
          operace: Database["public"]["Enums"]["essl_operace"]
          skartacni_navrh_id: string | null
          spis_id: string | null
          uzivatel_id: string | null
          uzivatel_popis: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          dokument_id?: string | null
          id?: never
          operace: Database["public"]["Enums"]["essl_operace"]
          skartacni_navrh_id?: string | null
          spis_id?: string | null
          uzivatel_id?: string | null
          uzivatel_popis?: string | null
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          dokument_id?: string | null
          id?: never
          operace?: Database["public"]["Enums"]["essl_operace"]
          skartacni_navrh_id?: string | null
          spis_id?: string | null
          uzivatel_id?: string | null
          uzivatel_popis?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "essl_transakce_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "essl_transakce_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "essl_transakce_spis_id_fkey"
            columns: ["spis_id"]
            isOneToOne: false
            referencedRelation: "spisy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_essl_transakce_skartacni_navrh"
            columns: ["skartacni_navrh_id"]
            isOneToOne: false
            referencedRelation: "skartacni_navrhy"
            referencedColumns: ["id"]
          },
        ]
      }
      events: {
        Row: {
          created_at: string
          created_by: string
          date_from: string
          date_to: string | null
          default_amount: number | null
          description: string | null
          id: string
          name: string
          school_year: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          date_from: string
          date_to?: string | null
          default_amount?: number | null
          description?: string | null
          id?: string
          name: string
          school_year: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          date_from?: string
          date_to?: string | null
          default_amount?: number | null
          description?: string | null
          id?: string
          name?: string
          school_year?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      group_memberships: {
        Row: {
          created_at: string
          group_id: string
          id: string
          school_year: string
          student_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          school_year: string
          student_id: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          school_year?: string
          student_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "group_memberships_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "group_memberships_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      groups: {
        Row: {
          created_at: string
          id: string
          name: string
          school_year: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          school_year: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          school_year?: string
        }
        Relationships: []
      }
      guardian_notification_prefs: {
        Row: {
          channel_mode: string
          guardian_id: string
          mute_non_urgent: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          channel_mode?: string
          guardian_id: string
          mute_non_urgent?: boolean
          updated_at?: string
        }
        Update: {
          channel_mode?: string
          guardian_id?: string
          mute_non_urgent?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guardian_notification_prefs_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: true
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      guardian_questionnaire: {
        Row: {
          created_at: string
          guardian_id: string
          nabidka_exkurze: boolean
          nabidka_profese: boolean
          nabidka_upresneni: string | null
          nabidka_workshop: boolean
          sourozenci_mimo_skolu: NonNullable<Json>
          updated_at: string
          zavazne_sdeleni: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guardian_id: string
          nabidka_exkurze?: boolean
          nabidka_profese?: boolean
          nabidka_upresneni?: string | null
          nabidka_workshop?: boolean
          sourozenci_mimo_skolu?: NonNullable<Json>
          updated_at?: string
          zavazne_sdeleni?: string | null
        }
        Update: {
          created_at?: string
          guardian_id?: string
          nabidka_exkurze?: boolean
          nabidka_profese?: boolean
          nabidka_upresneni?: string | null
          nabidka_workshop?: boolean
          sourozenci_mimo_skolu?: NonNullable<Json>
          updated_at?: string
          zavazne_sdeleni?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guardian_questionnaire_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: true
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      guardians: {
        Row: {
          created_at: string
          data_box_id: string | null
          email: string | null
          first_name: string
          gdpr_consent_at: string | null
          gdpr_consent_version: string | null
          id: string
          last_name: string
          phone_primary: string | null
          phone_secondary: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_box_id?: string | null
          email?: string | null
          first_name: string
          gdpr_consent_at?: string | null
          gdpr_consent_version?: string | null
          id?: string
          last_name: string
          phone_primary?: string | null
          phone_secondary?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          data_box_id?: string | null
          email?: string | null
          first_name?: string
          gdpr_consent_at?: string | null
          gdpr_consent_version?: string | null
          id?: string
          last_name?: string
          phone_primary?: string | null
          phone_secondary?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      guardians_audit: {
        Row: {
          audit_id: string
          changed_at: string
          changed_by: string | null
          new_data: Json | null
          old_data: Json | null
          operation: string
        }
        ComputedFields: never
        Insert: {
          audit_id?: string
          changed_at?: string
          changed_by?: string | null
          new_data?: Json | null
          old_data?: Json | null
          operation: string
        }
        Update: {
          audit_id?: string
          changed_at?: string
          changed_by?: string | null
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
        }
        Relationships: []
      }
      jmenny_rejstrik: {
        Row: {
          adresa: string | null
          created_at: string
          email: string | null
          guardian_id: string | null
          ico: string | null
          id: string
          id_ds: string | null
          nazev: string
          poznamka: string | null
          typ: Database["public"]["Enums"]["jmenny_typ"]
        }
        ComputedFields: never
        Insert: {
          adresa?: string | null
          created_at?: string
          email?: string | null
          guardian_id?: string | null
          ico?: string | null
          id?: string
          id_ds?: string | null
          nazev: string
          poznamka?: string | null
          typ: Database["public"]["Enums"]["jmenny_typ"]
        }
        Update: {
          adresa?: string | null
          created_at?: string
          email?: string | null
          guardian_id?: string | null
          ico?: string | null
          id?: string
          id_ds?: string | null
          nazev?: string
          poznamka?: string | null
          typ?: Database["public"]["Enums"]["jmenny_typ"]
        }
        Relationships: [
          {
            foreignKeyName: "jmenny_rejstrik_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      kompetence_poznamky: {
        Row: {
          autor_id: string | null
          created_at: string
          id: string
          school_year: string
          semester: number
          student_id: string
          text: string
          updated_at: string
          vystup_id: string
        }
        ComputedFields: never
        Insert: {
          autor_id?: string | null
          created_at?: string
          id?: string
          school_year: string
          semester: number
          student_id: string
          text: string
          updated_at?: string
          vystup_id: string
        }
        Update: {
          autor_id?: string | null
          created_at?: string
          id?: string
          school_year?: string
          semester?: number
          student_id?: string
          text?: string
          updated_at?: string
          vystup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "kompetence_poznamky_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kompetence_poznamky_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "kompetence_poznamky_vystup_id_fkey"
            columns: ["vystup_id"]
            isOneToOne: false
            referencedRelation: "svp_vystupy"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_block_exceptions: {
        Row: {
          created_at: string
          created_by: string | null
          menu_date: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          menu_date: string
          student_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          menu_date?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lunch_block_exceptions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_group_date_blocks: {
        Row: {
          created_at: string
          created_by: string | null
          date_from: string
          date_to: string
          group_id: string
          id: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_from: string
          date_to: string
          group_id: string
          id?: string
          reason: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_from?: string
          date_to?: string
          group_id?: string
          id?: string
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "lunch_group_date_blocks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_group_weekday_blocks: {
        Row: {
          created_at: string
          created_by: string | null
          ended_at: string | null
          ended_by: string | null
          group_id: string
          id: string
          isodow: number
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ended_by?: string | null
          group_id: string
          id?: string
          isodow: number
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ended_by?: string | null
          group_id?: string
          id?: string
          isodow?: number
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lunch_group_weekday_blocks_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_menu_days: {
        Row: {
          id: string
          menu_date: string
          raw_text: string | null
          scraped_at: string
          soup: string | null
          soup_allergens: number[]
          source_url: string
          week_end: string
          week_start: string
          weekday: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          menu_date: string
          raw_text?: string | null
          scraped_at?: string
          soup?: string | null
          soup_allergens?: number[]
          source_url?: string
          week_end: string
          week_start: string
          weekday: number
        }
        Update: {
          id?: string
          menu_date?: string
          raw_text?: string | null
          scraped_at?: string
          soup?: string | null
          soup_allergens?: number[]
          source_url?: string
          week_end?: string
          week_start?: string
          weekday?: number
        }
        Relationships: []
      }
      lunch_menu_items: {
        Row: {
          allergens: number[]
          day_id: string
          description: string
          id: string
          option_no: number
        }
        ComputedFields: never
        Insert: {
          allergens?: number[]
          day_id: string
          description: string
          id?: string
          option_no: number
        }
        Update: {
          allergens?: number[]
          day_id?: string
          description?: string
          id?: string
          option_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "lunch_menu_items_day_id_fkey"
            columns: ["day_id"]
            isOneToOne: false
            referencedRelation: "lunch_menu_days"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_orders: {
        Row: {
          cancelled_at: string | null
          cancelled_by: string | null
          created_at: string
          created_by: string | null
          id: string
          menu_date: string
          school_year: string
          status: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          menu_date: string
          school_year: string
          status?: string
          student_id: string
        }
        Update: {
          cancelled_at?: string | null
          cancelled_by?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          menu_date?: string
          school_year?: string
          status?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lunch_orders_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      lunch_prices: {
        Row: {
          age_category: string
          id: string
          school_year: string
          unit_price: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          age_category: string
          id?: string
          school_year: string
          unit_price: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          age_category?: string
          id?: string
          school_year?: string
          unit_price?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      lunch_report_log: {
        Row: {
          detail: string | null
          meal_count: number
          older: number | null
          phone: string | null
          report_date: string
          sent_at: string
          sms_ok: boolean
          younger: number | null
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          meal_count: number
          older?: number | null
          phone?: string | null
          report_date: string
          sent_at?: string
          sms_ok?: boolean
          younger?: number | null
        }
        Update: {
          detail?: string | null
          meal_count?: number
          older?: number | null
          phone?: string | null
          report_date?: string
          sent_at?: string
          sms_ok?: boolean
          younger?: number | null
        }
        Relationships: []
      }
      lunch_settings: {
        Row: {
          id: number
          report_phone: string | null
          send_hour: number
          sms_enabled: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          report_phone?: string | null
          send_hour?: number
          sms_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          id?: number
          report_phone?: string | null
          send_hour?: number
          sms_enabled?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      mapa_pokroku_hodnoceni: {
        Row: {
          created_at: string
          hodnotil_id: string | null
          id: string
          poznamka: string | null
          school_year: string
          semester: number
          student_id: string
          stupen: Database["public"]["Enums"]["stupen_zvladnuti"]
          updated_at: string
          vystup_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hodnotil_id?: string | null
          id?: string
          poznamka?: string | null
          school_year: string
          semester: number
          student_id: string
          stupen: Database["public"]["Enums"]["stupen_zvladnuti"]
          updated_at?: string
          vystup_id: string
        }
        Update: {
          created_at?: string
          hodnotil_id?: string | null
          id?: string
          poznamka?: string | null
          school_year?: string
          semester?: number
          student_id?: string
          stupen?: Database["public"]["Enums"]["stupen_zvladnuti"]
          updated_at?: string
          vystup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mapa_pokroku_hodnoceni_hodnotil_id_fkey"
            columns: ["hodnotil_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_pokroku_hodnoceni_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_pokroku_hodnoceni_vystup_id_fkey"
            columns: ["vystup_id"]
            isOneToOne: false
            referencedRelation: "svp_vystupy"
            referencedColumns: ["id"]
          },
        ]
      }
      mapa_pokroku_log: {
        Row: {
          akce: string
          auth_user_id: string | null
          created_at: string
          hodnoceni_id: string
          id: string
          poznamka_new: string | null
          poznamka_old: string | null
          school_year: string
          semester: number
          staff_id: string | null
          student_id: string
          stupen_new: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          stupen_old: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          vystup_id: string
        }
        ComputedFields: never
        Insert: {
          akce: string
          auth_user_id?: string | null
          created_at?: string
          hodnoceni_id: string
          id?: string
          poznamka_new?: string | null
          poznamka_old?: string | null
          school_year: string
          semester: number
          staff_id?: string | null
          student_id: string
          stupen_new?: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          stupen_old?: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          vystup_id: string
        }
        Update: {
          akce?: string
          auth_user_id?: string | null
          created_at?: string
          hodnoceni_id?: string
          id?: string
          poznamka_new?: string | null
          poznamka_old?: string | null
          school_year?: string
          semester?: number
          staff_id?: string | null
          student_id?: string
          stupen_new?: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          stupen_old?: Database["public"]["Enums"]["stupen_zvladnuti"] | null
          vystup_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mapa_pokroku_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mapa_pokroku_log_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_events: {
        Row: {
          id: number
          kind: Database["public"]["Enums"]["micro_event_kind"]
          meta: Json | null
          occurred_at: string
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          kind: Database["public"]["Enums"]["micro_event_kind"]
          meta?: Json | null
          occurred_at?: string
          recipient_id: string
        }
        Update: {
          id?: never
          kind?: Database["public"]["Enums"]["micro_event_kind"]
          meta?: Json | null
          occurred_at?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_events_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "micro_recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_message_groups: {
        Row: {
          group_id: string
          message_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          message_id: string
        }
        Update: {
          group_id?: string
          message_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_message_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_message_groups_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_message_log: {
        Row: {
          action: string
          at: string
          detail: Json | null
          id: number
          message_id: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          detail?: Json | null
          id?: never
          message_id: string
          staff_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          detail?: Json | null
          id?: never
          message_id?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "micro_message_log_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_message_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_messages: {
        Row: {
          author_staff_id: string
          body: string
          cancelled_at: string | null
          created_at: string
          discord_channel_id: string | null
          discord_mirror_message_id: string | null
          discord_preview_token: string | null
          discord_preview_token_at: string | null
          discord_source_message_id: string | null
          discord_thread_id: string | null
          escalated_at: string | null
          exclude_absent: boolean
          held_by_quiet_hours: boolean
          id: string
          kind: Database["public"]["Enums"]["micro_kind"]
          link_preview: Json | null
          link_url: string | null
          mirror_dirty: boolean
          mirror_updated_at: string | null
          only_author: boolean
          poll_closed_posted_at: string | null
          poll_closes_at: string | null
          results_visibility: Database["public"]["Enums"]["micro_results_visibility"]
          retracted_at: string | null
          revision: number
          school_year: string
          send_at: string | null
          sent_at: string | null
          source: string
          status: Database["public"]["Enums"]["micro_status"]
          to_team: boolean
          updated_at: string
          urgent: boolean
        }
        ComputedFields: never
        Insert: {
          author_staff_id: string
          body?: string
          cancelled_at?: string | null
          created_at?: string
          discord_channel_id?: string | null
          discord_mirror_message_id?: string | null
          discord_preview_token?: string | null
          discord_preview_token_at?: string | null
          discord_source_message_id?: string | null
          discord_thread_id?: string | null
          escalated_at?: string | null
          exclude_absent?: boolean
          held_by_quiet_hours?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["micro_kind"]
          link_preview?: Json | null
          link_url?: string | null
          mirror_dirty?: boolean
          mirror_updated_at?: string | null
          only_author?: boolean
          poll_closed_posted_at?: string | null
          poll_closes_at?: string | null
          results_visibility?: Database["public"]["Enums"]["micro_results_visibility"]
          retracted_at?: string | null
          revision?: number
          school_year: string
          send_at?: string | null
          sent_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["micro_status"]
          to_team?: boolean
          updated_at?: string
          urgent?: boolean
        }
        Update: {
          author_staff_id?: string
          body?: string
          cancelled_at?: string | null
          created_at?: string
          discord_channel_id?: string | null
          discord_mirror_message_id?: string | null
          discord_preview_token?: string | null
          discord_preview_token_at?: string | null
          discord_source_message_id?: string | null
          discord_thread_id?: string | null
          escalated_at?: string | null
          exclude_absent?: boolean
          held_by_quiet_hours?: boolean
          id?: string
          kind?: Database["public"]["Enums"]["micro_kind"]
          link_preview?: Json | null
          link_url?: string | null
          mirror_dirty?: boolean
          mirror_updated_at?: string | null
          only_author?: boolean
          poll_closed_posted_at?: string | null
          poll_closes_at?: string | null
          results_visibility?: Database["public"]["Enums"]["micro_results_visibility"]
          retracted_at?: string | null
          revision?: number
          school_year?: string
          send_at?: string | null
          sent_at?: string | null
          source?: string
          status?: Database["public"]["Enums"]["micro_status"]
          to_team?: boolean
          updated_at?: string
          urgent?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "micro_messages_author_staff_id_fkey"
            columns: ["author_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_poll_options: {
        Row: {
          id: string
          label: string
          message_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          label: string
          message_id: string
          position: number
        }
        Update: {
          id?: string
          label?: string
          message_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "micro_poll_options_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_poll_votes: {
        Row: {
          id: number
          message_id: string
          option_id: string
          recipient_id: string
          student_id: string
          voted_at: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          message_id: string
          option_id: string
          recipient_id: string
          student_id: string
          voted_at?: string
        }
        Update: {
          id?: never
          message_id?: string
          option_id?: string
          recipient_id?: string
          student_id?: string
          voted_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_poll_votes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "micro_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "micro_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_recipient_students: {
        Row: {
          group_id: string
          message_id: string
          recipient_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          group_id: string
          message_id: string
          recipient_id: string
          student_id: string
        }
        Update: {
          group_id?: string
          message_id?: string
          recipient_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_recipient_students_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_recipient_students_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_recipient_students_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "micro_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_recipient_students_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_recipients: {
        Row: {
          best_state: number
          created_at: string
          email_at_send: string | null
          guardian_id: string | null
          id: string
          message_id: string
          phone_at_send: string | null
          plan_email: boolean
          plan_push: boolean
          staff_id: string | null
          token_enc: string | null
          token_expires_at: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          best_state?: number
          created_at?: string
          email_at_send?: string | null
          guardian_id?: string | null
          id?: string
          message_id: string
          phone_at_send?: string | null
          plan_email: boolean
          plan_push: boolean
          staff_id?: string | null
          token_enc?: string | null
          token_expires_at: string
          token_hash: string
        }
        Update: {
          best_state?: number
          created_at?: string
          email_at_send?: string | null
          guardian_id?: string | null
          id?: string
          message_id?: string
          phone_at_send?: string | null
          plan_email?: boolean
          plan_push?: boolean
          staff_id?: string | null
          token_enc?: string | null
          token_expires_at?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_recipients_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_recipients_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_recipients_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_replies: {
        Row: {
          body: string
          channel: string
          id: string
          message_id: string
          meta: Json | null
          notified_at: string | null
          received_at: string
          recipient_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          channel: string
          id?: string
          message_id: string
          meta?: Json | null
          notified_at?: string | null
          received_at?: string
          recipient_id: string
        }
        Update: {
          body?: string
          channel?: string
          id?: string
          message_id?: string
          meta?: Json | null
          notified_at?: string | null
          received_at?: string
          recipient_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "micro_replies_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_replies_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "micro_recipients"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_abra_ciselnik: {
        Row: {
          druh: string
          kod: string
          nazev: string | null
        }
        ComputedFields: never
        Insert: {
          druh: string
          kod: string
          nazev?: string | null
        }
        Update: {
          druh?: string
          kod?: string
          nazev?: string | null
        }
        Relationships: []
      }
      mu_abra_override: {
        Row: {
          cil_akce_id: string | null
          cil_cinnost_id: string | null
          flexi_id: number
          kategorie_id: string | null
          period: string | null
          poznamka: string
          updated_at: string
          updated_by: string | null
          vyloucit: boolean
        }
        ComputedFields: never
        Insert: {
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          flexi_id: number
          kategorie_id?: string | null
          period?: string | null
          poznamka: string
          updated_at?: string
          updated_by?: string | null
          vyloucit?: boolean
        }
        Update: {
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          flexi_id?: number
          kategorie_id?: string | null
          period?: string | null
          poznamka?: string
          updated_at?: string
          updated_by?: string | null
          vyloucit?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "mu_abra_override_cil_akce_id_fkey"
            columns: ["cil_akce_id"]
            isOneToOne: false
            referencedRelation: "mu_akce"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_override_cil_cinnost_id_fkey"
            columns: ["cil_cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_override_flexi_id_fkey"
            columns: ["flexi_id"]
            isOneToOne: true
            referencedRelation: "mu_abra_radek"
            referencedColumns: ["flexi_id"]
          },
          {
            foreignKeyName: "mu_abra_override_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_override_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_abra_radek: {
        Row: {
          castka: number
          cinnost_abra: string | null
          dal_ucet: string | null
          dat_splat: string | null
          dat_ucto: string
          dat_uhr: string | null
          doklad: string | null
          duzp: string | null
          evidence_path: string | null
          firma: string | null
          flexi_id: number
          id_dokl: number | null
          last_update: string | null
          md_ucet: string | null
          modul: string | null
          popis: string | null
          posting_period: string | null
          rok: number
          seen_run: string | null
          smazano: boolean
          stav: string | null
          stredisko: string | null
          synced_at: string
          zakazka: string | null
          zuctovano: boolean | null
        }
        ComputedFields: never
        Insert: {
          castka: number
          cinnost_abra?: string | null
          dal_ucet?: string | null
          dat_splat?: string | null
          dat_ucto: string
          dat_uhr?: string | null
          doklad?: string | null
          duzp?: string | null
          evidence_path?: string | null
          firma?: string | null
          flexi_id: number
          id_dokl?: number | null
          last_update?: string | null
          md_ucet?: string | null
          modul?: string | null
          popis?: string | null
          posting_period?: string | null
          rok: number
          seen_run?: string | null
          smazano?: boolean
          stav?: string | null
          stredisko?: string | null
          synced_at?: string
          zakazka?: string | null
          zuctovano?: boolean | null
        }
        Update: {
          castka?: number
          cinnost_abra?: string | null
          dal_ucet?: string | null
          dat_splat?: string | null
          dat_ucto?: string
          dat_uhr?: string | null
          doklad?: string | null
          duzp?: string | null
          evidence_path?: string | null
          firma?: string | null
          flexi_id?: number
          id_dokl?: number | null
          last_update?: string | null
          md_ucet?: string | null
          modul?: string | null
          popis?: string | null
          posting_period?: string | null
          rok?: number
          seen_run?: string | null
          smazano?: boolean
          stav?: string | null
          stredisko?: string | null
          synced_at?: string
          zakazka?: string | null
          zuctovano?: boolean | null
        }
        Relationships: []
      }
      mu_abra_split: {
        Row: {
          castka: number
          cil_akce_id: string | null
          cil_cinnost_id: string | null
          flexi_id: number
          id: string
          kategorie_id: string
          poznamka: string | null
          ucet: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          castka: number
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          flexi_id: number
          id?: string
          kategorie_id: string
          poznamka?: string | null
          ucet: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          castka?: number
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          flexi_id?: number
          id?: string
          kategorie_id?: string
          poznamka?: string | null
          ucet?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mu_abra_split_cil_akce_id_fkey"
            columns: ["cil_akce_id"]
            isOneToOne: false
            referencedRelation: "mu_akce"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_split_cil_cinnost_id_fkey"
            columns: ["cil_cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_split_flexi_id_fkey"
            columns: ["flexi_id"]
            isOneToOne: false
            referencedRelation: "mu_abra_radek"
            referencedColumns: ["flexi_id"]
          },
          {
            foreignKeyName: "mu_abra_split_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_abra_split_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_abra_sync_log: {
        Row: {
          chyba: string | null
          id: string
          konec: string | null
          novych: number
          radku: number
          roky: number[]
          smazanych: number
          spustil: string
          stav: string
          zacatek: string
          zmenenych: number
        }
        ComputedFields: never
        Insert: {
          chyba?: string | null
          id: string
          konec?: string | null
          novych?: number
          radku?: number
          roky?: number[]
          smazanych?: number
          spustil?: string
          stav?: string
          zacatek?: string
          zmenenych?: number
        }
        Update: {
          chyba?: string | null
          id?: string
          konec?: string | null
          novych?: number
          radku?: number
          roky?: number[]
          smazanych?: number
          spustil?: string
          stav?: string
          zacatek?: string
          zmenenych?: number
        }
        Relationships: []
      }
      mu_akce: {
        Row: {
          abra_zakazka: string | null
          archiv: boolean
          created_at: string
          datum_do: string | null
          datum_od: string
          id: string
          nazev: string
          personalni_naklady: number | null
          personalni_period: string | null
          poznamka: string | null
          rozpocet_naklady: number | null
          rozpocet_prijmy: number | null
          typ: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abra_zakazka?: string | null
          archiv?: boolean
          created_at?: string
          datum_do?: string | null
          datum_od: string
          id?: string
          nazev: string
          personalni_naklady?: number | null
          personalni_period?: string | null
          poznamka?: string | null
          rozpocet_naklady?: number | null
          rozpocet_prijmy?: number | null
          typ?: string
          updated_at?: string
        }
        Update: {
          abra_zakazka?: string | null
          archiv?: boolean
          created_at?: string
          datum_do?: string | null
          datum_od?: string
          id?: string
          nazev?: string
          personalni_naklady?: number | null
          personalni_period?: string | null
          poznamka?: string | null
          rozpocet_naklady?: number | null
          rozpocet_prijmy?: number | null
          typ?: string
          updated_at?: string
        }
        Relationships: []
      }
      mu_akce_ss: {
        Row: {
          akce_id: string
          ss_kod: string
        }
        ComputedFields: never
        Insert: {
          akce_id: string
          ss_kod: string
        }
        Update: {
          akce_id?: string
          ss_kod?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_akce_ss_akce_id_fkey"
            columns: ["akce_id"]
            isOneToOne: false
            referencedRelation: "mu_akce"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_cinnost: {
        Row: {
          aktivni: boolean
          created_at: string
          id: string
          kod: string
          nazev: string
          poradi: number
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod: string
          nazev: string
          poradi?: number
        }
        Update: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod?: string
          nazev?: string
          poradi?: number
        }
        Relationships: []
      }
      mu_dotace_balik: {
        Row: {
          aktivni: boolean
          cinnost_id: string | null
          created_at: string
          id: string
          kod: string
          nazev: string
          poradi: number
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          cinnost_id?: string | null
          created_at?: string
          id?: string
          kod: string
          nazev: string
          poradi?: number
        }
        Update: {
          aktivni?: boolean
          cinnost_id?: string | null
          created_at?: string
          id?: string
          kod?: string
          nazev?: string
          poradi?: number
        }
        Relationships: [
          {
            foreignKeyName: "mu_dotace_balik_cinnost_id_fkey"
            columns: ["cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_dotace_balik_kategorie: {
        Row: {
          balik_id: string
          kategorie_id: string
        }
        ComputedFields: never
        Insert: {
          balik_id: string
          kategorie_id: string
        }
        Update: {
          balik_id?: string
          kategorie_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_dotace_balik_kategorie_balik_id_fkey"
            columns: ["balik_id"]
            isOneToOne: false
            referencedRelation: "mu_dotace_balik"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_dotace_balik_kategorie_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_dotace_balik_polozka: {
        Row: {
          balik_id: string
          polozka_id: string
        }
        ComputedFields: never
        Insert: {
          balik_id: string
          polozka_id: string
        }
        Update: {
          balik_id?: string
          polozka_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_dotace_balik_polozka_balik_id_fkey"
            columns: ["balik_id"]
            isOneToOne: false
            referencedRelation: "mu_dotace_balik"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_dotace_balik_polozka_polozka_id_fkey"
            columns: ["polozka_id"]
            isOneToOne: false
            referencedRelation: "vf_polozka"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_dotace_vyhled: {
        Row: {
          castka: number
          created_at: string
          datum: string
          id: string
          obdobi_do: string
          obdobi_od: string
          poznamka: string | null
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          castka: number
          created_at?: string
          datum: string
          id?: string
          obdobi_do: string
          obdobi_od: string
          poznamka?: string | null
          zdroj?: string
        }
        Update: {
          castka?: number
          created_at?: string
          datum?: string
          id?: string
          obdobi_do?: string
          obdobi_od?: string
          poznamka?: string | null
          zdroj?: string
        }
        Relationships: []
      }
      mu_kategorie: {
        Row: {
          aktivni: boolean
          created_at: string
          id: string
          kod: string
          nazev: string
          parent_id: string | null
          poradi: number
          typ: string
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod: string
          nazev: string
          parent_id?: string | null
          poradi?: number
          typ: string
        }
        Update: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod?: string
          nazev?: string
          parent_id?: string | null
          poradi?: number
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_kategorie_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_kontrola_inventura: {
        Row: {
          castka: number
          created_at: string
          created_by: string | null
          datum: string
          id: string
          poznamka: string | null
        }
        ComputedFields: never
        Insert: {
          castka: number
          created_at?: string
          created_by?: string | null
          datum: string
          id?: string
          poznamka?: string | null
        }
        Update: {
          castka?: number
          created_at?: string
          created_by?: string | null
          datum?: string
          id?: string
          poznamka?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mu_kontrola_inventura_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_kontrola_pocatek: {
        Row: {
          castka: number
          poznamka: string | null
          rok: number
          ucet: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          castka: number
          poznamka?: string | null
          rok: number
          ucet: string
          updated_at?: string
        }
        Update: {
          castka?: number
          poznamka?: string | null
          rok?: number
          ucet?: string
          updated_at?: string
        }
        Relationships: []
      }
      mu_nastaveni: {
        Row: {
          abra_uzavreny_rok: number | null
          dar_fondy: string[]
          dotace_sablona: string
          dotace_ucet: string
          horizont_mesicu: number
          id: number
          min_zustatek: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          abra_uzavreny_rok?: number | null
          dar_fondy?: string[]
          dotace_sablona?: string
          dotace_ucet?: string
          horizont_mesicu?: number
          id?: number
          min_zustatek?: number
          updated_at?: string
        }
        Update: {
          abra_uzavreny_rok?: number | null
          dar_fondy?: string[]
          dotace_sablona?: string
          dotace_ucet?: string
          horizont_mesicu?: number
          id?: number
          min_zustatek?: number
          updated_at?: string
        }
        Relationships: []
      }
      mu_obedy_rezie_davka: {
        Row: {
          created_at: string
          created_by: string | null
          due_date: string
          id: string
          pololeti: number
          popis: string
          skolni_rok: string
          ss_kod: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          due_date: string
          id?: string
          pololeti: number
          popis: string
          skolni_rok: string
          ss_kod: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          due_date?: string
          id?: string
          pololeti?: number
          popis?: string
          skolni_rok?: string
          ss_kod?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_obedy_rezie_davka_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_obedy_rezie_mesic: {
        Row: {
          na_obed: number
          obedu: number
          period: string
          potvrdil: string | null
          potvrzeno_at: string | null
          poznamka: string | null
          prispevek: number
          prispevek_rucne: number | null
          prispevek_zdroj: string
          rezie_abra: number | null
          rezie_rucne: number | null
          vypocteno_at: string
        }
        ComputedFields: never
        Insert: {
          na_obed: number
          obedu: number
          period: string
          potvrdil?: string | null
          potvrzeno_at?: string | null
          poznamka?: string | null
          prispevek: number
          prispevek_rucne?: number | null
          prispevek_zdroj: string
          rezie_abra?: number | null
          rezie_rucne?: number | null
          vypocteno_at?: string
        }
        Update: {
          na_obed?: number
          obedu?: number
          period?: string
          potvrdil?: string | null
          potvrzeno_at?: string | null
          poznamka?: string | null
          prispevek?: number
          prispevek_rucne?: number | null
          prispevek_zdroj?: string
          rezie_abra?: number | null
          rezie_rucne?: number | null
          vypocteno_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_obedy_rezie_mesic_potvrdil_fkey"
            columns: ["potvrdil"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_obedy_rezie_pohledavka: {
        Row: {
          castka_presna: number
          davka_id: string
          obligation_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          castka_presna: number
          davka_id: string
          obligation_id: string
          student_id: string
        }
        Update: {
          castka_presna?: number
          davka_id?: string
          obligation_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_obedy_rezie_pohledavka_davka_id_fkey"
            columns: ["davka_id"]
            isOneToOne: false
            referencedRelation: "mu_obedy_rezie_davka"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_obedy_rezie_pohledavka_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: true
            referencedRelation: "payment_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_obedy_rezie_pohledavka_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_obedy_rezie_zak: {
        Row: {
          doplatek: number
          obedu: number
          period: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          doplatek: number
          obedu: number
          period: string
          student_id: string
        }
        Update: {
          doplatek?: number
          obedu?: number
          period?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_obedy_rezie_zak_period_fkey"
            columns: ["period"]
            isOneToOne: false
            referencedRelation: "mu_obedy_rezie_mesic"
            referencedColumns: ["period"]
          },
          {
            foreignKeyName: "mu_obedy_rezie_zak_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_plan: {
        Row: {
          castka: number
          cinnost_id: string
          kategorie_id: string
          period: string
          typ: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          castka: number
          cinnost_id: string
          kategorie_id: string
          period: string
          typ?: string
          updated_at?: string
        }
        Update: {
          castka?: number
          cinnost_id?: string
          kategorie_id?: string
          period?: string
          typ?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_plan_cinnost_id_fkey"
            columns: ["cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_plan_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_pravidlo: {
        Row: {
          aktivni: boolean
          cil_akce_id: string | null
          cil_cinnost_id: string | null
          cinnost_abra: string | null
          created_at: string
          id: string
          kategorie_id: string | null
          poznamka: string | null
          stredisko: string | null
          ucet_prefix: string
          updated_at: string
          vyloucit: boolean
          zakazka: string | null
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          cinnost_abra?: string | null
          created_at?: string
          id?: string
          kategorie_id?: string | null
          poznamka?: string | null
          stredisko?: string | null
          ucet_prefix: string
          updated_at?: string
          vyloucit?: boolean
          zakazka?: string | null
        }
        Update: {
          aktivni?: boolean
          cil_akce_id?: string | null
          cil_cinnost_id?: string | null
          cinnost_abra?: string | null
          created_at?: string
          id?: string
          kategorie_id?: string | null
          poznamka?: string | null
          stredisko?: string | null
          ucet_prefix?: string
          updated_at?: string
          vyloucit?: boolean
          zakazka?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mu_pravidlo_cil_akce_id_fkey"
            columns: ["cil_akce_id"]
            isOneToOne: false
            referencedRelation: "mu_akce"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_pravidlo_cil_cinnost_id_fkey"
            columns: ["cil_cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_pravidlo_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
        ]
      }
      mu_ucet_zustatek: {
        Row: {
          datum: string
          poznamka: string | null
          zapsano: string
          zdroj: string
          zustatek: number
        }
        ComputedFields: never
        Insert: {
          datum: string
          poznamka?: string | null
          zapsano?: string
          zdroj?: string
          zustatek: number
        }
        Update: {
          datum?: string
          poznamka?: string | null
          zapsano?: string
          zdroj?: string
          zustatek?: number
        }
        Relationships: []
      }
      mu_vf_polozka_cinnost: {
        Row: {
          cinnost_id: string
          kategorie_id: string | null
          polozka_id: string
        }
        ComputedFields: never
        Insert: {
          cinnost_id: string
          kategorie_id?: string | null
          polozka_id: string
        }
        Update: {
          cinnost_id?: string
          kategorie_id?: string | null
          polozka_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "mu_vf_polozka_cinnost_cinnost_id_fkey"
            columns: ["cinnost_id"]
            isOneToOne: false
            referencedRelation: "mu_cinnost"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_vf_polozka_cinnost_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "mu_kategorie"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mu_vf_polozka_cinnost_polozka_id_fkey"
            columns: ["polozka_id"]
            isOneToOne: true
            referencedRelation: "vf_polozka"
            referencedColumns: ["id"]
          },
        ]
      }
      odchod_discord_zprava: {
        Row: {
          channel_id: string
          created_at: string
          druh: string
          id: string
          message_id: string
          smazano_at: string | null
          vyjimka_id: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          created_at?: string
          druh: string
          id?: string
          message_id: string
          smazano_at?: string | null
          vyjimka_id?: string | null
        }
        Update: {
          channel_id?: string
          created_at?: string
          druh?: string
          id?: string
          message_id?: string
          smazano_at?: string | null
          vyjimka_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "odchod_discord_zprava_vyjimka_id_fkey"
            columns: ["vyjimka_id"]
            isOneToOne: false
            referencedRelation: "odchod_vyjimka"
            referencedColumns: ["id"]
          },
        ]
      }
      odchod_nastaveni: {
        Row: {
          druzina_do: string
          druzina_od: string
          eskalace_min: number
          id: number
          obed_do: string
          obed_od: string
          obed_staff_ids: string[]
          souhrn_cas: string
          souhrn_odeslan_den: string | null
          uklid_den: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          druzina_do?: string
          druzina_od?: string
          eskalace_min?: number
          id?: number
          obed_do?: string
          obed_od?: string
          obed_staff_ids?: string[]
          souhrn_cas?: string
          souhrn_odeslan_den?: string | null
          uklid_den?: string | null
          updated_at?: string
        }
        Update: {
          druzina_do?: string
          druzina_od?: string
          eskalace_min?: number
          id?: number
          obed_do?: string
          obed_od?: string
          obed_staff_ids?: string[]
          souhrn_cas?: string
          souhrn_odeslan_den?: string | null
          uklid_den?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      odchod_povereni: {
        Row: {
          created_at: string
          id: string
          nahrazeno_at: string | null
          platne_od: string
          potvrdil_guardian_id: string | null
          student_id: string
          zadal_staff_id: string | null
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nahrazeno_at?: string | null
          platne_od: string
          potvrdil_guardian_id?: string | null
          student_id: string
          zadal_staff_id?: string | null
          zdroj: string
        }
        Update: {
          created_at?: string
          id?: string
          nahrazeno_at?: string | null
          platne_od?: string
          potvrdil_guardian_id?: string | null
          student_id?: string
          zadal_staff_id?: string | null
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "odchod_povereni_potvrdil_guardian_id_fkey"
            columns: ["potvrdil_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_povereni_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_povereni_zadal_staff_id_fkey"
            columns: ["zadal_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      odchod_pravidlo: {
        Row: {
          cas: string
          den_v_tydnu: number
          osoba_id: string | null
          povereni_id: string
          zpusob: string
        }
        ComputedFields: never
        Insert: {
          cas: string
          den_v_tydnu: number
          osoba_id?: string | null
          povereni_id: string
          zpusob: string
        }
        Update: {
          cas?: string
          den_v_tydnu?: number
          osoba_id?: string | null
          povereni_id?: string
          zpusob?: string
        }
        Relationships: [
          {
            foreignKeyName: "odchod_pravidlo_osoba_id_fkey"
            columns: ["osoba_id"]
            isOneToOne: false
            referencedRelation: "poverena_osoba"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_pravidlo_povereni_id_fkey"
            columns: ["povereni_id"]
            isOneToOne: false
            referencedRelation: "odchod_povereni"
            referencedColumns: ["id"]
          },
        ]
      }
      odchod_vyjimka: {
        Row: {
          cas: string
          created_at: string
          datum: string
          druzina_puvodni: Json | null
          eskalovano_at: string | null
          id: string
          jina_jmeno: string | null
          jina_telefon: string | null
          jina_vztah: string | null
          nahrazeno_id: string | null
          osoba_id: string | null
          poznamka: string | null
          prevzal_staff_id: string | null
          prevzato_at: string | null
          prevzato_kanal: string | null
          student_id: string
          zadal_guardian_id: string | null
          zadal_staff_id: string | null
          zdroj: string
          zpusob: string
          zruseno_at: string | null
        }
        ComputedFields: never
        Insert: {
          cas: string
          created_at?: string
          datum: string
          druzina_puvodni?: Json | null
          eskalovano_at?: string | null
          id?: string
          jina_jmeno?: string | null
          jina_telefon?: string | null
          jina_vztah?: string | null
          nahrazeno_id?: string | null
          osoba_id?: string | null
          poznamka?: string | null
          prevzal_staff_id?: string | null
          prevzato_at?: string | null
          prevzato_kanal?: string | null
          student_id: string
          zadal_guardian_id?: string | null
          zadal_staff_id?: string | null
          zdroj: string
          zpusob: string
          zruseno_at?: string | null
        }
        Update: {
          cas?: string
          created_at?: string
          datum?: string
          druzina_puvodni?: Json | null
          eskalovano_at?: string | null
          id?: string
          jina_jmeno?: string | null
          jina_telefon?: string | null
          jina_vztah?: string | null
          nahrazeno_id?: string | null
          osoba_id?: string | null
          poznamka?: string | null
          prevzal_staff_id?: string | null
          prevzato_at?: string | null
          prevzato_kanal?: string | null
          student_id?: string
          zadal_guardian_id?: string | null
          zadal_staff_id?: string | null
          zdroj?: string
          zpusob?: string
          zruseno_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "odchod_vyjimka_nahrazeno_id_fkey"
            columns: ["nahrazeno_id"]
            isOneToOne: false
            referencedRelation: "odchod_vyjimka"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_vyjimka_osoba_id_fkey"
            columns: ["osoba_id"]
            isOneToOne: false
            referencedRelation: "poverena_osoba"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_vyjimka_prevzal_staff_id_fkey"
            columns: ["prevzal_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_vyjimka_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_vyjimka_zadal_guardian_id_fkey"
            columns: ["zadal_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "odchod_vyjimka_zadal_staff_id_fkey"
            columns: ["zadal_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_matches: {
        Row: {
          donation_amount: number
          matched_amount: number
          matched_at: string
          matched_by: string | null
          obligation_id: string
          transaction_id: string
        }
        ComputedFields: never
        Insert: {
          donation_amount?: number
          matched_amount: number
          matched_at?: string
          matched_by?: string | null
          obligation_id: string
          transaction_id: string
        }
        Update: {
          donation_amount?: number
          matched_amount?: number
          matched_at?: string
          matched_by?: string | null
          obligation_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_matches_obligation_id_fkey"
            columns: ["obligation_id"]
            isOneToOne: false
            referencedRelation: "payment_obligations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_matches_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_obligations: {
        Row: {
          amount: number
          created_at: string
          created_by: string
          currency: string
          due_date: string
          id: string
          notified_at: string | null
          period: string | null
          popis: string | null
          reference_event_id: string | null
          school_year: string
          ss_kod: string | null
          student_id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by: string
          currency?: string
          due_date: string
          id?: string
          notified_at?: string | null
          period?: string | null
          popis?: string | null
          reference_event_id?: string | null
          school_year: string
          ss_kod?: string | null
          student_id: string
          type: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string
          currency?: string
          due_date?: string
          id?: string
          notified_at?: string | null
          period?: string | null
          popis?: string | null
          reference_event_id?: string | null
          school_year?: string
          ss_kod?: string | null
          student_id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_obligations_reference_event_id_fkey"
            columns: ["reference_event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_obligations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_transactions: {
        Row: {
          amount: number
          counterparty_account: string | null
          counterparty_name: string | null
          currency: string
          fio_transaction_id: string
          id: string
          ignored: boolean
          imported_at: string
          match_status: string
          note: string | null
          specific_symbol: string | null
          student_id: string | null
          transaction_date: string
          updated_at: string
          variable_symbol: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          counterparty_account?: string | null
          counterparty_name?: string | null
          currency?: string
          fio_transaction_id: string
          id?: string
          ignored?: boolean
          imported_at?: string
          match_status?: string
          note?: string | null
          specific_symbol?: string | null
          student_id?: string | null
          transaction_date: string
          updated_at?: string
          variable_symbol?: string | null
        }
        Update: {
          amount?: number
          counterparty_account?: string | null
          counterparty_name?: string | null
          currency?: string
          fio_transaction_id?: string
          id?: string
          ignored?: boolean
          imported_at?: string
          match_status?: string
          note?: string | null
          specific_symbol?: string | null
          student_id?: string | null
          transaction_date?: string
          updated_at?: string
          variable_symbol?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payment_transactions_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      potvrzeni_o_studiu: {
        Row: {
          datum_narozeni: string | null
          id: string
          jmeno_zaka: string
          kod: string
          plati_do: string
          rocnik: number | null
          skolni_rok: string
          student_id: string
          trida: string | null
          ucel: string | null
          vydal_guardian_id: string | null
          vydano_at: string
          zneplatneno_at: string | null
          zneplatneno_duvod: string | null
        }
        ComputedFields: never
        Insert: {
          datum_narozeni?: string | null
          id?: string
          jmeno_zaka: string
          kod: string
          plati_do: string
          rocnik?: number | null
          skolni_rok: string
          student_id: string
          trida?: string | null
          ucel?: string | null
          vydal_guardian_id?: string | null
          vydano_at?: string
          zneplatneno_at?: string | null
          zneplatneno_duvod?: string | null
        }
        Update: {
          datum_narozeni?: string | null
          id?: string
          jmeno_zaka?: string
          kod?: string
          plati_do?: string
          rocnik?: number | null
          skolni_rok?: string
          student_id?: string
          trida?: string | null
          ucel?: string | null
          vydal_guardian_id?: string | null
          vydano_at?: string
          zneplatneno_at?: string | null
          zneplatneno_duvod?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "potvrzeni_o_studiu_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "potvrzeni_o_studiu_vydal_guardian_id_fkey"
            columns: ["vydal_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      poverena_osoba: {
        Row: {
          created_at: string
          id: string
          jmeno: string
          telefon: string
          vztah: string | null
          zalozil_guardian_id: string | null
          zalozil_staff_id: string | null
          zruseno_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          jmeno: string
          telefon: string
          vztah?: string | null
          zalozil_guardian_id?: string | null
          zalozil_staff_id?: string | null
          zruseno_at?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          jmeno?: string
          telefon?: string
          vztah?: string | null
          zalozil_guardian_id?: string | null
          zalozil_staff_id?: string | null
          zruseno_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "poverena_osoba_zalozil_guardian_id_fkey"
            columns: ["zalozil_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poverena_osoba_zalozil_staff_id_fkey"
            columns: ["zalozil_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      poverena_osoba_zak: {
        Row: {
          created_at: string
          osoba_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          osoba_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          osoba_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "poverena_osoba_zak_osoba_id_fkey"
            columns: ["osoba_id"]
            isOneToOne: false
            referencedRelation: "poverena_osoba"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "poverena_osoba_zak_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_dokument: {
        Row: {
          created_at: string
          created_by: string | null
          datum_revize: string | null
          id: string
          interval_preskoleni_mesice: number | null
          kategorie_id: string
          nazev: string
          popis: string | null
          pro_rodice: boolean
          updated_at: string
          zruseno_k: string | null
          zruseno_poznamka: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          datum_revize?: string | null
          id?: string
          interval_preskoleni_mesice?: number | null
          kategorie_id: string
          nazev: string
          popis?: string | null
          pro_rodice?: boolean
          updated_at?: string
          zruseno_k?: string | null
          zruseno_poznamka?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          datum_revize?: string | null
          id?: string
          interval_preskoleni_mesice?: number | null
          kategorie_id?: string
          nazev?: string
          popis?: string | null
          pro_rodice?: boolean
          updated_at?: string
          zruseno_k?: string | null
          zruseno_poznamka?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_dokument_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_dokument_kategorie_id_fkey"
            columns: ["kategorie_id"]
            isOneToOne: false
            referencedRelation: "pravidla_kategorie"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_kategorie: {
        Row: {
          created_at: string
          id: string
          nazev: string
          poradi: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nazev: string
          poradi?: number
        }
        Update: {
          created_at?: string
          id?: string
          nazev?: string
          poradi?: number
        }
        Relationships: []
      }
      pravidla_kviz_ai_log: {
        Row: {
          at: string
          id: string
          staff_id: string | null
          verze_id: string | null
          vysledek: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          id?: string
          staff_id?: string | null
          verze_id?: string | null
          vysledek: string
        }
        Update: {
          at?: string
          id?: string
          staff_id?: string | null
          verze_id?: string | null
          vysledek?: string
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_kviz_ai_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_kviz_ai_log_verze_id_fkey"
            columns: ["verze_id"]
            isOneToOne: false
            referencedRelation: "pravidla_verze"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_notifikace_log: {
        Row: {
          dokument_id: string | null
          id: string
          kanal: string
          klic: string
          odeslano_at: string
          staff_id: string
          typ: string
          verze_id: string | null
        }
        ComputedFields: never
        Insert: {
          dokument_id?: string | null
          id?: string
          kanal?: string
          klic: string
          odeslano_at?: string
          staff_id: string
          typ: string
          verze_id?: string | null
        }
        Update: {
          dokument_id?: string | null
          id?: string
          kanal?: string
          klic?: string
          odeslano_at?: string
          staff_id?: string
          typ?: string
          verze_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_notifikace_log_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "pravidla_dokument"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_notifikace_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_notifikace_log_verze_id_fkey"
            columns: ["verze_id"]
            isOneToOne: false
            referencedRelation: "pravidla_verze"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_otazka: {
        Row: {
          id: string
          moznosti: string[]
          poradi: number
          spravna: number
          text: string
          updated_at: string
          upravil_staff_id: string | null
          verze_id: string
          vysvetleni: string | null
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          moznosti: string[]
          poradi: number
          spravna: number
          text: string
          updated_at?: string
          upravil_staff_id?: string | null
          verze_id: string
          vysvetleni?: string | null
          zdroj?: string
        }
        Update: {
          id?: string
          moznosti?: string[]
          poradi?: number
          spravna?: number
          text?: string
          updated_at?: string
          upravil_staff_id?: string | null
          verze_id?: string
          vysvetleni?: string | null
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_otazka_upravil_staff_id_fkey"
            columns: ["upravil_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_otazka_verze_id_fkey"
            columns: ["verze_id"]
            isOneToOne: false
            referencedRelation: "pravidla_verze"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_potvrzeni: {
        Row: {
          bez_scrollu: boolean
          created_at: string
          cyklus_od: string | null
          funkce_rucne: string | null
          id: string
          ip: unknown
          jmeno_rucne: string | null
          kviz: Json | null
          kviz_pokusu: number | null
          potvrzeno_at: string
          poznamka: string | null
          staff_id: string | null
          user_agent: string | null
          verze_id: string
          zapsal_staff_id: string | null
          zpusob: string
        }
        ComputedFields: never
        Insert: {
          bez_scrollu?: boolean
          created_at?: string
          cyklus_od?: string | null
          funkce_rucne?: string | null
          id?: string
          ip?: unknown
          jmeno_rucne?: string | null
          kviz?: Json | null
          kviz_pokusu?: number | null
          potvrzeno_at?: string
          poznamka?: string | null
          staff_id?: string | null
          user_agent?: string | null
          verze_id: string
          zapsal_staff_id?: string | null
          zpusob: string
        }
        Update: {
          bez_scrollu?: boolean
          created_at?: string
          cyklus_od?: string | null
          funkce_rucne?: string | null
          id?: string
          ip?: unknown
          jmeno_rucne?: string | null
          kviz?: Json | null
          kviz_pokusu?: number | null
          potvrzeno_at?: string
          poznamka?: string | null
          staff_id?: string | null
          user_agent?: string | null
          verze_id?: string
          zapsal_staff_id?: string | null
          zpusob?: string
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_potvrzeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_potvrzeni_verze_id_fkey"
            columns: ["verze_id"]
            isOneToOne: false
            referencedRelation: "pravidla_verze"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_potvrzeni_zapsal_staff_id_fkey"
            columns: ["zapsal_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_potvrzeni_zz: {
        Row: {
          bez_scrollu: boolean
          created_at: string
          deti: Json | null
          guardian_id: string | null
          id: string
          ip: unknown
          jmeno_rucne: string | null
          potvrzeno_at: string
          poznamka: string | null
          user_agent: string | null
          verze_id: string
          zapsal_staff_id: string | null
          zpusob: string
        }
        ComputedFields: never
        Insert: {
          bez_scrollu?: boolean
          created_at?: string
          deti?: Json | null
          guardian_id?: string | null
          id?: string
          ip?: unknown
          jmeno_rucne?: string | null
          potvrzeno_at?: string
          poznamka?: string | null
          user_agent?: string | null
          verze_id: string
          zapsal_staff_id?: string | null
          zpusob: string
        }
        Update: {
          bez_scrollu?: boolean
          created_at?: string
          deti?: Json | null
          guardian_id?: string | null
          id?: string
          ip?: unknown
          jmeno_rucne?: string | null
          potvrzeno_at?: string
          poznamka?: string | null
          user_agent?: string | null
          verze_id?: string
          zapsal_staff_id?: string | null
          zpusob?: string
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_potvrzeni_zz_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_potvrzeni_zz_verze_id_fkey"
            columns: ["verze_id"]
            isOneToOne: false
            referencedRelation: "pravidla_verze"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_potvrzeni_zz_zapsal_staff_id_fkey"
            columns: ["zapsal_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      pravidla_verze: {
        Row: {
          cilove_role: string[] | null
          cj: string | null
          dokument_id: string
          id: string
          kod: string
          lhuta_dni: number
          major: number
          minor: number
          nahral_staff_id: string | null
          nahrano_at: string
          oznaceni: string | null
          platnost_od: string
          pocet_stran: number
          popis_zmen: string
          priorita: boolean
          razitko_path: string | null
          schvalil: string | null
          sha256: string
          storage_path: string
          updated_at: string
          velikost_b: number
          vyzaduje_potvrzeni: boolean
          zamceno_at: string | null
          zverejnit_web: boolean
        }
        ComputedFields: never
        Insert: {
          cilove_role?: string[] | null
          cj?: string | null
          dokument_id: string
          id?: string
          kod: string
          lhuta_dni?: number
          major: number
          minor?: number
          nahral_staff_id?: string | null
          nahrano_at?: string
          oznaceni?: string | null
          platnost_od: string
          pocet_stran: number
          popis_zmen: string
          priorita?: boolean
          razitko_path?: string | null
          schvalil?: string | null
          sha256: string
          storage_path: string
          updated_at?: string
          velikost_b: number
          vyzaduje_potvrzeni: boolean
          zamceno_at?: string | null
          zverejnit_web?: boolean
        }
        Update: {
          cilove_role?: string[] | null
          cj?: string | null
          dokument_id?: string
          id?: string
          kod?: string
          lhuta_dni?: number
          major?: number
          minor?: number
          nahral_staff_id?: string | null
          nahrano_at?: string
          oznaceni?: string | null
          platnost_od?: string
          pocet_stran?: number
          popis_zmen?: string
          priorita?: boolean
          razitko_path?: string | null
          schvalil?: string | null
          sha256?: string
          storage_path?: string
          updated_at?: string
          velikost_b?: number
          vyzaduje_potvrzeni?: boolean
          zamceno_at?: string | null
          zverejnit_web?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "pravidla_verze_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "pravidla_dokument"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pravidla_verze_nahral_staff_id_fkey"
            columns: ["nahral_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          guardian_id: string | null
          id: string
          last_success_at: string | null
          p256dh: string
          platform: string | null
          revoke_reason: string | null
          revoked_at: string | null
          updated_at: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          guardian_id?: string | null
          id?: string
          last_success_at?: string | null
          p256dh: string
          platform?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          guardian_id?: string | null
          id?: string
          last_success_at?: string | null
          p256dh?: string
          platform?: string | null
          revoke_reason?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_blok: {
        Row: {
          cas_do: string
          cas_od: string
          created_at: string
          datum: string
          id: string
          nazev: string
          obsah: string | null
          potvrzeno_at: string | null
          potvrzeno_by: string | null
          sablona_id: string | null
          school_year: string
          stav: string
          tridni_zaznam_id: string | null
          typ_bloku: string
          vlastnik_group_id: string | null
        }
        ComputedFields: never
        Insert: {
          cas_do: string
          cas_od: string
          created_at?: string
          datum: string
          id?: string
          nazev: string
          obsah?: string | null
          potvrzeno_at?: string | null
          potvrzeno_by?: string | null
          sablona_id?: string | null
          school_year: string
          stav?: string
          tridni_zaznam_id?: string | null
          typ_bloku?: string
          vlastnik_group_id?: string | null
        }
        Update: {
          cas_do?: string
          cas_od?: string
          created_at?: string
          datum?: string
          id?: string
          nazev?: string
          obsah?: string | null
          potvrzeno_at?: string | null
          potvrzeno_by?: string | null
          sablona_id?: string | null
          school_year?: string
          stav?: string
          tridni_zaznam_id?: string | null
          typ_bloku?: string
          vlastnik_group_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_blok_potvrzeno_by_fkey"
            columns: ["potvrzeno_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_sablona_id_fkey"
            columns: ["sablona_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok_sablona"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_tridni_zaznam_id_fkey"
            columns: ["tridni_zaznam_id"]
            isOneToOne: false
            referencedRelation: "tridni_kniha_zaznamy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_vlastnik_group_id_fkey"
            columns: ["vlastnik_group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_blok_priznak: {
        Row: {
          blok_id: string
          id: string
          nastaveno_at: string
          nastavil_by: string
          osoba_staff_id: string | null
          poznamka: string | null
          typ_kod: string
        }
        ComputedFields: never
        Insert: {
          blok_id: string
          id?: string
          nastaveno_at?: string
          nastavil_by: string
          osoba_staff_id?: string | null
          poznamka?: string | null
          typ_kod: string
        }
        Update: {
          blok_id?: string
          id?: string
          nastaveno_at?: string
          nastavil_by?: string
          osoba_staff_id?: string | null
          poznamka?: string | null
          typ_kod?: string
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_blok_priznak_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_priznak_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "v_vykaz_ppc_blok"
            referencedColumns: ["blok_id"]
          },
          {
            foreignKeyName: "rozvrh_blok_priznak_nastavil_by_fkey"
            columns: ["nastavil_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_priznak_osoba_staff_id_fkey"
            columns: ["osoba_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_priznak_typ_kod_fkey"
            columns: ["typ_kod"]
            isOneToOne: false
            referencedRelation: "tridnice_priznak_typ"
            referencedColumns: ["kod"]
          },
        ]
      }
      rozvrh_blok_sablona: {
        Row: {
          cas_do: string
          cas_od: string
          created_at: string
          created_by: string | null
          den_v_tydnu: number
          group_id: string
          id: string
          nazev: string
          school_year: string
          typ_bloku: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          cas_do: string
          cas_od: string
          created_at?: string
          created_by?: string | null
          den_v_tydnu: number
          group_id: string
          id?: string
          nazev: string
          school_year: string
          typ_bloku?: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          cas_do?: string
          cas_od?: string
          created_at?: string
          created_by?: string | null
          den_v_tydnu?: number
          group_id?: string
          id?: string
          nazev?: string
          school_year?: string
          typ_bloku?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_blok_sablona_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_sablona_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_blok_sablona_pripojene: {
        Row: {
          blok_sablona_id: string
          created_at: string
          created_by: string | null
          group_id: string
        }
        ComputedFields: never
        Insert: {
          blok_sablona_id: string
          created_at?: string
          created_by?: string | null
          group_id: string
        }
        Update: {
          blok_sablona_id?: string
          created_at?: string
          created_by?: string | null
          group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_blok_sablona_pripojene_blok_sablona_id_fkey"
            columns: ["blok_sablona_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok_sablona"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_sablona_pripojene_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_sablona_pripojene_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_blok_skupiny: {
        Row: {
          blok_id: string
          group_id: string
        }
        ComputedFields: never
        Insert: {
          blok_id: string
          group_id: string
        }
        Update: {
          blok_id?: string
          group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_blok_skupiny_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_blok_skupiny_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "v_vykaz_ppc_blok"
            referencedColumns: ["blok_id"]
          },
          {
            foreignKeyName: "rozvrh_blok_skupiny_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_changes: {
        Row: {
          akce: string
          changed_at: string
          changed_by: string | null
          entita: string
          entita_id: string
          id: string
          stav_po: Json | null
          stav_pred: Json | null
        }
        ComputedFields: never
        Insert: {
          akce: string
          changed_at?: string
          changed_by?: string | null
          entita: string
          entita_id: string
          id?: string
          stav_po?: Json | null
          stav_pred?: Json | null
        }
        Update: {
          akce?: string
          changed_at?: string
          changed_by?: string | null
          entita?: string
          entita_id?: string
          id?: string
          stav_po?: Json | null
          stav_pred?: Json | null
        }
        Relationships: []
      }
      rozvrh_obsazeni: {
        Row: {
          blok_id: string
          created_at: string
          id: string
          je_suplovani: boolean
          pozice_na_bloku: string
          staff_id: string
          supluje_za_staff_id: string | null
          zapocitat_ppc: boolean
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          blok_id: string
          created_at?: string
          id?: string
          je_suplovani?: boolean
          pozice_na_bloku?: string
          staff_id: string
          supluje_za_staff_id?: string | null
          zapocitat_ppc?: boolean
          zdroj?: string
        }
        Update: {
          blok_id?: string
          created_at?: string
          id?: string
          je_suplovani?: boolean
          pozice_na_bloku?: string
          staff_id?: string
          supluje_za_staff_id?: string | null
          zapocitat_ppc?: boolean
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_obsazeni_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_obsazeni_blok_id_fkey"
            columns: ["blok_id"]
            isOneToOne: false
            referencedRelation: "v_vykaz_ppc_blok"
            referencedColumns: ["blok_id"]
          },
          {
            foreignKeyName: "rozvrh_obsazeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_obsazeni_supluje_za_staff_id_fkey"
            columns: ["supluje_za_staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      rozvrh_sablona_obsazeni: {
        Row: {
          blok_sablona_id: string
          id: string
          pozice_na_bloku: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          blok_sablona_id: string
          id?: string
          pozice_na_bloku?: string
          staff_id: string
        }
        Update: {
          blok_sablona_id?: string
          id?: string
          pozice_na_bloku?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "rozvrh_sablona_obsazeni_blok_sablona_id_fkey"
            columns: ["blok_sablona_id"]
            isOneToOne: false
            referencedRelation: "rozvrh_blok_sablona"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rozvrh_sablona_obsazeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      ruian_adresni_mista: {
        Row: {
          cislo_domovni: string
          cislo_orientacni: string | null
          imported_at: string
          kod_casti_obce: string | null
          kod_momc: string | null
          kod_obce: string
          kod_obvodu_prahy: string | null
          kod_ulice: string | null
          nazev_casti_obce: string | null
          nazev_momc: string | null
          nazev_obvodu_prahy: string | null
          nazev_ulice: string | null
          plati_od: string
          psc: string
          ruian_kod: number
          souradnice_x: number | null
          souradnice_y: number | null
          typ_so: string
          znak_cisla_orientacniho: string | null
        }
        ComputedFields: never
        Insert: {
          cislo_domovni: string
          cislo_orientacni?: string | null
          imported_at?: string
          kod_casti_obce?: string | null
          kod_momc?: string | null
          kod_obce: string
          kod_obvodu_prahy?: string | null
          kod_ulice?: string | null
          nazev_casti_obce?: string | null
          nazev_momc?: string | null
          nazev_obvodu_prahy?: string | null
          nazev_ulice?: string | null
          plati_od: string
          psc: string
          ruian_kod: number
          souradnice_x?: number | null
          souradnice_y?: number | null
          typ_so: string
          znak_cisla_orientacniho?: string | null
        }
        Update: {
          cislo_domovni?: string
          cislo_orientacni?: string | null
          imported_at?: string
          kod_casti_obce?: string | null
          kod_momc?: string | null
          kod_obce?: string
          kod_obvodu_prahy?: string | null
          kod_ulice?: string | null
          nazev_casti_obce?: string | null
          nazev_momc?: string | null
          nazev_obvodu_prahy?: string | null
          nazev_ulice?: string | null
          plati_od?: string
          psc?: string
          ruian_kod?: number
          souradnice_x?: number | null
          souradnice_y?: number | null
          typ_so?: string
          znak_cisla_orientacniho?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ruian_adresni_mista_kod_obce_fkey"
            columns: ["kod_obce"]
            isOneToOne: false
            referencedRelation: "ruian_obce"
            referencedColumns: ["kod_obce"]
          },
        ]
      }
      ruian_obce: {
        Row: {
          cleneni_rozsah_kod: string | null
          cleneni_typ_kod: string | null
          datum_vzniku: string | null
          imported_at: string
          kod_obce: string
          kod_okresu: string
          nazev_obce: string
          plati_od: string | null
          pou_kod: string | null
          status_kod: number
        }
        ComputedFields: never
        Insert: {
          cleneni_rozsah_kod?: string | null
          cleneni_typ_kod?: string | null
          datum_vzniku?: string | null
          imported_at?: string
          kod_obce: string
          kod_okresu: string
          nazev_obce: string
          plati_od?: string | null
          pou_kod?: string | null
          status_kod: number
        }
        Update: {
          cleneni_rozsah_kod?: string | null
          cleneni_typ_kod?: string | null
          datum_vzniku?: string | null
          imported_at?: string
          kod_obce?: string
          kod_okresu?: string
          nazev_obce?: string
          plati_od?: string | null
          pou_kod?: string | null
          status_kod?: number
        }
        Relationships: [
          {
            foreignKeyName: "ruian_obce_kod_okresu_fkey"
            columns: ["kod_okresu"]
            isOneToOne: false
            referencedRelation: "ruian_okresy"
            referencedColumns: ["kod_okresu"]
          },
        ]
      }
      ruian_okresy: {
        Row: {
          datum_vzniku: string | null
          imported_at: string
          kod_kraje: string
          kod_okresu: string
          nazev_okresu: string
          nuts_lau: string | null
          plati_od: string | null
        }
        ComputedFields: never
        Insert: {
          datum_vzniku?: string | null
          imported_at?: string
          kod_kraje: string
          kod_okresu: string
          nazev_okresu: string
          nuts_lau?: string | null
          plati_od?: string | null
        }
        Update: {
          datum_vzniku?: string | null
          imported_at?: string
          kod_kraje?: string
          kod_okresu?: string
          nazev_okresu?: string
          nuts_lau?: string | null
          plati_od?: string | null
        }
        Relationships: []
      }
      school_holidays: {
        Row: {
          created_at: string
          created_by: string | null
          datum: string
          id: string
          nazev: string
          school_year: string
          typ: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          datum: string
          id?: string
          nazev: string
          school_year: string
          typ: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          datum?: string
          id?: string
          nazev?: string
          school_year?: string
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "school_holidays_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      school_programs: {
        Row: {
          created_at: string
          id: string
          rvp_name: string
          svp_file_number: string | null
          svp_name: string
          svp_valid_from: string | null
          svp_valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          rvp_name: string
          svp_file_number?: string | null
          svp_name: string
          svp_valid_from?: string | null
          svp_valid_to?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          rvp_name?: string
          svp_file_number?: string | null
          svp_name?: string
          svp_valid_from?: string | null
          svp_valid_to?: string | null
        }
        Relationships: []
      }
      school_year_config: {
        Row: {
          active_year: string | null
          id: number
          updated_at: string
          updated_by: string | null
          visible_years: string[] | null
        }
        ComputedFields: never
        Insert: {
          active_year?: string | null
          id?: number
          updated_at?: string
          updated_by?: string | null
          visible_years?: string[] | null
        }
        Update: {
          active_year?: string | null
          id?: number
          updated_at?: string
          updated_by?: string | null
          visible_years?: string[] | null
        }
        Relationships: []
      }
      semester_attendance_summary: {
        Row: {
          created_at: string
          group_id: string
          id: string
          locked_at: string | null
          locked_by: string | null
          neoml_h: number | null
          oml_h: number | null
          school_year: string
          semester: number
          student_id: string
          transfer_hours_neoml: number
          transfer_hours_oml: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          neoml_h?: number | null
          oml_h?: number | null
          school_year: string
          semester: number
          student_id: string
          transfer_hours_neoml?: number
          transfer_hours_oml?: number
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          neoml_h?: number | null
          oml_h?: number | null
          school_year?: string
          semester?: number
          student_id?: string
          transfer_hours_neoml?: number
          transfer_hours_oml?: number
        }
        Relationships: [
          {
            foreignKeyName: "semester_attendance_summary_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "semester_attendance_summary_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "semester_attendance_summary_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      skartacni_navrh_polozky: {
        Row: {
          datum_zniceni: string | null
          dokument_id: string | null
          id: string
          navrh_id: string
          poznamka: string | null
          rozhodnuti: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_id: string | null
        }
        ComputedFields: never
        Insert: {
          datum_zniceni?: string | null
          dokument_id?: string | null
          id?: string
          navrh_id: string
          poznamka?: string | null
          rozhodnuti?: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_id?: string | null
        }
        Update: {
          datum_zniceni?: string | null
          dokument_id?: string | null
          id?: string
          navrh_id?: string
          poznamka?: string | null
          rozhodnuti?: string
          skartacni_znak?: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "skartacni_navrh_polozky_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skartacni_navrh_polozky_dokument_id_fkey"
            columns: ["dokument_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skartacni_navrh_polozky_navrh_id_fkey"
            columns: ["navrh_id"]
            isOneToOne: false
            referencedRelation: "skartacni_navrhy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "skartacni_navrh_polozky_spis_id_fkey"
            columns: ["spis_id"]
            isOneToOne: false
            referencedRelation: "spisy"
            referencedColumns: ["id"]
          },
        ]
      }
      skartacni_navrhy: {
        Row: {
          archiv_ref: string | null
          created_at: string
          datum_odeslani: string | null
          datum_sestaveni: string
          datum_souhlasu: string | null
          id: string
          poznamka: string | null
          rok_skartace: number
          sestavil_id: string | null
          stav: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archiv_ref?: string | null
          created_at?: string
          datum_odeslani?: string | null
          datum_sestaveni?: string
          datum_souhlasu?: string | null
          id?: string
          poznamka?: string | null
          rok_skartace: number
          sestavil_id?: string | null
          stav?: string
          updated_at?: string
        }
        Update: {
          archiv_ref?: string | null
          created_at?: string
          datum_odeslani?: string | null
          datum_sestaveni?: string
          datum_souhlasu?: string | null
          id?: string
          poznamka?: string | null
          rok_skartace?: number
          sestavil_id?: string | null
          stav?: string
          updated_at?: string
        }
        Relationships: []
      }
      skolsky_rejstrik: {
        Row: {
          cast_obce: string | null
          druh: string
          hledani: string
          ico: string | null
          izo: string
          kod_ruian: number | null
          kraj: string | null
          nazev: string
          obec: string | null
          psc: string | null
          red_izo: string
          reditel: string | null
          snapshot: string
          ulice: string | null
          updated_at: string
          zahajeni: string | null
          zanikla_k: string | null
        }
        ComputedFields: never
        Insert: {
          cast_obce?: string | null
          druh: string
          hledani: string
          ico?: string | null
          izo: string
          kod_ruian?: number | null
          kraj?: string | null
          nazev: string
          obec?: string | null
          psc?: string | null
          red_izo: string
          reditel?: string | null
          snapshot: string
          ulice?: string | null
          updated_at?: string
          zahajeni?: string | null
          zanikla_k?: string | null
        }
        Update: {
          cast_obce?: string | null
          druh?: string
          hledani?: string
          ico?: string | null
          izo?: string
          kod_ruian?: number | null
          kraj?: string | null
          nazev?: string
          obec?: string | null
          psc?: string | null
          red_izo?: string
          reditel?: string | null
          snapshot?: string
          ulice?: string | null
          updated_at?: string
          zahajeni?: string | null
          zanikla_k?: string | null
        }
        Relationships: []
      }
      spadove_obvody: {
        Row: {
          izo: string
          kod_obce: string
          ruian_kod: number
          snapshot: string
        }
        ComputedFields: never
        Insert: {
          izo: string
          kod_obce: string
          ruian_kod: number
          snapshot: string
        }
        Update: {
          izo?: string
          kod_obce?: string
          ruian_kod?: number
          snapshot?: string
        }
        Relationships: []
      }
      spadove_obvody_obce: {
        Row: {
          bodu: number
          kod_obce: string
          nazev: string
          snapshot: string
          sparovano: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bodu: number
          kod_obce: string
          nazev: string
          snapshot: string
          sparovano: number
          updated_at?: string
        }
        Update: {
          bodu?: number
          kod_obce?: string
          nazev?: string
          snapshot?: string
          sparovano?: number
          updated_at?: string
        }
        Relationships: []
      }
      spisy: {
        Row: {
          created_at: string
          datum_isteni: string | null
          datum_otevreni: string
          datum_uzavreni: string | null
          datum_zahajeni_lhuty: string | null
          id: string
          kod_agendy: string
          nazev: string
          poradove_cislo: number
          poznamka: string | null
          rok: number
          skartacni_lhuta_let: number | null
          skartacni_znak:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          spisova_znacka: string
          stav: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum_isteni?: string | null
          datum_otevreni?: string
          datum_uzavreni?: string | null
          datum_zahajeni_lhuty?: string | null
          id?: string
          kod_agendy: string
          nazev: string
          poradove_cislo: number
          poznamka?: string | null
          rok: number
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          spisova_znacka: string
          stav?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          datum_isteni?: string | null
          datum_otevreni?: string
          datum_uzavreni?: string | null
          datum_zahajeni_lhuty?: string | null
          id?: string
          kod_agendy?: string
          nazev?: string
          poradove_cislo?: number
          poznamka?: string | null
          rok?: number
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          spisova_znacka?: string
          stav?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff: {
        Row: {
          created_at: string
          email: string
          employment_end: string | null
          employment_start: string | null
          employment_type: Database["public"]["Enums"]["employment_type"] | null
          first_name: string
          id: string
          last_name: string
          qualification_code: string | null
          role: Database["public"]["Enums"]["staff_role"]
          subject_codes: string[] | null
          typ_zamestnance: Database["public"]["Enums"]["typ_zamestnance"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          employment_end?: string | null
          employment_start?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          first_name: string
          id?: string
          last_name: string
          qualification_code?: string | null
          role: Database["public"]["Enums"]["staff_role"]
          subject_codes?: string[] | null
          typ_zamestnance: Database["public"]["Enums"]["typ_zamestnance"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          employment_end?: string | null
          employment_start?: string | null
          employment_type?:
            | Database["public"]["Enums"]["employment_type"]
            | null
          first_name?: string
          id?: string
          last_name?: string
          qualification_code?: string | null
          role?: Database["public"]["Enums"]["staff_role"]
          subject_codes?: string[] | null
          typ_zamestnance?: Database["public"]["Enums"]["typ_zamestnance"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      staff_absence: {
        Row: {
          created_at: string
          created_by: string | null
          date_from: string
          date_to: string
          id: string
          poznamka: string | null
          staff_id: string
          typ: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          date_from: string
          date_to: string
          id?: string
          poznamka?: string | null
          staff_id: string
          typ: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          date_from?: string
          date_to?: string
          id?: string
          poznamka?: string | null
          staff_id?: string
          typ?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_absence_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_absence_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_consent_records: {
        Row: {
          created_at: string
          decided_at: string
          decided_by: string
          definition_id: string
          id: string
          staff_id: string
          status: string
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string
          decided_by?: string
          definition_id: string
          id?: string
          staff_id: string
          status: string
          valid_until?: string | null
        }
        Update: {
          created_at?: string
          decided_at?: string
          decided_by?: string
          definition_id?: string
          id?: string
          staff_id?: string
          status?: string
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_consent_records_definition_id_fkey"
            columns: ["definition_id"]
            isOneToOne: false
            referencedRelation: "consent_definitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_consent_records_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_discord: {
        Row: {
          created_at: string
          discord_user_id: string
          discord_username: string | null
          self_guardian_id: string | null
          staff_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          discord_user_id: string
          discord_username?: string | null
          self_guardian_id?: string | null
          staff_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          discord_user_id?: string
          discord_username?: string | null
          self_guardian_id?: string | null
          staff_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_discord_self_guardian_id_fkey"
            columns: ["self_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_discord_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: true
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_groups: {
        Row: {
          created_at: string
          group_id: string
          id: string
          school_year: string
          staff_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          id?: string
          school_year: string
          staff_id: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          group_id?: string
          id?: string
          school_year?: string
          staff_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_groups_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_osobni_udaje: {
        Row: {
          adresa_kontaktni: Json | null
          adresa_trvala: Json | null
          birth_number: string | null
          cislo_uctu: string | null
          created_at: string
          datum_narozeni: string | null
          dotaznik: NonNullable<Json>
          dotaznik_verze: number | null
          formular_vydan_at: string | null
          misto_narozeni: string | null
          pohlavi: string | null
          rodne_prijmeni: string | null
          staff_id: string
          statni_prislusnost: string | null
          telefon: string | null
          titul_pred: string | null
          titul_za: string | null
          updated_at: string
          zdravotni_pojistovna: string | null
        }
        ComputedFields: never
        Insert: {
          adresa_kontaktni?: Json | null
          adresa_trvala?: Json | null
          birth_number?: string | null
          cislo_uctu?: string | null
          created_at?: string
          datum_narozeni?: string | null
          dotaznik?: NonNullable<Json>
          dotaznik_verze?: number | null
          formular_vydan_at?: string | null
          misto_narozeni?: string | null
          pohlavi?: string | null
          rodne_prijmeni?: string | null
          staff_id: string
          statni_prislusnost?: string | null
          telefon?: string | null
          titul_pred?: string | null
          titul_za?: string | null
          updated_at?: string
          zdravotni_pojistovna?: string | null
        }
        Update: {
          adresa_kontaktni?: Json | null
          adresa_trvala?: Json | null
          birth_number?: string | null
          cislo_uctu?: string | null
          created_at?: string
          datum_narozeni?: string | null
          dotaznik?: NonNullable<Json>
          dotaznik_verze?: number | null
          formular_vydan_at?: string | null
          misto_narozeni?: string | null
          pohlavi?: string | null
          rodne_prijmeni?: string | null
          staff_id?: string
          statni_prislusnost?: string | null
          telefon?: string | null
          titul_pred?: string | null
          titul_za?: string | null
          updated_at?: string
          zdravotni_pojistovna?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_osobni_udaje_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: true
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_osobni_udaje_zmeny: {
        Row: {
          id: string
          staff_id: string
          zmeneno_at: string
          zmenil: string | null
          zmeny: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: string
          staff_id: string
          zmeneno_at?: string
          zmenil?: string | null
          zmeny: NonNullable<Json>
        }
        Update: {
          id?: string
          staff_id?: string
          zmeneno_at?: string
          zmenil?: string | null
          zmeny?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "staff_osobni_udaje_zmeny_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_roles: {
        Row: {
          created_at: string
          id: string
          role: string
          staff_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: string
          staff_id: string
          valid_from?: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          role?: string
          staff_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_roles_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_uvazky_k_datu: {
        Row: {
          created_at: string
          created_by: string | null
          hodiny_rijen: number | null
          id: string
          interni: boolean
          nepritomen: boolean
          pozice: string
          poznamka: string | null
          rdat: string
          staff_id: string
          updated_at: string
          uvazek: number | null
          zena: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          hodiny_rijen?: number | null
          id?: string
          interni: boolean
          nepritomen?: boolean
          pozice: string
          poznamka?: string | null
          rdat: string
          staff_id: string
          updated_at?: string
          uvazek?: number | null
          zena: boolean
        }
        Update: {
          created_at?: string
          created_by?: string | null
          hodiny_rijen?: number | null
          id?: string
          interni?: boolean
          nepritomen?: boolean
          pozice?: string
          poznamka?: string | null
          rdat?: string
          staff_id?: string
          updated_at?: string
          uvazek?: number | null
          zena?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "staff_uvazky_k_datu_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_uvazky_k_datu_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      student_contracts: {
        Row: {
          contract_type: Database["public"]["Enums"]["contract_type"]
          created_at: string
          created_by: string
          document_url: string | null
          effective_date: string
          end_date: string | null
          id: string
          notes: string | null
          signed_date: string
          student_id: string
          version_number: number
        }
        ComputedFields: never
        Insert: {
          contract_type: Database["public"]["Enums"]["contract_type"]
          created_at?: string
          created_by: string
          document_url?: string | null
          effective_date: string
          end_date?: string | null
          id?: string
          notes?: string | null
          signed_date: string
          student_id: string
          version_number?: number
        }
        Update: {
          contract_type?: Database["public"]["Enums"]["contract_type"]
          created_at?: string
          created_by?: string
          document_url?: string | null
          effective_date?: string
          end_date?: string | null
          id?: string
          notes?: string | null
          signed_date?: string
          student_id?: string
          version_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "student_contracts_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_contracts_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_education_mode: {
        Row: {
          created_at: string
          created_by: string
          id: string
          rocnik: number | null
          student_id: string
          valid_from: string
          valid_to: string | null
          zpusob: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          rocnik?: number | null
          student_id: string
          valid_from: string
          valid_to?: string | null
          zpusob: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          rocnik?: number | null
          student_id?: string
          valid_from?: string
          valid_to?: string | null
          zpusob?: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        Relationships: [
          {
            foreignKeyName: "student_education_mode_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_education_mode_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_guardian_links: {
        Row: {
          created_at: string
          dostava_komunikaci: boolean
          guardian_id: string
          id: string
          je_primarni_kontakt: boolean
          je_zakonny_zastupce: boolean
          legal_document_ref: string | null
          platnost_do: string | null
          platnost_od: string | null
          pravni_titul: string | null
          role: Database["public"]["Enums"]["guardian_role"]
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dostava_komunikaci?: boolean
          guardian_id: string
          id?: string
          je_primarni_kontakt?: boolean
          je_zakonny_zastupce?: boolean
          legal_document_ref?: string | null
          platnost_do?: string | null
          platnost_od?: string | null
          pravni_titul?: string | null
          role: Database["public"]["Enums"]["guardian_role"]
          student_id: string
        }
        Update: {
          created_at?: string
          dostava_komunikaci?: boolean
          guardian_id?: string
          id?: string
          je_primarni_kontakt?: boolean
          je_zakonny_zastupce?: boolean
          legal_document_ref?: string | null
          platnost_do?: string | null
          platnost_od?: string | null
          pravni_titul?: string | null
          role?: Database["public"]["Enums"]["guardian_role"]
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_guardian_links_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_guardian_links_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_matrika_changes: {
        Row: {
          created_at: string
          datum_zmeny: string
          dokument_ref: string | null
          hodnota_po: string
          hodnota_pred: string | null
          id: string
          pole: string
          student_id: string
          zaznamenal: string
          zdroj_zmeny: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum_zmeny: string
          dokument_ref?: string | null
          hodnota_po: string
          hodnota_pred?: string | null
          id?: string
          pole: string
          student_id: string
          zaznamenal: string
          zdroj_zmeny: string
        }
        Update: {
          created_at?: string
          datum_zmeny?: string
          dokument_ref?: string | null
          hodnota_po?: string
          hodnota_pred?: string | null
          id?: string
          pole?: string
          student_id?: string
          zaznamenal?: string
          zdroj_zmeny?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_matrika_changes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      student_questionnaire: {
        Row: {
          created_at: string
          jine_sdeleni: string | null
          leky_davkovani: string | null
          leky_podavat_povoleno: boolean
          leky_potvrzeno_lekarem: boolean
          obavy: string | null
          osloveni: string | null
          plavec: boolean | null
          potreby_navyky: string | null
          problemy_reseni: string | null
          rodinne_zazemi: string | null
          student_id: string
          updated_at: string
          updated_by_guardian_id: string | null
          vliv_na_chovani: string | null
          zdr_alergie: string | null
          zdr_dietni_omezeni: string | null
          zdr_jine: string | null
          zdr_leky: string | null
          zdr_onemocneni_urazy: string | null
          zdr_pohybova_omezeni: string | null
          zdr_seed_ze_zapisu: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          jine_sdeleni?: string | null
          leky_davkovani?: string | null
          leky_podavat_povoleno?: boolean
          leky_potvrzeno_lekarem?: boolean
          obavy?: string | null
          osloveni?: string | null
          plavec?: boolean | null
          potreby_navyky?: string | null
          problemy_reseni?: string | null
          rodinne_zazemi?: string | null
          student_id: string
          updated_at?: string
          updated_by_guardian_id?: string | null
          vliv_na_chovani?: string | null
          zdr_alergie?: string | null
          zdr_dietni_omezeni?: string | null
          zdr_jine?: string | null
          zdr_leky?: string | null
          zdr_onemocneni_urazy?: string | null
          zdr_pohybova_omezeni?: string | null
          zdr_seed_ze_zapisu?: boolean
        }
        Update: {
          created_at?: string
          jine_sdeleni?: string | null
          leky_davkovani?: string | null
          leky_podavat_povoleno?: boolean
          leky_potvrzeno_lekarem?: boolean
          obavy?: string | null
          osloveni?: string | null
          plavec?: boolean | null
          potreby_navyky?: string | null
          problemy_reseni?: string | null
          rodinne_zazemi?: string | null
          student_id?: string
          updated_at?: string
          updated_by_guardian_id?: string | null
          vliv_na_chovani?: string | null
          zdr_alergie?: string | null
          zdr_dietni_omezeni?: string | null
          zdr_jine?: string | null
          zdr_leky?: string | null
          zdr_onemocneni_urazy?: string | null
          zdr_pohybova_omezeni?: string | null
          zdr_seed_ze_zapisu?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "student_questionnaire_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: true
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "student_questionnaire_updated_by_guardian_id_fkey"
            columns: ["updated_by_guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
        ]
      }
      student_school_history: {
        Row: {
          created_at: string
          id: string
          period_from: string
          period_to: string | null
          school_address: string | null
          school_izo: string | null
          school_name: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          period_from: string
          period_to?: string | null
          school_address?: string | null
          school_izo?: string | null
          school_name: string
          student_id: string
        }
        Update: {
          created_at?: string
          id?: string
          period_from?: string
          period_to?: string | null
          school_address?: string | null
          school_izo?: string | null
          school_name?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "student_school_history_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      students: {
        Row: {
          birth_date: string
          birth_number: string | null
          birth_place: string | null
          citizenship: string | null
          cizi_jazyky: Json | null
          created_at: string
          delka_programu: number | null
          education_mode: string | null
          enrollment_date: string
          first_name: string
          has_svp: boolean
          health_fitness_note: string | null
          health_insurance_code: string | null
          id: string
          kat_list_drive_url: string | null
          kat_list_poznamka: string | null
          kat_list_stav: Database["public"]["Enums"]["kat_list_stav"] | null
          kod_zahajeni: string | null
          kod_zaka: string
          kod_zaka_msmt: string | null
          last_name: string
          msmt_izop: string | null
          msmt_jaz_podp: boolean
          msmt_jaz_prip: boolean
          msmt_kstpr: string | null
          msmt_nadani: string
          msmt_odhl: string | null
          msmt_stitek: string | null
          msmt_sz: string
          msmt_zvj: string
          msmt_zz: string
          nationality: string | null
          obec_bydliste_kod: string | null
          okres_bydliste_kod: string | null
          photo_consent: boolean
          predchozi_skola_nazev: string | null
          predchozi_vzdelavani: string | null
          sp_obvod: string | null
          status: Database["public"]["Enums"]["student_status"]
          svp_detail: string | null
          updated_at: string
          vs_interni: string | null
          withdrawal_date: string | null
          withdrawal_reason: string | null
          zdroj_financovani: string | null
        }
        ComputedFields: never
        Insert: {
          birth_date: string
          birth_number?: string | null
          birth_place?: string | null
          citizenship?: string | null
          cizi_jazyky?: Json | null
          created_at?: string
          delka_programu?: number | null
          education_mode?: string | null
          enrollment_date: string
          first_name: string
          has_svp?: boolean
          health_fitness_note?: string | null
          health_insurance_code?: string | null
          id?: string
          kat_list_drive_url?: string | null
          kat_list_poznamka?: string | null
          kat_list_stav?: Database["public"]["Enums"]["kat_list_stav"] | null
          kod_zahajeni?: string | null
          kod_zaka: string
          kod_zaka_msmt?: string | null
          last_name: string
          msmt_izop?: string | null
          msmt_jaz_podp?: boolean
          msmt_jaz_prip?: boolean
          msmt_kstpr?: string | null
          msmt_nadani?: string
          msmt_odhl?: string | null
          msmt_stitek?: string | null
          msmt_sz?: string
          msmt_zvj?: string
          msmt_zz?: string
          nationality?: string | null
          obec_bydliste_kod?: string | null
          okres_bydliste_kod?: string | null
          photo_consent?: boolean
          predchozi_skola_nazev?: string | null
          predchozi_vzdelavani?: string | null
          sp_obvod?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          svp_detail?: string | null
          updated_at?: string
          vs_interni?: string | null
          withdrawal_date?: string | null
          withdrawal_reason?: string | null
          zdroj_financovani?: string | null
        }
        Update: {
          birth_date?: string
          birth_number?: string | null
          birth_place?: string | null
          citizenship?: string | null
          cizi_jazyky?: Json | null
          created_at?: string
          delka_programu?: number | null
          education_mode?: string | null
          enrollment_date?: string
          first_name?: string
          has_svp?: boolean
          health_fitness_note?: string | null
          health_insurance_code?: string | null
          id?: string
          kat_list_drive_url?: string | null
          kat_list_poznamka?: string | null
          kat_list_stav?: Database["public"]["Enums"]["kat_list_stav"] | null
          kod_zahajeni?: string | null
          kod_zaka?: string
          kod_zaka_msmt?: string | null
          last_name?: string
          msmt_izop?: string | null
          msmt_jaz_podp?: boolean
          msmt_jaz_prip?: boolean
          msmt_kstpr?: string | null
          msmt_nadani?: string
          msmt_odhl?: string | null
          msmt_stitek?: string | null
          msmt_sz?: string
          msmt_zvj?: string
          msmt_zz?: string
          nationality?: string | null
          obec_bydliste_kod?: string | null
          okres_bydliste_kod?: string | null
          photo_consent?: boolean
          predchozi_skola_nazev?: string | null
          predchozi_vzdelavani?: string | null
          sp_obvod?: string | null
          status?: Database["public"]["Enums"]["student_status"]
          svp_detail?: string | null
          updated_at?: string
          vs_interni?: string | null
          withdrawal_date?: string | null
          withdrawal_reason?: string | null
          zdroj_financovani?: string | null
        }
        Relationships: []
      }
      students_audit: {
        Row: {
          audit_id: string
          changed_at: string
          changed_by: string | null
          new_data: Json | null
          old_data: Json | null
          operation: string
        }
        ComputedFields: never
        Insert: {
          audit_id?: string
          changed_at?: string
          changed_by?: string | null
          new_data?: Json | null
          old_data?: Json | null
          operation: string
        }
        Update: {
          audit_id?: string
          changed_at?: string
          changed_by?: string | null
          new_data?: Json | null
          old_data?: Json | null
          operation?: string
        }
        Relationships: []
      }
      svp_vazby: {
        Row: {
          ai_jistota: number | null
          ai_model: string | null
          ai_navrzeno_at: string | null
          ai_zduvodneni: string | null
          created_at: string
          id: string
          rocnik: number
          vystup_id: string
          zaznam_id: string
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          ai_jistota?: number | null
          ai_model?: string | null
          ai_navrzeno_at?: string | null
          ai_zduvodneni?: string | null
          created_at?: string
          id?: string
          rocnik: number
          vystup_id: string
          zaznam_id: string
          zdroj?: string
        }
        Update: {
          ai_jistota?: number | null
          ai_model?: string | null
          ai_navrzeno_at?: string | null
          ai_zduvodneni?: string | null
          created_at?: string
          id?: string
          rocnik?: number
          vystup_id?: string
          zaznam_id?: string
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "svp_vazby_vystup_id_fkey"
            columns: ["vystup_id"]
            isOneToOne: false
            referencedRelation: "svp_vystupy"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "svp_vazby_zaznam_id_fkey"
            columns: ["zaznam_id"]
            isOneToOne: false
            referencedRelation: "tridni_kniha_zaznamy"
            referencedColumns: ["id"]
          },
        ]
      }
      svp_vystupy: {
        Row: {
          aktivni: boolean
          created_at: string
          id: string
          kod: string
          predmet: string
          rocnik: number
          svp_version: string
          vystup_text: string
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod: string
          predmet: string
          rocnik: number
          svp_version: string
          vystup_text: string
        }
        Update: {
          aktivni?: boolean
          created_at?: string
          id?: string
          kod?: string
          predmet?: string
          rocnik?: number
          svp_version?: string
          vystup_text?: string
        }
        Relationships: []
      }
      system_alerts: {
        Row: {
          alert_type: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          message: string
          module: string
          resolved_at: string | null
          resolved_by: string | null
          severity: Database["public"]["Enums"]["alert_severity"]
        }
        ComputedFields: never
        Insert: {
          alert_type: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          message: string
          module: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity: Database["public"]["Enums"]["alert_severity"]
        }
        Update: {
          alert_type?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          message?: string
          module?: string
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: Database["public"]["Enums"]["alert_severity"]
        }
        Relationships: [
          {
            foreignKeyName: "fk_system_alerts_resolved_by"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      tridni_kniha_changes: {
        Row: {
          changed_at: string
          changed_by: string | null
          duvod_zmeny: string
          hodnota_po: string
          hodnota_pred: string | null
          id: string
          pole: string
          zaznam_id: string
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          duvod_zmeny: string
          hodnota_po: string
          hodnota_pred?: string | null
          id?: string
          pole: string
          zaznam_id: string
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          duvod_zmeny?: string
          hodnota_po?: string
          hodnota_pred?: string | null
          id?: string
          pole?: string
          zaznam_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tridni_kniha_changes_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tridni_kniha_changes_zaznam_id_fkey"
            columns: ["zaznam_id"]
            isOneToOne: false
            referencedRelation: "tridni_kniha_zaznamy"
            referencedColumns: ["id"]
          },
        ]
      }
      tridni_kniha_skolni_rok: {
        Row: {
          created_at: string
          group_id: string | null
          id: string
          locked: boolean
          locked_at: string | null
          locked_by: string | null
          school_year: string
          unlocked_at: string | null
          unlocked_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id?: string | null
          id?: string
          locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          school_year: string
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Update: {
          created_at?: string
          group_id?: string | null
          id?: string
          locked?: boolean
          locked_at?: string | null
          locked_by?: string | null
          school_year?: string
          unlocked_at?: string | null
          unlocked_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tridni_kniha_skolni_rok_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tridni_kniha_skolni_rok_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tridni_kniha_skolni_rok_unlocked_by_fkey"
            columns: ["unlocked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      tridni_kniha_zaznamy: {
        Row: {
          cas_do: string | null
          cas_od: string | null
          created_at: string
          datum: string
          den_v_tydnu: string
          group_id: string | null
          id: string
          nazev: string
          popis: string | null
          school_year: string
          typ_zaznamu: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cas_do?: string | null
          cas_od?: string | null
          created_at?: string
          datum: string
          den_v_tydnu: string
          group_id?: string | null
          id?: string
          nazev: string
          popis?: string | null
          school_year: string
          typ_zaznamu: string
          updated_at?: string
        }
        Update: {
          cas_do?: string | null
          cas_od?: string | null
          created_at?: string
          datum?: string
          den_v_tydnu?: string
          group_id?: string | null
          id?: string
          nazev?: string
          popis?: string | null
          school_year?: string
          typ_zaznamu?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tridni_kniha_zaznamy_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      tridnice_priznak_typ: {
        Row: {
          aktivni: boolean
          created_at: string
          id: string
          ikona: string | null
          kod: string
          ma_osobu: boolean
          ma_poznamku: boolean
          nazev: string
          poradi: number
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          created_at?: string
          id?: string
          ikona?: string | null
          kod: string
          ma_osobu?: boolean
          ma_poznamku?: boolean
          nazev: string
          poradi?: number
        }
        Update: {
          aktivni?: boolean
          created_at?: string
          id?: string
          ikona?: string | null
          kod?: string
          ma_osobu?: boolean
          ma_poznamku?: boolean
          nazev?: string
          poradi?: number
        }
        Relationships: []
      }
      tripartita_events: {
        Row: {
          active: boolean
          created_at: string
          created_by: string
          description: string | null
          id: string
          name: string
          school_year: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          name: string
          school_year: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          name?: string
          school_year?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tripartita_events_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      tripartita_reservations: {
        Row: {
          created_at: string
          event_id: string
          guardian_id: string
          id: string
          note: string | null
          slot_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_id: string
          guardian_id: string
          id?: string
          note?: string | null
          slot_id: string
          student_id: string
        }
        Update: {
          created_at?: string
          event_id?: string
          guardian_id?: string
          id?: string
          note?: string | null
          slot_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "tripartita_reservations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "tripartita_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tripartita_reservations_guardian_id_fkey"
            columns: ["guardian_id"]
            isOneToOne: false
            referencedRelation: "guardians"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tripartita_reservations_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "tripartita_slots"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tripartita_reservations_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      tripartita_slots: {
        Row: {
          capacity: number
          created_at: string
          ends_at: string | null
          event_id: string
          group_id: string | null
          id: string
          label: string
          reserved_count: number
          starts_at: string | null
        }
        ComputedFields: never
        Insert: {
          capacity?: number
          created_at?: string
          ends_at?: string | null
          event_id: string
          group_id?: string | null
          id?: string
          label: string
          reserved_count?: number
          starts_at?: string | null
        }
        Update: {
          capacity?: number
          created_at?: string
          ends_at?: string | null
          event_id?: string
          group_id?: string | null
          id?: string
          label?: string
          reserved_count?: number
          starts_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "tripartita_slots_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "tripartita_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tripartita_slots_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "groups"
            referencedColumns: ["id"]
          },
        ]
      }
      urazy_aktualizace: {
        Row: {
          created_at: string
          created_by: string | null
          csi_payload: Json | null
          datum_sepsani: string | null
          datum_umrti: string | null
          dohled_nadrizeny_funkce: string | null
          dohled_nadrizeny_jmeno: string | null
          id: string
          nahrada_bolest: boolean | null
          nahrada_zsu: boolean | null
          odeslano_csi_at: string | null
          odeslano_csi_by: string | null
          poznamka: string | null
          smrtelny: boolean | null
          uraz_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          csi_payload?: Json | null
          datum_sepsani?: string | null
          datum_umrti?: string | null
          dohled_nadrizeny_funkce?: string | null
          dohled_nadrizeny_jmeno?: string | null
          id?: string
          nahrada_bolest?: boolean | null
          nahrada_zsu?: boolean | null
          odeslano_csi_at?: string | null
          odeslano_csi_by?: string | null
          poznamka?: string | null
          smrtelny?: boolean | null
          uraz_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          csi_payload?: Json | null
          datum_sepsani?: string | null
          datum_umrti?: string | null
          dohled_nadrizeny_funkce?: string | null
          dohled_nadrizeny_jmeno?: string | null
          id?: string
          nahrada_bolest?: boolean | null
          nahrada_zsu?: boolean | null
          odeslano_csi_at?: string | null
          odeslano_csi_by?: string | null
          poznamka?: string | null
          smrtelny?: boolean | null
          uraz_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "urazy_aktualizace_uraz_id_fkey"
            columns: ["uraz_id"]
            isOneToOne: false
            referencedRelation: "urazy_zaznam"
            referencedColumns: ["id"]
          },
        ]
      }
      urazy_zaznam: {
        Row: {
          cast_tela: string | null
          created_at: string
          created_by: string | null
          csi_a01id: number | null
          csi_a11id: number | null
          csi_b02id: number | null
          csi_payload: Json | null
          csi_stav: string | null
          csi_zaznam_id: string | null
          datum_cas: string | null
          datum_sepsani: string | null
          datum_umrti: string | null
          dny_nepritomnosti: number | null
          dohled_funkce: string | null
          dohled_jmeno: string | null
          dohled_nadrizeny_funkce: string | null
          dohled_nadrizeny_jmeno: string | null
          druh_cinnosti: string | null
          druh_skoly_izo: string | null
          id: string
          je_zaznam: boolean
          jina_osoba: string | null
          jina_osoba_jmeno: string | null
          kniha_zapis_at: string | null
          kniha_zapis_kdo: string | null
          misto_urazu: string | null
          narok_nahrada: boolean
          odeslano_csi_at: string | null
          odeslano_csi_by: string | null
          popis_udalosti: string | null
          poradove_cislo: number
          poznamka: string | null
          prevence: string | null
          pricina: string | null
          skolni_rok: string
          smrtelny: boolean
          stav: string
          student_id: string | null
          svedci_dalsi: Json | null
          svedek1: string | null
          trida: string | null
          updated_at: string
          vec_zraneni: string | null
          zavineni: string | null
          zdravotnicke_zarizeni: string | null
          zivly_zvirata: string | null
          zraneny_datum_narozeni: string | null
          zraneny_jmeno: string
          zraneny_obec: string | null
          zraneny_prijmeni: string
          zraneny_psc: string | null
          zraneny_rocnik: number | null
          zraneny_ulice: string | null
          zz_jina_adresa: string | null
          zz_jmeno: string | null
          zz_notifikovan_at: string | null
          zz_obec: string | null
          zz_psc: string | null
          zz_ulice: string | null
          zz_vyrozumen: string | null
          zz_vyrozumen_datum_cas: string | null
          zz_vyrozumen_zpusob: string | null
        }
        ComputedFields: never
        Insert: {
          cast_tela?: string | null
          created_at?: string
          created_by?: string | null
          csi_a01id?: number | null
          csi_a11id?: number | null
          csi_b02id?: number | null
          csi_payload?: Json | null
          csi_stav?: string | null
          csi_zaznam_id?: string | null
          datum_cas?: string | null
          datum_sepsani?: string | null
          datum_umrti?: string | null
          dny_nepritomnosti?: number | null
          dohled_funkce?: string | null
          dohled_jmeno?: string | null
          dohled_nadrizeny_funkce?: string | null
          dohled_nadrizeny_jmeno?: string | null
          druh_cinnosti?: string | null
          druh_skoly_izo?: string | null
          id?: string
          je_zaznam?: boolean
          jina_osoba?: string | null
          jina_osoba_jmeno?: string | null
          kniha_zapis_at?: string | null
          kniha_zapis_kdo?: string | null
          misto_urazu?: string | null
          narok_nahrada?: boolean
          odeslano_csi_at?: string | null
          odeslano_csi_by?: string | null
          popis_udalosti?: string | null
          poradove_cislo: number
          poznamka?: string | null
          prevence?: string | null
          pricina?: string | null
          skolni_rok: string
          smrtelny?: boolean
          stav?: string
          student_id?: string | null
          svedci_dalsi?: Json | null
          svedek1?: string | null
          trida?: string | null
          updated_at?: string
          vec_zraneni?: string | null
          zavineni?: string | null
          zdravotnicke_zarizeni?: string | null
          zivly_zvirata?: string | null
          zraneny_datum_narozeni?: string | null
          zraneny_jmeno: string
          zraneny_obec?: string | null
          zraneny_prijmeni: string
          zraneny_psc?: string | null
          zraneny_rocnik?: number | null
          zraneny_ulice?: string | null
          zz_jina_adresa?: string | null
          zz_jmeno?: string | null
          zz_notifikovan_at?: string | null
          zz_obec?: string | null
          zz_psc?: string | null
          zz_ulice?: string | null
          zz_vyrozumen?: string | null
          zz_vyrozumen_datum_cas?: string | null
          zz_vyrozumen_zpusob?: string | null
        }
        Update: {
          cast_tela?: string | null
          created_at?: string
          created_by?: string | null
          csi_a01id?: number | null
          csi_a11id?: number | null
          csi_b02id?: number | null
          csi_payload?: Json | null
          csi_stav?: string | null
          csi_zaznam_id?: string | null
          datum_cas?: string | null
          datum_sepsani?: string | null
          datum_umrti?: string | null
          dny_nepritomnosti?: number | null
          dohled_funkce?: string | null
          dohled_jmeno?: string | null
          dohled_nadrizeny_funkce?: string | null
          dohled_nadrizeny_jmeno?: string | null
          druh_cinnosti?: string | null
          druh_skoly_izo?: string | null
          id?: string
          je_zaznam?: boolean
          jina_osoba?: string | null
          jina_osoba_jmeno?: string | null
          kniha_zapis_at?: string | null
          kniha_zapis_kdo?: string | null
          misto_urazu?: string | null
          narok_nahrada?: boolean
          odeslano_csi_at?: string | null
          odeslano_csi_by?: string | null
          popis_udalosti?: string | null
          poradove_cislo?: number
          poznamka?: string | null
          prevence?: string | null
          pricina?: string | null
          skolni_rok?: string
          smrtelny?: boolean
          stav?: string
          student_id?: string | null
          svedci_dalsi?: Json | null
          svedek1?: string | null
          trida?: string | null
          updated_at?: string
          vec_zraneni?: string | null
          zavineni?: string | null
          zdravotnicke_zarizeni?: string | null
          zivly_zvirata?: string | null
          zraneny_datum_narozeni?: string | null
          zraneny_jmeno?: string
          zraneny_obec?: string | null
          zraneny_prijmeni?: string
          zraneny_psc?: string | null
          zraneny_rocnik?: number | null
          zraneny_ulice?: string | null
          zz_jina_adresa?: string | null
          zz_jmeno?: string | null
          zz_notifikovan_at?: string | null
          zz_obec?: string | null
          zz_psc?: string | null
          zz_ulice?: string | null
          zz_vyrozumen?: string | null
          zz_vyrozumen_datum_cas?: string | null
          zz_vyrozumen_zpusob?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "urazy_zaznam_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      usage_snapshots: {
        Row: {
          captured_at: string
          id: string
          limit_value: number | null
          metric: string
          note: string | null
          ok: boolean
          ratio: number | null
          service: string
          unit: string | null
          value: number | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          id?: string
          limit_value?: number | null
          metric: string
          note?: string | null
          ok?: boolean
          ratio?: number | null
          service: string
          unit?: string | null
          value?: number | null
        }
        Update: {
          captured_at?: string
          id?: string
          limit_value?: number | null
          metric?: string
          note?: string | null
          ok?: boolean
          ratio?: number | null
          service?: string
          unit?: string | null
          value?: number | null
        }
        Relationships: []
      }
      usage_thresholds: {
        Row: {
          crit_ratio: number
          enabled: boolean
          id: string
          label: string | null
          manual_limit: number | null
          metric: string
          poradi: number
          service: string
          unit: string | null
          updated_at: string
          warn_ratio: number
        }
        ComputedFields: never
        Insert: {
          crit_ratio?: number
          enabled?: boolean
          id?: string
          label?: string | null
          manual_limit?: number | null
          metric: string
          poradi?: number
          service: string
          unit?: string | null
          updated_at?: string
          warn_ratio?: number
        }
        Update: {
          crit_ratio?: number
          enabled?: boolean
          id?: string
          label?: string | null
          manual_limit?: number | null
          metric?: string
          poradi?: number
          service?: string
          unit?: string | null
          updated_at?: string
          warn_ratio?: number
        }
        Relationships: []
      }
      vecne_skupiny: {
        Row: {
          aktivni: boolean
          created_at: string
          id: string
          nadrazeny_znak: string | null
          nazev: string
          poznamka: string | null
          skartacni_lhuta_let: number | null
          skartacni_lhuta_text: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_znak: string
          spousteci_udalost: string
          ulozeni_nilsson: string | null
          uroven: number
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          created_at?: string
          id?: string
          nadrazeny_znak?: string | null
          nazev: string
          poznamka?: string | null
          skartacni_lhuta_let?: number | null
          skartacni_lhuta_text: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_znak: string
          spousteci_udalost: string
          ulozeni_nilsson?: string | null
          uroven: number
        }
        Update: {
          aktivni?: boolean
          created_at?: string
          id?: string
          nadrazeny_znak?: string | null
          nazev?: string
          poznamka?: string | null
          skartacni_lhuta_let?: number | null
          skartacni_lhuta_text?: string
          skartacni_znak?: Database["public"]["Enums"]["skartacni_znak_enum"]
          spis_znak?: string
          spousteci_udalost?: string
          ulozeni_nilsson?: string | null
          uroven?: number
        }
        Relationships: [
          {
            foreignKeyName: "vecne_skupiny_nadrazeny_znak_fkey"
            columns: ["nadrazeny_znak"]
            isOneToOne: false
            referencedRelation: "vecne_skupiny"
            referencedColumns: ["spis_znak"]
          },
        ]
      }
      vf_izo: {
        Row: {
          aktivni: boolean
          id: string
          izo: string | null
          kod: string
          nazev: string
          poradi: number
          updated_at: string
          vlastni: boolean
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          id?: string
          izo?: string | null
          kod: string
          nazev: string
          poradi?: number
          updated_at?: string
          vlastni?: boolean
        }
        Update: {
          aktivni?: boolean
          id?: string
          izo?: string | null
          kod?: string
          nazev?: string
          poradi?: number
          updated_at?: string
          vlastni?: boolean
        }
        Relationships: []
      }
      vf_kapacita: {
        Row: {
          id: string
          izo_id: string
          kapacita: number
          skolni_rok: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          izo_id: string
          kapacita: number
          skolni_rok: string
          updated_at?: string
        }
        Update: {
          id?: string
          izo_id?: string
          kapacita?: number
          skolni_rok?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vf_kapacita_izo_id_fkey"
            columns: ["izo_id"]
            isOneToOne: false
            referencedRelation: "vf_izo"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_koeficient: {
        Row: {
          id: string
          izo_id: string
          koeficient: number
          skolni_rok: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          izo_id: string
          koeficient: number
          skolni_rok: string
          updated_at?: string
        }
        Update: {
          id?: string
          izo_id?: string
          koeficient?: number
          skolni_rok?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vf_koeficient_izo_id_fkey"
            columns: ["izo_id"]
            isOneToOne: false
            referencedRelation: "vf_izo"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_mesic: {
        Row: {
          period: string
          uzamceno_at: string
          uzamceno_by: string | null
        }
        ComputedFields: never
        Insert: {
          period: string
          uzamceno_at?: string
          uzamceno_by?: string | null
        }
        Update: {
          period?: string
          uzamceno_at?: string
          uzamceno_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vf_mesic_uzamceno_by_fkey"
            columns: ["uzamceno_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_nastaveni: {
        Row: {
          id: number
          ku_ucty: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: number
          ku_ucty?: string[]
          updated_at?: string
        }
        Update: {
          id?: number
          ku_ucty?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      vf_normativ: {
        Row: {
          id: string
          normativ_rocni: number
          polozka_id: string
          rok: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          normativ_rocni: number
          polozka_id: string
          rok: number
          updated_at?: string
        }
        Update: {
          id?: string
          normativ_rocni?: number
          polozka_id?: string
          rok?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vf_normativ_polozka_id_fkey"
            columns: ["polozka_id"]
            isOneToOne: false
            referencedRelation: "vf_polozka"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_polozka: {
        Row: {
          aktivni: boolean
          do_kapacity: boolean
          id: string
          izo_id: string
          jednotka: string
          kod: string
          letni_cerven: boolean
          nazev: string
          poradi: number
          priorita_kapacity: number
          rucne_prenaset: boolean
          vp_druhy: string[]
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          aktivni?: boolean
          do_kapacity?: boolean
          id?: string
          izo_id: string
          jednotka: string
          kod: string
          letni_cerven?: boolean
          nazev: string
          poradi?: number
          priorita_kapacity?: number
          rucne_prenaset?: boolean
          vp_druhy?: string[]
          zdroj: string
        }
        Update: {
          aktivni?: boolean
          do_kapacity?: boolean
          id?: string
          izo_id?: string
          jednotka?: string
          kod?: string
          letni_cerven?: boolean
          nazev?: string
          poradi?: number
          priorita_kapacity?: number
          rucne_prenaset?: boolean
          vp_druhy?: string[]
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "vf_polozka_izo_id_fkey"
            columns: ["izo_id"]
            isOneToOne: false
            referencedRelation: "vf_izo"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_prijato: {
        Row: {
          castka: number
          created_at: string
          created_by: string | null
          datum: string
          id: string
          izo_id: string | null
          obdobi_do: string
          obdobi_od: string
          payment_transaction_id: string | null
          poznamka: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          castka: number
          created_at?: string
          created_by?: string | null
          datum: string
          id?: string
          izo_id?: string | null
          obdobi_do: string
          obdobi_od: string
          payment_transaction_id?: string | null
          poznamka?: string | null
          updated_at?: string
        }
        Update: {
          castka?: number
          created_at?: string
          created_by?: string | null
          datum?: string
          id?: string
          izo_id?: string | null
          obdobi_do?: string
          obdobi_od?: string
          payment_transaction_id?: string | null
          poznamka?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vf_prijato_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vf_prijato_izo_id_fkey"
            columns: ["izo_id"]
            isOneToOne: false
            referencedRelation: "vf_izo"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vf_prijato_payment_transaction_id_fkey"
            columns: ["payment_transaction_id"]
            isOneToOne: true
            referencedRelation: "payment_transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_stav_mesic: {
        Row: {
          captured_at: string | null
          id: string
          period: string
          pocet_auto: number | null
          pocet_rucne: number | null
          polozka_id: string
          poznamka: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          captured_at?: string | null
          id?: string
          period: string
          pocet_auto?: number | null
          pocet_rucne?: number | null
          polozka_id: string
          poznamka?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          captured_at?: string | null
          id?: string
          period?: string
          pocet_auto?: number | null
          pocet_rucne?: number | null
          polozka_id?: string
          poznamka?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vf_stav_mesic_polozka_id_fkey"
            columns: ["polozka_id"]
            isOneToOne: false
            referencedRelation: "vf_polozka"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vf_stav_mesic_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      vf_zpusob_mapa: {
        Row: {
          polozka_id: string | null
          zpusob: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        ComputedFields: never
        Insert: {
          polozka_id?: string | null
          zpusob: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        Update: {
          polozka_id?: string | null
          zpusob?: Database["public"]["Enums"]["zpusob_plneni_psd"]
        }
        Relationships: [
          {
            foreignKeyName: "vf_zpusob_mapa_polozka_id_fkey"
            columns: ["polozka_id"]
            isOneToOne: false
            referencedRelation: "vf_polozka"
            referencedColumns: ["id"]
          },
        ]
      }
      vp_doporuceni: {
        Row: {
          care_id: string | null
          cislo_jednaci: string | null
          created_at: string
          created_by: string
          datum_vydani: string | null
          id: string
          id_znev: string | null
          id_znev_dalsi: string | null
          indi: string
          izo_spz: string | null
          platnost_do: string | null
          platnost_od: string
          poznamka: string | null
          prodl_dv: number
          pspo: number
          stav: string
          student_id: string
          termin_kontroly: string | null
          ukonceno_k: string | null
          updated_at: string
          upr_vyst: boolean
          uvp: string
          zdroj: string
        }
        ComputedFields: never
        Insert: {
          care_id?: string | null
          cislo_jednaci?: string | null
          created_at?: string
          created_by: string
          datum_vydani?: string | null
          id?: string
          id_znev?: string | null
          id_znev_dalsi?: string | null
          indi?: string
          izo_spz?: string | null
          platnost_do?: string | null
          platnost_od: string
          poznamka?: string | null
          prodl_dv?: number
          pspo: number
          stav?: string
          student_id: string
          termin_kontroly?: string | null
          ukonceno_k?: string | null
          updated_at?: string
          upr_vyst?: boolean
          uvp?: string
          zdroj?: string
        }
        Update: {
          care_id?: string | null
          cislo_jednaci?: string | null
          created_at?: string
          created_by?: string
          datum_vydani?: string | null
          id?: string
          id_znev?: string | null
          id_znev_dalsi?: string | null
          indi?: string
          izo_spz?: string | null
          platnost_do?: string | null
          platnost_od?: string
          poznamka?: string | null
          prodl_dv?: number
          pspo?: number
          stav?: string
          student_id?: string
          termin_kontroly?: string | null
          ukonceno_k?: string | null
          updated_at?: string
          upr_vyst?: boolean
          uvp?: string
          zdroj?: string
        }
        Relationships: [
          {
            foreignKeyName: "vp_doporuceni_care_id_fkey"
            columns: ["care_id"]
            isOneToOne: false
            referencedRelation: "vp_student_care"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vp_doporuceni_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vp_doporuceni_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      vp_podpurna_opatreni: {
        Row: {
          created_at: string
          datum_ukonceni: string | null
          datum_zahajeni: string | null
          doporuceni_id: string
          druh: string
          fn: string
          fpp: string | null
          id: string
          kod_nfn: string | null
          pocet_jednotek: number | null
          poskytovano_do: string | null
          poskytovano_od: string | null
          poznamka: string | null
          stupen: number | null
          updated_at: string
          zdroj_financovani: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          datum_ukonceni?: string | null
          datum_zahajeni?: string | null
          doporuceni_id: string
          druh: string
          fn?: string
          fpp?: string | null
          id?: string
          kod_nfn?: string | null
          pocet_jednotek?: number | null
          poskytovano_do?: string | null
          poskytovano_od?: string | null
          poznamka?: string | null
          stupen?: number | null
          updated_at?: string
          zdroj_financovani?: string | null
        }
        Update: {
          created_at?: string
          datum_ukonceni?: string | null
          datum_zahajeni?: string | null
          doporuceni_id?: string
          druh?: string
          fn?: string
          fpp?: string | null
          id?: string
          kod_nfn?: string | null
          pocet_jednotek?: number | null
          poskytovano_do?: string | null
          poskytovano_od?: string | null
          poznamka?: string | null
          stupen?: number | null
          updated_at?: string
          zdroj_financovani?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vp_podpurna_opatreni_doporuceni_id_fkey"
            columns: ["doporuceni_id"]
            isOneToOne: false
            referencedRelation: "vp_doporuceni"
            referencedColumns: ["id"]
          },
        ]
      }
      vp_student_care: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string
          dokumenty: NonNullable<Json>
          drive_url_private: string | null
          drive_url_public: string | null
          id: string
          ivp_evaluated_at: string | null
          ivp_required: boolean
          poznamka: string | null
          school_year: string
          spz_review_due: string | null
          spz_valid_until: string | null
          started_at: string
          status: string
          student_id: string
          typ_pece: Database["public"]["Enums"]["typ_vp_pece"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by: string
          dokumenty?: NonNullable<Json>
          drive_url_private?: string | null
          drive_url_public?: string | null
          id?: string
          ivp_evaluated_at?: string | null
          ivp_required?: boolean
          poznamka?: string | null
          school_year: string
          spz_review_due?: string | null
          spz_valid_until?: string | null
          started_at?: string
          status?: string
          student_id: string
          typ_pece: Database["public"]["Enums"]["typ_vp_pece"]
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string
          dokumenty?: NonNullable<Json>
          drive_url_private?: string | null
          drive_url_public?: string | null
          id?: string
          ivp_evaluated_at?: string | null
          ivp_required?: boolean
          poznamka?: string | null
          school_year?: string
          spz_review_due?: string | null
          spz_valid_until?: string | null
          started_at?: string
          status?: string
          student_id?: string
          typ_pece?: Database["public"]["Enums"]["typ_vp_pece"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "vp_student_care_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vp_student_care_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      vykaz_ku_snapshot: {
        Row: {
          captured_at: string
          druzina_pocet: number
          id: string
          indiv_41: number
          jiny_38: number
          mesic: number
          obed_pocet: number | null
          period: string
          rok: number
          std_36: number
        }
        ComputedFields: never
        Insert: {
          captured_at?: string
          druzina_pocet?: number
          id?: string
          indiv_41?: number
          jiny_38?: number
          mesic: number
          obed_pocet?: number | null
          period: string
          rok: number
          std_36?: number
        }
        Update: {
          captured_at?: string
          druzina_pocet?: number
          id?: string
          indiv_41?: number
          jiny_38?: number
          mesic?: number
          obed_pocet?: number | null
          period?: string
          rok?: number
          std_36?: number
        }
        Relationships: []
      }
      vykaz_ppc_uzaverka: {
        Row: {
          id: string
          locked_at: string
          locked_by: string | null
          obdobi: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          locked_at?: string
          locked_by?: string | null
          obdobi: string
        }
        Update: {
          id?: string
          locked_at?: string
          locked_by?: string | null
          obdobi?: string
        }
        Relationships: [
          {
            foreignKeyName: "vykaz_ppc_uzaverka_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      vykaz_z201: {
        Row: {
          hodnoty: Json | null
          kontroly: Json | null
          prepisy: NonNullable<Json>
          rok: number
          updated_at: string
          zmrazeno_at: string | null
          zmrazeno_by: string | null
        }
        ComputedFields: never
        Insert: {
          hodnoty?: Json | null
          kontroly?: Json | null
          prepisy?: NonNullable<Json>
          rok: number
          updated_at?: string
          zmrazeno_at?: string | null
          zmrazeno_by?: string | null
        }
        Update: {
          hodnoty?: Json | null
          kontroly?: Json | null
          prepisy?: NonNullable<Json>
          rok?: number
          updated_at?: string
          zmrazeno_at?: string | null
          zmrazeno_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vykaz_z201_zmrazeno_by_fkey"
            columns: ["zmrazeno_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      zamestnanci_nastaveni: {
        Row: {
          gdpr_md: string | null
          id: boolean
          prohlaseni_md: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gdpr_md?: string | null
          id?: boolean
          prohlaseni_md?: string | null
          updated_at?: string
        }
        Update: {
          gdpr_md?: string | null
          id?: boolean
          prohlaseni_md?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      zamestnanec_nastup: {
        Row: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          data_verze: number
          email: string
          formular_podepsan_dne: string | null
          id: string
          jmeno: string
          odeslano_at: string | null
          planovany_nastup: string | null
          pozice_popis: string | null
          pozvanka_odeslana_at: string | null
          pozvanka_plati_do: string
          pozvanka_pocet: number
          prijmeni: string
          schvaleno_at: string | null
          schvalil: string | null
          staff_id: string | null
          stav: string
          updated_at: string
          user_id: string | null
          vraceno_at: string | null
          vraceno_duvod: string | null
          zruseno_at: string | null
          zruseno_duvod: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          data_verze?: number
          email: string
          formular_podepsan_dne?: string | null
          id?: string
          jmeno: string
          odeslano_at?: string | null
          planovany_nastup?: string | null
          pozice_popis?: string | null
          pozvanka_odeslana_at?: string | null
          pozvanka_plati_do?: string
          pozvanka_pocet?: number
          prijmeni: string
          schvaleno_at?: string | null
          schvalil?: string | null
          staff_id?: string | null
          stav?: string
          updated_at?: string
          user_id?: string | null
          vraceno_at?: string | null
          vraceno_duvod?: string | null
          zruseno_at?: string | null
          zruseno_duvod?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          data?: NonNullable<Json>
          data_verze?: number
          email?: string
          formular_podepsan_dne?: string | null
          id?: string
          jmeno?: string
          odeslano_at?: string | null
          planovany_nastup?: string | null
          pozice_popis?: string | null
          pozvanka_odeslana_at?: string | null
          pozvanka_plati_do?: string
          pozvanka_pocet?: number
          prijmeni?: string
          schvaleno_at?: string | null
          schvalil?: string | null
          staff_id?: string | null
          stav?: string
          updated_at?: string
          user_id?: string | null
          vraceno_at?: string | null
          vraceno_duvod?: string | null
          zruseno_at?: string | null
          zruseno_duvod?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "zamestnanec_nastup_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zamestnanec_nastup_schvalil_fkey"
            columns: ["schvalil"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zamestnanec_nastup_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      zamestnanec_priloha: {
        Row: {
          cesta: string
          created_at: string
          druh: string
          id: string
          mime: string | null
          nahral: string | null
          nastup_id: string
          nazev_souboru: string | null
          staff_id: string | null
          velikost: number | null
        }
        ComputedFields: never
        Insert: {
          cesta: string
          created_at?: string
          druh: string
          id?: string
          mime?: string | null
          nahral?: string | null
          nastup_id: string
          nazev_souboru?: string | null
          staff_id?: string | null
          velikost?: number | null
        }
        Update: {
          cesta?: string
          created_at?: string
          druh?: string
          id?: string
          mime?: string | null
          nahral?: string | null
          nastup_id?: string
          nazev_souboru?: string | null
          staff_id?: string | null
          velikost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "zamestnanec_priloha_nastup_id_fkey"
            columns: ["nastup_id"]
            isOneToOne: false
            referencedRelation: "zamestnanec_nastup"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "zamestnanec_priloha_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      dokumenty_platne: {
        Row: {
          cislo_jednaci: string | null
          created_at: string | null
          datum_isteni: string | null
          datum_pm: string | null
          datum_prijeti: string | null
          datum_vyrizeni: string | null
          datum_vzniku: string | null
          datum_zahajeni_lhuty: string | null
          datum_zniceni: string | null
          ds_zprava_id: number | null
          id: string | null
          poradove_cislo: number | null
          poznamka: string | null
          predmet: string | null
          prilohy: Json | null
          rok: number | null
          skartacni_lhuta_let: number | null
          skartacni_znak:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer: Database["public"]["Enums"]["dokument_smer"] | null
          stav: Database["public"]["Enums"]["dokument_stav"] | null
          storno_duvod: string | null
          storno_nahrazeno_id: string | null
          stornovano_at: string | null
          subjekt_id: string | null
          subjekt_nazev_cache: string | null
          updated_at: string | null
          vecna_skupina_id: string | null
          zniceni_protokol_id: string | null
          zpracovatel_id: string | null
          zpusob_doruceni: Database["public"]["Enums"]["zpusob_doruceni"] | null
          zpusob_vyrizeni: Database["public"]["Enums"]["zpusob_vyrizeni"] | null
        }
        ComputedFields: never
        Insert: {
          cislo_jednaci?: string | null
          created_at?: string | null
          datum_isteni?: string | null
          datum_pm?: string | null
          datum_prijeti?: string | null
          datum_vyrizeni?: string | null
          datum_vzniku?: string | null
          datum_zahajeni_lhuty?: string | null
          datum_zniceni?: string | null
          ds_zprava_id?: number | null
          id?: string | null
          poradove_cislo?: number | null
          poznamka?: string | null
          predmet?: string | null
          prilohy?: Json | null
          rok?: number | null
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer?: Database["public"]["Enums"]["dokument_smer"] | null
          stav?: Database["public"]["Enums"]["dokument_stav"] | null
          storno_duvod?: string | null
          storno_nahrazeno_id?: string | null
          stornovano_at?: string | null
          subjekt_id?: string | null
          subjekt_nazev_cache?: string | null
          updated_at?: string | null
          vecna_skupina_id?: string | null
          zniceni_protokol_id?: string | null
          zpracovatel_id?: string | null
          zpusob_doruceni?:
            | Database["public"]["Enums"]["zpusob_doruceni"]
            | null
          zpusob_vyrizeni?:
            | Database["public"]["Enums"]["zpusob_vyrizeni"]
            | null
        }
        Update: {
          cislo_jednaci?: string | null
          created_at?: string | null
          datum_isteni?: string | null
          datum_pm?: string | null
          datum_prijeti?: string | null
          datum_vyrizeni?: string | null
          datum_vzniku?: string | null
          datum_zahajeni_lhuty?: string | null
          datum_zniceni?: string | null
          ds_zprava_id?: number | null
          id?: string | null
          poradove_cislo?: number | null
          poznamka?: string | null
          predmet?: string | null
          prilohy?: Json | null
          rok?: number | null
          skartacni_lhuta_let?: number | null
          skartacni_znak?:
            | Database["public"]["Enums"]["skartacni_znak_enum"]
            | null
          smer?: Database["public"]["Enums"]["dokument_smer"] | null
          stav?: Database["public"]["Enums"]["dokument_stav"] | null
          storno_duvod?: string | null
          storno_nahrazeno_id?: string | null
          stornovano_at?: string | null
          subjekt_id?: string | null
          subjekt_nazev_cache?: string | null
          updated_at?: string | null
          vecna_skupina_id?: string | null
          zniceni_protokol_id?: string | null
          zpracovatel_id?: string | null
          zpusob_doruceni?:
            | Database["public"]["Enums"]["zpusob_doruceni"]
            | null
          zpusob_vyrizeni?:
            | Database["public"]["Enums"]["zpusob_vyrizeni"]
            | null
        }
        Relationships: [
          {
            foreignKeyName: "dokumenty_storno_nahrazeno_id_fkey"
            columns: ["storno_nahrazeno_id"]
            isOneToOne: false
            referencedRelation: "dokumenty"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_storno_nahrazeno_id_fkey"
            columns: ["storno_nahrazeno_id"]
            isOneToOne: false
            referencedRelation: "dokumenty_platne"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_subjekt_id_fkey"
            columns: ["subjekt_id"]
            isOneToOne: false
            referencedRelation: "jmenny_rejstrik"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dokumenty_vecna_skupina_id_fkey"
            columns: ["vecna_skupina_id"]
            isOneToOne: false
            referencedRelation: "vecne_skupiny"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fk_dokumenty_zniceni_protokol"
            columns: ["zniceni_protokol_id"]
            isOneToOne: false
            referencedRelation: "skartacni_navrhy"
            referencedColumns: ["id"]
          },
        ]
      }
      micro_poll_current: {
        Row: {
          id: number | null
          message_id: string | null
          option_id: string | null
          recipient_id: string | null
          student_id: string | null
          voted_at: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "micro_poll_votes_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "micro_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "micro_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "micro_recipients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "micro_poll_votes_student_id_fkey"
            columns: ["student_id"]
            isOneToOne: false
            referencedRelation: "students"
            referencedColumns: ["id"]
          },
        ]
      }
      v_vykaz_ppc_blok: {
        Row: {
          blok_id: string | null
          cas_do: string | null
          cas_od: string | null
          datum: string | null
          je_suplovani: boolean | null
          minut: number | null
          nazev: string | null
          obdobi: string | null
          obsazeni_id: string | null
          pozice_na_bloku: string | null
          staff_id: string | null
          typ_bloku: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rozvrh_obsazeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      v_vykaz_ppc_den: {
        Row: {
          datum: string | null
          minut: number | null
          obdobi: string | null
          staff_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rozvrh_obsazeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
      v_vykaz_ppc_mesic: {
        Row: {
          dnu: number | null
          minut: number | null
          obdobi: string | null
          staff_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "rozvrh_obsazeni_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_unlock_semester_record: {
        Args: { p_id: string }
        Returns: undefined
      }
      bulletin_active_staff: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          first_name: string
          id: string
          last_name: string
        }[]
      }
      bulletin_resolve_recipients: {
        Args: {
          p_excluded_guardian_ids: string[]
          p_group_ids: string[]
          p_school_year: string
        }
        Returns: {
          email: string
          first_name: string
          id: string
          last_name: string
        }[]
      }
      bulletin_resolve_target_students: {
        Args: { p_group_ids: string[]; p_school_year: string }
        Returns: {
          group_id: string
          student_id: string
        }[]
      }
      can_read_guardian: { Args: { p_guardian_id: string }; Returns: boolean }
      can_read_guardian_ext: {
        Args: { p_guardian_id: string }
        Returns: boolean
      }
      can_read_student: { Args: { p_student_id: string }; Returns: boolean }
      can_read_student_ext: { Args: { p_student_id: string }; Returns: boolean }
      can_write_tridnice: { Args: Record<PropertyKey, never>; Returns: boolean }
      cancel_tripartita_reservation: {
        Args: { p_reservation_id: string }
        Returns: string
      }
      current_guardian_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_staff_id: { Args: Record<PropertyKey, never>; Returns: string }
      current_staff_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["staff_role"]
      }
      druzina_cutoff_ts: { Args: { p_date: string }; Returns: string }
      druzina_den_ocekavani: {
        Args: { p_datum: string; p_oddeleni_id: string }
        Returns: {
          first_name: string
          last_name: string
          ocekavano: boolean
          omluven: boolean
          override: boolean
          poznamka_odchod: string
          student_id: string
          vzor_default: boolean
        }[]
      }
      druzina_den_set: {
        Args: {
          p_datum: string
          p_poznamka?: string
          p_prihlasen: boolean
          p_student_id: string
        }
        Returns: undefined
      }
      druzina_den_stav: {
        Args: { p_datum: string; p_student_id: string }
        Returns: {
          aktivni: boolean
          is_school_day: boolean
          ocekavano: boolean
          oddeleni_id: string
          omluven: boolean
          override: boolean
          poznamka_odchod: string
          vzor_default: boolean
        }[]
      }
      druzina_is_school_day: { Args: { p_date: string }; Returns: boolean }
      druzina_kod_dne: { Args: { p_date: string }; Returns: string }
      druzina_month: {
        Args: { p_month: number; p_student_id: string; p_year: number }
        Returns: {
          datum: string
          is_school_day: boolean
          ocekavano: boolean
          omluven: boolean
          override: boolean
          poznamka_odchod: string
          toggling_open: boolean
          vzor_default: boolean
        }[]
      }
      druzina_prihlaska_odeslat: {
        Args: { p_prihlaska_id: string }
        Returns: string
      }
      druzina_prihlaska_rozhodnout: {
        Args: {
          p_decided_by: string
          p_prihlaska_id: string
          p_rozhodnuti: string
        }
        Returns: {
          r_enrollment_id: string
          r_obligation_id: string
        }[]
      }
      druzina_prihlaska_stornovat: {
        Args: { p_prihlaska_id: string }
        Returns: undefined
      }
      druzina_school_year: { Args: { p_date: string }; Returns: string }
      druzina_toggling_open: { Args: { p_date: string }; Returns: boolean }
      druzina_vytvorit_pohledavku: {
        Args: {
          p_created_by: string
          p_school_year: string
          p_student_id: string
        }
        Returns: string
      }
      druzina_vyzvedavajici_odebrat: {
        Args: { p_id: string }
        Returns: undefined
      }
      druzina_vyzvedavajici_portal: {
        Args: Record<PropertyKey, never>
        Returns: {
          enrollment_id: string
          id: string
          jmeno: string
          student_id: string
          telefon: string
        }[]
      }
      druzina_vyzvedavajici_ulozit: {
        Args: {
          p_enrollment_id: string
          p_id?: string
          p_jmeno: string
          p_telefon: string
        }
        Returns: string
      }
      duvera_anonymizuj: { Args: { p_dnes: string }; Returns: number }
      duvera_ma_pristup: { Args: { p_podnet: string }; Returns: boolean }
      duvera_pokus_inc: {
        Args: { p_druh: string; p_klic: string; p_okno: string }
        Returns: number
      }
      duvera_prehled: {
        Args: Record<PropertyKey, never>
        Returns: {
          ceka_na_skolu: boolean
          ceka_od: string
          eskalovano: boolean
          id: string
          odpovezeno: boolean
          pocet_ctenaru: number
          prijato_datum: string
          pripominka_stupen: number
          resitel: string
          stav: string
          tema: string
          typ_pisatele: string
          uzavreno_datum: string
          zdroj: string
        }[]
      }
      duvera_statistika: {
        Args: Record<PropertyKey, never>
        Returns: {
          anonymizovano: boolean
          hodin_do_reakce: number
          mesic: string
          odpovezeno: boolean
          tema: string
          typ_pisatele: string
          zdroj: string
        }[]
      }
      duvera_zaloz_papir: {
        Args: {
          p_body_enc: string
          p_ctenari: Json
          p_prijato_datum: string
          p_staff_id: string
          p_tema: string
          p_trida_text: string
          p_typ_pisatele: string
        }
        Returns: string
      }
      duvera_zaloz_podnet: {
        Args: {
          p_body_enc: string
          p_code_hmac: string
          p_ctenari: Json
          p_trida_text: string
          p_typ_pisatele: string
        }
        Returns: string
      }
      enrollment_classify_age: {
        Args: {
          p_datum_narozeni: string
          p_melo_odklad: boolean
          p_rok_zapisu: number
          p_skolni_rok_zacatek: string
        }
        Returns: {
          odklad_rezim: string
          vekova_kategorie: Database["public"]["Enums"]["enrollment_vekova_kategorie"]
          vyzaduje_lekare: boolean
          vyzaduje_ppp: boolean
          vyzaduje_specialistu: boolean
        }[]
      }
      enrollment_create_application: {
        Args: { p_typ: Database["public"]["Enums"]["enrollment_typ"] }
        Returns: string
      }
      enrollment_damm: { Args: { p_cislice: string }; Returns: number }
      enrollment_essl_open_spis: {
        Args: { p_application_id: string }
        Returns: string
      }
      enrollment_invite_second_guardian: {
        Args: {
          p_application_id: string
          p_email: string
          p_first_name?: string
          p_last_name?: string
          p_pribuzensky_vztah?: string
        }
        Returns: string
      }
      enrollment_is_guardian_on_application: {
        Args: { p_application_id: string }
        Returns: boolean
      }
      enrollment_is_owner_on_application: {
        Args: { p_application_id: string }
        Returns: boolean
      }
      enrollment_link_second_guardian: {
        Args: { p_guardian_id: string }
        Returns: {
          application_id: string
          stav: Database["public"]["Enums"]["enrollment_guardian_stav"]
        }[]
      }
      enrollment_losovat: {
        Args: { p_pritomni: string; p_rok: number }
        Returns: undefined
      }
      enrollment_mark_invite_sent: {
        Args: { p_guardian_id: string }
        Returns: undefined
      }
      enrollment_migrate_to_student: {
        Args: { p_application_id: string; p_decision_id: number }
        Returns: string
      }
      enrollment_msmt_predvyplneni: {
        Args: {
          p_app: Omit<
            Database["public"]["Tables"]["enrollment_applications"]["Row"],
            Database["public"]["Tables"]["enrollment_applications"]["ComputedFields"]
          >
        }
        Returns: {
          izop: string
          kod_zahajeni: string
          odhl: string
        }[]
      }
      enrollment_protokol_otevrit: {
        Args: { p_duvod: string; p_rok: number }
        Returns: undefined
      }
      enrollment_protokol_uzavren: { Args: { p_rok: number }; Returns: boolean }
      enrollment_protokol_uzavrit: { Args: { p_rok: number }; Returns: string }
      enrollment_record_decision: {
        Args: {
          p_application_id: string
          p_cilovy_school_year?: string
          p_datum_nastupu?: string
          p_duvod?: string
          p_rozhodnuti: Database["public"]["Enums"]["enrollment_rozhodnuti"]
        }
        Returns: number
      }
      enrollment_rok_zapisu: { Args: { p_kdy: string }; Returns: number }
      enrollment_uzavrit_zapis: { Args: { p_rok: number }; Returns: string }
      enrollment_validate_address: {
        Args: {
          p_cislo: string
          p_obec: string
          p_psc: string
          p_ulice: string
        }
        Returns: Json
      }
      enrollment_zapis_uzavren: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      enrollment_zverejnit: {
        Args: {
          p_duvody?: Json
          p_nastup: string
          p_prijato: number
          p_rok: number
          p_skolni_rok: string
        }
        Returns: number
      }
      essl_log: {
        Args: {
          p_detail?: Json
          p_dokument_id?: string
          p_operace: Database["public"]["Enums"]["essl_operace"]
          p_skartacni_navrh_id?: string
          p_spis_id?: string
          p_uzivatel_popis_override?: string
        }
        Returns: undefined
      }
      generate_bozp_alerts: { Args: { p_school_year: string }; Returns: Json }
      generate_kod_zaka: { Args: { rok_narozeni: number }; Returns: string }
      generate_rozvrh: {
        Args: { p_date_from: string; p_date_to: string; p_group_id: string }
        Returns: {
          inserted: number
          skipped: number
        }[]
      }
      generate_vp_alerts: {
        Args: Record<PropertyKey, never>
        Returns: {
          inserted_count: number
        }[]
      }
      get_bulletin_email_stats: {
        Args: { p_post_id: string }
        Returns: {
          cnt: number
          event_type: string
        }[]
      }
      get_bulletin_for_guardian: {
        Args: { p_school_year?: string }
        Returns: {
          body: string
          email_sent_at: string
          event_date: string
          event_location: string
          id: string
          school_year: string
          title: string
          type: string
          valid_from: string
          valid_until: string
        }[]
      }
      get_bulletin_read_by_class: {
        Args: { p_post_id: string }
        Returns: {
          class_id: string
          class_name: string
          opened: boolean
          student_id: string
          student_name: string
        }[]
      }
      get_consent_overview: {
        Args: { p_school_year: string }
        Returns: {
          code: string
          first_name: string
          kod_zaka: string
          last_name: string
          special_category: boolean
          state: string
          student_id: string
          title: string
        }[]
      }
      get_consents_for_guardian: {
        Args: { p_student_id: string }
        Returns: {
          active_version: number
          body: string
          code: string
          definition_id: string
          duration_type: string
          my_decided_at: string
          my_status: string
          needs_reconsent: boolean
          responded_version: number
          sort_order: number
          special_category: boolean
          title: string
        }[]
      }
      get_dokumenty_ke_skartaci: {
        Args: { p_k_datu?: string }
        Returns: {
          cislo_jednaci: string
          datum_isteni: string
          id: string
          predmet: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          vecna_skupina: string
        }[]
      }
      get_enrollment_health_seed: {
        Args: { p_student_id: string }
        Returns: {
          lekar: string
          zdravotni_omezeni: string
        }[]
      }
      get_guardian_bulletin_posts: {
        Args: { p_limit?: number }
        Returns: {
          body_preview: string
          id: string
          published_at: string
          title: string
        }[]
      }
      get_guardian_micro_messages: {
        Args: { p_limit?: number }
        Returns: {
          acked: boolean
          body: string
          group_label: string
          id: string
          kind: Database["public"]["Enums"]["micro_kind"]
          link_url: string
          only_author: boolean
          poll_closes_at: string
          revision: number
          sent_at: string
          status: Database["public"]["Enums"]["micro_status"]
          token_enc: string
          urgent: boolean
        }[]
      }
      get_guardian_unpaid_receivables: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount_czk: number
          description: string
          due_date: string
          id: string
          status: string
          vs: string
        }[]
      }
      get_hodnoceni_counts: {
        Args: {
          p_school_year: string
          p_semester: number
          p_student_ids: string[]
        }
        Returns: {
          cnt: number
          student_id: string
        }[]
      }
      get_in_school_siblings: {
        Args: { p_student_id: string }
        Returns: {
          birth_date: string
          first_name: string
          group_name: string
          last_name: string
          student_id: string
        }[]
      }
      get_lunch_menu_week: {
        Args: { p_week_start?: string }
        Returns: {
          items: Json
          menu_date: string
          soup: string
          soup_allergens: number[]
          weekday: number
        }[]
      }
      get_my_children_groups: {
        Args: Record<PropertyKey, never>
        Returns: {
          group_id: string
          student_id: string
        }[]
      }
      get_my_staff_consents: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_version: number
          body: string
          code: string
          definition_id: string
          duration_type: string
          my_decided_at: string
          my_status: string
          needs_reconsent: boolean
          responded_version: number
          sort_order: number
          special_category: boolean
          title: string
        }[]
      }
      get_or_link_guardian_self: {
        Args: Record<PropertyKey, never>
        Returns: {
          first_name: string
          id: string
          last_name: string
        }[]
      }
      get_questionnaire_overview: {
        Args: { p_school_year: string }
        Returns: {
          first_name: string
          group_name: string
          guardian_filled: boolean
          kod_zaka: string
          last_name: string
          student_filled: boolean
          student_id: string
        }[]
      }
      get_spisy_ke_skartaci: {
        Args: { p_k_datu?: string }
        Returns: {
          datum_isteni: string
          id: string
          nazev: string
          skartacni_znak: Database["public"]["Enums"]["skartacni_znak_enum"]
          spisova_znacka: string
        }[]
      }
      get_staff_consent_overview: {
        Args: Record<PropertyKey, never>
        Returns: {
          code: string
          employment_end: string
          first_name: string
          last_name: string
          role: string
          special_category: boolean
          staff_id: string
          state: string
          title: string
        }[]
      }
      get_staff_group_ids: {
        Args: Record<PropertyKey, never>
        Returns: string[]
      }
      get_student_consent_state: {
        Args: { p_student_id: string }
        Returns: {
          code: string
          special_category: boolean
          state: string
          title: string
        }[]
      }
      get_students_in_school_year: {
        Args: { p_school_year: string }
        Returns: {
          first_name: string
          id: string
          kod_zaka: string
          last_name: string
        }[]
      }
      get_students_roster: {
        Args: { p_school_year: string }
        Returns: {
          birth_date: string
          first_name: string
          id: string
          kod_zaka: string
          last_name: string
          trida: string
        }[]
      }
      get_students_without_bozp: {
        Args: { p_school_year: string }
        Returns: {
          first_name: string
          id: string
          kod_zaka: string
          last_name: string
        }[]
      }
      get_tridni_kniha_for_guardian: {
        Args: { p_datum_do: string; p_datum_od: string; p_school_year: string }
        Returns: {
          bloky: Json
          cas_do: string
          cas_od: string
          datum: string
          den_v_tydnu: string
          group_id: string
          id: string
          nazev: string
          popis: string
          school_year: string
          svp_vystupy: Json
          trida: string
          typ_zaznamu: string
        }[]
      }
      guardian_can_access_student: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      guardian_cancel_absence_request: { Args: { p_id: string }; Returns: Json }
      has_role: { Args: { p_role: string }; Returns: boolean }
      hledej_skolu: {
        Args: { p_druh?: string; p_q: string }
        Returns: {
          druh: string
          izo: string
          nazev: string
          obec: string
          red_izo: string
          ulice: string
          zanikla_k: string
        }[]
      }
      hledej_v_tridnici: {
        Args: { p_group_id?: string; p_q: string; p_school_year?: string }
        Returns: {
          datum: string
          den_v_tydnu: string
          group_id: string
          nazev: string
          school_year: string
          shody: Json
          typ_zaznamu: string
          zaznam_id: string
        }[]
      }
      immutable_unaccent: { Args: { "": string }; Returns: string }
      is_director: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_director_or_vp: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_guardian: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_school_holiday: { Args: { check_date?: string }; Returns: boolean }
      is_vp: { Args: Record<PropertyKey, never>; Returns: boolean }
      lock_semester: {
        Args: { p_group_id: string; p_school_year: string; p_semester: number }
        Returns: number
      }
      lunch_age_category: {
        Args: { p_birth_date: string; p_ref_date: string }
        Returns: string
      }
      lunch_block_dates_add: {
        Args: {
          p_date_from: string
          p_date_to: string
          p_group_ids: string[]
          p_reason: string
        }
        Returns: number
      }
      lunch_block_dates_end: { Args: { p_id: string }; Returns: undefined }
      lunch_block_preview: {
        Args: {
          p_date_from: string
          p_date_to?: string
          p_group_ids: string[]
          p_isodow?: number
        }
        Returns: {
          orders: number
          students: number
        }[]
      }
      lunch_block_weekday_set: {
        Args: { p_active: boolean; p_group_id: string; p_isodow: number }
        Returns: undefined
      }
      lunch_blocks_min_date: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      lunch_cutoff_ts: { Args: { p_date: string }; Returns: string }
      lunch_day_editable: {
        Args: { p_date: string }
        Returns: {
          auto_cancelled: boolean
          blocked_reason: string
          first_name: string
          has_exception: boolean
          last_name: string
          ordered: boolean
          student_id: string
          trida: string
        }[]
      }
      lunch_day_roster: {
        Args: { p_date: string }
        Returns: {
          first_name: string
          last_name: string
          student_id: string
          trida: string
        }[]
      }
      lunch_day_roster_report: {
        Args: { p_date: string }
        Returns: {
          first_name: string
          last_name: string
          student_id: string
          trida: string
        }[]
      }
      lunch_effective_order_counts: {
        Args: { p_date: string }
        Returns: {
          older: number
          younger: number
        }[]
      }
      lunch_effective_orders: {
        Args: { p_date: string }
        Returns: {
          student_id: string
        }[]
      }
      lunch_generate_obligations: {
        Args: { p_due_date?: string; p_month: number; p_year: number }
        Returns: {
          created: number
          note: string
          ss_kod: string
        }[]
      }
      lunch_group_block_reason: {
        Args: { p_date: string; p_student_id: string }
        Returns: string
      }
      lunch_is_school_day: { Args: { p_date: string }; Returns: boolean }
      lunch_month: {
        Args: { p_month: number; p_student_id: string; p_year: number }
        Returns: {
          auto_cancelled: boolean
          blocked_reason: string
          is_school_day: boolean
          menu_date: string
          ordered: boolean
          ordering_open: boolean
        }[]
      }
      lunch_month_billing: {
        Args: { p_month: number; p_year: number }
        Returns: {
          age_category: string
          amount: number
          first_name: string
          last_name: string
          meals: number
          student_id: string
          trida: string
          unit_price: number
        }[]
      }
      lunch_ordering_open: { Args: { p_date: string }; Returns: boolean }
      lunch_school_year: { Args: { p_date: string }; Returns: string }
      lunch_set_order: {
        Args: { p_menu_date: string; p_ordered: boolean; p_student_id: string }
        Returns: undefined
      }
      lunch_staff_set_exception: {
        Args: { p_menu_date: string; p_on: boolean; p_student_id: string }
        Returns: undefined
      }
      lunch_staff_set_order: {
        Args: { p_menu_date: string; p_ordered: boolean; p_student_id: string }
        Returns: undefined
      }
      lunch_student_blocked: {
        Args: { p_date: string; p_student_id: string }
        Returns: boolean
      }
      mapa_pokroku_aktualni_obdobi: {
        Args: Record<PropertyKey, never>
        Returns: Record<string, unknown>
      }
      mapa_pokroku_je_pruvodce: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      mapa_pokroku_muze_cist: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      mapa_pokroku_muze_zapsat: {
        Args: {
          p_school_year: string
          p_semester: number
          p_student_id: string
        }
        Returns: boolean
      }
      mapa_pokroku_zaci: {
        Args: { p_school_year: string; p_student_ids?: string[] }
        Returns: {
          first_name: string
          id: string
          kod_zaka: string
          last_name: string
          rocnik: number
        }[]
      }
      matrika_future_payment_obligations: {
        Args: { p_last_day: string; p_student_id: string }
        Returns: {
          amount: number
          due_date: string
          matched_amount: number
          obligation_id: string
          paid: boolean
          popis: string
          school_year: string
        }[]
      }
      matrika_set_rocnik: {
        Args: {
          p_new_rocnik: number
          p_reason: string
          p_student_id: string
          p_valid_from: string
        }
        Returns: undefined
      }
      matrika_withdraw_student: {
        Args: {
          p_last_day: string
          p_reason: string
          p_student_id: string
          p_target_izo: string
        }
        Returns: undefined
      }
      micro_claim_due: {
        Args: { p_limit: number }
        Returns: {
          author_staff_id: string
          body: string
          cancelled_at: string | null
          created_at: string
          discord_channel_id: string | null
          discord_mirror_message_id: string | null
          discord_preview_token: string | null
          discord_preview_token_at: string | null
          discord_source_message_id: string | null
          discord_thread_id: string | null
          escalated_at: string | null
          exclude_absent: boolean
          held_by_quiet_hours: boolean
          id: string
          kind: Database["public"]["Enums"]["micro_kind"]
          link_preview: Json | null
          link_url: string | null
          mirror_dirty: boolean
          mirror_updated_at: string | null
          only_author: boolean
          poll_closed_posted_at: string | null
          poll_closes_at: string | null
          results_visibility: Database["public"]["Enums"]["micro_results_visibility"]
          retracted_at: string | null
          revision: number
          school_year: string
          send_at: string | null
          sent_at: string | null
          source: string
          status: Database["public"]["Enums"]["micro_status"]
          to_team: boolean
          updated_at: string
          urgent: boolean
        }[]
        SetofOptions: {
          from: "*"
          to: "micro_messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      micro_message_stats: {
        Args: { p_message_id: string }
        Returns: {
          acked: number
          children: number
          emailed: number
          nothing: number
          opened: number
          shown: number
          undelivered: number
        }[]
      }
      micro_poll_stats: {
        Args: { p_message_id: string }
        Returns: {
          label: string
          option_id: string
          pos: number
          votes: number
        }[]
      }
      micro_preview_counts: {
        Args: {
          p_date: string
          p_exclude_absent: boolean
          p_group_ids: string[]
          p_school_year: string
        }
        Returns: {
          children: number
          email_only: number
          guardians: number
          no_contact: number
          with_push: number
        }[]
      }
      micro_record_event: {
        Args: {
          p_kind: Database["public"]["Enums"]["micro_event_kind"]
          p_meta?: Json
          p_recipient_id: string
        }
        Returns: boolean
      }
      micro_resolve_recipients: {
        Args: {
          p_date: string
          p_exclude_absent: boolean
          p_group_ids: string[]
          p_school_year: string
        }
        Returns: {
          email: string
          group_id: string
          guardian_id: string
          phone: string
          student_id: string
        }[]
      }
      micro_tick_needed: { Args: Record<PropertyKey, never>; Returns: boolean }
      msmt_kod_zaka_z_kod_zaka: {
        Args: { p_kod_zaka: string }
        Returns: string
      }
      msmt_novy_kod_zaka: { Args: Record<PropertyKey, never>; Returns: string }
      nastavit_blok_priznak: {
        Args: {
          p_blok_id: string
          p_osoba_id?: string
          p_poznamka?: string
          p_typ_kod: string
        }
        Returns: string
      }
      nastup_napoj_se: {
        Args: { p_id: string }
        Returns: {
          created_at: string
          created_by: string | null
          data: NonNullable<Json>
          data_verze: number
          email: string
          formular_podepsan_dne: string | null
          id: string
          jmeno: string
          odeslano_at: string | null
          planovany_nastup: string | null
          pozice_popis: string | null
          pozvanka_odeslana_at: string | null
          pozvanka_plati_do: string
          pozvanka_pocet: number
          prijmeni: string
          schvaleno_at: string | null
          schvalil: string | null
          staff_id: string | null
          stav: string
          updated_at: string
          user_id: string | null
          vraceno_at: string | null
          vraceno_duvod: string | null
          zruseno_at: string | null
          zruseno_duvod: string | null
        }
        SetofOptions: {
          from: "*"
          to: "zamestnanec_nastup"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      nastup_odeslat: { Args: { p_id: string }; Returns: undefined }
      nastup_schvalit: {
        Args: {
          p_discord_user_id: string
          p_dotaznik: Json
          p_employment_start: string
          p_employment_type: Database["public"]["Enums"]["employment_type"]
          p_group_ids: string[]
          p_id: string
          p_osobni: Json
          p_role: Database["public"]["Enums"]["staff_role"]
          p_sekundarni: string[]
          p_typ: Database["public"]["Enums"]["typ_zamestnance"]
        }
        Returns: string
      }
      nastup_uloz: { Args: { p_data: Json; p_id: string }; Returns: undefined }
      nastup_vratit: {
        Args: { p_duvod: string; p_id: string }
        Returns: undefined
      }
      nastup_zrusit: {
        Args: { p_duvod: string; p_id: string }
        Returns: undefined
      }
      new_school_year_rollover: {
        Args: { p_current_year: string; p_new_year: string }
        Returns: Json
      }
      odchod_dnes: { Args: Record<PropertyKey, never>; Returns: string }
      odchod_druzina_obnovit: {
        Args: { p_datum: string; p_snap: Json; p_student_id: string }
        Returns: undefined
      }
      odchod_druzina_odhlasit: {
        Args: { p_datum: string; p_student_id: string }
        Returns: Json
      }
      odchod_efektivni: {
        Args: { p_datum: string; p_student_ids: string[] }
        Returns: {
          cas: string
          jina_jmeno: string
          jina_telefon: string
          jina_vztah: string
          osoba_id: string
          osoba_jmeno: string
          osoba_telefon: string
          povereni_id: string
          prevzal_jmeno: string
          prevzato_at: string
          student_id: string
          vyjimka_id: string
          zdroj: string
          zpusob: string
        }[]
      }
      odchod_kde: {
        Args: { p_cas: string; p_datum: string; p_student_id: string }
        Returns: string
      }
      odchod_osoba_odebrat: { Args: { p_id: string }; Returns: undefined }
      odchod_osoba_ulozit: {
        Args: {
          p_id?: string
          p_jmeno: string
          p_student_ids: string[]
          p_telefon: string
          p_vztah?: string
        }
        Returns: string
      }
      odchod_osoba_z_druziny: { Args: { p_dv_id: string }; Returns: string }
      odchod_portal: { Args: Record<PropertyKey, never>; Returns: Json }
      odchod_povereni_ulozit: {
        Args: { p_pravidla: Json; p_student_id: string }
        Returns: string
      }
      odchod_povereni_ze_zapisu: {
        Args: { p_enrollment_id: string; p_zdroj: string }
        Returns: string
      }
      odchod_prijemci: {
        Args: { p_casy: string[]; p_datum: string; p_student_id: string }
        Returns: {
          discord_user_id: string
          jmeno: string
          kde: string
          staff_id: string
        }[]
      }
      odchod_ted_cas: { Args: Record<PropertyKey, never>; Returns: string }
      odchod_tel_klic: { Args: { p_tel: string }; Returns: string }
      odchod_vyjimka_prevzit: { Args: { p_id: string }; Returns: boolean }
      odchod_vyjimka_set: {
        Args: {
          p_cas: string
          p_datum: string
          p_jina_jmeno?: string
          p_jina_telefon?: string
          p_jina_vztah?: string
          p_osoba_id?: string
          p_poznamka?: string
          p_student_id: string
          p_zdroj?: string
          p_zpusob: string
        }
        Returns: string
      }
      odchod_vyjimka_zrusit: { Args: { p_id: string }; Returns: undefined }
      odchody_tick_needed: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      osobni_udaje_uloz: {
        Args: { p_dotaznik: Json; p_osobni: Json }
        Returns: string[]
      }
      potvrdit_blok: {
        Args: {
          p_absent_ids?: string[]
          p_added_ids?: string[]
          p_blok_id: string
          p_obsah?: string
        }
        Returns: string
      }
      pravidla_cyklus: {
        Args: { p_dnes: string; p_interval: number; p_platnost: string }
        Returns: string
      }
      pravidla_dnes: { Args: Record<PropertyKey, never>; Returns: string }
      pravidla_stav: {
        Args: { p_staff_id?: string }
        Returns: {
          cyklus_od: string
          dokument_id: string
          lhuta_do: string
          major: number
          minor: number
          potvrzeni_id: string
          potvrzeno_at: string
          potvrzeno_verze: string
          staff_id: string
          stav: string
          verze_id: string
        }[]
      }
      pravidla_stav_zz: {
        Args: { p_guardian_id?: string }
        Returns: {
          dokument_id: string
          guardian_id: string
          lhuta_do: string
          ma_portal: boolean
          major: number
          minor: number
          potvrzeni_id: string
          potvrzeno_at: string
          potvrzeno_verze: string
          stav: string
          verze_id: string
        }[]
      }
      pravidla_uloz_otazky: {
        Args: { p_otazky: Json; p_verze_id: string }
        Returns: number
      }
      pregenerovat_rozvrh_prepis: {
        Args: { p_date_from: string; p_date_to: string; p_group_id: string }
        Returns: {
          deleted: number
          inserted: number
          kept: Json
        }[]
      }
      push_subscribe: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_platform: string
          p_user_agent: string
        }
        Returns: string
      }
      push_unsubscribe: { Args: { p_endpoint: string }; Returns: undefined }
      recalculate_semester_summary: {
        Args: {
          p_group_id: string
          p_school_year: string
          p_semester: number
          p_student_id: string
        }
        Returns: undefined
      }
      reserve_tripartita_slot: {
        Args: { p_note?: string; p_slot_id: string; p_student_id: string }
        Returns: string
      }
      resolve_bozp_alerts: {
        Args: { p_student_id: string }
        Returns: undefined
      }
      rollover_vp_care: {
        Args: { p_from_year: string; p_to_year: string }
        Returns: {
          copied_count: number
        }[]
      }
      rozpojit_blok: {
        Args: { p_blok_id: string; p_group_id: string }
        Returns: undefined
      }
      rozpojit_sablonu: {
        Args: { p_group_id: string; p_sablona_id: string }
        Returns: {
          odpojeno_bloku: number
          ponechano_bloku: number
        }[]
      }
      rozvrh_blok_vlastnik: { Args: { p_blok_id: string }; Returns: string }
      rozvrh_mesic_zamcen: { Args: { p_datum: string }; Returns: boolean }
      rozvrh_slouc_blok: {
        Args: { p_do: string; p_z: string }
        Returns: undefined
      }
      set_consent: {
        Args: {
          p_definition_id: string
          p_status: string
          p_student_id: string
        }
        Returns: string
      }
      set_staff_consent: {
        Args: { p_definition_id: string; p_status: string }
        Returns: string
      }
      spadova_skola: {
        Args: { p_ruian_kod: string }
        Returns: {
          izo: string
          nazev: string
          obec: string
          psc: string
          reditel: string
          snapshot: string
          stav: string
          ulice: string
        }[]
      }
      spojit_blok: {
        Args: {
          p_blok_id: string
          p_group_ids: string[]
          p_slouceni_ids?: string[]
        }
        Returns: undefined
      }
      spojit_sablonu: {
        Args: {
          p_group_ids: string[]
          p_sablona_id: string
          p_slouceni_sablona_ids?: string[]
        }
        Returns: {
          ponechano_bloku: number
          pripojeno_bloku: number
          slouceno_bloku: number
        }[]
      }
      staff_aktualni_role: { Args: { p_staff_id: string }; Returns: string[] }
      staff_can_access_student: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      staff_can_read_campaign: {
        Args: { p_campaign_id: string }
        Returns: boolean
      }
      student_is_attending: { Args: { p_student_id: string }; Returns: boolean }
      tripartita_slot_open_for_student: {
        Args: { p_group_id: string; p_student_id: string }
        Returns: boolean
      }
      usage_db_size: { Args: Record<PropertyKey, never>; Returns: number }
      vf_lunch_month_counts: {
        Args: { p_from: string; p_to: string }
        Returns: {
          mesic: string
          pocet: number
        }[]
      }
      zajistit_kontejnery_bloku: {
        Args: { p_blok_id: string }
        Returns: string
      }
      zrusit_blok_priznak: {
        Args: { p_blok_id: string; p_typ_kod: string }
        Returns: undefined
      }
      zrusit_potvrzeni_blok: { Args: { p_blok_id: string }; Returns: undefined }
    }
    Enums: {
      address_typ: "trvale" | "kontaktni"
      alert_severity: "info" | "warning" | "critical"
      contract_type: "enrollment" | "amendment" | "termination"
      dokument_smer: "prijaty" | "odchozi" | "vlastni"
      dokument_stav:
        | "prijat"
        | "prideleno"
        | "ve_vyrizeni"
        | "vyrizeno"
        | "uzavreno"
      employment_type: "full_time" | "part_time" | "dpp" | "dpc"
      enrollment_doklad_stav: "nedodano" | "prijato"
      enrollment_guardian_role: "vlastnik" | "spoluzastupce"
      enrollment_guardian_stav: "pozvan" | "zaregistrovan" | "potvrzeno"
      enrollment_prestup_doporuceni: "ano" | "ne" | "zatim_ne"
      enrollment_rozhodnuti:
        | "prijat"
        | "nepryjat_kapacita"
        | "nepryjat_jiny_duvod"
        | "odklad"
        | "prestup_zamitnut"
        | "stornovano_rodicem"
        | "nedostavili_se"
        | "autoremedura_prijat"
        | "autoremedura_nepryjat"
      enrollment_specificke_potreby:
        | "ne"
        | "ano_mame_podklady"
        | "ano_zatim_nemame"
      enrollment_stav:
        | "zalozena"
        | "ceka_na_spoluzastupce"
        | "dotaznik_rozpracovany"
        | "dotaznik_odeslan"
        | "k_rozhodnuti"
        | "prijat"
        | "nepryjat"
        | "odklad"
        | "prestup_zamitnut"
        | "stornovano_rodicem"
        | "nedostavili_se"
        | "autoremedura_zmeneno"
      enrollment_typ: "zapis" | "prestup"
      enrollment_vekova_kategorie:
        | "bezne_okno"
        | "predcasny_zari_prosinec"
        | "predcasny_leden_cerven"
        | "prilis_mlade"
        | "po_odkladu"
      essl_operace:
        | "dokument_prijat"
        | "dokument_evidovan"
        | "dokument_pridelan"
        | "dokument_vyrizeno"
        | "dokument_uzavreno"
        | "spis_zalozen"
        | "spis_uzavren"
        | "dokument_pridan_do_spisu"
        | "skartacni_navrh_vytvoren"
        | "skartacni_souhlas_prijat"
        | "dokument_znicen"
        | "nahlednuti_externi_osoby"
        | "dokument_stornovan"
      guardian_role:
        | "matka"
        | "otec"
        | "porucnik"
        | "opatrovnik"
        | "pestoun"
        | "sverena_pece"
        | "jiny_zz"
        | "kontaktni_osoba"
      jmenny_typ: "fyzicka_osoba" | "pravnicka_osoba" | "organ_verejne_moci"
      kat_list_stav: "k_dispozici" | "chybi" | "nevyzadovano"
      micro_event_kind:
        | "push_sent"
        | "push_failed"
        | "push_shown"
        | "email_queued"
        | "opened"
        | "acked"
        | "sms_sent"
        | "sms_failed"
      micro_kind: "info" | "confirm" | "poll"
      micro_results_visibility: "never" | "after_vote" | "after_close"
      micro_status:
        | "draft"
        | "scheduled"
        | "sending"
        | "sent"
        | "cancelled"
        | "retracted"
        | "failed"
      skartacni_znak_enum: "A" | "S" | "V"
      staff_role: "director" | "vp" | "guide" | "assistant" | "readonly"
      student_status: "active" | "archived" | "withdrawn"
      stupen_zvladnuti:
        | "s_jistotou"
        | "castecne"
        | "s_dopomoci"
        | "nezacali"
        | "nezvlada"
      typ_vp_pece: "watch" | "po_1" | "po_2" | "po_3" | "po_4" | "po_5"
      typ_zamestnance: "pedagogicky" | "THP"
      zpusob_doruceni: "datova_schranka" | "email" | "posta" | "osobne"
      zpusob_plneni_psd:
        | "11"
        | "12"
        | "15"
        | "21"
        | "22"
        | "23"
        | "24"
        | "25"
        | "30"
        | "40"
        | "50"
      zpusob_vyrizeni:
        | "odpoved_odeslana"
        | "rozhodnuti_vydano"
        | "postoupeno"
        | "ulozeno_bez_odpovedi"
        | "vzato_na_vedomi"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  web: {
    Tables: {
      access_tokens: {
        Row: {
          created_at: string
          id: string
          label: string | null
          revoked_at: string | null
          school_year: string
          scope: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          label?: string | null
          revoked_at?: string | null
          school_year: string
          scope?: string
          token_hash: string
        }
        Update: {
          created_at?: string
          id?: string
          label?: string | null
          revoked_at?: string | null
          school_year?: string
          scope?: string
          token_hash?: string
        }
        Relationships: []
      }
      documents: {
        Row: {
          category: string
          created_at: string
          drive_file_id: string
          id: string
          is_current: boolean
          published_at: string
          slug: string
          supersedes_id: string | null
          title: string
          version: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          drive_file_id: string
          id?: string
          is_current?: boolean
          published_at?: string
          slug: string
          supersedes_id?: string | null
          title: string
          version?: number
        }
        Update: {
          category?: string
          created_at?: string
          drive_file_id?: string
          id?: string
          is_current?: boolean
          published_at?: string
          slug?: string
          supersedes_id?: string | null
          title?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "documents_supersedes_id_fkey"
            columns: ["supersedes_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      galleries: {
        Row: {
          cover_photo_id: string | null
          created_at: string
          depicted_groups: string[]
          description_md: string | null
          drive_folder_id: string | null
          event_date: string | null
          id: string
          school_year: string
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cover_photo_id?: string | null
          created_at?: string
          depicted_groups?: string[]
          description_md?: string | null
          drive_folder_id?: string | null
          event_date?: string | null
          id?: string
          school_year: string
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cover_photo_id?: string | null
          created_at?: string
          depicted_groups?: string[]
          description_md?: string | null
          drive_folder_id?: string | null
          event_date?: string | null
          id?: string
          school_year?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "galleries_cover_fk"
            columns: ["cover_photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      photo_tags: {
        Row: {
          photo_id: string
          student_id: string
        }
        ComputedFields: never
        Insert: {
          photo_id: string
          student_id: string
        }
        Update: {
          photo_id?: string
          student_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "photo_tags_photo_id_fkey"
            columns: ["photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
        ]
      }
      photos: {
        Row: {
          caption: string | null
          created_at: string
          drive_file_id: string
          gallery_id: string
          height: number | null
          id: string
          no_identifiable_person: boolean
          placeholder: string | null
          sort_order: number
          width: number | null
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          drive_file_id: string
          gallery_id: string
          height?: number | null
          id?: string
          no_identifiable_person?: boolean
          placeholder?: string | null
          sort_order?: number
          width?: number | null
        }
        Update: {
          caption?: string | null
          created_at?: string
          drive_file_id?: string
          gallery_id?: string
          height?: number | null
          id?: string
          no_identifiable_person?: boolean
          placeholder?: string | null
          sort_order?: number
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "photos_gallery_id_fkey"
            columns: ["gallery_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_staff_id: string | null
          body_md: string
          cover_photo_id: string | null
          created_at: string
          gallery_id: string | null
          id: string
          publish_at: string | null
          school_year: string
          slug: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_staff_id?: string | null
          body_md?: string
          cover_photo_id?: string | null
          created_at?: string
          gallery_id?: string | null
          id?: string
          publish_at?: string | null
          school_year: string
          slug: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          author_staff_id?: string | null
          body_md?: string
          cover_photo_id?: string | null
          created_at?: string
          gallery_id?: string | null
          id?: string
          publish_at?: string | null
          school_year?: string
          slug?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_cover_photo_id_fkey"
            columns: ["cover_photo_id"]
            isOneToOne: false
            referencedRelation: "photos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_gallery_id_fkey"
            columns: ["gallery_id"]
            isOneToOne: false
            referencedRelation: "galleries"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      access_token_valid: { Args: { p_id: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean }
      photo_is_publishable: { Args: { p_photo: string }; Returns: boolean }
      student_has_web_photo_consent: {
        Args: { p_student_id: string }
        Returns: boolean
      }
      verify_access_token: {
        Args: { p_hash: string }
        Returns: {
          school_year: string
          token_id: string
        }[]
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
    Enums: {
      address_typ: ["trvale", "kontaktni"],
      alert_severity: ["info", "warning", "critical"],
      contract_type: ["enrollment", "amendment", "termination"],
      dokument_smer: ["prijaty", "odchozi", "vlastni"],
      dokument_stav: [
        "prijat",
        "prideleno",
        "ve_vyrizeni",
        "vyrizeno",
        "uzavreno",
      ],
      employment_type: ["full_time", "part_time", "dpp", "dpc"],
      enrollment_doklad_stav: ["nedodano", "prijato"],
      enrollment_guardian_role: ["vlastnik", "spoluzastupce"],
      enrollment_guardian_stav: ["pozvan", "zaregistrovan", "potvrzeno"],
      enrollment_prestup_doporuceni: ["ano", "ne", "zatim_ne"],
      enrollment_rozhodnuti: [
        "prijat",
        "nepryjat_kapacita",
        "nepryjat_jiny_duvod",
        "odklad",
        "prestup_zamitnut",
        "stornovano_rodicem",
        "nedostavili_se",
        "autoremedura_prijat",
        "autoremedura_nepryjat",
      ],
      enrollment_specificke_potreby: [
        "ne",
        "ano_mame_podklady",
        "ano_zatim_nemame",
      ],
      enrollment_stav: [
        "zalozena",
        "ceka_na_spoluzastupce",
        "dotaznik_rozpracovany",
        "dotaznik_odeslan",
        "k_rozhodnuti",
        "prijat",
        "nepryjat",
        "odklad",
        "prestup_zamitnut",
        "stornovano_rodicem",
        "nedostavili_se",
        "autoremedura_zmeneno",
      ],
      enrollment_typ: ["zapis", "prestup"],
      enrollment_vekova_kategorie: [
        "bezne_okno",
        "predcasny_zari_prosinec",
        "predcasny_leden_cerven",
        "prilis_mlade",
        "po_odkladu",
      ],
      essl_operace: [
        "dokument_prijat",
        "dokument_evidovan",
        "dokument_pridelan",
        "dokument_vyrizeno",
        "dokument_uzavreno",
        "spis_zalozen",
        "spis_uzavren",
        "dokument_pridan_do_spisu",
        "skartacni_navrh_vytvoren",
        "skartacni_souhlas_prijat",
        "dokument_znicen",
        "nahlednuti_externi_osoby",
        "dokument_stornovan",
      ],
      guardian_role: [
        "matka",
        "otec",
        "porucnik",
        "opatrovnik",
        "pestoun",
        "sverena_pece",
        "jiny_zz",
        "kontaktni_osoba",
      ],
      jmenny_typ: ["fyzicka_osoba", "pravnicka_osoba", "organ_verejne_moci"],
      kat_list_stav: ["k_dispozici", "chybi", "nevyzadovano"],
      micro_event_kind: [
        "push_sent",
        "push_failed",
        "push_shown",
        "email_queued",
        "opened",
        "acked",
        "sms_sent",
        "sms_failed",
      ],
      micro_kind: ["info", "confirm", "poll"],
      micro_results_visibility: ["never", "after_vote", "after_close"],
      micro_status: [
        "draft",
        "scheduled",
        "sending",
        "sent",
        "cancelled",
        "retracted",
        "failed",
      ],
      skartacni_znak_enum: ["A", "S", "V"],
      staff_role: ["director", "vp", "guide", "assistant", "readonly"],
      student_status: ["active", "archived", "withdrawn"],
      stupen_zvladnuti: [
        "s_jistotou",
        "castecne",
        "s_dopomoci",
        "nezacali",
        "nezvlada",
      ],
      typ_vp_pece: ["watch", "po_1", "po_2", "po_3", "po_4", "po_5"],
      typ_zamestnance: ["pedagogicky", "THP"],
      zpusob_doruceni: ["datova_schranka", "email", "posta", "osobne"],
      zpusob_plneni_psd: [
        "11",
        "12",
        "15",
        "21",
        "22",
        "23",
        "24",
        "25",
        "30",
        "40",
        "50",
      ],
      zpusob_vyrizeni: [
        "odpoved_odeslana",
        "rozhodnuti_vydano",
        "postoupeno",
        "ulozeno_bez_odpovedi",
        "vzato_na_vedomi",
      ],
    },
  },
  web: {
    Enums: {},
  },
} as const
