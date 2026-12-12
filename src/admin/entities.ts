/**
 * Declarative CMS configuration. Each entity maps a database table to an
 * admin list + editor. Field limits mirror the CHECK constraints in
 * supabase/migrations/20261212000100_core_schema.sql (the database remains
 * the source of truth and rejects anything invalid).
 */
import type { LucideIcon } from 'lucide-react';
import { Award, BrainCircuit, Compass, FolderGit2, GraduationCap, Layers, Briefcase, Newspaper, Tags } from 'lucide-react';
import type { MessageKey } from '@/i18n';
import type { UploadKind } from '@/lib/uploads';
import type { ContentTable } from './data';

export interface Bi {
  en: string;
  ar: string;
}
const L = (en: string, ar: string): Bi => ({ en, ar });

export type FieldType =
  | 'text'
  | 'textarea'
  | 'markdown'
  | 'url'
  | 'assetUrl'
  | 'slug'
  | 'date'
  | 'boolean'
  | 'select'
  | 'tags'
  | 'image'
  | 'file'
  | 'metrics'
  | 'json'
  | 'relation'
  | 'lines'
  | 'email'
  | 'number'
  | 'hosts';

export interface FieldDef {
  /** Column name; for bilingual fields the base name (`title` → title_en/title_ar). */
  name: string;
  type: FieldType;
  label: Bi;
  help?: Bi;
  bilingual?: boolean;
  /** Bilingual: at least one language must be filled. */
  requireOne?: boolean;
  required?: boolean;
  max?: number;
  rows?: number;
  /** Two fields marked `half` sit side by side. */
  half?: boolean;
  /** select: options; label via i18n key prefix or explicit labels. */
  options?: string[];
  optionPrefix?: string;
  optionLabels?: Record<string, Bi>;
  nullable?: boolean;
  /** image/file uploads. */
  folder?: string;
  kinds?: UploadKind[];
  /** Restrict uploads to these extensions (e.g. ['pdf'] for CVs). */
  extensions?: string[];
  min?: number;
  /** relation */
  relation?: { table: ContentTable; label: string };
  /** slug source column */
  source?: string;
}

export interface SectionDef {
  title: Bi;
  fields: FieldDef[];
}

export interface EntityDef {
  key: string;
  table: ContentTable;
  route: string;
  nav: MessageKey;
  icon: LucideIcon;
  singular: Bi;
  /** Base name of the bilingual title field. */
  titleField: string;
  subtitle?: (row: Record<string, unknown>) => string;
  slug: boolean;
  featured: boolean;
  sortable: boolean;
  preview?: 'project' | 'post' | 'demo';
  publicPath?: (row: Record<string, unknown>) => string | null;
  defaults: Record<string, unknown>;
  sections: SectionDef[];
}

const S = {
  basics: L('Basics', 'الأساسيات'),
  content: L('Content', 'المحتوى'),
  links: L('Links & media', 'الروابط والوسائط'),
  details: L('Details', 'التفاصيل'),
  results: L('Results', 'النتائج'),
  model: L('Model & runner', 'النموذج والمشغّل'),
};

const titleField = (max: number, label = L('Title', 'العنوان')): FieldDef => ({ name: 'title', type: 'text', label, bilingual: true, requireOne: true, max });
const slugField = (source = 'title_en'): FieldDef => ({
  name: 'slug',
  type: 'slug',
  label: L('URL slug', 'المعرّف في الرابط'),
  help: L('Lowercase letters, numbers and hyphens. Used in the page address.', 'أحرف إنجليزية صغيرة وأرقام وشرطات. يُستخدم في عنوان الصفحة.'),
  required: true,
  max: 120,
  source,
});
const coverFields = (folder: string): FieldDef[] => [
  { name: 'cover_image_path', type: 'image', label: L('Cover image', 'صورة الغلاف'), folder, kinds: ['image'] },
  { name: 'cover_alt', type: 'text', label: L('Cover alternative text', 'النص البديل للغلاف'), bilingual: true, max: 300, help: L('Describe the image for screen-reader users.', 'صِف الصورة لمستخدمي قارئات الشاشة.') },
];
const date = (name: string, label: Bi): FieldDef => ({ name, type: 'date', label, half: true });
const url = (name: string, label: Bi): FieldDef => ({ name, type: 'url', label, max: 2048 });
const tags = (name: string, label: Bi): FieldDef => ({ name, type: 'tags', label });

const str = (v: unknown) => (typeof v === 'string' ? v : '');

export const ENTITIES: EntityDef[] = [
  {
    key: 'projects',
    table: 'projects',
    route: 'projects',
    nav: 'admin.nav.projects',
    icon: FolderGit2,
    singular: L('Project', 'مشروع'),
    titleField: 'title',
    subtitle: (r) => str(r.category),
    slug: true,
    featured: true,
    sortable: true,
    preview: 'project',
    publicPath: (r) => (r.slug ? `/projects/${str(r.slug)}` : null),
    defaults: { status: 'draft', featured: false, technologies: [], tags: [], metrics: [] },
    sections: [
      {
        title: S.basics,
        fields: [
          titleField(160),
          slugField(),
          { name: 'summary', type: 'textarea', label: L('Summary', 'الملخص'), bilingual: true, max: 500, rows: 3, help: L('One or two sentences shown on project cards.', 'جملة أو جملتان تظهران في بطاقة المشروع.') },
          { name: 'role', type: 'text', label: L('Your role', 'دورك'), bilingual: true, max: 160 },
          { name: 'category', type: 'text', label: L('Category', 'التصنيف'), max: 60, half: true, help: L('e.g. Computer Vision, NLP, Data Science', 'مثل: الرؤية الحاسوبية، معالجة اللغة') },
          tags('technologies', L('Technologies', 'التقنيات')),
          tags('tags', L('Tags', 'الوسوم')),
          date('started_on', L('Started', 'تاريخ البدء')),
          date('completed_on', L('Completed', 'تاريخ الانتهاء')),
        ],
      },
      {
        title: S.links,
        fields: [
          url('github_url', L('GitHub repository URL', 'رابط مستودع GitHub')),
          url('demo_url', L('Live demo URL', 'رابط العرض المباشر')),
          ...coverFields('projects'),
        ],
      },
      {
        title: S.content,
        fields: [
          { name: 'description', type: 'markdown', label: L('Description', 'الوصف'), bilingual: true, max: 100000 },
          { name: 'architecture', type: 'markdown', label: L('Architecture', 'البنية'), bilingual: true, max: 50000 },
          { name: 'architecture_image_path', type: 'image', label: L('Architecture diagram', 'مخطط البنية'), folder: 'projects', kinds: ['image'], help: L('PNG, JPEG, WebP or AVIF (SVG is not accepted for security reasons).', 'PNG أو JPEG أو WebP أو AVIF (لا يُقبل SVG لأسباب أمنية).') },
        ],
      },
      {
        title: S.results,
        fields: [
          { name: 'results', type: 'markdown', label: L('Results & evaluation', 'النتائج والتقييم'), bilingual: true, max: 50000 },
          { name: 'metrics', type: 'metrics', label: L('Key metrics', 'المؤشرات الرئيسية') },
        ],
      },
    ],
  },
  {
    key: 'posts',
    table: 'posts',
    route: 'posts',
    nav: 'admin.nav.posts',
    icon: Newspaper,
    singular: L('Article', 'مقال'),
    titleField: 'title',
    subtitle: (r) => (Array.isArray(r.tags) ? (r.tags as string[]).join(', ') : ''),
    slug: true,
    featured: true,
    sortable: false,
    preview: 'post',
    publicPath: (r) => (r.slug ? `/blog/${str(r.slug)}` : null),
    defaults: { status: 'draft', featured: false, tags: [] },
    sections: [
      {
        title: S.basics,
        fields: [
          titleField(200),
          slugField(),
          { name: 'excerpt', type: 'textarea', label: L('Excerpt', 'المقتطف'), bilingual: true, max: 600, rows: 3 },
          tags('tags', L('Tags', 'الوسوم')),
          ...coverFields('posts'),
        ],
      },
      { title: S.content, fields: [{ name: 'body', type: 'markdown', label: L('Article body', 'نص المقال'), bilingual: true, max: 200000 }] },
    ],
  },
  {
    key: 'certifications',
    table: 'certifications',
    route: 'certifications',
    nav: 'admin.nav.certifications',
    icon: Award,
    singular: L('Certification', 'شهادة'),
    titleField: 'name',
    subtitle: (r) => str(r.issuer_en) || str(r.issuer_ar),
    slug: false,
    featured: true,
    sortable: true,
    defaults: { status: 'draft', featured: false, skills: [] },
    sections: [
      {
        title: S.basics,
        fields: [
          { name: 'name', type: 'text', label: L('Certificate name', 'اسم الشهادة'), bilingual: true, requireOne: true, max: 200 },
          { name: 'issuer', type: 'text', label: L('Issuing organization', 'الجهة المانحة'), bilingual: true, max: 160 },
          date('issued_on', L('Issued', 'تاريخ الإصدار')),
          date('expires_on', L('Expires', 'تاريخ الانتهاء')),
          { name: 'credential_id', type: 'text', label: L('Credential ID', 'رقم الاعتماد'), max: 160, half: true },
          url('verification_url', L('Verification URL', 'رابط التحقق')),
          tags('skills', L('Skills covered', 'المهارات')),
        ],
      },
      {
        title: S.content,
        fields: [
          { name: 'image_path', type: 'image', label: L('Certificate image', 'صورة الشهادة'), folder: 'certifications', kinds: ['image'] },
          { name: 'description', type: 'textarea', label: L('Description', 'الوصف'), bilingual: true, max: 4000, rows: 4 },
        ],
      },
    ],
  },
  {
    key: 'skills',
    table: 'skills',
    route: 'skills',
    nav: 'admin.nav.skills',
    icon: Layers,
    singular: L('Skill', 'مهارة'),
    titleField: 'name',
    subtitle: (r) => str(r.level),
    slug: false,
    featured: true,
    sortable: true,
    defaults: { status: 'draft', featured: false, level: null, category_id: null },
    sections: [
      {
        title: S.basics,
        fields: [
          { name: 'name', type: 'text', label: L('Skill', 'المهارة'), bilingual: true, requireOne: true, max: 100 },
          { name: 'category_id', type: 'relation', label: L('Category', 'الفئة'), relation: { table: 'skill_categories', label: 'name' }, nullable: true, half: true },
          { name: 'level', type: 'select', label: L('Level', 'المستوى'), options: ['familiar', 'proficient', 'advanced', 'expert'], optionPrefix: 'level.', nullable: true, half: true, help: L('Your honest self-assessment.', 'تقييمك الذاتي الصادق.') },
          { name: 'description', type: 'textarea', label: L('Short description', 'وصف قصير'), bilingual: true, max: 500, rows: 2 },
        ],
      },
    ],
  },
  {
    key: 'skill-categories',
    table: 'skill_categories',
    route: 'skill-categories',
    nav: 'admin.nav.skillCategories',
    icon: Tags,
    singular: L('Skill category', 'فئة مهارات'),
    titleField: 'name',
    slug: false,
    featured: false,
    sortable: true,
    defaults: { status: 'draft' },
    sections: [{ title: S.basics, fields: [{ name: 'name', type: 'text', label: L('Category name', 'اسم الفئة'), bilingual: true, requireOne: true, max: 100 }] }],
  },
  {
    key: 'experience',
    table: 'experiences',
    route: 'experience',
    nav: 'admin.nav.experiences',
    icon: Briefcase,
    singular: L('Experience', 'خبرة'),
    titleField: 'role',
    subtitle: (r) => str(r.organization_en) || str(r.organization_ar),
    slug: false,
    featured: true,
    sortable: true,
    defaults: { status: 'draft', featured: false, kind: 'work', technologies: [] },
    sections: [
      {
        title: S.basics,
        fields: [
          { name: 'kind', type: 'select', label: L('Type', 'النوع'), options: ['work', 'internship', 'research', 'teaching', 'volunteer', 'leadership', 'other'], optionPrefix: 'kind.', half: true },
          { name: 'role', type: 'text', label: L('Role / position', 'المسمى'), bilingual: true, requireOne: true, max: 160 },
          { name: 'organization', type: 'text', label: L('Organization', 'الجهة'), bilingual: true, max: 160 },
          { name: 'location', type: 'text', label: L('Location', 'الموقع'), bilingual: true, max: 120 },
          date('started_on', L('Started', 'تاريخ البدء')),
          date('ended_on', L('Ended (leave empty if current)', 'تاريخ الانتهاء (اتركه فارغًا إن كان حاليًا)')),
          tags('technologies', L('Technologies', 'التقنيات')),
          url('url', L('Organization URL', 'رابط الجهة')),
          { name: 'logo_path', type: 'image', label: L('Logo', 'الشعار'), folder: 'experience', kinds: ['image'] },
        ],
      },
      { title: S.content, fields: [{ name: 'description', type: 'markdown', label: L('Responsibilities & achievements', 'المهام والإنجازات'), bilingual: true, max: 20000 }] },
    ],
  },
  {
    key: 'education',
    table: 'education',
    route: 'education',
    nav: 'admin.nav.education',
    icon: GraduationCap,
    singular: L('Education', 'تعليم'),
    titleField: 'institution',
    subtitle: (r) => str(r.degree_en) || str(r.degree_ar),
    slug: false,
    featured: false,
    sortable: true,
    defaults: { status: 'draft', is_expected: false },
    sections: [
      {
        title: S.basics,
        fields: [
          { name: 'institution', type: 'text', label: L('Institution', 'المؤسسة'), bilingual: true, requireOne: true, max: 200 },
          { name: 'degree', type: 'text', label: L('Degree', 'الدرجة'), bilingual: true, max: 200 },
          { name: 'field', type: 'text', label: L('Field of study', 'التخصص'), bilingual: true, max: 200 },
          date('started_on', L('Started', 'تاريخ البدء')),
          date('ended_on', L('Ended / expected', 'تاريخ التخرج / المتوقع')),
          { name: 'is_expected', type: 'boolean', label: L('End date is an expected graduation date', 'تاريخ الانتهاء هو تاريخ تخرج متوقع') },
          { name: 'grade', type: 'text', label: L('Grade / GPA (optional)', 'المعدل (اختياري)'), max: 60, half: true },
          url('url', L('Institution URL', 'رابط المؤسسة')),
          { name: 'logo_path', type: 'image', label: L('Logo', 'الشعار'), folder: 'education', kinds: ['image'] },
        ],
      },
      { title: S.content, fields: [{ name: 'description', type: 'markdown', label: L('Description', 'الوصف'), bilingual: true, max: 10000 }] },
    ],
  },
  {
    key: 'roadmap',
    table: 'roadmap_items',
    route: 'roadmap',
    nav: 'admin.nav.roadmap',
    icon: Compass,
    singular: L('Roadmap item', 'عنصر خارطة الطريق'),
    titleField: 'title',
    subtitle: (r) => `${str(r.track)} · ${str(r.progress)}`,
    slug: false,
    featured: false,
    sortable: true,
    defaults: { status: 'draft', track: 'learning', progress: 'planned' },
    sections: [
      {
        title: S.basics,
        fields: [
          titleField(200),
          { name: 'track', type: 'select', label: L('Track', 'المسار'), options: ['career', 'learning', 'research', 'project'], optionPrefix: 'track.', half: true },
          { name: 'progress', type: 'select', label: L('Progress', 'التقدم'), options: ['planned', 'in_progress', 'completed'], optionPrefix: 'progress.', half: true },
          date('target_date', L('Target date', 'التاريخ المستهدف')),
          date('completed_on', L('Completed on', 'تاريخ الإنجاز')),
          url('link_url', L('Related link', 'رابط ذو صلة')),
          { name: 'description', type: 'textarea', label: L('Description', 'الوصف'), bilingual: true, max: 4000, rows: 3 },
        ],
      },
    ],
  },
  {
    key: 'demos',
    table: 'ai_demos',
    route: 'demos',
    nav: 'admin.nav.demos',
    icon: BrainCircuit,
    singular: L('AI demo', 'عرض ذكاء اصطناعي'),
    titleField: 'title',
    subtitle: (r) => str(r.runner),
    slug: true,
    featured: true,
    sortable: true,
    preview: 'demo',
    publicPath: (r) => (r.slug ? `/playground/${str(r.slug)}` : null),
    defaults: { status: 'draft', featured: false, runner: 'external-link', labels: [], config: {} },
    sections: [
      {
        title: S.basics,
        fields: [
          titleField(160),
          slugField(),
          { name: 'description', type: 'textarea', label: L('Description', 'الوصف'), bilingual: true, max: 1500, rows: 3 },
          { name: 'project_id', type: 'relation', label: L('Related project', 'المشروع المرتبط'), relation: { table: 'projects', label: 'title' }, nullable: true },
        ],
      },
      {
        title: S.model,
        fields: [
          {
            name: 'runner',
            type: 'select',
            label: L('Runner', 'المشغّل'),
            options: ['digit-recognizer', 'image-classifier', 'external-link', 'embed'],
            optionLabels: {
              'digit-recognizer': L('Browser · digit recognizer (ONNX)', 'المتصفح · التعرف على الأرقام (ONNX)'),
              'image-classifier': L('Browser · image classifier (ONNX)', 'المتصفح · مصنّف صور (ONNX)'),
              'external-link': L('External link (Hugging Face, Colab…)', 'رابط خارجي (Hugging Face، Colab…)'),
              embed: L('Embedded iframe (approved hosts only)', 'إطار مضمّن (مضيفون معتمدون فقط)'),
            },
            help: L(
              'Browser runners need a real trained ONNX model (URL or uploaded file). Without one, the demo is shown as “requires a trained model”.',
              'تحتاج مشغلات المتصفح إلى نموذج ONNX مدرَّب فعليًا (رابط أو ملف مرفوع). بدونه يُعرض العرض بأنه “يتطلب نموذجًا مدرَّبًا”.',
            ),
          },
          { name: 'model_path', type: 'file', label: L('Model file (.onnx)', 'ملف النموذج (.onnx)'), folder: 'models', kinds: ['model'] },
          { name: 'model_url', type: 'assetUrl', label: L('…or model URL', '…أو رابط النموذج'), max: 2048, help: L('https:// URL or a path on this site such as /models/mnist-mlp/model.onnx', 'رابط https:// أو مسار في هذا الموقع مثل /models/mnist-mlp/model.onnx') },
          { name: 'labels', type: 'lines', label: L('Class labels (one per line)', 'أسماء الفئات (واحد في كل سطر)'), rows: 4 },
          { name: 'config', type: 'json', label: L('Runner configuration (JSON)', 'إعدادات المشغّل (JSON)'), rows: 5, help: L('Image classifier: {"inputSize":224,"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225],"layout":"NCHW"}', 'مصنّف الصور: {"inputSize":224,"mean":[0.485,0.456,0.406],"std":[0.229,0.224,0.225],"layout":"NCHW"}') },
          url('external_url', L('External demo URL', 'رابط العرض الخارجي')),
          url('embed_url', L('Embed URL', 'رابط التضمين')),
        ],
      },
      { title: S.content, fields: [{ name: 'model_card', type: 'markdown', label: L('Model card (data, metrics, limitations)', 'بطاقة النموذج (البيانات، المقاييس، القيود)'), bilingual: true, max: 30000 }] },
    ],
  },
];

export function getEntity(route: string | undefined): EntityDef | undefined {
  return ENTITIES.find((e) => e.route === route);
}

/** All columns an entity edits (bilingual fields expanded). */
export function entityColumns(entity: EntityDef): string[] {
  const cols = ['status', 'published_at'];
  if (entity.featured) cols.push('featured');
  for (const s of entity.sections) for (const f of s.fields) {
    if (f.bilingual) cols.push(`${f.name}_en`, `${f.name}_ar`);
    else cols.push(f.name);
  }
  return cols;
}
