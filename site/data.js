// The tests of each class and what belongs to each. The parent can add more from admin.html.
// An item with a "key" is scored by itself from what the app saves; "goal" points mark it as done.
window.TESTS = [
  { id: "science-6", grade: "ו", subject: "מדעים", title: "מדעים: אנרגיה ומערכות", date: "",
    material: "האנרגיה שסביבנו · סוגי אנרגיה · מעבר והמרה · מקורות אנרגיה · מערכות טכנולוגיות",
    items: [{ id: "science-energy", kind: "app", title: "תרגול אנרגיה ומערכות", url: "https://claude.ai/artifact/1YKTQ1cZcgWPBY14nAvwd7" }] },
  { id: "geo-6", grade: "ו", subject: "גיאוגרפיה", title: "הערכה חלופית בגיאוגרפיה", date: "2027-01-03",
    material: "תופעת אל ניניו · מישור החוף: גיאוגרפיה, אקלים וערים · התיישבות ואתגרים סביבתיים · גבולות ישראל והשכנות · מפת ישראל: ימים, אגמים וערים",
    items: [{ id: "geography-6", kind: "app", title: "משלחת אל ניניו", url: "https://hebrew-hero-learning-quest.lovable.app" },
      { id: "geography-game-2", kind: "app", title: "משחק גיאוגרפיה נוסף", url: "https://claude.ai/artifact/DdrZy4M7vEuNURycsAdF1J" }] },
  { id: "english-6", grade: "ו", subject: "אנגלית", title: "מבחן באנגלית", date: "2026-12-29",
    material: "כינויי גוף · Have / Has · There is / There are · הפועל To Be · אוצר מילים · כתיב",
    items: [{ id: "english-6", kind: "app", title: "מבצע היקום", url: "apps/english-6.html", goal: 40 },
      { id: "english-goat-more", kind: "app", title: "הר הגואט: עוד תרגול", url: "apps/goat-practice.html" },
      { id: "english-goat", kind: "app", title: "הר הגואט", url: "https://claude.ai/artifact/DBxXde31Li6Mx6AV2D6hXt" }] },
  { id: "math-6", grade: "ו", subject: "מתמטיקה", title: "מבחן במתמטיקה, מחצית א׳", date: "",
    material: "שברים · אחוזים · בעיות מילוליות",
    items: [{ id: "math-6", kind: "app", title: "מתכוננים למבחן במתמטיקה", url: "apps/math-6.html", goal: 30 }] },
  { id: "math-4", grade: "ד", subject: "מתמטיקה", title: "שברים", date: "",
    material: "מה זה שבר · סוגי שברים · שבר מדומה ומספר מעורב · השוואה וסידור",
    items: [
      { id: "fractions-kingdom", kind: "app", title: "ממלכת השברים", url: "apps/fractions-kingdom.html", goal: 30 },
      { id: "fractions-champ", kind: "app", title: "אלופת השברים", url: "apps/fractions-champ.html", goal: 200 },
    ] },
  { id: "hebrew-4", grade: "ד", subject: "עברית", title: "מבחן בעברית", date: "",
    material: "הבנת הנקרא: טקסט מידעי וטקסט סיפורי · לשון · מבחן במתכונת תנופה",
    items: [{ id: "hebrew", kind: "app", title: "מתכוננות למבחן בעברית", url: "apps/hebrew.html", goal: 120 }] },
  { id: "science-4", grade: "ד", subject: "מדעים", title: "מבחן במדעים: מפגשים עם בעלי חיים", date: "2026-12-16",
    material: "מאפייני חיים · צורכי קיום · התאמות לסביבת החיים · מיון לפי עצמות בגוף",
    items: [
      { id: "science-4", kind: "app", title: "מתרגלים מדעים", url: "apps/science-4.html", goal: 150 },
      { id: "science-4-questions", kind: "app", title: "שאלות למחברת", url: "apps/science-4-questions.html" },
    ] },
];
