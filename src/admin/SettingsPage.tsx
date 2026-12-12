import { useI18n } from '@/i18n';
import type { SectionDef } from './entities';
import { SingletonPage } from './SingletonForm';

const L = (en: string, ar: string) => ({ en, ar });

const SECTIONS: SectionDef[] = [
  {
    title: L('Branding & SEO', 'الهوية وتحسين الظهور'),
    fields: [
      { name: 'site_name', type: 'text', label: L('Site name', 'اسم الموقع'), bilingual: true, requireOne: true, max: 80, help: L('The English name is required.', 'الاسم الإنجليزي مطلوب.') },
      { name: 'tagline', type: 'text', label: L('Tagline (welcome screen)', 'الشعار (شاشة الترحيب)'), bilingual: true, max: 200 },
      { name: 'seo_description', type: 'textarea', label: L('Search-engine description', 'وصف محركات البحث'), bilingual: true, max: 300, rows: 2 },
      { name: 'recruiter_note', type: 'textarea', label: L('Recruiter mode note', 'ملاحظة وضع مسؤول التوظيف'), bilingual: true, max: 2000, rows: 3 },
      { name: 'default_locale', type: 'select', label: L('Default language', 'اللغة الافتراضية'), options: ['en', 'ar'], optionLabels: { en: L('English', 'الإنجليزية'), ar: L('Arabic', 'العربية') }, half: true },
    ],
  },
  {
    title: L('Experience', 'التجربة'),
    fields: [{ name: 'boot_sequence_enabled', type: 'boolean', label: L('Show the boot animation on first visit (skipped for reduced motion)', 'عرض حركة الإقلاع في أول زيارة (تُتخطى عند تقليل الحركة)') }],
  },
  {
    title: L('Privacy & analytics', 'الخصوصية والتحليلات'),
    fields: [
      { name: 'analytics_enabled', type: 'boolean', label: L('Collect anonymous page-view counts', 'جمع أعداد زيارات مجهولة الهوية'), help: L('No cookies, IP addresses or identifiers. Visitors with Do Not Track / Global Privacy Control are never counted.', 'بدون ملفات تعريف أو عناوين IP أو معرّفات. لا يُحتسب الزوار الذين فعّلوا “عدم التتبع”.') },
      { name: 'analytics_retention_days', type: 'number', label: L('Keep analytics for (days)', 'مدة الاحتفاظ بالتحليلات (أيام)'), min: 7, max: 730, half: true },
    ],
  },
  {
    title: L('Security', 'الأمان'),
    fields: [
      { name: 'embed_allowed_hosts', type: 'hosts', label: L('Hosts allowed for embedded demos', 'المضيفون المسموح بتضمين عروضهم'), help: L('Only iframes from these host names (and their subdomains) can be embedded, after visitor consent.', 'لا يُسمح إلا بإطارات من هذه النطاقات (ونطاقاتها الفرعية) وبعد موافقة الزائر.') },
    ],
  },
];

export default function SettingsPage() {
  const { t } = useI18n();
  return <SingletonPage table="site_settings" title={t('admin.settings.title')} sections={SECTIONS} />;
}
