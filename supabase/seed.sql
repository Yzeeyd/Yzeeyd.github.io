-- Local development seed (applied by `supabase db reset`).
-- Contains ONLY the built-in handwritten-digit demo, whose model is part of
-- this repository (public/models/mnist-mlp) and whose numbers were measured
-- by ml/digits/train.py. No portfolio content is invented here: add your own
-- projects, certifications and articles from the admin dashboard.
-- Mirrors src/features/ai/builtin.ts.

insert into public.ai_demos (slug, runner, status, featured, title_en, title_ar, description_en, description_ar, model_url, labels, model_card_en, model_card_ar)
values (
  'handwritten-digit-recognizer',
  'digit-recognizer',
  'published',
  true,
  $md$Handwritten digit recognizer$md$,
  $md$التعرّف على الأرقام المكتوبة بخط اليد$md$,
  $md$Draw a digit and a small neural network trained on MNIST classifies it entirely in your browser with ONNX Runtime Web. Nothing is sent to a server.$md$,
  $md$ارسم رقمًا وستصنّفه شبكة عصبية صغيرة مدرَّبة على مجموعة MNIST داخل متصفحك بالكامل باستخدام ONNX Runtime Web. لا يُرسَل أي شيء إلى خادم.$md$,
  '/models/mnist-mlp/model.onnx',
  array['0','1','2','3','4','5','6','7','8','9'],
  $md$**Task:** single-digit classification (0–9)

**Data:** MNIST — 60,000 training and 10,000 test images (28×28 grayscale). Training used one extra augmented copy of the training set (random rotation ±12°, shift ±2 px).

**Model:** multilayer perceptron 784 → 256 → 128 → 10 (ReLU, softmax), 235,146 parameters, trained with scikit-learn and exported to ONNX (opset 17).

**Result:** 98.52% accuracy on the 10,000-image MNIST test set, measured on the exported ONNX file.

**Limitations**

- Accuracy is measured on MNIST, not on drawings made in a browser; real accuracy on mouse or touch input is usually lower.
- A fully connected network is sensitive to stroke thickness and position. The drawing is centred and rescaled like MNIST, but unusual handwriting can still be misread.
- Only single digits are supported; letters or several digits produce meaningless output.

Training script: \`ml/digits/train.py\` in the site repository.$md$,
  $md$**المهمة:** تصنيف رقم واحد (0–9)

**البيانات:** مجموعة MNIST — ‏60,000 صورة تدريب و10,000 صورة اختبار (28×28 بتدرّج رمادي). أُضيفت نسخة معزَّزة من بيانات التدريب (تدوير عشوائي ±12° وإزاحة ±2 بكسل).

**النموذج:** شبكة عصبية متعددة الطبقات 784 ← 256 ← 128 ← 10 (ReLU وsoftmax)، بعدد 235,146 معاملًا، دُرّبت بمكتبة scikit-learn وصُدّرت بصيغة ONNX.

**النتيجة:** دقة 98.52% على مجموعة اختبار MNIST (10,000 صورة)، مقيسة على ملف ONNX المُصدَّر نفسه.

**القيود**

- الدقة مقيسة على MNIST وليس على رسومات المتصفح؛ الدقة الفعلية مع الفأرة أو اللمس أقل عادةً.
- الشبكة حساسة لسُمك الخط وموضعه. يُوسَّط الرسم ويُعاد تحجيمه مثل MNIST، لكن قد يُخطئ النموذج مع أساليب الكتابة غير المألوفة.
- يدعم رقمًا واحدًا فقط؛ الحروف أو الأرقام المتعددة تُنتج نتائج بلا معنى.

سكربت التدريب: \`ml/digits/train.py\` في مستودع الموقع.$md$
)
on conflict (slug) do nothing;
