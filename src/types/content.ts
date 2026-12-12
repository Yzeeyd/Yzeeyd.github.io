import type { Database } from './database';

type PublicSchema = Database['public'];
export type TableName = keyof PublicSchema['Tables'];
export type Row<T extends TableName> = PublicSchema['Tables'][T]['Row'];
export type Insert<T extends TableName> = PublicSchema['Tables'][T]['Insert'];
export type Update<T extends TableName> = PublicSchema['Tables'][T]['Update'];
export type Enum<T extends keyof PublicSchema['Enums']> = PublicSchema['Enums'][T];

export type ContentStatus = Enum<'content_status'>;
export type SkillLevel = Enum<'skill_level'>;
export type ExperienceKind = Enum<'experience_kind'>;
export type RoadmapTrack = Enum<'roadmap_track'>;
export type RoadmapProgress = Enum<'roadmap_progress'>;
export type MediaKind = Enum<'media_kind'>;

export type Profile = Row<'profile'>;
export type SiteSettings = Row<'site_settings'>;
export type Project = Row<'projects'>;
export type ProjectMedia = Row<'project_media'>;
export type Certification = Row<'certifications'>;
export type SkillCategory = Row<'skill_categories'>;
export type Skill = Row<'skills'>;
export type Experience = Row<'experiences'>;
export type Education = Row<'education'>;
export type RoadmapItem = Row<'roadmap_items'>;
export type Post = Row<'posts'>;
export type AiDemo = Row<'ai_demos'>;
export type MediaAsset = Row<'media_assets'>;

/** Project row without its long Markdown fields (used for list views). */
export type ProjectSummary = Omit<Project, 'description_en' | 'description_ar' | 'architecture_en' | 'architecture_ar' | 'results_en' | 'results_ar'>;
/** Post row without its body (used for list views). */
export type PostSummary = Omit<Post, 'body_en' | 'body_ar'>;

export interface Metric {
  label_en?: string;
  label_ar?: string;
  value: string;
  note_en?: string;
  note_ar?: string;
}

export function parseMetrics(value: unknown): Metric[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((m): m is Record<string, unknown> => typeof m === 'object' && m !== null && !Array.isArray(m))
    .map((m) => ({
      label_en: typeof m.label_en === 'string' ? m.label_en : '',
      label_ar: typeof m.label_ar === 'string' ? m.label_ar : '',
      value: typeof m.value === 'string' ? m.value : String(m.value ?? ''),
      note_en: typeof m.note_en === 'string' ? m.note_en : '',
      note_ar: typeof m.note_ar === 'string' ? m.note_ar : '',
    }))
    .filter((m) => m.value.length > 0);
}
