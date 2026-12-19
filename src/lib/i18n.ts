import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';
import { ALLOWED_LANGUAGES, type AppLanguage } from './aiValidation';

export const LANG_STORAGE_KEY = 'trimvault_lang_v1';

export interface LanguageOption {
  code: AppLanguage;
  nativeName: string;
  shortCode: string;
  dir: 'ltr' | 'rtl';
}

export const LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'en', nativeName: 'English', shortCode: 'EN', dir: 'ltr' },
  { code: 'ar', nativeName: 'العربية', shortCode: 'AR', dir: 'rtl' },
  { code: 'fr', nativeName: 'Français', shortCode: 'FR', dir: 'ltr' },
  { code: 'es', nativeName: 'Español', shortCode: 'ES', dir: 'ltr' },
  { code: 'de', nativeName: 'Deutsch', shortCode: 'DE', dir: 'ltr' },
  { code: 'tr', nativeName: 'Türkçe', shortCode: 'TR', dir: 'ltr' },
];

export function getLanguageDir(lang: AppLanguage): 'ltr' | 'rtl' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function loadLanguagePreference(): AppLanguage {
  try {
    const val = localStorage.getItem(LANG_STORAGE_KEY);
    if (val && (ALLOWED_LANGUAGES as readonly string[]).includes(val)) {
      return val as AppLanguage;
    }
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export function saveLanguagePreference(lang: AppLanguage): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export interface TranslationDict {
  // Common
  back: string;
  apply: string;
  save: string;
  export: string;
  cancel: string;
  done: string;
  reset: string;
  retry: string;
  copied: string;
  copy: string;
  proBadge: string;
  freePlan: string;
  proPreviewActive: string;
  upgradePro: string;
  // Home
  offlineBadge: string;
  privateBadge: string;
  homeHeadline: string;
  homeSubtitle: string;
  cropImageTitle: string;
  cropImageSub: string;
  cropVideoTitle: string;
  cropVideoSub: string;
  openFile: string;
  filtersTitle: string;
  filtersSub: string;
  loadLabel: string;
  aiStudioTitle: string;
  aiStudioSub: string;
  mapTitle: string;
  mapSub: string;
  driveTitle: string;
  driveSub: string;
  recentExports: string;
  localFileSingular: string;
  localFilePlural: string;
  noExportsTitle: string;
  noExportsSub: string;
  dropHint: string;
  switchToLight: string;
  switchToDark: string;
  chooseLanguage: string;
  // Editors
  imageEditorTitle: string;
  videoEditorTitle: string;
  filtersEditorTitle: string;
  replace: string;
  aspectRatio: string;
  quality: string;
  format: string;
  transform: string;
  rotate90: string;
  flipH: string;
  flipV: string;
  trimRange: string;
  muteAudio: string;
  unmuteAudio: string;
  intensity: string;
  adjustments: string;
  brightness: string;
  contrast: string;
  saturation: string;
  warmth: string;
  corePack: string;
  cinemaPack: string;
  openAiAdvisor: string;
  // Done / Export
  exportComplete: string;
  downloadFile: string;
  saveToDrive: string;
  savedToDrive: string;
  tagLocation: string;
  beforeLabel: string;
  afterLabel: string;
  backHome: string;
  // Map & Drive
  locationMapTitle: string;
  googleDriveTitle: string;
  // AI Studio
  aiStudioHeader: string;
  aiStudioSubtitle: string;
  aiLockedTitle: string;
  aiLockedBody: string;
  aiUnlockCta: string;
  aiAutoGradeTitle: string;
  aiAutoGradeDesc: string;
  aiAnalyzeGrade: string;
  aiAnalyzing: string;
  aiApplyGrade: string;
  aiRecommendedPreset: string;
  aiCaptionTitle: string;
  aiCaptionDesc: string;
  aiToneLabel: string;
  aiToneEditorial: string;
  aiToneCasual: string;
  aiToneMinimal: string;
  aiToneMarketing: string;
  aiGenerateCaption: string;
  aiGenerating: string;
  aiCaptionLabel: string;
  aiAltTextLabel: string;
  aiHashtagsLabel: string;
  aiCopyAll: string;
  aiActiveLanguageNote: string;
  aiChangeImage: string;
  aiServerNotice: string;
  aiReturnToFree: string;
  // Pro Upgrade Modal
  proModalEyebrow: string;
  proModalTitle: string;
  proModalSubtitle: string;
  proBillingMonthly: string;
  proBillingAnnual: string;
  proPriceMonthly: string;
  proPriceAnnual: string;
  proPerMonth: string;
  proPerYear: string;
  proSaveTag: string;
  proPerkGrade: string;
  proPerkCaptions: string;
  proPerkLanguages: string;
  proPerkSync: string;
  proPreviewDisclaimer: string;
  proStartPreview: string;
  proKeepFree: string;
  proManageActive: string;
  proExitPreview: string;
}

const en: TranslationDict = {
  back: 'Back',
  apply: 'Apply',
  save: 'Save',
  export: 'Export',
  cancel: 'Cancel',
  done: 'Done',
  reset: 'Reset',
  retry: 'Retry',
  copied: 'Copied',
  copy: 'Copy',
  proBadge: 'PRO',
  freePlan: 'Free',
  proPreviewActive: 'Pro Preview',
  upgradePro: 'Upgrade',
  offlineBadge: '100% Offline',
  privateBadge: 'Private',
  homeHeadline: 'Crop, trim, and grade without leaving your device.',
  homeSubtitle:
    'Zero uploads for core edits, instant Canvas and video processing, plus optional cloud sync and Pro AI tools. Drop any image or video to start.',
  cropImageTitle: 'Crop Image',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'Crop Video',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'Open file',
  filtersTitle: 'Edit & Filters',
  filtersSub: '9 color grades · Tone & warmth',
  loadLabel: 'Load',
  aiStudioTitle: 'AI Studio',
  aiStudioSub: 'Auto-grade & multilingual captions',
  mapTitle: 'Location Map',
  mapSub: 'Pin shoot spots',
  driveTitle: 'Google Drive',
  driveSub: 'Import & cloud sync',
  recentExports: 'Recent Exports',
  localFileSingular: 'local file',
  localFilePlural: 'local files',
  noExportsTitle: 'No local exports yet',
  noExportsSub: 'Crop an image or trim a video to see your history here.',
  dropHint: 'Drop image or video to open in editor',
  switchToLight: 'Switch to light theme',
  switchToDark: 'Switch to dark theme',
  chooseLanguage: 'Language',
  imageEditorTitle: 'Image Editor',
  videoEditorTitle: 'Video Editor',
  filtersEditorTitle: 'Edit & Filters',
  replace: 'Replace',
  aspectRatio: 'Aspect Ratio',
  quality: 'Quality',
  format: 'Format',
  transform: 'Transform',
  rotate90: 'Rotate 90°',
  flipH: 'Flip H',
  flipV: 'Flip V',
  trimRange: 'Trim Range',
  muteAudio: 'Mute',
  unmuteAudio: 'Unmute',
  intensity: 'Intensity',
  adjustments: 'Adjustments',
  brightness: 'Brightness',
  contrast: 'Contrast',
  saturation: 'Saturation',
  warmth: 'Warmth',
  corePack: 'Core',
  cinemaPack: 'Cinema',
  openAiAdvisor: 'AI Grade',
  exportComplete: 'Export Ready',
  downloadFile: 'Download',
  saveToDrive: 'Save to Drive',
  savedToDrive: 'Saved to Drive',
  tagLocation: 'Tag Location',
  beforeLabel: 'Before',
  afterLabel: 'After',
  backHome: 'Back to Home',
  locationMapTitle: 'Location Map',
  googleDriveTitle: 'Google Drive',
  aiStudioHeader: 'AI Studio',
  aiStudioSubtitle: 'Smart color grading and multilingual social captions powered by your active photo.',
  aiLockedTitle: 'Unlock AI Studio with TrimVault Pro',
  aiLockedBody:
    'Get instant AI Auto-Grade recommendations tailored to each photo, plus captions, alt text, and hashtags written directly in your chosen language.',
  aiUnlockCta: 'View Pro Plans',
  aiAutoGradeTitle: 'AI Auto-Grade Advisor',
  aiAutoGradeDesc: 'Analyzes lighting, mood, and palette to suggest the best TrimVault preset and tonal tweaks.',
  aiAnalyzeGrade: 'Suggest Grade',
  aiAnalyzing: 'Analyzing photo…',
  aiApplyGrade: 'Apply Grade in Editor',
  aiRecommendedPreset: 'Recommended preset',
  aiCaptionTitle: 'AI Caption & Alt Text',
  aiCaptionDesc: 'Generates ready-to-post captions, screen-reader alt text, and hashtags in the active language.',
  aiToneLabel: 'Tone',
  aiToneEditorial: 'Editorial',
  aiToneCasual: 'Casual',
  aiToneMinimal: 'Minimal',
  aiToneMarketing: 'Promo',
  aiGenerateCaption: 'Generate Copy',
  aiGenerating: 'Writing copy…',
  aiCaptionLabel: 'Caption',
  aiAltTextLabel: 'Alt text',
  aiHashtagsLabel: 'Hashtags',
  aiCopyAll: 'Copy all',
  aiActiveLanguageNote: 'Outputs are generated in your selected language:',
  aiChangeImage: 'Change photo',
  aiServerNotice: 'Images are processed securely via the server API and are never saved.',
  aiReturnToFree: 'Switch to Free',
  proModalEyebrow: 'TrimVault Pro',
  proModalTitle: 'Create faster with Pro AI tools',
  proModalSubtitle: 'Upgrade your editing workflow with multilingual AI grading and publishing copy.',
  proBillingMonthly: 'Monthly',
  proBillingAnnual: 'Annual',
  proPriceMonthly: '$4.99',
  proPriceAnnual: '$39.99',
  proPerMonth: '/mo',
  proPerYear: '/yr',
  proSaveTag: 'Save 33%',
  proPerkGrade: 'AI Auto-Grade Advisor with one-click preset application',
  proPerkCaptions: 'AI social captions, alt text, and hashtags in 6 languages',
  proPerkLanguages: 'Full RTL & multi-language workspace (EN, AR, FR, ES, DE, TR)',
  proPerkSync: 'Priority cloud export history & Google Drive workflows',
  proPreviewDisclaimer:
    'Preview pricing only — no real charge is made here. Live checkout attaches via Google Play Billing or Stripe when published.',
  proStartPreview: 'Try Pro Preview',
  proKeepFree: 'Continue with Free',
  proManageActive: 'Pro Preview is currently active on this device.',
  proExitPreview: 'Return to Free Plan',
};

const ar: TranslationDict = {
  back: 'رجوع',
  apply: 'تطبيق',
  save: 'حفظ',
  export: 'تصدير',
  cancel: 'إلغاء',
  done: 'تم',
  reset: 'إعادة ضبط',
  retry: 'إعادة المحاولة',
  copied: 'تم النسخ',
  copy: 'نسخ',
  proBadge: 'برو',
  freePlan: 'مجاني',
  proPreviewActive: 'معاينة برو',
  upgradePro: 'ترقية',
  offlineBadge: 'يعمل دون إنترنت',
  privateBadge: 'خاص',
  homeHeadline: 'قصّ وشذّب وعدّل الألوان دون مغادرة جهازك.',
  homeSubtitle:
    'تعديل فوري للصور والفيديو دون رفع الملفات الأساسية، مع مزامنة سحابية اختيارية وأدوات ذكاء اصطناعي ضمن خطة برو.',
  cropImageTitle: 'قص صورة',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'قص فيديو',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'فتح ملف',
  filtersTitle: 'التعديل والفلاتر',
  filtersSub: '9 تدرجات لونية · الإضاءة والدفء',
  loadLabel: 'تحميل',
  aiStudioTitle: 'استوديو الذكاء',
  aiStudioSub: 'تدرج تلقائي ووصف متعدد اللغات',
  mapTitle: 'خريطة المواقع',
  mapSub: 'تثبيت مواقع التصوير',
  driveTitle: 'جوجل درايف',
  driveSub: 'استيراد ومزامنة سحابية',
  recentExports: 'أحدث التصدير',
  localFileSingular: 'ملف محلي',
  localFilePlural: 'ملفات محلية',
  noExportsTitle: 'لا توجد تصديرات محلية بعد',
  noExportsSub: 'قص صورة أو فيديو لتظهر نتائجك هنا.',
  dropHint: 'أفلت صورة أو فيديو لفتحه في المحرر',
  switchToLight: 'التبديل إلى الوضع الفاتح',
  switchToDark: 'التبديل إلى الوضع الداكن',
  chooseLanguage: 'اللغة',
  imageEditorTitle: 'محرر الصور',
  videoEditorTitle: 'محرر الفيديو',
  filtersEditorTitle: 'التعديل والفلاتر',
  replace: 'استبدال',
  aspectRatio: 'نسبة الأبعاد',
  quality: 'الجودة',
  format: 'الصيغة',
  transform: 'تحويل',
  rotate90: 'تدوير 90°',
  flipH: 'قلب أفقي',
  flipV: 'قلب عمودي',
  trimRange: 'نطاق القص',
  muteAudio: 'كتم الصوت',
  unmuteAudio: 'تشغيل الصوت',
  intensity: 'الشدة',
  adjustments: 'التعديلات',
  brightness: 'السطوع',
  contrast: 'التباين',
  saturation: 'التشبع',
  warmth: 'الدفء',
  corePack: 'أساسي',
  cinemaPack: 'سينمائي',
  openAiAdvisor: 'اقتراح ذكي',
  exportComplete: 'التصدير جاهز',
  downloadFile: 'تنزيل',
  saveToDrive: 'حفظ في درايف',
  savedToDrive: 'تم الحفظ في درايف',
  tagLocation: 'تحديد الموقع',
  beforeLabel: 'قبل',
  afterLabel: 'بعد',
  backHome: 'العودة للرئيسية',
  locationMapTitle: 'خريطة المواقع',
  googleDriveTitle: 'جوجل درايف',
  aiStudioHeader: 'استوديو الذكاء الاصطناعي',
  aiStudioSubtitle: 'اقتراح تدرج لوني ذكي وكتابة أوصاف متعددة اللغات لصورتك الحالية.',
  aiLockedTitle: 'افتح استوديو الذكاء عبر خطة برو',
  aiLockedBody:
    'احصل على توصيات فورية لتصحيح الألوان تناسب كل صورة، إضافة إلى وصف ووسوم ونص بديل بلغتك المختارة.',
  aiUnlockCta: 'عرض خطط برو',
  aiAutoGradeTitle: 'مستشار الألوان الذكي',
  aiAutoGradeDesc: 'يحلل الإضاءة والألوان لاقتراح أفضل فلتر وتعديلات دقيقة من TrimVault.',
  aiAnalyzeGrade: 'اقترح تدرجاً',
  aiAnalyzing: 'جارٍ تحليل الصورة…',
  aiApplyGrade: 'تطبيق في المحرر',
  aiRecommendedPreset: 'الفلتر المقترح',
  aiCaptionTitle: 'الوصف والنص البديل بالذكاء',
  aiCaptionDesc: 'يولّد وصفاً جاهزاً للنشر ونصاً بديلاً ووسوماً بلغتك المختارة.',
  aiToneLabel: 'النبرة',
  aiToneEditorial: 'تحريري',
  aiToneCasual: 'عفوي',
  aiToneMinimal: 'مختصر',
  aiToneMarketing: 'تسويقي',
  aiGenerateCaption: 'توليد النص',
  aiGenerating: 'جارٍ الكتابة…',
  aiCaptionLabel: 'الوصف',
  aiAltTextLabel: 'النص البديل',
  aiHashtagsLabel: 'الوسوم',
  aiCopyAll: 'نسخ الكل',
  aiActiveLanguageNote: 'سيتم توليد النتائج باللغة المختارة:',
  aiChangeImage: 'تغيير الصورة',
  aiServerNotice: 'تتم معالجة الصور بأمان عبر الخادم ولا يتم حفظها.',
  aiReturnToFree: 'العودة للمجاني',
  proModalEyebrow: 'TrimVault برو',
  proModalTitle: 'أنجز أسرع مع أدوات الذكاء الاحترافية',
  proModalSubtitle: 'طوّر سير عملك بتصحيح ألوان ذكي ومحتوى نشر متعدد اللغات.',
  proBillingMonthly: 'شهري',
  proBillingAnnual: 'سنوي',
  proPriceMonthly: '$4.99',
  proPriceAnnual: '$39.99',
  proPerMonth: '/شهر',
  proPerYear: '/سنة',
  proSaveTag: 'وفّر 33%',
  proPerkGrade: 'مستشار تدرج لوني ذكي مع تطبيق بضغطة واحدة',
  proPerkCaptions: 'أوصاف ونص بديل ووسوم بـ 6 لغات',
  proPerkLanguages: 'دعم كامل للغة العربية (من اليمين لليسار) و5 لغات أخرى',
  proPerkSync: 'أولوية المزامنة السحابية وسير عمل جوجل درايف',
  proPreviewDisclaimer:
    'أسعار معاينة فقط — لا يتم خصم أي مبلغ هنا. يتم تفعيل الدفع الفعلي عبر Google Play Billing أو Stripe عند النشر.',
  proStartPreview: 'جرّب معاينة برو',
  proKeepFree: 'المتابعة بالخطة المجانية',
  proManageActive: 'معاينة خطة برو مفعّلة حالياً على هذا الجهاز.',
  proExitPreview: 'الرجوع إلى الخطة المجانية',
};

const fr: TranslationDict = {
  back: 'Retour',
  apply: 'Appliquer',
  save: 'Enregistrer',
  export: 'Exporter',
  cancel: 'Annuler',
  done: 'Terminé',
  reset: 'Réinitialiser',
  retry: 'Réessayer',
  copied: 'Copié',
  copy: 'Copier',
  proBadge: 'PRO',
  freePlan: 'Gratuit',
  proPreviewActive: 'Aperçu Pro',
  upgradePro: 'Passer Pro',
  offlineBadge: '100% hors ligne',
  privateBadge: 'Privé',
  homeHeadline: 'Recadrez, coupez et étalonnez sans quitter votre appareil.',
  homeSubtitle:
    'Traitement local instantané pour vos photos et vidéos, avec synchronisation cloud optionnelle et outils IA Pro.',
  cropImageTitle: 'Recadrer photo',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'Couper vidéo',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'Ouvrir un fichier',
  filtersTitle: 'Filtres & réglages',
  filtersSub: '9 préréglages · Ton & chaleur',
  loadLabel: 'Charger',
  aiStudioTitle: 'Studio IA',
  aiStudioSub: 'Étalonnage auto & légendes multilingues',
  mapTitle: 'Carte des lieux',
  mapSub: 'Épingler vos spots',
  driveTitle: 'Google Drive',
  driveSub: 'Import & synchro cloud',
  recentExports: 'Exports récents',
  localFileSingular: 'fichier local',
  localFilePlural: 'fichiers locaux',
  noExportsTitle: 'Aucun export local',
  noExportsSub: 'Recadrez une image ou coupez une vidéo pour commencer.',
  dropHint: 'Déposez une image ou vidéo pour l’éditer',
  switchToLight: 'Passer au thème clair',
  switchToDark: 'Passer au thème sombre',
  chooseLanguage: 'Langue',
  imageEditorTitle: 'Éditeur photo',
  videoEditorTitle: 'Éditeur vidéo',
  filtersEditorTitle: 'Filtres & réglages',
  replace: 'Remplacer',
  aspectRatio: 'Format',
  quality: 'Qualité',
  format: 'Type',
  transform: 'Transformation',
  rotate90: 'Pivoter 90°',
  flipH: 'Miroir H',
  flipV: 'Miroir V',
  trimRange: 'Plage de coupe',
  muteAudio: 'Couper le son',
  unmuteAudio: 'Activer le son',
  intensity: 'Intensité',
  adjustments: 'Réglages',
  brightness: 'Luminosité',
  contrast: 'Contraste',
  saturation: 'Saturation',
  warmth: 'Chaleur',
  corePack: 'Essentiel',
  cinemaPack: 'Cinéma',
  openAiAdvisor: 'IA Couleur',
  exportComplete: 'Export prêt',
  downloadFile: 'Télécharger',
  saveToDrive: 'Envoyer sur Drive',
  savedToDrive: 'Enregistré sur Drive',
  tagLocation: 'Géolocaliser',
  beforeLabel: 'Avant',
  afterLabel: 'Après',
  backHome: 'Accueil',
  locationMapTitle: 'Carte des lieux',
  googleDriveTitle: 'Google Drive',
  aiStudioHeader: 'Studio IA',
  aiStudioSubtitle: 'Étalonnage intelligent et légendes sociales dans la langue active.',
  aiLockedTitle: 'Débloquez le Studio IA avec TrimVault Pro',
  aiLockedBody:
    'Obtenez des réglages couleur recommandés par l’IA ainsi que des légendes, textes alternatifs et hashtags dans votre langue.',
  aiUnlockCta: 'Voir les offres Pro',
  aiAutoGradeTitle: 'Conseiller couleur IA',
  aiAutoGradeDesc: 'Analyse la lumière et la palette pour recommander le meilleur filtre TrimVault.',
  aiAnalyzeGrade: 'Suggérer un style',
  aiAnalyzing: 'Analyse en cours…',
  aiApplyGrade: 'Appliquer dans l’éditeur',
  aiRecommendedPreset: 'Filtre recommandé',
  aiCaptionTitle: 'Légende & texte alternatif IA',
  aiCaptionDesc: 'Génère une légende prête à publier, un texte alt et des hashtags.',
  aiToneLabel: 'Ton',
  aiToneEditorial: 'Éditorial',
  aiToneCasual: 'Décontracté',
  aiToneMinimal: 'Minimaliste',
  aiToneMarketing: 'Promo',
  aiGenerateCaption: 'Générer le texte',
  aiGenerating: 'Rédaction…',
  aiCaptionLabel: 'Légende',
  aiAltTextLabel: 'Texte alternatif',
  aiHashtagsLabel: 'Hashtags',
  aiCopyAll: 'Tout copier',
  aiActiveLanguageNote: 'Résultats générés dans la langue choisie :',
  aiChangeImage: 'Changer de photo',
  aiServerNotice: 'Les images sont traitées via le serveur sécurisé et ne sont pas conservées.',
  aiReturnToFree: 'Revenir au gratuit',
  proModalEyebrow: 'TrimVault Pro',
  proModalTitle: 'Créez plus vite avec l’IA Pro',
  proModalSubtitle: 'Accélérez vos publications avec l’étalonnage et les légendes multilingues.',
  proBillingMonthly: 'Mensuel',
  proBillingAnnual: 'Annuel',
  proPriceMonthly: '4,99 $',
  proPriceAnnual: '39,99 $',
  proPerMonth: '/mois',
  proPerYear: '/an',
  proSaveTag: '-33 %',
  proPerkGrade: 'Conseiller couleur IA avec application en un clic',
  proPerkCaptions: 'Légendes, textes alt et hashtags en 6 langues',
  proPerkLanguages: 'Interface multilingue complète dont l’arabe RTL',
  proPerkSync: 'Historique cloud prioritaire et flux Google Drive',
  proPreviewDisclaimer:
    'Tarifs de démonstration uniquement — aucun paiement réel. La facturation Google Play ou Stripe s’active lors du déploiement.',
  proStartPreview: 'Essayer l’aperçu Pro',
  proKeepFree: 'Rester en gratuit',
  proManageActive: 'L’aperçu Pro est actif sur cet appareil.',
  proExitPreview: 'Revenir au plan gratuit',
};

const es: TranslationDict = {
  back: 'Atrás',
  apply: 'Aplicar',
  save: 'Guardar',
  export: 'Exportar',
  cancel: 'Cancelar',
  done: 'Listo',
  reset: 'Restablecer',
  retry: 'Reintentar',
  copied: 'Copiado',
  copy: 'Copiar',
  proBadge: 'PRO',
  freePlan: 'Gratis',
  proPreviewActive: 'Vista Pro',
  upgradePro: 'Mejorar',
  offlineBadge: '100% sin conexión',
  privateBadge: 'Privado',
  homeHeadline: 'Recorta, ajusta y da color sin salir de tu dispositivo.',
  homeSubtitle:
    'Edición local instantánea para fotos y videos, más sincronización opcional en la nube y herramientas IA Pro.',
  cropImageTitle: 'Recortar foto',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'Recortar video',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'Abrir archivo',
  filtersTitle: 'Editar y filtros',
  filtersSub: '9 filtros · Tono y calidez',
  loadLabel: 'Cargar',
  aiStudioTitle: 'Estudio IA',
  aiStudioSub: 'Color automático y textos multilingües',
  mapTitle: 'Mapa de lugares',
  mapSub: 'Guardar ubicaciones',
  driveTitle: 'Google Drive',
  driveSub: 'Importar y sincronizar',
  recentExports: 'Exportaciones recientes',
  localFileSingular: 'archivo local',
  localFilePlural: 'archivos locales',
  noExportsTitle: 'Aún no hay exportaciones',
  noExportsSub: 'Recorta una foto o video para ver tu historial aquí.',
  dropHint: 'Suelta una imagen o video para editar',
  switchToLight: 'Cambiar a tema claro',
  switchToDark: 'Cambiar a tema oscuro',
  chooseLanguage: 'Idioma',
  imageEditorTitle: 'Editor de imagen',
  videoEditorTitle: 'Editor de video',
  filtersEditorTitle: 'Editar y filtros',
  replace: 'Reemplazar',
  aspectRatio: 'Relación de aspecto',
  quality: 'Calidad',
  format: 'Formato',
  transform: 'Transformar',
  rotate90: 'Girar 90°',
  flipH: 'Voltear H',
  flipV: 'Voltear V',
  trimRange: 'Rango de recorte',
  muteAudio: 'Silenciar',
  unmuteAudio: 'Activar audio',
  intensity: 'Intensidad',
  adjustments: 'Ajustes',
  brightness: 'Brillo',
  contrast: 'Contraste',
  saturation: 'Saturación',
  warmth: 'Calidez',
  corePack: 'Base',
  cinemaPack: 'Cine',
  openAiAdvisor: 'IA Color',
  exportComplete: 'Exportación lista',
  downloadFile: 'Descargar',
  saveToDrive: 'Guardar en Drive',
  savedToDrive: 'Guardado en Drive',
  tagLocation: 'Etiquetar lugar',
  beforeLabel: 'Antes',
  afterLabel: 'Después',
  backHome: 'Inicio',
  locationMapTitle: 'Mapa de lugares',
  googleDriveTitle: 'Google Drive',
  aiStudioHeader: 'Estudio IA',
  aiStudioSubtitle: 'Recomendaciones de color y textos sociales en tu idioma activo.',
  aiLockedTitle: 'Desbloquea el Estudio IA con TrimVault Pro',
  aiLockedBody:
    'Obtén recomendaciones de color hechas por IA junto con descripciones, texto alternativo y hashtags en tu idioma.',
  aiUnlockCta: 'Ver planes Pro',
  aiAutoGradeTitle: 'Asesor de color IA',
  aiAutoGradeDesc: 'Analiza la luz y el estilo para sugerir el mejor ajuste de TrimVault.',
  aiAnalyzeGrade: 'Sugerir estilo',
  aiAnalyzing: 'Analizando foto…',
  aiApplyGrade: 'Aplicar en el editor',
  aiRecommendedPreset: 'Filtro sugerido',
  aiCaptionTitle: 'Texto y Alt Text IA',
  aiCaptionDesc: 'Genera descripciones listas para publicar, texto alternativo y hashtags.',
  aiToneLabel: 'Tono',
  aiToneEditorial: 'Editorial',
  aiToneCasual: 'Casual',
  aiToneMinimal: 'Minimal',
  aiToneMarketing: 'Promo',
  aiGenerateCaption: 'Generar texto',
  aiGenerating: 'Escribiendo…',
  aiCaptionLabel: 'Descripción',
  aiAltTextLabel: 'Texto alternativo',
  aiHashtagsLabel: 'Hashtags',
  aiCopyAll: 'Copiar todo',
  aiActiveLanguageNote: 'Los resultados se generan en tu idioma seleccionado:',
  aiChangeImage: 'Cambiar foto',
  aiServerNotice: 'Las imágenes se procesan de forma segura en el servidor y no se almacenan.',
  aiReturnToFree: 'Volver a Gratis',
  proModalEyebrow: 'TrimVault Pro',
  proModalTitle: 'Edita más rápido con IA Pro',
  proModalSubtitle: 'Potencia tu flujo con color inteligente y textos en múltiples idiomas.',
  proBillingMonthly: 'Mensual',
  proBillingAnnual: 'Anual',
  proPriceMonthly: '$4.99',
  proPriceAnnual: '$39.99',
  proPerMonth: '/mes',
  proPerYear: '/año',
  proSaveTag: 'Ahorra 33%',
  proPerkGrade: 'Asesor de color IA con aplicación en un toque',
  proPerkCaptions: 'Descripciones, texto alternativo y hashtags en 6 idiomas',
  proPerkLanguages: 'Interfaz completa en varios idiomas incluido árabe RTL',
  proPerkSync: 'Sincronización en la nube y flujos con Google Drive',
  proPreviewDisclaimer:
    'Precios solo de vista previa: no se realiza ningún cobro real. Google Play Billing o Stripe se conectan al publicar.',
  proStartPreview: 'Probar vista Pro',
  proKeepFree: 'Seguir con Gratis',
  proManageActive: 'La vista previa Pro está activa en este dispositivo.',
  proExitPreview: 'Volver al plan Gratis',
};

const de: TranslationDict = {
  back: 'Zurück',
  apply: 'Anwenden',
  save: 'Speichern',
  export: 'Exportieren',
  cancel: 'Abbrechen',
  done: 'Fertig',
  reset: 'Zurücksetzen',
  retry: 'Erneut',
  copied: 'Kopiert',
  copy: 'Kopieren',
  proBadge: 'PRO',
  freePlan: 'Gratis',
  proPreviewActive: 'Pro-Vorschau',
  upgradePro: 'Upgrade',
  offlineBadge: '100% Offline',
  privateBadge: 'Privat',
  homeHeadline: 'Zuschneiden, kürzen und graden direkt auf deinem Gerät.',
  homeSubtitle:
    'Sofortige lokale Bild- und Videobearbeitung, plus optionale Cloud-Synchronisation und Pro-KI-Funktionen.',
  cropImageTitle: 'Bild zuschneiden',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'Video schneiden',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'Datei öffnen',
  filtersTitle: 'Filter & Look',
  filtersSub: '9 Farblooks · Ton & Wärme',
  loadLabel: 'Laden',
  aiStudioTitle: 'KI-Studio',
  aiStudioSub: 'Auto-Grading & mehrsprachige Texte',
  mapTitle: 'Ortskarte',
  mapSub: 'Aufnahmeorte pinnen',
  driveTitle: 'Google Drive',
  driveSub: 'Import & Cloud-Sync',
  recentExports: 'Letzte Exporte',
  localFileSingular: 'lokale Datei',
  localFilePlural: 'lokale Dateien',
  noExportsTitle: 'Noch keine Exporte',
  noExportsSub: 'Schneide ein Bild oder Video, um deinen Verlauf zu sehen.',
  dropHint: 'Bild oder Video hier ablegen',
  switchToLight: 'Helles Design aktivieren',
  switchToDark: 'Dunkles Design aktivieren',
  chooseLanguage: 'Sprache',
  imageEditorTitle: 'Bildeditor',
  videoEditorTitle: 'Videoeditor',
  filtersEditorTitle: 'Filter & Look',
  replace: 'Ersetzen',
  aspectRatio: 'Seitenverhältnis',
  quality: 'Qualität',
  format: 'Format',
  transform: 'Transformieren',
  rotate90: '90° drehen',
  flipH: 'Spiegeln H',
  flipV: 'Spiegeln V',
  trimRange: 'Schnittbereich',
  muteAudio: 'Stumm',
  unmuteAudio: 'Ton an',
  intensity: 'Intensität',
  adjustments: 'Anpassungen',
  brightness: 'Helligkeit',
  contrast: 'Kontrast',
  saturation: 'Sättigung',
  warmth: 'Wärme',
  corePack: 'Basis',
  cinemaPack: 'Kino',
  openAiAdvisor: 'KI-Look',
  exportComplete: 'Export bereit',
  downloadFile: 'Herunterladen',
  saveToDrive: 'In Drive sichern',
  savedToDrive: 'In Drive gesichert',
  tagLocation: 'Ort markieren',
  beforeLabel: 'Vorher',
  afterLabel: 'Nachher',
  backHome: 'Startseite',
  locationMapTitle: 'Ortskarte',
  googleDriveTitle: 'Google Drive',
  aiStudioHeader: 'KI-Studio',
  aiStudioSubtitle: 'Intelligentes Color-Grading und Social-Texte in deiner Sprache.',
  aiLockedTitle: 'KI-Studio mit TrimVault Pro freischalten',
  aiLockedBody:
    'Erhalte KI-Farbvorschläge für jedes Foto sowie Bildunterschriften, Alt-Texte und Hashtags in deiner Sprache.',
  aiUnlockCta: 'Pro-Tarife ansehen',
  aiAutoGradeTitle: 'KI-Farbberater',
  aiAutoGradeDesc: 'Analysiert Licht und Stimmung für das passende TrimVault-Preset.',
  aiAnalyzeGrade: 'Look vorschlagen',
  aiAnalyzing: 'Analysiere Bild…',
  aiApplyGrade: 'Im Editor anwenden',
  aiRecommendedPreset: 'Empfohlenes Preset',
  aiCaptionTitle: 'KI-Text & Alt-Text',
  aiCaptionDesc: 'Erstellt fertige Captions, Screenreader-Alt-Texte und Hashtags.',
  aiToneLabel: 'Stil',
  aiToneEditorial: 'Editorial',
  aiToneCasual: 'Locker',
  aiToneMinimal: 'Minimal',
  aiToneMarketing: 'Promo',
  aiGenerateCaption: 'Text erstellen',
  aiGenerating: 'Schreibe…',
  aiCaptionLabel: 'Bildunterschrift',
  aiAltTextLabel: 'Alt-Text',
  aiHashtagsLabel: 'Hashtags',
  aiCopyAll: 'Alles kopieren',
  aiActiveLanguageNote: 'Ausgaben werden in deiner gewählten Sprache erstellt:',
  aiChangeImage: 'Foto ändern',
  aiServerNotice: 'Bilder werden sicher über die Server-API verarbeitet und nicht gespeichert.',
  aiReturnToFree: 'Zu Gratis wechseln',
  proModalEyebrow: 'TrimVault Pro',
  proModalTitle: 'Schneller arbeiten mit Pro-KI',
  proModalSubtitle: 'Optimiere deinen Workflow mit intelligentem Grading und Texten in 6 Sprachen.',
  proBillingMonthly: 'Monatlich',
  proBillingAnnual: 'Jährlich',
  proPriceMonthly: '4,99 $',
  proPriceAnnual: '39,99 $',
  proPerMonth: '/Monat',
  proPerYear: '/Jahr',
  proSaveTag: '33% sparen',
  proPerkGrade: 'KI-Farbberater mit Ein-Klick-Übernahme',
  proPerkCaptions: 'Captions, Alt-Texte und Hashtags in 6 Sprachen',
  proPerkLanguages: 'Komplette Mehrsprachigkeit inklusive Arabisch (RTL)',
  proPerkSync: 'Priorisierter Cloud-Verlauf und Google Drive Workflows',
  proPreviewDisclaimer:
    'Nur Vorschau-Preise — keine echte Abbuchung. Live-Zahlung erfolgt beim Release über Google Play Billing oder Stripe.',
  proStartPreview: 'Pro-Vorschau testen',
  proKeepFree: 'Kostenlos weiter',
  proManageActive: 'Die Pro-Vorschau ist auf diesem Gerät aktiv.',
  proExitPreview: 'Zurück zum Gratis-Plan',
};

const tr: TranslationDict = {
  back: 'Geri',
  apply: 'Uygula',
  save: 'Kaydet',
  export: 'Dışa aktar',
  cancel: 'İptal',
  done: 'Tamam',
  reset: 'Sıfırla',
  retry: 'Tekrar dene',
  copied: 'Kopyalandı',
  copy: 'Kopyala',
  proBadge: 'PRO',
  freePlan: 'Ücretsiz',
  proPreviewActive: 'Pro Önizleme',
  upgradePro: 'Yükselt',
  offlineBadge: '%100 Çevrimdışı',
  privateBadge: 'Gizli',
  homeHeadline: 'Cihazınızdan ayrılmadan kırpın, kesin ve renklendirin.',
  homeSubtitle:
    'Temel düzenlemeler için sıfır yükleme, anlık işlem, isteğe bağlı bulut senkronizasyonu ve Pro yapay zeka araçları.',
  cropImageTitle: 'Görsel Kırp',
  cropImageSub: 'JPG, PNG, WebP',
  cropVideoTitle: 'Video Kes',
  cropVideoSub: 'MP4, MOV, WebM',
  openFile: 'Dosya aç',
  filtersTitle: 'Düzenle & Filtreler',
  filtersSub: '9 renk tonu · Işık ve sıcaklık',
  loadLabel: 'Yükle',
  aiStudioTitle: 'Yapay Zeka Stüdyo',
  aiStudioSub: 'Otomatik renk ve çok dilli metinler',
  mapTitle: 'Konum Haritası',
  mapSub: 'Çekim yerlerini işaretle',
  driveTitle: 'Google Drive',
  driveSub: 'İçe aktar ve eşitle',
  recentExports: 'Son Dışa Aktarımlar',
  localFileSingular: 'yerel dosya',
  localFilePlural: 'yerel dosya',
  noExportsTitle: 'Henüz dışa aktarım yok',
  noExportsSub: 'Geçmişinizi görmek için bir görsel veya video düzenleyin.',
  dropHint: 'Düzenlemek için görsel veya video bırakın',
  switchToLight: 'Açık temaya geç',
  switchToDark: 'Koyu temaya geç',
  chooseLanguage: 'Dil',
  imageEditorTitle: 'Görsel Düzenleyici',
  videoEditorTitle: 'Video Düzenleyici',
  filtersEditorTitle: 'Düzenle & Filtreler',
  replace: 'Değiştir',
  aspectRatio: 'En-Boy Oranı',
  quality: 'Kalite',
  format: 'Biçim',
  transform: 'Dönüştür',
  rotate90: '90° Döndür',
  flipH: 'Yatay Çevir',
  flipV: 'Dikey Çevir',
  trimRange: 'Kesme Aralığı',
  muteAudio: 'Sesi kapat',
  unmuteAudio: 'Sesi aç',
  intensity: 'Yoğunluk',
  adjustments: 'Ayarlar',
  brightness: 'Parlaklık',
  contrast: 'Kontrast',
  saturation: 'Doygunluk',
  warmth: 'Sıcaklık',
  corePack: 'Temel',
  cinemaPack: 'Sinema',
  openAiAdvisor: 'YZ Renk',
  exportComplete: 'Dışa Aktarım Hazır',
  downloadFile: 'İndir',
  saveToDrive: "Drive'a Kaydet",
  savedToDrive: "Drive'a Kaydedildi",
  tagLocation: 'Konum Ekle',
  beforeLabel: 'Önce',
  afterLabel: 'Sonra',
  backHome: 'Ana Sayfa',
  locationMapTitle: 'Konum Haritası',
  googleDriveTitle: 'Google Drive',
  aiStudioHeader: 'Yapay Zeka Stüdyo',
  aiStudioSubtitle: 'Etkin fotoğrafınız için akıllı renk önerileri ve çok dilli açıklamalar.',
  aiLockedTitle: 'TrimVault Pro ile Yapay Zeka Stüdyosunu Açın',
  aiLockedBody:
    'Her fotoğraf için özel renk önerileri ve seçili dilinizde açıklama, alternatif metin ve etiketler oluşturun.',
  aiUnlockCta: 'Pro Planları Gör',
  aiAutoGradeTitle: 'YZ Otomatik Renk Danışmanı',
  aiAutoGradeDesc: 'Işık ve tonu analiz ederek en uygun TrimVault filtresini önerir.',
  aiAnalyzeGrade: 'Renk Öner',
  aiAnalyzing: 'Analiz ediliyor…',
  aiApplyGrade: 'Düzenleyicide Uygula',
  aiRecommendedPreset: 'Önerilen filtre',
  aiCaptionTitle: 'YZ Açıklama ve Alt Metin',
  aiCaptionDesc: 'Paylaşıma hazır açıklama, ekran okuyucu metni ve etiketler üretir.',
  aiToneLabel: 'Ton',
  aiToneEditorial: 'Editoryal',
  aiToneCasual: 'Samimi',
  aiToneMinimal: 'Minimal',
  aiToneMarketing: 'Tanıtım',
  aiGenerateCaption: 'Metin Oluştur',
  aiGenerating: 'Yazılıyor…',
  aiCaptionLabel: 'Açıklama',
  aiAltTextLabel: 'Alt metin',
  aiHashtagsLabel: 'Etiketler',
  aiCopyAll: 'Tümünü kopyala',
  aiActiveLanguageNote: 'Çıktılar seçili dilinizde oluşturulur:',
  aiChangeImage: 'Fotoğraf değiştir',
  aiServerNotice: 'Görseller sunucu üzerinden güvenle işlenir ve kaydedilmez.',
  aiReturnToFree: 'Ücretsize Dön',
  proModalEyebrow: 'TrimVault Pro',
  proModalTitle: 'Pro yapay zeka ile daha hızlı üretin',
  proModalSubtitle: 'Akıllı renklendirme ve çok dilli paylaşım metinleriyle iş akışınızı hızlandırın.',
  proBillingMonthly: 'Aylık',
  proBillingAnnual: 'Yıllık',
  proPriceMonthly: '$4.99',
  proPriceAnnual: '$39.99',
  proPerMonth: '/ay',
  proPerYear: '/yıl',
  proSaveTag: '%33 tasarruf',
  proPerkGrade: 'Tek tıkla uygulanan YZ renk danışmanı',
  proPerkCaptions: '6 dilde açıklama, alt metin ve etiket üretimi',
  proPerkLanguages: 'Arapça RTL dahil tam çok dilli arayüz',
  proPerkSync: 'Öncelikli bulut geçmişi ve Google Drive akışı',
  proPreviewDisclaimer:
    'Yalnızca önizleme fiyatıdır — gerçek ödeme alınmaz. Canlı ödeme yayınlandığında Google Play Billing veya Stripe ile bağlanır.',
  proStartPreview: 'Pro Önizlemeyi Dene',
  proKeepFree: 'Ücretsiz Devam Et',
  proManageActive: 'Pro Önizleme şu anda bu cihazda etkin.',
  proExitPreview: 'Ücretsiz Plana Dön',
};

export const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  en,
  ar,
  fr,
  es,
  de,
  tr,
};

interface I18nContextValue {
  lang: AppLanguage;
  dir: 'ltr' | 'rtl';
  setLang: (lang: AppLanguage) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  dir: 'ltr',
  setLang: () => undefined,
  t: en,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<AppLanguage>(() => loadLanguagePreference());
  const dir = getLanguageDir(lang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
    saveLanguagePreference(lang);
  }, [lang, dir]);

  const value: I18nContextValue = {
    lang,
    dir,
    setLang: setLangState,
    t: TRANSLATIONS[lang],
  };

  return createElement(I18nContext.Provider, { value }, children);
}

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
