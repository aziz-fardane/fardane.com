# دليل تحرير صفحة «في مثل هذا اليوم... حكاية من تاريخ المعرفة»

الملف الذي يُغذّي الصفحة هو `_data/knowledge_history.yml`. لا تُكتب المادة داخل ملف الصفحة، حتى تبقى إضافة الأحداث وإصلاحها وتحديثها عملية منفصلة وقابلة للمراجعة.

## مبادئ غير قابلة للتنازل

1. لا تُضاف مادة إلا إذا كان لها حدث تاريخي مؤكد في مصدر يمكن ذكره.
2. يُذكر التاريخ الميلادي كما ورد في المصدر، ويُبيّن التقويم المستخدم إن كان يوليانياً أو ميلادياً.
3. التاريخ الهجري حسابي ما لم يرد في مصدر تاريخي؛ ويُوسَم بذلك صراحةً.
4. لا يُنسب اختراع أو اكتشاف أو تاريخ إلى شخصية دون مصدر.
5. إن اختلفت المصادر في اليوم أو السنة، تُذكر المادة بوصفها «مختلفاً فيها» ولا تُعرض كمناسبة يومية مؤكدة. إن كان الخلاف في عمل لاحق لا في الفعل المؤرَّخ، فيُثبت المقال بالفعل المؤرَّخ ويُذكر الخلاف صراحةً في `date.note`.
6. المقارنة الحضارية تُظهر انتقال المعرفة وتفاعلها، ولا تُستخدم لإصدار أحكام تفاضلية.
7. كل مادة منشورة تحتوي مراجع، وكل مرجع له سبب استشهاد في حقل `note`.

## دورة المادة

| الحالة | المعنى | هل تظهر في الصفحة |
|---|---|---|
| `draft` | مسوّدة غير مكتملة | لا |
| `pending` | مكتملة وتنتظر مراجعة المصدر والتحرير | لا |
| `published` + `approved` | معتمدة للنشر | نعم |

الصفحة تقرأ فقط العناصر التي تحقق الشرطين:
`status: published` و`review.status: approved`.

## إضافة حدث جديد

1. افتح `_data/knowledge_history.yml`.
2. انسخ العنصر الموجود كقالب، وغيّر `id` إلى معرّف لاتيني فريد.
3. املأ الحقول التالية دون استثناء:

   - `title`, `kicker`, `summary`
   - `date.gregorian`, `date.gregorian_display`, `date.month_day`, `date.year`
   - `date.hijri`, `date.hijri_basis`, `date.calendar`, `date.precision`, `date.certainty`, `date.note`
   - `people`, `institutions`, `place`, `event_type`
   - `illustration.kind` (`eclipse` أو `phonograph` أو أي قيمة أخرى للرسم العام) و`illustration.caption`
   - `sciences`, `persons`, `civilizations`
   - `circumstances`, `knowledge`, `impact`, `parallels`, `related`, `sources`
   - `review.status`, `review.reviewer`, `review.reviewed_on`, `review.checks`

4. اجعل `status: draft` و`review.status: pending` في البداية.
5. شغّل الفحص المحلي:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File editorial/on-this-day/validate.ps1
   ```

6. ادفع التغيير إلى `staging` فقط، وانتظر بناء المعاينة، ثم راجع الصفحة هناك.
7. بعد التحقق من المراجع، غيّر الحالتين إلى `published` و`approved` في دفعة منفصلة.

## قواعد التاريخ والهجري

- مثال مضبوط: `gregorian: "997-05-24"` و`month_day: "05-24"`. حقل `month_day` هو الذي يحدد عرض المادة بوصفها مناسبةً في يومها، وإلا دخلت في دوران الأرشيف.
- إن كان اليوم مختلفاً فيه بين المصادر، اكتب `precision: "disputed_day"` وضع `status: draft` حتى يُحسم.
- إن كان الشهر أو السنة فقط معروفين، اكتب `precision: "year_only"` أو `month_only`؛ لا يُعرض هذا العنصر في التقويم اليومي.
- لا تكتب رابطاً لم يفتح أو لم يتحقق منه. إن كان المرجع كتاباً أو بحثاً ورقياً، اترك `url` فارغاً واذكر العنوان والدار والسنة.

## مراجعة المادة قبل الاعتماد

- [ ] الحدث مذكور صراحةً في مصدر أكاديمي أو مصدر أولي.
- [ ] التاريخان الميلادي والهجري موسومان بدقة كل منهما.
- [ ] السياق العلمي لا يتجاوز ما تقوله المصادر.
- [ ] الأثر مُصاغ بصيغة «أسهم/استُخدم/طوّر» لا «اخترع أولاً» إلا بنص صريح.
- [ ] المقارنة تتضمن منطقة أو شبكة أخرى في الفترة نفسها.
- [ ] الروابط الداخلية تعمل، والمراجع الخارجية مفتوحة ومطابقة.
- [ ] لا يوجد ادعاء تفاضلي بين الحضارات.

## ملف نموذجي مختصر

```yaml
- id: "short-event-id"
  status: "draft"
  title: "عنوان الحدث"
  summary: "جملة موجزة تذكر الحدث وأهميته."
  date:
    gregorian: "YYYY-MM-DD"
    gregorian_display: "يوم شهر سنة"
    month_day: "MM-DD"
    year: 0
    hijri: "التاريخ الهجري"
    hijri_basis: "التقويم الهجري الحسابي"
    calendar: "يولياني"
    precision: "exact_day"
    certainty: "يُحدَّد بعد مراجعة المصدر"
    note: "ملاحظة عن التقويم أو الخلاف."
  people: []
  institutions: []
  place: ""
  event_type: ""
  sciences: []
  persons: []
  civilizations: []
  circumstances: "الظروف التاريخية والعلمية."
  knowledge: []
  impact: []
  parallels: []
  related: []
  sources: []
  review:
    status: "pending"
    reviewer: ""
    reviewed_on: ""
    checks: []
```
