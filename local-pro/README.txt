Orca Pro — نسخهٔ محلی توسعه

این پروژه روی master، سورس Orca و اصلاحات محلی ما را نگه می‌دارد.
مبنای نسخهٔ نصب‌شده: 1.4.314
upstream commit: 2da436c40f3e1eee82445d7fd82cd270924dca41

ساخت و نصب:
  corepack pnpm install --frozen-lockfile
  node local-pro/build.mjs --install

خروجی:
  /Users/shahriyar/Applications/Orca Pro.app

نام نمایشی و فایل برنامه Orca Pro است. شناسهٔ bundle، نام داخلی اولیه و
پروفایل نسخهٔ اصلی حفظ می‌شوند تا تغییر نام، گفتگوها و تنظیمات را جدا نکند.
قبل از استفاده از Pro، نسخهٔ دیگر Orca را کامل ببندید. این نسخه از امضای
محلی استفاده می‌کند و notarization رسمی سازنده را ندارد.

اسکریپت فقط renderer را از همین سورس می‌سازد، runtime نسخهٔ اصلی را حفظ
می‌کند، بستهٔ ASAR و هش آن را بازسازی و امضای محلی را بررسی می‌کند.
نسخهٔ رسمی در /Applications/Orca.app و نسخهٔ RTL قبلی حذف نمی‌شوند.
در buildهای بعدی، اگر Pro باز باشد، نصب به‌جای تعویض فایل‌های برنامهٔ فعال
متوقف می‌شود. نسخهٔ قبلیِ جایگزین‌شده در Orca Pro.app.previous می‌ماند.

به‌روزرسانی رسمی ممکن است اصلاحات محلی را جایگزین کند. به‌روزرسانی خودکار
یا تنظیمات عمومی حساب در این کار تغییر داده نمی‌شوند. اگر نسخهٔ مبنا عوض
شده باشد، اسکریپت تا تطبیق سورس و بررسی دوباره، بستهٔ ترکیبی تولید نمی‌کند.

بررسی‌ها:
  ORCA_BACKGROUND_LAUNCH=1 corepack pnpm fixtures:shot native-chat/NativeChatBidiSurfaces:bidi --theme both
  ORCA_BACKGROUND_LAUNCH=1 corepack pnpm fixtures:shot native-chat/markdown/NativeChatBidi:bidi --theme both
  ORCA_BACKGROUND_LAUNCH=1 corepack pnpm fixtures:shot editor/MarkdownFileBidi --theme both
  ORCA_BACKGROUND_LAUNCH=1 corepack pnpm check:changed --base=HEAD --timeout=15

در حالت Automatic، هر بند دارای حروف فارسی یا عربی راست‌به‌چپ است؛
حتی اگر با Q1 یا واژهٔ انگلیسی شروع شود. بندهای انگلیسی جهت Unicode را حفظ
می‌کنند. کد و مسیرها مستقل و LTR می‌مانند. انتخاب دستی RTL/LTR اولویت دارد.
متن پیام، متن کپی‌شده و محتوای ارسالی با تغییر جهت، بازنویسی نمی‌شوند.
همین قاعده در ویرایشگر و پیش‌نمایش فایل‌های Markdown، از جمله عنوان‌ها،
فهرست‌ها و سلول‌های جدول برقرار است؛ جهت نمایش وارد متن ذخیره‌شده نمی‌شود.

پوشهٔ local-pro فقط برای نسخهٔ محلی است و نباید وارد PR اصلاحات upstream شود.
