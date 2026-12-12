
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_users": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"ai_demos": {
                  Row: {
                    "config": NonNullable<Json>,"created_at": string,"description_ar": string,"description_en": string,"embed_url": string | null,"external_url": string | null,"featured": boolean,"id": string,"labels": (string)[],"model_card_ar": string,"model_card_en": string,"model_path": string | null,"model_url": string | null,"project_id": string | null,"published_at": string | null,"runner": string,"slug": string,"sort_order": number,"status": Database["public"]['Enums']["content_status"],"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"embed_url"?: string | null,"external_url"?: string | null,"featured"?: boolean,"id"?: string,"labels"?: (string)[],"model_card_ar"?: string,"model_card_en"?: string,"model_path"?: string | null,"model_url"?: string | null,"project_id"?: string | null,"published_at"?: string | null,"runner": string,"slug": string,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"embed_url"?: string | null,"external_url"?: string | null,"featured"?: boolean,"id"?: string,"labels"?: (string)[],"model_card_ar"?: string,"model_card_en"?: string,"model_path"?: string | null,"model_url"?: string | null,"project_id"?: string | null,"published_at"?: string | null,"runner"?: string,"slug"?: string,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_demos_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"analytics_events": {
                  Row: {
                    "created_at": string,"device": string | null,"event": string,"id": number,"locale": string | null,"path": string,"referrer_host": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"device"?: string | null,"event": string,"id"?: never,"locale"?: string | null,"path": string,"referrer_host"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"device"?: string | null,"event"?: string,"id"?: never,"locale"?: string | null,"path"?: string,"referrer_host"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"certifications": {
                  Row: {
                    "created_at": string,"credential_id": string | null,"description_ar": string,"description_en": string,"expires_on": string | null,"featured": boolean,"id": string,"image_path": string | null,"issued_on": string | null,"issuer_ar": string,"issuer_en": string,"name_ar": string,"name_en": string,"published_at": string | null,"skills": (string)[],"sort_order": number,"status": Database["public"]['Enums']["content_status"],"updated_at": string,"verification_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"credential_id"?: string | null,"description_ar"?: string,"description_en"?: string,"expires_on"?: string | null,"featured"?: boolean,"id"?: string,"image_path"?: string | null,"issued_on"?: string | null,"issuer_ar"?: string,"issuer_en"?: string,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"skills"?: (string)[],"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"verification_url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"credential_id"?: string | null,"description_ar"?: string,"description_en"?: string,"expires_on"?: string | null,"featured"?: boolean,"id"?: string,"image_path"?: string | null,"issued_on"?: string | null,"issuer_ar"?: string,"issuer_en"?: string,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"skills"?: (string)[],"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"verification_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"education": {
                  Row: {
                    "created_at": string,"degree_ar": string,"degree_en": string,"description_ar": string,"description_en": string,"ended_on": string | null,"field_ar": string,"field_en": string,"grade": string | null,"id": string,"institution_ar": string,"institution_en": string,"is_expected": boolean,"logo_path": string | null,"published_at": string | null,"sort_order": number,"started_on": string | null,"status": Database["public"]['Enums']["content_status"],"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"degree_ar"?: string,"degree_en"?: string,"description_ar"?: string,"description_en"?: string,"ended_on"?: string | null,"field_ar"?: string,"field_en"?: string,"grade"?: string | null,"id"?: string,"institution_ar"?: string,"institution_en"?: string,"is_expected"?: boolean,"logo_path"?: string | null,"published_at"?: string | null,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"degree_ar"?: string,"degree_en"?: string,"description_ar"?: string,"description_en"?: string,"ended_on"?: string | null,"field_ar"?: string,"field_en"?: string,"grade"?: string | null,"id"?: string,"institution_ar"?: string,"institution_en"?: string,"is_expected"?: boolean,"logo_path"?: string | null,"published_at"?: string | null,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"experiences": {
                  Row: {
                    "created_at": string,"description_ar": string,"description_en": string,"ended_on": string | null,"featured": boolean,"id": string,"kind": Database["public"]['Enums']["experience_kind"],"location_ar": string,"location_en": string,"logo_path": string | null,"organization_ar": string,"organization_en": string,"published_at": string | null,"role_ar": string,"role_en": string,"sort_order": number,"started_on": string | null,"status": Database["public"]['Enums']["content_status"],"technologies": (string)[],"updated_at": string,"url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description_ar"?: string,"description_en"?: string,"ended_on"?: string | null,"featured"?: boolean,"id"?: string,"kind"?: Database["public"]['Enums']["experience_kind"],"location_ar"?: string,"location_en"?: string,"logo_path"?: string | null,"organization_ar"?: string,"organization_en"?: string,"published_at"?: string | null,"role_ar"?: string,"role_en"?: string,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"technologies"?: (string)[],"updated_at"?: string,"url"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"description_ar"?: string,"description_en"?: string,"ended_on"?: string | null,"featured"?: boolean,"id"?: string,"kind"?: Database["public"]['Enums']["experience_kind"],"location_ar"?: string,"location_en"?: string,"logo_path"?: string | null,"organization_ar"?: string,"organization_en"?: string,"published_at"?: string | null,"role_ar"?: string,"role_en"?: string,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"technologies"?: (string)[],"updated_at"?: string,"url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"media_assets": {
                  Row: {
                    "alt_ar": string,"alt_en": string,"bucket": string,"created_at": string,"created_by": string | null,"file_name": string,"height": number | null,"id": string,"mime_type": string,"path": string,"size_bytes": number,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_ar"?: string,"alt_en"?: string,"bucket": string,"created_at"?: string,"created_by"?: string | null,"file_name": string,"height"?: number | null,"id"?: string,"mime_type": string,"path": string,"size_bytes": number,"width"?: number | null
                  }
                  Update: {
                    "alt_ar"?: string,"alt_en"?: string,"bucket"?: string,"created_at"?: string,"created_by"?: string | null,"file_name"?: string,"height"?: number | null,"id"?: string,"mime_type"?: string,"path"?: string,"size_bytes"?: number,"width"?: number | null
                  }
                  Relationships: [
                    
                  ]
                },"posts": {
                  Row: {
                    "body_ar": string,"body_en": string,"cover_alt_ar": string,"cover_alt_en": string,"cover_image_path": string | null,"created_at": string,"excerpt_ar": string,"excerpt_en": string,"featured": boolean,"id": string,"published_at": string | null,"reading_minutes": number,"slug": string,"status": Database["public"]['Enums']["content_status"],"tags": (string)[],"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body_ar"?: string,"body_en"?: string,"cover_alt_ar"?: string,"cover_alt_en"?: string,"cover_image_path"?: string | null,"created_at"?: string,"excerpt_ar"?: string,"excerpt_en"?: string,"featured"?: boolean,"id"?: string,"published_at"?: string | null,"reading_minutes"?: number,"slug": string,"status"?: Database["public"]['Enums']["content_status"],"tags"?: (string)[],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "body_ar"?: string,"body_en"?: string,"cover_alt_ar"?: string,"cover_alt_en"?: string,"cover_image_path"?: string | null,"created_at"?: string,"excerpt_ar"?: string,"excerpt_en"?: string,"featured"?: boolean,"id"?: string,"published_at"?: string | null,"reading_minutes"?: number,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"tags"?: (string)[],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profile": {
                  Row: {
                    "availability_ar": string,"availability_en": string,"avatar_path": string | null,"bio_ar": string,"bio_en": string,"cv_path_ar": string | null,"cv_path_en": string | null,"full_name_ar": string,"full_name_en": string,"github_url": string | null,"headline_ar": string,"headline_en": string,"huggingface_url": string | null,"id": number,"kaggle_url": string | null,"linkedin_url": string | null,"location_ar": string,"location_en": string,"open_to_work": boolean,"public_email": string | null,"scholar_url": string | null,"updated_at": string,"website_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "availability_ar"?: string,"availability_en"?: string,"avatar_path"?: string | null,"bio_ar"?: string,"bio_en"?: string,"cv_path_ar"?: string | null,"cv_path_en"?: string | null,"full_name_ar"?: string,"full_name_en"?: string,"github_url"?: string | null,"headline_ar"?: string,"headline_en"?: string,"huggingface_url"?: string | null,"id"?: number,"kaggle_url"?: string | null,"linkedin_url"?: string | null,"location_ar"?: string,"location_en"?: string,"open_to_work"?: boolean,"public_email"?: string | null,"scholar_url"?: string | null,"updated_at"?: string,"website_url"?: string | null
                  }
                  Update: {
                    "availability_ar"?: string,"availability_en"?: string,"avatar_path"?: string | null,"bio_ar"?: string,"bio_en"?: string,"cv_path_ar"?: string | null,"cv_path_en"?: string | null,"full_name_ar"?: string,"full_name_en"?: string,"github_url"?: string | null,"headline_ar"?: string,"headline_en"?: string,"huggingface_url"?: string | null,"id"?: number,"kaggle_url"?: string | null,"linkedin_url"?: string | null,"location_ar"?: string,"location_en"?: string,"open_to_work"?: boolean,"public_email"?: string | null,"scholar_url"?: string | null,"updated_at"?: string,"website_url"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"project_media": {
                  Row: {
                    "alt_ar": string,"alt_en": string,"created_at": string,"external_url": string | null,"id": string,"kind": Database["public"]['Enums']["media_kind"],"mime_type": string | null,"project_id": string,"size_bytes": number | null,"sort_order": number,"storage_path": string | null,"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "alt_ar"?: string,"alt_en"?: string,"created_at"?: string,"external_url"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["media_kind"],"mime_type"?: string | null,"project_id": string,"size_bytes"?: number | null,"sort_order"?: number,"storage_path"?: string | null,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "alt_ar"?: string,"alt_en"?: string,"created_at"?: string,"external_url"?: string | null,"id"?: string,"kind"?: Database["public"]['Enums']["media_kind"],"mime_type"?: string | null,"project_id"?: string,"size_bytes"?: number | null,"sort_order"?: number,"storage_path"?: string | null,"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "project_media_project_id_fkey"
      columns: ["project_id"]
isOneToOne: false
      referencedRelation: "projects"
      referencedColumns: ["id"]
    }
                  ]
                },"projects": {
                  Row: {
                    "architecture_ar": string,"architecture_en": string,"architecture_image_path": string | null,"category": string,"completed_on": string | null,"cover_alt_ar": string,"cover_alt_en": string,"cover_image_path": string | null,"created_at": string,"demo_url": string | null,"description_ar": string,"description_en": string,"featured": boolean,"github_url": string | null,"id": string,"metrics": NonNullable<Json>,"published_at": string | null,"results_ar": string,"results_en": string,"role_ar": string,"role_en": string,"slug": string,"sort_order": number,"started_on": string | null,"status": Database["public"]['Enums']["content_status"],"summary_ar": string,"summary_en": string,"tags": (string)[],"technologies": (string)[],"title_ar": string,"title_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "architecture_ar"?: string,"architecture_en"?: string,"architecture_image_path"?: string | null,"category"?: string,"completed_on"?: string | null,"cover_alt_ar"?: string,"cover_alt_en"?: string,"cover_image_path"?: string | null,"created_at"?: string,"demo_url"?: string | null,"description_ar"?: string,"description_en"?: string,"featured"?: boolean,"github_url"?: string | null,"id"?: string,"metrics"?: NonNullable<Json>,"published_at"?: string | null,"results_ar"?: string,"results_en"?: string,"role_ar"?: string,"role_en"?: string,"slug": string,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"summary_ar"?: string,"summary_en"?: string,"tags"?: (string)[],"technologies"?: (string)[],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "architecture_ar"?: string,"architecture_en"?: string,"architecture_image_path"?: string | null,"category"?: string,"completed_on"?: string | null,"cover_alt_ar"?: string,"cover_alt_en"?: string,"cover_image_path"?: string | null,"created_at"?: string,"demo_url"?: string | null,"description_ar"?: string,"description_en"?: string,"featured"?: boolean,"github_url"?: string | null,"id"?: string,"metrics"?: NonNullable<Json>,"published_at"?: string | null,"results_ar"?: string,"results_en"?: string,"role_ar"?: string,"role_en"?: string,"slug"?: string,"sort_order"?: number,"started_on"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"summary_ar"?: string,"summary_en"?: string,"tags"?: (string)[],"technologies"?: (string)[],"title_ar"?: string,"title_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"roadmap_items": {
                  Row: {
                    "completed_on": string | null,"created_at": string,"description_ar": string,"description_en": string,"id": string,"link_url": string | null,"progress": Database["public"]['Enums']["roadmap_progress"],"published_at": string | null,"sort_order": number,"status": Database["public"]['Enums']["content_status"],"target_date": string | null,"title_ar": string,"title_en": string,"track": Database["public"]['Enums']["roadmap_track"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_on"?: string | null,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"id"?: string,"link_url"?: string | null,"progress"?: Database["public"]['Enums']["roadmap_progress"],"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"target_date"?: string | null,"title_ar"?: string,"title_en"?: string,"track"?: Database["public"]['Enums']["roadmap_track"],"updated_at"?: string
                  }
                  Update: {
                    "completed_on"?: string | null,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"id"?: string,"link_url"?: string | null,"progress"?: Database["public"]['Enums']["roadmap_progress"],"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"target_date"?: string | null,"title_ar"?: string,"title_en"?: string,"track"?: Database["public"]['Enums']["roadmap_track"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"site_settings": {
                  Row: {
                    "analytics_enabled": boolean,"analytics_retention_days": number,"boot_sequence_enabled": boolean,"default_locale": string,"embed_allowed_hosts": (string)[],"id": number,"recruiter_note_ar": string,"recruiter_note_en": string,"seo_description_ar": string,"seo_description_en": string,"site_name_ar": string,"site_name_en": string,"tagline_ar": string,"tagline_en": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "analytics_enabled"?: boolean,"analytics_retention_days"?: number,"boot_sequence_enabled"?: boolean,"default_locale"?: string,"embed_allowed_hosts"?: (string)[],"id"?: number,"recruiter_note_ar"?: string,"recruiter_note_en"?: string,"seo_description_ar"?: string,"seo_description_en"?: string,"site_name_ar"?: string,"site_name_en"?: string,"tagline_ar"?: string,"tagline_en"?: string,"updated_at"?: string
                  }
                  Update: {
                    "analytics_enabled"?: boolean,"analytics_retention_days"?: number,"boot_sequence_enabled"?: boolean,"default_locale"?: string,"embed_allowed_hosts"?: (string)[],"id"?: number,"recruiter_note_ar"?: string,"recruiter_note_en"?: string,"seo_description_ar"?: string,"seo_description_en"?: string,"site_name_ar"?: string,"site_name_en"?: string,"tagline_ar"?: string,"tagline_en"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"skill_categories": {
                  Row: {
                    "created_at": string,"id": string,"name_ar": string,"name_en": string,"published_at": string | null,"sort_order": number,"status": Database["public"]['Enums']["content_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"skills": {
                  Row: {
                    "category_id": string | null,"created_at": string,"description_ar": string,"description_en": string,"featured": boolean,"id": string,"level": Database["public"]['Enums']["skill_level"] | null,"name_ar": string,"name_en": string,"published_at": string | null,"sort_order": number,"status": Database["public"]['Enums']["content_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "category_id"?: string | null,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"featured"?: boolean,"id"?: string,"level"?: Database["public"]['Enums']["skill_level"] | null,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string
                  }
                  Update: {
                    "category_id"?: string | null,"created_at"?: string,"description_ar"?: string,"description_en"?: string,"featured"?: boolean,"id"?: string,"level"?: Database["public"]['Enums']["skill_level"] | null,"name_ar"?: string,"name_en"?: string,"published_at"?: string | null,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "skills_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "skill_categories"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "am_i_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"analytics_summary":
{ Args: { "p_days"?: number }; Returns: Json
                           },
"purge_analytics":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"reorder_rows":
{ Args: { "p_ids": (string)[],"p_table": string }; Returns: undefined
                           },
"track_event":
{ Args: { "p_device"?: string,"p_event": string,"p_locale"?: string,"p_path": string,"p_referrer_host"?: string }; Returns: undefined
                           }
          }
          Enums: {
            "content_status": "draft"|"published"|"archived","experience_kind": "work"|"internship"|"research"|"teaching"|"volunteer"|"leadership"|"other","media_kind": "image"|"diagram"|"document"|"video"|"link","roadmap_progress": "planned"|"in_progress"|"completed","roadmap_track": "career"|"learning"|"research"|"project","skill_level": "familiar"|"proficient"|"advanced"|"expert"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "content_status": ["draft", "published", "archived"],"experience_kind": ["work", "internship", "research", "teaching", "volunteer", "leadership", "other"],"media_kind": ["image", "diagram", "document", "video", "link"],"roadmap_progress": ["planned", "in_progress", "completed"],"roadmap_track": ["career", "learning", "research", "project"],"skill_level": ["familiar", "proficient", "advanced", "expert"]
          }
        }
} as const
