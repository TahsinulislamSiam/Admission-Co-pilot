/**
 * Starter video library (FR: video section).
 *
 * Five public YouTube lessons that ship with the app so the Video section is not
 * empty on a fresh install. They are ordinary rows in the `videos` table: an
 * admin can delete any of them or add more from the Admin → Videos screen.
 *
 * Titles and channels were read from YouTube's own oEmbed endpoint on
 * 2026-12-09, so they match the videos rather than being written by hand. Only
 * the 11-character YouTube id is stored for the embed; `youtubeUrl` is kept in
 * canonical form (the share links' `?si=` tracking parameter is dropped).
 * Subject/topic follow what each lesson actually covers — the motivational ones
 * use the dedicated `motivation` subject added for them.
 */

/** Canonical watch URL for an id. */
const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`

export const seedVideos = [
  {
    id: 'v-seed-matrix',
    title: '১ ক্লাসে ম্যাট্রিক্স ও নির্ণায়ক ১০০% কমপ্লিট (Basic+CQ+MCQ+Shortcut)',
    subject: 'math',
    topic: 'Matrices & determinants',
    youtubeId: '67B9P3TgKa8',
    youtubeUrl: watchUrl('67B9P3TgKa8'),
    channel: 'Abhi Datta Tushar',
    createdAt: '2026-12-09T06:00:00.000Z',
  },
  {
    id: 'v-seed-circle',
    title: '১ ক্লাসে বৃত্ত ১০০% কমপ্লিট (Basic+CQ+MCQ+Shortcut)',
    subject: 'math',
    topic: 'Circle',
    youtubeId: 'JOYyLwUc8L8',
    youtubeUrl: watchUrl('JOYyLwUc8L8'),
    channel: 'Abhi Datta Tushar',
    createdAt: '2026-12-09T06:01:00.000Z',
  },
  {
    id: 'v-seed-english-grammar',
    title: 'মাত্র এক ক্লাসেই HSC English 2nd Paper Grammar Part All Topics ফুল প্রিপারেশন',
    subject: 'english',
    topic: 'Grammar — all topics',
    youtubeId: '_82obhFXCws',
    youtubeUrl: watchUrl('_82obhFXCws'),
    channel: "Hiramon's Classroom",
    createdAt: '2026-12-09T06:02:00.000Z',
  },
  {
    id: 'v-seed-public-seat',
    title: 'তুমি আমাকে ২০ মিনিট টাইম দেও, আমি তোমাকে পাবলিকে একটা সীট দিব || HSC 26 Admission',
    subject: 'gk',
    topic: 'Public university admission plan',
    youtubeId: 'R02DyRfhXtw',
    youtubeUrl: watchUrl('R02DyRfhXtw'),
    channel: 'HulkenStein HSC',
    createdAt: '2026-12-09T06:03:00.000Z',
  },
  {
    id: 'v-seed-admission-talk',
    title: 'বাংলাদেশের Admission নিয়ে কিছু বাস্তব কথাবার্তা! - HSC',
    subject: 'gk',
    topic: 'Admission reality check',
    youtubeId: 'iK7aD_GWF8s',
    youtubeUrl: watchUrl('iK7aD_GWF8s'),
    channel: "Rakib's Classroom - HSC",
    createdAt: '2026-12-09T06:04:00.000Z',
  },
  {
    id: 'v-seed-ssc-bgs-plan',
    title: 'SSC 27 এক দিনে ২ বার বাংলাদেশ ও বিশ্বপরিচয় শেষ করার মাস্টার প্ল্যান',
    subject: 'gk',
    topic: 'Bangladesh & Global Studies plan (SSC)',
    youtubeId: 'EghKTPSrshw',
    youtubeUrl: watchUrl('EghKTPSrshw'),
    channel: 'Gyankona Edu',
    createdAt: '2026-12-09T06:05:00.000Z',
  },
  {
    id: 'v-seed-chapter-plan',
    title: 'এইভাবে চ্যাপ্টার শেষ করলে এক্সামে কোপায় দিবা | How To Complete A Chapter In HSC',
    subject: 'gk',
    topic: 'How to finish a chapter',
    youtubeId: '6zYhMgxAsHY',
    youtubeUrl: watchUrl('6zYhMgxAsHY'),
    channel: 'HulkenStein HSC',
    createdAt: '2026-12-09T06:06:00.000Z',
  },
  {
    id: 'v-seed-matter-properties',
    title: 'এক ক্লাসেই পদার্থের গাঠনিক ধর্ম BASIC, CQ, MCQ 100% শেষ',
    subject: 'physics',
    topic: 'Structural properties of matter',
    youtubeId: 'fkWjqr4z8SQ',
    youtubeUrl: watchUrl('fkWjqr4z8SQ'),
    channel: 'Apurbo Physics',
    createdAt: '2026-12-09T06:07:00.000Z',
  },
  {
    id: 'v-seed-gravitation',
    title: '১ ক্লাসেই মহাকর্ষ ও অভিকর্ষ ১০০% শেষ || HSC Physics 1st Paper One-Shot',
    subject: 'physics',
    topic: 'Gravitation',
    youtubeId: 'GTbjmYNs9bs',
    youtubeUrl: watchUrl('GTbjmYNs9bs'),
    channel: 'Apurbo Physics',
    createdAt: '2026-12-09T06:08:00.000Z',
  },
  {
    id: 'v-seed-waves',
    title: '১ ক্লাসেই তরঙ্গ ১০০% কমপ্লিট | Wave One Shot | HSC 27 & 28 Physics 1st Paper',
    subject: 'physics',
    topic: 'Waves',
    youtubeId: 'YpuH2KnOYMg',
    youtubeUrl: watchUrl('YpuH2KnOYMg'),
    channel: 'LOBDHI',
    createdAt: '2026-12-09T06:09:00.000Z',
  },
  {
    id: 'v-seed-qualitative-chem-cq',
    title: 'এক ক্লাসেই গুণগত রসায়নের CQ প্রস্তুতি || HSC-27 || HSC-26',
    subject: 'chemistry',
    topic: 'Qualitative chemistry — CQ',
    youtubeId: 'avqukwFnfM4',
    youtubeUrl: watchUrl('avqukwFnfM4'),
    channel: 'RMH',
    createdAt: '2026-12-09T06:10:00.000Z',
  },
  {
    id: 'v-seed-qualitative-chem',
    title: '১ ক্লাসে গুণগত রসায়ন ১০০% কমপ্লিট (Basic+CQ+MCQ+Shortcut) — HSC Chemistry One Shot',
    subject: 'chemistry',
    topic: 'Qualitative chemistry',
    youtubeId: '52nQYe0G8FU',
    youtubeUrl: watchUrl('52nQYe0G8FU'),
    channel: 'Md Nazmus Sakib',
    createdAt: '2026-12-09T06:11:00.000Z',
  },
  {
    id: 'v-seed-motivation-study',
    title: "Watch This If YOU Can't Study | Honest Exam Motivation",
    subject: 'motivation',
    topic: 'When you cannot start studying',
    youtubeId: 'yT-rPIBs230',
    youtubeUrl: watchUrl('yT-rPIBs230'),
    channel: 'ExpHub - Prashant Kirad',
    createdAt: '2026-12-09T06:12:00.000Z',
  },
  {
    id: 'v-seed-motivation-hardwork',
    title: 'কল্পনা করতে পারবা না, আমি কোন লেভেলের পরিশ্রমী ছিলাম — Anas Ferdous (BUET)',
    subject: 'motivation',
    topic: 'Hard work and discipline',
    youtubeId: 'ZHp850akuPE',
    youtubeUrl: watchUrl('ZHp850akuPE'),
    channel: 'Motivation Ghor',
    createdAt: '2026-12-09T06:13:00.000Z',
  },
]

export default seedVideos
