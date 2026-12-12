import { useI18n } from '@/i18n';
import type { SectionDef } from './entities';
import { SingletonPage } from './SingletonForm';
import { removeFile } from './data';
import type { Values } from './Fields';

const L = (en: string, ar: string) => ({ en, ar });
const url = (name: string, label: { en: string; ar: string }) => ({ name, type: 'url' as const, label, max: 2048, half: true });

const SECTIONS: SectionDef[] = [
  {
    title: L('Identity', 'الهوية'),
    fields: [
      { name: 'full_name', type: 'text', label: L('Full name', 'الاسم الكامل'), bilingual: true, requireOne: true, max: 120 },
      { name: 'headline', type: 'text', label: L('Headline', 'العنوان التعريفي'), bilingual: true, max: 200 },
      { name: 'location', type: 'text', label: L('Location', 'الموقع'), bilingual: true, max: 120 },
      { name: 'availability', type: 'text', label: L('Availability note', 'ملاحظة التوفر'), bilingual: true, max: 300, help: L('e.g. “Open to AI/ML internships from June 2027”.', 'مثل: “متاح لفرص تدريب في الذكاء الاصطناعي ابتداءً من يونيو 2027”.') },
      { name: 'open_to_work', type: 'boolean', label: L('Show “open to opportunities” badge', 'إظهار شارة “متاح للفرص”') },
      { name: 'avatar_path', type: 'image', label: L('Profile photo', 'الصورة الشخصية'), folder: 'profile', kinds: ['image'] },
      { name: 'bio', type: 'markdown', label: L('About me', 'نبذة عني'), bilingual: true, max: 20000 },
    ],
  },
  {
    title: L('CV files', 'ملفات السيرة الذاتية'),
    fields: [
      { name: 'cv_path_en', type: 'file', label: L('CV (English, PDF)', 'السيرة الذاتية (إنجليزي، PDF)'), folder: 'cv', kinds: ['document'], extensions: ['pdf'], half: true, help: L('Uploading a new file and saving replaces the public download immediately; the previous file is deleted.', 'رفع ملف جديد ثم الحفظ يستبدل رابط التنزيل فورًا ويحذف الملف السابق.') },
      { name: 'cv_path_ar', type: 'file', label: L('CV (Arabic, PDF)', 'السيرة الذاتية (عربي، PDF)'), folder: 'cv', kinds: ['document'], extensions: ['pdf'], half: true },
    ],
  },
  {
    title: L('Contact & profiles', 'التواصل والحسابات'),
    fields: [
      { name: 'public_email', type: 'email', label: L('Public email (optional)', 'البريد العام (اختياري)'), half: true, help: L('Shown on the site. Leave empty to hide.', 'يظهر في الموقع. اتركه فارغًا لإخفائه.') },
      url('github_url', L('GitHub', 'GitHub')),
      url('linkedin_url', L('LinkedIn', 'LinkedIn')),
      url('website_url', L('Website', 'الموقع الشخصي')),
      url('kaggle_url', L('Kaggle', 'Kaggle')),
      url('huggingface_url', L('Hugging Face', 'Hugging Face')),
      url('scholar_url', L('Google Scholar', 'Google Scholar')),
    ],
  },
];

/** After a CV is replaced, delete the old object so stale versions are not left public. */
async function cleanupReplacedCv(before: Values, after: Values) {
  for (const col of ['cv_path_en', 'cv_path_ar']) {
    const old = before[col];
    if (typeof old === 'string' && old && old !== after[col] && old.startsWith('cv/') && old !== after.cv_path_en && old !== after.cv_path_ar) {
      await removeFile('media', old).catch(() => undefined);
    }
  }
}

export default function ProfilePage() {
  const { t } = useI18n();
  return <SingletonPage table="profile" title={t('admin.profile.title')} intro={t('admin.profile.cvHelp')} sections={SECTIONS} afterSave={cleanupReplacedCv} />;
}
