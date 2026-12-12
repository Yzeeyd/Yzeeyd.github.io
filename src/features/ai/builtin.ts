import type { Insert } from '@/types/content';

/**
 * The built-in handwritten-digit demo. The model in public/models/mnist-mlp
 * was trained by ml/digits/train.py; every number below comes from
 * public/models/mnist-mlp/model-card.json (measured on the 10,000-image MNIST
 * test set). The admin can insert this row from the AI Demos screen.
 */
export const BUILTIN_DIGIT_DEMO: Insert<'ai_demos'> = {
  slug: 'handwritten-digit-recognizer',
  runner: 'digit-recognizer',
  status: 'draft',
  title_en: 'Handwritten digit recognizer',
  title_ar: 'التعرّف على الأرقام المكتوبة بخط اليد',
  description_en:
    'Draw a digit and a small neural network trained on MNIST classifies it entirely in your browser with ONNX Runtime Web. Nothing is sent to a server.',
  description_ar:
    'ارسم رقمًا وستصنّفه شبكة عصبية صغيرة مدرَّبة على مجموعة MNIST داخل متصفحك بالكامل باستخدام ONNX Runtime Web. لا يُرسَل أي شيء إلى خادم.',
  model_url: '/models/mnist-mlp/model.onnx',
  labels: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  config: {},
  model_card_en: `**Task:** single-digit classification (0–9)

**Data:** MNIST — 60,000 training and 10,000 test images (28×28 grayscale). Training used one extra augmented copy of the training set (random rotation ±12°, shift ±2 px).

**Model:** multilayer perceptron 784 → 256 → 128 → 10 (ReLU, softmax), 235,146 parameters, trained with scikit-learn and exported to ONNX (opset 17).

**Result:** 98.52% accuracy on the 10,000-image MNIST test set, measured on the exported ONNX file.

**Limitations**

- Accuracy is measured on MNIST, not on drawings made in a browser; real accuracy on mouse or touch input is usually lower.
- A fully connected network is sensitive to stroke thickness and position. The drawing is centred and rescaled like MNIST, but unusual handwriting can still be misread.
- Only single digits are supported; letters or several digits produce meaningless output.

Training script: \`ml/digits/train.py\` in the site repository.`,
  model_card_ar: `**المهمة:** تصنيف رقم واحد (0–9)

**البيانات:** مجموعة MNIST — ‏60,000 صورة تدريب و10,000 صورة اختبار (28×28 بتدرّج رمادي). أُضيفت نسخة معزَّزة من بيانات التدريب (تدوير عشوائي ±12° وإزاحة ±2 بكسل).

**النموذج:** شبكة عصبية متعددة الطبقات 784 ← 256 ← 128 ← 10 (ReLU وsoftmax)، بعدد 235,146 معاملًا، دُرّبت بمكتبة scikit-learn وصُدّرت بصيغة ONNX.

**النتيجة:** دقة 98.52% على مجموعة اختبار MNIST (10,000 صورة)، مقيسة على ملف ONNX المُصدَّر نفسه.

**القيود**

- الدقة مقيسة على MNIST وليس على رسومات المتصفح؛ الدقة الفعلية مع الفأرة أو اللمس أقل عادةً.
- الشبكة حساسة لسُمك الخط وموضعه. يُوسَّط الرسم ويُعاد تحجيمه مثل MNIST، لكن قد يُخطئ النموذج مع أساليب الكتابة غير المألوفة.
- يدعم رقمًا واحدًا فقط؛ الحروف أو الأرقام المتعددة تُنتج نتائج بلا معنى.

سكربت التدريب: \`ml/digits/train.py\` في مستودع الموقع.`,
};
