# כדורגל רחוב – האתר

משחק דפדפן סטטי. בלי חשבון משחקים מול המחשב. עם חשבון גוגל יש חדרים, טבלת מובילים ושמירה בין מכשירים.

## הגדרת Firebase (פעם אחת)

1. ב-https://console.firebase.google.com יוצרים פרויקט. אין צורך ב-Analytics.
2. **Authentication** > Get started > Google > Enable, בוחרים מייל תמיכה ושומרים.
3. **Realtime Database** > Create Database > Belgium (europe-west1) > Locked mode.
4. באותו מסך, בלשונית **Rules**, מוחקים הכול, מדביקים את התוכן של `database.rules.json` ולוחצים Publish.
5. **Authentication** > Settings > Authorized domains > מוסיפים את הדומיין של האתר, למשל `elroy023.github.io`.
6. **Project settings** > Your apps > סמל `</>`, נותנים שם, ומעתיקים את הערכים ל-`config.js`.

הערכים ב-`config.js` אינם סודיים. מה שמגן על הנתונים הוא קובץ החוקים, לכן אסור לדלג על שלב 4.

## ניהול שם הליגה

נכנסים לאתר עם גוגל. ב-Authentication > Users מעתיקים את ה-User UID, וב-Realtime Database מוסיפים `admins` > ה-UID > `true` (מסוג boolean). אחרי רענון יופיע בהגדרות המשחק השדה "שם הליגה".

## מגבלות המסלול החינמי של Firebase

עד 100 שחקנים מחוברים בו-זמנית ו-10GB תעבורה בחודש.

## מראה השחקנים

`assets/ao.bin` (הצללים העדינים) נוצר על ידי `tools/bake_look.py`. מריצים אותו שוב רק אם משנים את `assets/players.json` או `assets/body.json`.
